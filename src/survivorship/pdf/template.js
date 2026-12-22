/* An empty treatment summary to fill in before making a care plan: the same items the generator asks for. */
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib'
import { DISCLAIMER } from './layout.js'
import { clean } from './text.js'

const PURPLE = rgb(0.443, 0.176, 0.569)
const LILAC = rgb(0.89, 0.835, 0.914)
const GREY = rgb(0.286, 0.314, 0.341)

export async function buildSummaryTemplate({ pageSize = 'a4' } = {}) {
  const pdf = await PDFDocument.create()
  pdf.setTitle('Childhood cancer treatment summary (template)'); pdf.setLanguage('en'); pdf.setAuthor('ARIA Guide survivorship prototype')
  const [font, bold] = [await pdf.embedFont(StandardFonts.Helvetica), await pdf.embedFont(StandardFonts.HelveticaBold)]
  const size = pageSize === 'letter' ? [612, 792] : [595.28, 841.89]
  const page = pdf.addPage(size)
  const form = pdf.getForm()
  const left = 42; const width = size[0] - 84; let y = size[1] - 52; let n = 0
  const text = (s, x, at, { f = font, z = 9, color = rgb(0, 0, 0) } = {}) => page.drawText(clean(s), { x, y: at, font: f, size: z, color })
  const field = (name, x, at, w, h = 16) => { const t = form.createTextField(`${name}-${++n}`); t.addToPage(page, { x, y: at, width: w, height: h, borderWidth: 0.5, borderColor: GREY, backgroundColor: rgb(1, 1, 1), font }); t.setFontSize(9) }
  const box = (name, label, x, at) => { form.createCheckBox(`${name}-${++n}`).addToPage(page, { x, y: at, width: 10, height: 10, borderWidth: 0.7, borderColor: GREY }); text(label, x + 14, at + 1.5) }
  const bar = (s) => { y -= 10; page.drawRectangle({ x: left, y: y - 5, width, height: 18, color: LILAC }); text(s, left + 6, y, { f: bold, z: 10 }); y -= 24 }
  const row = (cells, h = 16) => { const gap = 8; const total = cells.reduce((s, c) => s + c[1], 0); let x = left; for (const [label, share] of cells) { const w = (width - gap * (cells.length - 1)) * share / total; text(label, x, y, { z: 8, color: GREY }); field(label.toLowerCase().replace(/\W+/g, '-'), x, y - h - 3, w, h); x += w + gap } y -= h + 16 }
  text('Treatment summary', left, y, { f: bold, z: 18, color: PURPLE }); y -= 15
  text('Fill this in from the medical record. The care plan generator asks for the same items. Leave blank what is not known.', left, y, { color: GREY }); y -= 14
  bar('Patient'); row([['Name', 3], ['Date of birth', 1.4], ['Sex assigned at birth', 1.4]]); row([['Treating center', 3], ['Completed by', 2], ['Date', 1]])
  bar('Diagnosis'); row([['Diagnosis', 3], ['Year of diagnosis', 1.2], ['Year treatment ended', 1.3]]); row([['ARIA plan ID, if used', 1.5], ['Country of treatment', 1.5], ['Relapse or second cancer', 2.5]])
  bar('Chemotherapy: total dose of each drug'); box('no-chemo', 'No chemotherapy', left, y - 2); box('chemo-unknown', 'Not known', left + 130, y - 2); y -= 20
  const half = (width - 12) / 2; const drugs = [['Doxorubicin', 'mg/m2'], ['Daunorubicin', 'mg/m2'], ['Other anthracycline', ''], ['Cyclophosphamide', 'mg/m2'], ['Ifosfamide', 'mg/m2'], ['Other alkylating agent', ''], ['Cisplatin', 'mg/m2'], ['Carboplatin', 'mg/m2'], ['Bleomycin', 'units/m2'], ['Steroids (yes or no)', ''], ['Other drug and dose', ''], ['Other drug and dose', '']]
  drugs.forEach(([d, u], i) => { const x = left + (i % 2) * (half + 12); text(d, x, y); field('dose', x + 108, y - 5, half - 108 - 42); text(u, x + half - 38, y, { z: 8, color: GREY }); if (i % 2) y -= 20 })
  bar('Radiation: each field with its total dose'); box('no-rt', 'No radiation', left, y - 2); box('rt-unknown', 'Not known', left + 130, y - 2); y -= 16; for (let i = 0; i < 3; i++) row([['Field (for example chest, neck, cranial)', 3], ['Total dose (Gy)', 1], ['Dates', 1.2]], 14)
  bar('Surgery, transplant and other history'); row([['Operations', 3], ['Transplant: none, autologous or allogeneic', 2.2]]); row([['Other: CSF shunt, transfusions, hepatitis, hormone problems', 1]])
  text(DISCLAIMER, left, 26, { z: 6.5, color: GREY })
  if (y < 34) throw new Error('The template does not fit on one page.')
  return pdf.save()
}
