# Changelog

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow [Semantic Versioning](https://semver.org). The record of each change is its pull request; this page is written when a version is released.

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

[0.1.0]: https://github.com/nbhakta82/aria-survivorship/releases/tag/v0.1.0
