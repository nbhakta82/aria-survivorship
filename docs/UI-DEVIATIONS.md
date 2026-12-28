# Screen changes in the trial versions: what differs from ARIA, and why

Trial version **All proposed**. Approved by the director of ARIA on 27 December 2026 for trial builds only. The live tool does not change, and nothing here may be merged into it without his decision.

**Unchanged:** the rules engine, the clinical content, the PDF, plan links and identifiers. The printed care plan says the same as the live one.

## What is in this version

| Proposal | Built |
|---|---|
| 1 What is due this year comes first | Yes |
| 2 One short patient line that stays in view | Yes |
| 3 One navigation on every page | Yes |
| 4 The care plan form in three steps | Yes |
| 5 The overview on one screen | Yes |
| 6 Late effects: filters above the list, answers in a table | Yes. **The table has not been checked by the content panel**, and says so above it |
| 7 Larger buttons for phones, and a skip link | Yes |
| 8 Three ready-made exports | Yes: visit note; summary and schedule; everything |
| 9 Messages while loading or offline | Yes |
| 10 The survivorship page of a disease | Yes |

## Where it differs from the ARIA Guide

For a person to accept or reject, one row at a time. No one has accepted any row yet. Everything in
[ARIA-DIFFERENCES.md](ARIA-DIFFERENCES.md) (the live tool's own differences) also applies here. Compared with the live
ARIA Guide 6.3.0 stylesheet. No new color or text size is used: the automatic look tests are unchanged and pass.

| ID | Difference | What ARIA does | Why | Evidence |
|---|---|---|---|---|
| T-01 | A patient line fixed to the top of the window while scrolling a plan | No fixed bar on its pages | Who the plan is for stays in view. Keyboard focus is kept below it | [Sticky headers](https://www.nngroup.com/articles/sticky-headers/); [WCAG 2.4.11](https://www.w3.org/WAI/WCAG22/Understanding/focus-not-obscured-minimum.html) |
| T-02 | A bar with five places on the survivorship pages (on a disease page it stands under ARIA's own step bar). It takes the yellow line of the User Guides tabs, adds a lilac fill under the open one and stands apart from the page body | No bar for a module | Any tool is one click away | Proposal 3 |
| T-03 | Choices in a panel across the top of the disease page, not a side menu. On a phone a long plan name is cut short with "…" | Side menu, 25 to 30% wide | The full plan name fits on wider screens and the schedule starts higher | Proposal 10 |
| T-04 | Buttons, dropdowns, tabs, fold headings and links that stand alone are at least 44 px high on phones. Links inside a sentence are smaller | Smaller controls | Easier to hit | [WCAG 2.5.8](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html) asks for 24 px and excepts links in text |
| T-05 | Links inside the module are `#456db2`, one shade darker (already on the approved list). ARIA's header and footer are unchanged | `#4871b7` | ARIA's blue has a contrast of 4.4:1 on tinted panels; 4.5:1 is needed | [ACCESSIBILITY.md](ACCESSIBILITY.md) |
| T-06 | Less space above the care plan; plan and disease tabs share the width on phones | Larger margins | The first test due is on the first screen at 1440×900 and 390×844. **Not** at 1024×768, 1280×600 or a phone held sideways | Proposal 1 |
| T-07 | Late effects: filters are dropdowns in a row above the list | Side menu (`.ag-sidebar`) | The list gets the full width | Proposal 6 |
| T-08 | The visit tab is one column; the live tool's side column (year, patient factors, coming up) is gone | Side menu | What is due gets the width and comes first | Proposal 1 |
| T-09 | On wide screens the year headings of the overview stay in view while scrolling | No sticky headings | A long table keeps its columns named | Useful, not essential |
| T-10 | Folded sections on the visit tab open with the browser's triangle | Folds show + and − | Standard part; could be matched | |
| F-01 | Three wide export buttons with a title and a line of description, 8 px corners, left aligned | Centred buttons with 15 px corners; Export is a small menu | Each set says what it holds before it is pressed | Proposal 8 |

## Where it differs from the proposals and their mock-ups

| Difference | Why |
|---|---|
| Questions that are still open stand just below the due table, with a count and a jump link in the heading. A test that no answer can make advisable is listed as not recommended, not as waiting | Above the table they pushed the first test off the screen |
| "Answer now" opens the step of the form that holds the question and names what is waited for, "Set patient factors" opens the factors on the page; a pregnancy or fertility question nobody answered reads "not recorded", not "no" | The answer is given where it is asked |
| "Later in life" is worked out age by age, and a panel that grows (LH added to testosterone) is named with its year | A range must not run past the last year a test is advised |
| Pregnancy and fertility show neither Yes nor No until somebody answers | The live tool shows No pressed for a question nobody answered |
| The form says so when it still holds the answers of an earlier plan, except when the doses were just carried over from a disease page | The live tool now warns too (since 27 December) |
| Review of systems, psychosocial, examination and guidance are folded, with a count each and "Open all" | Proposal 1. Nothing due is folded, and printing opens them ([GOV.UK](https://design-system.service.gov.uk/components/accordion/): do not hide what everyone needs) |
| "See your plan" stays on every step of the form, and any step can be opened directly | Frequent users are not made to click through ([wizards](https://www.nngroup.com/articles/wizards/)) |
| "Country of treatment" is not shown; a country already in a plan link is kept | It changes nothing yet (proposal 4) |
| "Mark done" records the year only, can be undone until the page is reloaded, and is not offered for a year to come | A plan link holds years only |
| Each test in the late effects table is named as the content files name it, and the words after it (shared decision, only for specific circumstances, only after some exposures or in some risk groups, not routinely recommended) are added by rule. The content panel has not checked the table | The mock-up listed names only, which can read as "test everybody". How often is left out, as proposed |
| The export buttons make the PDF for the year on screen; other years are under "Choose the pages" | One press for the common case |
| The overview shows the chosen year and five more; earlier years stay on paper. On phones and tablets the table scrolls sideways | Proposal 5 |
| The history and physical examination is named under the list ("as at every visit"), not as a row | It is part of every visit |

## For the content panel

- Please check the table of late effects: risk factors, tests and the words after each test are taken from the content files by rule.

Seen while checking, not changed:

- The thyroid advice reads "TSH and serum T4" (`thyroid-dysfunction.json`) while the test is named "TSH and free T4". Both are shown together, on the live tool too.
- In the late effects table, the hearing risk factor "Cisplatin, with or without carboplatin over 1500 mg/m2" can be read as a dose limit for cisplatin. The words come from the content file.

## Seen on the live tool

- After a plan is opened or made, "Create a plan" still holds that patient's answers, including the years tests were done. These trial versions warn about it; the live tool does not.

## Not checked

No clinician has tried these screens. Not tested on real phones, in Microsoft Edge or with a screen reader user.
