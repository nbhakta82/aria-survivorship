// @vitest-environment node
import { describe, expect, test } from 'vitest'
import { PDFDocument, StandardFonts, PDFName } from 'pdf-lib'
import { bundledContent as c } from '../src/survivorship/content/index.js'
import { emptyHistory, applyRegimen } from '../src/survivorship/engine/history.js'
import { buildPlan } from '../src/survivorship/engine/plan.js'
import { encodePlan } from '../src/survivorship/engine/codec.js'
import { buildCarePlanPdf } from '../src/survivorship/pdf/index.js'
import { clean } from '../src/survivorship/pdf/text.js'
import { makeQr } from '../src/survivorship/pdf/summary.js'
import { needsHistory, treatmentSummary } from '../src/survivorship/pdf/facts.js'

const now = new Date(2026, 11, 22)
const base = () => ({ ...emptyHistory(2026), sex: 'female', yob: 2010, yod: 2019, eot: 2021 })
const planFor = (id, over = {}) => {
  const { set, regimen } = c.findRegimen(id)
  const { history } = applyRegimen(base(), set, regimen)
  return buildPlan({ ...history, ...over }, c)
}
const hodgkin = () => planFor('HOD-A-2', { rt: { status: 'yes', sites: [{ site: 'chest', dose: 21 }, { site: 'neck', dose: 21 }] } })
const link = (plan) => `https://example.org/care-plan/view#${encodePlan(plan.history)}`
const everything = () => buildPlan({
  ...base(), diagnosis: 'RBB', otherDiagnoses: ['HOD', 'ALL', 'OST'], sex: 'male',
  chemo: { status: 'yes', agents: Object.fromEntries(c.exposures.agents.map((a) => [a.id, { dose: 123456.7, assumed: true }])) },
  rt: { status: 'yes', sites: c.exposures.radiationSites.map((s) => ({ site: s.id, dose: 55.5, assumed: true })) },
  surgery: { status: 'yes', items: c.exposures.surgeries.map((s) => s.id) },
  conditions: { status: 'yes', items: c.exposures.conditions.map((s) => s.id) },
  hct: { status: 'yes', type: 'allogeneic' }
}, c)

async function build(plan, options = {}) {
  const bytes = await buildCarePlanPdf({ plan, url: link(plan), years: [2026, 2027], now, ...options })
  expect(bytes).toBeInstanceOf(Uint8Array)
  const pdf = await PDFDocument.load(bytes, { updateMetadata: false })
  return { bytes, pdf, form: pdf.getForm(), pages: pdf.getPageCount() }
}

function expectEmpty(form) {
  const names = form.getFields().map((f) => f.getName())
  expect(new Set(names).size).toBe(names.length)
  for (const field of form.getFields()) {
    if (field.constructor.name === 'PDFTextField') expect(field.getText()).toBeUndefined()
    else expect(field.isChecked()).toBe(false)
  }
}

describe('care plan PDF', () => {
  test('Hodgkin plan: empty fields, one shared name field, plain metadata', async () => {
    const { pdf, form, pages } = await build(hodgkin())
    expectEmpty(form)
    expect(form.getTextField('patient_name').acroField.getWidgets()).toHaveLength(pages)
    expect(form.getTextField('patient_dob').acroField.getWidgets()).toHaveLength(pages)
    expect(pages).toBeGreaterThanOrEqual(8)
    expect(pages).toBeLessThanOrEqual(16)
    expect(pdf.getTitle()).toBe('Survivorship care plan')
    expect(pdf.getAuthor()).toBe('ARIA Guide survivorship prototype')
    expect(pdf.catalog.get(PDFName.of('Lang')).decodeText()).toBe('en')
    expect([pdf.getTitle(), pdf.getSubject(), pdf.getKeywords()].join(' ')).not.toMatch(/HOD|Hodgkin|201\d/)
  })

  test('ALL high risk plan on Letter paper', async () => {
    const { pdf, form, pages } = await build(planFor('ALL-BFM-B-HR-DE'), { pageSize: 'letter' })
    expectEmpty(form)
    expect(pdf.getPage(0).getSize()).toEqual({ width: 612, height: 792 })
    expect(pages).toBeLessThanOrEqual(24)
  })

  test('a history with everything unknown still lists what may apply', async () => {
    const plan = buildPlan(emptyHistory(2026), c)
    const needs = needsHistory(plan).map((n) => n.topic.id)
    for (const a of plan.possible) expect(needs).toContain(a.topic.id)
    expect(treatmentSummary(plan).chemo[0].text).toBe('Not known')
    const { form, pages } = await build(plan, { url: '' })
    expectEmpty(form)
    expect(pages).toBeLessThanOrEqual(20)
  })

  test('unknown and assumed doses are labelled', () => {
    const plan = buildPlan({ ...base(), chemo: { status: 'yes', agents: { doxorubicin: { dose: null }, cisplatin: { dose: 400, assumed: true } } } }, c)
    expect(treatmentSummary(plan).chemo.map((l) => l.text).slice(0, 2)).toEqual(['Doxorubicin: dose not known', 'Cisplatin: 400 mg/m2 (assumed)'])
  })

  test('a very long history, very long content and a link too long for a QR code', async () => {
    const long = (s) => `${s} `.repeat(60)
    const content = { ...c, topics: c.topics.map((t) => ({ ...t, actions: [long('Refer to the specialist team'), 'x'.repeat(900)], considerations: Array.from({ length: 12 }, (_, i) => `${i} ${long('Consider')}`) })) }
    const plan = buildPlan(everything().history, content)
    const url = `https://example.org/#${'a'.repeat(5000)}`
    expect(makeQr(url)).toBeNull()
    const { form, pages } = await build(plan, { url, years: [2030] })
    expectEmpty(form)
    expect(pages).toBeLessThan(120)
  }, 120000)

  // All of them before publishing (npm run check sets FULL); otherwise a sample, because this takes most of a minute
  test('every regimen builds', async () => {
    for (const set of c.regimenSets) for (const [i, regimen] of set.regimens.entries()) {
      if (!process.env.FULL && i % 8) continue
      const { history } = applyRegimen(base(), set, regimen)
      const bytes = await buildCarePlanPdf({ plan: buildPlan(history, c), url: 'https://example.org/p', years: [2026], now })
      expect(bytes.length).toBeGreaterThan(5000)
    }
  }, 120000)

  test('only the chosen parts are made', async () => {
    const plan = hodgkin()
    const ros = await build(plan, { parts: ['ros'], years: [] })
    expect(ros.pages).toBe(1)
    expect(ros.form.getTextField('ros_date')).toBeDefined()
    const two = await build(plan, { parts: ['ros'] })
    expect(two.pages).toBe(2)
  })

  test('clean() never leaves a character the standard fonts cannot draw', async () => {
    const font = await (await PDFDocument.create()).embedFont(StandardFonts.Helvetica)
    let all = ''
    for (let code = 0; code < 0x3000; code++) all += String.fromCodePoint(code)
    expect(() => font.widthOfTextAtSize(clean(`${all}\u{1F600}\uD800`).replace(/\n/g, ''), 10)).not.toThrow()
    expect(clean('≥ 250 mg/m² → CO₂ − “x”')).toBe('>= 250 mg/m² -> CO2 - "x"')
  })
})

test('the treatment summary template fits one page and is empty', async () => {
  const { buildSummaryTemplate } = await import('../src/survivorship/pdf/template.js')
  const { PDFDocument, PDFTextField } = await import('pdf-lib')
  for (const pageSize of ['a4', 'letter']) {
    const doc = await PDFDocument.load(await buildSummaryTemplate({ pageSize }))
    expect(doc.getPageCount()).toBe(1)
    expect(doc.getForm().getFields().filter((f) => f instanceof PDFTextField).every((f) => !f.getText())).toBe(true)
  }
})
