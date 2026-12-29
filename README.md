# ARIA Guide: survivorship prototype

**New to working together on this? [Start here](https://nbhakta82.github.io/multiplayer-guide/):** a short video and plain answers. No programming needed.

Survivorship pages for the [ARIA Guide](https://aria.stjude.org): late effects guidelines, survivorship by treatment plan, and a care plan generator.

**A prototype for testing. Not for clinical use.** The content was taken from published IGHG recommendations (July 2026) and ARIA guidelines, and has not been reviewed by ARIA panels.

## Open a version

| Version | What it is | Open it |
|---|---|---|
| **Original version** | The screens generated directly from the provided wireframes | **[Open the current version](https://nbhakta82.github.io/aria-survivorship/)** |
| **Partial rebuild** | AI review of wireframes and nine of the ten proposals rebuilt to improve UI functionality | **[Open the Recommended trial](https://nbhakta82.github.io/aria-survivorship/recommended/)** |
| **Full trial** | Everything in the partial rebuild, plus a late effects table and three ready-made exports | **[Open the Full trial](https://nbhakta82.github.io/aria-survivorship/full/)** |

All three use the same clinical content. The trials are for comparison; the clinicians have not tried them yet.

## Answer our questions

| If you are | What we ask | Open it |
|---|---|---|
| **A content or design (UI) expert** | 38 questions with pictures: which version to build on, and where it may differ from the ARIA Guide | **[Questions on screens and design](https://nbhakta82.github.io/aria-survivorship/#/review/screens)** |
| **A clinical expert** | 40 questions where the guidelines leave a choice open | **[Questions on clinical content](https://nbhakta82.github.io/aria-survivorship/#/review)** |

Answer as many as you like, then press **Send**. No account is needed. Your answers go to a private inbox that only the director of ARIA reads. You can also download them and email them.

**Also:** [who is working on what](https://nbhakta82.github.io/aria-survivorship/#/team) | [how to comment or change something](docs/WORKING-TOGETHER.md)

## For the ARIA software engineer

**Start with the [engineering handoff](docs/HANDOFF.md).** It says what is in the tool, how it works, what to take, the work packages, and what is still open.

A front-end module for the existing Vue 3 app. No back end, no new service, no stored data, two small MIT packages.

| Read | For |
|---|---|
| [Handoff](docs/HANDOFF.md) | Scope, work packages, release gates, known limits |
| [Integration guide](docs/INTEGRATION.md) | The code to add, and every place that touches ARIA |
| [Technical specification](docs/SPECIFICATION.md) | Interface, routes, data formats, rule language, sizes |
| [Architecture](docs/ARCHITECTURE.md) | Diagrams and design decisions |
| [Security and privacy](SECURITY.md) | Data, threats and controls, policy, checklist |
| [Accessibility](docs/ACCESSIBILITY.md) | Standard, results, what ARIA must supply |
| [Differences from ARIA](docs/ARIA-DIFFERENCES.md) | Where the screens differ from the ARIA Guide, for a person to accept or reject |
| [Add or update a guideline](.agents/skills/update-guideline/SKILL.md) | Tools and procedure for new AMG, IGHG or other guideline versions, for people and AI agents |
| [Fixed rules](RULES.md), [version control](docs/VERSION-CONTROL.md) | What may not change without an override; branches, releases, going back |
| [Testing](docs/TESTING.md) | Tests, and the acceptance test in ARIA |
| [Changelog](CHANGELOG.md), [third-party notices](THIRD-PARTY-NOTICES.md) | Versions and licenses |

## For clinicians, designers and their AI agents

| I want to | Read |
|---|---|
| Comment, or change something with my AI agent | [Working together](docs/WORKING-TOGETHER.md) |
| See, build or test the proposed screen changes | [Proposals for the screens](docs/UI-PROPOSALS.md), [mock-ups](https://nbhakta82.github.io/aria-survivorship/proposals/) |
| Know what nobody may change in passing | [Fixed rules](RULES.md) |
| Understand versions, and go back | [Version control](docs/VERSION-CONTROL.md) |
| See what has gone wrong before, and what stops it now | [Lessons](docs/LESSONS.md) |
| Know the rules for AI agents | [AGENTS.md](AGENTS.md) |

## Run it on your computer

Needs [Node.js](https://nodejs.org) 22 or later.

```
npm ci
npm run dev
```

`npm run check` runs every check. More in [Testing](docs/TESTING.md).

## Sources

- International Late Effects of Childhood Cancer Guideline Harmonization Group (IGHG), published recommendations, July 2026. Used with permission.
- ARIA Guide adapted management guidelines: Hodgkin lymphoma, acute lymphoblastic leukemia, osteosarcoma, low-grade glioma, unilateral retinoblastoma; and drafts for the Steering Committee (November 2026): neuroblastoma, medulloblastoma.
- Co-design workshops by the Health Design and Impact Lab, Washington University in St. Louis (wireframes and report, 2026).
- UK follow-up levels: Frobisher C, et al. Br J Cancer 2017;117:1723-1731.

No patient information belongs in this repository, its issues or its comments.
