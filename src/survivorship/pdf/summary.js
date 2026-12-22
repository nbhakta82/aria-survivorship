import qrcode from 'qrcode-generator'
import { COLOR, height } from './layout.js'
import { followUp, treatmentSummary } from './facts.js'

/** Returns null when the link is too long for any QR code; the link text is then printed instead. */
export function makeQr(url) {
  if (!url) return null
  for (const level of url.length <= 300 ? ['M', 'L'] : ['L']) {
    try {
      const code = qrcode(0, level)
      code.addData(url)
      code.make()
      return code
    } catch { /* too long for this error-correction level */ }
  }
  return null
}

export const qrSize = (code, min = 72, max = 98) => Math.min(max, Math.max(min, code.getModuleCount() * 0.95))

const lines = (doc, list, width) => list.flatMap((l) => doc.para(l.text, width, {
  size: 8, bullet: l.bullet, font: l.strong ? 'bold' : l.italic ? 'italic' : 'regular'
}))

/** The boxed treatment summary with follow-up level and QR code. */
export function summaryBox(doc, cursor, plan, { url, code, compact = false }) {
  const s = treatmentSummary(plan)
  const level = followUp(plan)
  const gap = 10
  const pad = 8
  const inner = cursor.w - 2 * pad - 3 * gap
  const last = 108
  const rest = inner - last
  const widths = [rest * 0.3, rest * 0.37, rest * 0.33, last]
  const head = (value, w, size = 8.5) => doc.para(value, w, { size, font: 'bold', color: COLOR.dark })
  const section = (title, list, w) => [...head(title, w), ...lines(doc, list, w), doc.space(4)]

  const columns = [
    [
      ...head('Treatment summary', widths[0], 10.5), doc.space(2),
      ...section('Diagnosis', s.about, widths[0]),
      ...(s.conditions ? section('Other conditions', s.conditions, widths[0]) : [])
    ],
    section('Chemotherapy', s.chemo, widths[1]),
    [...section('Radiation therapy', s.rt, widths[2]), ...section('Surgery', s.surgery, widths[2]), ...section('Stem cell transplant', s.hct, widths[2])],
    [...head('Follow-up level', last), doc.space(2), pill(doc, level, last), doc.space(3), ...doc.para(level.care, last, { size: 7.5 })]
  ]
  if (code) {
    const size = qrSize(code, 62, compact ? 68 : 74)
    columns[3].push(doc.space(5), ...head('Survivorship care plan', last, 7.5), doc.item(size + 3, (page, x, yTop) => {
      doc.qr(page, code, x, yTop - 2, size)
      doc.link(page, x, yTop - 2, size, size, url)
    }))
  }
  const scheme = plan.content.riskLevels.source?.scheme
  const why = compact ? [] : [level.reason, ...level.notes, level.number && scheme ? `Scheme: ${scheme}.` : ''].filter(Boolean)
  const explain = (w) => (why.length ? doc.para(`Follow-up level: ${why.join(' ')}`, w, { size: 7.5, color: COLOR.grey }) : [])

  const boxH = Math.max(...columns.map(height)) + 2 * pad
  if (boxH <= cursor.fullRoom) {
    cursor.ensure(boxH)
    doc.round(cursor.page, cursor.x, cursor.y, cursor.w, boxH, 10, { border: COLOR.ink, borderWidth: 1.2 })
    let x = cursor.x + pad
    columns.forEach((items, i) => {
      doc.stack(cursor.page, items, x, cursor.y - pad, widths[i])
      x += widths[i] + gap
    })
    const beside = widths[0] + widths[1] + widths[2] + 2 * gap
    const note = explain(beside)
    const inside = note.length && Math.max(...columns.slice(0, 3).map(height)) + height(note) + 2 * pad <= boxH
    if (inside) doc.stack(cursor.page, note, cursor.x + pad, cursor.y - boxH + pad + height(note), beside)
    cursor.y -= boxH + 4
    if (!inside) doc.flow(cursor, explain(cursor.w))
  } else {
    /* A very long history does not fit a box, so the columns run on over the pages. */
    let x = cursor.x + pad
    const ends = columns.map((items, i) => {
      const column = cursor.column(x, widths[i])
      x += widths[i] + gap
      doc.flow(column, items)
      return column
    })
    cursor.join(...ends)
    doc.flow(cursor, explain(cursor.w))
  }
}

function pill(doc, level, width) {
  const strong = level.number === 3
  const fillColor = strong ? COLOR.dark : level.number === 2 ? COLOR.lilac : level.number === 1 ? COLOR.pale : COLOR.shade
  return doc.item(20, (page, x, yTop) => {
    doc.round(page, x, yTop - 1, width - 4, 18, 9, { fill: fillColor, border: COLOR.dark })
    let size = 9.5
    while (size > 7 && doc.widthOf(level.title, size, 'bold') > width - 12) size -= 0.5
    doc.text(page, level.title, x, yTop - 13.5, { size, font: 'bold', color: strong ? COLOR.white : COLOR.ink, width: width - 4, align: 'center' })
  })
}
