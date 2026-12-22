#!/usr/bin/env python3
"""Remind, once per quiet spell, the holders of check-outs idle for more than 48 hours."""
import datetime as dt
import sys

from work import STALE_HOURS, GitHub, Stop, checkouts, is_stale, last_activity, open_pull, repo_name, when

MARK = "<!-- aria-stale -->"


def remind(gh, now, out=print):
    pulls = gh.open_pulls()
    for co in checkouts(gh):
        active = last_activity(gh, co)
        if not is_stale(active, open_pull(pulls, co), now):
            continue
        if any(MARK in (c.get("body") or "") and when(c["created_at"]) > active
               for c in gh.comments(co["number"])):
            continue
        gh.comment(co["number"], f"""{MARK}
@{co['person']} nothing has happened on this check-out for more than {STALE_HOURS} hours.

- Still working on it? Comment here, or run `python3 tools/work.py note "still on it"`.
- Not continuing? Run `python3 tools/work.py release`.

Until then, someone else may take this area over.""")
        out(f"Reminded {co['person']} about #{co['number']} ({co['area']}).")


if __name__ == "__main__":
    try:
        remind(GitHub(repo_name()), dt.datetime.now(dt.timezone.utc))
    except Stop as problem:
        sys.exit(f"Stopped: {problem}")
