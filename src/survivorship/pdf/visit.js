import { COLOR, height } from './layout.js'
import { header } from './header.js'
import { summaryBox } from './summary.js'
import { testName } from '../engine/schedule.js'
import { needsHistory, diagnoses, method, unique, rowSummary } from './facts.js'

const about = (plan, v) => {
  const names = diagnoses(plan).join(' and ') || 'childhood cancer (diagnosis not known)'
  const age = v.age === null ? 'age not known' : `about ${v.age} years old`
  const off = v.followUp === null ? 'end of treatment year not known' : v.followUp > 0 ? `${v.followUp} year${v.followUp === 1 ? '' : 's'} after the end of treatment` : 'in the year treatment ends'
  return `Survivor of ${names}, ${age} in ${v.year}, ${off}. Active health issues include:`
}

export function visitNote(doc, plan, year, { url, code }) {
  const v = plan.visit(year)
  const id = `visit${year}`
  const title = v.followUp > 0 ? `${v.followUp}-year Post-treatment Survivorship Progress Note` : 'Survivorship Progress Note'
  const subtitle = `Annual visit ${year}${v.age === null ? '' : `, age about ${v.age}`}`
  const cursor = doc.section({ header: header({ doc, title, subtitle, visitField: `${id}_date` }) })
  summaryBox(doc, cursor, plan, { url, code, compact: true })
  cursor.y -= 3

  interval(doc, cursor, plan, id)

  const gap = 10
  const w = (cursor.w - gap) / 2
  const left = cursor.column(cursor.x, w)
  const right = cursor.column(cursor.x + w + gap, w)
  exam(doc, left, v, id)
  checks(doc, left, plan, v, id)
  diagnostics(doc, right, plan, v, id)
  const shorter = left.n < right.n || (left.n === right.n && left.y > right.y) ? left : right
  guidance(doc, shorter, plan, id)
  cursor.join(left, right)
  cursor.y -= 8

  assessment(doc, cursor, plan, v, id)
  referrals(doc, cursor, id)
  closing(doc, cursor, id)
}

const boxItem = (doc, name, label, width, size = 8) => {
  const items = doc.para(label, width - 13, { size })
  const h = Math.max(12, height(items) + 2)
  return doc.item(h, (page, x, yTop) => {
    doc.checkBox(page, name, x + 1, yTop - 1, 8, label)
    doc.stack(page, items, x + 13, yTop, width - 13)
  })
}

function interval(doc, cursor, plan, id) {
  doc.bar(cursor, 'Interval History', { keep: 100 })
  doc.flow(cursor, [boxItem(doc, `${id}_ros_done`, 'A full review of systems was performed and results were negative except for any positive results listed below.', cursor.w)])
  doc.textField(cursor.page, `${id}_interval_history`, cursor.x, cursor.y - 1, cursor.w, 58, { multiline: true, label: 'Interval history' })
  doc.line(cursor.page, cursor.x, cursor.y - 61, cursor.x + cursor.w, cursor.y - 61)
  cursor.y -= 66

  const list = plan.content.visit.assessments
  cursor.ensure(30)
  doc.text(cursor.page, 'Assess:', cursor.x, cursor.y - 9, { size: 8.5, font: 'bold' })
  let x = cursor.x + 40
  for (const a of list) {
    const need = doc.widthOf(a.name, 8) + 22
    if (x + need > cursor.x + cursor.w) {
      x = cursor.x + 40
      cursor.y -= 13
      cursor.ensure(13)
    }
    doc.checkBox(cursor.page, `${id}_assess_${a.id}`, x, cursor.y - 1.5, 8, a.name)
    doc.text(cursor.page, a.name, x + 12, cursor.y - 9, { size: 8, color: COLOR.dark })
    x += need
  }
  cursor.y -= 18
}

function exam(doc, cursor, v, id) {
  doc.bar(cursor, 'Physical Exam', { keep: 60 })
  const cols = [{ w: 70, title: 'System' }, { w: 115, title: 'Exam' }, { w: 34, title: 'Normal' }, { w: 42, title: 'Abnormal' }]
  const scale = cursor.w / 261
  const width = (i) => cols[i].w * scale - 6
  const box = (name, label) => ({ items: [], fill: (page, x, yTop, w) => doc.checkBox(page, name, x + w / 2 - 4, yTop - 4, 8, label) })
  doc.table(cursor, {
    cols, size: 7.5, headFill: COLOR.shade, headColor: COLOR.ink,
    rows: v.exam.map((e) => ({
      minHeight: 17,
      cells: [
        doc.para(e.name, width(0), { size: e.name.length > 13 ? 6.5 : 7.5, font: 'bold' }),
        [
          ...doc.para(e.text, width(1), { size: 7.5 }),
          ...(e.topics.length ? doc.para(`Look for: ${e.topics.map((t) => t.name).join(', ')}`, width(1), { size: 6.5, font: 'italic', color: COLOR.dark }) : []),
          ...(e.noTest ? doc.para('No diagnostic test ordered: examination only', width(1), { size: 6.5, font: 'bold' }) : [])
        ],
        box(`${id}_exam_${e.id}_normal`, `${e.name} normal`),
        box(`${id}_exam_${e.id}_abnormal`, `${e.name} abnormal`)
      ]
    }))
  })
  cursor.y -= 4
  cursor.ensure(62)
  doc.text(cursor.page, 'Exam findings', cursor.x, cursor.y - 8, { size: 8, font: 'bold' })
  doc.rect(cursor.page, cursor.x, cursor.y - 11, cursor.w, 48, { border: COLOR.rule })
  doc.textField(cursor.page, `${id}_exam_findings`, cursor.x + 1, cursor.y - 12, cursor.w - 2, 46, { multiline: true, size: 8, label: 'Exam findings' })
  cursor.y -= 66
}

function checks(doc, cursor, plan, v, id) {
  if (!v.clinical.length) return
  doc.bar(cursor, 'Clinical Checks Due', { keep: 24 })
  for (const { row } of v.clinical) doc.flow(cursor, [boxItem(doc, `${id}_check_${row.test.id}`, row.test.name, cursor.w), doc.space(2)])
  cursor.y -= 6
}

function testTable(doc, cursor, plan, v, id, group, cells) {
  const cols = [{ w: 90, title: 'Test' }, { w: 37, title: 'Stratum' }, { w: 26, title: 'Nor-\nmal' }, { w: 27, title: 'Pend-\ning' }, { w: 58, title: 'Abnormal' }, { w: 23, title: 'Not\ndone' }]
  const scale = cursor.w / 261
  const width = (i) => cols[i].w * scale - 6
  const levels = plan.content.strata.levels
  const box = (name, label) => ({ items: [], fill: (page, x, yTop, w) => doc.checkBox(page, name, x + w / 2 - 4, yTop - 4, 8, label) })
  doc.table(cursor, {
    cols, size: 7, headFill: COLOR.shade, headColor: COLOR.ink,
    rows: cells.map(({ row, cell }) => {
      const m = method(plan, row.test, v.year)
      const key = `${id}_${group}_${row.test.id}`
      const dots = m ? levels.find((l) => l.id === m.from)?.dots : 0
      return {
        minHeight: 22,
        cells: [
          [
            ...doc.para(testName(row, cell), width(0), { size: 7.5, font: 'bold' }),
            ...(m && m.label !== row.test.name ? doc.para(m.label, width(0), { size: 6.5, color: COLOR.grey }) : []),
            ...(m?.basis === 'placeholder' && m.higher?.length ? doc.para(`Recommended: ${m.higher[m.higher.length - 1].name}. Refer if it is not available here.`, width(0), { size: 6.5, font: 'bold' }) : []),
            ...(group === 'selective' && cell.label ? doc.para(cell.label, width(0), { size: 6.5, font: 'italic' }) : []),
            ...(cell.check?.length ? doc.para(`Find out: ${cell.check.join('; ')}`, width(0), { size: 6.5, font: 'italic' }) : [])
          ],
          { items: [], fill: (page, x, yTop, w) => {
            if (!dots) return
            for (let i = 0; i < levels.length; i++) doc.circle(page, x + w / 2 - 10.5 + i * 7, yTop - 8, 2.4, i < dots)
          } },
          box(`${key}_normal`, `${row.test.name} normal`),
          box(`${key}_pending`, `${row.test.name} pending`),
          { items: [], fill: (page, x, yTop, w, h) => doc.textField(page, `${key}_abnormal`, x + 1, yTop - 1, w - 2, h - 2, { multiline: true, size: 7, label: `${row.test.name} abnormal result` }) },
          box(`${key}_notdone`, `${row.test.name} not done`)
        ]
      }
    })
  })
  cursor.y -= 6
}

function diagnostics(doc, cursor, plan, v, id) {
  const note = (value, opts) => doc.flow(cursor, [...doc.para(value, cursor.w, { size: 7, color: COLOR.grey, ...opts }), doc.space(4)])
  doc.bar(cursor, 'Diagnostic Evaluations', { keep: 60 })
  if (v.due.length) testTable(doc, cursor, plan, v, id, 'due', v.due)
  else note('No test is scheduled for this year from the history entered.', { size: 8, color: COLOR.ink })
  if (v.selective.length) {
    doc.bar(cursor, 'Selective Evaluations', { keep: 60, sub: 'As clinically indicated, in specific circumstances or by shared decision' })
    testTable(doc, cursor, plan, v, id, 'selective', v.selective)
  }
  const waiting = needsHistory(plan)
  const names = unique([...v.unknown.map(({ row }) => row.test.name), ...waiting.map((n) => n.topic.name)])
  if (names.length) {
    const missing = unique([...v.unknown.flatMap(({ row }) => rowSummary(plan, row).missing), ...waiting.flatMap((n) => n.missing)])
    doc.block(cursor, [
      ...doc.para('Needs more history', cursor.w, { size: 8, font: 'bold' }),
      ...doc.para(`${names.join(', ')}.`, cursor.w, { size: 7 }),
      ...(missing.length ? doc.para(`Missing: ${missing.join('; ')}.`, cursor.w, { size: 7, font: 'italic' }) : []),
      doc.space(4)
    ])
  }
  if (v.notAdvised.length) note(`Not routinely recommended: ${v.notAdvised.map(({ row }) => row.test.name).join(', ')}.`)
  note('Dots: resource stratum of the method, A (one dot) to D (four). Contents of each stratum to be decided.')
}

function guidance(doc, cursor, plan, id) {
  doc.bar(cursor, 'Anticipatory Guidance and Education', { keep: 24 })
  plan.content.visit.guidance.forEach((g, i) => doc.flow(cursor, [boxItem(doc, `${id}_guidance_${i}`, g, cursor.w), doc.space(3)]))
}

function assessment(doc, cursor, plan, v, id) {
  doc.bar(cursor, 'Assessment and Plan', { keep: 110 })
  doc.flow(cursor, doc.para(about(plan, v), cursor.w, { size: 8.5 }))
  doc.textField(cursor.page, `${id}_assessment`, cursor.x, cursor.y - 2, cursor.w, 70, { multiline: true, label: 'Assessment: active health issues' })
  doc.line(cursor.page, cursor.x, cursor.y - 74, cursor.x + cursor.w, cursor.y - 74)
  cursor.y -= 80

  const leftW = cursor.w * 0.4
  const soon = v.upcoming.length ? v.upcoming.map((u) => `${u.name}: ${u.when.toLowerCase()}`) : ['No test falls due in the next two years. See the surveillance schedule for later years.']
  const items = [...doc.para('Upcoming screening', leftW, { size: 9, font: 'bold' }), doc.space(2), ...soon.flatMap((t) => doc.para(t, leftW, { size: 8, bullet: true }))]
  const h = Math.max(height(items), 90)
  if (h <= cursor.fullRoom) {
    cursor.ensure(h)
    doc.stack(cursor.page, items, cursor.x, cursor.y, leftW)
  } else doc.flow(cursor, items)
  const top = h <= cursor.fullRoom ? cursor.y : (cursor.ensure(90), cursor.y)
  const x = cursor.x + leftW + 10
  const w = cursor.w - leftW - 10
  doc.text(cursor.page, 'Plan', x, top - 10, { size: 9, font: 'bold' })
  doc.rect(cursor.page, x, top - 14, w, 72, { border: COLOR.rule })
  doc.textField(cursor.page, `${id}_plan`, x + 1, top - 15, w - 2, 70, { multiline: true, label: 'Plan' })
  cursor.y -= (h <= cursor.fullRoom ? h : 90) + 8
}

function referrals(doc, cursor, id) {
  cursor.ensure(90)
  let x = cursor.x + doc.text(cursor.page, 'Referrals', cursor.x, cursor.y - 9, { size: 9, font: 'bold' }) + 12
  for (const [key, label] of [['no', 'No'], ['yes', 'Yes (add below)']]) {
    doc.checkBox(cursor.page, `${id}_referrals_${key}`, x, cursor.y - 1.5, 8, `Referrals: ${label}`)
    x += 12 + doc.text(cursor.page, label, x + 12, cursor.y - 9, { size: 8 }) + 12
  }
  cursor.y -= 15
  const cols = [{ w: 100, title: 'Discipline' }, { w: 100, title: 'Provider' }, { w: 140, title: 'Indication' }, { w: 80, title: 'Referral date' }, { w: 100, title: 'Follow-up completed' }]
  const field = (name, label) => ({ items: [], fill: (page, fx, yTop, w, h) => doc.textField(page, name, fx + 1, yTop - 1, w - 2, h - 2, { size: 8, label }) })
  doc.table(cursor, {
    cols, size: 7.5, headFill: COLOR.shade, headColor: COLOR.ink,
    rows: [1, 2, 3].map((n) => ({
      minHeight: 19,
      cells: [
        field(`${id}_referral${n}_discipline`, 'Referral discipline'),
        field(`${id}_referral${n}_provider`, 'Referral provider'),
        field(`${id}_referral${n}_indication`, 'Referral indication'),
        field(`${id}_referral${n}_date`, 'Referral date'),
        { items: [], fill: (page, fx, yTop, w) => {
          let cx = fx + w / 2 - 34
          for (const [key, label] of [['yes', 'Yes'], ['no', 'No']]) {
            doc.checkBox(page, `${id}_referral${n}_done_${key}`, cx, yTop - 5.5, 8, `Follow-up completed: ${label}`)
            doc.text(page, label, cx + 11, yTop - 12.5, { size: 8 })
            cx += 38
          }
        } }
      ]
    }))
  })
  cursor.y -= 10
}

function closing(doc, cursor, id) {
  const signature = 66
  cursor.ensure(signature + 60)
  const notes = cursor.room - signature - 22
  doc.bar(cursor, 'Additional Notes', { keep: 0 })
  doc.textField(cursor.page, `${id}_notes`, cursor.x, cursor.y, cursor.w, notes, { multiline: true, label: 'Additional notes' })
  cursor.y -= notes + 6

  const { page, x, w } = cursor
  let base = cursor.y - 14
  const after = x + doc.text(page, 'Return to clinic in', x, base, { size: 9.5, font: 'bold' }) + 6
  let at = doc.blank(page, '', `${id}_return_interval`, after, base, 40) + 10
  for (const [key, label] of [['months', 'month(s)'], ['years', 'year(s)']]) {
    doc.checkBox(page, `${id}_return_${key}`, at, base + 8, 9, `Return in ${label}`)
    at += 13 + doc.text(page, label, at + 13, base, { size: 9.5, font: 'bold' }) + 12
  }
  base -= 24
  const plain = { size: 9, font: 'regular' }
  at = doc.blank(page, 'Provider name:', `${id}_provider_name`, x, base, w * 0.26, plain) + 12
  at = doc.blank(page, 'Signature:', `${id}_signature`, at, base, w * 0.26, plain) + 12
  doc.blank(page, 'Date:', `${id}_signature_date`, at, base, x + w - at - doc.widthOf('Date:', 9) - 4, plain)
  base -= 22
  doc.blank(page, 'Contact information:', `${id}_contact`, x, base, w * 0.55, plain)
  cursor.y = base - 6
}

export function reviewOfSystems(doc, plan, year) {
  const systems = plan.visit(year ?? plan.history.start).systems
  const id = year ? `visit${year}` : 'ros'
  const cursor = doc.section({ header: header({ doc, title: 'Review of Systems', subtitle: year ? `Annual visit ${year}` : null, visitField: `${id}_date` }) })
  doc.flow(cursor, [...doc.para('Please check any symptoms or concerns you have experienced since your last visit (or within the past year).', cursor.w, { size: 9 }), doc.space(8)])

  const gap = 20
  const w = (cursor.w - gap) / 2
  const linked = unique(systems.flatMap((s) => s.items).flatMap((i) => i.topics.map((t) => t.name)))
  const textW = w - 62
  const answer = (name, label) => (page, x, yTop) => doc.checkBox(page, name, x, yTop - 2, 9, label)
  const groups = systems.map((s) => {
    const title = doc.para(s.name, textW, { size: 9.5, font: 'bold' })
    const head = doc.item(height(title) + 5, (page, x, yTop) => {
      doc.stack(page, title, x, yTop - 2, textW)
      doc.text(page, 'Yes', x + w - 52, yTop - 11, { size: 9, font: 'bold' })
      doc.text(page, 'No', x + w - 22, yTop - 11, { size: 9, font: 'bold' })
      doc.line(page, x, yTop - height(title) - 3, x + w, yTop - height(title) - 3)
    })
    return [head, ...s.items.map((item) => {
      const lines = doc.para(item.name, textW - 9, { size: 9 })
      return doc.item(Math.max(16, height(lines) + 5), (page, x, yTop) => {
        if (item.topics.length) doc.circle(page, x + 2.5, yTop - 8, 2, true, COLOR.purple)
        doc.stack(page, lines, x + 9, yTop - 2, textW - 9)
        answer(`${id}_ros_${item.id}_yes`, `${item.name}: yes`)(page, x + w - 49, yTop)
        answer(`${id}_ros_${item.id}_no`, `${item.name}: no`)(page, x + w - 20, yTop)
      })
    }), doc.space(5)]
  })

  const total = groups.reduce((s, g) => s + height(g), 0)
  let split = 0
  let used = 0
  while (split < groups.length && used + height(groups[split]) / 2 <= total / 2) used += height(groups[split++])
  const ends = [groups.slice(0, split), groups.slice(split)].map((group, i) => {
    const column = cursor.column(cursor.x + i * (w + gap), w)
    for (const g of group) doc.block(column, g)
    return column
  })

  const other = ends[1]
  other.ensure(90)
  const size = Math.min(150, other.room - 16)
  doc.text(other.page, 'Other:', other.x, other.y - 11, { size: 9.5, font: 'bold' })
  doc.rect(other.page, other.x, other.y - 16, w, size, { border: COLOR.rule })
  doc.textField(other.page, `${id}_ros_other`, other.x + 1, other.y - 17, w - 2, size - 2, { multiline: true, label: 'Other symptoms or concerns' })
  other.y -= size + 22
  cursor.join(...ends)
  cursor.y -= 6

  if (linked.length) {
    cursor.ensure(30)
    doc.circle(cursor.page, cursor.x + 2.5, cursor.y - 6, 2, true, COLOR.purple)
    doc.flow(cursor, doc.para(`Symptom linked to a late effect this survivor is at risk for: ${linked.join(', ')}.`, cursor.w, { size: 7.5, color: COLOR.grey, indent: 9 }))
  }
}
