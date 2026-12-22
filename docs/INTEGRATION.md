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
3. Register it. The three stores are the ones with the IDs `__ariaguide_production_resources`, `_siteInfo` and `_globalSearch`; use the names they have in ARIA's source. `logEvent` stands for ARIA's own event logger, called there as `('event', category, label)`.

   ```js
   import { createSurvivorship, ariaSite, syncDisease } from './survivorship'
   const survivorship = createSurvivorship({
     site: () => ariaSite({ resources: useResources(), siteInfo: useSiteInfo(), globalSearch: useGlobalSearch() }, { profile: '/site-settings' }),
     onDisease: (disease) => syncDisease(useGlobalSearch())(disease),
     track: (category, label) => logEvent('event', category, label)
   })
   const router = createRouter({ history, routes: [...ariaRoutes, ...survivorship.routes] })
   app.use(pinia).use(router).use(survivorship)
   ```

4. Connect the places in the table below.
5. Leave `src/host/` behind. It only imitates ARIA for the prototype.

## Every place where the module touches ARIA

Each row was checked against the 6.3.0 bundle. `tests/integration.test.js` runs the module inside a copy of ARIA's routes, sign-in guard, scrolling and stores.

| Place in ARIA | What is there now | What to do |
|---|---|---|
| Care Book menu, Survivorship | Sets the tab `Survivorship`; `CareBook.vue` lists `masterSurvivorshipList` (care book documents with `tabCode` `SURV`) and calls `navToSurvivorshipPage(itemName, isDataAvailable)`, **which is not defined** | Define it: `router.push(survivorshipLink(itemName, survivorship.content))`. Or link the menu item to `{ name: 'surv-landing' }` |
| Bar on disease pages (Treatment and so on) | Pushes `{ name, params: { cancer } }` | Add an item named `surv-disease`; the parameter is also called `cancer`. Render the route inside the disease page frame (`meta.host === 'disease'`) |
| Treatment plan page | The chosen plan is `treatment.selectedBundleName`, for example `HOD-C-3` | Add the card "Prepare your patient for survivorship care" with `diseaseLink(globalSearch, selectedBundleName)`. Example: `src/host/TreatmentStub.vue` |
| Plan IDs | `HOD-A-1`, `MED-B-1`, `NBL-C-COG-4` and so on | Understood as they are. Where one ID covers several treatments, the page asks which was given |
| Disease shown in the header | Pages read `globalSearch.diagnosis`, not the address | `onDisease` keeps the store in step when a survivorship page is opened by a link |
| Stratum | See the next section | `site` |
| Sign-in | The guard sends people to `login` and **forgets the page they wanted**, so a plan link or QR code opened by someone who is signed out is lost | In the guard: `next({ name: 'login', query: { next: to.fullPath } })`, keep it through the Microsoft sign-in, and go there afterwards |
| Scrolling | The router goes to the top after every change of address | Nothing. The module puts the page back where it was |
| Browser storage | Some stores are kept with `pinia-plugin-persistedstate` | Nothing. The module's store has `persist: false`, because it holds treatment history |
| Bare HTML tags | ARIA styles `section`, `article`, `p`, `ol li` and `input.form-control` everywhere | Nothing. The prototype carries the same rules, and the module was compared element by element under ARIA's own stylesheet |
| Dialogs | Bootstrap modals | Nothing. The module uses the browser's own `<dialog>` and does not need Bootstrap's JavaScript |
| Print and Export menu | Prints the page | Works. The care plan also has its own PDF export |
| Releases | Content documents are versioned under `/r6.3.0/` and kept with Dexie | Optional: serve the files in `content/` as documents and pass them as `content` |

## Options of `createSurvivorship`

| Option | Use |
|---|---|
| `content` | The content documents, if they come from the JSON document service. Same shape as `content/index.js` collects |
| `site()` | What ARIA knows about the user's hospital. `ariaSite(stores)` builds it; see "The stratum of the hospital" |
| `planUrl(code)` | Only if plans get another kind of address, for example a random ID |
| `onDisease({ code, name, slug })` | Called when a disease page opens |
| `track(category, label)` | Usage counts: plan created, changed or exported; stratum changed. Never patient details |
| `repo`, `review` | GitHub comment links for the prototype. Leave out in production |
| `basePath` | Default `/care-book/survivorship` |
| `estimateExposures` | Reserved for a validated model that estimates a missing history. Not used yet |

## The stratum of the hospital

The Stratum dropdown behaves as it does in ARIA 6.3.0: it starts at the highest stratum whose resources are all available at the user's hospital, at Stratum A without a profile, and a change applies to the page at once without touching the hospital's profile.

| Step | ARIA 6.3.0 | This module |
|---|---|---|
| Resources of the hospital | `resources.resourcesProfile`, from `GET /api/user/v1/getSiteResourceProfile`; `GuestUserResources` for the guest site `0-001` | Read by `ariaSite` |
| Counts as available | `selectionTypeValueCode` A, M or Y | Same |
| Rule | Every ID in `resourceList` available; highest `strataCode` wins (SiteResources page) | `assignStratum` in `engine/site.js` |
| Result for treatment | `globalSearch.availableStrataForRes`, `[{ diseaseCode, strataCode }]` | Used to open a disease page at the hospital's stratum |

**To do in ARIA's data:** survivorship care needs its own row in the disease, stratum and resource map (`strataResMap`), because it depends on other resources than treatment does. The module uses that row as soon as it exists:

```json
{ "cancerTypeName": "Survivorship", "diseaseCode": "SURV", "stratumTable": [
  { "strataCode": "A", "resourceList": "" },
  { "strataCode": "B", "resourceList": "<ID of ultrasound>,<ID of X-ray>" } ] }
```

The proposed lists are in `content/strata.json`, with readable names in place of ARIA's resource IDs. Until the row exists, translate them there, or no hospital will get beyond Stratum A.

ARIA works out `availableStrataForRes` only when the user opens the Site Resources page. This module works out its own stratum from the profile, so it does not depend on that; the treatment stratum on disease pages does.

The prototype runs through the same connector: `src/host/site.js` has invented hospitals in ARIA's field names, and `#/site-settings` imitates the Site Resources page.

## Decide before production

1. **Plan links.** The plan is written into the link itself, after the `#`. Browsers do not send that part to a server, so it does not reach server logs. Analytics scripts on the page can read it: set Google and Adobe Analytics to report the address without the part after `#`. The link holds year of birth, sex, diagnosis and treatment, with no name; ask the privacy office whether that is acceptable. Families have no ARIA sign-in: give them the PDF, not the link.
2. **Clinical sign-off.** Every topic has `"reviewed": false`. Agree who may set it to true, and hide unreviewed topics in production.
3. **Resource strata.** Which resources define each survivorship stratum, and the lower-stratum alternatives, are placeholders.
4. **Draft guidelines.** Neuroblastoma and medulloblastoma doses come from the November 2026 drafts for the Steering Committee (`"status": "steering-committee-draft"`). Compare them again when the guidelines are published.
5. **Medical device rules.** The generator gives patient-specific recommendations. Ask regulatory affairs to look at it before release.

## Checks

`npm ci`, then `npm run check` runs the content check, the tests, the site build and the library build.
