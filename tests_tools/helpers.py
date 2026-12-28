"""Shared test setup: a fake GitHub and a throwaway project with a local 'origin'.
Scratch files live in tests_tools/.scratch and are removed after each test."""
import datetime as dt
import os
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
sys.path.insert(0, str(ROOT / "tools"))
import work  # noqa: E402

NOW = dt.datetime(2026, 12, 22, 12, 0, tzinfo=dt.timezone.utc)


def run_tool(name, *args):
    return subprocess.run([sys.executable, str(ROOT / "tools" / name), *args], capture_output=True, text=True)


def stamp(hours_ago=0):
    return (NOW - dt.timedelta(hours=hours_ago)).strftime("%Y-%m-%dT%H:%M:%SZ")


class FakeGitHub:
    repo = "nbhakta82/aria-survivorship"

    def __init__(self, user="maria"):
        self.user, self.issues, self.notes, self.pulls, self.branch_dates = user, {}, {}, [], {}
        self.next, self.drop_label, self.rival = 1, False, None
        self.states = {name: "success" for name in ("app", "tools", "guard", "instructions", "rules")}
        self.merged, self.waiting, self.asked = [], [], []
        self.bypass, self.words = set(), ""

    def add_issue(self, title, body, person, hours_ago=0, labels=("check-out",)):
        number, self.next = self.next, self.next + 1
        self.issues[number] = {
            "number": number, "title": title, "body": body, "state": "open",
            "user": {"login": person}, "assignees": [{"login": person}],
            "labels": [{"name": n} for n in labels], "created_at": stamp(hours_ago),
            "comments": 0, "html_url": f"https://github.com/{self.repo}/issues/{number}"}
        return self.issues[number]

    def login(self):
        return self.user

    def checkout_issues(self):
        return [i for i in self.issues.values()
                if i["state"] == "open" and any(x["name"] == "check-out" for x in i["labels"])]

    def create_issue(self, title, body, assignee):
        if self.rival:  # somebody else's check-out lands just before ours
            self.add_issue(f"[check-out] {self.rival}: first", "", "ben")
            self.rival = None
        return self.add_issue(title, body, assignee, labels=() if self.drop_label else ("check-out",))

    def close_issue(self, number):
        self.issues[number]["state"] = "closed"

    def comments(self, number):
        return self.notes.get(number, [])

    def comment(self, number, body, person=None, hours_ago=0):
        self.notes.setdefault(number, []).append(
            {"user": {"login": person or self.user}, "body": body, "created_at": stamp(hours_ago)})
        self.issues[number]["comments"] += 1

    def open_pulls(self):
        return self.pulls

    def create_pull(self, title, body, head):
        number = 100 + len(self.pulls)
        self.pulls.append({"number": number, "title": title, "body": body, "head": {"ref": head},
                           "user": {"login": self.user},
                           "html_url": f"https://github.com/{self.repo}/pull/{number}"})
        return self.pulls[-1]

    def branch_date(self, branch):
        return self.branch_dates.get(branch)

    def set_body(self, number, body):
        self.issues[number]["body"] = body

    def review_issues(self):
        return [i for i in self.issues.values() if i["state"] == "open" and i["title"].startswith("[review")]

    def pull(self, number):
        found = next(p for p in self.pulls if p["number"] == number)
        return {**found, "head": {**found["head"], "sha": "abc"}, "node_id": number}

    def required_checks(self):
        return []

    def checks(self, sha):
        return self.states

    def approved_by(self, number, login, sha):
        return False

    def merge(self, number, sha):
        self.merged.append(number)
        return True, ""

    def status_words(self, sha, context):
        return self.words

    def request_review(self, number, login):
        self.asked.append(login)

    def close_pull(self, number):
        self.pulls = [p for p in self.pulls if p["number"] != number]

    def person(self, login):
        return {"login": login, "id": login}

    def is_member(self, login):
        return True

    def has_rules(self):
        return True

    def trusted_ids(self):
        return sorted(self.bypass)

    def set_trusted(self, ids):
        self.bypass = set(ids)
        return True

    def auto_merge(self, node_id):
        self.waiting.append(node_id)
        return True


def sh(cwd, *args):
    if str(cwd).endswith(".git"):  # some setups refuse to discover bare repositories
        args = (f"--git-dir={cwd}", *args)
    p = subprocess.run(["git", *args], cwd=cwd, capture_output=True, text=True)
    if p.returncode:
        raise AssertionError(f"git {args}: {p.stderr}")
    return p.stdout.strip()


def write(folder, path, text):
    target = Path(folder) / path
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(text, encoding="utf-8")


CARDIAC = "src/survivorship/content/late-effects/cardiac.json"


class Scratch(unittest.TestCase):
    """A temporary folder, with git isolated from the user's own settings."""

    def setUp(self):
        (HERE / ".scratch").mkdir(exist_ok=True)
        self.addCleanup(lambda: any((HERE / ".scratch").iterdir()) or (HERE / ".scratch").rmdir())
        self.tmp = Path(tempfile.mkdtemp(dir=HERE / ".scratch"))
        self.addCleanup(shutil.rmtree, self.tmp, ignore_errors=True)
        saved = dict(os.environ)
        self.addCleanup(lambda: (os.environ.clear(), os.environ.update(saved)))
        # EMAIL stops git looking the machine's name up, which can take seconds.
        os.environ.update(GIT_CONFIG_GLOBAL=os.devnull, GIT_CONFIG_NOSYSTEM="1", EMAIL="test@example.org")
        for name in [n for n in os.environ if n.startswith(("GIT_AUTHOR", "GIT_COMMITTER", "GITHUB_"))]:
            del os.environ[name]


class Project(Scratch):
    def setUp(self):
        super().setUp()
        self.remote = self.tmp / "origin.git"
        sh(self.tmp, "init", "-q", "--bare", "-b", "main", str(self.remote))
        self.seed = self.clone("seed")
        write(self.seed, ".github/areas.json", (ROOT / ".github/areas.json").read_text(encoding="utf-8"))
        write(self.seed, ".gitignore", ".worktrees/\n")
        write(self.seed, CARDIAC, "line one\n")
        write(self.seed, "docs/notes.md", "notes\n")
        self.upstream("first")
        self.local = self.clone("local")
        self.gh = FakeGitHub()
        self.log = []

    def clone(self, name):
        folder = self.tmp / name
        sh(self.tmp, "clone", "-q", str(self.remote), str(folder))
        sh(folder, "config", "user.name", "Test")
        sh(folder, "config", "user.email", "test@example.org")
        if name == "local":  # exercise the fallback identity from the GitHub login
            sh(folder, "config", "--unset", "user.name")
            sh(folder, "config", "--unset", "user.email")
        return folder

    def upstream(self, message):
        sh(self.seed, "add", "-A")
        sh(self.seed, "commit", "-qm", message)
        sh(self.seed, "push", "-q", "origin", "HEAD:main")

    def work(self, folder=None, npm=None, now=NOW):
        return work.Work(self.gh, folder or self.local, out=self.log.append, now=now, npm=npm)

    def said(self):
        return "\n".join(self.log)
