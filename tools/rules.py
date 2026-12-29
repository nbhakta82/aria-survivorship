#!/usr/bin/env python3
"""Checks a change against the fixed rules in RULES.md.

On your computer, before asking for approval:   python3 tools/rules.py --base origin/main
On GitHub, for a pull request:                  python3 tools/rules.py --pull 12
On GitHub the rules and this program come from the approved version, never from the change itself; the change is only
read as text. The result is the commit status "rules". Standard library only.
"""
import argparse
import json
import os
import re
import sys
from pathlib import Path

from work import RISKY_FILE, GitHub, Stop, glob_re, repo_name, run

RULES = ".github/rules.json"
MARK = "<!-- aria-rules -->"
NAMES = {"R1": "The sources come first, in this order", "R2": "Nothing clinical without its source",
         "R3": "Only experts approve content", "R4": "The look is ARIA's", "R5": "Unknown is never \"no risk\"; tests stay",
         "R6": "Identifiers are permanent", "R7": "No patient data, no network, no storage",
         "R8": "The module stays separate", "R9": "The safeguards protect themselves", "R10": "Say what changes for patients"}
CONTENT = "src/survivorship/content/"


def matches(path, globs):
    return any(re.fullmatch(glob_re(g), path) for g in globs)


def parse(text):
    try:
        return json.loads(text) if text else None
    except ValueError:
        return None


def identifiers(data):
    """Every value of 'id' and every ARIA plan ID in a content file."""
    found = set()

    def walk(x):
        if isinstance(x, dict):
            if isinstance(x.get("id"), str):
                found.add(x["id"])
            found.update(i for i in x.get("ariaPlanIds") or [] if isinstance(i, str))
            for v in x.values():
                walk(v)
        elif isinstance(x, list):
            for v in x:
                walk(v)
    walk(data)
    return found


def blocks(text):
    """The fixed parts of a document: <!-- fixed: R9 --> ... <!-- /fixed -->"""
    return re.findall(r"<!-- fixed: (R\d+) -->(.*?)<!-- /fixed -->", text or "", re.S)


def count(text, what):
    return len(re.findall(what, text or ""))


# How tests, and switched-off tests, look in JavaScript and Python
CASES = r"\b(?:test|it)(?:\.each)?\s*\(|\bdef test_"
CLAIMS = r"\b(?:expect|ok)\s*\(|\bassert\b|\bself\.assert\w+\("
OFF = r"\b(?:test|it|describe)\.(?:skip|only|todo)\b|\bskip(?:If|Unless|Test|if)?\s*\(|\bxfail\b"
# Also counted on their own, so that an added "assert" or a removed "skip(" cannot make up for a lost JavaScript one
JS_CASES = r"\b(?:test|it)(?:\.each)?\s*\("
JS_CLAIMS = r"\b(?:expect|ok)\s*\("
JS_OFF = r"\b(?:test|it|describe)\.(?:skip|only|todo)\b"


def pick(item, keys):
    return {k: item.get(k) for k in keys}


def sources(path, old, new):
    """R1 and R2: a clinical value that changed although its source did not."""
    out = []
    if not isinstance(old, dict) or not isinstance(new, dict):
        return out
    if path.startswith(CONTENT + "late-effects/"):
        about = pick(old, ("source", "riskFactors")) == pick(new, ("source", "riskFactors"))
        before = {t.get("id"): t for t in old.get("risk", [])}
        for tier in new.get("risk", []):
            was = before.get(tier.get("id"))
            if was and was.get("when") != tier.get("when") and about and was.get("evidence") == tier.get("evidence"):
                out.append(("R2", f"{path}: the rule for the risk group \"{tier.get('label')}\" changed, but not its evidence or source."))
        old_items, new_items = old.get("surveillance", []), new.get("surveillance", [])
        for index, item in enumerate(new_items):
            was = old_items[index] if len(old_items) == len(new_items) else next((o for o in old_items if o.get("text") == item.get("text")), None)
            if not was or was.get("test") != item.get("test"):
                continue
            if was.get("basis") == "ighg" and item.get("basis") != "ighg":
                out.append(("R1", f"{path}: \"{item.get('text')}\" no longer follows IGHG (now {item.get('basis')})."))
            values = ("when", "unless", "schedule", "start", "end", "early", "strength")
            if pick(was, values) != pick(item, values) and was.get("evidence") == item.get("evidence") and old.get("source") == new.get("source"):
                out.append(("R2", f"{path}: who gets \"{item.get('text')}\", or when, changed, but not its evidence or source."))
    if path.startswith(CONTENT + "regimens/"):
        before = {r.get("id"): r for r in old.get("regimens", [])}
        for regimen in new.get("regimens", []):
            was = {e.get("agent"): e for e in (before.get(regimen.get("id")) or {}).get("exposures", [])}
            for e in regimen.get("exposures", []):
                o = was.get(e.get("agent"))
                if o and o.get("dose") != e.get("dose") and pick(o, ("basis", "pages")) == pick(e, ("basis", "pages")):
                    out.append(("R2", f"{path}: {regimen.get('id')}, {e.get('agent')}: the dose changed from {o.get('dose')} to {e.get('dose')}, but not its calculation or page."))
    if path == CONTENT + "exposures.json":
        a, b = old.get("anthracyclineFactors", {}), new.get("anthracyclineFactors", {})
        if a.get("factors") != b.get("factors") and a.get("source") == b.get("source"):
            out.append(("R2", f"{path}: an anthracycline conversion factor changed, but not its source."))
    return out


def proposals(old, new):
    """R4: only the director approves a proposal, and only an approved one is built."""
    def states(text):
        table = (text or "").split("## Status", 1)[-1].split("\n## ", 1)[0]
        return {m[1]: m[2].strip() for m in re.finditer(r"^\| (\d+) \|[^|]*\|[^|]*\| ([^|]*) \|", table, re.M)}
    before, out = states(old), []
    for number, state in states(new).items():
        was = before.get(number, "")
        if state != was and re.match(r"Approved", state):
            out.append(("R4", f"Proposal {number} is set to \"{state}\". Only the director approves proposals."))
        elif state != was and re.match(r"(Being built|Live)", state) and not re.match(r"(Approved|Being built)", was):
            out.append(("R4", f"Proposal {number} is set to \"{state}\", but it was not approved (\"{was}\")."))
    return out


def evaluate(files, before, after, rules):
    """`before(path)` and `after(path)` give the text of a file, or None. Returns [(rule, what)]."""
    out = []
    for path in files:
        for group in rules["fixed"]:
            if matches(path, group["files"]):
                out.append((group["rule"], f"{path} is fixed."))
        old, new = before(path), after(path)
        if new is not None and RISKY_FILE.search(path):
            out.append(("R7", f"{path} is a kind of file that may hold patient data or passwords."))
        if path.startswith(CONTENT) and path.endswith(".json"):
            a, b = parse(old), parse(new)
            if isinstance(b, dict) and b.get("reviewed") is True and not (isinstance(a, dict) and a.get("reviewed") is True):
                out.append(("R3", f"{path} is marked as reviewed. The director confirms that an expert reviewed it."))
        if old is None:
            continue
        if path.endswith(".md") and blocks(old) != blocks(new):
            out += [(rule, f"A fixed part of {path} changed.") for rule in sorted({r for r, _ in blocks(old)} or {"R9"})]
        if matches(path, rules["identifiers"]["files"]):
            gone = sorted(identifiers(parse(old)) - identifiers(parse(new)))
            if gone:
                out.append(("R6", f"{path}: identifiers are gone: {', '.join(gone[:8])}{' and others' if len(gone) > 8 else ''}."))
        if path.startswith(CONTENT) and path.endswith(".json"):
            out += sources(path, parse(old), parse(new))
        if matches(path, rules["tests"]):
            if any(count(new, what) < count(old, what) for what in (JS_CASES, JS_CLAIMS, CASES, CLAIMS)):
                claims = JS_CLAIMS if count(new, JS_CLAIMS) < count(old, JS_CLAIMS) else CLAIMS
                out.append(("R5", f"{path}: there are fewer tests than before ({count(old, claims)} checks, now {count(new, claims)})."))
            if any(count(new, what) > count(old, what) for what in (JS_OFF, OFF)):
                out.append(("R5", f"{path}: a test is switched off."))
        if path == "docs/UI-PROPOSALS.md":
            out += proposals(old, new)
        if path == "package.json":
            a, b = (parse(old) or {}).get("dependencies", {}), (parse(new) or {}).get("dependencies", {})
            for name in rules["libraries"]:
                if a.get(name) != b.get(name):
                    out.append(("R8", f"The version of {name} changed from {a.get(name)} to {b.get(name)}. ARIA decides it."))
    return list(dict.fromkeys(out))


def overrides(comments, owners, since):
    """{rule: (who, reason, link)} from comments of an owner, written after this version arrived and never edited.

    Everybody with write access can edit somebody else's comment on GitHub, and it still carries the first author's
    name. So an edited comment does not count: the owner writes a new one."""
    out = {}
    for c in comments:
        if c["user"]["login"].lower() not in {o.lower() for o in owners} or c["created_at"] < since \
                or c["updated_at"] != c["created_at"]:
            continue
        for m in re.finditer(r"^OVERRIDE (R\d+):(.+)$", c["body"].replace("\r", ""), re.M):
            if len(m[2].split()) < 3:
                continue  # "ok" is not a reason
            out[m[1]] = (c["user"]["login"], m[2].strip(), c.get("html_url", ""))
    return out


def approvals(reviews, owners, sha, covered):
    """{rule: (who, reason, link)} for the rules that an owner's Approve of this very version also covers."""
    latest = {}
    for r in reviews:
        if r["state"] != "COMMENTED" and r["user"]["login"].lower() in {o.lower() for o in owners}:
            latest[r["user"]["login"]] = r
    return {rule: (who, "approved this version", r.get("html_url", "")) for who, r in latest.items()
            if r["state"] == "APPROVED" and r["commit_id"] == sha for rule in covered}


def report(breaches, given, covered=()):
    if not breaches:
        return "**The fixed rules are kept.**"
    open_rules = [r for r in dict.fromkeys(r for r, _ in breaches) if r not in given]
    lines = ["**This change breaks a fixed rule and cannot be merged.**" if open_rules else "**A fixed rule was overridden by the director.**", ""]
    for rule in dict.fromkeys(r for r, _ in breaches):
        who = f"overridden by {given[rule][0]}: {given[rule][1]}" if rule in given else "stops this change"
        lines.append(f"**{rule}. {NAMES.get(rule, rule)}** ({who})")
        lines += [f"- {text}" for r, text in breaches if r == rule][:12] + [""]
    if open_rules and set(open_rules) <= set(covered):  # a colleague's change: one click, nothing to type
        lines += ["The director's **Approve** of this version is enough; nothing needs to be typed. "
                  "Or undo the change."]
    elif open_rules:
        lines += ["Undo the change, or ask the director. Only he can override, for this version of the change, with a new comment here (an edited one does not count):", "",
                  "```", *[f"OVERRIDE {r}: the reason in a few words" for r in open_rules], "```", "",
                  "Agents: never write this comment unless the director has just said yes to it in his own words. See RULES.md."]
    return "\n".join(lines)


def show(cwd, ref):
    def read(path):
        p = run(["git", "show", f"{ref}:{path}"], cwd=cwd)
        return p.stdout if p.returncode == 0 else None
    return read


def changed(cwd, base, head):
    p = run(["git", "diff", "--name-only", "--no-renames", "-z", f"{base}...{head}"], cwd=cwd)
    if p.returncode:
        raise Stop(p.stderr.strip())
    return [f for f in p.stdout.split("\0") if f]


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--base", default="origin/main")
    ap.add_argument("--head", default="HEAD")
    ap.add_argument("--pull", type=int, help="number of a pull request; needs GH_TOKEN")
    ap.add_argument("--sha", help="or the last commit of a pull request")
    ap.add_argument("--root", default=str(Path(__file__).resolve().parent.parent))
    args = ap.parse_args(argv)
    try:
        if args.sha:
            args.pull = pull_of(GitHub(repo_name(args.root)), args.sha)
            if not args.pull:
                print("No open pull request ends with this commit. Nothing to check.")
                return 0
        if args.pull:
            return check_pull(args)
        rules = json.loads(show(args.root, args.base)(RULES) or (Path(args.root) / RULES).read_text(encoding="utf-8"))
        merge_base = run(["git", "merge-base", args.base, args.head], cwd=args.root).stdout.strip()
        found = evaluate(changed(args.root, args.base, args.head), show(args.root, merge_base), show(args.root, args.head), rules)
    except Stop as problem:
        print(f"The rules could not be checked: {problem}", file=sys.stderr)
        return 2
    print(report(found, {}))
    return 1 if found else 0


def pull_of(gh, sha):
    """The open pull request whose last commit this is. An older commit has nothing to be judged for any more."""
    if not re.fullmatch(r"[0-9a-f]{40}", sha):
        raise Stop("That is not a commit.")
    return next((p["number"] for p in gh.open_pulls() if p["head"]["sha"] == sha), None)


def check_pull(args):
    gh = GitHub(repo_name(args.root))
    pull = gh._api(f"repos/{gh.repo}/pulls/{args.pull}")
    head = pull["head"]["sha"]
    rules = json.loads((Path(args.root) / RULES).read_text(encoding="utf-8"))
    state, words, given, found = "error", "The rules could not be checked", {}, []
    try:
        p = run(["git", "fetch", "-q", "origin", f"refs/pull/{args.pull}/head"], cwd=args.root)
        if p.returncode:
            raise Stop(p.stderr.strip())
        base = f"origin/{pull['base']['ref']}"
        merge_base = run(["git", "merge-base", base, head], cwd=args.root).stdout.strip()
        found = evaluate(changed(args.root, base, head), show(args.root, merge_base), show(args.root, head), rules)
        last = run(["git", "log", "-1", "--format=%cI", head], cwd=args.root).stdout.strip()
        since = max([utc(last), *arrived(gh, head)])
        comments = gh.comments(args.pull)
        reviews = gh._list(f"repos/{gh.repo}/pulls/{args.pull}/reviews")
        given = {**approvals(reviews, rules["owners"], head, rules.get("approval_covers", [])),
                 **overrides(comments, rules["owners"], since)}
        open_rules = [r for r in dict.fromkeys(r for r, _ in found) if r not in given]
        state = "failure" if open_rules else "success"
        used = [r for r in dict.fromkeys(r for r, _ in found) if r in given]
        words = f"Stopped by {', '.join(open_rules)}. See the comment" if open_rules else f"Overridden: {', '.join(used)}" if used else "The fixed rules are kept"
        theirs = pull["user"]["login"].lower() not in {o.lower() for o in rules["owners"]}
        text = report(found, given, rules.get("approval_covers", []) if theirs else [])
        print(text)
        mine = next((c for c in comments if c["body"].startswith(MARK)), None)
        body = f"{MARK}\n{text}"
        if mine and mine["body"] != body:
            gh._api(f"repos/{gh.repo}/issues/comments/{mine['id']}", "PATCH", {"body": body})
        elif not mine and open_rules:  # a new comment sends email, so only when something is stopped
            gh.comment(args.pull, body)
    finally:
        gh._api(f"repos/{gh.repo}/statuses/{head}", "POST", {"state": state, "context": "rules", "description": words[:140]})
    if os.environ.get("GITHUB_STEP_SUMMARY"):
        with open(os.environ["GITHUB_STEP_SUMMARY"], "a", encoding="utf-8") as summary:
            summary.write(report(found, given) + "\n")
    return 0


def arrived(gh, sha):
    """When GitHub first saw this version. The date inside a commit is set by the computer that made it."""
    runs = gh._api(f"repos/{gh.repo}/actions/runs?head_sha={sha}&event=pull_request&per_page=100")["workflow_runs"]
    return [min(r["created_at"] for r in runs)] if runs else []


def utc(text):
    import datetime as dt
    return dt.datetime.fromisoformat(text.replace("Z", "+00:00")).astimezone(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


if __name__ == "__main__":
    sys.exit(main())
