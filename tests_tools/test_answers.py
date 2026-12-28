from helpers import Scratch, write

import answers

FORM = {"items": [
    {"id": "a", "number": 1, "topic": "sepsis", "now": "n", "ask": "q", "options": []},
    {"id": "b", "number": 2, "topic": "sepsis", "now": "n", "ask": "q2", "options": []},
    {"id": "c", "number": 3, "topic": "other", "now": "n", "ask": "q3", "options": []},
    {"id": "d", "number": 4, "topic": "sepsis", "settled": "1 January", "now": "n", "ask": "q4", "options": []}]}
WORDS = answers.stamp(FORM["items"][0])


def sent(answer, wording=WORDS):
    return (f"Name: X\n\n== Sepsis\n\n1. Title (with brackets) (a)\n   Wording: {wording}\n   Answer: {answer}\n"
            "   Comment: two\nlines\n\nNot answered: 2")


class Answers(Scratch):
    def test_reads_the_forms_text(self):
        got = answers.parse(sent("Something else: first\n\nsecond"))["a"]
        self.assertEqual((got["number"], got["answer"], got["comment"]), (1, "Something else: first second", "two lines"))

    def test_missing_counts_only_topics_taken_up_and_open_questions(self):
        result = answers.judge(FORM, answers.parse(sent("Yes (as suggested)")), [])
        self.assertEqual((result["done"], result["missing"], result["open"]), ([1], [2], 2))

    def test_a_different_earlier_answer_is_asked_about(self):
        result = answers.judge(FORM, answers.parse(sent("No")), [(5, answers.parse(sent("Yes (as suggested)")))])
        self.assertEqual(result["differs"], [(1, 5, "Yes", "No")])
        words = answers.reply("x", result, 6, "@lead")
        self.assertIn("confirm which is right", words)
        self.assertIn("in #5 `Yes`; here `No`", words)
        asked_first = [(5, answers.parse(sent("EXPLANATION WANTED before answering")))]
        self.assertEqual(answers.judge(FORM, answers.parse(sent("Yes")), asked_first)["differs"], [])

    def test_old_wording_is_asked_again_and_words_cannot_mention_people(self):
        result = answers.judge(FORM, answers.parse(sent("Yes", wording="zzz")), [])
        self.assertEqual(result["changed"], [1])
        self.assertNotIn("@everyone", answers.clean("@everyone <b> | x"))

    def test_each_title_finds_its_own_questions(self):
        for path in ("src/host/review-form.json", "src/host/review-form-AML.json", "docs/questions/questions.json"):
            write(self.tmp, path, "{}")
        found = {t: f and f.name for t in ("[review] A: 1", "[review AML] A: 1", "[answers] Team", "[review ../x] A", "[content] y")
                 for f in [answers.form_file(self.tmp, t)]}
        self.assertEqual(list(found.values()),
                         ["review-form.json", "review-form-AML.json", "questions.json", None, None])

    def test_a_form_without_wording_and_a_list_of_pairs(self):
        text = ("1. First (a)\n   Answer: Yes\n\n2. Pairs (b)\n   Answer: \n     x|y: Not answered\n"
                "     y|z: Not answered\n")
        result = answers.judge(FORM, answers.parse(text), [])
        self.assertEqual((result["done"], result["missing"], result["changed"]), ([1], [2], []))
