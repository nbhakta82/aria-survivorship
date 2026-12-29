import json
import os
import subprocess
import unittest

from helpers import ROOT, Scratch

import guideline

LINE = "Version 1 of the guideline for tests"
PAGE = "Doxorubicin 25 mg/m2 on days 1 and 15 of each cycle, four cycles, for children with low risk disease in a hospital of stratum {}"


def pages(*texts):
    return [f"{LINE}\n{t}\n{n}" for n, t in enumerate(texts, 1)]


def ignored(name):
    # Only the project's own list counts. Case matters, as on GitHub; --no-index judges saved files by the list too.
    return subprocess.run(["git", "-c", f"core.excludesFile={os.devnull}", "-c", "core.ignorecase=false",
                           "check-ignore", "-q", "--no-index", name], cwd=ROOT).returncode


class NeverSaved(unittest.TestCase):
    def test_links_status_pages_and_guideline_files_cannot_be_saved_by_accident(self):
        for name in ("node_modules", "elsewhere/node_modules", "STATUS.md", "docs/Hodgkin AMG.PDF", "x/Tables.Docx",
                     "x/old.Doc", "x/slides.pptX", "x/talk.Ppt"):
            with self.subTest(name=name):
                self.assertEqual(ignored(name), 0)

    def test_ordinary_files_are_still_saved(self):
        for name in ("README.md", "src/survivorship/content/tests.json"):
            with self.subTest(name=name):
                self.assertEqual(ignored(name), 1)


class Guideline(Scratch):
    def test_arithmetic(self):
        for basis, dose, state in (("ABVD: 25 x 2 (d1,15) = 50/cycle x 4 cycles = 200", 200, "right"), ("ABVD: 25 x 2 (d1,15) = 50/cycle x 4 cycles = 200", 250, "unclear"),
                                   ("ABVD: 25 x 2 = 60/cycle x 4 cycles = 240", 240, "wrong"), ("175 mg/m2 x (8 induction doses + 4 doses x 8 cycles = 40 doses)", 7000, "right"),
                                   ("DI 75x4 = 300; plus 1 dose in induction", 300, "right"), ("cycle 1: 100 twice daily x 3 days = 600", 600, "right"),
                                   ("cycle 1: 40 x 5 days = 200 + cycle 5: 40 x 5 days = 200; total 400", 400, "right"), ("Dose not stated", 100, "unclear")):
            self.assertEqual(guideline.check_dose(dose, basis)[0], state, basis)

    def test_every_dose_in_the_tool_is_the_result_of_its_calculation(self):
        text, wrong = guideline.check_doses(ROOT)
        self.assertEqual(wrong, 0, text)
        self.assertNotIn("UNCLEAR", text)

    def test_two_versions(self):
        old = pages(*[PAGE.format(x) + f" chapter{x} " * 6 for x in "abcdef"])
        new = pages("A new chapter with other words that stood nowhere before in this text at all", *[PAGE.format(x) + f" chapter{x} " * 6 for x in "abcde"])
        new[3] = new[3].replace("25 mg/m2", "35 mg/m2")
        result = guideline.compare(old, new, [1, 3, 6, 9])
        self.assertEqual(result[1][:2], ("moved", 2))
        self.assertEqual(result[3][:2], ("changed", 4))
        self.assertEqual([d[1:] for d in result[3][3]], [("25", "35")])
        self.assertNotEqual(result[6][0], "same")
        self.assertEqual(result[9][0], "missing")

    def test_pages_in_words(self):
        self.assertEqual(guideline.pages_in("ARIA AMG v1.4, p 80 (yearly); neuroblastoma p 89, Table 35"), {80, 89})
        self.assertEqual(guideline.pages_in("pages 79-81, pp 90, 92"), {79, 80, 81, 90, 92})

    def test_a_new_file_has_the_format_but_cannot_pass_unfinished(self):
        for kind, code in (("cancer", "WLM"), ("late-effect", None)):
            data = guideline.template(kind, "x", "X", {}, code)
            schema = json.loads((ROOT / "schemas" / ("treatment-plans" if code else "late-effect")).with_suffix(".schema.json").read_text())
            self.assertLessEqual(set(schema["required"]), set(data))
            self.assertIn("TODO", json.dumps(data))
