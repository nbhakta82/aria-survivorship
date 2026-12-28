# Where the survivorship screens differ from the ARIA Guide

For a person to accept or reject, one row at a time. Compared on 27 December 2026 with the live ARIA Guide 6.3.0 (its
stylesheet, public pages and a signed-in treatment plan page) by two AI reviewers working separately. No one has
accepted any row yet. The trial screen versions add their own rows in `UI-DEVIATIONS.md`.

"Needed?" is the reviewers' advice: **Yes** (keep), **Partly** (a choice), **No** (match ARIA). Differences marked
"No" that sit inside the module were matched rather than listed: buttons are now normal weight and dropdowns use
ARIA's arrow.

## Inside the module (these would come into ARIA)

| ID | Difference | What ARIA does | Why | Needed? |
|---|---|---|---|---|
| LIVE-01 | Links are underlined and bold | Links not underlined | Without the underline, links among text are told apart by color alone ([WCAG 1.4.1](https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html)) | Yes for the underline; the bold is a choice |
| LIVE-02 | Less space inside cards, rounded corners and a shadow | More space inside cards | Clinical tables need the width | Yes |
| LIVE-03 | Tables use slightly smaller text, pale green headings and purple group bands | White tables with grey lines | A year-by-year schedule of many tests stays readable | Yes |
| LIVE-04 | Status pills, stratum dots and source tags | No patient plan in ARIA to copy | "Due", "unknown" and the source are shown by words and shape, not color alone | Yes |
| LIVE-05 | Landing page with lilac section bands and purple-topped cards with round icons | Compact link lists in one panel (User Guides) | Makes the separate tools plain | Partly: the icons and edges are decoration |
| LIVE-06 | Disease and late-effect steps show as a labelled two-column grid on phones | One row of icons | Words say what each step is | Partly |
| LIVE-07 | On phones the dark side panel moves above the content | The side menu stands beside it | A phone is too narrow for both | Yes |
| LIVE-08 | On wide screens the box beside the form, and beside the late-effects list, has its own scroll bar | No such box | Keeps the choice and its detail side by side | Partly |
| LIVE-09 | New tools: the export window with link and QR code (pictured), the dose calculator, strata cards and the expert review form | Not in ARIA | New tools | Yes; the review form is for the trial only |
| LIVE-14 | On phones, some tables turn into stacked cards, each value with its heading | Tables scroll sideways | Nothing is out of sight | Yes |
| LIVE-15 | Sections that open and close show the browser's triangle | They show + and - | Standard part; could be matched | Partly |
| LIVE-16 | The learning page draws the years after treatment as a numbered timeline | No timeline | Shows the journey at a glance | Partly |
| LIVE-17 | Notes and warnings have a colored left edge | No such notes in the pages compared | A warning is seen before the text around it | Yes |

## The stand-in shell (ARIA's own header and footer replace it)

| ID | Difference | What ARIA does | Needed? |
|---|---|---|---|
| LIVE-10 | A safety banner that cannot be closed, and a testing disclaimer in the footer | Its beta banner can be closed | Yes while a prototype |
| LIVE-11 | On phones the disease selector sits beside the logo, the purple bar has text tabs and no Export or ⋮ button, and there are no account or notification icons | Full-width selector below the logo, with those buttons | No: ARIA's shell replaces it |
| LIVE-12 | Partner logos replaced by text links | Logos in the footer | Partly: the logos belong to others; a person decides |
| LIVE-13 | Home page is a task menu | Illustrated hero | Yes while a prototype |
