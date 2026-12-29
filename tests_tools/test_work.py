import datetime as dt
import json
import unittest

from helpers import CARDIAC, NOW, Project, sh, stamp, work, write

import guard
import stale

REASON = "Nothing changes for readers, only a label"


class Areas(unittest.TestCase):
    def test_first_match_wins(self):
        areas = work.load_areas(work.Path(__file__).resolve().parent.parent)
        s = "src/survivorship/"
        expected = {
            s + "content/late-effects/cardiac.json": "content/cardiac",
            s + "content/regimens/osteosarcoma.json": "regimens/osteosarcoma",
            s + "content/learn.json": "landing-learn",
            s + "content/tests.json": "shared-content",
            s + "views/TopicView.vue": "late-effects-pages",
            s + "components/generator/a/B.vue": "generator",
            s + "components/plan/Visit.vue": "care-plan",
            s + "components/Badge.vue": "look",
            s + "styles/main.css": "look",
            s + "engine/rules.js": "engine",
            "tests/engine.test.js": "engine",
            "tests_tools/test_work.py": "project",
            "src/host/team.js": "host",
            "vite.lib.config.js": "host",
            "index.html": "host",
            "docs/index.html": "instructions",
            "package.json": "project",
        }
        self.assertEqual({p: work.area_of(p, areas) for p in expected}, expected)
        self.assertIsNone(work.find_area("content/../../x", areas))
        self.assertIsNone(work.find_area("nonsense", areas))


class CheckOut(Project):
    def test_start_creates_issue_and_work_folder_without_pushing(self):
        folder = self.work().start("content/cardiac", "update echo intervals", agent="Copilot")
        co = work.checkouts(self.gh)[0]
        self.assertEqual((co["area"], co["person"], co["agent"]), ("content/cardiac", "maria", "Copilot"))
        self.assertEqual(co["branch"], "work/content-cardiac-maria-261222")
        self.assertEqual(sh(folder, "branch", "--show-current"), co["branch"])
        self.assertEqual(sh(self.remote, "branch", "--list", "work/*"), "")

    def test_start_refused_when_taken(self):
        self.gh.add_issue("[check-out] content/cardiac: mine", "", "ben")
        with self.assertRaisesRegex(work.Stop, "taken by ben.*(.|\n)*issues/1"):
            self.work().start("content/cardiac", "x")
        self.assertEqual(len(self.gh.issues), 1)

    def test_start_refuses_misspelt_topic(self):
        with self.assertRaisesRegex(work.Stop, "--new"):
            self.work().start("content/cardiak", "x")
        self.work().start("content/brand-new", "x", new=True)

    def test_race_lowest_number_wins(self):
        self.gh.rival = "content/cardiac"
        with self.assertRaisesRegex(work.Stop, "ben took content/cardiac a moment before you"):
            self.work().start("content/cardiac", "x")
        self.assertEqual([i["state"] for i in self.gh.issues.values()], ["open", "closed"])
        self.assertFalse((self.local / ".worktrees").exists())

    def test_without_permission_to_label(self):
        self.gh.drop_label = True
        with self.assertRaisesRegex(work.Stop, "add you"):
            self.work().start("content/cardiac", "x")
        self.assertEqual(self.gh.issues[1]["state"], "closed")

    def test_release_only_own(self):
        self.gh.add_issue("[check-out] pdf: theirs", "", "ben")
        with self.assertRaisesRegex(work.Stop, "not one of your"):
            self.work().release(issue=1)
        self.work().start("content/cardiac", "x")
        self.work().release()
        self.assertEqual([i["state"] for i in self.gh.issues.values()], ["open", "closed"])


class SaveSyncFinish(Project):
    def setUp(self):
        super().setUp()
        self.folder = self.work().start("content/cardiac", "x")

    def test_save_pushes_and_warns_about_other_areas(self):
        self.gh.add_issue("[check-out] project: docs", "", "ben")
        write(self.folder, CARDIAC, "line one changed\n")
        write(self.folder, "tools/notes.md", "changed\n")
        self.work().save("edit")  # from the main folder: finds the work folder
        self.assertIn("TAKEN by ben", self.said())
        self.assertIn("tools/notes.md", self.said())
        branch = work.checkouts(self.gh)[0]["branch"]
        self.assertEqual(sh(self.remote, "log", "-1", "--format=%s %ae", branch),
                         "edit maria@users.noreply.github.com")

    def test_save_refuses_possible_patient_data(self):
        write(self.folder, "patients.xlsx", "x")
        with self.assertRaisesRegex(work.Stop, "patients.xlsx"):
            self.work(self.folder).save("oops")
        write(self.folder, "study.dta", "x")
        with self.assertRaisesRegex(work.Stop, "study.dta"):
            self.work(self.folder).save("oops")
        self.assertEqual(sh(self.remote, "branch", "--list", "work/*"), "")

    def test_sync_conflict_is_explained_and_undone(self):
        write(self.folder, CARDIAC, "mine\n")
        self.work(self.folder).save("mine")
        write(self.seed, CARDIAC, "theirs\n")
        self.upstream("theirs")
        head = sh(self.folder, "rev-parse", "HEAD")
        with self.assertRaisesRegex(work.Stop, "cannot be combined(.|\n)*cardiac.json"):
            self.work(self.folder).sync()
        self.assertEqual(sh(self.folder, "rev-parse", "HEAD"), head)
        self.assertEqual(sh(self.folder, "status", "--porcelain"), "")

    def test_sync_brings_in_main(self):
        write(self.seed, "docs/new.md", "new\n")
        self.upstream("new doc")
        self.work(self.folder).sync()
        self.assertTrue((self.folder / "docs/new.md").exists())

    def test_the_approved_copy_follows_github_but_never_over_unsaved_work(self):
        write(self.seed, "docs/new.md", "new\n")
        self.upstream("new doc")
        write(self.local, "docs/notes.md", "my unsaved words\n")
        self.work(self.folder).sync()
        self.assertFalse((self.local / "docs/new.md").exists())
        self.assertEqual((self.local / "docs/notes.md").read_text(), "my unsaved words\n")
        self.assertIn("changed by hand", self.said())
        sh(self.local, "checkout", "-q", "--", "docs/notes.md")
        self.work(self.folder).sync()
        self.assertTrue((self.local / "docs/new.md").exists())

    def test_notices_a_package_that_is_missing_or_old(self):
        write(self.folder, "package.json", '{"devDependencies": {"ajv": "8.1.0"}}')
        ready = lambda: self.work().packages_ready(self.folder)
        self.assertFalse(ready())
        write(self.local, "node_modules/ajv/package.json", '{"version": "8.0.0"}')
        self.assertFalse(ready())
        write(self.local, "node_modules/ajv/package.json", '{"version": "8.1.0"}')
        self.assertTrue(ready())

    def test_never_works_inside_a_cloud_folder(self):
        cloud = self.tmp / "OneDrive - Hospital" / "tool"
        sh(self.tmp, "clone", "-q", str(self.remote), str(cloud))
        with self.assertRaisesRegex(work.Stop, "synchronised with the cloud"):
            self.work(cloud).start("content/fatigue", "x", new=True)

    def test_a_save_carries_what_changes_for_patients(self):
        write(self.folder, CARDIAC, "changed\n")
        self.work(self.folder).save("edit", effect="Echocardiograms every 2 years for more women")
        self.assertIn("Clinical-effect: Echocardiograms every 2 years", sh(self.folder, "log", "-1", "--format=%B"))

    def saved_without_words(self):
        write(self.folder, CARDIAC, "changed\n")
        self.work(self.folder).save("edit")
        return sh(self.folder, "rev-parse", "HEAD")

    def assert_words_alone_sent(self, before, trailer):
        self.assertEqual(sh(self.folder, "rev-parse", "HEAD^"), before)
        self.assertEqual(sh(self.folder, "diff", "--name-only", before, "HEAD"), "")
        self.assertEqual(sh(self.folder, "log", "-1", "--format=%(trailers:only)"), trailer)
        branch = work.checkouts(self.gh)[0]["branch"]
        self.assertEqual(sh(self.remote, "rev-parse", branch), sh(self.folder, "rev-parse", "HEAD"))

    def test_words_can_be_added_after_the_files_were_saved(self):
        before = self.saved_without_words()
        self.work(self.folder).save("edit", effect="Echocardiograms every 2 years for more women")
        self.assert_words_alone_sent(before, "Clinical-effect: Echocardiograms every 2 years for more women")

    def test_the_review_of_the_instructions_can_be_added_alone(self):
        before = self.saved_without_words()
        self.work(self.folder).save("reviewed", instructions=REASON)
        self.assert_words_alone_sent(before, f"Instructions-reviewed: {REASON}")

    def test_a_save_with_no_change_and_no_words_makes_no_commit(self):
        before = self.saved_without_words()
        for words in ({}, {"effect": "  "}, {"instructions": "ok"}):
            self.work(self.folder).save("again", **words)
        self.assertEqual(sh(self.folder, "rev-parse", "HEAD"), before)
        self.assertEqual(self.said().count("No new changes since your last save."), 3)

    def test_finish_opens_one_pull_request(self):
        write(self.folder, CARDIAC, "better\n")
        self.settings(preview="https://nbhakta82.github.io/aria-survivorship/pr/NUMBER/")
        w = self.work(self.folder)
        with self.assertRaisesRegex(work.Stop, "not saved"):
            w.finish("Better intervals")
        w.save("better")
        w.finish("Better intervals")
        w.finish("Better intervals")
        self.assertEqual(len(self.gh.pulls), 1)
        self.assertIn("Closes #1", self.gh.pulls[0]["body"])
        self.assertIn("github.io/aria-survivorship/pr/100/", self.said())

    def test_failing_checks_stop_finish(self):
        write(self.folder, "package.json", "{}")
        (self.folder / "node_modules").mkdir()
        write(self.folder, ".gitignore", ".worktrees/\nnode_modules/\n")
        fake_npm = self.tmp / "npm"
        write(self.tmp, "npm", "#!/bin/sh\necho 'a test broke'\nexit 1\n")
        fake_npm.chmod(0o755)
        self.work(self.folder).save("x")
        with self.assertRaisesRegex(work.Stop, "a test broke"):
            self.work(self.folder, npm=str(fake_npm)).finish("x", check=True)
        self.assertEqual(self.gh.pulls, [])

    def test_free_areas_join_the_check_out_and_taken_ones_do_not(self):
        self.gh.add_issue("[check-out] look: theirs", "", "ben")
        write(self.folder, "src/host/app.js", "x\n")
        write(self.folder, "src/survivorship/styles/main.css", "x\n")
        self.work(self.folder).save("two parts")
        mine = work.checkouts(self.gh)[0]
        self.assertEqual(mine["areas"], ["content/cardiac", "host"])
        self.assertIn('"branch": "work/content-cardiac', self.gh.issues[mine["number"]]["body"])
        areas = work.load_areas(work.Path(__file__).resolve().parent.parent)
        _, problems, _ = guard.evaluate(["src/host/app.js", "src/survivorship/styles/main.css"], "maria", "",
                                        work.checkouts(self.gh), areas)
        self.assertEqual(len(problems), 1)
        self.assertIn("look is checked out by ben", problems[0])

    def settings(self, **facts):
        write(self.folder, work.SETTINGS, json.dumps(facts))

    def ready(self, lead, **facts):
        write(self.seed, ".github/CODEOWNERS", "# x\n/src/survivorship/content/ @lead\n")
        write(self.seed, work.SETTINGS, json.dumps({"lead": lead, **facts}))
        self.upstream("owners")
        self.work(self.folder).sync()
        write(self.folder, CARDIAC, "better\n")
        self.work(self.folder).save("better", effect=REASON)

    def publish(self):
        return self.work(self.folder).publish(pause=lambda _: None)

    def test_publish_puts_the_leads_own_change_live(self):
        self.ready(lead="maria")
        self.assertTrue(self.publish())
        self.assertEqual((self.gh.merged, self.gh.waiting), ([100], []))

    def test_a_colleagues_clinical_change_waits_for_the_lead_then_publishes_itself(self):
        self.ready(lead="lead")
        self.assertFalse(self.publish())
        self.assertEqual((self.gh.merged, self.gh.waiting), ([], [100]))
        self.assertIn("publishes itself", self.said())

    def test_a_trusted_colleague_publishes_without_waiting(self):
        self.ready(lead="lead", trusted=["Maria"])
        self.assertTrue(self.publish())

    def test_nobody_can_add_themselves_to_the_trusted_list(self):
        self.ready(lead="lead")
        self.settings(lead="lead", trusted=["maria"])
        self.work(self.folder).save("trust me", effect=REASON)
        self.assertFalse(self.publish())

    def test_only_the_lead_trusts_and_github_follows_the_approved_list(self):
        write(self.folder, ".github/CODEOWNERS", "# x\n/content/ @maria\n")
        self.settings(lead="maria")
        self.work(self.folder).trust("ben")
        self.assertEqual(self.gh.bypass, set())  # not before the list is approved
        self.assertEqual(json.loads((self.folder / work.SETTINGS).read_text())["trusted"], ["ben"])
        self.assertIn("/content/ @maria @ben", (self.folder / ".github/CODEOWNERS").read_text())
        write(self.seed, work.SETTINGS, json.dumps({"lead": "maria", "trusted": ["ben"]}))
        self.upstream("trust ben")
        self.work().fetch()
        self.work().sync_trust()
        self.assertEqual(self.gh.bypass, {"ben"})
        self.work(self.folder).trust("ben", stop=True)
        self.assertEqual(self.gh.bypass, set())  # ending it is immediate
        self.settings(lead="lead")
        with self.assertRaisesRegex(work.Stop, "Only"):
            self.work(self.folder).trust("ben")

    def test_the_leads_approve_is_enough_for_a_colleagues_look_change(self):
        write(self.seed, ".github/rules.json", json.dumps({"approval_covers": ["R4"]}))
        self.ready(lead="lead")
        self.gh.states = {"app": "success", "tools": "success", "guard": "success", "instructions": "success", "rules": "failure"}
        self.gh.words = "Stopped by R4. See the comment"
        self.assertFalse(self.publish())
        self.assertEqual((self.gh.asked, self.gh.waiting), (["lead"], [100]))
        self.gh.words = "Stopped by R4, R7. See the comment"
        with self.assertRaisesRegex(work.Stop, "failed: rules"):
            self.publish()

    def test_release_closes_the_open_change(self):
        self.ready(lead="lead")
        self.publish()
        self.work(self.folder).release()
        self.assertEqual(self.gh.pulls, [])

    def test_publish_never_merges_past_a_failed_or_missing_check(self):
        self.ready(lead="maria")
        for states, words in (({"app": "failure", "tools": "success", "guard": "success", "instructions": "success",
                                "rules": "success"}, "failed: app"),
                              ({"app": "success", "guard": "success"}, "still running")):
            self.gh.states = states
            with self.assertRaisesRegex(work.Stop, words):
                self.publish()
        self.assertEqual(self.gh.merged, [])


class Takeover(Project):
    def hold(self, hours_ago):
        self.gh.add_issue("[check-out] content/cardiac: old work",
                          '```json\n{"area":"content/cardiac","branch":"work/content-cardiac-ben-261201"}\n```',
                          "ben", hours_ago=hours_ago)

    def test_refused_while_fresh_allowed_with_agreement(self):
        self.hold(hours_ago=3)
        with self.assertRaisesRegex(work.Stop, "still using"):
            self.work().takeover("content/cardiac")
        self.work().takeover("content/cardiac", agreed=True)
        self.assertEqual(self.gh.issues[1]["state"], "closed")
        self.assertIn("as agreed", self.gh.notes[1][0]["body"])
        self.assertEqual(work.checkouts(self.gh)[0]["person"], "maria")

    def test_stale_can_be_taken_over(self):
        self.hold(hours_ago=72)
        self.gh.comment(1, "anyone there?", person="maria", hours_ago=1)  # not the holder: still stale
        self.work().takeover("content/cardiac", "finish it")
        self.assertEqual(work.checkouts(self.gh)[0]["what"], "finish it")

    def test_recent_work_or_open_pull_request_is_not_stale(self):
        self.hold(hours_ago=72)
        self.gh.branch_dates["work/content-cardiac-ben-261201"] = stamp(2)
        with self.assertRaisesRegex(work.Stop, "still using"):
            self.work().takeover("content/cardiac")
        self.gh.branch_dates.clear()
        self.gh.pulls = [{"number": 9, "head": {"ref": "work/content-cardiac-ben-261201"},
                          "user": {"login": "ben"}}]
        with self.assertRaisesRegex(work.Stop, "still using"):
            self.work().takeover("content/cardiac")

    def test_status_flags_and_reminds_once(self):
        self.hold(hours_ago=72)
        self.work().status()
        self.assertIn("STALE", self.said())
        stale.remind(self.gh, NOW, out=self.log.append)
        stale.remind(self.gh, NOW + dt.timedelta(hours=1), out=self.log.append)
        self.assertEqual(len(self.gh.notes[1]), 1)


if __name__ == "__main__":
    unittest.main()
