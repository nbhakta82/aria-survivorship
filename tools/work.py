#!/usr/bin/env python3
"""Check-outs, so that people and their AI agents never overwrite each other.

    python3 tools/work.py status      who is working on what
    python3 tools/work.py publish     check on GitHub and put the change live
    python3 tools/work.py --help      all commands
"""
import argparse
import datetime as dt
import json
import os
import re
import shutil
import subprocess
import sys
import time
from pathlib import Path
from urllib.parse import quote

DEFAULT_REPO = "nbhakta82/aria-survivorship"
SETTINGS = ".github/team.json"
LABEL = "check-out"
STALE_HOURS = 48
PAUSE, TRIES = 15, 60  # seconds between looks at GitHub's checks, and how often: 15 minutes
ME = "python3 tools/work.py"
SAFE_BRANCH = re.compile(r"work/(?!.*\.\.)[A-Za-z0-9._/-]+")
# Files that may hold passwords or patient data; the repository is public.
RISKY_FILE = re.compile(r"(^|/)(\.env(\..*)?|id_rsa[^/]*)$|\.(pem|key|p12|xlsx?|xlsm|csv|sav|dta|sas7bdat|rds)$", re.I)


class Stop(Exception):
    """A problem to show in plain words, including what to do next."""


def settings(root=Path(__file__).resolve().parent.parent):
    """The lead, the trusted publishers and the preview address."""
    file = Path(root) / SETTINGS
    return json.loads(file.read_text(encoding="utf-8")) if file.exists() else {}


LEAD = settings().get("lead_name") or "the project lead"


def run(args, cwd=None, data=None):
    # Never wait at a hidden password prompt: fail, so the message below can explain.
    return subprocess.run(args, cwd=cwd, input=data, capture_output=True, text=True, encoding="utf-8",
                          errors="replace", env={**os.environ, "GIT_TERMINAL_PROMPT": "0"})


# ---------------------------------------------------------------- GitHub

class GitHub:
    """Every call to GitHub goes through this class, so that tests can replace it."""

    def __init__(self, repo):
        self.repo = repo

    def _api(self, path, method="GET", data=None, missing_ok=False):
        args = ["gh", "api", path, "--method", method]
        if data is not None:
            args += ["--input", "-"]
        try:
            p = run(args, data=None if data is None else json.dumps(data))
        except FileNotFoundError:
            raise Stop("The GitHub tool 'gh' is not installed. Install it from https://cli.github.com "
                       "and then run: gh auth login")
        if p.returncode:
            err = p.stderr.strip()
            if missing_ok and re.search(r"HTTP (404|409|422)", err):
                return None
            if "gh auth login" in err or "HTTP 401" in err:
                raise Stop("You are not signed in to GitHub. Run: gh auth login")
            if "HTTP 403" in err or "HTTP 404" in err:
                raise Stop(f"GitHub did not allow this. Ask Nickhill to add you to {self.repo}, "
                           f"and accept the email invitation.\n({err})")
            raise Stop(f"GitHub did not accept the request. Check your internet connection and try again.\n({err})")
        return json.loads(p.stdout) if p.stdout.strip() else None

    def _list(self, path):
        items, page = [], 1
        while True:
            batch = self._api(f"{path}{'&' if '?' in path else '?'}per_page=100&page={page}")
            items += batch
            if len(batch) < 100:
                return items
            page += 1

    def login(self):
        return self._api("user")["login"]

    def checkout_issues(self):
        found = self._list(f"repos/{self.repo}/issues?state=open&labels={LABEL}")
        return [i for i in found if "pull_request" not in i]

    def create_issue(self, title, body, assignee):
        return self._api(f"repos/{self.repo}/issues", "POST",
                         {"title": title, "body": body, "labels": [LABEL], "assignees": [assignee]})

    def close_issue(self, number):
        self._api(f"repos/{self.repo}/issues/{number}", "PATCH", {"state": "closed"})

    def set_body(self, number, body):
        self._api(f"repos/{self.repo}/issues/{number}", "PATCH", {"body": body})

    def review_issues(self):
        found = self._list(f"repos/{self.repo}/issues?state=open")
        return [i for i in found if "pull_request" not in i and i["title"].startswith(("[review", "[screens", "[answers"))]

    def pull(self, number):
        return self._api(f"repos/{self.repo}/pulls/{int(number)}")

    def required_checks(self):
        p = run(["gh", "api", f"repos/{self.repo}/rules/branches/main"])
        if p.returncode:  # a private project on a free account has no rules
            return []
        return [c["context"] for r in json.loads(p.stdout) if r["type"] == "required_status_checks"
                for c in r["parameters"]["required_status_checks"]]

    def checks(self, sha):
        """{name: "success", "failure", "cancelled" or "pending"} for one version."""
        out = {}
        for r in self._api(f"repos/{self.repo}/commits/{sha}/check-runs?per_page=100&filter=latest")["check_runs"]:
            state = ("pending" if r["status"] != "completed" else
                     "success" if r["conclusion"] in ("success", "skipped", "neutral") else
                     "cancelled" if r["conclusion"] == "cancelled" else "failure")
            if out.get(r["name"]) != "failure":
                out[r["name"]] = state
        for s in self._api(f"repos/{self.repo}/commits/{sha}/status")["statuses"]:
            out[s["context"]] = {"success": "success", "pending": "pending"}.get(s["state"], "failure")
        return out

    def approved_by(self, number, login, sha):
        states = [r["state"] for r in self._list(f"repos/{self.repo}/pulls/{int(number)}/reviews")
                  if same(r["user"]["login"], login) and r["commit_id"] == sha and r["state"] != "COMMENTED"]
        return bool(states) and states[-1] == "APPROVED"

    def merge(self, number, sha):
        """(merged, GitHub's words)."""
        p = run(["gh", "api", f"repos/{self.repo}/pulls/{int(number)}/merge", "--method", "PUT",
                 "-f", f"sha={sha}", "-f", "merge_method=merge"])
        return p.returncode == 0, (p.stderr or p.stdout).strip()

    def status_words(self, sha, context):
        found = [s for s in self._api(f"repos/{self.repo}/commits/{sha}/status")["statuses"] if s["context"] == context]
        return found[0].get("description") or "" if found else ""

    def request_review(self, number, login):
        run(["gh", "api", f"repos/{self.repo}/pulls/{int(number)}/requested_reviewers", "--method", "POST",
             "-f", f"reviewers[]={login}"])

    def close_pull(self, number):
        self._api(f"repos/{self.repo}/pulls/{int(number)}", "PATCH", {"state": "closed"})

    def person(self, login):
        return self._api(f"users/{quote(login, safe='')}", missing_ok=True)

    def is_member(self, login):
        return run(["gh", "api", f"repos/{self.repo}/collaborators/{quote(login, safe='')}"]).returncode == 0

    def has_rules(self):
        """False where GitHub offers no rules (a private project on a free account)."""
        return run(["gh", "api", f"repos/{self.repo}/rulesets"]).returncode == 0

    def approval_rule(self):
        """The one rule on main that asks for the code owner's approval (never the checks), or None."""
        p = run(["gh", "api", f"repos/{self.repo}/rulesets"])
        if p.returncode:
            return None
        found = []
        for r in json.loads(p.stdout):
            rule = self._api(f"repos/{self.repo}/rulesets/{r['id']}")
            kinds = {x["type"]: x.get("parameters", {}) for x in rule["rules"]}
            on_main = {"~DEFAULT_BRANCH", "refs/heads/main"} & set(rule.get("conditions", {}).get("ref_name", {}).get("include", []))
            if (rule["enforcement"] == "active" and on_main and "required_status_checks" not in kinds
                    and kinds.get("pull_request", {}).get("require_code_owner_review")):
                found.append(rule)
        return found[0] if len(found) == 1 else None

    def trusted_ids(self):
        rule = self.approval_rule()
        return [a["actor_id"] for a in rule.get("bypass_actors", []) if a["actor_type"] == "User"] if rule else []

    def set_trusted(self, ids):
        """Make the people who may skip the approval exactly these. False where GitHub has no rules."""
        rule = self.approval_rule()
        if not rule:
            return False
        actors = [a for a in rule.get("bypass_actors", []) if a["actor_type"] != "User"]
        actors += [{"actor_id": i, "actor_type": "User", "bypass_mode": "pull_request"} for i in ids]
        body = {k: rule[k] for k in ("name", "target", "enforcement", "conditions", "rules")}
        self._api(f"repos/{self.repo}/rulesets/{rule['id']}", "PUT", {**body, "bypass_actors": actors})
        if sorted(self.trusted_ids()) != sorted(ids):
            raise Stop("GitHub did not take over the list of trusted people. Ask your AI agent to check the settings.")
        return True

    def auto_merge(self, node_id):
        """Ask GitHub to publish by itself once the approval is there."""
        query = ("mutation($id:ID!){enablePullRequestAutoMerge(input:{pullRequestId:$id,mergeMethod:MERGE})"
                 "{clientMutationId}}")
        return run(["gh", "api", "graphql", "-f", f"query={query}", "-f", f"id={node_id}"]).returncode == 0

    def comments(self, number):
        return self._list(f"repos/{self.repo}/issues/{number}/comments")

    def comment(self, number, body):
        self._api(f"repos/{self.repo}/issues/{number}/comments", "POST", {"body": body})

    def open_pulls(self):
        return self._list(f"repos/{self.repo}/pulls?state=open")

    def create_pull(self, title, body, head):
        return self._api(f"repos/{self.repo}/pulls", "POST",
                         {"title": title, "body": body, "head": head, "base": "main"})

    def pull_files(self, number):
        files = self._list(f"repos/{self.repo}/pulls/{int(number)}/files")
        return [name for f in files for name in (f["filename"], f.get("previous_filename")) if name]

    def branch_date(self, branch):
        """Date of the last commit on a branch on GitHub, or None if it was never sent."""
        found = self._api(f"repos/{self.repo}/commits?sha={quote(branch, safe='')}&per_page=1",
                          missing_ok=True)
        return found[0]["commit"]["committer"]["date"] if found else None


def repo_name(cwd="."):
    for name in ("TEAM_REPO", "ARIA_REPO"):
        if os.environ.get(name):
            return os.environ[name]
    url = run(["git", "remote", "get-url", "origin"], cwd=cwd).stdout.strip()
    found = re.search(r"github\.com[:/]([\w.-]+/[\w.-]+?)(\.git)?/?$", url)
    return found.group(1) if found else DEFAULT_REPO


# ---------------------------------------------------------------- areas

def load_areas(root):
    return json.loads((Path(root) / ".github" / "areas.json").read_text(encoding="utf-8"))["areas"]


def glob_re(glob):
    special = {"**/": "(?:.*/)?", "**": ".*", "*": "[^/]*"}
    out = ""
    for part in re.split(r"(\*\*/|\*\*|\*|<\w+>)", glob):
        if re.fullmatch(r"<\w+>", part):
            out += f"(?P{part}[^/]+)"
        else:
            out += special.get(part, re.escape(part))
    return out


def fill(template, values):
    for key, value in values.items():
        template = template.replace(f"<{key}>", value)
    return template


def area_of(path, areas):
    for area in areas:
        for glob in area["paths"]:
            found = re.fullmatch(glob_re(glob), path)
            if found:
                return fill(area["id"], found.groupdict())
    return "project"


def find_area(area_id, areas):
    """Return (area, its file patterns) for an id such as 'content/cardiac', or None."""
    for area in areas:
        found = re.fullmatch(glob_re(area["id"]), area_id)
        if found and all(re.fullmatch(r"[a-z0-9][a-z0-9_-]*", v) for v in found.groupdict().values()):
            return area, [fill(p, found.groupdict()) for p in area["paths"]]
    return None


# ---------------------------------------------------------------- check-outs

def parse_checkout(issue):
    block = re.search(r"```json\s*(\{.*?\})\s*```", issue.get("body") or "", re.S)
    try:
        data = json.loads(block.group(1)) if block else {}
    except ValueError:
        data = {}
    title = re.match(r"\[check-out\]\s*([^:]+):\s*(.*)", issue["title"])
    branch = str(data.get("branch") or "")
    area = str(data.get("area") or (title.group(1).strip() if title else ""))
    more = data.get("areas") if isinstance(data.get("areas"), list) else []
    return {
        "number": issue["number"],
        "area": area,
        "areas": list(dict.fromkeys([area, *map(str, more)])),
        "data": data,
        "what": title.group(2) if title else issue["title"],
        "person": (issue.get("assignees") or [issue["user"]])[0]["login"],
        "branch": branch if SAFE_BRANCH.fullmatch(branch) else "",
        "agent": str(data.get("agent") or ""),
        "created": issue["created_at"],
        "comments": issue.get("comments", 0),
        "url": issue["html_url"],
    }


def checkouts(gh):
    found = (parse_checkout(i) for i in gh.checkout_issues())
    return sorted((c for c in found if c["area"]), key=lambda c: c["number"])


def holder(items, area):
    """The lowest issue number holds the area."""
    return next((c for c in items if area in c["areas"]), None)


def checkout_body(login, what, data):
    listed = ", ".join(f"`{a}`" for a in data["areas"])
    return (f"**{login}** is working on {listed}: {what}\n\n"
            "Please do not change this while the check-out is open. "
            "To ask about it, comment here.\n\n"
            f"```json\n{json.dumps(data, indent=2)}\n```\n")


def lead_owned(codeowners, files):
    """The files CODEOWNERS gives to the lead: whole folders ("/content/") or single files."""
    patterns = [line.split()[0].lstrip("/") for line in codeowners.splitlines()
                if line.strip() and not line.startswith("#")]
    return [f for f in files if any(f == p or (p.endswith("/") and f.startswith(p)) for p in patterns)]


def same(a, b):
    return a.lower() == b.lower()


def when(text):
    return dt.datetime.fromisoformat(text.replace("Z", "+00:00"))


def ago(then, now):
    hours = (now - then).total_seconds() / 3600
    if hours < 1:
        return "less than an hour ago"
    if hours < 48:
        return f"{int(hours)} hour{'s' if hours >= 2 else ''} ago"
    return f"{int(hours // 24)} days ago"


def last_activity(gh, co):
    """Latest of: check-out opened, a comment by its holder, work sent to its branch."""
    times = [co["created"]]
    if co["comments"]:
        times += [c["created_at"] for c in gh.comments(co["number"])
                  if same(c["user"]["login"], co["person"])]
    if co["branch"]:
        times += filter(None, [gh.branch_date(co["branch"])])
    return max(map(when, times))


def open_pull(pulls, co):
    return next((p for p in pulls if p["head"]["ref"] == co["branch"]
                 and same(p["user"]["login"], co["person"])), None)


def is_stale(active, pull, now):
    # Work waiting for approval is never stale.
    return not pull and now - active > dt.timedelta(hours=STALE_HOURS)


# ---------------------------------------------------------------- commands

class Work:
    def __init__(self, gh, cwd, out=print, now=None, npm=None):
        self.gh, self.cwd, self.out, self.npm = gh, Path(cwd), out, npm
        self.now = now or dt.datetime.now(dt.timezone.utc)
        inside = run(["git", "rev-parse", "--show-toplevel", "--git-common-dir"], cwd=self.cwd)
        if inside.returncode:
            raise Stop("This folder is not the project. Go into the aria-survivorship folder and try again.")
        top, common = inside.stdout.splitlines()
        self.top = Path(top)
        self.root = (self.cwd / common).resolve().parent  # main folder, even from a worktree
        self.areas = load_areas(self.top)

    # ---- git helpers

    def git(self, *args, cwd=None, check=True):
        p = run(["git", *args], cwd=cwd or self.cwd)
        if check and p.returncode:
            raise Stop(f"'git {args[0]}' did not work. Ask your AI agent or Nickhill for help.\n"
                       f"{p.stderr.strip() or p.stdout.strip()}")
        return p

    def fetch(self):
        p = self.git("fetch", "--prune", "origin", check=False)
        if p.returncode:
            raise Stop("Could not get the latest version from GitHub. Check your internet connection. "
                       f"If it asks for a password, run: gh auth setup-git\n{p.stderr.strip()}")
        if not self.has_ref("origin/main"):
            raise Stop("GitHub has no 'main' branch yet. Ask Nickhill to publish the project first.")
        self.refresh_main()

    def refresh_main(self):
        """Bring the folder that shows the approved version up to date, unless it holds unsaved or unsent work."""
        folder = self.worktree_of("main")
        if not folder:
            return
        behind = self.git("rev-list", "--count", "HEAD..origin/main", cwd=folder).stdout.strip() != "0"
        if behind and (self.unsaved(folder) or
                       self.git("merge", "--ff-only", "--quiet", "origin/main", cwd=folder, check=False).returncode):
            self.out(f"Note: the copy of the approved version in {folder} was changed by hand, so it was not "
                     "brought up to date. Move those changes to a work folder, or undo them.")

    def has_ref(self, ref):
        return self.git("rev-parse", "--verify", "--quiet", ref, check=False).returncode == 0

    def branch_of(self, folder):
        return self.git("branch", "--show-current", cwd=folder).stdout.strip()

    def worktree_of(self, branch):
        folder = None
        for line in self.git("worktree", "list", "--porcelain").stdout.splitlines():
            if line.startswith("worktree "):
                folder = Path(line[9:])
            elif line == f"branch refs/heads/{branch}" and folder.is_dir():
                return folder
        return None

    def identity(self, folder, login):
        if self.git("config", "user.email", cwd=folder, check=False).stdout.strip():
            return []
        return ["-c", f"user.name={login}", "-c", f"user.email={login}@users.noreply.github.com"]

    def ahead(self, folder):
        return int(self.git("rev-list", "--count", "origin/main..HEAD", cwd=folder).stdout)

    def branch_files(self, folder):
        p = self.git("diff", "--name-only", "--no-renames", "-z", "origin/main...HEAD", cwd=folder)
        return [f for f in p.stdout.split("\0") if f]

    def unsaved(self, folder):
        p = self.git("status", "--porcelain", "-z", "--untracked-files=all", "--no-renames", cwd=folder)
        return [(e[:2], e[3:]) for e in p.stdout.split("\0") if e]

    def push(self, folder, branch):
        p = self.git("push", "-u", "origin", branch, cwd=folder, check=False)
        if p.returncode:
            if "rejected" in p.stderr:
                raise Stop("GitHub has newer work on this branch (perhaps from another computer).\n"
                           f"Run: {ME} sync   and then try again.")
            raise Stop("Your work is saved on this computer but could not be sent to GitHub. Check your "
                       f"internet connection; if it asks for a password run: gh auth setup-git\n{p.stderr.strip()}")

    # ---- finding the person's own check-out

    def mine(self, items, login, issue=None):
        own = [c for c in items if same(c["person"], login)]
        if issue:
            own = [c for c in own if c["number"] == issue]
            if not own:
                raise Stop(f"#{issue} is not one of your open check-outs. See: {ME} status")
        here = [c for c in own if c["branch"] == self.branch_of(self.top)]
        if here or len(own) == 1:
            return (here or own)[0]
        if not own:
            raise Stop(f'You have nothing checked out. Start with: {ME} start <area> "what you will do"')
        listed = ", ".join(f"#{c['number']} ({c['area']})" for c in own)
        raise Stop(f"You have several check-outs: {listed}. Add --issue NUMBER, or go into that work folder.")

    def workspace(self):
        """The work folder and branch that save, sync and finish act on."""
        branch = self.branch_of(self.top)
        if branch.startswith("work/"):
            return self.top, branch
        co = self.mine(checkouts(self.gh), self.gh.login())
        folder = self.worktree_of(co["branch"]) if co["branch"] else None
        if not folder:
            raise Stop(f"No work folder on this computer for #{co['number']} ({co['area']}).\n"
                       f"If you started it elsewhere, run: git fetch origin && git worktree add "
                       f".worktrees/{co['branch'][5:]} {co['branch']}")
        self.out(f"(using your work folder {folder})")
        if self.unsaved(self.top):
            self.out(f"Note: there are changes in {self.top} that are NOT in your work folder. "
                     "If they are yours, move them into the work folder.")
        return folder, co["branch"]

    def pull_state(self, pull):
        sha = pull["head"].get("sha")
        states = self.gh.checks(sha) if sha else {}
        failed = sorted(n for n, s in states.items() if s == "failure" and n != "rules")
        if failed:
            return f"stopped by a failed check ({', '.join(failed)})"
        if pull.get("auto_merge") or pull.get("requested_reviewers"):
            return f"waiting for {LEAD}'s Approve" + (", then publishes itself" if pull.get("auto_merge") else "")
        return "held, still being checked, or stopped"

    # ---- commands

    def status(self):
        if not self.git("fetch", "--prune", "origin", check=False).returncode and self.has_ref("origin/main"):
            self.refresh_main()
        items, pulls = checkouts(self.gh), self.gh.open_pulls()
        self.out(f"Who is working on what ({self.gh.repo})")
        if not items:
            self.out("\n  Nobody has anything checked out. Every area is free.")
        for co in items:
            active, pull = last_activity(self.gh, co), open_pull(pulls, co)
            flag = f"   [#{pull['number']} {self.pull_state(pull)}]" if pull else ""
            if is_stale(active, pull, self.now):
                flag = f"   [STALE: quiet for more than {STALE_HOURS} hours]"
            self.out(f"\n  {', '.join(co['areas'])}  -  {co['person']}{flag}")
            self.out(f"      doing: {co['what']}")
            self.out(f"      since {co['created'][:10]} ({ago(when(co['created']), self.now)}), "
                     f"last activity {ago(active, self.now)}"
                     + (f", using {co['agent']}" if co["agent"] else ""))
            self.out(f"      {co['url']}")
            for area in co["areas"]:
                first = holder(items, area)
                if first is not co:
                    self.out(f"      Came second for {area}: #{first['number']} holds it.")
        self.out("\nSent but not published yet")
        for p in pulls:
            draft = " (draft)" if p.get("draft") else ""
            self.out(f"  #{p['number']} {p['title']} - {p['user']['login']}{draft}: {self.pull_state(p)}\n      {p['html_url']}")
        if not pulls:
            self.out("  None.")
        answers = self.gh.review_issues()
        if answers:
            self.out("\nAnswers from experts, not yet handled")
            for i in answers:
                self.out(f"  #{i['number']} {i['title']} - {i['user']['login']}\n      {i['html_url']}")

    def list_areas(self):
        items = checkouts(self.gh)
        self.out("Areas you can check out\n")
        for area in self.areas:
            ids = [area["id"]]
            pattern = area["paths"][0]
            if "<" in area["id"]:
                files = sorted(self.top.glob(re.sub(r"<\w+>", "*", pattern)))
                found = [re.fullmatch(glob_re(pattern), f.relative_to(self.top).as_posix()) for f in files]
                ids = [fill(area["id"], m.groupdict()) for m in found if m] or ids
            self.out(f"{area['name']}: {area['description']}")
            for area_id in ids:
                co = holder(items, area_id)
                self.out(f"    {area_id:<46}" + (f"taken by {co['person']}" if co else "free"))

    def check_area(self, area):
        found = find_area(area, self.areas)
        if not found:
            raise Stop(f"There is no area called '{area}'. See the list with: {ME} areas")
        return found

    def start(self, area, what, agent=None, new=False):
        definition, paths = self.check_area(area)
        what = self.one_line(what)
        self.safe_place()
        self.fetch()
        if not new and "<" in definition["id"] and \
                self.git("cat-file", "-e", f"origin/main:{paths[0]}", check=False).returncode:
            raise Stop(f"There is no file {paths[0]} yet. Check the spelling with: {ME} areas\n"
                       "If you really are adding a new one, repeat the command with --new.")
        login = self.gh.login()
        items = checkouts(self.gh)
        co = holder(items, area)
        if co and same(co["person"], login):
            folder = self.worktree_of(co["branch"])
            raise Stop(f"You already have {area} (#{co['number']}). "
                       + (f"Keep working in: {folder}" if folder else
                          f"Its work folder is not on this computer. Run: git worktree add "
                          f".worktrees/{co['branch'][5:]} {co['branch']}   "
                          f"(if that fails, release it and start again)."))
        if co:
            raise Stop(f"{area} is taken by {co['person']}, who is doing: {co['what']}\n"
                       f"To talk to them, comment here: {co['url']}\n"
                       f"Meanwhile pick another area ({ME} areas). If they are not using it, see 'takeover'.")
        for other in items:
            if same(other["person"], login):
                self.out(f"Note: you also still have {other['area']} (#{other['number']}). "
                         "Work on one area at a time where you can.")
        return self.claim(area, what, login, agent)

    def one_line(self, text):
        text = " ".join((text or "").replace("`", "'").split())
        if not text:
            raise Stop("Please say in a few words what you will do, in quotes.")
        return text[:150]

    def new_branch(self, area, login):
        base = f"work/{area.replace('/', '-')}-{login}-{self.now:%y%m%d}"
        branch, n = base, 1
        while (self.has_ref(f"refs/heads/{branch}") or self.has_ref(f"refs/remotes/origin/{branch}")
               or (self.root / ".worktrees" / branch[5:]).exists()):
            n += 1
            branch = f"{base}-{n}"
        return branch

    def safe_place(self):
        """Work folders and the history must not lie where a cloud service copies files while they are written."""
        where = str(self.root)
        if re.search(r"CloudStorage|OneDrive|iCloud|Mobile Documents|Dropbox|Google ?Drive", where, re.I):
            raise Stop(f"The project lies in a folder that is synchronised with the cloud:\n  {where}\n"
                       "That can damage its history. Download it again into your home folder, and work there. "
                       "See docs/VERSION-CONTROL.md, \"OneDrive\".")
        if re.search(r"[/\\](Documents|Desktop)[/\\]", where + "/"):
            self.out("Note: on many computers Documents and Desktop are synchronised with the cloud, which can damage "
                     "the project's history. Your home folder is a safer place.")

    def claim(self, area, what, login, agent):
        branch = self.new_branch(area, login)
        block = {"area": area, "areas": [area], "branch": branch, "agent": agent or "",
                 "started": self.now.strftime("%Y-%m-%dT%H:%M:%SZ"), "note": what}
        issue = self.gh.create_issue(f"[check-out] {area}: {what}", checkout_body(login, what, block), login)
        number = issue["number"]
        if LABEL not in [label["name"] for label in issue.get("labels", [])]:
            self.give_back(number, "Closing: the check-out label could not be added.")
            raise Stop(f"GitHub did not let you mark the check-out. Ask Nickhill to add you to {self.gh.repo}.")
        # Two people can start at the same moment: look again, lowest number wins.
        winner = holder(checkouts(self.gh), area)
        if winner and winner["number"] < number:
            self.give_back(number, f"Closing: #{winner['number']} checked out this area first.")
            raise Stop(f"{winner['person']} took {area} a moment before you ({winner['url']}).\n"
                       f"Your check-out #{number} has been closed. Please pick another area.")
        folder = self.root / ".worktrees" / branch[5:]
        made = self.git("worktree", "add", "--no-track", "-b", branch, str(folder), "origin/main", check=False)
        if made.returncode:
            self.give_back(number, "Closing: the work folder could not be created.")
            raise Stop(f"Could not create the work folder, so the check-out was closed again.\n{made.stderr.strip()}")
        self.out(f"Done. {area} is yours (check-out #{number}): {issue['html_url']}\n\n"
                 f"Make your changes ONLY inside this folder:\n  {folder}\n\n"
                 f'From that folder:  {ME} save "what you changed"\n'
                 f'When ready:        {ME} publish "what changed, for a reader"')
        return folder

    def give_back(self, number, reason):
        self.gh.comment(number, reason)
        self.gh.close_issue(number)

    def note(self, text, issue=None):
        co = self.mine(checkouts(self.gh), self.gh.login(), issue)
        if not text.strip():
            raise Stop("The note is empty.")
        self.gh.comment(co["number"], text.strip())
        self.out(f"Note added to #{co['number']} ({co['area']}): {co['url']}")

    def save(self, message, instructions=None, effect=None):
        folder, branch = self.workspace()
        message = message.strip()
        if not message:
            raise Stop("Please say what you changed, in quotes.")
        login = self.gh.login()
        changed = self.unsaved(folder)
        risky = [path for state, path in changed if "D" not in state and RISKY_FILE.search(path)]
        if risky:
            raise Stop("Not saved. These files could hold passwords or patient data, and the project is public:\n  "
                       + "\n  ".join(risky) + "\nMove them out of the project folder and save again.")
        import instructions as rule
        # A check can ask for words after the files were saved, so words alone are saved too
        if changed or (effect and effect.strip()) or rule.explained(instructions):
            note = self.instructions_note(folder, [path for _, path in changed], instructions)
            self.git("add", "-A", cwd=folder)
            if effect and effect.strip():
                note += ["-m", f"Clinical-effect: {' '.join(effect.split())}"]
            # One block at the end, so that git and the checks find both lines
            note = ["-m", "\n".join(n for n in note if n != "-m")] if note else []
            empty = [] if changed else ["--allow-empty"]
            self.git(*self.identity(folder, login), "commit", *empty, "-m", message, *note, cwd=folder)
        else:
            self.out("No new changes since your last save.")
        if not self.ahead(folder):
            self.out("Nothing to send to GitHub yet.")
            return
        self.push(folder, branch)
        self.out(f"Saved and sent to GitHub (branch {branch}).")
        self.widen(folder, branch, login)
        self.warn_outside(folder, branch, login)

    def widen(self, folder, branch, login):
        """One check-out for each task: free areas the change reaches into are added to it."""
        items = checkouts(self.gh)
        co = next((c for c in items if c["branch"] == branch and same(c["person"], login)), None)
        if not co:
            return
        shared = {a["id"] for a in self.areas if a.get("shared")}
        touched = dict.fromkeys(area_of(f, self.areas) for f in self.branch_files(folder))
        added = [a for a in touched if a not in co["areas"] and a not in shared and not holder(items, a)]
        if added:
            data = {**co["data"], "area": co["area"], "areas": co["areas"] + added}
            self.gh.set_body(co["number"], checkout_body(co["person"], co["what"], data))
            self.out(f"Also reserved for you: {', '.join(added)}")

    def instructions_note(self, folder, files, instructions):
        """The rule of 22 December 2026: at every save the instructions are reviewed, and updated where needed."""
        import instructions as rule
        text = " ".join((instructions or "").split())
        open_items = rule.to_review(files, rule.load_rules(folder))
        if open_items and not rule.explained(text):
            raise Stop("Not saved yet. Your change may make these instructions wrong:\n" + rule.listing(open_items)
                       + "\nRead them and update what has changed. Then save again and say what you did:\n"
                         f'  {ME} save "what you changed" --instructions "what you updated, or why nothing needs changing"')
        return ["-m", f"{rule.TRAILER}: {text}"] if text else []

    def warn_outside(self, folder, branch, login):
        items = checkouts(self.gh)
        co = next((c for c in items if c["branch"] == branch and same(c["person"], login)), None)
        if not co:
            self.out(f"\nWARNING: you have no open check-out for this folder any more (released or taken over). "
                     f"See: {ME} status")
            return
        outside = {}
        for path in self.branch_files(folder):
            area = area_of(path, self.areas)
            if area not in co["areas"] and not next((a.get("shared") for a in self.areas if a["id"] == area), False):
                outside.setdefault(area, []).append(path)
        if outside:
            self.out(f"\nWARNING: you changed files outside your check-out ({', '.join(co['areas'])}):")
        for area, paths in outside.items():
            other = holder(items, area)
            owner = (f"held by your other task #{other['number']}; finish that first"
                     if other and same(other["person"], login) else
                     f"TAKEN by {other['person']} - undo these changes or talk to them: {other['url']}"
                     if other else "nobody has it; keep such changes small")
            self.out(f"  {area}: {owner}\n    " + "\n    ".join(paths))

    def sync(self):
        self.bring_up_to_date(*self.workspace())

    def bring_up_to_date(self, folder, branch):
        if self.unsaved(folder):
            raise Stop(f'You have changes that are not saved. First run: {ME} save "what you changed"')
        self.fetch()
        login = self.gh.login()
        for ref in (f"origin/{branch}", "origin/main"):
            if not self.has_ref(ref):
                continue
            merge = self.git(*self.identity(folder, login), "merge", "--no-edit", ref, cwd=folder, check=False)
            if merge.returncode:
                clashes = self.git("diff", "--name-only", "--diff-filter=U", cwd=folder).stdout.split("\n")
                self.git("merge", "--abort", cwd=folder, check=False)
                if not any(clashes):
                    raise Stop(f"Could not bring in the latest changes.\n{merge.stderr.strip()}")
                raise Stop("Someone else changed the same lines as you, so the two versions cannot be combined "
                           "automatically.\nNothing was lost: your folder is as it was. The files are:\n  "
                           + "\n  ".join(filter(None, clashes))
                           + "\nAsk your AI agent to combine both versions carefully, or ask Nickhill. "
                             f"You can leave a note with: {ME} note \"...\"")
        self.out("Your work folder is up to date with the latest version.")

    def packages_ready(self, folder):
        """Does this folder, or else the main folder, have every package in the version that is asked for?"""
        try:
            asked = json.loads((folder / "package.json").read_text(encoding="utf-8"))
        except (OSError, ValueError):
            return True
        wanted = {**asked.get("dependencies", {}), **asked.get("devDependencies", {})}
        for name, version in wanted.items():
            for place in (folder, self.root):
                file = place / "node_modules" / name / "package.json"
                if file.exists():
                    if json.loads(file.read_text(encoding="utf-8")).get("version") != version:
                        return False
                    break
            else:
                return False
        return any((d / "node_modules").is_dir() for d in (folder, self.root))

    def run_checks(self, folder):
        if not self.npm or not (folder / "package.json").exists():
            self.out("Checks were not run here (npm is not installed). GitHub will run them.")
            return
        steps = [["run", "check"]]
        if not self.packages_ready(folder):
            self.out("Installing the packages that this version needs...")
            steps.insert(0, ["ci"])
        self.out("Running the checks (this can take a few minutes)...")
        for step in steps:
            p = run([self.npm, *step], cwd=folder)
            if p.returncode:
                tail = "\n".join((p.stdout + p.stderr).strip().splitlines()[-30:])
                raise Stop(f"The checks failed, so nothing was sent for approval. Ask your AI agent to fix "
                           f"this, save, and run finish again.\n\n{tail}")
        self.out("Checks passed.")

    def ask_tool(self, folder, name):
        """Run one of GitHub's checks here first. Returns what it says when the change does not pass."""
        tool = folder / "tools" / name
        if tool.exists():
            p = run([sys.executable, str(tool), "--base", "origin/main", "--root", str(folder)], cwd=folder)
            if p.returncode:
                return (p.stdout or p.stderr).strip()
        return ""

    def finish(self, summary, check=False):
        folder, branch = self.workspace()
        summary = summary.strip()
        if not summary:
            raise Stop("Please give a short summary for the reviewer, in quotes.")
        login = self.gh.login()
        co = next((c for c in checkouts(self.gh) if c["branch"] == branch and same(c["person"], login)), None)
        if not co:
            raise Stop(f"There is no open check-out of yours for this work folder. See: {ME} status\n"
                       "Your saved work is still here.")
        self.bring_up_to_date(folder, branch)
        if not self.ahead(folder):
            raise Stop("There are no changes to send for approval yet.")
        missing = self.ask_tool(folder, "instructions.py")
        if missing:
            raise Stop(f"Not sent for approval yet.\n{missing}")
        if check:  # GitHub runs them once; here only on request
            self.run_checks(folder)
        self.out(self.ask_tool(folder, "rules.py"))  # not a stop: the lead may override it on the pull request
        self.push(folder, branch)
        self.widen(folder, branch, login)
        pull = open_pull(self.gh.open_pulls(), co)
        if not pull:
            files = self.branch_files(folder)
            body = (f"{summary}\n\nArea: `{co['area']}`\n\nFiles changed:\n"
                    + "".join(f"- `{f}`\n" for f in files[:100]) + f"\nCloses #{co['number']}\n")
            pull = self.gh.create_pull(f"{co['area']}: {summary.splitlines()[0]}"[:200], body, branch)
        preview = settings(folder).get("preview", "").replace("NUMBER", str(pull["number"]))
        self.out(f"\nSent: {pull['html_url']}\n"
                 + (f"Preview (ready in a few minutes): {preview}\n" if preview else "") +
                 "Your check-out closes by itself when the change is published.")
        self.warn_outside(folder, branch, login)
        return pull

    def publish(self, summary=None, pause=time.sleep):
        """Send the change, wait for GitHub's checks, and put it live; or leave it to publish itself after approval."""
        folder, branch = self.workspace()
        summary = summary or self.git("log", "-1", "--format=%s", cwd=folder).stdout.strip()
        number = self.finish(summary)["number"]
        login, pull = self.gh.login(), self.gh.pull(number)
        sha = pull["head"]["sha"]
        required = self.gh.required_checks() or ["app", "tools", "guard", "instructions", "rules"]
        files = self.branch_files(folder)
        lead = self.approved_json(SETTINGS).get("lead", "")  # never from the change itself
        trusted = [t.lower() for t in self.approved_json(SETTINGS).get("trusted", [])]
        covered = set(self.approved_json(".github/rules.json").get("approval_covers", []))
        self.out("\nWaiting for the checks on GitHub (usually a few minutes)...")
        for _ in range(TRIES):
            states = self.gh.checks(sha)
            failed = sorted(n for n in required if states.get(n) in ("failure", "cancelled"))
            if failed == ["rules"] and lead and not same(login, lead):
                stopped = set(re.findall(r"R\d+", self.gh.status_words(sha, "rules")))
                if stopped and stopped <= covered:  # the lead's Approve is all it needs
                    return self.wait_for_lead(number, pull, lead)
            if failed:
                raise Stop(f"Not published: these checks failed: {', '.join(failed)}. See {pull['html_url']}\n"
                           "Nothing is lost. Fix it, save, and publish again. If it is 'rules', a fixed rule stands "
                           "in the way: see RULES.md before anything else.")
            if all(states.get(n) == "success" for n in required):
                break
            pause(PAUSE)
        else:
            raise Stop(f"The checks are still running: {pull['html_url']}\nRun publish again in a while.")

        owners = self.git("show", "origin/main:.github/CODEOWNERS", check=False).stdout
        if (lead and not same(login, lead) and login.lower() not in trusted and lead_owned(owners, files)
                and not any(self.gh.approved_by(number, a, sha) for a in [lead, *trusted] if not same(a, login))):
            return self.wait_for_lead(number, pull, lead)
        merged, words = self.gh.merge(number, sha)
        if not merged:
            if "review" in words.lower():
                return self.wait_for_lead(number, pull, lead)
            raise Stop(f"Not published: {words}\n{pull['html_url']}")
        live = settings(folder).get("preview", "").split("pr/")[0]
        self.out(f"\nPublished: {pull['html_url']}" + (f"\nThe website catches up in a few minutes: {live}" if live else ""))
        self.fetch()
        if same(login, lead) and SETTINGS in files:
            self.sync_trust()
        return True

    def approved_json(self, path):
        """A settings file as approved, not as the change being sent has it."""
        p = self.git("show", f"origin/main:{path}", check=False)
        return json.loads(p.stdout) if p.returncode == 0 else {}

    def wait_for_lead(self, number, pull, lead):
        self.gh.request_review(number, lead)
        itself = self.gh.auto_merge(pull["node_id"])
        self.out(f"\nWaiting for {LEAD}'s Approve: {pull['html_url']}\n"
                 + ("It publishes itself after that. There is nothing more for you to do." if itself else
                    "After the approval, run publish again."))
        return False

    def release(self, issue=None):
        login = self.gh.login()
        co = self.mine(checkouts(self.gh), login, issue)
        pull = open_pull(self.gh.open_pulls(), co)
        if pull:  # closed first, so that nothing abandoned can publish itself
            self.gh.close_pull(pull["number"])
            self.out(f"Closed the open change #{pull['number']}; it can be opened again: {pull['html_url']}")
        self.give_back(co["number"], f"Released by {login}.")
        self.out(f"Released {', '.join(co['areas'])} (#{co['number']}). Free for others now.")
        folder = self.worktree_of(co["branch"]) if co["branch"] else None
        if folder:
            self.out(f"Nothing was deleted. Your files are still in {folder}")

    def trust(self, login, stop=False):
        """Let a colleague publish without the lead's approval, or end that. The checks still apply to them."""
        folder, _ = self.workspace()
        facts = settings(folder)
        lead = facts.get("lead", "")
        if not same(self.gh.login(), lead):
            raise Stop(f"Only {LEAD} can give or end this.")
        person = self.gh.person(login)
        if not person:
            raise Stop(f"There is no GitHub user '{login}'.")
        login = person["login"]
        if same(login, lead):
            raise Stop("The lead needs no permission.")
        if not stop and not self.gh.is_member(login):
            raise Stop(f"{login} is not invited to {self.gh.repo} yet, or has not accepted.")
        others = [t for t in facts.get("trusted", []) if not same(t, login)]
        facts["trusted"] = others if stop else others + [login]
        (folder / SETTINGS).write_text(json.dumps(facts, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
        owners_file = folder / ".github" / "CODEOWNERS"
        if owners_file.exists():  # so that their Approve counts on other people's changes
            names = [f"@{n}" for n in [lead, *facts["trusted"]]]
            lines = [f"{line.split()[0]} {' '.join(names)}" if line.strip() and not line.startswith("#") else line
                     for line in owners_file.read_text(encoding="utf-8").splitlines()]
            owners_file.write_text("\n".join(lines) + "\n", encoding="utf-8")
        applied, ruled = True, self.gh.has_rules()
        if stop and ruled:  # ending trust takes effect at once; giving it, only once the approved list says so
            applied = self.gh.set_trusted([i for i in self.gh.trusted_ids() if i != person["id"]])
        self.out(f"{login} {'can no longer publish' if stop else 'will be able to publish'} without your approval"
                 f"{'' if stop and ruled else ', once you publish this list'}." if applied else
                 f"COULD NOT change GitHub for {login}: there is no single approval rule for main. "
                 "Ask your AI agent to check the rules now; they may still be able to publish.")
        self.out(f"Save and publish this work folder:\n  {folder}\n"
                 "It changes safeguards, so it needs your OVERRIDE R9 line, with your words.")

    def sync_trust(self):
        """Give GitHub exactly the trusted people of the approved list."""
        approved = self.git("show", f"origin/main:{SETTINGS}", check=False)
        names = json.loads(approved.stdout).get("trusted", []) if approved.returncode == 0 else []
        ids = [p["id"] for p in map(self.gh.person, names) if p]
        if self.gh.set_trusted(ids):
            self.out("Publishing without approval is now allowed for: " + (", ".join(names) or "nobody else"))

    def takeover(self, area, what=None, agreed=False, agent=None):
        self.check_area(area)
        self.fetch()
        login = self.gh.login()
        items = checkouts(self.gh)
        co = holder(items, area)
        if not co:
            raise Stop(f'{area} is free. Just use: {ME} start {area} "what you will do"')
        if same(co["person"], login):
            raise Stop(f"{area} is already yours (#{co['number']}).")
        active = last_activity(self.gh, co)
        if not agreed and not is_stale(active, open_pull(self.gh.open_pulls(), co), self.now):
            raise Stop(f"{co['person']} is still using {area} (last activity {ago(active, self.now)}, "
                       f"or waiting for approval). Ask them here: {co['url']}\n"
                       "Only if they have said yes, repeat the command with --agreed.")
        what = self.one_line(what or f"continuing: {co['what']}")
        reason = "as agreed" if agreed else f"quiet for more than {STALE_HOURS} hours"
        kept = f" Saved work stays on branch `{co['branch']}`; nothing was deleted." if co["branch"] else ""
        self.gh.comment(co["number"], f"@{co['person']}: {login} is taking over `{area}` ({reason}).{kept}")
        for old in [c for c in items if area in c["areas"]]:
            self.gh.close_issue(old["number"])
        folder = self.claim(area, what, login, agent)
        if co["branch"] and self.has_ref(f"refs/remotes/origin/{co['branch']}"):
            self.out(f"\n{co['person']} had saved work. To bring it into your folder, run there: "
                     f"git merge origin/{co['branch']}")


def main(argv=None):
    ap = argparse.ArgumentParser(prog=ME, description="Check out an area, work on it, send it for approval.")
    sub = ap.add_subparsers(dest="cmd", required=True, metavar="command")

    def command(name, text):
        return sub.add_parser(name, help=text, description=text)

    command("status", "who has what, and what is waiting for approval")
    command("areas", "list the areas and whether each is free")
    p = command("start", "check out an area and create your work folder")
    p.add_argument("area")
    p.add_argument("what", help="what you will do, in quotes")
    p.add_argument("--agent", default=os.environ.get("AI_AGENT", ""), help="name of your AI agent")
    p.add_argument("--new", action="store_true", help="you are adding a late effect or cancer that does not exist yet")
    p = command("note", "add a comment to your check-out")
    p.add_argument("text")
    p.add_argument("--issue", type=int)
    p = command("save", "save your changes and send them to GitHub")
    p.add_argument("message")
    p.add_argument("--instructions", help="what you updated in the instructions, or why nothing needs changing")
    p.add_argument("--effect", help="if the tool now recommends something else for a patient: what changes, for whom, and why")
    command("sync", "bring the latest approved version into your work folder")
    p = command("publish", "send, wait for the checks and put the change live (or after the lead's approval)")
    p.add_argument("summary", nargs="?", help="one line for the reader of the change")
    p = command("finish", "send your change without publishing it, to show it first")
    p.add_argument("summary")
    p.add_argument("--check", action="store_true", help="also run the checks on this computer")
    command("release", "give up your check-out").add_argument("--issue", type=int)
    p = command("trust", "lead only: let a colleague publish without your approval (--stop ends it)")
    p.add_argument("login")
    p.add_argument("--stop", action="store_true")
    p = command("takeover", "take an area from someone who is quiet or has agreed")
    p.add_argument("area")
    p.add_argument("what", nargs="?")
    p.add_argument("--agreed", action="store_true", help="the current holder has said yes")
    p.add_argument("--agent", default=os.environ.get("AI_AGENT", ""))
    args = vars(ap.parse_args(argv))
    cmd = args.pop("cmd")
    for stream in (sys.stdout, sys.stderr):  # names in any language, on any console
        stream.reconfigure(errors="replace")
    try:
        work = Work(GitHub(repo_name()), os.getcwd(), npm=shutil.which("npm"))
        getattr(work, "list_areas" if cmd == "areas" else cmd)(**args)
    except Stop as problem:
        print(f"\nStopped: {problem}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
