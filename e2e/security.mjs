// Evidence for SECURITY.md: network traffic, browser storage, Content Security Policy, hostile links, accessibility.
// npm run build && npm run e2e:security
import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
import { chromium } from 'playwright'
import { PAGES, planPage } from './pages.mjs'
import { reporter, serve } from './server.mjs'

const axe = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8')
const { ok, end } = reporter()
const site = await serve()
const browser = await chromium.launch()
const context = await browser.newContext({ acceptDownloads: true, bypassCSP: false })
await context.addInitScript(() => {
  window.__csp = []
  document.addEventListener('securitypolicyviolation', (e) => window.__csp.push(`${e.violatedDirective} ${e.blockedURI} line ${e.lineNumber}`))
})
const outside = new Set()
const errors = []
context.on('request', (r) => { if (!r.url().startsWith(site.url) && !/^(data|blob|about):/.test(r.url())) outside.add(r.url()) })

const open = async (path) => {
  const page = await context.newPage()
  page.on('pageerror', (e) => errors.push(`${path.slice(0, 60)}: ${e.message}`))
  await page.goto(site.url + path)
  await page.locator('main h1').first().waitFor()
  await page.waitForTimeout(400)
  return page
}

// The stand-in index.html has two inline styles of its own, on the loading message. They are not part of the module.
const standIn = readFileSync(new URL('../dist/index.html', import.meta.url), 'utf8').split('\n').map((l, i) => (l.includes('style="') ? i + 1 : 0)).filter(Boolean)
const policy = new Set()
for (const [name, path] of Object.entries(PAGES)) {
  const page = await open(path)
  if (name === 'plan: visit') {
    await page.getByRole('button', { name: 'Export or print' }).first().click()
    await page.getByRole('button', { name: 'Choose the pages' }).click()
    const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download PDF' }).click()])
    ok('the PDF is made in the browser under the strict policy', Boolean(await file.path()))
    const kept = await page.evaluate(async () => [localStorage.length, sessionStorage.length, document.cookie.length, (await indexedDB.databases()).length])
    ok('nothing is kept in the browser after a plan', kept.every((n) => n === 0), kept)
  }
  for (const v of await page.evaluate(() => window.__csp)) if (!standIn.some((line) => v.endsWith(`line ${line}`))) policy.add(`${name}: ${v}`)
  await page.evaluate(axe)
  const found = await page.evaluate(async () => (await window.axe.run('.ag-surv', { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] })).violations
    .flatMap((v) => v.nodes.map((n) => ({ id: v.id, target: String(n.target), color: n.any?.[0]?.data?.fgColor, ratio: n.any?.[0]?.data?.contrastRatio }))))
  // ARIA's own link blue is a little under 4.5:1 on tinted backgrounds. Known; see docs/SPECIFICATION.md.
  const known = (f) => f.id === 'color-contrast' && f.color === '#4871b7' && f.ratio >= 4.3
  ok(`accessibility: ${name}`, found.every(known), JSON.stringify(found.filter((f) => !known(f))))
  await page.close()
}
ok('no violation of the Content Security Policy', policy.size === 0, [...policy].join('\n'))
ok('no request to any other server', outside.size === 0, [...outside].join('\n'))

const code = (value) => Buffer.from(typeof value === 'string' ? value : JSON.stringify(value)).toString('base64url')
const HOSTILE = {
  'HTML and script in fields': code({ v: 1, start: 2026, sex: '<img src=x onerror=window.__ran=1>', yob: 2000, diagnosis: '<script>window.__ran=1</script>', regimen: '"><svg onload=window.__ran=1>', country: '<b>' }),
  'prototype pollution': code('{"v":1,"start":2026,"yob":2000,"__proto__":{"polluted":1},"chemo":{"status":"yes","agents":{"__proto__":{"dose":1},"constructor":{"dose":5}}},"providers":{"__proto__":"x"}}'),
  'wrong types': code({ v: 1, start: 'x', chemo: [], rt: { sites: 'abc' }, surgery: 7, mods: [1], lastDone: 'z' }),
  'far too long': 'A'.repeat(50000),
  'not base64': '%%%',
  'another version': code({ v: 99 })
}
for (const [name, value] of Object.entries(HOSTILE)) {
  const page = await open(planPage(value))
  const result = await page.evaluate(() => ({ ran: window.__ran === 1, polluted: ({}).polluted === 1 }))
  ok(`hostile link does no harm: ${name}`, !result.ran && !result.polluted, JSON.stringify(result))
  await page.close()
}
ok('no page errors', errors.length === 0, errors.join('\n'))
await browser.close()
site.close()
end()
