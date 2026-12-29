# Security and privacy

For the ARIA engineer, the security reviewer and the privacy office. Status: prototype 0.2.0, 22 December 2026. The module had automated tests and an AI-assisted code review. It has **not** had a penetration test or a formal security review by people.

## Report a problem

Do not open a public issue. Use **Report a vulnerability** at https://github.com/nbhakta82/aria-survivorship/security/advisories/new. Never include patient information.

Only the latest release is maintained.

## In short

| Question | Answer |
|---|---|
| Does it send data anywhere? | No. The module makes no network request. Its files come from ARIA's own server |
| Does it store patient data? | Not on a server, and not in browser storage or cookies. **But the plan is in the page's address, so it stays in the browser's history** |
| Does it need secrets or keys? | No |
| Does it handle sign-in? | No. It relies on ARIA: each route has `meta.requiresAuth` |
| Does it change ARIA's data? | It sets the disease in ARIA's `globalSearch` store, as ARIA's own menu does. Nothing else |
| Known vulnerabilities in what is shipped? | None on 22 December 2026 (`npm audit --omit=dev`) |

## Data

| Data | Class | Where it is | How long |
|---|---|---|---|
| Treatment history: birth year, sex, diagnosis, years, doses, surgery, conditions, pregnancy | **Health data about one person, without a name.** Whether it counts as identifiable depends on the rules that apply; ask the privacy office | Memory of the page | Until the page is closed |
| The same, in the plan link | Same | Address bar, browser history, bookmarks, wherever the user pastes it, the QR code and the PDF | Until people delete it |
| Name, date of birth, record number | Identifying | Typed by the user into the PDF on their own computer. The website never sees them | Outside the module |
| Hospital resources and stratum | Internal to ARIA | Read from ARIA's stores | Not kept |
| Clinical content | Public | JSON files | |

There is no free text field for the patient in the web pages. This is deliberate: keep it so.

## Trust boundaries

```mermaid
flowchart LR
  U["Anyone who sends a plan link"] -->|"untrusted code after #p="| D[decodePlan]
  D -->|known IDs and plausible numbers only| M[Module in the browser]
  A[ARIA stores] -->|hospital, disease| M
  C["Content JSON (reviewed in Git)"] --> M
  M -->|category and label only| T[ARIA analytics]
  M -->|file| P[PDF on the user's computer]
```

## Threats and what is done about them

| Threat | Control | Proof |
|---|---|---|
| Script hidden in a plan link | No `v-html`, `innerHTML` or `eval` in the module; Vue escapes all text; every value in a link is checked against a list | `e2e/security.mjs`, "hostile link" |
| Prototype pollution or wrong types in a link | Own-property checks, new objects, type and range checks, limit of 40,000 characters | Same |
| Patient data in server logs | The plan is after `#`; browsers do not send that part. A plan after `?` is ignored | `tests/integration.test.js` |
| Patient data in analytics | Only fixed labels go to `track`. **The page address itself must be cut by ARIA's analytics settings** | Open: see the checklist |
| Patient data in the referrer | Browsers leave out the part after `#` | By specification |
| Link seen by someone else (shared computer, email) | The link holds no name, and the export window warns about it. **It cannot be withdrawn, and it does not expire** | Accepted risk; see the decision below |
| A changed or invented link that shows a wrong plan | The plan shows the history it was built from, for the clinician to check. The link is **not signed** | Accepted risk |
| Wrong doses for an unknown plan | Nothing is shown until the user chooses a treatment | `tests/integration.test.js` |
| Clickjacking, injected scripts | Works under the strict policy below | `e2e/security.mjs` |
| A harmful package | Exact versions, lock file, `npm ci`, two small added packages | `npm audit` |
| Harmful or accidental change to clinical content | [Fixed rules](RULES.md) checked with their approved version; a table of what changes for patients; the owner's approval for content and engine; every statement has a source | Pull request history |

### Decision for the privacy office

A plan link is convenient and needs no server, but it cannot be withdrawn. If that is not acceptable, plans must be stored in ARIA behind sign-in, with a random ID in the link. The option `planUrl` can write such links, but everything else would have to be built: reading a plan by its ID, the storage service, access control, retention period and audit log.

## Content Security Policy

The module works, including the PDF, under this policy (tested in Chromium):

```
default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self';
connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'
```

It needs no `unsafe-inline` and no `unsafe-eval`. `data:` images are the small arrows in dropdowns. ARIA itself may need more, for example for sign-in and analytics: add this module to ARIA's policy, do not replace it.

## Packages

| Package | Shipped | Note |
|---|---|---|
| `pdf-lib` 1.17.1 | Yes, when a PDF is made | No release since 2021. Only creates files; never reads one from a user |
| `qrcode-generator` 2.0.4 | Yes, with the care plan page | No dependencies |
| `vue`, `vue-router`, `pinia`, `bootstrap`, Font Awesome | From ARIA | ARIA's versions decide |
| Test and build tools | **No** | `npm audit` reports 5 moderate findings in `@vue/test-utils` through `glob` and `minimatch`. They run on developers' computers only |

A software bill of materials (CycloneDX) is attached to each [release](https://github.com/nbhakta82/aria-survivorship/releases).

## This repository

- Public. No patient data, passwords or tokens. The save command refuses file types that could hold them, the check of the fixed rules stops a pull request that brings one (`tools/rules.py`, R7), and GitHub's secret scanning and push protection are on.
- The forms for experts (`#/review`, stand-in site only) keep an expert's name, role and answers in that expert's own browser until they are deleted there. They send them only when the expert presses **Send**, through a small service on Cloudflare to a private inbox only the director can read. They are not part of the module.
- The live prototype runs on GitHub Pages, apart from ARIA. It has no sign-in. Do not enter real patients there.
- Nobody can force-push to `main` or delete it. Everybody but the director goes through a pull request and the required checks. The director may commit straight to `main` (his decision, 29 December 2026). **The limit:** an AI agent that works through the director's account could technically do the same, or write an override. The rules forbid it; a separate account for agents would make the difference visible, and prevents it where the director's sign-in is not on the same computer.
- An override counts only if its comment was never edited and is newer than the moment GitHub received the version. Everybody with write access can edit the director's comments, and the date inside a commit is set by the computer that made it.
- `rules.yml` runs with write access to comments and statuses, on the approved version of the code (`workflow_run`; GitHub's protection against `pull_request_target` stays on). It reads the change as text and never runs it.
- Workflows use GitHub's own short-lived token. Actions are pinned to major versions, not to commit hashes.
- The comment links to GitHub exist only in the prototype (options `repo` and `review`). They carry the identifier of the content, never the plan.

## Checklist before production

- [ ] `repo` and `review` are not passed to `createSurvivorship`
- [ ] Analytics and error reporting leave out everything after `#`, including page views sent by the tag itself
- [ ] A signed-out user who opens a plan link keeps the part after `#` through sign-in, it is not sent to a server on the way, and the copy kept for it is deleted ([INTEGRATION.md](docs/INTEGRATION.md#every-place-where-the-module-touches-aria), "Sign-in")
- [ ] ARIA's Content Security Policy was tested with the module
- [ ] `npm audit --omit=dev` is clean on the day of release
- [ ] The privacy office has decided about plan links
- [ ] Regulatory affairs has decided whether medical device or decision support rules apply
- [ ] A person has done a security review of `engine/codec.js`, `address.js` and `aria/`
