# Accessibility

## Standard

The module aims at **WCAG 2.2 level AA**. No accessibility standard or statement was found in ARIA's website or in its maintenance plan. St. Jude's legal or accessibility office should confirm which one applies; US rules for organizations that receive federal health funding refer to WCAG 2.1 level AA, which 2.2 includes.

## Results, 22 December 2026

Both were checked with axe-core for WCAG 2.0 to 2.2, levels A and AA, in Chromium. An automatic check finds only part of all problems.

| | ARIA 6.3.0, five public pages | This module, 12 screens |
|---|---|---|
| Contrast of link blue `#4871b7` on tinted backgrounds (about 4.4:1, needs 4.5:1) | Fails | Fails, same color |
| Page language | Missing (`<html lang="">`) | Comes from ARIA |
| List structure | One fault, on Terms of Use | Passes |
| Every other rule | Passes | Passes |

ARIA's pages behind the sign-in were not checked.

## What ARIA must supply

A module cannot set these; they belong to the page around it. The stand-in site has all four (`src/host/App.vue`, `src/host/main.js`, `index.html`), but it is left behind. ARIA 6.3.0 has none of them. Each improves all of ARIA.

| # | What | Why | How |
|---|---|---|---|
| 1 | Page language | Screen readers choose the pronunciation from it (WCAG 3.1.1) | `<html lang="en">` in ARIA's `index.html` |
| 2 | Skip link | Keyboard users otherwise pass the whole menu on every page (2.4.1) | First element of the page: a link to `<main>`, visible on focus. Copy it from `src/host/App.vue`, with its click handler: a plain `href="#main-content"` would **replace the plan** in the address |
| 3 | Page titles | Every page is called "ARIA Guide \| Pediatric Oncology Guidelines" today, so tabs, history and screen readers cannot tell them apart (2.4.2) | In `router.afterEach`: `document.title = to.meta.title ? to.meta.title + ' \| ARIA Guide' : 'ARIA Guide \| Pediatric Oncology Guidelines'`. The module's routes have a `meta.title`. It names the kind of page ("Late effect guideline"), not the late effect |
| 4 | Focus after a change of page | In a single-page app a screen reader does not notice a new page | After a change of path, move the focus to `<main tabindex="-1">`, but only if the focus is not already inside `<main>`: otherwise choosing another plan in a dropdown would throw the user out of it. Copy the `watch` in `src/host/App.vue` |

**Recommended as well:** a slightly darker link color. `#456db1` passes on white and on both tinted backgrounds, and is hard to tell from the present one. Changing it in ARIA's theme corrects every page; the module inherits its own copy from `--s-link` in `src/survivorship/styles/survivorship.css`, so change both.

## What the module does

- Every control has a name, works with the keyboard and shows a focus ring (3 px). Tabs use the arrow keys; the care plan's tabs also take Home and End.
- On a phone, choosing a late effect moves the focus to its details. When a button goes away after use, the focus moves to the form or field it cleared.
- A long window keeps its close button in reach, and the page behind it does not scroll.
- A care plan starts with a link "Skip to what is due" for keyboard users. The fixed patient line never covers the item that has the focus.
- Links are `#456db2`, so that they pass on the tinted panels. The measurements above were made with ARIA's `#4871b7`.
- A page that cannot be loaded is announced, with a button to try again.
- Status is given in words or a symbol as well as in color.
- Results that change while typing are announced politely; missing answers are announced at once and receive the focus.
- Text can be enlarged to 200%. Pages fit from 320 px wide. On phones, buttons, dropdowns, tabs and fold-out headings are at least 44 px high.
- Animations stop when the user has asked for less motion.
- Fields for doses accept a point or a comma and do not zoom the page on a phone.
- The PDF has a title and a language, and its fields have names. It is **not** a tagged PDF; a screen reader may read its tables poorly. The same content is on the web page.

## Not done

- A test by people who use a screen reader, magnifier or voice control.
- High-contrast mode of Windows.
- A formal conformance report (VPAT).

## Rules for changes

Run `npm run build && npm run e2e:security` after changing a screen. It fails on any new fault. Do not add an exception to the test without writing the reason here.
