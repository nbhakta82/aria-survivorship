# Lessons, and what makes each one happen next time

This page lists what faults and reviews have taught, and what makes each lesson happen next time. It is an index, not a second procedure: the procedures stay in the skills [update-guideline](../.agents/skills/update-guideline/SKILL.md) and [change-screens](../.agents/skills/change-screens/SKILL.md). Whenever something goes wrong, add a line with its "applied by".

**Check** = a test or tool does it; "on a computer" means that somebody has to run it. **Step** = a named step of a skill or document. **Person** = only a human can.

## Screens

Each group of faults is described in [change-screens](../.agents/skills/change-screens/SKILL.md#faults-to-look-for-all-found-here), "Faults to look for, all found here".

| Lesson | Applied by |
|---|---|
| Answers: what a person entered stays, goes or is refused as they expect | Step: change-screens, "Answers" |
| Between patients: nothing of one patient is taken for another's | Step: change-screens, "Between patients" |
| Print and export: paper and files can lose what the screen shows | Step: change-screens, "Print and export" |
| Keyboard, touch and focus | Step: change-screens, "Keyboard, touch and focus" |
| The ARIA look | Step: change-screens, "The ARIA look". Check: `tests/design.test.js` (text sizes and weights), `tests/rules.test.js` (colors) |
| Words and claims: say only what was measured or checked | Step: change-screens, "Words and claims" |
| Traps: for example, a browser check can pass on the wrong page | Step: change-screens, "Traps" |
| Longer words can push a page past a narrow screen | Check: `e2e/journey.mjs` (the pages in `e2e/pages.mjs` at 7 widths), run by GitHub's job `journey` when a page changes. A required check since 29 December 2026 |
| On a 320 px phone a label stuck out of its card. On one computer it was still just inside the screen, so the width check passed; on another, in the same browser, the letters were a fraction wider and the page was 3 px too wide | Check: GitHub's job `journey` runs the width check on Linux. A title beside a label lets the label move under it, and a word wider than the card breaks (`src/host/ReviewView.vue`) |
| A width check measured the page after a fixed wait, perhaps before its lettering had loaded | Check: `e2e/journey.mjs` waits for the lettering and fails if it does not load |
| Bootstrap's class `placeholder` greyed out a source tag | Check: `tests/content-pages.test.js` |
| A kept radiation dose must never come back into another plan | Check: `tests/integration.test.js` |
| Unticking "No chemotherapy" gives the drugs back | Check: `tests/integration.test.js` |
| The offer of radiation fields must not vanish after the first answer | Check: `tests/integration.test.js` |
| A "last done" year that cannot be one is refused, and the saved year stays | Check: `tests/integration.test.js` |
| The form says when it holds an earlier patient's answers, but not for doses carried over from a disease page | Check: `tests/integration.test.js` |
| A visit note cannot be made without a visit year | Check: `tests/integration.test.js` |
| The testing warning is on the paper, not only on the screen | Check, on a computer: `npm run audit:screens` (`e2e/screen-audit.mjs`) |

## Clinical content and reviews

| Lesson | Applied by |
|---|---|
| A dose needs a second calculation. A second AI model recalculated every drug dose | Step: update-guideline, steps 3 and 4. Check: `python3 tools/guideline.py check-doses`, run by `tests_tools/test_guideline.py` |
| `check-doses` finds about 96 of 100 altered doses, and cannot see that the wrong row of a table was used | Step: update-guideline, step 4, the third reading |
| Tables lose their columns in text | Step: update-guideline, step 1: check every number from a table in the PDF itself |
| A gap is never filled from memory, another guideline or "what is usual" | Step: update-guideline, "Never" |
| An ARIA plan ID is never linked by a similar name alone | Person: a clinical expert says which treatment it is (update-guideline, "Linking ARIA's plan IDs") |
| A wrong plan that was found can come back | Step: add a test before the fix ([AGENTS.md](../AGENTS.md), "Content rules"). Cases from the independent reviews: `tests/combinations.test.js` and the two after it |
| Repairs bring their own faults. The last corrections after the review were tested but not reviewed again | For screens, Step: change-screens, step 5. For content and engine: Not yet covered |
| AI review does not replace clinical experts. They have not yet reviewed the content | Person: clinical experts, the first release gate. Check: `tools/rules.py` stops a change that marks content as reviewed without the director's override |

## Working together

| Lesson | Applied by |
|---|---|
| Others can edit the director's override comment, and it keeps his name | Check: `tools/rules.py` does not count an edited comment (`tests_tools/test_rules.py`) |
| A version can need packages that are not installed yet | Check, on a computer: `tools/work.py` installs them before it runs the checks there (`tests_tools/test_work.py` tests that they are noticed) |
| Tests never touch the person's own browser | Step: [AGENTS.md](../AGENTS.md), "Code rules". Not yet covered by a check |
| Slow computers need more time in the page tests | Check: `tests/integration.test.js` and `tests/content-pages.test.js` wait up to 15 seconds. Step: change-screens, "Traps" |
| A check asked for words, and the save tool threw them away when no file had changed | Check: `tools/work.py` saves words alone (`tests_tools/test_work.py`) |

## Learned in the other ARIA projects

| Lesson | Applied by |
|---|---|
| A link to the installed packages was saved and had to be removed (aria-diseases) | Check: `.gitignore`, tested by `tests_tools/test_guideline.py` |
| Word originals of a source were saved in a public project and later taken out (aria-supportive-care) | Check: `.gitignore`, tested by `tests_tools/test_guideline.py` |
| Models of one company can share a blind spot (aria-diseases) | Step: update-guideline, step 3 |
| A program that had stopped early reported "identical". A green check does not mean that anybody reviewed anything (aria-diseases) | Step: the pull request says how many facts were read and how the two readers differed (update-guideline, step 6), and what ran ([AGENTS.md](../AGENTS.md), "How much to check and review"). Reading a program's output to the end: Not yet covered |
| A report of what changes for readers left out part of a page and showed no change (aria-supportive-care, 27 December 2026, the pancreatitis and sepsis pathways) | Check: `npm run clinical:effect` runs the approved version's own engine and content. It compares risks, tests and the follow-up level, not the words of the pages. On a computer, `npm run screens:compare` compares the printed plan, parts of the disease pages and the late effects list, not every page |
