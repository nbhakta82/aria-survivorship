# Fixed rules

These rules hold for everybody who changes this project: people, AI agents, and the director's own agent. They exist so that many people can work at the same time without the tool drifting away from ARIA or from its sources.

**They are checked by GitHub on every change. A change that breaks one cannot be merged, by anybody, unless the director of ARIA overrides that rule for that change.**

One exception, decided by the director on 29 December 2026: he may commit straight to `main` on GitHub, for his own edits. No check stops such a commit; the checks run afterwards and show what broke. AI agents never do this, although some work through his account. Force-pushing and deleting `main` stay blocked for everybody.

## The rules

### R1. The sources come first, in this order

Decided by the director of ARIA, 22 December 2026. When sources disagree, the first one that covers the point wins:

| | For | Source | Tag |
|---|---|---|---|
| 1 | Treatment doses | ARIA adapted management guidelines (AMGs). If an AMG contradicts itself, its regimen table and the publication it cites decide | |
| 2 | Who is at risk, which test, how often | Published IGHG recommendations | `ighg` |
| 3 | The same, only where IGHG is silent | Follow-up tables of the AMGs | `aria-amg` |
| 4 | Look, words and behavior of controls | The live ARIA Guide | |

`cog` marks a Children's Oncology Group value, `placeholder` a gap that the content panel must fill. The MURAL, the workshop report and the opinion of one person are ideas, not sources.

### R2. Nothing clinical without its source

- Every dose has its calculation and the page of the guideline.
- Every recommendation has a tag (`basis`), the evidence and the page or publication.
- A recommendation that does not come from IGHG says why IGHG does not cover the point (`ighgGap`).
- If a rule, an interval or a dose changes, its evidence or page changes with it, or an override says why not.

### R3. Only experts approve content

- `"reviewed": true` stands only beside a record of who reviewed it, in which role, when, and where the answer is kept.
- Content and the rules engine need the director's approval, or that of a publisher he trusts (the list is in `.github/team.json`). Everything else is published once the checks pass.

### R4. The look is ARIA's

- Only the colors, text sizes and weights in `.github/aria-look.json`. The list was read from ARIA 6.3.0. It also holds the light and dark shades that were added for contrast.
- New screens reuse the parts that exist. No second style for something ARIA already has.
- A proposal in `docs/UI-PROPOSALS.md` is built only after the director has set it to "Approved".

### R5. Unknown is never "no risk"

A missing dose or answer is shown as a question. The tests that protect this, and every other clinical test, are never removed or weakened to make a change pass.

### R6. Identifiers are permanent

The identifiers of late effects, tests, drugs, radiation fields, surgeries, conditions, cancers and treatment plans are never renamed, reused or removed. Links and printed QR codes refer to them.

### R7. No patient data, no network, no storage

The module sends nothing and stores nothing. No field for a name. Nothing about a real person in this repository.

### R8. The module stays separate

`src/survivorship/` imports nothing from the stand-in site. ARIA's store names stay in `src/survivorship/aria/`. Library versions are ARIA's.

### R9. The safeguards protect themselves

This page, the checks, the approval settings and the list of who may override are themselves fixed.

### R10. Say what changes for patients

If a change alters what the tool recommends for any of the reference patients, the change says so in words, and the difference is shown on the pull request.

## How to override a rule

Only the director of ARIA can. It is meant to be rare.

1. **Before the work starts**, his agent says which rule the request would break and why, and asks once. A colleague's agent says it needs the director.
2. A yes is written as a **new comment on that pull request**, on a line of its own: `OVERRIDE R4: reason in a few words`, with the words of the yes. One line for each rule.
3. The check runs again by itself and records who overrode what, and why. The comment stays as the record.

For a change of look (R4) by a colleague, the director's **Approve** is enough: no line is needed.

An override counts for that pull request only, and only for the version the director saw: if the files change afterwards, it must be written again. An edited comment does not count, because everybody with write access can edit a comment of the director and it keeps his name.

**AI agents never write an override by themselves,** also not the director's agent, although it may work through his account. They show the director the rule, the reason and the consequence, and write the comment only after he has said yes to that override in his own words. The comment then quotes those words.

To change a rule itself, change this page and `.github/rules.json` in a pull request of its own, with `OVERRIDE R9: ...`.

## Where each rule is checked

| Rule | Checked by |
|---|---|
| R1 to R3 | `scripts/check-content.mjs`, `tools/rules.py`, `CODEOWNERS` |
| R4 | `tests/rules.test.js`, `tools/rules.py` |
| R5 | `tools/rules.py` counts the tests; the tests themselves |
| R6 | `tools/rules.py` compares the identifiers |
| R7, R8 | `tests/rules.test.js`, `e2e/security.mjs`; for R7 also `tools/rules.py` (kinds of file that may hold patient data) |
| R9 | `tools/rules.py`, `CODEOWNERS`, the branch rules on GitHub |
| R10 | `scripts/clinical-effect.mjs` |

No check can tell whether a sentence is true. That is what the reviewers are for.
