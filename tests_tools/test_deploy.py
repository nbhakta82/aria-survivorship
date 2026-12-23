import time

from helpers import Project, sh, write

import deploy_pages


class Deploy(Project):
    def files(self):
        return set(sh(self.remote, "ls-tree", "-r", "--name-only", "gh-pages").split("\n"))

    def site(self, name):
        write(self.tmp, f"{name}/index.html", name)
        write(self.tmp, f"{name}/{name}.js", name)
        return self.tmp / name

    def test_previews_survive_live_updates(self):
        deploy_pages.publish(self.local, "root", self.site("v1"))
        deploy_pages.publish(self.local, "pr/7", self.site("preview"))
        deploy_pages.publish(self.local, "root", self.site("v2"))
        self.assertEqual(self.files(), {".nojekyll", "index.html", "v2.js",
                                        "pr/7/index.html", "pr/7/preview.js"})
        deploy_pages.publish(self.local, "pr/7")
        self.assertEqual(self.files(), {".nojekyll", "index.html", "v2.js"})

    def test_a_page_left_open_still_finds_the_files_of_its_version(self):
        for name in ("v1", "v2"):
            write(self.tmp, f"{name}/assets/part-{name}.js", name)
            deploy_pages.publish(self.local, "root", self.site(name))
        self.assertLessEqual({"assets/part-v1.js", "assets/part-v2.js"}, self.files())
        self.assertNotIn("v1.js", self.files())
        deploy_pages.KEEP_DAYS, before = 0, deploy_pages.KEEP_DAYS
        self.addCleanup(setattr, deploy_pages, "KEEP_DAYS", before)
        time.sleep(2)
        write(self.tmp, "v3/assets/part-v3.js", "v3")
        deploy_pages.publish(self.local, "root", self.site("v3"))
        self.assertEqual({f for f in self.files() if f.startswith("assets/")}, {"assets/part-v3.js"})

    def test_bad_target_is_refused(self):
        for target in ("pr/../x", "root"):
            with self.assertRaises(SystemExit):
                deploy_pages.publish(self.local, target)
