// Does a change of the screens still show a clinician the same facts? Builds the approved version and this one, drives
// both in a hidden browser over invented survivors, and lists every difference.
//   npm run screens:compare                      compare with origin/main
//   npm run screens:compare -- --base v0.2.0     compare with another version
//   ... --sample 40                              a quick look at 40 survivors instead of all
// Compared: the care plan as it would print (visit, overview, risks), every disease page with every optional field ticked,
// every filter of the late effects list, and the plan link that the same answers give.
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, symlinkSync } from 'node:fs'
import http from 'node:http'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, extname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import { buildContent } from '../src/survivorship/content/build.js'
import { applyRegimen, emptyHistory } from '../src/survivorship/engine/history.js'
import { encodePlan } from '../src/survivorship/engine/codec.js'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const arg = (name, fallback) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : fallback }
const base = arg('--base', 'origin/main')
const sample = Number(arg('--sample', 0))

const content = (() => {
  const dir = join(ROOT, 'src/survivorship/content')
  const read = (f) => JSON.parse(readFileSync(join(dir, f), 'utf8'))
  const all = (folder) => readdirSync(join(dir, folder)).filter((f) => f.endsWith('.json')).sort().map((f) => read(`${folder}/${f}`))
  return buildContent({
    exposures: read('exposures.json'), tests: read('tests.json'), systems: read('organ-systems.json'), diagnoses: read('diagnoses.json'), riskLevels: read('risk-levels.json'),
    strata: read('strata.json'), providers: read('providers.json'), pending: read('pending-topics.json'), visit: read('visit.json'), learn: read('learn.json'), resources: read('resources.json'),
    topics: all('late-effects'), regimenSets: all('regimens')
  })
})()

/* One woman and one man for every treatment plan, then single exposures, ages and missing answers */
const NO = { status: 'no', items: [] }
const now = new Date().getFullYear()
const person = (sex, more = {}) => ({ ...emptyHistory(now), sex, yob: now - 18, yod: now - 10, eot: now - 8, ...more })
const patients = []
for (const set of content.regimenSets) for (const regimen of set.regimens) for (const sex of ['female', 'male']) {
  const { history } = applyRegimen(person(sex), set, regimen)
  if (history.rt.status === null) history.rt = { status: 'no', sites: [], end: null }
  history.conditions = NO
  patients.push([`${regimen.id}, ${sex}`, history])
}
const plain = (sex, more) => person(sex, { diagnosis: 'HOD', chemo: { status: 'no', agents: {} }, rt: { status: 'no', sites: [], end: null }, surgery: NO, hct: { status: 'no', type: null }, conditions: NO, ...more })
for (const agent of content.exposures.agents) for (const dose of [100, 250, 10000]) patients.push([`${agent.name} ${dose}`, plain('female', { chemo: { status: 'yes', agents: { [agent.id]: { dose } } } })])
for (const site of content.exposures.radiationSites) for (const dose of [10, 15, 30]) for (const sex of ['female', 'male']) patients.push([`${site.name} ${dose} Gy, ${sex}`, plain(sex, { rt: { status: 'yes', sites: [{ site: site.id, dose }], end: null } })])
for (const s of content.exposures.surgeries) patients.push([s.name, plain('male', { surgery: { status: 'yes', items: [s.id] } })])
for (const x of content.exposures.conditions) patients.push([x.name, plain('female', { conditions: { status: 'yes', items: [x.id] } })])
const heavy = plain('female', { chemo: { status: 'yes', agents: { doxorubicin: { dose: 300 }, cyclophosphamide: { dose: 9000 } } }, rt: { status: 'yes', sites: [{ site: 'chest', dose: 30 }], end: null } })
patients.push(
  ['Transplant', plain('female', { hct: { status: 'yes', type: 'allogeneic' } })],
  ['Nothing known', { ...emptyHistory(now), sex: 'female', yob: now - 18 }],
  ['Doses not known', plain('male', { chemo: { status: 'yes', agents: { doxorubicin: { dose: null }, cisplatin: { dose: null } } }, rt: { status: 'yes', sites: [{ site: 'chest', dose: null }], end: null } })],
  ['Young child', { ...heavy, yob: now - 6, yod: now - 4, eot: now - 3 }],
  ['Older adult', { ...heavy, yob: now - 45, yod: now - 35, eot: now - 34 }],
  ['Pregnant this year', { ...heavy, yob: now - 25, mods: { [now]: { pregnant: true } } }],
  ['Tests recorded as done', { ...heavy, lastDone: { echo: now - 1, breast_imaging: now - 1 } }]
)

/* The libraries may lie in a folder above this one, as they do for a work folder under .worktrees/ */
const vite = dirname(createRequire(import.meta.url).resolve('vite/package.json'))
const modules = dirname(vite)
const temp = mkdtempSync(join(tmpdir(), 'aria-screens-'))
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' }
async function serve(dist) {
  const server = http.createServer((request, response) => {
    let file = join(dist, decodeURIComponent(request.url.split('?')[0]))
    if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html')
    if (!file.startsWith(dist) || !existsSync(file)) return response.writeHead(404).end()
    response.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream' }).end(readFileSync(file))
  })
  await new Promise((ready) => server.listen(0, '127.0.0.1', ready))
  return { url: `http://127.0.0.1:${server.address().port}/`, close: () => server.close() }
}
function build(dir, out) {
  execFileSync(process.execPath, [join(vite, 'bin/vite.js'), 'build', '--outDir', out, '--emptyOutDir', '--logLevel', 'error'], { cwd: dir, stdio: 'inherit' })
}

/* When every word of the approved version is still there in the same order, the words that were added; otherwise null */
function onlyAdds(was, is) {
  if (typeof was !== 'string' || typeof is !== 'string') return null
  const a = was.split(' '), b = is.split(' '), added = []
  let i = 0
  for (const word of b) if (word === a[i]) i++; else added.push(word)
  return i === a.length ? added.join(' ') : null
}

const failures = []
const counts = {}
function same(kind, name, was, is) {
  counts[kind] = (counts[kind] || 0) + 1
  const a = JSON.stringify(was), b = JSON.stringify(is)
  if (a === b) return
  let i = 0
  while (a[i] === b[i]) i++
  failures.push({ kind, name, added: onlyAdds(was, is), was: a.slice(Math.max(0, i - 80), i + 200), is: b.slice(Math.max(0, i - 80), i + 200) })
}

let browser, sites = []
try {
  const old = join(temp, 'old')
  mkdirSync(old)
  const from = execFileSync('git', ['merge-base', base, 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).trim()
  execFileSync('tar', ['-x', '-C', old], { input: execFileSync('git', ['archive', from], { cwd: ROOT, maxBuffer: 1e9 }) })
  symlinkSync(modules, join(old, 'node_modules'))
  build(old, join(temp, 'was'))
  build(ROOT, join(temp, 'is'))
  sites = [await serve(join(temp, 'was')), await serve(join(temp, 'is'))]
  browser = await chromium.launch()

  const pair = async () => Promise.all(sites.map(async (site) => {
    const page = await (await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' })).newPage()
    page.setDefaultTimeout(90000)
    page.on('pageerror', (e) => failures.push({ kind: 'page error', name: site.url, was: '', is: e.message }))
    await page.goto(`${site.url}#/care-book/survivorship`)
    await page.locator('main h1').waitFor()
    return page
  }))
  /* Moves inside the loaded site, by way of another page, so that every screen is drawn anew */
  const move = async (page, path) => {
    await page.evaluate(() => { location.hash = '#/care-book/survivorship' })
    await page.locator('main h1').first().waitFor()
    await page.evaluate((p) => { location.hash = p }, path)
    await page.waitForTimeout(40)
  }
  const paper = async (page) => {
    await page.emulateMedia({ media: 'print' })
    const text = await page.evaluate(() => {
      window.dispatchEvent(new Event('beforeprint'))
      const skip = [...document.querySelectorAll('.stepper')]
      skip.forEach((e) => { e.hidden = true; e.style.display = 'none' })
      const words = document.querySelector('main .ag-surv').innerText
      skip.forEach((e) => { e.hidden = false; e.style.display = '' })
      window.dispatchEvent(new Event('afterprint'))
      return words
    })
    await page.emulateMedia({ media: 'screen' })
    return text.replace(/\s+/g, ' ').trim()
  }

  async function plans(list) {
    const [a, b] = await pair()
    for (const [name, history] of list) for (const tab of ['visit', 'overview', 'risks']) {
      const path = `#/care-book/survivorship/care-plan/view?tab=${tab}#p=${encodePlan(history)}`
      for (const page of [a, b]) { await move(page, path); await page.locator(`#tab-${tab}[aria-selected=true]`).waitFor() }
      same(`printed ${tab}`, name, await paper(a), await paper(b))
    }
  }

  async function disease() {
    const [a, b] = await pair()
    const facts = (page) => page.evaluate(() => {
      const root = document.querySelector('main .ag-surv')
      const t = (e) => e.textContent.replace(/\s+/g, ' ').trim()
      return { doses: [...root.querySelectorAll('.s-dose')].map(t), fields: [...root.querySelectorAll('aside .form-check')].map(t), schedule: [...root.querySelectorAll('[aria-label="Surveillance schedule"] tr')].map(t), sources: [...root.querySelectorAll('details')].map(t) }
    })
    for (const set of content.regimenSets) for (const r of set.regimens) {
      for (const page of [a, b]) await move(page, `#/${set.slug}/survivorship/${r.id}`)
      same('disease page', r.id, await facts(a), await facts(b))
      const boxes = await a.locator('aside .form-check input').count()
      if (!boxes) continue
      for (const page of [a, b]) for (let i = 0; i < boxes; i++) await page.locator('aside .form-check input').nth(i).evaluate((e) => { if (!e.checked) e.click() })
      same('disease page, all optional radiation', r.id, await facts(a), await facts(b))
    }
  }

  async function late() {
    const [a, b] = await pair()
    const listed = (page) => page.evaluate(() => [...document.querySelectorAll('[data-kind]')].map((e) => `${e.dataset.kind}: ${e.textContent.replace(/\s+/g, ' ').trim()}`))
    const x = content.exposures
    for (const token of [...x.radiationSites.map((s) => `site:${s.id}`), ...x.agents.map((s) => `agent:${s.id}`), ...x.surgeries.map((s) => `surgery:${s.id}`), 'hct', 'any', '', 'site:chest,agent:cisplatin']) {
      for (const page of [a, b]) await move(page, `#/care-book/survivorship/late-effects?f=${token}`)
      same('late effects filter', token || 'none', await listed(a), await listed(b))
    }
  }

  /* A field may be on a later step of the form: open steps until it shows */
  async function reach(page, selector) {
    const field = page.locator(selector)
    const steps = page.locator('main nav button')
    for (let i = 0; !(await field.isVisible()) && i < await steps.count(); i++) await steps.nth(i).click()
    return field
  }
  async function link(page, id) {
    await move(page, '#/care-book/survivorship/care-plan/new')
    await page.locator('#plan-id').waitFor({ state: 'attached' })
    await page.getByRole('button', { name: 'Clear the form' }).last().click()
    await (await reach(page, '#plan-id')).selectOption(id)
    await (await reach(page, '#sex')).selectOption('female')
    for (const [field, year] of [['#yob', now - 18], ['#yod', now - 10], ['#eot', now - 8]]) await (await reach(page, field)).fill(String(year))
    const addOn = page.locator('.btn-sm').filter({ hasText: /^No$/ })
    while (await addOn.count()) await (await reach(page, '#add-ons')).locator('.btn-sm', { hasText: /^No$/ }).first().click()
    await (await reach(page, '#conditions-none')).check()
    await page.getByRole('button', { name: 'See your plan' }).click()
    const skip = page.getByRole('button', { name: 'Mark as not known and see the plan' })
    await page.locator('#tab-visit').or(skip).first().waitFor()
    if (await skip.count()) await skip.click()
    await page.locator('#tab-visit').waitFor()
    return page.url().split('#p=')[1]
  }
  async function generator() {
    const [a, b] = await pair()
    for (const set of content.regimenSets) for (const r of set.regimens) same('plan link from the same answers', r.id, await link(a, r.id), await link(b, r.id))
  }

  const chosen = sample ? patients.filter((_, i) => i % Math.ceil(patients.length / sample) === 0) : patients
  const results = await Promise.allSettled([0, 1, 2].map((i) => plans(chosen.filter((_, k) => k % 3 === i))).concat(disease(), late(), generator()))
  for (const r of results) if (r.status === 'rejected') failures.push({ kind: 'the comparison stopped', name: '', was: '', is: r.reason.message.split('\n')[0] })

  console.log(`## The same facts on screen and paper?\n\n${chosen.length} of ${patients.length} invented survivors, compared with ${base}.\n`)
  for (const [kind, n] of Object.entries(counts)) console.log(`- ${kind}: ${n} compared`)
  const lost = failures.filter((f) => !f.added)
  console.log(`\n**${failures.length ? `${failures.length} differences: ${lost.length} remove or change something, ${failures.length - lost.length} only add words` : 'No differences'}.**`)
  const seen = {}
  for (const f of [...lost, ...failures.filter((x) => x.added)]) {
    const key = `${f.kind}${f.added ? ', only adds words' : ''}`
    if ((seen[key] = (seen[key] || 0) + 1) > 3) continue
    console.log(f.added ? `\n### ${key}: ${f.name}\n\nAdded: ${f.added.slice(0, 400)}` : `\n### ${key}: ${f.name}\n\nApproved: ${f.was}\n\nThis version: ${f.is}`)
  }
  process.exitCode = failures.length ? 1 : 0
} finally {
  await browser?.close()
  sites.forEach((s) => s.close())
  rmSync(temp, { recursive: true, force: true })
}
