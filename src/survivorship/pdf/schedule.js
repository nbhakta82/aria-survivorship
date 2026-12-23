import { COLOR } from './layout.js'
import { header } from './header.js'
import { testName } from '../engine/schedule.js'
import { methodsOverTime, referral, rowSummary, provider, method, systemsInOrder } from './facts.js'

const SHOWN = 10

function mark(doc, page, status, cx, cy) {
  const ink = COLOR.dark
  if (status === 'due') doc.circle(page, cx, cy, 4.2, true, ink)
  else if (status === 'context') doc.circle(page, cx, cy, 4, false, ink)
  else if (status === 'shared') {
    doc.circle(page, cx, cy, 5.2, false, ink)
    doc.text(page, 'S', cx - 5, cy - 2.6, { size: 7.5, font: 'bold', width: 10, align: 'center', color: ink })
  } else if (status === 'unknown') doc.text(page, '?', cx - 5, cy - 4, { size: 12, font: 'bold', width: 10, align: 'center' })
  else if (status === 'not') {
    doc.line(page, cx - 3, cy - 3, cx + 3, cy + 3, COLOR.grey, 0.9)
    doc.line(page, cx - 3, cy + 3, cx + 3, cy - 3, COLOR.grey, 0.9)
  }
}

export function schedule(doc, plan, from = plan.history.start) {
  const { history } = plan
  const years = Array.from({ length: SHOWN }, (_, i) => from + i)
  const cursor = doc.section({
    landscape: true,
    header: header({ doc, title: 'Surveillance Schedule', subtitle: `${years[0]} to ${years[SHOWN - 1]}, and what follows. Ages are those reached in the year. Methods are for resource stratum ${history.stratum || 'D'} (contents of each stratum to be decided).` })
  })
  legend(doc, cursor)

  const age = (y) => (history.yob ? `age ${y - history.yob}` : '')
  const cols = [{ w: 196, title: 'Test and method' }, { w: 72, title: 'Who' }, ...years.map((y) => ({ w: 39, title: [y, age(y)].filter(Boolean).join('\n') })), { w: 112, title: `After ${years[SHOWN - 1]}` }]
  const scale = cursor.w / cols.reduce((s, c) => s + c.w, 0)
  const width = (i) => cols[i].w * scale - 6

  const summaries = new Map(plan.rows.map((r) => [r, rowSummary(plan, r, from)]))
  const toRow = (row) => {
    const s = summaries.get(row)
    const m = method(plan, row.test, s.nextDue || from)
    const about = [methodsOverTime(plan, row, from), s.source].filter(Boolean).join('. ')
    const name = [
      ...doc.para(testName(row, row.cell(s.nextDue || from)), width(0), { size: 8, font: 'bold' }),
      ...(about ? doc.para(about, width(0), { size: 6.5, color: COLOR.grey }) : []),
      ...(referral(m) ? doc.para(referral(m), width(0), { size: 6.5, font: 'bold' }) : []),
      ...(s.missing.length && (s.mayChange || s.kind === 'unknown') ? doc.para(`${s.kind === 'unknown' ? 'Missing' : 'May change with'}: ${s.missing.join('; ')}`, width(0), { size: 6.5, font: 'italic' }) : [])
    ]
    const cells = years.map((y) => {
      const { status } = row.cell(y)
      return { items: [], fill: (page, x, yTop, w) => mark(doc, page, status, x + w / 2, yTop - 8) }
    })
    return {
      minHeight: 16,
      cells: [name, doc.para(provider(plan, row.test), width(1), { size: 7 }), ...cells, doc.para(later(row, years[SHOWN - 1]), width(SHOWN + 2), { size: 7 })]
    }
  }

  const known = plan.rows.filter((r) => summaries.get(r).kind !== 'unknown')
  const rows = systemsInOrder(plan.content, known, (r) => r.system).flatMap((g) => [{ group: g.system.name }, ...g.items.map(toRow)])
  const unknown = plan.rows.filter((r) => summaries.get(r).kind === 'unknown')
  if (unknown.length) rows.push({ group: 'Needs more history' }, ...unknown.map(toRow))
  doc.table(cursor, { cols, rows, size: 7.5, pad: 2 })
}

/** What happens after the years shown, in words. */
function later(row, last) {
  const labels = []
  for (let year = last + 1; year <= last + 50; year++) {
    const cell = row.cell(year)
    const label = cell.status === 'not' ? 'Not routinely recommended' : cell.label
    if (label && !labels.includes(label)) labels.push(label)
  }
  const [now, next] = labels
  if (!now) return 'No further checks scheduled'
  return next ? `${now}; then ${next[0].toLowerCase()}${next.slice(1)}` : now
}

function legend(doc, cursor) {
  const entries = [['due', 'Recommended that year'], ['context', 'As clinically indicated'], ['shared', 'Shared decision'], ['unknown', 'Needs more history'], ['not', 'Not routinely recommended'], [null, 'Blank: not due']]
  cursor.ensure(16)
  let x = cursor.x
  for (const [status, label] of entries) {
    if (status) {
      mark(doc, cursor.page, status, x + 6, cursor.y - 6)
      x += 15
    }
    x += doc.text(cursor.page, label, x, cursor.y - 9, { size: 8 }) + 16
  }
  cursor.y -= 18
}
