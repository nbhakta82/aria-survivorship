# Proposals for the screens: status, how to build, how to test

For the reviewers and their AI agents. The same proposals with pictures are in "UI proposals for decision.pdf", which Nickhill sends out. The mock-ups can be opened and clicked: https://nbhakta82.github.io/aria-survivorship/proposals/

**Nothing on this page may be built until its status is "Approved".** Only the director of ARIA approves.

This copy belongs to the trial version **All proposed**. He approved proposals 1 to 10 for trial versions only; the live tool is unchanged. What was built, and how it differs: [UI-DEVIATIONS.md](UI-DEVIATIONS.md).

## Status

| # | Proposal | Section to check out | Status | Mock-up |
|---|---|---|---|---|
| 1 | What is due this year comes first | `care-plan` | Approved (27 December 2026), trial version only; built here | [Open](https://nbhakta82.github.io/aria-survivorship/proposals/1-due-this-year.html) |
| 2 | One short patient bar that stays in view | `care-plan` | Approved (27 December 2026), trial version only; built here | [Open](https://nbhakta82.github.io/aria-survivorship/proposals/2-patient-bar.html) |
| 3 | One navigation on every survivorship page | `look` for the bar; then `landing-learn`, `late-effects-pages`, `regimen-pages`, `generator` and `care-plan` for one line in each | Approved (27 December 2026), trial version only; built here | [Open](https://nbhakta82.github.io/aria-survivorship/proposals/3-module-navigation.html) |
| 4 | The care plan form in three short steps | `generator` | Approved (27 December 2026), trial version only; built here | [Open](https://nbhakta82.github.io/aria-survivorship/proposals/4-generator-steps.html) |
| 5 | The overview on one screen | `care-plan` | Approved (27 December 2026), trial version only; built here | [Open](https://nbhakta82.github.io/aria-survivorship/proposals/5-overview-one-screen.html) |
| 6 | Late effects: filters above, answers in the list | `late-effects-pages` | Approved (27 December 2026), trial version only; built here, table not yet checked by the content panel | [Open](https://nbhakta82.github.io/aria-survivorship/proposals/6-late-effects-filters.html) |
| 7 | Larger buttons for phones, and a skip link | `look` | Approved (27 December 2026), trial version only; built here | None |
| 8 | "Hand over" with three ready-made choices | `care-plan` | Approved (27 December 2026), trial version only; built here | None |
| 9 | Clear messages when a page is loading or offline | `host`, and `look` for the messages | Approved (27 December 2026), trial version only; built here | None |
| 10 | The survivorship page of a disease | `regimen-pages` | Approved (27 December 2026), trial version only; built here | [Open](https://nbhakta82.github.io/aria-survivorship/proposals/10-disease-page.html) |

Statuses: Waiting for a decision, Approved (date), Being built (name), Live (pull request), Not wanted. The person who builds a proposal updates this table with every save.

## How it works

1. **Look and comment.** Open the mock-up on a computer and on a phone, and compare it with the live page. Comment with **New issue**, "Comment on the design". Begin the title with the number: "Proposal 10: ...".
2. **Decide.** The director names the numbers. His agent changes the status here.
3. **Build.** Each person builds one job at a time, with an AI agent. Order: 1 and 2 together, then 7; 3 on a day when nobody else is working; then 5, 10, 9 and 4; the filters of 6. Two people can work at the same time in different sections. Computer not set up yet? See [Working together](WORKING-TOGETHER.md#once-per-computer).
4. **Test the preview.** Two other people.
5. **Try it with users,** for proposals 1, 2, 4, 5 and 10.
6. **Approve** on the pull request, after steps 4 and 5. Layout only: one of the testers approves. If any clinical text or rule changed: only the director. It then goes live. To go back, ask an agent to "revert pull request number ___".

### What to say to your agent

To build:

> Follow AGENTS.md in the aria-survivorship project. Build proposal ___ from docs/UI-PROPOSALS.md.
> First check that it is approved and that nobody has the section. Check the section out in my name.
> Build it like the mock-up, with ARIA's own parts. Change only the layout: no clinical text, no rule, no dose.
> Show it to me on my computer before you save.

When you are content:

> Run every check, also the browser tests in all three browsers and the security and accessibility test.
> Update the instructions. Save, open a pull request, and give me the preview link.

### Test every preview for this

The preview is public. Never enter a real patient. Write the result as a comment on the pull request.

1. The list "It is good when" of the proposal.
2. **Nothing clinical changed.** Open the same plan on the live page and on the preview, side by side: same tests, intervals, doses and reasons. Any difference stops the change.
3. Computer, tablet and phone: nothing cut off, nothing on top of something else.
4. Keyboard only: Tab, Enter and the arrow keys reach everything, and you always see where you are.
5. Print and PDF still work.

### Try it with users

Three to five clinicians who have not seen it. Give the task and do not help.

| Task | Write down |
|---|---|
| a. Make a plan for a girl treated on HOD-C-3 | Done without help, seconds, wrong turns, what they said |
| b. Which tests are due this year, and why? | Same |
| c. In the plan you just made: how often is an echocardiogram needed? | Same |
| d. After HOD-C-3, what will follow-up look like? | Same |

Suggested rule: accept if everybody finishes without help and nobody reads a wrong test, dose or interval. If one person misreads something clinical, change the design and test again.

### For the agent

- Run `npm run check`, then `npm run build`, `npm run e2e -- all` and `npm run e2e:security`. If a browser test looks for something that moved, change the test to find it in its new place; never remove what it protects.
- The mock-ups are pictures. Take the layout from them, and the clinical text from the content files.
- Prove "nothing clinical changed": compare what the engine returns and what the page shows for the same plan, before and after.

## To build and test each one

### Proposal 1: What is due this year comes first

- **Check out:** `care-plan`
- **Files:** `VisitTab.vue`, `TestLine.vue` in `components/plan/`
- **Needs first:** Nothing; build together with 2
- **Must stay the same:** Every test, reason, method and coordinator of today's visit. The order of the printed note.
- **It is good when:**
  - The first test due is visible without scrolling, on a computer and on a phone.
  - The number of tests due, and of tests that need more history, is the same as on the live page.
  - "Mark done" stores the year only, and the link of the plan changes.
  - Folded parts say how many items they hold.

### Proposal 2: One short patient bar that stays in view

- **Check out:** `care-plan`
- **Files:** `CarePlanView.vue`, `components/plan/PlanSummary.vue`
- **Needs first:** Nothing; build together with 1
- **Must stay the same:** All facts of the summary, the follow-up level and its source, "How to use this plan" and the patient education materials (under "Details").
- **It is good when:**
  - Sex, age, cancer and year of follow-up stay visible while scrolling, on all three tabs.
  - With the Tab key, the bar never covers the item that has the focus.
  - With text enlarged to 200% the bar does not fill the screen.

### Proposal 3: One navigation on every survivorship page

- **Check out:** `look` for the bar; then `landing-learn`, `late-effects-pages`, `regimen-pages`, `generator` and `care-plan` for one line in each
- **Files:** A new `components/ModuleNav.vue`, and each file in `views/`
- **Needs first:** All six sections free on the same day
- **Must stay the same:** ARIA's own menus, and every address.
- **It is good when:**
  - From any page, any tool is one click away.
  - The present place is marked, also for a screen reader.
  - On a phone the bar needs no sideways scrolling of the page.
  - Leaving a plan and coming back does not lose it.

### Proposal 4: The care plan form in three short steps

- **Check out:** `generator`
- **Files:** `GeneratorView.vue`, `components/generator/`
- **Needs first:** 1 to 3 tested
- **Must stay the same:** Every question, and what each answer means. The live panel and the Stratum dropdown.
- **It is good when:**
  - The same answers give the same plan link as on the live page.
  - Going back a step keeps all answers.
  - A missing answer is named in the step where it belongs.
  - Choosing HOD-C-3 still fills in all doses.

### Proposal 5: The overview on one screen

- **Check out:** `care-plan`
- **Files:** `components/plan/OverviewTab.vue`
- **Needs first:** 1 and 2
- **Must stay the same:** The status of every test in every year. Changing coordinator, stratum and last date.
- **It is good when:**
  - For one patient, ten cells chosen at random show the same status as on the live page.
  - No sideways scrolling on a computer.
  - Each status can be understood without color.

### Proposal 6: Late effects: filters above, answers in the list

- **Check out:** `late-effects-pages`
- **Files:** `LateEffectsView.vue`
- **Needs first:** For the table: a check by the content panel
- **Must stay the same:** Which late effects each filter finds.
- **It is good when:**
  - The first late effect is on the first screen of a phone.
  - Each filter gives the same list as on the live page.
  - A chosen filter can be removed with one click, and is in the address.

### Proposal 7: Larger buttons for phones, and a skip link

- **Check out:** `look`
- **Files:** `styles/survivorship.css`
- **Needs first:** Nothing; best straight after 1 and 2
- **Must stay the same:** Text sizes and colors.
- **It is good when:**
  - Buttons, dropdowns, tabs and fold-out headings are at least 44 px high on a phone.
  - One Tab and Enter goes past the menus.

### Proposal 8: "Hand over" with three ready-made choices

- **Check out:** `care-plan`
- **Files:** `components/plan/ExportDialog.vue`
- **Needs first:** The director's decision on what each set holds
- **Must stay the same:** Every page of the PDF itself. "Choose the pages" stays possible.
- **It is good when:**
  - Each button gives exactly the agreed pages.
  - On a phone the first button is visible when the window opens.

### Proposal 9: Clear messages when a page is loading or offline

- **Check out:** `host`, and `look` for the messages
- **Files:** `src/survivorship/index.js`, a small new component
- **Needs first:** Nothing. Changes the instructions for the ARIA engineer
- **Must stay the same:** The automatic reload after an update.
- **It is good when:**
  - With the network off, choosing a late effect gives a message and a "Try again" button.
  - On a slow connection something is visible within one second.
  - No message appears on a normal connection.

### Proposal 10: The survivorship page of a disease

- **Check out:** `regimen-pages`
- **Files:** `DiseaseSurvivorshipView.vue`
- **Needs first:** Nothing. Best after 3
- **Must stay the same:** All tests, intervals, reasons and doses. The dropdowns for stratum, subtype and plan. The message for a plan that is not linked.
- **It is good when:**
  - The first tests are visible without scrolling on a computer.
  - For HOD-C-3, MED-B-1 and OST-C-1, the same tests, intervals and doses as on the live page.
  - Ticking chest radiation still adds breast imaging at once and says so.
  - Every dose stands beside its own drug, at every width.
  - No large empty column at 1440, 1024 and 390 px.

## The proposals in full

Written on 22 December 2026. Measurements are of the version of that day. "px" is the distance from the top of the page. Effort: S, one or two components change; M, one screen is rearranged; L, new calculation or new data.

### 1. What is due this year comes first

**Recommendation: approve.**

- **Problem.** Task b is the main reason to open a plan. The tests come after the review of systems and the examination: 2,843 px down on a desktop, 5,825 px on a phone. Seven more tests take another 1,068 px, and all wait for the same missing answer ("other relevant conditions").
- **Change.** The visit opens with one table: what is due, because of which late effect, who does it, and "Mark done". Each row opens to show the reason, the method for the stratum and the coordinator. The seven undecided tests become one message with "Answer now". The rest of the visit stays, folded, with a count.
- **Result in the mock-up.** The first test is at 689 px on a desktop and 705 px on a phone, on the first screen in both. The page is 2,347 px high instead of 5,719, with the other sections folded.
- **ARIA parts reused.** Green table header, lavender group rows, card, "Show Details / Hide Details", yellow note.
- **Standard.** Nielsen heuristics 6 (recognition rather than recall) and 8 (minimalist design). Similar to the Health Maintenance list in Epic.
- **Trade-off.** A clinician who works in the order history, examination, tests must open the folded sections. The printed visit note keeps the present order.
- **Effort:** M. **ARIA engineer:** nothing different.
- **Please decide.** Should "Mark done" record the year only, as "Last done" does now? I recommend yes: no new kind of data is stored.

### 2. One short patient bar that stays in view

**Recommendation: approve.**

- **Problem.** The title, summary, help box and three stacked buttons take 900 px before any plan content, on all three tabs. Much of the right side of the summary is empty. When you scroll, the patient's details are gone.
- **Change.** The same facts in two or three lines, with the two main buttons beside them. The bar stays at the top while you scroll, and shrinks to one line. On a phone it shows "Female, 19, Hodgkin lymphoma, year 5" and a Details link. The second copy of the buttons at the bottom goes.
- **Result in the mock-up.** Plan content starts at 504 px instead of 901 px.
- **ARIA parts reused.** Card with purple top edge, purple and outline buttons, red level label.
- **Standard.** The patient banner used in NHS systems and in Epic. Nielsen 1 (visibility of status). WCAG 2.2 criterion 2.4.11: the fixed bar must never hide the item that has keyboard focus. This must be tested.
- **Trade-off.** The sentence "Complex care led by a specialist team" and its source move to Details. "How to use this plan" and the family materials become links there.
- **Effort:** S. **ARIA engineer:** nothing now. If ARIA later fixes its own header to the top, one distance must be set.

### 3. One navigation on every survivorship page

**Recommendation: approve.**

- **Problem.** Most moves between tools go back to the landing page, where you choose a tile. The landing page has seven tiles of similar weight. "Have a plan link?", for people who come back, starts at about 1,000 px, below the first screen.
- **Change.** A white bar with five places: Care plans, Late effects, By cancer, Tools, Learn. It is in the same position on every page. The landing page then starts with the two main tasks: make or open a plan, and look up a late effect.
- **Result in the mock-up.** Any tool is one click away, and opening an existing plan is on the first screen. The landing page is about as tall as before, because it now lists the organ systems and cancers directly.
- **ARIA parts reused.** The tab bar of ARIA's User Guides page: white cells, icons, yellow line under the active one. Lavender bands and square bullets as in the Care Book.
- **Standard.** GOV.UK "Service navigation". Nielsen 4 (consistency). WCAG 3.2.3 (consistent navigation). Material advises three to five places in such a bar.
- **Trade-off.** It adds about 76 px to each page. A late effect page then has two bars; the yellow line and the lavender step keep them apart. On a plan, use it together with proposal 2.
- **Effort:** S. **ARIA engineer:** nothing different. ARIA's purple bar is not touched.

### 4. The generator in three short steps

**Recommendation: approve after 1 to 3.**

- **Problem.** Choosing an ARIA plan is the fastest route, yet it sits in the side panel, below two help links. On a phone that panel comes first, so the form starts two screens down and the button is at 4,504 px. "Other history" is easy to miss at the end, so the form stops there. The new message is good: it is beside the button and links to the question. But its shortcut, "Mark as not known and see the plan", left six tests undecided in my example.
- **Change.** Step 1, Patient: the ARIA plan and five facts. Step 2, Treatment: doses in a list to check, with open questions on top. Step 3, Other history: seven tick boxes instead of a dropdown. The live plan and the Stratum dropdown stay visible beside the steps. Nothing is answered in advance.
- **Result in the mock-up.** Each step shows its own open question before the button. The cost is one more click (7 instead of 6). On a phone the form starts at 492 px instead of 1,685.
- **ARIA parts reused.** Step bar with chevrons, dark sidebar, yellow note. The Stratum dropdown is unchanged.
- **Standard.** GOV.UK "Check answers" pattern. Keep today's new error message inside the steps. WCAG 3.3.1 (error identification). Nielsen 5 (error prevention).
- **Trade-off.** People who type a full history by hand see fewer sections at once. They can move between steps freely, and answers are kept.
- **Effort:** M. **ARIA engineer:** nothing different. The page address stays the same.
- **Please decide.** "Country of treatment" says "Not used yet". I left it out of the mock-up, and recommend hiding it until it changes something.

### 5. The overview on one screen

**Recommendation: approve after 1 and 2.**

- **Problem.** The table starts at 1,198 px. Most rows are 87 to 217 px high, because each holds a dropdown, a "Last done" box and several lines of text. The table is 1,500 px wide in a space of 1,246 px, so older ages are cut off. Only two or three single years are shown.
- **Change.** One line per test, six years side by side, then "Later in life" in words, and who coordinates. Opening a test gives the dropdown, last date and reasons. The seven undecided tests become one message.
- **Result in the mock-up.** All 12 decided tests are in one table with no sideways scrolling on a desktop. The page is 1,792 px high instead of 4,337. You can see at once that breast imaging has not started by 2031.
- **ARIA parts reused.** Green table header, lavender group rows, the present status labels.
- **Standard.** Nielsen 8. WCAG 1.4.1: each status has a symbol and hidden text, not only a colour. WCAG 1.4.10 allows sideways scrolling for data tables on a phone.
- **Trade-off.** Changing who coordinates takes one more click. On a phone the table still scrolls sideways, with the test names fixed.
- **Effort:** M. **ARIA engineer:** nothing different.

### 6. Late effects: filters above, answers in the list

**Recommendation: approve the filter bar. Decide on the table after a clinical check.**

- **Problem.** The list shows names only. To compare two late effects you must open both. The marks * and ** are explained only at the end of the page. On a phone the filter comes first, so cardiomyopathy is at 1,052 px.
- **Change.** Filters in one line above the list. The chosen ones appear as labels that can be removed. The list becomes a table: risk factors, tests, source. On a phone the filters are behind one button.
- **ARIA parts reused.** Green table header, group rows, source labels, ARIA dropdowns.
- **Standard.** GOV.UK and NHS filter patterns with removable choices. Nielsen 6.
- **Trade-off.** A short table can mislead. My first draft listed "Pulmonary function tests" as if they were advised, but the guideline says they are not routinely recommended. The mock-up now says so. How often is left out on purpose, because it can depend on the dose. Without a filter, the full table would probably be longer than today's list.
- **Effort:** M. **ARIA engineer:** nothing different. **Content panel:** must check the table.

### 7. Larger targets and fewer Tab stops

**Recommendation: do this with whichever proposal comes first.**

- **Problem.** On the visit tab 68 of 75 controls are lower than 44 px, and 23 are smaller than 24 px. Many of the 23 are links inside text, which WCAG allows. With a keyboard it takes 51 Tab presses to reach the first test due.
- **Change.** 44 px for buttons, dropdowns, tabs and fold-out headings. A "Skip to what is due" link, like the present "Skip to main content".
- **ARIA parts reused.** The existing skip link and buttons.
- **Standard.** WCAG 2.2 criteria 2.5.8 (24 px minimum), 2.4.1 (bypass blocks) and 2.4.7 (visible focus). Apple advises 44 px and Material 48.
- **Trade-off.** Some rows become slightly taller.
- **Effort:** S. **ARIA engineer:** nothing different.

### 8. "Hand over" with three ready-made choices

**Recommendation: approve once you confirm the three sets.**

- **Problem.** Two clicks is fine. But the window opens with all five parts ticked, which gives 11 pages. "Print this view" gives 6. On a phone the Download button is out of sight.
- **Change.** Three buttons first: "For this visit" (the visit note), "For another clinician" (summary and schedule), "For the medical record" (everything). "Choose the pages" opens today's list. The link and QR code follow.
- **ARIA parts reused.** The present window and buttons, and ARIA's boxed patient line on printed pages.
- **Standard.** Nielsen 5 and 7. The FHIR International Patient Summary follows the same idea: a short extract for the next clinician.
- **Trade-off.** Someone must decide what each receiver needs. That is a clinical decision, not a design one.
- **Effort:** S. **ARIA engineer:** nothing different.

### 9. Clear messages when a page is empty, loading or offline

**Recommendation: approve.**

- **Problem.** On a slow connection (400 kbit/s) the page stays blank for 5.2 seconds and the plan appears after 8.4. With no connection, choosing a late effect does nothing: no message, no change.
- **Change.** Loading: the header and a simple grey outline at once. Offline: "This page could not be loaded. Check the connection and try again", with a button. Empty: say what to do next, with the button beside it, for example "Nothing matches. Clear the filter".
- **ARIA parts reused.** Blue and red notes, outline button.
- **Standard.** Nielsen 1 and 9 (help users recover from errors). WCAG 4.1.3 (status messages are announced).
- **Trade-off.** The grey outline must stay simple, or it adds to the download.
- **Effort:** S. **ARIA engineer:** one connection. ARIA's router must pass a failed page load to the module's message.

### 10. Put the treatment choices above the surveillance schedule

**Recommendation: approve for a trial with clinicians.**

- **Problem.** The side menu cuts off the plan name, then leaves a quarter of the page empty below it. On a phone the clinician must pass the whole menu and the instructions for preparing a patient before seeing a test.
- **Change.** Put Stratum, Disease subtype and ARIA treatment plan above the table, as in proposal 6. Each choice must update the results at once, without an Apply button. Keep “Generate a survivorship care plan” just below the dropdowns, with the full-dose warning in the same panel. Open “Key exposures (6)” for the doses and “Radiation” for the four choices. Show how many are selected. Only the checklist and resource link move below the schedule.
- **Result in the mock-up.** The full plan name and purple button are on the first screen at all three widths. On a phone the button starts at 791 px instead of 1,832. The desktop shows the first test and its full explanation. The tablet shows the table heading. The phone still needs a short scroll. Desktop rows are 55 to 99 px high instead of 63 to 128. Figures are before and after, with the details folded. The last column counts margins and gaps between lines.

  | Screen | Table starts (px) | Page height (px) | Empty below side menu (px) | First screen without content |
  |---|---:|---:|---:|---:|
  | Desktop 1440 × 900 | 893 → 698 | 2,829 → 2,458 | About 1,040 → 0 | 75% → 71% |
  | Tablet 1024 × 768 | 1,032 → 731 | 3,223 → 2,736 | 1,306 → 0 | 70% → 67% |
  | Phone 390 × 844 | 2,135 → 1,069 | 5,492 → 4,517 | No side column in either | 63% → 55% |

- **ARIA parts reused.** Dark grey panel, dropdowns, purple button, tabs, green table header, lavender group rows and card. The page width, five steps, breadcrumb and Feedback button stay as they are.
- **Standard.** WCAG 2.2 AA: keep each test with its frequency and reason (1.3.1), fit the screen without sideways scrolling (1.4.10) and announce changes without moving the focus (4.1.3).
- **Trade-off.** Checking a dose takes one click. The checklist is farther down. As in proposal 5 there is one row per test, but the words can wrap. “Yearly” alone would hide the need for more frequent visits in the first years after treatment.
- **Effort:** M. **ARIA engineer:** nothing different.
- **Option for later.** If ARIA changes its frame, folding the five steps on phones would bring the schedule closer to the first screen.
- **Please decide.** May this page use a horizontal panel instead of ARIA’s side menu? I recommend yes. These choices change the table; they are not links to other pages.

**Two alternatives I would not recommend**

- Keep ARIA’s side menu (30% from 576 px, 25% from 992 px) and put the checklist below the choices: this fills part of the gap but still leaves too little room for the plan name and tests.
- Fold the reasons for all 12 tests: this saves space but hides when to start echocardiograms.
