# How the module is put together

Two parts, kept strictly apart:

- `src/survivorship/` is **the module**. It is what an ARIA engineer takes. It must not import anything from `src/host/`.
- `src/host/` is **a stand-in for the ARIA site** (header, menus, footer, disease page) so the module can be tried in place. It is thrown away at integration.

Library versions are pinned to those in the live ARIA Guide 6.3.0 bundle: Vue 3.5.47, Vue Router 4.5.0, Pinia 3.0.4, Bootstrap 5.3.3, Font Awesome 5.

## Inside the module

| Folder | What it holds | Who normally edits it |
|---|---|---|
| `content/late-effects/*.json` | One file per late effect: risk rules, surveillance, actions, sources | Survivorship experts |
| `content/regimens/*.json` | Cumulative exposures of each ARIA treatment plan | Disease experts |
| `content/*.json` | Exposure lists, resource strata, tests, risk levels, visit note, education text | Experts and designers |
| `engine/` | Pure JavaScript. Turns a treatment history into risks, a schedule and a visit | Engineers, with tests |
| `components/`, `views/` | Vue screens | Designers and engineers |
| `pdf/` | Fillable PDF export | Engineers |

Content is data, not code: the engine has no clinical thresholds of its own. This matches ARIA 6.3.0, which serves content as versioned JSON documents and keeps them in the browser (Dexie).

## Routes

| Path | Screen | Idea from the MURAL |
|---|---|---|
| `/care-book/survivorship` | Landing page | 1 |
| `/care-book/survivorship/learn/:slug` | What, why, who | 3 |
| `/care-book/survivorship/late-effects` | All late effects, filter by exposure | 2, 4 |
| `/care-book/survivorship/late-effects/:topic` | One guideline | 4.1 |
| `/care-book/survivorship/regimens` | Choose a cancer | 5 |
| `/:cancer/survivorship/:planId?` | Survivorship tab of a disease page | 5.1 |
| `/care-book/survivorship/care-plan` | What a care plan is, example, open a plan | 6.0 |
| `/care-book/survivorship/care-plan/new` | Care plan generator | 6.1 |
| `/care-book/survivorship/care-plan/view` | Care plan: visit, overview, risks | 7 |
| `/care-book/survivorship/resources` | Tools and resources | 1 |

`/team` and `/review` belong to the prototype host only.

## How a test gets its dates

`engine/schedule.js` works through the years in order for each test. A test is due when any of its reasons asks for it; once done it counts for all of them. So a reason that starts later cannot hide one that applies now, and two reasons never ask for the same test twice. A test recorded before the end of treatment does not replace the first one afterwards. `tests/combinations.test.js` holds the cases from the independent review; add one there whenever a wrong plan is found.
