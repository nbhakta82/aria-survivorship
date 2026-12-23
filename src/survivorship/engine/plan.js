import { assessTopic, evaluate, NO, YES } from './rules.js'
import { buildRow, timeline, ageIn, followUpYear, isGrowing, modality, bandLabel, describe, testName } from './schedule.js'
import { followUpLevel } from './ncsi.js'

export const AGE_BANDS = [[0, 19], [20, 34], [35, 39], [40, 49], [50, 60], [61, null]]

export function buildPlan(history, content) {
  const assessments = content.topics.map((t) => assessTopic(t, history, content))
  const atRisk = assessments.filter((a) => a.status === 'risk')
  const possible = assessments.filter((a) => a.status === 'possible')
  const pending = content.pending.topics.map((t) => ({ ...t, value: evaluate(t.when, { history, content }) })).filter((t) => t.value !== NO)

  const byTest = {}
  const add = (item, assessment, key) => (byTest[item.test] ||= []).push({ item, assessment, key })
  content.visit.baseline.forEach((item, i) => add(item, null, `base-${i}`))
  for (const a of [...atRisk, ...possible]) a.topic.surveillance.forEach((item, i) => add(item, a, `${a.topic.id}-${i}`))
  const rows = Object.entries(byTest)
    .map(([id, entries]) => buildRow(content.testById[id], entries, history, content))
    .map(onceOnly).filter((row) => sampleYears(history).some((y) => row.cell(y).status !== 'none'))

  return {
    history, content, assessments, atRisk, possible, pending, rows,
    time: timeline(history),
    level: followUpLevel(history, content),
    reasonsFor: (row) => reasonsFor(row),
    visit: (year) => buildVisit(year, { history, content, atRisk, possible, rows })
  }
}

/** A test that is part of a larger one is not asked for separately in the same year. */
function onceOnly(row, _i, rows) {
  const whole = row.test.partOf && rows.find((r) => r.test.id === row.test.partOf)
  if (!whole) return row
  return { ...row, cell: (year) => { const c = row.cell(year); return c.status === 'due' && whole.cell(year).status === 'due' ? { ...c, status: 'context', label: `Part of: ${whole.test.name}` } : c } }
}

const sampleYears = (h) => Array.from({ length: 90 }, (_, i) => h.start + i)

function reasonsFor(row) {
  const out = []
  for (const { assessment } of row.entries) if (assessment && !out.some((r) => r.topic.id === assessment.topic.id)) out.push(assessment)
  return out
}

function buildVisit(year, { history, content, atRisk, possible, rows }) {
  const cells = rows.map((row) => ({ row, cell: row.cell(year), modality: modality(row.test, history, year, content) }))
  const kinds = (list) => ({ row }) => list.includes(row.test.kind)
  const orders = cells.filter(kinds(['lab', 'imaging', 'test', 'vaccine', 'screening', 'referral']))
  const bedside = cells.filter(kinds(['exam', 'history']))
  const triggers = (field, id) => atRisk.filter((a) => a.topic[field].includes(id)).map((a) => a.topic)
  const palpationOnly = cells.some((c) => c.row.test.id === 'thyroid_check' && !(c.row.chosen && c.modality?.from !== 'A'))
  return {
    year, age: ageIn(history, year), followUp: followUpYear(history, year), growing: isGrowing(history, year),
    due: orders.filter((c) => c.cell.status === 'due'),
    selective: [...orders, ...bedside].filter((c) => ['context', 'shared'].includes(c.cell.status)),
    unknown: [...orders, ...bedside].filter((c) => c.cell.status === 'unknown'),
    notAdvised: orders.filter((c) => c.cell.status === 'not'),
    clinical: bedside.filter((c) => c.cell.status === 'due'),
    upcoming: upcoming(year, cells),
    systems: content.visit.reviewOfSystems.map((s) => ({ ...s, items: s.items.map((i) => ({ ...i, topics: triggers('ros', i.id) })) })),
    exam: content.visit.exam.map((e) => ({ ...e, topics: triggers('exam', e.id), noTest: e.id === 'neck' && triggers('exam', 'neck').length > 0 && palpationOnly })),
    possible
  }
}

/** What to arrange now: half-yearly checks, and everything that falls due within the next two years. Tests that are due every year anyway are left out. */
function upcoming(year, cells) {
  const soon = cells.filter((c) => c.cell.soon).map((c) => ({ when: 'In 6 months', name: testName(c.row, c.cell) }))
  const next = cells.filter((c) => c.cell.next && c.cell.next <= year + 2 && !(c.cell.status === 'due' && c.cell.every <= 1)).map((c) => ({ year: c.cell.next, when: `In ${c.cell.next}`, name: testName(c.row, c.row.cell(c.cell.next)) }))
  return [...soon, ...next.sort((x, y) => x.year - y.year)]
}

export { bandLabel, describe, YES }
