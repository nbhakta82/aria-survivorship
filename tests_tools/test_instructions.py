from helpers import CARDIAC, ROOT, Project, run_tool, sh, work, write

import instructions

RULES = """{ "rules": [
  { "changed": ["src/survivorship/content/**"], "review": ["docs/SPEC.md"] },
  { "changed": ["tools/**"], "review": ["docs/TEAM.md"] } ] }"""


class Instructions(Project):
    def setUp(self):
        super().setUp()
        write(self.seed, instructions.MAP, RULES)
        write(self.seed, "docs/SPEC.md", "spec\n")
        self.upstream("rules")
        self.folder = self.work().start("content/cardiac", "x")

    def check(self):
        return run_tool("instructions.py", "--root", str(self.folder), "--base", "origin/main")

    def test_a_save_waits_until_the_instructions_were_reviewed(self):
        write(self.folder, CARDIAC, "changed\n")
        for answer in (None, "ok"):
            with self.assertRaisesRegex(work.Stop, "docs/SPEC.md"):
                self.work(self.folder).save("edit", instructions=answer)
        self.assertNotEqual(sh(self.folder, "status", "--porcelain"), "")
        self.work(self.folder).save("edit", instructions="Only a spelling correction in one label")
        self.assertIn("Instructions-reviewed: Only a spelling", sh(self.folder, "log", "-1", "--format=%B"))
        self.assertEqual(self.check().returncode, 0)

    def test_updating_the_document_is_enough(self):
        write(self.folder, CARDIAC, "changed\n")
        write(self.folder, "docs/SPEC.md", "new spec\n")
        self.work(self.folder).save("edit")
        self.assertEqual(self.check().returncode, 0)

    def test_github_stops_a_change_that_went_round_the_save_command(self):
        write(self.folder, CARDIAC, "changed\n")
        sh(self.folder, "-c", "user.name=T", "-c", "user.email=t@example.org", "commit", "-qam", "by hand")
        result = self.check()
        self.assertEqual(result.returncode, 1)
        self.assertIn("docs/SPEC.md", result.stdout)

    def test_a_change_that_no_document_describes_is_saved_as_before(self):
        write(self.folder, "public/note.txt", "x\n")
        self.work(self.folder).save("edit")

    def test_every_document_in_the_real_list_exists(self):
        for rule in instructions.load_rules(ROOT):
            for document in rule["review"]:
                self.assertTrue((ROOT / document).exists(), document)
