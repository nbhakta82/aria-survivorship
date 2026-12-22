#!/usr/bin/env python3
"""Safety copies of unfinished work, kept on this computer only.

    snapshot.py                 save a copy now, if anything changed
    snapshot.py --every 10      save a copy every 10 minutes until stopped
    snapshot.py --list          show the copies of this branch
    snapshot.py --restore ID    put the files of a copy into a new folder beside the project

A copy does not change your files, your branch or what is staged, and is never sent to GitHub.
"""
import argparse
import os
import subprocess
import sys
import tempfile
import time
from datetime import datetime
from pathlib import Path


def git(*args, env=None):
    p = subprocess.run(["git", *args], capture_output=True, text=True, env={**os.environ, **(env or {})})
    if p.returncode:
        sys.exit(f"The copy could not be made: {p.stderr.strip()}")
    return p.stdout.strip()


def ref():
    return "refs/snapshots/" + (git("branch", "--show-current") or "detached")


def last():
    p = subprocess.run(["git", "rev-parse", "--verify", "-q", ref()], capture_output=True, text=True)
    return p.stdout.strip() if p.returncode == 0 else ""


def save():
    with tempfile.TemporaryDirectory() as tmp:
        env = {"GIT_INDEX_FILE": str(Path(tmp) / "index")}
        git("read-tree", "HEAD", env=env)
        git("add", "-A", env=env)
        tree = git("write-tree", env=env)
    before = last()
    if tree in (git("rev-parse", "HEAD^{tree}"), before and git("rev-parse", before + "^{tree}")):
        return None
    commit = git("commit-tree", tree, "-p", before or "HEAD", "-m", f"Snapshot {datetime.now():%d %b %Y %H:%M}")
    git("update-ref", ref(), commit)
    return commit[:8]


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--every", type=int, metavar="MINUTES")
    ap.add_argument("--list", action="store_true")
    ap.add_argument("--restore", metavar="ID")
    a = ap.parse_args()
    os.chdir(git("rev-parse", "--show-toplevel"))
    if a.list:
        print(git("log", "--format=%h  %s", "-20", last(), "--not", "HEAD") if last() else "No copies yet.")
    elif a.restore:
        target = Path.cwd().parent / f"{Path.cwd().name}-copy-{a.restore}"
        git("worktree", "add", "--detach", str(target), a.restore)
        print(f"The copy is in {target}")
    else:
        while True:
            made = save()
            print(f"{datetime.now():%H:%M} " + (f"copy {made} saved" if made else "nothing new to save"), flush=True)
            if not a.every:
                break
            time.sleep(a.every * 60)
