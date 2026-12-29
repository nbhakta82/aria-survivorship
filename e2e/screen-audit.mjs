// Visits every page and window of this build at four screen sizes and lists what a person should look at.
//   npm run build && npm run audit:screens                     -> screen-audit/ (problems.json, axe.json, pictures)
//   npm run audit:screens -- --out ~/Desktop/audit --no-shots  quicker, without pictures
//   npm run audit:screens -- --only disease,plan               only the states whose name holds one of these words
// Checked: page errors, sideways scrolling, cut-off or off-screen text, repeated ids, windows larger than the screen,
// reaching the end with the mouse wheel, the Feedback button covering text, boxes that scroll only with a mouse,
// accessibility rules (axe), and that paper gets the whole width with the testing warning.
// styles.json holds the measured colors, sizes and corners of every element, to compare with the ARIA Guide.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import { serve } from './server.mjs'
import { PLAN, planPage } from './pages.mjs'

const axe = createRequire(import.meta.url)('axe-core')
const ROOT = fileURLToPath(new URL('..', import.meta.url))
const arg = (name, fallback) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : fallback }
const out = resolve(arg('--out', join(ROOT, 'screen-audit')))
const only = arg('--only', '').split(',').filter(Boolean)
const shoot = !process.argv.includes('--no-shots')
const dir = join(ROOT, 'src/survivorship/content')
const json = (f) => JSON.parse(readFileSync(join(dir, f), 'utf8'))
const folder = (d) => readdirSync(join(dir, d)).filter((f) => f.endsWith('.json')).sort().map((f) => json(`${d}/${f}`))
const topics = folder('late-effects'), sets = folder('regimens'), learn = json('learn.json').pages, pending = json('pending-topics.json').topics
mkdirSync(join(out, 'shots'), { recursive: true })

const server = await serve({ csp: false })
const base = server.url
const S = '#/care-book/survivorship'
const click = (role, re) => async (p) => { const b = p.getByRole(role, { name: re }).filter({ visible: true }).first(); if (await b.count()) await b.click() }
const press = (sel) => async (p) => { const e = p.locator(sel).filter({ visible: true }).first(); if (await e.count()) await e.click() }
const all = (...steps) => async (p) => { for (const s of steps) await s(p) }
const fillPlan = async (p) => { await p.selectOption('#plan-id', 'HOD-C-3') }
const tab = (re) => click('tab', re)

/* shot: pictured. Every other state is checked only */
const plan = (id, extra = {}) => ({ id, path: planPage(PLAN, extra.tab || 'visit'), ...extra })
const STATES = [
  { id: 'home', path: '#/', shot: 1 },
  { id: 'landing', path: S, shot: 1 },
  ...learn.map((l, i) => ({ id: `learn-${l.slug}`, path: `${S}/learn/${l.slug}`, shot: i === 0 })),
  { id: 'late', path: `${S}/late-effects`, shot: 1 },
  { id: 'late-filtered', path: `${S}/late-effects?f=site:chest,agent:doxorubicin`, shot: 1 },
  { id: 'late-filter-open', path: `${S}/late-effects`, do: all(click('button', /^Filters/), press('main summary')), shot: 1 },
  { id: 'late-nothing', path: `${S}/late-effects`, do: async (p) => p.locator('main input[type=search]').fill('zzzz') },
  ...topics.map((t) => ({ id: `topic-${t.id}`, path: `${S}/late-effects/${t.id}`, shot: t.id === 'cardiomyopathy', tabs: true })),
  ...pending.map((t) => ({ id: `pending-${t.id}`, path: `${S}/late-effects/${t.id}` })),
  { id: 'regimens', path: `${S}/regimens`, shot: 1 },
  { id: 'disease', path: '#/hodgkin-lymphoma/survivorship/HOD-C-3', shot: 1 },
  { id: 'disease-open', path: '#/hodgkin-lymphoma/survivorship/HOD-C-3', do: all(click('button', /Key exposures/), click('button', /Radiation given/), press('main details summary')), shot: 1 },
  { id: 'disease-risks', path: '#/hodgkin-lymphoma/survivorship/HOD-C-3?tab=risks', shot: 1 },
  ...sets.map((s) => ({ id: `disease-${s.slug}`, path: `#/${s.slug}/survivorship` })),
  { id: 'disease-not-linked', path: '#/low-grade-glioma/survivorship/LGG-C-2', shot: 1 },
  { id: 'plan-intro', path: `${S}/care-plan`, shot: 1 },
  { id: 'form', path: `${S}/care-plan/new`, shot: 1 },
  { id: 'form-errors', path: `${S}/care-plan/new`, do: click('button', /See your plan/), shot: 1 },
  { id: 'form-filled', path: `${S}/care-plan/new`, do: fillPlan, shot: 1 },
  { id: 'form-step-2', path: `${S}/care-plan/new`, do: all(fillPlan, click('button', /2\. Treatment/)), shot: 1 },
  { id: 'form-help', path: `${S}/care-plan/new`, do: click('button', /How are recommendations/), shot: 1 },
  plan('plan-visit', { shot: 1 }),
  plan('plan-visit-open', { do: all(click('button', /^Show Details/), click('button', /^Open all$/), click('button', /patient factors/), press('main details summary')), shot: 1 }),
  plan('plan-overview', { tab: 'overview', shot: 1 }),
  plan('plan-overview-row', { tab: 'overview', do: press('table button.name'), shot: 1 }),
  plan('plan-risks', { tab: 'risks', shot: 1 }),
  plan('window-export', { do: click('button', /Export or print/), shot: 1 }),
  plan('window-export-pages', { do: all(click('button', /Export or print/), click('button', /Choose the pages/)), shot: 1 }),
  plan('window-adjust', { do: click('button', /Adjust care plan/), shot: 1 }),
  plan('window-stratum', { do: all(click('button', /^Show Details/), click('button', /Higher stratum|^Change/)), shot: 1 }),
  { id: 'plan-damaged', path: `${S}/care-plan/view#p=garbage`, shot: 1 },
  { id: 'resources', path: `${S}/resources`, shot: 1 },
  { id: 'site-settings', path: '#/site-settings' },
  { id: 'review', path: '#/review', shot: 1 },
  { id: 'review-screens', path: '#/review/screens', shot: 1 },
  { id: 'treatment', path: '#/hodgkin-lymphoma/treatment/HOD-C-3' }
].filter((s) => !only.length || only.some((w) => s.id.includes(w)))
const SIZES = [['desktop', 1440, 900], ['tablet', 1024, 768], ['phone', 390, 844], ['small', 320, 640]]
const problems = []
const styles = new Map()
const found = new Map()
const note = (state, size, kind, detail = '') => problems.push({ state, size, kind, detail: String(detail).slice(0, 300) })
const HIDDEN = '.visually-hidden, .skip-link, details:not([open]) > :not(summary)'

async function check(page, state, size, errors) {
  const r = await page.evaluate((hidden) => {
    const seen = (e) => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden' && !e.closest(hidden)
    const name = (e) => `${e.tagName.toLowerCase()}${e.id ? `#${e.id}` : ''}.${[...e.classList].slice(0, 2).join('.')} "${e.textContent.trim().replace(/\s+/g, ' ').slice(0, 40)}"`
    const texts = [...document.querySelectorAll('body *')].filter((e) => seen(e) && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()))
    const ids = [...document.querySelectorAll('[id]')].map((e) => e.id)
    const open = document.querySelector('dialog[open]')?.getBoundingClientRect()
    return {
      over: document.documentElement.scrollWidth - innerWidth,
      clipped: texts.filter((e) => getComputedStyle(e).overflowX === 'hidden' && e.scrollWidth > e.clientWidth + 3 && e.clientWidth > 4).map(name).slice(0, 4),
      offside: texts.filter((e) => !e.closest('.s-scroll') && (e.getBoundingClientRect().right > innerWidth + 1 || e.getBoundingClientRect().left < -1)).map(name).slice(0, 4),
      repeated: [...new Set(ids.filter((x, i) => ids.indexOf(x) !== i))].slice(0, 4),
      window: open ? open.width > innerWidth || open.height > innerHeight + 1 : false
    }
  }, HIDDEN)
  if (r.over > 0) note(state, size, 'sideways scrolling', `${r.over}px`)
  if (r.clipped.length) note(state, size, 'text cut off', r.clipped.join(' | '))
  if (r.offside.length) note(state, size, 'text off the screen', r.offside.join(' | '))
  if (r.repeated.length) note(state, size, 'repeated id', r.repeated.join(' '))
  if (r.window) note(state, size, 'window larger than the screen')
  if (errors.length) note(state, size, 'error', errors.splice(0).join(' | '))
}

async function scrolling(page, state, size, width, height) {
  if (!await page.locator('dialog[open]').count()) {
    await page.mouse.move(Math.round(width * 0.6), Math.round(height / 2))
    /* A panel that scrolls on its own takes the wheel first, so wait for several turns without movement */
    let last = -1, same = 0
    for (let i = 0; i < 120 && same < 10; i++) {
      await page.mouse.wheel(0, Math.round(height * 0.9)); await page.waitForTimeout(30)
      const y = await page.evaluate(() => scrollY)
      same = y === last ? same + 1 : 0; last = y
    }
    const left = await page.evaluate(() => Math.round(document.documentElement.scrollHeight - innerHeight - scrollY))
    if (left > 4) note(state, size, 'wheel does not reach the end', `${left}px left`)
    const covered = await page.evaluate((hidden) => {
      const button = document.querySelector('.ag-feedback')?.getBoundingClientRect()
      if (!button?.width) return []
      return [...document.querySelectorAll('footer p, footer a, footer li, main a, main button, main p, main td, main li')].filter((t) => {
        const b = t.getBoundingClientRect()
        return !t.closest(`${hidden}, .ag-feedback`) && b.width && b.height && button.left < b.right - 2 && button.right > b.left + 2 && button.top < b.bottom - 2 && button.bottom > b.top + 2
      }).map((t) => t.textContent.trim().slice(0, 40)).slice(0, 3)
    }, HIDDEN)
    if (covered.length) note(state, size, 'covered by the Feedback button at the end', covered.join(' | '))
  }
  const boxes = await page.evaluate((hidden) => [...document.querySelectorAll('body *')].filter((e) => {
    const s = getComputedStyle(e)
    const x = /auto|scroll/.test(s.overflowX) && e.scrollWidth > e.clientWidth + 2
    const y = /auto|scroll/.test(s.overflowY) && e.scrollHeight > e.clientHeight + 2
    return (x || y) && e.getClientRects().length && !e.closest(hidden) && e !== document.body && e.tabIndex < 0 && !e.querySelector('a[href], button, input, select, summary')
  }).map((e) => `${e.tagName.toLowerCase()}.${[...e.classList].join('.')}`), HIDDEN)
  if (boxes.length) note(state, size, 'scrolls only with a mouse', boxes.join(' '))
  await page.evaluate(() => window.scrollTo(0, 0))
}

async function record(page, state, size) {
  const rows = await page.evaluate((hidden) => [...document.querySelectorAll('body *')].filter((e) => e.getClientRects().length && !e.closest(`${hidden}, svg`)).map((e) => {
    const s = getComputedStyle(e)
    const text = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())
    const control = /^(BUTTON|SELECT|INPUT|SUMMARY)$/.test(e.tagName)
    const boxed = s.backgroundColor !== 'rgba(0, 0, 0, 0)' || parseFloat(s.borderTopWidth) || parseFloat(s.borderBottomWidth) || s.boxShadow !== 'none'
    if (!text && !control && !boxed) return null
    const kind = `${e.tagName.toLowerCase()}${[...e.classList].filter((c) => !/^(mb-|mt-|me-|ms-|d-|flex|gap|align|justify|w-|col|row$)/.test(c)).slice(0, 3).map((c) => `.${c}`).join('')}`
    return { kind, size: text ? s.fontSize : '', weight: text ? s.fontWeight : '', color: text ? s.color : '', background: s.backgroundColor, radius: boxed || control ? s.borderRadius : '', height: control ? Math.round(e.getBoundingClientRect().height) : '' }
  }).filter(Boolean), HIDDEN)
  for (const row of rows) {
    const key = JSON.stringify([row, size])
    if (styles.has(key)) styles.get(key).count++
    else styles.set(key, { ...row, screen: size, on: state, count: 1 })
  }
}

async function pictures(page, st, size, height) {
  const file = (n) => join(out, 'shots', `${st.id}-${size}-${n}.jpg`)
  if (await page.locator('dialog[open]').count()) return page.screenshot({ path: file(1), type: 'jpeg', quality: 65 })
  const tiles = Math.min(3, Math.ceil(await page.evaluate(() => document.documentElement.scrollHeight) / height))
  for (let i = 0; i < tiles; i++) {
    await page.evaluate((y) => window.scrollTo(0, y), i * height); await page.waitForTimeout(150)
    await page.screenshot({ path: file(i + 1), type: 'jpeg', quality: 65 })
  }
  await page.evaluate(() => window.scrollTo(0, 0))
}

const browser = await chromium.launch()
for (const [size, width, height] of SIZES) {
  const context = await browser.newContext({ viewport: { width, height }, reducedMotion: 'reduce' })
  const page = await context.newPage()
  page.setDefaultTimeout(60000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  for (const st of STATES) {
    if (size === 'small' && !st.shot) continue
    try {
      await page.goto('about:blank')
      await page.goto(base + st.path)
      await page.locator('main h1, main h2').first().waitFor()
      await page.waitForTimeout(200)
      if (st.do) { await st.do(page); await page.waitForTimeout(350) }
      await check(page, st.id, size, errors)
      await record(page, st.id, size)
      if (size === 'desktop' || size === 'phone') {
        await page.addScriptTag({ content: axe.source })
        const results = await page.evaluate(async () => (await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] })).violations.map((v) => ({ id: v.id, help: v.help, nodes: v.nodes.slice(0, 3).map((n) => String(n.target)) })))
        for (const v of results) if (!found.has(`${v.id} ${v.nodes[0]}`)) found.set(`${v.id} ${v.nodes[0]}`, { ...v, on: `${st.id} ${size}` })
      }
      if (shoot && st.shot && size !== 'small') await pictures(page, st, size, height)
      await scrolling(page, st.id, size, width, height)
      if (st.tabs) for (let i = 1; i < await page.locator('main [role=tab]').count(); i++) {
        await page.locator('main [role=tab]').nth(i).click(); await page.waitForTimeout(100)
        await check(page, `${st.id}, tab ${i + 1}`, size, errors)
      }
    } catch (e) { note(st.id, size, 'could not be tested', e.message.split('\n')[0]) }
  }
  /* Every treatment plan of every disease page opens, fits and has no errors */
  if ((size === 'desktop' || size === 'phone') && (!only.length || only.includes('disease'))) for (const s of sets) for (const r of s.regimens) {
    try {
      await page.goto(`${base}#/${s.slug}/survivorship/${r.id}`); await page.waitForTimeout(60)
      await check(page, `plan ${r.id}`, size, errors)
    } catch (e) { note(`plan ${r.id}`, size, 'could not be tested', e.message.split('\n')[0]) }
  }
  await context.close()
}

/* Paper: the whole width is used, and the testing warning is on it */
const paper = await (await browser.newContext({ viewport: { width: 718, height: 1000 } })).newPage()
for (const t of ['visit', 'overview', 'risks']) {
  await paper.goto('about:blank'); await paper.goto(base + planPage(PLAN, t)); await paper.locator('main h1').waitFor(); await paper.waitForTimeout(400)
  await paper.emulateMedia({ media: 'print' })
  const r = await paper.evaluate(() => ({ width: Math.round(document.querySelector('.ag-surv')?.getBoundingClientRect().width || 0), warned: [...document.querySelectorAll('body *')].some((e) => e.getClientRects().length && e.childElementCount === 0 && /Not for clinical use/.test(e.textContent)) }))
  if (r.width < 700) note(`print of ${t}`, 'paper', 'narrow column on paper', `${r.width} of 718px`)
  if (!r.warned) note(`print of ${t}`, 'paper', 'no testing warning on paper')
  await paper.emulateMedia({ media: 'screen' })
}

await browser.close()
server.close()
writeFileSync(join(out, 'problems.json'), JSON.stringify(problems, null, 1))
writeFileSync(join(out, 'axe.json'), JSON.stringify([...found.values()], null, 1))
writeFileSync(join(out, 'styles.json'), JSON.stringify([...styles.values()]))
const kinds = {}
for (const p of problems) kinds[p.kind] = (kinds[p.kind] || 0) + 1
console.log(`${STATES.length} states. Problems: ${JSON.stringify(kinds)}. Accessibility rules broken: ${found.size}. See ${out}`)
process.exitCode = problems.length ? 1 : 0
