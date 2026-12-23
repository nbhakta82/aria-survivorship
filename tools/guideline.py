#!/usr/bin/env python3
"""Helps to bring a new or updated guideline (ARIA AMG, IGHG or another) into the tool.

    python3 tools/guideline.py read FILE.pdf --name hodgkin --version 1.5
        Text of the PDF, page by page, into .guidelines/ on this computer. Never saved to GitHub.
    python3 tools/guideline.py list
    python3 tools/guideline.py cited hodgkin-lymphoma
        Everything the tool takes from this guideline, by page. For checking against the PDF.
    python3 tools/guideline.py changes hodgkin-1.4 hodgkin-1.5 --for hodgkin-lymphoma
        Which cited pages moved, changed or are gone, and which doses or recommendations stand on them.
    python3 tools/guideline.py check-doses [hodgkin-lymphoma]
        Recalculates every dose from the calculation written beside it.
    python3 tools/guideline.py new-cancer wilms-tumor WLM "Wilms Tumor" --from wilms-1.0
    python3 tools/guideline.py new-late-effect osteonecrosis "Osteonecrosis" --from ighg-2027
        An empty file in the right format. Every TODO must be filled before it can be saved.

These commands find, compare and calculate. They never decide what a guideline means: a person or an AI agent reads the
page, and a clinical expert approves. The whole procedure: .agents/skills/update-guideline/SKILL.md
"read" needs pypdf (pip install pypdf). The rest uses the standard library.
"""
import argparse
import difflib
import hashlib
import json
import re
import sys
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
STORE = ".guidelines"
CONTENT = "src/survivorship/content"


class Stop(Exception):
    pass


# ---------------------------------------------------------------- reading a PDF

def read_pdf(file):
    try:
        from pypdf import PdfReader
    except ImportError:
        raise Stop("Reading a PDF needs pypdf. Install it with: python3 -m pip install pypdf")
    return [page.extract_text() or "" for page in PdfReader(str(file)).pages]


def read(root, file, name, version):
    file = Path(file)
    if not file.exists():
        raise Stop(f"There is no file {file}")
    if not re.fullmatch(r"[a-z0-9-]+", name) or not re.fullmatch(r"[\w.-]+", version):
        raise Stop("The name may hold small letters, digits and hyphens, for example: --name hodgkin --version 1.5")
    pages = read_pdf(file)
    empty = [n for n, text in enumerate(pages, 1) if len(text.split()) < 5]
    folder = root / STORE
    folder.mkdir(exist_ok=True)
    key = f"{name}-{version}"
    data = {"name": name, "version": version, "file": file.name, "sha256": hashlib.sha256(file.read_bytes()).hexdigest(), "pages": pages}
    (folder / f"{key}.json").write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
    (folder / f"{key}.txt").write_text("\n".join(f"===== PAGE {n} =====\n{t}" for n, t in enumerate(pages, 1)), encoding="utf-8")
    out = [f"Read {len(pages)} pages of {file.name} as {key}.", f"Fingerprint (sha256): {data['sha256']}", f"Text to search: {STORE}/{key}.txt"]
    if empty:
        out.append(f"No text on {len(empty)} page(s): {', '.join(map(str, empty[:30]))}. They may be pictures: look at them in the PDF.")
    out.append("Tables often lose their columns in text. Check every number from a table in the PDF itself.")
    return "\n".join(out)


def stored(root, key):
    file = root / STORE / f"{key}.json"
    if not file.exists():
        raise Stop(f"{key} has not been read on this computer. See: python3 tools/guideline.py list")
    return json.loads(file.read_text(encoding="utf-8"))


# ---------------------------------------------------------------- what the tool takes from a guideline

def content_file(root, what):
    for folder in ("regimens", "late-effects"):
        file = root / CONTENT / folder / f"{what}.json"
        if file.exists():
            return file, json.loads(file.read_text(encoding="utf-8"))
    names = sorted(p.stem for f in ("regimens", "late-effects") for p in (root / CONTENT / f).glob("*.json"))
    raise Stop(f"There is no content file '{what}'. There are: {', '.join(names)}")


def pages_in(text):
    """Page numbers in words: 'p 14', 'p106-109', 'pages 79-80', 'pp. 28, 31'."""
    found = set()
    for group in re.findall(r"\bp(?:p|ages?)?\.? ?(\d+(?:\s?[-–]\s?\d+)?(?:, ?\d+(?:\s?[-–]\s?\d+)?)*)", text):
        for part in re.split(r", ?", group):
            ends = [int(x) for x in re.split(r"\s?[-–]\s?", part)]
            if ends[-1] - ends[0] < 30:
                found.update(range(ends[0], ends[-1] + 1))
    return found


def cited(data):
    """[(pages, what, value)] for one content file."""
    out = []
    if "regimens" in data:
        for r in data["regimens"]:
            sets = [("", r["exposures"])] + [(f" (added: {a['label']})", a["exposures"]) for a in r.get("addOns", [])]
            for note, exposures in sets:
                for e in exposures:
                    dose = "no dose" if e["dose"] is None else f"{e['dose']:g} {e.get('unit', '')}".strip()
                    out.append((e["pages"], f"{r['id']}{note}: {e['agent']}", f"{dose}. {e['basis']}"))
            for x in r["radiation"]:
                out.append((x["pages"], f"{r['id']}: radiation, {x['site']}", f"{x['doseGy'] or 'dose not stated'} Gy. {x['note']}"))
    else:
        main = data["source"]["pages"]
        for t in data["risk"]:
            out.append((main, f"Risk group: {t['label']}", json.dumps(t["when"])))
        for i in data["surveillance"]:
            own = i["basis"] == "ighg"
            out.append((sorted(pages_in(i["evidence"])) or (main if own else []), f"{i['test']} ({i['basis']})", f"{i['text']} | {json.dumps(i['schedule'])}"))
    return out


def by_page(facts):
    pages = {}
    for where, what, value in facts:
        for page in where or [0]:
            pages.setdefault(page, []).append((what, value))
    return dict(sorted(pages.items()))


def show_cited(root, what):
    _, data = content_file(root, what)
    lines = [f"# What the tool takes from the guideline: {data['name']}", "", f"Source in the file: {json.dumps(data['source'], ensure_ascii=False)}", ""]
    for page, facts in by_page(cited(data)).items():
        lines += [f"## Page {page}" if page else "## No page given", *[f"- [ ] {what}: {value}" for what, value in facts], ""]
    return "\n".join(lines)


# ---------------------------------------------------------------- two versions

def words(text):
    return re.findall(r"[a-z0-9.,%/≥≤<>-]+", text.lower().replace("\u00ad", ""))


def without_frame(pages):
    """Pages as words, without the lines that stand on most pages (headers and footers)."""
    seen = Counter(line for p in pages for line in {re.sub(r"\d+", "#", x.strip()) for x in p.splitlines() if x.strip()})
    often = {line for line, n in seen.items() if n > max(3, len(pages) * 0.4)}
    return [words("\n".join(x for x in p.splitlines() if re.sub(r"\d+", "#", x.strip()) not in often)) for p in pages]


def grams(w, n=4):
    return {tuple(w[i:i + n]) for i in range(max(1, len(w) - n + 1))} if w else set()


def compare(old_pages, new_pages, wanted):
    """{page: (state, new page or None, likeness, [differences])} for the wanted pages of the old version."""
    old, new = without_frame(old_pages), without_frame(new_pages)
    index = [grams(w) for w in new]
    out = {}
    for page in wanted:
        if not 1 <= page <= len(old):
            out[page] = ("missing", None, 0, [])
            continue
        mine = grams(old[page - 1])
        if not mine:
            out[page] = ("no text", None, 0, [])
            continue
        score = lambda g: len(mine & g) / len(mine | g) if g else 0
        best = max(range(len(new)), key=lambda i: (round(score(index[i]), 3), -abs(i - page + 1))) if new else None
        like = score(index[best]) if best is not None else 0
        if like < 0.15:
            out[page] = ("gone", None, like, [])
        elif old[page - 1] == new[best]:
            out[page] = ("same" if best + 1 == page else "moved", best + 1, 1, [])
        else:
            a, b = old[page - 1], new[best]
            diffs = []
            for op, i1, i2, j1, j2 in difflib.SequenceMatcher(None, a, b, autojunk=False).get_opcodes():
                if op != "equal":
                    diffs.append((" ".join(a[max(0, i1 - 5):i1]), " ".join(a[i1:i2])[:200], " ".join(b[j1:j2])[:200]))
            out[page] = ("changed", best + 1, like, diffs)
    return out


def changes(root, old_key, new_key, what):
    old, new = stored(root, old_key), stored(root, new_key)
    _, data = content_file(root, what)
    pages = by_page(cited(data))
    nowhere = pages.pop(0, [])
    result = compare(old["pages"], new["pages"], list(pages))
    count = Counter(state for state, *_ in result.values())
    facts = lambda states: sum(len(pages[p]) for p, r in result.items() if r[0] in states)
    lines = [f"# {data['name']}: {old_key} compared with {new_key}", "",
             f"{len(pages)} pages are cited in the tool. Same: {count['same']}. Same text on another page: {count['moved']}. **Changed: {count['changed']}. Not found again: {count['gone'] + count['missing']}.** No text to compare: {count['no text']}.",
             f"Facts that stand on changed or lost pages and must be read again: **{facts(('changed', 'gone', 'missing', 'no text'))}** of {sum(map(len, pages.values()))}.", "",
             "A page counts as the same only if every word is the same. New pages that nothing cites yet are listed at the end: a new treatment or recommendation may stand there.", ""]
    order = {"changed": 0, "gone": 1, "missing": 1, "no text": 2, "moved": 3, "same": 4}
    for page, (state, to, like, diffs) in sorted(result.items(), key=lambda x: (order[x[1][0]], x[0])):
        if state == "same":
            continue
        head = {"changed": f"changed, now page {to} ({like:.0%} alike)", "gone": "not found in the new version", "missing": "the old version has no such page: the page number in the tool is wrong", "no text": "no text in the old version: compare by eye", "moved": f"same text, now page {to}"}[state]
        lines += [f"## Page {page}: {head}", ""]
        for before, a, b in diffs[:12]:
            lines.append(f"- after \"{before}\": **{a or '(nothing)'}** became **{b or '(nothing)'}**")
        if len(diffs) > 12:
            lines.append(f"- and {len(diffs) - 12} more differences on this page")
        if state == "moved":
            lines.append(f"Change the page number from {page} to {to} in {len(pages[page])} fact(s).")
        else:
            lines += ["", "Read again:", *[f"- [ ] {w}: {v}"[:320] for w, v in pages[page]]]
        lines.append("")
    if nowhere:
        lines += ["## Facts without a page", "", *[f"- [ ] {w}: {v}"[:320] for w, v in nowhere], ""]
    old_grams = set().union(*[grams(w) for w in without_frame(old["pages"])]) if old["pages"] else set()
    fresh = [n for n, w in enumerate(without_frame(new["pages"]), 1) if len(w) > 60 and len(grams(w) - old_grams) / max(1, len(grams(w))) > 0.6]
    lines += ["## Pages with mostly new text", "", ", ".join(map(str, fresh)) or "None"]
    return "\n".join(lines)


# ---------------------------------------------------------------- arithmetic

NUMBER = r"\d[\d,]*(?:\.\d+)?"


def simple(text):
    """The value of '25 x 2' or '360/cycle x 5 cycles' or '75x4 + 20', or None if it is not a calculation of its own."""
    t = re.sub(r"mg/m2|units/m2|mg/kg|m2", " ", text)
    tokens = re.findall(rf"{NUMBER}|(?<![a-wyz])x(?![a-wyz])|\+", t)
    if not any(k in ("x", "+") for k in tokens):
        return None
    total, product, expect = 0.0, None, True
    for k in tokens:
        if k in ("x", "+"):
            if expect:
                return None
            if k == "+":
                total, product = total + product, None
            expect = True
        else:
            if not expect:
                return None
            n = float(k.replace(",", ""))
            product, expect = n if product is None else product * n, False
    return None if expect else total + product


def close(a, b):
    return abs(a - b) <= max(0.011, abs(b) * 0.006)


def chain(text, results, ends):
    """Follows '25 x 2 = 50/cycle x 4 = 200'. Keeps every result, and in `ends` those that are not
    calculated further; returns (last value, what is wrong)."""
    parts = text.split("=")
    last = None
    for left, right in zip(parts, parts[1:]):
        stated = re.match(rf"\s*(?:about |approx\. )?({NUMBER})", right)
        if not stated:
            continue
        last = float(stated[1].replace(",", ""))
        results.append(last)
        if not re.search(r"(?<![a-wyz])x(?![a-wyz])", right):
            ends.append(last)
        got = simple(left)
        if got is not None and not close(got, last):
            return last, f"{left.strip()[-60:]} is {got:g}, not {last:g}"
    got = simple(parts[-1]) if len(parts) == 1 else None
    if got is not None:
        last = got
        results.append(got)
        ends.append(got)
    return last, ""


def check_dose(dose, basis):
    """'right', 'wrong' (with why) or 'unclear' for a dose and the calculation beside it."""
    text = basis.replace("×", "x").replace("twice daily", "x 2").replace("twice a day", "x 2").replace(",000", "000")
    results, ends = [], []
    while True:  # brackets first, from the inside out
        inner = re.search(r"\(([^()]*)\)", text)
        if not inner:
            break
        got, fault = chain(inner[1], results, []) if re.search(r"=|\bx\b|\+", inner[1]) else (None, "")
        if fault:
            return "wrong", fault
        text = f"{text[:inner.start()]} {'' if got is None else f'{got:g}'} {text[inner.end():]}"
    for sentence in re.split(r"[;:]|\.\s|, (?=[a-z])", text):
        got, fault = chain(sentence, results, ends)
        if fault:
            return "wrong", fault
    if any(close(r, dose) for r in results):
        return "right", ""
    if any(close(sum(ends[i:k]), dose) for i in range(len(ends)) for k in range(i + 2, len(ends) + 1)):
        return "right", ""
    if any(close(float(n), dose) for n in re.findall(r"\d+(?:\.\d+)?", text)):
        return "unclear", f"the dose stands in the text, but not as the result of a calculation: {basis[:110]}"
    return "unclear", basis[:120]


def check_doses(root, what=None):
    files = [content_file(root, what)] if what else [(f, json.loads(f.read_text(encoding="utf-8"))) for f in sorted((root / CONTENT / "regimens").glob("*.json"))]
    count, lines, wrong = Counter(), [], 0
    for _, data in files:
        if "regimens" not in data:
            raise Stop(f"{what} is a late effect; it has no doses.")
        for r in data["regimens"]:
            for e in r["exposures"] + [x for a in r.get("addOns", []) for x in a["exposures"]]:
                if e["dose"] is None:
                    continue
                state, why = check_dose(e["dose"], e["basis"])
                count[state] += 1
                if state != "right":
                    lines.append(f"- {state.upper()}: {r['id']}, {e['agent']}, {e['dose']:g}: {why}")
    wrong = count["wrong"]
    head = f"{sum(count.values())} doses. The written calculation gives the dose: {count['right']}. Calculation wrong: {wrong}. To check by hand: {count['unclear']}."
    return "\n".join([head, *lines]), wrong


# ---------------------------------------------------------------- new files

def template(kind, key, name, source, code=None):
    todo = "TODO"
    if kind == "cancer":
        return {"disease": code, "name": name, "slug": key,
                "source": {"title": f"ARIA Guide {name} Adapted Management Guideline", "version": source.get("version", todo), "date": todo, "url": "https://TODO", "sha256": source.get("sha256", todo)},
                "reviewed": False, "notes": [],
                "regimens": [{"id": f"{code}-A-1", "idStatus": "guideline", "ariaPlanIds": [], "name": todo, "stratum": "A", "subtype": "", "riskGroup": todo, "components": [{"label": todo, "cycles": 1}],
                              "exposures": [{"agent": todo, "dose": None, "unit": "mg/m2", "basis": "TODO: 25 x 2 (d1, 15) = 50/cycle x 4 cycles = 200", "pages": [1]}], "otherAgents": [],
                              "radiation": [], "surgery": [], "hct": None, "questions": []}]}
    return {"id": key, "name": name, "system": todo, "status": "ighg-published", "ariaStatus": "Not yet adapted by an ARIA panel", "reviewed": False,
            "source": {"org": "IGHG", "year": 2000, "document": todo, "pages": [1], "url": "https://TODO", "citation": todo}, "summary": todo,
            "riskFactors": [{"text": todo, "evidence": todo}], "filters": [], "risk": [{"id": "risk", "label": "At risk", "level": "recommended", "when": {"never": True}, "evidence": todo}],
            "surveillance": [{"test": todo, "text": todo, "strength": "strong", "basis": "ighg", "evidence": todo, "when": {"tier": ["risk"]}, "schedule": {"everyYears": 1}, "start": {"ltfuEntry": True}}],
            "specialPopulations": [], "tables": [], "actions": [todo], "considerations": [], "ros": [], "exam": [], "openQuestions": []}


def new(root, kind, key, name, source_key, code=None):
    if not re.fullmatch(r"[a-z][a-z0-9-]*", key):
        raise Stop("The file name may hold small letters, digits and hyphens, for example: wilms-tumor")
    if kind == "cancer" and not re.fullmatch(r"[A-Z]{3}", code or ""):
        raise Stop("A cancer has a code of three capital letters. Use ARIA's code if it has one.")
    file = root / CONTENT / ("regimens" if kind == "cancer" else "late-effects") / f"{key}.json"
    if file.exists():
        raise Stop(f"{file.relative_to(root)} exists already. To update it, use: changes")
    source = stored(root, source_key) if source_key else {}
    file.write_text(json.dumps(template(kind, key, name, source, code), indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    more = {"cancer": f"Also add {code} to {CONTENT}/diagnoses.json, and the cancer to src/host/diseases.js so that the prototype shows it.",
            "late-effect": f"If it is in {CONTENT}/pending-topics.json, remove it there. New tests go into {CONTENT}/tests.json."}[kind]
    return f"Made {file.relative_to(root)}. Fill in every TODO from the guideline; npm run check:content refuses the file until then.\n{more}"


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--root", default=str(ROOT), help=argparse.SUPPRESS)
    sub = ap.add_subparsers(dest="command", required=True)
    p = sub.add_parser("read"); p.add_argument("file"); p.add_argument("--name", required=True); p.add_argument("--version", required=True)
    sub.add_parser("list")
    p = sub.add_parser("cited"); p.add_argument("what")
    p = sub.add_parser("changes"); p.add_argument("old"); p.add_argument("new"); p.add_argument("--for", dest="what", required=True)
    p = sub.add_parser("check-doses"); p.add_argument("what", nargs="?")
    p = sub.add_parser("new-cancer"); p.add_argument("key"); p.add_argument("code"); p.add_argument("name"); p.add_argument("--from", dest="source")
    p = sub.add_parser("new-late-effect"); p.add_argument("key"); p.add_argument("name"); p.add_argument("--from", dest="source")
    a = ap.parse_args(argv)
    root, code = Path(a.root), 0
    try:
        if a.command == "read":
            text = read(root, a.file, a.name, a.version)
        elif a.command == "list":
            found = sorted((root / STORE).glob("*.json"))
            text = "\n".join(f"{f.stem}: {len(json.loads(f.read_text(encoding='utf-8'))['pages'])} pages" for f in found) or "No guideline has been read on this computer yet."
        elif a.command == "cited":
            text = show_cited(root, a.what)
        elif a.command == "changes":
            text = changes(root, a.old, a.new, a.what)
        elif a.command == "check-doses":
            text, wrong = check_doses(root, a.what)
            code = 1 if wrong else 0
        elif a.command == "new-cancer":
            text = new(root, "cancer", a.key, a.name, a.source, a.code)
        else:
            text = new(root, "late-effect", a.key, a.name, a.source)
    except Stop as problem:
        print(f"Stopped: {problem}", file=sys.stderr)
        return 2
    print(text)
    return code


if __name__ == "__main__":
    sys.exit(main())
