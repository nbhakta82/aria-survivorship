import { COLOR, height } from './layout.js'
import { header } from './header.js'
import { needsHistory, notRecorded, topicAdvice, systemsInOrder, unique, BASIS_NOTE, STRENGTH_NOTE } from './facts.js'

const COLS = [
  { w: 116, title: 'Late effect and risk factors' },
  { w: 102, title: 'Surveillance modality' },
  { w: 136, title: 'Frequency' },
  { w: 80, title: 'Alternative surveillance modalities' },
  { w: 92, title: 'Special populations' },
  { w: 118, title: 'Action for abnormal findings' },
  { w: 126, title: 'Additional considerations' }
]

export function lateEffects(doc, plan) {
  const cursor = doc.section({
    landscape: true,
    header: header({ doc, title: 'Late Effects Guidance', subtitle: 'Additional details for each late effect are in the ARIA Guide survivorship pages.' })
  })
  const scale = cursor.w / COLS.reduce((s, c) => s + c.w, 0)
  const width = (i) => COLS[i].w * scale - 6
  const groups = systemsInOrder(plan.content, plan.atRisk, (a) => a.topic.system)

  if (!groups.length) doc.flow(cursor, doc.para('No late effect with a published recommendation is confirmed by the history entered. See "Needs more history" below and the care plan summary.', cursor.w, { size: 9 }))
  for (const group of groups) {
    doc.table(cursor, { cols: COLS, size: 7.5, title: group.system.name, rows: group.items.map((a) => topicRow(doc, plan, a, width)) })
    cursor.y -= 10
  }
  needsMore(doc, cursor, plan)
  pending(doc, cursor, plan)
}

function topicRow(doc, plan, assessment, width) {
  const { topic, tier, because, missing, possibleTiers } = assessment
  const p = (value, i, opts) => doc.para(value, width(i), { size: 7.5, ...opts })
  const list = (values, i) => values.flatMap((v) => [...p(v, i, { bullet: values.length > 1 }), doc.space(2)])

  const name = [
    ...doc.para(topic.name, width(0), { size: 9, font: 'bold' }),
    ...p(tier.label, 0, { font: 'bold', color: COLOR.dark }),
    ...(because.length ? [doc.space(2), ...because.flatMap((b) => p(b, 0, { bullet: true, font: 'italic' }))] : [])
  ]
  if (possibleTiers.length) {
    name.push(doc.space(3), ...p(`Needs more history. Could be: ${possibleTiers.map((t) => t.label).join(' or ')}.`, 0, { font: 'bold' }))
    if (missing.length) name.push(...p(`Missing: ${missing.join('; ')}`, 0, { font: 'italic' }))
  }
  const source = topic.source
  if (source) name.push(doc.space(3), ...p(`Source: ${source.org} ${source.year}${source.pages?.length ? `, p. ${unique(source.pages).join(', ')}` : ''}`, 0, { size: 6.5, color: COLOR.grey }))

  const modality = []
  const frequency = []
  const alternative = []
  const advice = topicAdvice(plan, assessment)
  const seen = new Set()
  advice.forEach(({ item, test, unsure, frequency: often, method }, i) => {
    const left = [...p(test.name, 1, { font: 'bold' }), ...(method ? p(method.label, 1) : [])]
    const note = [STRENGTH_NOTE[item.strength], BASIS_NOTE[item.basis]].filter(Boolean).join('. ')
    const right = [
      ...p(unsure ? `Needs more history: ${often}` : often, 2, { font: 'bold' }),
      ...p(item.text, 2),
      ...(note ? p(note, 2, { size: 6.5, color: COLOR.grey }) : [])
    ]
    const h = Math.max(height(left), height(right))
    const rule = (items, col) => {
      const out = [...items, doc.space(h - height(items))]
      if (i < advice.length - 1) out.push(doc.item(7, (page, x, yTop) => doc.line(page, x - 3, yTop - 3, x + width(col) + 3, yTop - 3)))
      return out
    }
    modality.push(...rule(left, 1))
    frequency.push(...rule(right, 2))

    if (method && !seen.has(test.id)) {
      seen.add(test.id)
      const others = [method.note, ...(method.higher || []).map((m) => `With stratum ${m.from} resources: ${m.name}${m.basis === 'placeholder' ? ' (placeholder)' : ''}`)].filter(Boolean)
      for (const other of others) alternative.push(...p(other, 3), doc.space(3))
    }
  })
  if (!advice.length) frequency.push(...p('No routine surveillance test is recommended.', 2))

  return {
    again: p(`${topic.name} (continued)`, 0, { font: 'bold' }),
    cells: [
      name,
      modality,
      frequency,
      alternative.length ? alternative : p('-', 3),
      topic.specialPopulations?.length ? topic.specialPopulations.flatMap((s) => [...p(s.name, 4, { font: 'bold' }), ...p(s.text, 4), doc.space(3)]) : p('-', 4),
      topic.actions?.length ? list(topic.actions, 5) : p('-', 5),
      topic.considerations?.length ? list(unique(topic.considerations), 6) : p('-', 6)
    ]
  }
}

function needsMore(doc, cursor, plan) {
  const needs = needsHistory(plan)
  const missing = notRecorded(plan)
  if (!needs.length && !missing.length) return
  doc.heading(cursor, 'Needs more history', {
    size: 11, color: COLOR.dark, keep: 60,
    noteBelow: `These cannot be settled with the history entered. They are not ruled out.${missing.length ? ` Not recorded: ${missing.join(', ').toLowerCase()}.` : ''}`
  })
  if (!needs.length) return
  const cols = [{ w: 150, title: 'Late effect' }, { w: 130, title: 'Risk could be' }, { w: 190, title: 'Missing information' }, { w: 300, title: 'Recommended if confirmed' }]
  const scale = cursor.w / cols.reduce((s, c) => s + c.w, 0)
  const p = (value, i, opts) => doc.para(value, cols[i].w * scale - 6, { size: 7.5, ...opts })
  doc.table(cursor, {
    cols, size: 7.5,
    rows: needs.map((n) => ({
      cells: [
        p(n.topic.name, 0, { font: 'bold' }),
        p(n.could.join(' or ') || (n.assessment?.tier?.label ?? 'Not known'), 1),
        n.missing.length ? n.missing.flatMap((m) => p(m, 2, { bullet: true })) : p('-', 2),
        n.advice.length ? n.advice.flatMap((a) => p(a, 3, { bullet: true })) : p('See the late effect in the ARIA Guide.', 3)
      ]
    }))
  })
  cursor.y -= 10
}

function pending(doc, cursor, plan) {
  if (!plan.pending.length) return
  doc.heading(cursor, 'No published IGHG recommendation yet', { size: 11, color: COLOR.dark, keep: 50, noteBelow: 'These may matter for this survivor. No surveillance schedule is given.' })
  const cols = [{ w: 180, title: 'Topic' }, { w: 250, title: 'Why it is listed' }, { w: 340, title: 'Status' }]
  const scale = cursor.w / 770
  const p = (value, i, opts) => doc.para(value, cols[i].w * scale - 6, { size: 7.5, ...opts })
  doc.table(cursor, {
    cols, size: 7.5,
    rows: plan.pending.map((t) => ({ cells: [p(t.name, 0, { font: 'bold' }), p(`${t.why || '-'}${t.value === 1 ? '' : ' (depends on missing history)'}`, 1), p(`No published IGHG recommendation yet. ${t.note || ''}`, 2)] }))
  })
}
