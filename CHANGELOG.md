# Changelog

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow [Semantic Versioning](https://semver.org). The record of each change is its pull request; this page is written when a version is released.

## Not released yet

### Added
- `npm run preview:file`: the whole site as one file.

### Changed
- The prototype site, the mock-ups and the one-file copy are in St. Jude Sans, the St. Jude brand font, on the approval of the ARIA director.
- Page titles and h2 take their size from ARIA (h2 1.5rem instead of 1.4rem on wide screens; both smaller on tablets and phones). 1.4rem was ARIA's size for print.
- Stand-in site: weight of the top menu and text sizes of the footer as in ARIA.

## [0.2.0] - 2026-12-22

The module behaves as in 0.1.0; no patient gets a different plan. New are the safeguards and the tools around it.

### Added
- [Fixed rules](RULES.md): sources, look, identifiers and safeguards. GitHub checks them on every change, for owners too. Only the director can override, in writing, for one change.
- A table on every pull request of what changes for more than 700 invented patients.
- Tools and a [skill](.agents/skills/update-guideline/SKILL.md) for new guideline versions: read a PDF, find what changed, recalculate every dose, make a file in the right format.
- The format of the content files as JSON Schema (`schemas/`), and `ighgGap`: why a recommendation does not come from IGHG.
- The review page is a form: 40 questions for clinical experts with options, reasons and examples.
- [Version control](docs/VERSION-CONTROL.md): how the team works, goes back, and uses OneDrive.

### Changed
- `buildContent` is in `content/build.js` and needs no Vite. `index.js` still exports it.

## [0.1.0] - 2026-12-22

First version for the ARIA engineering team. A prototype: not approved for clinical use.

### Added
- Survivorship section for ARIA Guide 6.3.0: landing page, learning pages, 19 late effects, survivorship by cancer, care plan generator, care plan, fillable PDF, dose calculator.
- Total doses of 256 treatments for 7 cancers, each with its calculation and page number. Neuroblastoma and medulloblastoma are Steering Committee drafts.
- Connection to ARIA's stores: hospital stratum, disease, menu and plan links.
- Handoff documents: integration, specification, architecture, security and privacy, accessibility, acceptance test.
- Browser tests for the user's path, security and accessibility.
- A title for every page, for ARIA to show in the browser tab.
- Ten proposals for the screens, with mock-ups and how to build and test each. None is built yet.
- Check-out of sections, automatic checks and previews for people who edit together, and a review of the instructions at every save.

### Safety
- A treatment plan that is not linked yet shows no doses. Before, the page showed another plan of the same cancer without saying so.
- A dose always stays in the row of its own drug in a narrow menu.
- The content check refuses a misspelled dose limit. Before, the engine would have ignored it and applied the rule at any dose.
- A plan is read only from the part of an address that servers do not receive. Old `?p=` links no longer open directly; they can still be pasted.
- The integration guide no longer suggests keeping a plan link in the address of the sign-in page.

### Known limits
- See [HANDOFF.md, section 8](docs/HANDOFF.md#8-known-limits).

[0.2.0]: https://github.com/nbhakta82/aria-survivorship/releases/tag/v0.2.0
[0.1.0]: https://github.com/nbhakta82/aria-survivorship/releases/tag/v0.1.0
