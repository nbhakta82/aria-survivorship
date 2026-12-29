// A clinician's path through the module, in a real browser engine.
// npm run build && npm run e2e            (chromium)
// npm run e2e -- webkit | firefox | all
import { statSync } from 'node:fs'
import * as playwright from 'playwright'
import { PAGES } from './pages.mjs'
import { reporter, serve } from './server.mjs'

const asked = process.argv[2] || 'chromium'
const engines = asked === 'all' ? ['chromium', 'webkit', 'firefox'] : [asked]
const WIDTHS = [320, 390, 576, 768, 992, 1200, 1440]
const { ok, end } = reporter()
// The security policy is tested in security.mjs
const site = await serve({ csp: false })
const base = `${site.url}#`

for (const engine of engines) {
  console.log(`\n${engine}`)
  const browser = await playwright[engine].launch()
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true })).newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))

  const button = (name) => page.getByRole('button', { name })
  const text = (where = 'main') => page.locator(where).first().innerText()
  /** Waits until the screen says it, so that a slow computer is not a failure. */
  const shows = async (name, pattern, where = 'main') => {
    let seen = ''
    for (let i = 0; i < 50; i++) { seen = await text(where).catch(() => ''); if (pattern.test(seen)) return ok(name, true); await page.waitForTimeout(100) }
    ok(name, false, seen.slice(0, 200))
  }
  const value = async (name, selector, expected) => { await page.locator(selector).waitFor(); ok(name, (await page.locator(selector).inputValue()) === expected, await page.locator(selector).inputValue()) }

  // From the treatment page to the survivorship page of the same plan
  await page.goto(`${base}/hodgkin-lymphoma/treatment/HOD-C-2`)
  await page.locator('a[href*="survivorship/HOD-C-2"]').first().click()
  await shows('the card on the treatment page opens survivorship care for that plan', /What to expect after OEPA/)
  ok('no breast imaging before chest radiation is chosen', !/Breast imaging/.test(await text()))
  await button(/Radiation given to some patients/).click()
  await page.getByLabel(/Chest.*21 Gy/).check()
  await shows('chest radiation adds breast imaging at once', /Added:[\s\S]*Breast imaging/)

  // Generator, prefilled
  await button('Generate a survivorship care plan').click()
  await button(/2\. Treatment/).click()
  await value('doses are carried over', '#chemo-doxorubicin', '160')
  await value('radiation is carried over', '#rt-chest', '21')
  await button(/1\. Patient/).click()
  await button('See your plan').click()
  await shows('missing answers are listed', /Sex assigned at birth/, '[role=alert]')
  await page.selectOption('#sex', 'female')
  await shows('the live panel follows the form', /Breast cancer/, 'aside .live')
  await button(/2\. Treatment/).click()
  await page.fill('#chemo-doxorubicin', '300')
  await shows('a higher dose raises the risk at once', /High risk/, 'aside .live')
  await page.fill('#chemo-doxorubicin', '160')
  await button(/1\. Patient/).click()
  for (const [id, year] of [['yob', '2000'], ['yod', '2014'], ['eot', '2015']]) { await page.fill(`#${id}`, year); await page.locator(`#${id}`).blur() }
  await button(/3\. Other history/).click()
  await page.locator('#conditions-none').check()
  await button('See your plan').click()

  // The plan
  await shows('the plan opens', /Treatment summary/)
  await shows('breast imaging is due', /Breast imaging/)
  const before = page.url()
  await page.locator('tr[data-test=breast_imaging]').getByRole('button', { name: /Show Details/ }).click()
  await page.locator('tr.detail li.line').getByRole('button', { name: /Change|Higher/ }).click()
  await page.locator('dialog input[value=B]').check()
  await button(/only/).click()
  await shows('another stratum for one test changes the method', /Breast ultrasound/)
  ok('the change is in the link', page.url() !== before)
  await button('Next year').click()
  await shows('the next year keeps the first stratum', /Mammogram and breast MRI/)
  await button('Change patient factors').click()
  await page.getByRole('group', { name: 'Pregnant' }).getByRole('button', { name: 'Yes' }).click()
  await shows('pregnancy adds an echocardiogram', /Echocardiogram before or early in pregnancy/)
  ok('a year to come cannot be marked as done', (await button(/Mark done/).count()) === 0)
  await button('Previous year').click()
  await button(/Mark done/).first().waitFor()
  const link0 = page.url()
  await button(/Mark done/).first().click()
  await shows('"Mark done" says what was stored', /Marked as done in \d{4}/)
  ok('and the plan link changes', page.url() !== link0)
  await button(/^Undo/).click()
  await page.waitForTimeout(200)
  ok('undo gives the same link again', page.url() === link0)
  await page.getByRole('tab', { name: 'Surveillance overview' }).click()
  await page.selectOption('#sort', 'system')
  await shows('the overview can be sorted', /Cardiovascular/, 'table')
  await page.reload()
  await shows('reloading keeps the plan', /Treatment summary/)

  // Export and link
  await button('Export or print').first().click()
  const [short] = await Promise.all([page.waitForEvent('download'), button(/^For this visit/).click()])
  ok('the ready-made visit set downloads', statSync(await short.path()).size > 5000)
  await button('Choose the pages').click()
  const [file] = await Promise.all([page.waitForEvent('download'), button('Download PDF').click()])
  ok('the PDF downloads', statSync(await file.path()).size > 10000)
  const link = await page.locator('#plan-link').inputValue()
  await page.goto('about:blank')
  await page.goto(link)
  await shows('the link opens the same plan', /160 mg/)
  await page.goto('about:blank')
  await page.goto(`${base}/care-book/survivorship/care-plan/view#p=garbage`)
  await shows('a damaged link is explained', /damaged|not complete/)

  // Disease page
  await page.goto(`${base}/osteosarcoma/survivorship`)
  await page.locator('#d-s').waitFor()
  await page.selectOption('#d-s', 'B')
  await button(/Key exposures/).click()
  await shows('the Stratum dropdown changes the page', /Ifosfamide/, 'aside')
  ok('and the address', /OST-B-1/.test(page.url()), page.url())

  // The five places, the removable filters and the message without a connection
  await page.goto('about:blank')
  await page.goto(`${base}/care-book/survivorship/late-effects?f=site:chest`)
  await shows('a chosen filter stands above the list', /Radiation: Chest/)
  ok('the navigation marks the present place', (await page.locator('.s-module [aria-current]').innerText()).trim() === 'Late effects')
  await button(/Radiation: Chest.*remove this filter/).click()
  await page.waitForTimeout(200)
  ok('one click removes a filter, also from the address', !/site/.test(page.url()), page.url())
  await page.goto('about:blank')
  await page.goto(`${base}/care-book/survivorship/late-effects`)
  await page.locator('[data-kind=topic] a').first().waitFor()
  await page.context().setOffline(true)
  await page.locator('[data-kind=topic] a').first().click()
  await shows('without a connection the page says so', /could not be loaded/)
  ok('with a button to try again', await button('Try again').isVisible())
  await page.context().setOffline(false)
  await button('Try again').click()
  await shows('and then opens', /Back to|Surveillance/)
  errors.length = 0

  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 844 })
    const bad = []
    for (const [name, path] of Object.entries(PAGES)) {
      await page.goto('about:blank')
      await page.goto(site.url + path)
      await page.locator('main h1').first().waitFor()
      await page.waitForTimeout(150)
      const { over, titles, widest } = await page.evaluate(() => {
        // Which parts stick out, innermost first, so that the failure says where to look
        const out = [...document.querySelectorAll('body *')].filter((e) => e.getBoundingClientRect().right > innerWidth + 0.5 && ![...e.children].some((c) => c.getBoundingClientRect().right > innerWidth + 0.5))
        const say = (e) => `${e.tagName.toLowerCase()}${e.id ? `#${e.id}` : ''}${typeof e.className === 'string' && e.className ? `.${e.className.trim().split(/\s+/).join('.')}` : ''} "${(e.textContent || '').trim().slice(0, 40)}" to ${Math.round(e.getBoundingClientRect().right)}px`
        return { over: document.documentElement.scrollWidth - innerWidth, titles: document.querySelectorAll('main h1').length, widest: out.slice(0, 4).map(say).join(' | ') }
      })
      if (over > 0 || titles !== 1) bad.push(`${name}: ${over}px too wide${widest ? ` (${widest})` : ''}, ${titles} main titles`)
    }
    ok(`every page fits a screen ${width}px wide`, !bad.length, bad.join('; '))
  }
  ok('no page errors', !errors.length, errors.join('\n'))
  await browser.close()
}
site.close()
end()
