# Engineering handoff: survivorship module for the ARIA Guide

Start here if you are the engineer who reviews this code or puts it into ARIA.

| | |
|---|---|
| **What it is** | A front-end module (Vue 3, plain JavaScript) that adds a Survivorship section to the ARIA Guide |
| **State** | Working prototype, version 0.2.0. **Not approved for clinical use**; see [Release gates](#6-release-gates) |
| **Fits** | ARIA Guide 6.3.0: Vue 3.5.47, Vue Router 4.5.0, Pinia 3.0.4, Bootstrap 5.3.3, Font Awesome 5 |
| **Back end** | None needed. No API calls, no database, no new service, no environment variables, no secrets |
| **Data stored** | None. A care plan is held in memory and in its own link |
| **New packages** | `pdf-lib` 1.17.1 and `qrcode-generator` 2.0.4 (both MIT) |
| **Download size** | 96 kB gzipped at start (nearly all of it is content), 6 kB of CSS, about 210 kB more when a PDF is made |
| **Try it** | https://nbhakta82.github.io/aria-survivorship/ |

**Read this first.** The connection points were worked out from ARIA's public production bundle on 22 December 2026. We did not have ARIA's source code. Names of stores and functions are therefore those found in the bundle: confirm each in the source before you rely on it. [Section 7](#7-please-confirm) lists what to confirm.

## Documents

| Document | Use it for |
|---|---|
| This page | Scope, work packages, gates, known limits |
| [INTEGRATION.md](INTEGRATION.md) | Step by step: code to add, and every place that touches ARIA |
| [SPECIFICATION.md](SPECIFICATION.md) | Interface, routes, data formats, rule language, events, browsers, performance, accessibility |
| [ARCHITECTURE.md](ARCHITECTURE.md) | Diagrams, how the code is divided, design decisions and why |
| [SECURITY.md](../SECURITY.md) | Data classification, threats and controls, security policy, checklist |
| [ACCESSIBILITY.md](ACCESSIBILITY.md) | Standard, results, and what ARIA must supply |
| [TESTING.md](TESTING.md) | What is tested, how to run it, acceptance tests |
| [Update a guideline](../.agents/skills/update-guideline/SKILL.md) | How new guideline versions come in, with the tools for it. Written as a skill, so that an AI agent can follow it |
| [RULES.md](../RULES.md) | What may not change without an override of the director |
| [VERSION-CONTROL.md](VERSION-CONTROL.md) | Branches, releases, going back |
| [CHANGELOG.md](../CHANGELOG.md) | What changed in each version |
| [THIRD-PARTY-NOTICES.md](../THIRD-PARTY-NOTICES.md) | Licenses of packages, fonts and content |

## 1. See it run

Needs Node.js 22 or later.

```sh
git clone https://github.com/nbhakta82/aria-survivorship.git
cd aria-survivorship
npm ci
npm run dev          # the prototype, on http://localhost:5173
npm run check        # content check, unit tests, site build, library build
```

## 2. What is in the tool

| Feature | Route name | What the user does |
|---|---|---|
| Landing page | `surv-landing` | Makes or opens a care plan, looks up a late effect, or goes to a cancer or a learning page |
| Learn | `surv-learn` | Reads what survivorship care is, why and for whom |
| Late effects | `surv-late-effects`, `surv-topic` | Finds a late effect by treatment, reads risk groups, surveillance, actions and sources. 19 topics, and 9 more listed as pending |
| Survivorship by cancer | `surv-regimens`, `surv-disease` | Picks stratum, subtype and ARIA plan; sees total doses, expected risks and tests. 256 treatments, 7 cancers |
| Care plan generator | `surv-plan-intro`, `surv-generator` | Enters a treatment history, or fills it from an ARIA plan. Risks update while typing |
| Care plan | `surv-plan` | Sees first what is due this year, then the rest of the visit, a lifetime overview and the risks. Can change stratum, coordinator, dates done and shared decisions |
| Export | in `surv-plan` | Downloads a fillable PDF with a QR code (three ready-made sets, or chosen pages), or copies a link |
| Tools and resources | `surv-resources` | Uses the anthracycline dose calculator and links |

## 3. How it works

```mermaid
flowchart LR
  A["ARIA stores<br/>(hospital, disease)"] -->|site, onDisease| B[Vue screens]
  C["Content: JSON files<br/>(IGHG and ARIA guidelines)"] --> D["Rules engine<br/>(pure functions)"]
  B -->|treatment history| D
  D -->|risks, schedule, visit| B
  B --> E["PDF, made in the browser"]
  B --> F["Plan link<br/>(after the # sign)"]
```

1. The user enters a **treatment history**: a small object with doses, radiation fields, surgery and years. No name or date of birth.
2. The **engine** compares it with the rules in the **content** files. Each rule answers yes, no or *unknown*. A missing dose is shown as a question, never as "no risk".
3. The engine merges all recommendations for the same test into one schedule, year by year.
4. The screens and the PDF only display what the engine returns.

Which treatment leads to which risk, test and interval is in the content files. A guideline change is normally a change to a JSON file. A few general rules are in the engine; [ARCHITECTURE.md](ARCHITECTURE.md#inside-the-module) lists them.

## 4. What to take and what to leave

| Path | Take? | Why |
|---|---|---|
| `src/survivorship/` | **Yes** | The module. It imports nothing from the rest of the repository |
| `tests/` | **Yes** | Protects the clinical logic. Leave `instructions.test.js` behind: it tests these documents. See [TESTING.md](TESTING.md#taking-the-tests-into-aria) |
| `scripts/`, `schemas/` | **Yes** | `check-content.mjs` finds broken rules, references and formats (needs `ajv`). `clinical-effect.mjs` shows what a change means for more than 700 invented patients. Run both in ARIA's CI |
| `tools/guideline.py`, `.agents/skills/` | **Yes**, if ARIA's team will update content | Reads guideline PDFs, compares versions, recalculates doses |
| `e2e/` | Adapt | Browser tests. They start in the prototype site |
| `scripts/preview-file.mjs` | No | Writes the prototype as one file for viewing |
| `src/host/`, `public/`, `index.html` | No | Imitates ARIA so that the module can be tried. `public/proposals/` holds mock-ups of screens that may change ([UI-PROPOSALS.md](UI-PROPOSALS.md)) |
| `tools/`, `tests_tools/`, `.github/`, `AGENTS.md` | No | Lets several people and AI agents edit this repository safely |

## 5. Work packages

In order. Details and code for each are in [INTEGRATION.md](INTEGRATION.md).

| # | Work | Done when | Needs |
|---|---|---|---|
| 1 | Copy the module, add the two packages, register it behind a feature flag | `/care-book/survivorship` opens in the dev environment after sign-in; the existing ARIA tests still pass | |
| 2 | Connect the Care Book menu, the disease page bar and the card on the treatment plan page | Each opens the right survivorship page, with the disease and plan already chosen | 1 |
| 3 | Connect the hospital's stratum | A test hospital's stratum is preselected; changing it on a page does not change the hospital's profile | 1; content owner for the `SURV` resource map |
| 4 | Keep the requested address through sign-in | A signed-out user who opens a plan link arrives at that plan after signing in, and the plan was never in a part of an address that servers see | 1 |
| 5 | Security and privacy settings | The [checklist](../SECURITY.md#checklist-before-production) is complete | 1; privacy office |
| 6 | Add four accessibility features that ARIA's page frame lacks | The [list](ACCESSIBILITY.md#what-aria-must-supply) is done | 1 |
| 7 | Remove prototype wording | See [INTEGRATION.md, step 6](INTEGRATION.md#6-remove-the-prototype-wording) | Clinical sign-off |
| 8 | Acceptance test | [TESTING.md, acceptance](TESTING.md#acceptance-test-in-aria) passes in ARIA's staging environment | 1 to 7 |
| 9 | Optional: serve the content from ARIA's JSON document service | Editors can publish a guideline change without a software release | 1 |

**To undo it:** turn off the feature flag. With the code in [INTEGRATION.md, step 3](INTEGRATION.md#3-register-it) nothing of the module is then downloaded or run. The module changes no ARIA data, so there is nothing to migrate or restore.

## 6. Release gates

These are decisions, not programming. The module must not reach patients' care before they are closed.

| Gate | Owner | State |
|---|---|---|
| Clinical sign-off of every topic and plan (each file has `"reviewed": false`) | Survivorship content panel | Open |
| Which resources define survivorship strata A to D, and the alternatives when a test is missing | Survivorship content panel | Open; the present lists are placeholders |
| Neuroblastoma and medulloblastoma doses come from Steering Committee drafts (November 2026) | Disease panels | Compare again when published |
| Is a plan link acceptable under the privacy rules that apply? | Privacy office | Open |
| Is the generator a medical device or clinical decision support under the rules that apply? | Regulatory affairs | Open |
| Which accessibility standard applies | St. Jude legal or accessibility office | Open. No standard was found in ARIA or its specification |
| License for this repository | Director of ARIA, St. Jude legal | Open. There is no license file, so nobody outside the project has permission to reuse the code |

## 7. Please confirm

| Assumption, from the public bundle | Where it is used |
|---|---|
| Store IDs end in `_resources`, `_siteInfo`, `_globalSearch`, with the field names listed in INTEGRATION.md | `src/survivorship/aria/` only |
| `CareBook.vue` calls `navToSurvivorshipPage(itemName, isDataAvailable)`, which is not defined | Work package 2 |
| Each route is protected by `meta.requiresAuth` | `src/survivorship/index.js` |
| ARIA is built with Vite or another bundler that supports `import.meta.glob` | `src/survivorship/content/index.js`. Otherwise use the library build |
| ARIA's code is JavaScript, or TypeScript with `allowJs` | The module has no type definitions |
| The IDs of ARIA's treatment plans for acute lymphoblastic leukemia | `content/regimens/`; none were found in the bundle |
| Page text is in English only | No translation layer; see the limits below |

If the name of a store or of a field in a store differs, change it in `src/survivorship/aria/`. The shape of ARIA's stratum table (`strataCode`, `resourceList`) is also read in `src/survivorship/engine/site.js`.

## 8. Known limits

| Limit | Effect | Suggestion |
|---|---|---|
| All content loads at start | 96 kB gzipped on ARIA's first page | Work package 9, or register the module's routes lazily |
| `pdf-lib` had its last release in 2021 | No known vulnerability today, but fixes may not come | Keep it isolated in `pdf/`; watch advisories |
| Text is in English and written in the components and content files | Cannot be translated by configuration | Extract texts when ARIA adds languages |
| The PDF font covers Western European characters only | Other scripts typed into the form fields may not display | Embed a wider font when translation starts |
| ARIA's link blue `#4871b7` on tinted backgrounds has a contrast of about 4.4:1; WCAG AA asks for 4.5:1 | The module's links are one shade darker; ARIA's own are unchanged | [ACCESSIBILITY.md](ACCESSIBILITY.md): one color in ARIA's theme |
| No type definitions | Less help in the editor | The formats are in SPECIFICATION.md |
| Tested in browser engines, not on physical phones, and not in Microsoft Edge | Unknown | Include both in the acceptance test |
| 22 of ARIA's plan IDs are not linked, and no IDs are known for acute lymphoblastic leukemia | Those plans open a page that asks which treatment was given | [INTEGRATION.md, step 4](INTEGRATION.md#4-connect-the-places-in-the-table-below) |
| `estimateExposures` option | Reserved; does nothing yet | Ignore |
| Country of treatment | Not asked; a plan link can hold it, and no rule uses it | Ignore |

## 9. Working with this repository after the handoff

- **Take a tagged release**, not `main`: https://github.com/nbhakta82/aria-survivorship/releases. Note the version in ARIA's release notes.
- **New guideline versions** come in here, with the procedure in [update-guideline](../.agents/skills/update-guideline/SKILL.md). It is made for automation: the format is a JSON Schema (`schemas/`), every step is a command, and the last step is a person.
- **Clinical content** continues to be edited here by the content experts. To update ARIA, copy `src/survivorship/content/` from a newer tag and run the content check and tests.
- **Code changes made in ARIA** should come back here as a pull request, or the next update will overwrite them. Agree early which repository leads once the module is live.
- **Plan links must keep working.** Do not rename identifiers in the content files, and see [plan link versions](SPECIFICATION.md#plan-link).

**Questions:** open an issue at https://github.com/nbhakta82/aria-survivorship/issues. **Security problems:** report privately, see [SECURITY.md](../SECURITY.md). To change this repository, see [WORKING-TOGETHER.md](WORKING-TOGETHER.md).
