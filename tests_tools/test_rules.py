from helpers import ROOT, Scratch

import json

import rules

SETTINGS = json.loads((ROOT / rules.RULES).read_text(encoding="utf-8"))
HEART = "src/survivorship/content/late-effects/heart.json"
PLANS = "src/survivorship/content/regimens/hodgkin.json"


def topic(**changes):
    item = {"test": "echo", "text": "Echo every 5 years", "basis": "ighg", "evidence": "p 14", "when": {"doxEq": True, "gte": 100}, "schedule": {"everyYears": 5}, **changes}
    return json.dumps({"id": "heart", "reviewed": False, "source": {"pages": [14]}, "risk": [{"id": "high", "label": "High", "when": {"doxEq": True, "gte": 250}}], "surveillance": [item]})


def comment(body, who="nbhakta82", at="2026-12-23T10:00:00Z", edited=None):
    return {"user": {"login": who}, "created_at": at, "updated_at": edited or at, "body": body, "html_url": "x"}


class Rules(Scratch):
    def broken(self, path, old, new):
        return [r for r, _ in rules.evaluate([path], lambda _: old, lambda _: new, SETTINGS)]

    def test_an_ordinary_change_is_free(self):
        self.assertEqual(self.broken("docs/HANDOFF.md", "a", "b"), [])
        self.assertEqual(self.broken("src/survivorship/views/LandingView.vue", "a", "b"), [])
        self.assertEqual(self.broken(HEART, topic(), topic(text="Echocardiogram every 5 years")), [])

    def test_a_clinical_value_changes_only_with_its_source(self):
        self.assertEqual(self.broken(HEART, topic(), topic(schedule={"everyYears": 2})), ["R2"])
        self.assertEqual(self.broken(HEART, topic(), topic(schedule={"everyYears": 2}, evidence="IGHG 2027, p 20")), [])
        self.assertEqual(self.broken(HEART, topic(), topic(basis="aria-amg", evidence="AMG p 3")), ["R1"])
        self.assertEqual(self.broken(HEART, topic(), topic().replace('"gte": 250', '"gte": 300')), ["R2"])
        dose = lambda d, basis: json.dumps({"regimens": [{"id": "HOD-A-1", "exposures": [{"agent": "doxorubicin", "dose": d, "basis": basis, "pages": [30]}]}]})
        self.assertEqual(self.broken(PLANS, dose(200, "50 x 4 = 200"), dose(250, "50 x 4 = 200")), ["R2"])
        self.assertEqual(self.broken(PLANS, dose(200, "50 x 4 = 200"), dose(250, "50 x 5 = 250")), [])

    def test_identifiers_reviews_tests_and_safeguards_are_protected(self):
        self.assertEqual(self.broken(HEART, topic(), topic().replace('"id": "high"', '"id": "top"')), ["R6"])
        self.assertEqual(self.broken(HEART, topic(), None), ["R6"])
        self.assertEqual(self.broken(HEART, topic(), topic().replace('"reviewed": false', '"reviewed": true')), ["R3"])
        self.assertEqual(self.broken("tests/engine.test.js", "test('a', () => { expect(1) })", "test('a', () => {})"), ["R5"])
        self.assertEqual(self.broken("tests/engine.test.js", "test('a', () => { expect(1) })", "test.skip('a', () => { expect(1) })")[0], "R5")
        for path, rule in (("RULES.md", "R9"), (".github/workflows/checks.yml", "R9"), ("tools/rules.py", "R9"), (".github/aria-look.json", "R4"), ("src/survivorship/aria/site.js", "R8")):
            self.assertEqual(self.broken(path, "a", "b"), [rule], path)
        self.assertEqual(self.broken("AGENTS.md", "x <!-- fixed: R9 -->never<!-- /fixed -->", "x <!-- fixed: R9 -->maybe<!-- /fixed -->"), ["R9"])
        self.assertEqual(self.broken("AGENTS.md", "x <!-- fixed: R9 -->never<!-- /fixed -->", "y <!-- fixed: R9 -->never<!-- /fixed -->"), [])
        self.assertEqual(self.broken("package.json", '{"dependencies":{"vue":"3.5.47"}}', '{"dependencies":{"vue":"3.6.0"}}'), ["R8"])

    def test_only_the_director_approves_a_proposal(self):
        page = lambda state: f"## Status\n\n| # | Proposal | Section | Status | Mock-up |\n|---|---|---|---|---|\n| 1 | Due first | `care-plan` | {state} | None |\n\n## How\n"
        path = "docs/UI-PROPOSALS.md"
        self.assertEqual(self.broken(path, page("Waiting for a decision"), page("Approved (22 December)")), ["R4"])
        self.assertEqual(self.broken(path, page("Waiting for a decision"), page("Being built (Maria)")), ["R4"])
        self.assertEqual(self.broken(path, page("Approved (22 December)"), page("Being built (Maria)")), [])

    def test_an_override_needs_the_director_a_reason_and_the_present_version(self):
        given = lambda *c: sorted(rules.overrides(c, SETTINGS["owners"], "2026-12-23T09:00:00Z"))
        self.assertEqual(given(comment("Yes.\nOVERRIDE R4: ARIA 6.4 uses this blue\nOVERRIDE R9: with it")), ["R4"])
        self.assertEqual(given(comment("OVERRIDE R4: ARIA 6.4 uses this blue", who="maria")), [])
        self.assertEqual(given(comment("OVERRIDE R4: ARIA 6.4 uses this blue", at="2026-12-23T08:59:00Z")), [])
        self.assertEqual(given(comment("Please write OVERRIDE R4: ARIA 6.4 uses this blue")), [])
        self.assertEqual(given(comment("> OVERRIDE R4: ARIA 6.4 uses this blue")), [])

    def test_an_edited_comment_is_no_override(self):
        """Everybody with write access can edit the director's comment, and it keeps his name."""
        edited = comment("OVERRIDE R4: ARIA 6.4 uses this blue", edited="2026-12-23T10:05:00Z")
        self.assertEqual(rules.overrides([edited], SETTINGS["owners"], "2026-12-23T09:00:00Z"), {})

    def test_the_leads_approval_of_this_version_covers_the_listed_rules_only(self):
        review = lambda state, sha="v2", who="lead": {"state": state, "commit_id": sha, "user": {"login": who}}
        given = lambda *r: sorted(rules.approvals(r, SETTINGS["owners"], "v2", ["R4"]))
        self.assertEqual(given(review("APPROVED"), review("COMMENTED")), ["R4"])
        self.assertEqual(given(review("APPROVED", sha="v1")), [])
        self.assertEqual(given(review("APPROVED", who="maria")), [])
        self.assertEqual(given(review("APPROVED"), review("CHANGES_REQUESTED")), [])

    def test_the_time_a_version_arrived_comes_from_github(self):
        class Fake:
            repo = "a/b"

            def _api(self, path):
                return {"workflow_runs": [{"created_at": "2026-12-23T12:00:00Z"}, {"created_at": "2026-12-23T11:00:00Z"}]}
        self.assertEqual(rules.arrived(Fake(), "a" * 40), ["2026-12-23T11:00:00Z"])
