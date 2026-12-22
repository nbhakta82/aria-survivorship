import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

TOOL = Path(__file__).resolve().parent.parent / "tools" / "snapshot.py"


class Snapshot(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.dir = Path(self.tmp.name).resolve() / "p"
        self.dir.mkdir()
        self.git("init", "-qb", "main")
        self.git("config", "user.name", "T")
        self.git("config", "user.email", "t@example.org")
        (self.dir / "a.txt").write_text("one")
        self.git("add", "-A")
        self.git("commit", "-qm", "first")

    def tearDown(self):
        self.tmp.cleanup()

    def git(self, *a):
        return subprocess.run(["git", *a], cwd=self.dir, check=True, capture_output=True, text=True).stdout

    def snap(self, *a):
        return subprocess.run([sys.executable, str(TOOL), *a], cwd=self.dir, check=True, capture_output=True, text=True).stdout

    def test_copy_leaves_the_work_alone_and_can_be_restored(self):
        self.assertIn("nothing new", self.snap())
        (self.dir / "a.txt").write_text("two")
        (self.dir / "new.txt").write_text("new")
        before = self.git("status", "--porcelain"), self.git("rev-parse", "HEAD")
        self.assertIn("saved", self.snap())
        self.assertEqual(before, (self.git("status", "--porcelain"), self.git("rev-parse", "HEAD")))
        self.assertIn("nothing new", self.snap())
        copy = self.snap("--list").split()[0]
        self.snap("--restore", copy)
        self.assertEqual((self.dir.parent / f"p-copy-{copy}" / "a.txt").read_text(), "two")
        self.assertTrue((self.dir.parent / f"p-copy-{copy}" / "new.txt").exists())


if __name__ == "__main__":
    unittest.main()
