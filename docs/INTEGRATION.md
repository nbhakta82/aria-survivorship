# Integration guide

For the ARIA development team. The module is a set of routes and components for the existing Vue app. It does not replace anything and needs no new service.

## What was matched to ARIA 6.3.0

Read from the public production bundle on 22 December 2026; ARIA's source code was not used, so check these first.

| Item | ARIA 6.3.0 | This module |
|---|---|---|
| Vue, Vue Router, Pinia | 3.5.47, 4.5.0, 3.0.4 | Same; left out of the library build |
| Bootstrap, Font Awesome | 5.3.3, 5 | Same, supplied by the host |
| Routes | `/care-book`, `/:cancer?/treatment-plan/:id?`, `meta.requiresAuth` | Under `/care-book/survivorship` and `/:cancer/survivorship/:planId?`; every route sets `meta.requiresAuth` |
| Content | JSON documents from `/api/jsondocs/v1/jsonfile`, kept in the browser with Dexie | Plain JSON files, one per document; can be passed in at start-up |
| Look | `#712d91`, `#491367`, `#e3d5e9`, St. Jude Sans | Same colours; all CSS is scoped under `.ag-surv`; the font is inherited from the host |

## Steps

Do this in ARIA's development environment, behind a feature flag. [HANDOFF.md](HANDOFF.md#5-work-packages) lists the same work as packages with a "done when" for each.

### 1. Copy the module

Take the newest [release](https://github.com/nbhakta82/aria-survivorship/releases). Copy `src/survivorship/` into ARIA's source, with `tests/` and `scripts/check-content.mjs`. Leave `src/host/` behind; it only imitates ARIA.

If ARIA is not built with Vite, use the library build instead: `npm run build:lib`, then import `dist-lib/survivorship.js` and `dist-lib/survivorship.css`.

### 2. Add two packages

```sh
npm install --save-exact pdf-lib@1.17.1 qrcode-generator@2.0.4
```

### 3. Register it

The three stores are the ones with the IDs `__ariaguide_production_resources`, `_siteInfo` and `_globalSearch`; use the names they have in ARIA's source. `logEvent` stands for ARIA's own event logger, called there as `('event', category, label)`.

```js
// main.js. With the flag off, nothing of the module is downloaded, neither code, content nor CSS.
async function start() {
  let survivorship = null
  if (SURVIVORSHIP_ON) {
    const { createSurvivorship, ariaSite, syncDisease } = await import('./survivorship')
    survivorship = createSurvivorship({
      site: () => ariaSite({ resources: useResources(), siteInfo: useSiteInfo(), globalSearch: useGlobalSearch() }, { profile: '/site-settings' }),
      onDisease: (disease) => syncDisease(useGlobalSearch())(disease),
      track: (category, label) => logEvent('event', category, label)
    })
  }
  const router = createRouter({
    history,
    routes: [...ariaRoutes, ...(survivorship?.routes ?? [])]
  })
  app.use(pinia).use(router) // in this order: Pinia, router, module
  if (survivorship) app.use(survivorship).provide('survivorshipContent', survivorship.content)
  app.mount('#app')
}
start()
```

- The stores are read when a page needs them, not when this code runs, so Pinia only has to be installed before the first page opens.
- In ARIA's own pages, import the link helpers from **`./survivorship/aria/links.js`**, never from `./survivorship`: that would download the whole module (690 kB) on ARIA's first page, even with the flag off. Show the links only when the flag is on.
- If ARIA's router is created in a file of its own, use `router.addRoute(route)` for each of `survivorship.routes` before `app.use(router)`.
- Installing the module adds one passive `wheel` listener to the document. It only takes the focus off a number field inside `.ag-surv`, so that scrolling does not change a year.
- `profile` is the address of the page where a hospital sets its resources. The page links to it beside the stratum.
- `/:cancer/survivorship/:planId?` has a fixed second part and does not collide with `/:cancer?/treatment-plan/:id?`.
- If the content comes from ARIA's document service, load it first (`const documents = await loadThem()`) and pass it as `content`. It cannot be added later.

**Check:** sign in and open `/care-book/survivorship`.

### 4. Connect the places in the table below

Menu, disease page bar, treatment plan card and stratum. Then compare the IDs of ARIA's treatment plans with ours:

| Cancer | Plan IDs |
|---|---|
| Hodgkin lymphoma, osteosarcoma, medulloblastoma, neuroblastoma | ARIA's IDs are known. 13 alternative treatments (`HOD-ALT-...`, `OST-ALT-APIAI`, `OST-A-noGCSF`) exist only here |
| Low-grade glioma | **18 of ARIA's IDs are not linked yet**: `LGG-A-2`; `LGG-B-1`, `-1P`, `-2P`, `-4`, `-5`, `-SP`; `LGG-C-1`, `-1P`, `-2`, `-2P`, `-3`, `-4`, `-5`, `-N`, `-NP`, `-S`, `-SP` |
| Unilateral retinoblastoma | 4 are not linked yet: `RBU-B-21`, `RBU-B-31`, `RBU-C-21`, `RBU-C-31` |
| Acute lymphoblastic leukemia | No ID was found in ARIA's public bundle; all 17 names were made up here. **Please send us ARIA's IDs** |

To link one, a clinical expert adds the ID to `ariaPlanIds` of the right treatment in `src/survivorship/content/regimens/`. Until then the page says that the plan is not linked and shows no doses.

### 5. Set security and privacy

Work through the [checklist](../SECURITY.md#checklist-before-production). In the code: do not pass `repo` or `review`. The plan is read only from the part of the address after `#`, which browsers do not send to servers; keep it so.

### 6. Remove the prototype wording

After clinical sign-off:

| Where, in `src/survivorship/` | What |
|---|---|
| `pdf/layout.js` | `DISCLAIMER` ("Prototype for testing. Not for clinical use..."), author, subject, creator, and the data source line |
| `pdf/template.js` | Author |
| `context.js` | The explanation of the "Placeholder" tag, when no placeholders are left |
| `content/` | `"reviewed": true` where approved; `openQuestions` and `questions` when answered |
| `views/DiseaseSurvivorshipView.vue` | The line about names made up for the prototype |

`grep -rniE "prototype|placeholder|not for clinical" src/survivorship` and `grep -rlE '"reviewed": false|openQuestions' src/survivorship/content` find them.

### 7. Add what ARIA's page frame lacks

The stand-in site has a skip link, a page language, page titles and a focus rule. They stay behind with `src/host/`, and ARIA 6.3.0 has none of them. See [ACCESSIBILITY.md](ACCESSIBILITY.md#what-aria-must-supply).

### 8. Test

Run ARIA's own tests, then `npm run check:content`, the tests that came with the module, and the [acceptance test](TESTING.md#acceptance-test-in-aria).

## Every place where the module touches ARIA

Each row was checked against the 6.3.0 bundle. `tests/integration.test.js` runs the module inside a copy of ARIA's routes, sign-in guard, scrolling and stores.

| Place in ARIA | What is there now | What to do |
|---|---|---|
| Care Book menu, Survivorship | Sets the tab `Survivorship`; `CareBook.vue` lists `masterSurvivorshipList` (care book documents with `tabCode` `SURV`) and calls `navToSurvivorshipPage(itemName, isDataAvailable)`, **which is not defined** | Define it: `router.push(survivorshipLink(itemName, inject('survivorshipContent')))`, with `inject` called in `setup`. Or link the menu item to `{ name: 'surv-landing' }` |
| Bar on disease pages (Treatment and so on) | Pushes `{ name, params: { cancer } }` | Add an item named `surv-disease`; the parameter is also called `cancer`. Render the route inside the disease page frame (`meta.host === 'disease'`) |
| Treatment plan page | The chosen plan is `treatment.selectedBundleName`, for example `HOD-C-3` | Add the card "Prepare your patient for survivorship care" with `diseaseLink(globalSearch, selectedBundleName)`. Example: `src/host/TreatmentStub.vue` |
| Plan IDs | `HOD-A-1`, `MED-B-1`, `NBL-C-COG-4` and so on | Understood as they are. Where one ID covers several treatments, the page asks which was given. An ID that is not linked yet shows a message, never another plan (step 4) |
| Disease shown in the header | Pages read `globalSearch.diagnosis`, not the address | `onDisease` keeps the store in step when a survivorship page is opened by a link |
| Stratum | See the next section | `site` |
| Sign-in | The guard sends people to `login` and **forgets the page they wanted**, so a plan link or QR code opened by someone who is signed out is lost | In the guard: `sessionStorage.setItem('afterSignIn', to.fullPath)`, then go to `login`. After the Microsoft sign-in, read it, delete it, and `router.replace` to it. Delete it also when the user goes elsewhere or after 10 minutes: a plan link holds health data, and this copy would otherwise stay until the tab is closed. **Do not put it in the address of the login page** (`?next=...`): that part of an address reaches servers |
| Scrolling | The router goes to the top after every change of address | Nothing. The module puts the page back where it was |
| Browser storage | Some stores are kept with `pinia-plugin-persistedstate` | Nothing. The module's store has `persist: false`, because it holds treatment history |
| Bare HTML tags | ARIA styles `section`, `article`, `p`, `ol li` and `input.form-control` everywhere | Nothing. The prototype carries the same rules, and the module was compared element by element under ARIA's own stylesheet |
| Dialogs | Bootstrap modals | Nothing. The module uses the browser's own `<dialog>` and does not need Bootstrap's JavaScript |
| Router | One error handler for pages that cannot be loaded | Nothing. `app.use(survivorship)` also adds `beforeEach`, `afterEach` and `onError` to ARIA's router, to say "Loading" or "could not be loaded" on the module's own pages |
| Print and Export menu | Prints the page | Works. The care plan also has its own PDF export |
| Releases | Content documents are versioned under `/r6.3.0/` and kept with Dexie | Optional: serve the files in `content/` as documents and pass them as `content`. Then also remove the bundled content from `index.js`, or it is still downloaded |

## The fields that are read from ARIA's stores

| Store | Read | Changed |
|---|---|---|
| `..._resources` | `siteGlobalId`, `resourcesProfile[]` (`siteGlobalId`, `resourceId`, `selectionTypeValueCode`), `GuestUserResources.resources[]`, `strataResMap[]` (`diseaseCode`, `stratumTable[]` or `diseaseSubCodes[].stratumTable[]`, each with `strataCode` and `resourceList`) | |
| `..._siteInfo` | `selectedSiteInfo.siteGlobalId`, `selectedSiteInfo.sitePreferredName` | |
| `..._globalSearch` | `availableStrataForRes[]` (`diseaseCode`, `strataCode`), `diagnosis`, `diagnosisUrl` | `setDiagnosis(code)`, `setDiagnosisName(name)`, `setDiagnosisURL(slug)` |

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

## Before production

The open decisions are in [HANDOFF.md, release gates](HANDOFF.md#6-release-gates); the security work is in [SECURITY.md](../SECURITY.md).
