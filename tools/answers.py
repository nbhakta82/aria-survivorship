#!/usr/bin/env python3
"""Reply at once to answers sent through GitHub from the question form, so that nothing waits unnoticed.

On GitHub (.github/workflows/answers.yml): python3 tools/answers.py --issue 12
It says what arrived, what is still open, what was asked in other words since, and where the same person answered
differently before. It only reads the text: nothing in it is run or followed. It decides nothing clinical.
"""
import argparse
import json
import re
import sys
from pathlib import Path

from work import GitHub, Stop, repo_name, settings

MARK = "<!-- team-answers -->"
HEAD = re.compile(r"^(\d+)\. .*\(([A-Za-z0-9_-]+)\)$", re.M)


def stamp(item):
    """The same number as stamp() in src/host/review.js: it changes with the words of a question."""
    words = json.dumps([item.get(k) for k in ("now", "ask", "same", "options")], ensure_ascii=False, separators=(",", ":"))
    h = 7
    for c in words:
        h = (h * 31 + ord(c)) & 0xFFFFFFFF
    out = ""
    while h:
        h, digit = divmod(h, 36)
        out = "0123456789abcdefghijklmnopqrstuvwxyz"[digit] + out
    return out or "0"


def parse(text):
    """{question id: {"number", "wording", "answer", "comment"}} from the text a form writes."""
    text = (text or "").replace("\r", "")
    found, heads = {}, list(HEAD.finditer(text))
    for n, head in enumerate(heads):
        block = text[head.end():heads[n + 1].start() if n + 1 < len(heads) else len(text)]
        block = re.split(r"^(?:== |Not answered: )", block, flags=re.M)[0]
        wording = re.search(r"^ +Wording: (\S+)$", block, re.M)
        answer = re.search(r"^ +Answer: ?(.*?)(?=^ +Comment: |\Z)", block, re.M | re.S)
        comment = re.search(r"^ +Comment: (.*)", block, re.M | re.S)
        if answer:
            words = " ".join(answer[1].split()).removesuffix(" (as suggested)")
            parts = [line.strip() for line in answer[1].splitlines() if line.strip()]
            if len(parts) > 1 and all(line.endswith("Not answered") for line in parts):  # a list of pairs
                words = "Not answered"
            found[head[2]] = {"number": int(head[1]), "wording": wording[1] if wording else "",
                              "answer": words, "comment": " ".join(comment[1].split()) if comment else ""}
    return found


def form_file(root, title):
    """The questions a submission answers, told by its title: "[review] ...", "[review AML] ...", "[screens] ..." or "[answers] ..."."""
    found = re.match(r"\[(review|screens|answers)(?: ([A-Za-z0-9_-]+))?\]", title)
    if not found:
        return None
    path = Path(root) / ("docs/questions/questions.json" if found[1] == "answers" else
                         f"src/host/{found[1]}-form{'-' + found[2] if found[2] else ''}.json")
    return path if path.exists() else None


def clean(text):
    """Somebody's words, to be shown inside a code span: there `<`, `>` and `*` stand as written."""
    text = text.replace("`", "'").replace("@", "@\u200b")
    return text if len(text) <= 160 else text[:157] + "..."


def substantive(answer):
    return answer != "Not answered" and not answer.startswith("EXPLANATION WANTED")


def judge(form, answers, earlier):
    """`earlier` is [(issue number, parsed answers)] of the same person, oldest first."""
    items = {i["id"]: i for i in form["items"]}
    open_items = [i for i in form["items"] if not i.get("settled")]
    # Missing means missing from a topic this person took up: nobody has to answer every topic
    taken_up = {items[k].get("topic") for k, a in answers.items() if k in items and a["answer"] != "Not answered"}
    open_items = [i for i in open_items if i.get("topic") in taken_up] or open_items
    done, missing, changed, explain, other, differs = [], [], [], [], [], []
    for item in open_items:
        given = answers.get(item["id"])
        if not given or given["answer"] == "Not answered":
            missing.append(item["number"])
        elif given["answer"].startswith("EXPLANATION WANTED"):
            explain.append(item["number"])
        elif given["wording"] and given["wording"] != stamp(item):
            changed.append(item["number"])
        else:
            done.append(item["number"])
            if given["answer"].startswith("Something else"):
                other.append(item["number"])
    for key, given in answers.items():
        if not substantive(given["answer"]):
            continue
        for number, before in reversed(earlier):
            old = before.get(key)
            if old and substantive(old["answer"]):  # "not answered" and "explain first" decided nothing
                if old["wording"] == given["wording"] and old["answer"] != given["answer"]:
                    differs.append((given["number"], number, old["answer"], given["answer"]))
                break
    return {"open": len(open_items), "topics": any(i.get("topic") for i in open_items), "done": done,
            "missing": missing, "changed": changed, "explain": explain, "other": other, "differs": differs,
            "unknown": sorted(a["number"] for k, a in answers.items() if k not in items)}


def numbers(found):
    """"questions 3, 5-9" """
    runs = []
    for n in sorted(found):
        if runs and n == runs[-1][1] + 1:
            runs[-1][1] = n
        else:
            runs.append([n, n])
    words = ", ".join(str(a) if a == b else f"{a}, {b}" if b == a + 1 else f"{a} to {b}" for a, b in runs)
    return ("question " if len(found) == 1 else "questions ") + words


def reply(person, result, issue, lead):
    """The words for the expert and for the lead."""
    if result is None:
        return (f"{MARK}\n@{person} thank you. I could not read any answers in this. Please send them again with the "
                "button on the question page, and change nothing in the text GitHub shows.")
    where = " in the topics you took up" if result["topics"] else ""
    lines = [MARK, f"@{person} thank you. **Received: {len(result['done'])} of {result['open']} open questions "
                   f"answered{where}.**", ""]
    asks = []
    if result["differs"]:
        asks.append("**Please confirm which is right.** You answered differently before:")
        asks += [f"- Question {q}: in #{n} `{clean(old)}`; here `{clean(new)}`" for q, n, old, new in result["differs"]]
    if result["missing"]:
        asks.append(f"- Not answered, if you know: {numbers(result['missing'])}.")
    if result["changed"]:
        asks.append(f"- Asked in other words since you answered, so please answer again: {numbers(result['changed'])}.")
    if asks:
        lines += asks + ["", "Answer in a comment below, on this website. (A reply by email would publish your "
                             "signature and the quoted message.)"]
    else:
        lines.append("Nothing else is needed from you.")
    notes = []
    if result["explain"]:
        notes.append(f"an explanation was asked for {numbers(result['explain'])}")
    if result["other"]:
        notes.append(f"your own wording for {numbers(result['other'])} will be read by a person")
    if notes:
        lines.append(f"Also noted: {'; '.join(notes)}.")
    lines += ["", f"{lead}: to act on this, tell your assistant: \"Handle the expert answers in #{issue}.\""]
    return "\n".join(lines)


def main(argv=None, gh=None):
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--issue", type=int, required=True)
    ap.add_argument("--root", default=str(Path(__file__).resolve().parent.parent))
    args = ap.parse_args(argv)
    try:
        gh = gh or GitHub(repo_name(args.root))
        issue = gh._api(f"repos/{gh.repo}/issues/{args.issue}")
        file = form_file(args.root, issue["title"])
        if not file:
            return 0
        person = issue["user"]["login"]
        form = json.loads(file.read_text(encoding="utf-8"))
        answers = parse(issue.get("body"))
        earlier = [(i["number"], parse(i.get("body"))) for i in
                   sorted(gh._list(f"repos/{gh.repo}/issues?state=all&creator={person}"), key=lambda i: i["number"])
                   if i["number"] < args.issue and form_file(args.root, i["title"]) == file and "pull_request" not in i]
        lead = settings(args.root).get("lead", "")
        body = reply(person, judge(form, answers, earlier) if answers else None, args.issue, f"@{lead}")
        mine = next((c for c in gh.comments(args.issue) if c["body"].startswith(MARK)), None)
        if not mine:
            gh.comment(args.issue, body)
            gh._api(f"repos/{gh.repo}/issues/{args.issue}/assignees", "POST", {"assignees": [lead]})
        elif mine["body"] != body:
            gh._api(f"repos/{gh.repo}/issues/comments/{mine['id']}", "PATCH", {"body": body})
    except Stop as problem:
        print(f"Could not reply: {problem}", file=sys.stderr)
        return 2
    return 0


if __name__ == "__main__":
    sys.exit(main())
