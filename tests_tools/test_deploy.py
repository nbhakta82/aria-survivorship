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

    def test_bad_target_is_refused(self):
        for target in ("pr/../x", "root"):
            with self.assertRaises(SystemExit):
                deploy_pages.publish(self.local, target)
