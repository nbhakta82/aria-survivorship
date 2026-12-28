import contextlib
import io
import json
import os

from helpers import CARDIAC, ROOT, FakeGitHub, Scratch, work, write

import guard

AREAS = work.load_areas(ROOT)
DOC = "tools/notes.md"


class Guard(Scratch):
    def setUp(self):
        super().setUp()
        self.gh = FakeGitHub()

    def check(self, files, author="maria", branch=""):
        return guard.evaluate(files, author, branch, work.checkouts(self.gh), AREAS)

    def hold(self, area, person):
        self.gh.add_issue(f"[check-out] {area}: x", "", person)

    def test_own_area_passes_and_unheld_spill_only_warns(self):
        self.hold("content/cardiac", "Maria")
        _, problems, warnings = self.check([CARDIAC, DOC])
        self.assertEqual(problems, [])
        self.assertIn("project", warnings[0])

    def test_someone_elses_area_fails(self):
        self.hold("content/cardiac", "maria")
        self.hold("project", "ben")
        _, problems, _ = self.check([CARDIAC, DOC])
        self.assertEqual(len(problems), 1)
        self.assertIn("checked out by ben", problems[0])

    def test_another_task_of_the_same_person_is_kept_apart(self):
        self.gh.add_issue("[check-out] content/cardiac: a", '```json\n{"area":"content/cardiac","branch":"work/a"}\n```', "maria")
        self.gh.add_issue("[check-out] look: b", '```json\n{"area":"look","branch":"work/b"}\n```', "maria")
        _, problems, _ = self.check([CARDIAC], branch="work/b")
        self.assertIn("your other task", problems[0])
        self.assertEqual(self.check([CARDIAC], branch="work/a")[1], [])

    def test_instructions_are_shared_so_nobody_is_blocked(self):
        self.hold("content/cardiac", "maria")
        self.hold("instructions", "ben")
        _, problems, warnings = self.check([CARDIAC, "docs/HANDOFF.md"])
        self.assertEqual(problems, [])
        self.assertIn("ben is also working on instructions", warnings[0])

    def test_no_check_out_fails(self):
        _, problems, _ = self.check([CARDIAC])
        self.assertIn("no check-out", problems[0])

    def test_lower_number_holds_the_area(self):
        self.hold("content/cardiac", "ben")
        self.hold("content/cardiac", "maria")
        self.assertTrue(self.check([CARDIAC])[1])

    def test_command_line_writes_summary_and_exit_code(self):
        self.hold("content/cardiac", "ben")
        write(self.tmp, "files.txt", CARDIAC + "\n")
        write(self.tmp, "issues.json", json.dumps(self.gh.checkout_issues()))
        os.environ["GITHUB_STEP_SUMMARY"] = str(self.tmp / "summary.md")
        args = ["--files", str(self.tmp / "files.txt"), "--checkouts", str(self.tmp / "issues.json"),
                "--branch", "work/x", "--root", str(ROOT)]
        with contextlib.redirect_stdout(io.StringIO()):
            self.assertEqual(guard.main(args + ["--author", "maria"]), 1)
            self.assertEqual(guard.main(args + ["--author", "ben"]), 0)
        summary = (self.tmp / "summary.md").read_text(encoding="utf-8")
        self.assertIn("BLOCKED", summary)
        self.assertIn("**Passed**", summary)
