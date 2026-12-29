#!/usr/bin/env python3
"""Fail a pull request that changes an area somebody else has checked out.

In GitHub Actions it reads PR_NUMBER, PR_AUTHOR and PR_BRANCH from the environment.
By hand: python3 tools/guard.py --author NAME --branch B --files list.txt --checkouts issues.json
"""
import argparse
import json
import os
import re
import sys
from pathlib import Path

from work import GitHub, Stop, area_of, checkouts, holder, load_areas, parse_checkout, repo_name, same


def clean(text):
    return re.sub(r"[\x00-\x1f\x7f`|<>]", "?", text)


def evaluate(files, author, branch, items, areas):
    """Return (rows, problems, warnings). The pull request passes if there are no problems."""
    touched = {}
    for path in files:
        touched.setdefault(area_of(path, areas), []).append(path)
    rows, problems, warnings, unheld, owns_one = [], [], [], [], False
    shared = {a["id"] for a in areas if a.get("shared")}
    for area, paths in sorted(touched.items()):
        co = holder(items, area)
        if not co:
            unheld.append(area)
            rows.append((area, paths, "nobody", "not checked out"))
        elif same(co["person"], author):
            if area not in shared and branch.startswith("work/") and co["branch"] and branch != co["branch"]:
                rows.append((area, paths, f"#{co['number']} {co['person']}", "BLOCKED"))
                problems.append(f"{area} is held by your other task ({co['url']}). Finish that one first, "
                                "or put this change there.")
                continue
            owns_one = True
            rows.append((area, paths, f"#{co['number']} {co['person']}", "OK"))
            if branch and co["branch"] and branch != co["branch"]:
                warnings.append(f"Check-out #{co['number']} names the branch {co['branch']}, "
                                f"but this pull request comes from {branch}.")
        elif area in shared:
            rows.append((area, paths, f"#{co['number']} {co['person']}", "shared"))
            warnings.append(f"{co['person']} is also working on {area} ({co['url']}). Keep each other's lines.")
        else:
            rows.append((area, paths, f"#{co['number']} {co['person']}", "BLOCKED"))
            problems.append(f"{area} is checked out by {co['person']} ({co['url']}). Remove your changes to it, "
                            "or agree with them and run: python3 tools/work.py takeover "
                            f"{area} --agreed")
    if touched and not owns_one:
        problems.append(f"{author} has no check-out for anything changed here ({', '.join(sorted(touched))}). "
                        'Run: python3 tools/work.py start AREA "what you are doing"  '
                        "(only project members can; others should ask Nickhill).")
    else:
        warnings += [f"{area} was changed but nobody has checked it out. Fine if the change is small."
                     for area in unheld if area not in shared]
    return rows, problems, warnings


def report(author, branch, rows, problems, warnings):
    lines = ["## Check-out guard", f"Pull request by {clean(author)} from `{clean(branch)}`", "",
             "| Area | Files | Check-out | Result |", "|---|---|---|---|"]
    lines += [f"| {clean(a)} | {len(p)} | {clean(who)} | {result} |" for a, p, who, result in rows]
    lines += ["", "**FAILED**" if problems else "**Passed**"]
    lines += [f"- Problem: {clean(p)}" for p in problems] + [f"- Warning: {clean(w)}" for w in warnings]
    if problems:
        lines += ["", "After fixing, run this check again (Re-run jobs, or edit the pull request description)."]
    lines += ["", "<details><summary>Files</summary>", ""]
    lines += [f"- {clean(a)}: `{clean(f)}`" for a, paths, _, _ in rows for f in paths]
    lines += ["", "</details>"]
    return "\n".join(lines) + "\n"


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--author", default=os.environ.get("PR_AUTHOR"))
    ap.add_argument("--branch", default=os.environ.get("PR_BRANCH", ""))
    ap.add_argument("--files", help="file with one changed path per line (default: ask GitHub)")
    ap.add_argument("--checkouts", help="JSON list of check-out issues (default: ask GitHub)")
    ap.add_argument("--root", default=str(Path(__file__).resolve().parent.parent))
    args = ap.parse_args(argv)
    try:
        if not args.author:
            raise Stop("No pull request author given (--author or PR_AUTHOR).")
        gh = GitHub(repo_name(args.root))
        if args.files:
            files = [f for f in Path(args.files).read_text(encoding="utf-8").splitlines() if f]
        elif os.environ.get("PR_NUMBER"):
            files = gh.pull_files(os.environ["PR_NUMBER"])
        else:
            raise Stop("No changed files given (--files or PR_NUMBER).")
        if args.checkouts:
            issues = json.loads(Path(args.checkouts).read_text(encoding="utf-8"))
            items = sorted((parse_checkout(i) for i in issues), key=lambda c: c["number"])
        else:
            items = checkouts(gh)
        rows, problems, warnings = evaluate(files, args.author, args.branch, items, load_areas(args.root))
    except Stop as problem:
        print(f"Guard could not run: {problem}", file=sys.stderr)
        return 2
    text = report(args.author, args.branch, rows, problems, warnings)
    print(text)
    if os.environ.get("GITHUB_STEP_SUMMARY"):
        with open(os.environ["GITHUB_STEP_SUMMARY"], "a", encoding="utf-8") as summary:
            summary.write(text)
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
