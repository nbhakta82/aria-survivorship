# Testing

| Command | What it checks | Runs on GitHub |
|---|---|---|
| `npm run check:content` | Every rule, reference, dose and source in the content files | Every change |
| `npm test` | Engine, content pages, PDF, integration, design rules, and that these documents match the code (Vitest, jsdom) | Every change |
| `npm run build`, `npm run build:lib` | Both builds | Every change |
| `npm run check` | All of the above, and the PDF test makes a plan for every treatment, not only every eighth one of each cancer | No. GitHub runs the three rows above, with every eighth one |
| `npm run clinical:effect` | What a change of content or engine means for more than 700 invented patients, compared with the approved version | Every change; a difference must be explained in words |
| `python3 tools/guideline.py check-doses` | Recalculates every dose from the calculation beside it | Every change |
| `python3 tools/rules.py` | The fixed rules of [RULES.md](../RULES.md) | Every change, with the approved version of the rules |
| `npm run e2e` | A clinician's path in a real browser engine, and every page at 7 screen widths. Add `-- webkit`, `-- firefox` or `-- all` | When a page changes, in Chromium only; a required check. Run WebKit and Firefox before a release |
| `npm run e2e:security` | Network traffic, browser storage, Content Security Policy, hostile links, accessibility | When a page changes; a required check |
| `npm run audit:screens` | Every page and window at four screen sizes: errors, cut-off or covered text, scrolling, repeated ids, accessibility rules, print width and the testing warning. Pictures and measured styles go to `screen-audit/` | No. Run after a change of screens |
| `npm run screens:compare` | The words on the printed plan, every disease page, the late effects filter and the plan link, compared with the approved version | No. Run when a screen shows clinical facts differently |
| `npm run review:sheet` | Writes a fillable form on which a person accepts or rejects each difference from the ARIA Guide | No. Run when the differences change |
| `python3 -m unittest discover -s tests_tools` | The tools for working together | Every change |

The browser tests need `npm run build` first, and once per computer `npx playwright install chromium webkit firefox`.

On GitHub the job `journey` in `.github/workflows/checks.yml` runs the two `e2e` commands when `src/`, `public/`, `e2e/`, `index.html`, `package*.json`, `vite*.js` or that file has changed. It is a required check: a red `journey` stops a change from publishing, and `publish` waits for it. The job always reports. When none of those files has changed, it reports green without opening the browser, so a change of documents alone is not held up. The director decided on 29 December 2026 to require it. It was switched on that day, after twelve green runs on GitHub's computers since the fault it had found was repaired: eight set off by changes that were sent or went live, and four repeats of the check on the live version.

## The lettering

The site and the mock-ups use ARIA's own font, St. Jude Sans, from `public/fonts/` (licensed to St. Jude: [THIRD-PARTY-NOTICES](../THIRD-PARTY-NOTICES.md)). `npm run preview:file` writes the whole site as one file, `preview/ARIA-survivorship.html`, that opens by double-click and holds the font too.

## What the tests protect

| File | Subject |
|---|---|
| `tests/engine.test.js` | Rules, dose limits, schedules, plan links |
| `tests/combinations.test.js` and the two after it | Cases from the independent reviews: several treatments, unknown answers, dates in the past. **Add one whenever a wrong plan is found**, and write it into [LESSONS.md](LESSONS.md) |
| `tests/integration.test.js` | The module inside a copy of ARIA's routes, sign-in guard, scrolling and stores |
| `tests/pdf.test.js` | The PDF |
| `tests/content-pages.test.js` | Topic pages and tools |
| `tests/design.test.js` | Only ARIA's text sizes and weights |
| `tests/review.test.js` | The questions for experts: every open question is asked, each can be decided from the page, notes are required |
| `tests/rules.test.js` | The rules that can be read from the code: colors, no network, no storage, separate from the stand-in site |
| `tests/instructions.test.js` | Names, versions, numbers and links in the documents |

There is no measured code coverage, no load test (there is no server) and no test on physical devices.

## Taking the tests into ARIA

They need `vitest` 4, `jsdom` and `@vue/test-utils`, and in ARIA's Vite configuration `test: { environment: 'jsdom', include: ['tests/**/*.test.js'] }`. The exact versions are in `package.json`. Take all files except `tests/instructions.test.js`, which compares these documents with the code, and `tests/rules.test.js` and `tests/review.test.js`, which also read the stand-in site. The tests import from `../src/survivorship/`: change the path if ARIA keeps the module elsewhere. In `tests/integration.test.js`, replace the imitation of ARIA's router and stores by the real ones.

## Review so far

A second AI model recalculated every drug dose from the guidelines (829 in the plans and 70 in optional additions) and reviewed the engine in three rounds. The last corrections were tested but not reviewed again. **People with clinical expertise have not yet reviewed the content.** That is the first release gate.

## Acceptance test in ARIA

Do this in ARIA's staging environment, once in each of Chrome, Edge, Firefox and Safari, and on one Android phone and one iPhone.

| # | Do | Expect |
|---|---|---|
| 1 | Turn the feature flag off | ARIA is exactly as before, no file of the module is downloaded, and `/care-book/survivorship` is not found |
| 2 | Turn it on, sign out, open `/care-book/survivorship/late-effects/cardiomyopathy` | Sign-in, then that page |
| 3 | Care Book, Survivorship | Each menu entry opens its topic or the landing page |
| 4 | Open the plan `HOD-C-3`, use the survivorship card | Survivorship page of `HOD-C-3`, doxorubicin 160 mg/m² |
| 5 | Open a plan that is not linked yet, for example `LGG-C-2` | A message and a list. No doses |
| 6 | Sign in as users of two hospitals with different resources | Each gets its own stratum. Changing it on the page leaves the hospital's profile as it was |
| 7 | Make a plan from `HOD-C-3` for a woman born in 2007, diagnosed 2019, treatment ended 2020 | Unanswered questions are listed first; then the plan opens |
| 8 | Copy the link, sign out, open it | The same plan after sign-in |
| 9 | In the server log and in analytics, look for that visit | No `p=` anywhere |
| 10 | Download the PDF, type a name into it, print it | Fields can be filled; the QR code opens the plan |
| 11 | Use the generator with the keyboard only | Every control can be reached and used |
| 12 | Use a screen reader: open a late effect from the list | The new page is announced, in English, with the title "Late effect guideline" |
| 13 | Publish a new version while a page is open, then click on | The page reloads once and goes on |
| 14 | Open other ARIA pages: treatment, calculator, library | They look and work as before |
| 15 | Print a care plan (all three views) on A4 | Full width, the current year readable, the testing warning on the paper |
