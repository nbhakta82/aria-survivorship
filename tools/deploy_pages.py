#!/usr/bin/env python3
"""Put a built site on the gh-pages branch (used by the pages workflow).

    deploy_pages.py --target root --site dist     the live page (previews under pr/ are kept)
    deploy_pages.py --target pr/12 --site dist    the preview of pull request 12
    deploy_pages.py --target pr/12 --remove       remove that preview
"""
import argparse
import re
import shutil
import sys
import time
from pathlib import Path

from work import run


def git(cwd, *args):
    p = run(["git", *args], cwd=cwd)
    if p.returncode:
        sys.exit(f"git {args[0]} failed: {p.stderr.strip()}")
    return p.stdout.strip()


def delete(path):
    if path.is_dir() and not path.is_symlink():
        shutil.rmtree(path)
    elif path.exists() or path.is_symlink():
        path.unlink()


# Pages load their parts when needed. Someone who had the site open during an update still asks for the old files.
KEEP_DAYS = 14


class Moved(Exception):
    """gh-pages changed while we were publishing."""


def publish(repo, target, site=None, attempts=5):
    """Update gh-pages; with no site the target preview is removed. Starts again if another publish got in first."""
    for left in range(attempts, 0, -1):
        try:
            return publish_once(repo, target, site)
        except Moved as e:
            if left == 1:
                sys.exit(f"gh-pages kept changing: {e}")
            time.sleep((attempts - left + 1) * 2)


def publish_once(repo, target, site=None):
    repo = Path(repo).resolve()
    if not re.fullmatch(r"root|pr/\d+", target) or (target == "root" and not site):
        sys.exit(f"Bad target: {target}")
    if site and not (Path(site) / "index.html").is_file():
        sys.exit(f"{site} does not look like a built site (no index.html).")
    exists = bool(git(repo, "ls-remote", "--heads", "origin", "gh-pages"))
    if not exists and not site:
        return
    work = repo / ".worktrees" / "gh-pages-deploy"
    if exists:
        git(repo, "fetch", "origin", "gh-pages")
        git(repo, "worktree", "add", "--force", "--detach", str(work), "FETCH_HEAD")
    else:
        git(repo, "worktree", "add", "--force", "--detach", str(work), "HEAD")
        git(work, "checkout", "--orphan", "gh-pages-new")
        git(work, "rm", "-rqf", ".")
    try:
        if target == "root":
            recent = git(work, "log", f"--since={KEEP_DAYS}.days", "--diff-filter=A", "--name-only", "--format=", "--", "assets").split("\n") if exists else []
            for entry in work.iterdir():
                if entry.name not in (".git", "pr", "assets"):
                    delete(entry)
            for old in (work / "assets").glob("*"):
                if f"assets/{old.name}" not in recent:
                    delete(old)
            shutil.copytree(site, work, dirs_exist_ok=True,
                            ignore=lambda d, names: ["pr", ".git"] if Path(d) == Path(site) else [])
        else:
            delete(work / target)
            if site:
                shutil.copytree(site, work / target)
        (work / ".nojekyll").touch()
        git(work, "add", "-A", "-f")
        if git(work, "status", "--porcelain"):
            git(work, "-c", "user.name=github-actions[bot]",
                "-c", "user.email=41898282+github-actions[bot]@users.noreply.github.com",
                "commit", "-qm", f"{'Publish' if site else 'Remove'} {target}")
            p = run(["git", "push", "origin", "HEAD:refs/heads/gh-pages"], cwd=work)
            if p.returncode:
                if re.search(r"rejected|fetch first|non-fast-forward|cannot lock", p.stderr):
                    raise Moved(p.stderr.strip())
                sys.exit(f"git push failed: {p.stderr.strip()}")
    finally:
        git(repo, "worktree", "remove", "--force", str(work))
        if not exists:
            run(["git", "branch", "-D", "gh-pages-new"], cwd=repo)


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--target", required=True)
    what = ap.add_mutually_exclusive_group(required=True)
    what.add_argument("--site")
    what.add_argument("--remove", action="store_true")
    args = ap.parse_args()
    publish(Path.cwd(), args.target, args.site)
