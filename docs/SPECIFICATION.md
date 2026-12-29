# Technical specification

Version 0.2.0. The code is the authority; `tests/instructions.test.js` checks the names and numbers on this page against it.

## 1. Runtime

| | |
|---|---|
| Language | JavaScript (ES modules), Vue 3 single-file components with `<script setup>`. No TypeScript |
| Supplied by ARIA | `vue` 3.5.47, `vue-router` 4.5.0, `pinia` 3.0.4, `bootstrap` 5.3.3 (CSS), Font Awesome 5 (CSS and fonts) |
| Added | `pdf-lib` 1.17.1, `qrcode-generator` 2.0.4 |
| Build | Vite 7. Uses `import.meta.glob` and dynamic `import()` |
| Node.js | 22 or later, for development only |
| Browsers | Current Chrome, Edge, Firefox and Safari. Uses `<dialog>`, `Object.hasOwn` and dynamic `import()` (in all four since 2022). No polyfills |
| Server | None |
| Environment variables | None in the module. `VITE_BASE` sets the path of the prototype site only |
| Rendering | In the browser. Server-side rendering is not supported |

## 2. Public interface

Import from `src/survivorship/index.js` (or `dist-lib/survivorship.js` after `npm run build:lib`).

| Export | Signature | Purpose |
|---|---|---|
| `createSurvivorship` | `(options?) => { routes, content, install(app) }` | The entry point. A Vue plugin plus its routes. Options: [INTEGRATION.md](INTEGRATION.md#options-of-createsurvivorship) |
| `ariaSite` | `({ resources, siteInfo, globalSearch }, { diseaseCode = 'SURV', profile = null }?) => site` | Reads the hospital from ARIA's stores, for the option `site` |
| `syncDisease` | `(globalSearch) => ({ code, name, slug }) => void` | Keeps ARIA's disease store in step, for the option `onDisease` |
| `diseaseLink` | `(globalSearch, planId?) => RouteLocation` | Link from a treatment plan to its survivorship page |
| `survivorshipLink` | `(itemName, content) => RouteLocation` | Link from an entry in the Care Book menu to its topic |
| `buildPlan` | `(history, content) => plan` | The rules engine |
| `emptyHistory` | `(year?) => history` | A blank treatment history |
| `applyRegimen` | `(history, set, regimen, planId?) => { history, radiationToConfirm, surgeryToConfirm, addOns }` | Fills a history from a treatment plan |
| `encodePlan`, `decodePlan` | `(history) => string`, `(string, content) => history` | The code inside a plan link. `decodePlan` throws an `Error` with a readable message |
| `assignStratum` | `(availableIds, levels) => 'A'..'D' \| null` | ARIA's stratum rule |
| `bundledContent`, `buildContent` | `content`, `(documents) => content` | The content that comes with the module, or content from another source |

The library build leaves `vue`, `vue-router`, `pinia` and `bootstrap` out. Import `dist-lib/survivorship.css` separately.

## 3. Routes

All have `meta.survivorship = true`, `meta.requiresAuth = true` and a `meta.title` for the browser tab. The base path can be changed with `basePath`.

| Name | Path | Query |
|---|---|---|
| `surv-landing` | `/care-book/survivorship` | |
| `surv-learn` | `/care-book/survivorship/learn/:slug` | |
| `surv-late-effects` | `/care-book/survivorship/late-effects` | `f`: chosen filters, separated by commas; `q`: search word; `system`: one organ system |
| `surv-topic` | `/care-book/survivorship/late-effects/:topic` | `section` |
| `surv-regimens` | `/care-book/survivorship/regimens` | |
| `surv-plan-intro` | `/care-book/survivorship/care-plan` | |
| `surv-generator` | `/care-book/survivorship/care-plan/new` | |
| `surv-plan` | `/care-book/survivorship/care-plan/view` | `tab` = `visit`, `overview` or `risks`; `year`; `topic`; the plan after `#p=` |
| `surv-resources` | `/care-book/survivorship/resources` | |
| `surv-disease` | `/:cancer/survivorship/:planId?` | `tab`, `of`. Has `meta.host = 'disease'`: render it inside ARIA's disease page |

A `planId` that the module does not know shows a message and a list to choose from. It never shows another plan's doses.

## 4. State

One Pinia store, `survivorshipHistory`, with `persist: false`. It holds the history being edited until it is turned into a link, and keeps it while the site is open: the generator says so when it still holds an earlier patient's answers, with a button to clear them (not on arriving from a disease page, whose doses are carried over). Unticking "No chemotherapy" (or surgery, radiation, other history) gives back what was entered. Another plan's link in the same window starts with fresh tabs: no filter, sort or open row carried over. Everything the care plan shows comes from its address, so reload, back and bookmarks work. The link of the plan last opened is also held in memory, so that the person can return to it; a reload forgets it.

`sessionStorage` is used in one case only: if a page's file cannot be loaded, usually because a new version was published while the page was open. The key `survivorship-reloaded` then holds the time of the last reload, to prevent a loop. This handler listens to the whole router, so it also reloads when a file of one of ARIA's own pages is missing. Without a connection nothing is reloaded: the page stays and says so.

## 5. Treatment history

The object that the generator builds, the engine reads and the plan link carries. `null` always means "not known".

| Field | Type | Meaning |
|---|---|---|
| `v` | `1` | Version of the format |
| `start` | year | First year of the plan |
| `sex` | `'female'`, `'male'`, `null` | Assigned at birth |
| `yob`, `yod`, `eot` | year or `null` | Birth, diagnosis, end of treatment |
| `diagnosis`, `otherDiagnoses` | ID, list of IDs | From `diagnoses.json` |
| `country` | two letters or `''` | Kept, not used by any rule |
| `regimen` | plan ID or `null` | The ARIA plan used to fill in the doses |
| `chemo` | `{ status, agents: { [agentId]: { dose, assumed? } } }` | Total dose in the unit of the agent |
| `rt` | `{ status, sites: [{ site, dose, assumed? }], end }` | Gy per field; year radiation ended |
| `surgery`, `conditions` | `{ status, items: [id] }` | |
| `hct` | `{ status, type }` | `autologous`, `allogeneic`, `unspecified` |
| `heritable`, `highRisk` | `yes`, `no`, `unknown` | Retinoblastoma; neuroblastoma |
| `stratum` | `A` to `D` | For the whole plan |
| `strataByTest` | `{ [testId]: { all, years: { [year]: stratum } } }` | Exceptions |
| `providers` | `{ [testId]: providerId }` | Who coordinates |
| `mods` | `{ [year]: { growing, puberty_complete, pregnant, planning_pregnancy, fertility_question } }` | Booleans, per visit year |
| `lastDone` | `{ [testId]: year }` | |
| `choices` | `{ [testId]: true \| 1..10 }` | Shared decision taken, or the agreed interval in years |
| `level` | `1`, `2`, `3`, `null` | Follow-up level chosen by the clinician |

`status` is `yes`, `no`, `unknown` or `null` (not answered yet).

### Plan link

`<address of surv-plan>#p=<code>`, where the code is the history as JSON, in UTF-8, in base64url, without the fields that are still blank.

- It is **encoded, not encrypted**. Anyone with the link can read the history.
- Limit: 40,000 characters. A full lifetime of answers is about 10,000.
- Reading is strict: only known identifiers and plausible numbers are kept, everything else is dropped.
- If the format changes, raise `SCHEMA_VERSION` in `engine/history.js` and convert version 1 in `decodePlan`. At present another version is refused with a message.
- Never rename or reuse an identifier in the content files: old links and printed QR codes refer to them.
- A plan in the part after `?` is ignored, because that part of an address reaches servers. A user can still paste such an old link into the box "Have a plan link?".
- The page reads the plan from the address only. `planUrl` changes how links are written, not how they are read: to load a plan by ID from a server, `CarePlanView.vue` must be extended.

## 6. Content documents

Plain JSON in `src/survivorship/content/`. The format of late effects and treatment plans is in `schemas/` (JSON Schema 2020-12). `npm run check:content` checks format, references, rules and sources.

| Document | Holds |
|---|---|
| `late-effects/<id>.json` | One late effect. 19 files |
| `regimens/<slug>.json` | Treatment plans of one cancer. 7 files, 256 treatments |
| `exposures.json` | Drugs and their classes, anthracycline conversion factors, radiation fields and the organs they reach, surgeries, conditions |
| `tests.json` | 37 tests with their methods by stratum |
| `strata.json` | Strata A to D and their resources (placeholder) |
| `diagnoses.json`, `organ-systems.json`, `providers.json`, `risk-levels.json` | Lists |
| `visit.json` | Review of systems, examination, tests for every survivor |
| `pending-topics.json` | 9 late effects without content yet |
| `learn.json`, `resources.json` | Texts and links |

To load them from elsewhere, pass `content` with the keys `exposures`, `tests`, `systems`, `diagnoses`, `riskLevels`, `strata`, `providers`, `pending`, `visit`, `learn`, `resources`, `topics` (list) and `regimenSets` (list).

### A late effect

| Field | Meaning |
|---|---|
| `id`, `name`, `system` | The file name is the `id` |
| `reviewed` | `false` until the clinical panel approves it. All files are `false` today |
| `source` | Citation, pages and link of the guideline |
| `risk` | Risk groups in order, highest first: `{ id, label, level, when }`. The first group whose rule is true applies |
| `surveillance` | Recommendations: `{ test, text, strength, basis, evidence, when, schedule, start?, end?, unless?, early? }` |
| `riskFactors`, `tables`, `actions`, `specialPopulations`, `considerations`, `openQuestions` | Text for the topic page |
| `ros`, `exam`, `filters` | Links to the visit note and the filters |

`basis` says where a recommendation comes from: `ighg`, `aria-amg`, `cog` or `placeholder`. If it is not `ighg`, `ighgGap` says why IGHG does not cover the point. When `reviewed` becomes `true`, `review` says who approved it, in which role, when, and where the answer is kept. `strength` is `strong`, `moderate`, `shared`, `notRecommended` or `context`.

### The rule language (`when`, `unless`)

A rule is one condition, or conditions joined by `all`, `any` and `not`. Every rule gives **yes (1), no (0) or unknown (0.5)**; `all` takes the lowest, `any` the highest, `not` gives 1 minus the value.

| Condition | True when |
|---|---|
| `{ "agent": id, "gte"?: n, "gt"?: n }` | The drug was given, at this total dose |
| `{ "class": name }` | Any drug of the class was given |
| `{ "doxEq": true, "gte": n }` | Anthracycline total in doxorubicin equivalents |
| `{ "rt": organ, "gte"?: n }` | A radiation field reached the organ, at this dose in Gy. Total body irradiation is added to other fields |
| `{ "site": id }` | This radiation field was given |
| `{ "surgery": id }`, `{ "condition": id }` | Recorded in the history |
| `{ "hct": "any" \| "autologous" \| "allogeneic" }` | Transplant |
| `{ "sex": "female" \| "male" }`, `{ "diagnosis": [ids] }`, `{ "highRiskNeuroblastoma": true }` | |
| `{ "growing": bool }`, `{ "postpubertal": bool }` | In the year being looked at |
| `{ "tier": [riskGroupIds] }` | The survivor is in one of these risk groups of the same topic |
| `{ "always": true }`, `{ "never": true }` | |

A drug that is recorded without a dose makes a dose rule *unknown*, unless other known doses already pass the limit. `{ "postpubertal": false }` is true while it is not known whether puberty is complete, so that growth and puberty checks go on. An unknown condition throws an error in the engine. The content check refuses unknown words, also a misspelled limit.

### Schedules

| Key | Meaning |
|---|---|
| `everyYears`, `everyMonths`, `everyVisit` | Interval |
| `range` | `[2, 5]`: the interval printed in the guideline; `everyYears` gives the one that is planned |
| `bands` | Interval by age: `[{ toAge, everyYears }]` |
| `once`, `onceThenAges` | Once, or again at the listed ages |
| `alsoYearsAfterDx` | One more test this many years after diagnosis |
| `shared`, `chosenEvery` | Only by shared decision, and how often if chosen |
| `none`, `context`, `onModifier` | Not recommended; only when indicated; only in a year with, for example, a pregnancy |

`start` can hold `yearsAfterEot`, `yearsAfterRt`, `yearsAfterDx`, `minAge` and `ltfuEntry` (2 years after treatment): the latest one counts. A list of starts with `when` takes the earliest that applies. `end` holds `afterAge`, which counts alone, or one or more of `yearsAfterDx`, `yearsAfterRt` and `yearsAfterEot`, of which the latest known one counts, so that surveillance never stops too early. After the end the test becomes a shared decision, or "when indicated" if `then` is `context`. `early` gives a shorter interval for the first years. The plan works in whole years: `everyMonths` and `early` are shown in words, not as a second visit in the year.

A recommendation can also have `beforeStart` (words shown before it begins), `testName` (another name for the test, for example with an added blood value), `panel` (a number; when several apply, the name with the highest number is shown), `label` and `openNote`.

### A treatment plan

| Field | Meaning |
|---|---|
| `id` | Used in links |
| `idStatus` | `verified`: found in ARIA. `guideline`: from the guideline. `prototype`: made up here |
| `ariaPlanIds` | ARIA's plan IDs, where one ID covers several treatments |
| `stratum`, `subtype`, `riskGroup`, `components` | |
| `exposures` | `{ agent, dose, unit, basis, pages }`: total dose, how it was calculated, page of the guideline |
| `radiation`, `surgery`, `hct`, `addOns`, `highRisk` | `conditional: true` is asked, never assumed |
| `questions` | Open points for the clinical panel |

`status: "steering-committee-draft"` on the document marks neuroblastoma and medulloblastoma.

## 7. What the engine returns

`buildPlan(history, content)` is a pure function of its input and today's year. No network, storage or DOM.

| Field | Content |
|---|---|
| `assessments` | Every topic: `{ topic, tier, possibleTiers, because, missing, status }`; `status` is `risk`, `possible` or `none` |
| `atRisk`, `possible` | The same, selected |
| `pending` | Topics without content yet that may apply: the topic with a `value` of 1 (yes) or 0.5 (unknown) |
| `rows` | One per test: `{ test, entries, cell(year) }`. `cell(year).status` is `due`, `none`, `context`, `shared`, `not`, `unknown` or `past` |
| `visit(year)` | The visit: `due`, `selective`, `unknown`, `notAdvised`, `clinical`, `upcoming`, `systems`, `exam` |
| `level` | Follow-up level from the published table |
| `time` | The years used, and which were assumed |

## 8. Usage events

Sent through the option `track(category, label)`. No patient detail is ever passed.

| Category | Label | When |
|---|---|---|
| `Survivorship care plan` | `created`, `changed` | "See your plan" in the generator, for a new or an existing plan. Changes made on the plan page itself are not counted |
| `Survivorship care plan` | `exported` | A PDF is made. Copying the link is not counted |
| `Stratum` | `Stratum A` to `Stratum D` | The user changes the stratum in the generator |

## 9. Errors the user can meet

| Case | What happens |
|---|---|
| Damaged, cut or too long plan link | A message, and a box to paste the link again |
| Answers missing in the generator | Listed beside the button, each with a link to its question |
| A file of the module cannot be loaded | Offline: a message with "Try again". Otherwise one reload; if that fails, a message. Nothing is lost, because the plan is in the address |
| A page takes more than a moment to arrive | "Loading the page." |
| PDF cannot be made | A message; the error is written to the browser console. It holds no patient data |
| Unknown plan ID | A message and a list; no doses |
| A "last done" year that cannot be one | Refused with a message; the saved year stays |
| A visit note asked for without a visit year | "Download" is off until a year is chosen |
| The same radiation field ticked at two doses (disease page) | The higher dose is counted, and the page says so |
| Hospital has no profile | Stratum A, and the page says so |

There is no error reporting service. Connect ARIA's own if it has one, and leave out the address after `#`.

## 10. Size and speed

From `npm run build:lib`:

| File | Gzipped | Loaded |
|---|---|---|
| Entry with engine and all content | 96 kB | At start |
| CSS | 6 kB | At start |
| Each screen | 1 to 26 kB | When opened. The care plan includes the QR code library |
| PDF code and `pdf-lib` | About 210 kB | When a PDF is made |

A plan is calculated in the browser each time an answer changes.

## 11. Layout and accessibility

- Screen widths follow ARIA: 576, 768, 992, 1200 and 1400 px. Where there is a side menu, it stands beside the content from 576 px (30%) and takes 25% from 992 px; the disease page has its choices across the top instead. Pages fit from 320 px. Paper gets the whole width, folded parts are printed open, and on the trial website every printed page says "Prototype for testing. Not for clinical use." (the line at the foot of each page needs Chrome or Edge 131 or later; other browsers print it once; the warning belongs to the trial site, not to the module). The mouse wheel does not change a year field. The page behind a window does not scroll. The plan's tabs take the arrow keys, Home and End. A care plan keeps one line about the patient fixed at the top while scrolling. Differences from ARIA's look: [UI-DEVIATIONS.md](UI-DEVIATIONS.md).
- The module's own classes begin with `s-`, `is-`, `tone-`, `cell-` or `ag-surv`. Bootstrap's and ARIA's classes are changed only inside `.ag-surv`. **The module's own classes are not limited to `.ag-surv`**; none of them exists in ARIA 6.3.0 (compared on 22 December 2026), so check this again when ARIA adds classes. The module inherits its font from ARIA (St. Jude Sans); the stand-in site loads its own copies of the same font from `public/fonts/` (licensed to St. Jude, see [THIRD-PARTY-NOTICES](../THIRD-PARTY-NOTICES.md)), with adjusted Open Sans as the fallback. It also inherits the size of page titles (h1) and h2: ARIA's own rules, 2rem and 1.5rem from 1200 px and smaller below. All other text uses 1.6, 1.2, 1, .9 or .8rem in weights 400, 600 or 800.
- Accessibility: WCAG 2.2 level AA is the aim. Results, and four things ARIA must supply, are in [ACCESSIBILITY.md](ACCESSIBILITY.md).

## 12. Language, dates and units

English only (US spelling). Years, not full dates. Doses in mg/m² or units/m², radiation in Gy. Decimals may be typed with a point or a comma. Numbers are shown in US format.
