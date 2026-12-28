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

Compared with the live ARIA Guide 6.3.0 stylesheet. No new color or text size is used: the automatic look tests are unchanged and pass.

| Difference | What ARIA does | Why | Evidence |
|---|---|---|---|
| A patient line fixed to the top of the window while scrolling a plan | No fixed bar on its pages | Who the plan is for stays in view. Keyboard focus is kept below it | [Sticky headers](https://www.nngroup.com/articles/sticky-headers/); [WCAG 2.4.11](https://www.w3.org/WAI/WCAG22/Understanding/focus-not-obscured-minimum.html) |
| A bar with five places on every survivorship page | No bar for a module. The look copies the tabs of the User Guides page (yellow line under the open one) | Any tool is one click away | Proposal 3 |
| Choices in a panel across the top of the disease page, not a side menu | Side menu, 25 to 30% wide | The full plan name fits and the schedule starts higher | Proposal 10 |
| Buttons, dropdowns, tabs and headings at least 44 px high on phones | Smaller controls | Easier to hit | [WCAG 2.5.8](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html) asks for 24 px; 44 px is its stricter level |
| Links are `#456db2`, one shade darker (already on the approved list) | `#4871b7` | ARIA's blue has a contrast of 4.4:1 on tinted panels; 4.5:1 is needed | [ACCESSIBILITY.md](ACCESSIBILITY.md) |
| Less space above the care plan; plan and disease tabs share the width on phones | Larger margins | The first test due is on the first screen | Proposal 1 |

## Where it differs from the proposals and their mock-ups

| Difference | Why |
|---|---|
| Questions that are still open stand just below the due table, with a count and a jump link in the heading. A test that no answer can make advisable is listed as not recommended, not as waiting | Above the table they pushed the first test off the screen |
| "Answer now" goes to the form, "Set patient factors" opens the factors on the page; a pregnancy or fertility question nobody answered reads "not recorded", not "no" | The answer is given where it is asked |
| "Later in life" is worked out age by age, and a panel that grows (LH added to testosterone) is named with its year | A range must not run past the last year a test is advised |
| Pregnancy and fertility show neither Yes nor No until somebody answers | The live tool shows No pressed for a question nobody answered |
| The form says so when it still holds the answers of an earlier plan | On the live tool they are kept without a word (see below) |
| Review of systems, psychosocial, examination and guidance are folded, with a count each and "Open all" | Proposal 1. Nothing due is folded, and printing opens them ([GOV.UK](https://design-system.service.gov.uk/components/accordion/): do not hide what everyone needs) |
| "See your plan" stays on every step of the form, and any step can be opened directly | Frequent users are not made to click through ([wizards](https://www.nngroup.com/articles/wizards/)) |
| "Country of treatment" is not shown; a country already in a plan link is kept | It changes nothing yet (proposal 4) |
| "Mark done" records the year only, can be undone, and is not offered for a year to come | A plan link holds years only |
| Each test in the late effects table keeps the guideline's own wording, and says when it is a shared decision, only for specific circumstances, only after some exposures or in some risk groups, or not routinely recommended | The mock-up listed names only, which can read as "test everybody". How often is left out, as proposed |
| The export buttons make the PDF for the year on screen; other years are under "Choose the pages" | One press for the common case |
| The overview shows the chosen year and five more; earlier years stay on paper | Proposal 5 |

## For the content panel

- Please check the table of late effects: risk factors, tests and the words after each test are taken from the content files by rule.

Seen while checking, not changed:

- The thyroid advice reads "TSH and serum T4" (`thyroid-dysfunction.json`) while the test is named "TSH and free T4". Both are shown together, on the live tool too.
- In the late effects table, the hearing risk factor "Cisplatin, with or without carboplatin over 1500 mg/m2" can be read as a dose limit for cisplatin. The words come from the content file.

## Seen on the live tool

- After a plan is opened or made, "Create a plan" still holds that patient's answers, including the years tests were done. These trial versions warn about it; the live tool does not.

## Seen on the live tool

- After a plan is made or edited in the form, "Create a plan" still holds that patient's answers until the page is reloaded. After "Edit inputs" that includes the years tests were done, which the form does not show. These trial versions warn about it; the live tool does not.

## Not checked

No clinician has tried these screens. Not tested on real phones, in Microsoft Edge or with a screen reader user.
