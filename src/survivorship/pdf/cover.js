import { COLOR, height } from './layout.js'
import { header } from './header.js'
import { summaryBox } from './summary.js'
import { testName } from '../engine/schedule.js'
import { referral, needsHistory, notRecorded, rowSummary, method, systemsInOrder, unique } from './facts.js'
import { wrap } from './text.js'

const CONTACTS = [
  ['radiation', 'Treating radiation oncologist'], ['primary', 'Primary care provider'], ['surgeon', 'Surgeon'],
  ['oncologist', 'Medical oncologist'], ['other', 'Other providers']
]

/** Page one of the printed plan. Returns a function that fills in the table of contents at the end. */
export function cover(doc, plan, { url, code, parts, from = plan.history.start }) {
  const cursor = doc.section({ header: header({ doc, title: 'Survivorship Care Plan', center: true }) })
  summaryBox(doc, cursor, plan, { url, code })
  cursor.y -= 6
  information(doc, cursor, url, code)
  contacts(doc, cursor)
  const toc = contents(doc, cursor, parts)
  overview(doc, cursor, plan)
  surveillance(doc, cursor, plan, parts, from)
  return toc
}

function information(doc, cursor, url, code) {
  const gap = 10
  const w = (cursor.w - 2 * gap) / 3
  const p = (value, width, opts) => doc.para(value, width, { size: 8, ...opts })
  const title = (value, width) => [...doc.para(value, width, { size: 9.5, font: 'bold' }), doc.space(3)]
  const what = [
    ...title('What is a Survivorship Care Plan?', w - 10),
    ...p('Cancer survivors can develop health problems (late effects) months or years after treatment.', w - 10),
    doc.space(4),
    ...p('A care plan helps clinicians know what regular monitoring is needed, so late effects can be recognized early. If a late effect is found, the care team decides the next steps.', w - 10)
  ]
  const keep = [
    'Keep this care plan easy to find in the patient record.',
    'Share it with all current and future providers involved in the care.',
    'Make sure the patient and family have an up-to-date copy; confirm at each visit.'
  ].flatMap((t) => [...p(t, w - 14, { bullet: true }), doc.space(3)])
  const size = code ? 66 : 0
  const update = [...title('Updating the care plan', w)]
  if (code) {
    const beside = wrap('Scan the code to open the online version in the ARIA Guide.', doc.font.regular, 8, w - size - 8)
    update.push(doc.item(size + 4, (page, x, yTop) => {
      doc.qr(page, code, x, yTop, size)
      doc.link(page, x, yTop, size, size, url)
      beside.forEach((l, i) => doc.text(page, l, x + size + 8, yTop - 10 - i * 10, { size: 8 }))
    }))
  } else if (url) {
    update.push(...p('The link to this plan is too long for a QR code. Use the link printed below.', w))
  } else update.push(...p('Open this plan in the ARIA Guide to update it.', w))
  update.push(doc.space(2), ...['Review the latest recommendations.', 'Adjust clinician roles, schedules and methods.'].flatMap((t) => p(t, w, { bullet: true })))

  const h = Math.max(height(what) + 12, height(keep) + 14, height(update))
  cursor.ensure(h)
  const { page, x, y } = cursor
  doc.stack(page, what, x, y, w - 10)
  doc.round(page, x + w + gap, y, w, h, 24, { fill: COLOR.lilac })
  doc.stack(page, keep, x + w + gap + 7, y - (h - height(keep)) / 2, w - 14)
  doc.stack(page, update, x + 2 * (w + gap), y, w)
  cursor.y -= h + 8

  if (url && !code) {
    doc.flow(cursor, [...doc.para('Plan link', cursor.w, { size: 8, font: 'bold' }), ...doc.para(url, cursor.w, { size: 6, color: COLOR.grey }), doc.space(6)])
  }
}

function contacts(doc, cursor) {
  const rowH = 17
  const h = CONTACTS.length * rowH + 8
  cursor.ensure(h)
  const { page, x, y, w } = cursor
  doc.rect(page, x, y, w, h, { border: COLOR.ink })
  const labelW = 148
  const phoneW = 110
  CONTACTS.forEach(([id, label], i) => {
    const base = y - 14 - i * rowH
    doc.text(page, `${label}:`, x + 7, base, { size: 9, font: 'bold' })
    const nameW = w - labelW - phoneW - 60
    doc.line(page, x + labelW, base - 2, x + labelW + nameW, base - 2, COLOR.grey)
    doc.textField(page, `contact_${id}_name`, x + labelW, base + 12, nameW, 14, { label })
    doc.blank(page, 'Phone:', `contact_${id}_phone`, x + labelW + nameW + 8, base, phoneW)
  })
  cursor.y -= h + 8
}

function contents(doc, cursor, parts) {
  const entries = [
    ['cover', 'Summary', 'Overview of late-effect risks and monitoring'],
    ['lateEffects', 'Late effects guidance', 'Why, how and how often; what to do if abnormal'],
    ['schedule', 'Year-by-year schedule', 'The next ten years at a glance'],
    ['visit', 'Annual visit progress notes', 'Year-by-year tasks for each survivorship visit'],
    ['ros', 'Review of systems', 'Symptom checklist completed at each visit']
  ].filter(([id]) => parts.includes(id))
  const h = entries.length * 12 + 24
  cursor.ensure(h)
  const { page, x, y, w } = cursor
  doc.rect(page, x, y, w, h, { border: COLOR.ink })
  doc.text(page, 'Contents', x + 7, y - 13, { size: 9.5, font: 'bold' })
  cursor.y -= h + 10

  return (ranges) => entries.forEach(([id, name, about], i) => {
    const base = y - 27 - i * 12
    const used = doc.text(page, name, x + 7, base, { size: 8.5, font: 'bold' })
    const more = doc.text(page, `  ${about}`, x + 7 + used, base, { size: 8, font: 'italic', color: COLOR.grey })
    const range = ranges[id]
    const label = !range ? 'none' : typeof range === 'string' ? range : range[0] === range[1] ? `p. ${range[0]}` : `p. ${range[0]}-${range[1]}`
    const labelW = doc.widthOf(label, 8.5)
    for (let dot = x + 12 + used + more; dot < x + w - 14 - labelW; dot += 4) doc.circle(page, dot, base + 1, 0.4, true, COLOR.rule)
    doc.text(page, label, x + w - 7 - labelW, base, { size: 8.5 })
  })
}

function overview(doc, cursor, plan) {
  const { content } = plan
  const gap = 14
  const w = (cursor.w - 2 * gap) / 3
  const bullets = (entries) => entries.flatMap((e) => doc.para(e, w, { size: 8, bullet: true }))
  const small = (value) => doc.para(value, w, { size: 7, font: 'italic', color: COLOR.grey })
  const group = (title, ...items) => [...doc.para(title.toUpperCase(), w, { size: 8, font: 'bold', color: COLOR.dark }), ...items.flat(), doc.space(5)]
  const waiting = (title, list) => group(title, bullets(list.map((n) => n.topic.name)), small(`Missing: ${unique(list.flatMap((n) => n.missing)).join('; ') || 'more history'}`))

  const all = needsHistory(plan)
  const needs = all.filter((n) => n.assessment?.status !== 'risk')
  const higher = all.filter((n) => n.assessment?.status === 'risk' && n.could.length)
  const groups = systemsInOrder(content, plan.atRisk, (a) => a.topic.system)
    .map((g) => group(g.system.name, bullets(g.items.map((a) => `${a.topic.name} (${a.tier.label})`))))
  if (!groups.length) groups.push([...doc.para('No late effect with a published recommendation is confirmed by the history entered.', w), doc.space(5)])
  if (needs.length) groups.push(waiting('Needs more history', needs))
  if (higher.length) groups.push(waiting('Risk could be higher: needs more history', higher))
  if (plan.pending.length) {
    const sure = plan.pending.filter((t) => t.value === 1).map((t) => t.name)
    const unsure = plan.pending.filter((t) => t.value !== 1).map((t) => t.name)
    groups.push(group('No published IGHG recommendation yet', bullets(sure), unsure.length ? [...small('Depending on missing history:'), ...bullets(unsure)] : []))
  }

  const total = groups.reduce((s, g) => s + height(g), 0)
  const columns = [[], [], []]
  let at = 0
  let done = 0
  for (const g of groups) {
    if (columns[at].length && at < 2 && done + height(g) / 2 > (total / 3) * (at + 1)) at++
    columns[at].push(...g)
    done += height(g)
  }
  const tallest = Math.max(...columns.map(height))
  const headH = 32
  const fits = tallest + headH <= cursor.fullRoom
  if (fits) cursor.ensure(tallest + headH)
  doc.heading(cursor, 'Overview of late-effect risks', { note: 'Circle late effects that develop over time.', noteBelow: 'Late effects this survivor may develop, from the treatment recorded.' })
  if (!fits) return doc.flow(cursor, groups.flat())
  columns.forEach((items, i) => doc.stack(cursor.page, items, cursor.x + i * (w + gap), cursor.y, w))
  cursor.y -= tallest + 6
}

function surveillance(doc, cursor, plan, parts, from) {
  const summaries = plan.rows.map((row) => ({ row, ...rowSummary(plan, row, from) }))
  doc.heading(cursor, 'Surveillance schedule', {
    keep: 70,
    noteBelow: `Recommended monitoring from ${from}.${parts.includes('schedule') ? ' The year-by-year table follows later in this document.' : ''}`
  })
  const name = (s) => {
    const m = method(plan, s.row.test, s.nextDue || from)
    return [
      ...doc.para(testName(s.row, s.row.cell(s.nextDue || from)), 185, { size: 8, font: 'bold', box: true }),
      ...(m ? doc.para(m.label, 185, { size: 7, color: COLOR.grey, indent: 9 }) : []),
      ...(referral(m) ? doc.para(referral(m), 185, { size: 7, font: 'bold', indent: 9 }) : [])
    ]
  }
  const rows = []
  const groups = [
    ['regular', 'Regular checks'],
    ['context', 'As clinically indicated, in specific circumstances or by shared decision'],
    ['unknown', 'Needs more history'],
    ['not', 'Not routinely recommended']
  ]
  for (const [kind, title] of groups) {
    const members = summaries.filter((s) => s.kind === kind)
    if (!members.length) continue
    rows.push({ group: title })
    for (const s of members) {
      const often = kind === 'unknown'
        ? doc.para(`Missing: ${s.missing.join('; ') || 'more history'}`, 139, { size: 7.5 })
        : doc.para(s.label, 139, { size: 8 })
      if (s.mayChange) often.push(...doc.para(`May change with more history: ${s.missing.join('; ')}`, 139, { size: 7, font: 'italic' }))
      const because = [...doc.para(s.because, 125, { size: 7.5 }), ...(s.source ? doc.para(s.source, 125, { size: 7, font: 'italic', color: COLOR.grey }) : [])]
      rows.push({ cells: [name(s), often, doc.para(s.nextDue ? String(s.nextDue) : '-', 50, { size: 8 }), because] })
    }
  }
  const missing = notRecorded(plan)
  doc.table(cursor, {
    cols: [{ w: 191, title: 'Test and method' }, { w: 145, title: 'How often' }, { w: 56, title: 'Next due' }, { w: 131, title: 'Because of' }],
    rows,
    pad: 2.5
  })
  cursor.y -= 4
  doc.flow(cursor, doc.para(`Methods shown are for resource stratum ${plan.history.stratum || 'D'}. Which tests belong to each stratum is still to be decided by ARIA.${missing.length ? ` Not recorded in this history: ${missing.join(', ').toLowerCase()}.` : ''}`, cursor.w, { size: 7, color: COLOR.grey }))
}
