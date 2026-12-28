// A form on which a person accepts or rejects, one by one, every place where the screens differ from the ARIA Guide.
// It reads the numbered rows (LIVE-01, T-01, F-01, ...) of the differences pages, pictures each one from this build,
// and writes a fillable PDF.
//   npm run build && npm run review:sheet                        -> review-form.pdf
//   npm run review:sheet -- --out ~/Desktop/form.pdf --title "Full version"
//   npm run review:sheet -- --only T,F       only these kinds of number (LIVE: the live tool's differences)
//   ... --pictures public/review-screens     also keep the pictures, one file per number, for the web questionnaire
// What to picture for each number is set in scripts/review-pictures.json; a number without an entry has no picture.
// Choices that are not differences (questions for the director) can be added with --questions file.json,
// a list of { "id": "Q-01", "question": "...", "advice": "..." }.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib'
import { chromium } from 'playwright'
import { serve } from '../e2e/server.mjs'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const arg = (name, fallback) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : fallback }
const out = resolve(arg('--out', join(ROOT, 'review-form.pdf')))
const title = arg('--title', 'ARIA survivorship screens')
const keep = arg('--pictures', '') && resolve(arg('--pictures'))
if (keep) mkdirSync(keep, { recursive: true })

const plainText = (s) => s.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[`*]/g, '').replace(/−/g, '-').replace(/≥/g, 'at least ').replace(/⋮/g, '...').replace(/[^\x20-\x7E\u00A0-\u00FF…–—’‘“”•]/g, '?').trim()

/* Rows of any table whose first cell is a number such as T-01; the header row names the columns */
export function rowsOf(markdown) {
  const out = []
  let head = []
  for (const line of markdown.split('\n')) {
    if (!line.startsWith('|')) { head = []; continue }
    const cells = line.split('|').slice(1, -1).map((c) => c.trim())
    if (!head.length) { head = cells; continue }
    if (/^[A-Z]+-\d+$/.test(cells[0])) out.push({ id: cells[0], fields: head.slice(1).map((h, i) => [h, cells[i + 1] || '']) })
  }
  return out
}

const only = arg('--only', '').split(',').filter(Boolean)
const items = ['docs/ARIA-DIFFERENCES.md', 'docs/UI-DEVIATIONS.md'].map((f) => join(ROOT, f)).filter(existsSync).flatMap((f) => rowsOf(readFileSync(f, 'utf8'))).filter((i) => !only.length || only.includes(i.id.split('-')[0]))
const questions = arg('--questions') ? JSON.parse(readFileSync(resolve(arg('--questions')), 'utf8')) : []
for (const q of questions) items.push({ id: q.id, fields: [['Question', q.question], ['Advice', q.advice || '']], ask: true })
if (!items.length) throw new Error('No numbered rows found in docs/ARIA-DIFFERENCES.md or docs/UI-DEVIATIONS.md.')
const doubled = items.map((i) => i.id).filter((id, n, all) => all.indexOf(id) !== n)
if (doubled.length) throw new Error(`Numbers used twice: ${doubled.join(', ')}`)

const shots = JSON.parse(readFileSync(join(ROOT, 'scripts/review-pictures.json'), 'utf8'))
const server = await serve({ csp: false })
const browser = await chromium.launch()
const missing = []
async function picture(spec) {
  const context = await browser.newContext({ viewport: { width: spec.width || 1280, height: spec.height || 720 }, reducedMotion: 'reduce' })
  const page = await context.newPage()
  try {
    await page.goto(server.url + (spec.path || '#/'))
    await page.locator('h1').first().waitFor({ timeout: 30000 })
    for (const step of spec.steps || []) {
      const [kind, ...rest] = step.split(':')
      const what = rest.join(':')
      if (kind === 'example') { await page.getByRole('link', { name: 'Open the example' }).click(); await page.locator('#tab-visit').waitFor() }
      else if (kind === 'tab') await page.getByRole('tab', { name: new RegExp(what) }).click()
      else if (kind === 'button') await page.getByRole('button', { name: new RegExp(what) }).filter({ visible: true }).first().click()
      else if (kind === 'click') await page.locator(what).filter({ visible: true }).first().click()
      else if (kind === 'choose') { const [sel, value] = what.split('='); await page.selectOption(sel, value) }
      else if (kind === 'scroll') await page.evaluate((y) => window.scrollTo(0, y), Number(what))
      else if (kind === 'see') await page.locator(what).filter({ visible: true }).first().scrollIntoViewIfNeeded()
      else throw new Error(`Unknown step "${step}"`)
      await page.waitForTimeout(300)
    }
    await page.waitForTimeout(500)
    return await page.screenshot({ type: 'jpeg', quality: 70 })
  } finally { await context.close() }
}

const pdf = await PDFDocument.create()
pdf.setTitle(`${title}: differences from the ARIA Guide, for review`); pdf.setLanguage('en')
const font = await pdf.embedFont(StandardFonts.Helvetica)
const bold = await pdf.embedFont(StandardFonts.HelveticaBold)
const form = pdf.getForm()
const PURPLE = rgb(0.443, 0.176, 0.569), GREY = rgb(0.29, 0.31, 0.34)
const W = 595, H = 842, M = 48
let page, y
const newPage = () => { page = pdf.addPage([W, H]); y = H - M }
const wrap = (text, f, size, width) => {
  const lines = []
  for (const para of text.split('\n')) {
    let line = ''
    for (const word of para.split(/\s+/)) {
      const next = line ? `${line} ${word}` : word
      if (f.widthOfTextAtSize(next, size) > width && line) { lines.push(line); line = word } else line = next
    }
    lines.push(line)
  }
  return lines
}
const write = (text, { f = font, size = 10, color = rgb(0.13, 0.15, 0.16), gap = 3, x = M } = {}) => {
  for (const line of wrap(plainText(text), f, size, W - M - x)) {
    if (y < M + size) newPage()
    page.drawText(line, { x, y: y - size, size, font: f, color }); y -= size + 3
  }
  y -= gap
}
const field = (name, label, height, width = W - 2 * M) => {
  if (y - height - 14 < M) newPage()
  write(label, { size: 9, color: GREY, gap: 1 })
  const t = form.createTextField(name)
  if (height > 20) t.enableMultiline()
  t.addToPage(page, { x: M, y: y - height, width, height, borderWidth: 0.5, borderColor: GREY })
  t.setFontSize(10)
  y -= height + 8
}

newPage()
write(title, { f: bold, size: 18, color: PURPLE, gap: 6 })
write(`Where these screens differ from the ARIA Guide (${items.length - questions.length} differences${questions.length ? ` and ${questions.length} ${questions.length === 1 ? 'question' : 'questions'}` : ''}). Nothing here is accepted until you say so. For each, mark Accept (keep the difference), Change (say how) or Reject (make it match ARIA), then save the file and send it back.`, { gap: 10 })
write('The pictures are taken from this build with an invented patient. Numbers with no picture are about behaviour or print.', { color: GREY, gap: 14 })
field('reviewer.name', 'Your name', 18, 260)
field('reviewer.date', 'Date', 18, 160)

const ASK = ['Accept', 'Change', 'Reject']
for (const item of items) {
  let image = null
  if (shots[item.id]) {
    try {
      const shot = await picture(shots[item.id])
      if (keep) writeFileSync(join(keep, `${item.id}.jpg`), shot)
      image = await pdf.embedJpg(shot)
    } catch (e) { missing.push(`${item.id}: ${e.message.split('\n')[0]}`) }
  }
  const size = image ? image.scaleToFit(W - 2 * M, 300) : null
  newPage()
  write(item.id, { f: bold, size: 14, color: PURPLE, gap: 4 })
  for (const [name, value] of item.fields) if (value && name !== 'Evidence') { write(name, { f: bold, size: 9, color: GREY, gap: 0 }); write(value, { gap: 6 }) }
  if (image) {
    if (y - size.height < M + 130) newPage()
    page.drawImage(image, { x: M, y: y - size.height, width: size.width, height: size.height })
    page.drawRectangle({ x: M, y: y - size.height, width: size.width, height: size.height, borderColor: GREY, borderWidth: 0.5 })
    y -= size.height + 12
  }
  if (y < M + 120) newPage()
  if (item.ask) field(`${item.id}.answer`, 'Your answer', 40)
  else {
    const group = form.createRadioGroup(`${item.id}.decision`)
    ASK.forEach((choice, i) => {
      const x = M + i * 110
      group.addOptionToPage(choice, page, { x, y: y - 12, width: 12, height: 12, borderWidth: 1, borderColor: GREY })
      page.drawText(choice, { x: x + 17, y: y - 10, size: 10, font })
    })
    y -= 22
  }
  field(`${item.id}.comment`, 'Comment', 50)
}

await browser.close()
server.close()
writeFileSync(out, await pdf.save())
console.log(`${out}: ${items.length} entries, ${pdf.getPageCount()} pages, ${items.filter((i) => shots[i.id]).length - missing.length} with a picture`)
if (missing.length) { console.log('No picture for:\n  ' + missing.join('\n  ')); process.exitCode = 1 }
