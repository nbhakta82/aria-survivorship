# Putting the module into the ARIA Guide

For the ARIA development team. The module is a set of routes and components for the existing Vue app. It does not replace anything and needs no new service.

## What was matched to ARIA 6.3.0

Read from the public production bundle on 22 December 2026; ARIA's source code was not used, so check these first.

| Item | ARIA 6.3.0 | This module |
|---|---|---|
| Vue, Vue Router, Pinia | 3.5.47, 4.5.0, 3.0.4 | Same, as peers |
| Bootstrap, Font Awesome | 5.3.3, 5 | Same, supplied by the host |
| Routes | `/care-book`, `/:cancer?/treatment-plan/:id?`, `meta.requiresAuth` | Under `/care-book/survivorship` and `/:cancer/survivorship/:planId?`; every route sets `meta.requiresAuth` |
| Content | JSON documents from `/api/jsondocs/v1/jsonfile`, kept in the browser with Dexie | Plain JSON files, one per document; can be passed in at start-up |
| Look | `#712d91`, `#491367`, `#e3d5e9`, St. Jude Sans | Same colours; all CSS is scoped under `.ag-surv`; the font is inherited from the host |

## Steps

1. Copy `src/survivorship/` into the ARIA source (recommended), or run `npm run build:lib` and use `dist-lib/`.
2. Add two small libraries: `pdf-lib` and `qrcode-generator` (both MIT). They load only when used.
3. Register it:

   ```js
   import { createSurvivorship } from './survivorship'
   const survivorship = createSurvivorship({ defaultStratum: () => siteStratum() })
   const router = createRouter({ history, routes: [...ariaRoutes, ...survivorship.routes] })
   app.use(pinia).use(router).use(survivorship)
   ```

4. Open three doors that already exist in ARIA and are switched off:
   - the **Survivorship** item of the Care Book menu: link to `{ name: 'surv-landing' }`;
   - the **Survivorship** step on disease pages: link to `{ name: 'surv-disease', params: { cancer: slug } }` and render the route inside ARIA's own disease page frame (`meta.host === 'disease'`);
   - the **Treatment Summary** page: add the card "Prepare your patient for survivorship care" linking to `/${slug}/survivorship/${planId}`. A working example is `src/host/TreatmentStub.vue`.
5. Leave `src/host/` behind. It only imitates ARIA for the prototype.

## Options of `createSurvivorship`

| Option | Use |
|---|---|
| `content` | The content documents, if they come from the JSON document service. Same shape as `content/index.js` collects |
| `defaultStratum()` | Returns `'A'` to `'D'` for the user's site, for example from the site resource profile |
| `planUrl(code)` | Builds the link and QR code for a plan |
| `repo`, `review` | GitHub comment links for the prototype. Leave out in production |
| `basePath` | Default `/care-book/survivorship` |
| `estimateExposures` | Reserved for a validated model that estimates a missing history. Not used yet |

## Decide before production

1. **Plan links.** The plan is written into the link itself, so nothing is stored. The prototype uses a hash address, so the browser does not send the plan to the server. ARIA uses ordinary addresses: there `?p=` would reach server logs and the analytics scripts. Either put the code after `#` with `planUrl`, or store plans behind a random ID. The link holds year of birth, sex, diagnosis and treatment, with no name; ask the privacy office whether that is acceptable.
2. **Clinical sign-off.** Every topic has `"reviewed": false`. Agree who may set it to true, and hide unreviewed topics in production.
3. **Resource strata.** The definitions and lower-stratum alternatives are placeholders. ALL uses strata A to E; survivorship uses A to D.
4. **Medical device rules.** The generator gives patient-specific recommendations. Ask regulatory affairs to look at it before release.

## Checks

`npm ci`, then `npm run check` runs the content check, the tests, the site build and the library build.
