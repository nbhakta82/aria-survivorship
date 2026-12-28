---
name: change-screens
description: Change, add or review a screen of the survivorship tool (layout, forms, tables, print, export, new screen versions) without breaking what a clinician reads, keeping to the ARIA Guide look, and leaving a person a list of differences to accept or reject. Use before any change to pages, components or styles, and when asked to review the screens.
---

# Changing the screens

Learned in December 2026 from building two trial versions of the screens and reviewing three versions page by page
with two AI models. Each rule below is a fault that was really found, or a check that found one.

## Order of work

1. Read `RULES.md`, `docs/ARIA-DIFFERENCES.md` and, for a trial version, `docs/UI-DEVIATIONS.md`. Check out your area.
2. A fault that the live tool also has is fixed **once**, on a branch from `main`, then merged into every version.
3. Check, smallest first:
   - `npm run check`
   - `npm run e2e -- all` and `npm run e2e:security`
   - `npm run audit:screens` (every page and window at 1440, 1024, 390 and 320 px: errors, sideways scrolling,
     cut-off or covered text, scrolling to the end, repeated ids, contrast, keyboard, print width)
   - `npm run screens:compare` when a page shows clinical facts differently: it drives both versions over invented
     survivors and lists every difference in words, links and printouts
4. Look at the pictures. Measurements miss what a person sees (white headings on white paper, a title under a bar).
5. For anything a person must judge, have **two different AI models** review page by page, one of them from scratch.
   Ask for findings with a way to reproduce them, most harmful first. **Then have one of them check the fixes**:
   repairs bring their own faults.
6. Number every new difference from ARIA in the differences page, say what ARIA does and why, and make the review
   form: `npm run review:sheet`. A person accepts or rejects; an AI never does. Experts answer on the site
   (`#/review/screens`): add each new difference to `src/host/screens-form.json` with its picture in
   `public/review-screens/` (`npm run review:sheet -- --pictures public/review-screens`). A test checks this.

## Choosing a design

From the outside research behind the trial designs (sources in `docs/UI-PROPOSALS.md`):

- Fold only what few users need. What is due stays open, folds show a count, there is "Open all", and paper always
  prints everything ([GOV.UK](https://design-system.service.gov.uk/components/accordion/)).
- A fixed bar is small and never hides the focused item ([WCAG 2.4.11](https://www.w3.org/WAI/WCAG22/Understanding/focus-not-obscured-minimum.html)).
- A form in steps lets any step be opened, keeps every answer, and is filled from the ARIA plan first
  ([wizards](https://www.nngroup.com/articles/wizards/); Passport for Care, doi 10.1002/pbc.30070).
- Chosen filters stay visible as removable chips with a count, also on phones.
- Messages that appear (loading, saved, refused) are announced to screen readers (WCAG 4.1.3).
- Measure the live tool before changing it (where the first test sits, how many controls are small), so the gain is
  shown, not claimed. Open a source before citing it; an AI's summary of a source is not the source.

## Trial versions and sending changes

- A proposed screen change is built only after the director approves it (`docs/UI-PROPOSALS.md`). Proposals 1 to 10
  were approved in December 2026 for trial builds only: draft pull requests 29 (recommended) and 30 (full), never
  merged. The rules check fails on them by design.
- After each merge into `main`, merge `main` into the trial branches. While they conflict, their preview websites stop
  updating.
- A change that touches several areas needs a check-out for each (`tools/work.py start`). Commit in one of the work
  folders, send one pull request, and release the other check-outs after it is merged.
- In the review form, picture live-tool rows from the live build and trial rows from the trial build. Have a second
  model look at the form's pictures: ours first showed the wrong page or cut off the point of several rows.
- When comparing versions, separate "only adds words" from "removes or changes words". Only the second needs
  explaining to a clinician.

## Faults to look for, all found here

**Answers**
- A question must not vanish after the first of several answers (radiation fields offered by a plan).
- Two answers that count once (two doses for one field) must say so.
- An entry that cannot be right is refused aloud; it never stays on screen unsaved and never wipes the saved value.
- The mouse wheel must not change a focused number.
- Unticking "No …" gives back what was entered, **and only into the same plan**: a kept copy must die when the plan,
  or the patient, changes. (Our first repair brought one plan's radiation dose into another.)
- A question nobody answered shows neither Yes nor No.

**Between patients**
- A link for another patient starts with fresh filters, sorting and open rows.
- The form says when it still holds an earlier patient's answers, but **not** when the answers were just carried over
  from a disease page. Test both ways.

**Print and export**
- Print uses the whole page width, opens folded parts, and keeps headings readable without background colors.
- The testing warning is on the paper, not only the screen.
- A visit note cannot be downloaded without a visit year, and the file is named for the years it holds.
- Wide tables (year by year, strata) keep every column: check a real PDF, not only the screen in print mode.
- Icons on paper need a printed key.

**Keyboard, touch and focus**
- When a button disappears after use, the focus moves to what it opened.
- Tabs take the arrows, Home and End, without scrolling the page.
- Windows keep the page behind still and the close button in reach.
- A fixed bar never covers a panel title or a focused item.
- On phones, stand-alone buttons and links are 44 px high.
- A search word or filter is kept in the address, so reload and Back give the same list.

**The ARIA look**
- Do not give the module's own parts a class name Bootstrap uses (`placeholder` greyed out a source tag).
- Buttons are normal weight (ARIA uses bold only in its treatment summary) with 15 px corners; dropdowns use
  ARIA's arrow; the link color is ARIA's unless contrast needs the darker approved shade.
- If a difference is not needed, match ARIA instead of writing it down.

**Words and claims**
- Never claim "on the first screen" without measuring 1024×768, 1280×600 and a phone held sideways.
- Never say a table uses the guideline's own wording when a rule builds the words.

## Traps

- A browser check can pass on the wrong page. The plan's tab is read from before the `#` in a link; our check of
  "overview" and "risks" tested the visit tab instead. Assert something only that page has.
- jsdom has no `scrollIntoView` or `scrollTo`: call them with `?.`.
- A busy computer makes tests time out: rerun the one file with `--testTimeout=600000` before calling it broken.
- A "Filters" or tab name in a browser check must match the page's own words.
- A browser check written for one layout (a trial) can fail on another; read the failure before believing it.
- Longer wording in a table cell can push a page past the screen at 576 px: run `npm run e2e` after any change of words.
