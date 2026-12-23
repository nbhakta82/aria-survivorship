# Architecture

Two parts, kept strictly apart:

- `src/survivorship/` is **the module**. It is what an ARIA engineer takes. It must not import anything from `src/host/`.
- `src/host/` is **a stand-in for the ARIA site** (header, menus, footer, disease page) so the module can be tried in place. It is thrown away at integration.

Library versions are pinned to those in the live ARIA Guide 6.3.0 bundle: Vue 3.5.47, Vue Router 4.5.0, Pinia 3.0.4, Bootstrap 5.3.3, Font Awesome 5.

## The parts and what they may use

```mermaid
flowchart TB
  subgraph ARIA["ARIA Guide (or the stand-in, src/host)"]
    R[Router, Pinia, stores]
  end
  subgraph M["src/survivorship"]
    I["index.js: createSurvivorship"]
    AR["aria/: names of ARIA's stores"]
    V["views/ and components/"]
    S["store.js: history being edited"]
    E["engine/: rules, schedule, plan link"]
    P["pdf/: loaded when needed"]
    C[("content/: JSON")]
  end
  R -->|options| I
  R --> AR
  AR -->|site| I
  I --> V
  V --> S
  V --> E
  V --> P
  I --> C
  C -->|passed as an argument| E
  E -->|plan| P
```

`engine/` imports neither Vue nor the content: the content arrives as an argument. It can therefore be tested, or run on a server, by itself.

## From an answer to a recommendation

```mermaid
sequenceDiagram
  participant U as Clinician
  participant G as Generator
  participant E as Engine
  participant A as Address bar
  U->>G: dose, year, tick box
  G->>E: buildPlan(history, content)
  E-->>G: risks and missing answers
  G-->>U: live panel changes at once
  U->>G: See your plan
  G->>A: surv-plan with the encoded history after the hash sign
  A->>E: decodePlan, then buildPlan
  E-->>U: visit, overview, risks
```

## Inside the module

| Folder | What it holds | Who normally edits it |
|---|---|---|
| `content/build.js` | Turns the documents into the object that the engine reads. Needs neither Vite nor a browser | Engineers |
| `content/late-effects/*.json` | One file per late effect: risk rules, surveillance, actions, sources | Survivorship experts |
| `content/regimens/*.json` | Cumulative exposures of each ARIA treatment plan | Disease experts |
| `content/*.json` | Exposure lists, resource strata, tests, risk levels, visit note, education text | Experts and designers |
| `engine/` | Pure JavaScript. Turns a treatment history into risks, a schedule and a visit | Engineers, with tests |
| `components/`, `views/` | Vue screens | Designers and engineers |
| `pdf/` | Fillable PDF export | Engineers |

Content is data, not code: which treatment leads to which risk, test and interval is in the content files. A few general rules are in the engine: growth until 18, puberty possibly incomplete from 10 to 17, long-term follow-up from 2 years after treatment (`schedule.js`), and the limits of the published follow-up level table (`ncsi.js`). This matches ARIA 6.3.0, which serves content as versioned JSON documents and keeps them in the browser (Dexie).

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

## Design decisions

| Decision | Why | Price |
|---|---|---|
| No server; the plan is in its link | Works on day one, in any hospital, with no patient database to protect | A link cannot be withdrawn, and it stays in the browser's history |
| Clinical rules are data | Experts can read and change them; each has a source; the engine stays small | The rule language must be learned ([SPECIFICATION.md](SPECIFICATION.md#the-rule-language-when-unless)) |
| Three-valued logic: yes, no, unknown | A missing dose must never look like "no risk" | More cases to test |
| One row per test, all reasons merged | Two late effects must not order the same echocardiogram twice | The scheduling code is the most difficult part; change it only with a test |
| The names of ARIA's stores in one folder | An update of ARIA touches one place | |
| Own class names, and changes to Bootstrap only under `.ag-surv` | ARIA's pages keep their look | A new ARIA class with the same name would clash; ARIA's global rules apply inside |
| The browser's own `<dialog>` | No dependency on Bootstrap's JavaScript | |
| Fillable PDF made in the browser | Names are typed on the user's computer and never reach the website | About 210 kB when used |
| Plain JavaScript | Quick to prototype, readable for the experts' AI agents | No type checking |
