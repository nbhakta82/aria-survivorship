// Runs the module inside a small copy of ARIA 6.3.0: its routes, sign-in guard, scrolling and store fields, read from the live site.
import { createApp, h, nextTick, reactive } from 'vue'
import { createPinia } from 'pinia'
import { createRouter, createWebHistory, RouterView } from 'vue-router'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import { createSurvivorship, reloadIfOutdated, ariaSite, diseaseLink, encodePlan, emptyHistory, survivorshipLink, syncDisease } from '../src/survivorship/index.js'

const Page = { render: () => h('p', 'ARIA page') }
const ARIA_ROUTES = [
  ['/', 'home'], ['/login', 'login'], ['/auth', 'auth'], ['/register', 'registration'], ['/account-settings', 'account-settings'], ['/site-settings', 'site-settings'],
  ['/:cancer?/overview', 'overview'], ['/faq', 'FAQ'], ['/about', 'About'], ['/user-guides', 'user-guide'], ['/contact', 'contact-and-support'], ['/release-notes', 'ReleaseNotes'],
  ['/terms-of-use', 'terms-of-use'], ['/care-book', 'care-book'], ['/care-book/supportive-care', 'supportive-care-preview'], ['/care-book/palliative-care', 'palliative-care-preview'],
  ['/care-tools', 'headerCalculator'], ['/care-tools/:calculator', 'calculators'], ['/library', 'library'], ['/:diseaseType?/surgery-details', 'surgery-details'],
  ['/:diseaseType?/radiotherapy-details', 'radiotherapy-details'], ['/:cancer?/pre-evaluations/:id?', 'pre-evaluations'], ['/:cancer?/staging-risk', 'staging-risk'], ['/:cancer?/treatment-plan/:id?', 'treatment-plan']
].map(([path, name]) => ({ path, name, component: Page }))

let aria
async function start(at) {
  document.body.innerHTML = '<div id="app"></div>'
  const user = { isLoggedIn: true }
  const globalSearch = reactive({ diagnosis: '', diagnosisName: '', diagnosisUrl: '', availableStrataForRes: [{ diseaseCode: 'HOD', strataCode: 'C' }], setDiagnosis(v) { this.diagnosis = v }, setDiagnosisName(v) { this.diagnosisName = v }, setDiagnosisURL(v) { this.diagnosisUrl = v } })
  const stores = { globalSearch, siteInfo: reactive({ selectedSiteInfo: { sitePreferredName: 'Test Hospital', siteGlobalId: '1-1' } }), resources: reactive({ siteGlobalId: '1-1', strataResMap: [], GuestUserResources: [], resourcesProfile: ['ultrasound', 'xray'].map((resourceId) => ({ siteGlobalId: '1-1', resourceId, selectionTypeValueCode: 'A' })) }) }
  const track = vi.fn()
  const module = createSurvivorship({ site: () => ariaSite(stores), onDisease: syncDisease(globalSearch), track })
  const router = createRouter({ history: createWebHistory(), routes: [...ARIA_ROUTES, ...module.routes], scrollBehavior: (to) => (to.hash ? { el: to.hash } : { left: 0, top: 0 }) })
  router.beforeEach((to, _from, next) => (to.matched.some((r) => r.meta.requiresAuth) && !user.isLoggedIn ? next({ name: 'login' }) : next()))
  const app = createApp({ render: () => h(RouterView) }).use(createPinia()).use(router).use(module)
  await router.push(at)
  app.mount('#app')
  await vi.waitFor(() => expect(document.querySelector('h1, h2')).toBeTruthy(), { timeout: 15000 })
  aria = { app, router, module, stores, user, track }
  return aria
}
const settle = async () => { await nextTick(); await new Promise((r) => setTimeout(r, 60)) }

beforeEach(() => {
  aria?.app.unmount()
  window.scrollTo = vi.fn((to) => { window.scrollY = to.top })
  window.scrollY = 0
})

describe('inside ARIA', () => {
  test('no address or name collides, and every page asks for sign-in', async () => {
    const { module, router, user } = await start('/care-book/survivorship')
    const names = ARIA_ROUTES.map((r) => r.name)
    expect(module.routes.filter((r) => names.includes(r.name) || !r.meta.requiresAuth)).toEqual([])
    for (const r of ARIA_ROUTES) expect(router.resolve({ name: r.name, params: { calculator: 'bsa' } }).name).toBe(r.name)
    for (const r of ARIA_ROUTES) expect(router.resolve(r.path.replace(':cancer?', 'hodgkin-lymphoma').replace(':diseaseType?', 'hodgkin-lymphoma').replace(':calculator', 'bsa').replace('/:id?', '')).name).toBe(r.name)
    user.isLoggedIn = false
    await router.push('/care-book/survivorship/care-plan/new')
    expect(router.currentRoute.value.name).toBe('login')
  })

  test('the disease page starts at the stratum of the hospital and tells ARIA which disease is open', async () => {
    const { router, stores } = await start('/hodgkin-lymphoma/survivorship')
    expect(document.querySelector('#d-s').value).toBe('C')
    expect(stores.globalSearch.diagnosis).toBe('HOD')
    expect(router.resolve(diseaseLink(stores.globalSearch, 'HOD-C-3')).path).toBe('/hodgkin-lymphoma/survivorship/HOD-C-3')
  })

  test('doses carried over from a disease page are not reported as an earlier patient\'s answers', async () => {
    const { router } = await start('/hodgkin-lymphoma/survivorship/HOD-C-3')
    ;[...document.querySelectorAll('button')].find((b) => b.textContent.includes('Generate a survivorship care plan')).click()
    await vi.waitFor(() => expect(router.currentRoute.value.name).toBe('surv-generator'), { timeout: 15000 })
    await settle()
    expect(document.body.textContent).not.toContain('The form already holds answers')
    // Coming back later, the answers are old, and it says so
    await router.push('/hodgkin-lymphoma/survivorship/HOD-C-3')
    await settle()
    await router.push({ name: 'surv-generator' })
    await settle()
    expect(document.body.textContent).toContain('The form already holds answers')
  })

  test('a plan ID that ARIA uses for several treatments opens, and the treatment can be chosen', async () => {
    await start('/medulloblastoma/survivorship/MED-B-1')
    expect(document.querySelector('#d-p').value).toBe('MED-B-1')
    const given = document.querySelector('#d-g'); given.value = 'MED-B-AR-A9961A'; given.dispatchEvent(new Event('change'))
    await settle()
    expect(document.querySelector('aside').textContent).toMatch(/Lomustine \(CCNU\)600/)
    expect(document.querySelector('#d-p').value).toBe('MED-B-1')
  })

  test('a plan of ARIA that is not linked yet shows no doses of another plan', async () => {
    const { router } = await start('/low-grade-glioma/survivorship/LGG-C-2')
    expect(document.querySelector('[role=alert]').textContent).toContain('LGG-C-2 is not linked')
    expect(document.querySelectorAll('.s-dose, .s-table')).toHaveLength(0)
    const given = document.querySelector('#d-any'); given.value = 'LGG-P-CARBO'; given.dispatchEvent(new Event('change'))
    await settle()
    expect(router.currentRoute.value.params.planId).toBe('LGG-P-CARBO')
    expect(document.querySelector('.s-dose').textContent).toContain('Carboplatin')
    await router.push('/osteosarcoma/survivorship/HOD-C-3'); await settle() // a plan of another cancer
    expect(document.querySelector('[role=alert]').textContent).toContain('HOD-C-3 is not linked')
  })

  test('a choice does not throw the user to the top of the page', async () => {
    await start('/hodgkin-lymphoma/survivorship')
    window.scrollY = 600
    const select = document.querySelector('#d-s'); select.value = 'A'; select.dispatchEvent(new Event('change'))
    await settle()
    expect(window.location.pathname).toMatch(/HOD-A/)
    expect(window.scrollY).toBe(600)
  })

  test('the hospital decides the stratum of a new plan; a change stays with the patient and is counted', async () => {
    const { stores, track } = await start('/care-book/survivorship/care-plan/new')
    expect(document.querySelector('#stratum').value).toBe('B')
    const select = document.querySelector('#stratum'); select.value = 'D'; select.dispatchEvent(new Event('change'))
    await settle()
    expect(document.body.textContent).toContain('Changed for this patient')
    expect(stores.resources.resourcesProfile).toHaveLength(2)
    expect(track).toHaveBeenCalledWith('Stratum', 'Stratum D')
  })

  test('missing answers are listed at the button and can be left as not known in one click', async () => {
    const { router } = await start('/care-book/survivorship/care-plan/new')
    const press = (text) => [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === text).click()
    press('See your plan'); await settle()
    const box = document.querySelector('[role=alert]')
    expect(box.textContent).toContain('10 answers are still needed')
    expect(document.activeElement).toBe(box)
    const set = (id, v) => { const e = document.querySelector(id); e.value = v; e.dispatchEvent(new Event(e.tagName === 'SELECT' ? 'change' : 'input')) }
    set('#sex', 'female'); set('#yob', '2010'); await settle()
    press('Mark as not known and see the plan')
    await vi.waitFor(() => expect(router.currentRoute.value.name).toBe('surv-plan'), { timeout: 15000 })
    await vi.waitFor(() => expect(document.body.textContent).toContain('Survivorship care plan'), { timeout: 15000 })
  })

  test('a form that still holds an earlier patient says so, and clearing it empties the years tests were done', async () => {
    const { router } = await start('/care-book/survivorship/care-plan/new')
    expect(document.querySelector('.s-note.warn')).toBeNull()
    const history = { ...emptyHistory(), sex: 'female', yob: 2007, lastDone: { echo: 2025 } }
    await router.push({ name: 'surv-plan', hash: `#p=${encodePlan(history)}` })
    await router.push({ name: 'surv-generator', hash: `#p=${encodePlan(history)}` })
    await settle()
    await router.push({ name: 'surv-plan-intro' })
    await router.push({ name: 'surv-generator' })
    await settle()
    const note = document.querySelector('.s-note.warn')
    expect(note.textContent).toMatch(/born 2007.*when tests were last done/s)
    note.querySelector('button').click()
    await settle()
    expect(document.querySelector('.s-note.warn')).toBeNull()
    expect(document.querySelector('#yob').value).toBe('')
  })

  test('a PDF with a visit note cannot be made without a visit year', async () => {
    const history = { ...emptyHistory(), sex: 'female', yob: 2007, chemo: { status: 'no', agents: {} }, rt: { status: 'no', sites: [], end: null } }
    await start({ name: 'surv-plan', hash: `#p=${encodePlan(history)}` })
    await vi.waitFor(() => expect(document.querySelector('[role=tab]')).toBeTruthy(), { timeout: 15000 })
    const button = (text) => [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === text)
    button('Export or print').click()
    await settle()
    const year = document.querySelector('dialog input[id^=y-]:checked')
    year.click()
    await settle()
    expect(button('Download PDF').disabled).toBe(true)
    expect(document.querySelector('dialog [role=alert]').textContent).toContain('Choose at least one visit year')
    year.click()
    await settle()
    expect(button('Download PDF').disabled).toBe(false)
  })

  test('adding one offered radiation field keeps the question about the others', async () => {
    await start('/care-book/survivorship/care-plan/new')
    const select = document.querySelector('#plan-id')
    select.value = 'HOD-C-3'; select.dispatchEvent(new Event('change'))
    await settle()
    const offered = () => [...document.querySelectorAll('.s-note.warn button')].filter((b) => b.textContent.startsWith('Add '))
    const before = offered().length
    expect(before).toBeGreaterThan(1)
    offered()[0].click()
    await settle()
    expect(offered()).toHaveLength(before - 1)
  })

  test('unticking "No radiation" never brings back the doses of a plan chosen before', async () => {
    await start('/care-book/survivorship/care-plan/new')
    const select = document.querySelector('#plan-id')
    const choose = async (id) => { select.value = id; select.dispatchEvent(new Event('change')); await settle() }
    await choose('HOD-C-3')
    ;[...document.querySelectorAll('.s-note.warn button')].find((b) => b.textContent.startsWith('Add ')).click()
    await settle()
    const fields = () => document.querySelectorAll('input[id^=rt-]:not([type=checkbox]):not(#rt-end)').length
    expect(fields()).toBeGreaterThan(0)
    document.querySelector('#rt-none').click()
    await settle()
    await choose('HOD-A-2')
    const none = document.querySelector('#rt-none')
    if (!none.checked) { none.click(); await settle() }
    none.click()
    await settle()
    expect(fields()).toBe(0)
  })

  test('a "last done" year that cannot be one is refused and keeps the saved year', async () => {
    const history = { ...emptyHistory(), sex: 'female', yob: 2007, diagnosis: 'HOD', yod: 2019, eot: 2020, chemo: { status: 'yes', agents: { doxorubicin: { dose: 300 } } }, rt: { status: 'no', sites: [], end: null }, lastDone: { echo: 2024 } }
    const { router } = await start({ name: 'surv-plan', hash: `#p=${encodePlan(history)}`, query: { tab: 'overview' } })
    await vi.waitFor(() => expect(document.querySelector('[data-test=echo] button.name')).toBeTruthy(), { timeout: 15000 })
    document.querySelector('[data-test=echo] button.name').click()
    await settle()
    const link = router.currentRoute.value.fullPath
    const field = document.querySelector('#last-echo')
    expect(field.value).toBe('2024')
    field.value = '2099'; field.dispatchEvent(new Event('change'))
    await settle()
    expect(router.currentRoute.value.fullPath).toBe(link)
    expect(field.value).toBe('2024')
    expect(document.querySelector('.wrong').textContent).toContain('Not saved')
  })

  test('unticking "No chemotherapy" gives the drugs back', async () => {
    await start('/care-book/survivorship/care-plan/new')
    const select = document.querySelector('#plan-id')
    select.value = 'HOD-C-3'; select.dispatchEvent(new Event('change'))
    await settle()
    const doses = () => document.querySelectorAll('#chemo input[id^=chemo-]:not([type=checkbox])').length
    const before = doses()
    expect(before).toBeGreaterThan(0)
    document.querySelector('#chemo-none').click()
    await settle()
    expect(doses()).toBe(0)
    document.querySelector('#chemo-none').click()
    await settle()
    expect(doses()).toBe(before)
  })

  test('"Answer now" opens the step of the form that holds the missing answer and names it', async () => {
    const history = { ...emptyHistory(), sex: 'female', yob: 2012, diagnosis: 'HOD', yod: 2020, eot: 2021, chemo: { status: 'yes', agents: { doxorubicin: { dose: 200 } } }, rt: { status: 'no', sites: [], end: null }, surgery: { status: 'no', items: {} }, hct: { status: 'unknown', type: null }, conditions: { status: 'no', items: {} } }
    await start({ name: 'surv-plan', hash: `#p=${encodePlan(history)}` })
    await vi.waitFor(() => expect([...document.querySelectorAll('a')].some((a) => a.textContent.trim() === 'Answer now')).toBe(true), { timeout: 15000 })
    ;[...document.querySelectorAll('a')].find((a) => a.textContent.trim() === 'Answer now').click()
    await vi.waitFor(() => expect(document.body.textContent).toContain('The plan is waiting for'), { timeout: 15000 })
    expect(document.querySelector('[data-step=treatment]').style.display).not.toBe('none')
    expect(document.querySelector('[data-step=patient]').style.display).toBe('none')
  })

  test('a page left open during an update loads the new version and goes on, once', () => {
    const store = {}
    const page = { sessionStorage: { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v } }, history: { state: {}, replaceState: vi.fn() }, location: { reload: vi.fn() }, alert: vi.fn() }
    const gone = new TypeError('Importing a module script failed.')
    reloadIfOutdated(gone, { fullPath: '/x#p=abc', href: '/x#p=abc' }, null, page)
    expect(page.history.replaceState).toHaveBeenCalledWith({}, '', '/x#p=abc')
    reloadIfOutdated(gone, { fullPath: '/x' }, null, page)
    expect(page.location.reload).toHaveBeenCalledTimes(1)
    expect(page.alert).toHaveBeenCalled()
    reloadIfOutdated(new Error('other'), { fullPath: '/x' }, null, page)
    expect(page.location.reload).toHaveBeenCalledTimes(1)
  })

  test('the treatment history is never in the part of the address that a server receives, nor in browser storage', async () => {
    const code = encodePlan({ ...emptyHistory(2026), sex: 'female', yob: 2010, chemo: { status: 'yes', agents: { doxorubicin: { dose: 300 } } } })
    await start(`/care-book/survivorship/care-plan/view#p=${code}`)
    await settle()
    expect(window.location.search).not.toContain(code.slice(0, 20))
    expect(window.location.hash).toContain(code)
    document.querySelector('#tab-overview').click()
    await settle()
    expect(window.location.search).toContain('tab=overview')
    expect(window.location.hash).toContain(code)
    expect(JSON.stringify({ ...window.localStorage, ...window.sessionStorage })).not.toContain('doxorubicin')
    await aria.router.push(`/care-book/survivorship/care-plan/view?p=${code}`); await settle() // servers see this part, so it is not read
    expect(document.body.textContent).not.toContain('300 mg')
  })

  test("the entries of ARIA's Survivorship menu find their topic", async () => {
    const { module } = await start('/care-book/survivorship')
    expect(survivorshipLink('Cardiomyopathy', module.content).params.topic).toBe('cardiomyopathy')
    expect(survivorshipLink('Low bone mineral density', module.content).params.topic).toBe('bone-mineral-density')
    expect(survivorshipLink('Something new', module.content).name).toBe('surv-landing')
  })
})
