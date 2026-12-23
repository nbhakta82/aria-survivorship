/* Turns the plan object into the facts and wording shared by the pages. Nothing here adds clinical content. */
import { explain, doxorubicinEquivalent, NO, UNKNOWN, applies } from '../engine/rules.js'
import { describe, modality, isGrowing, isPubertyComplete } from '../engine/schedule.js'
import { missingEssentials } from '../engine/history.js'
import { number } from './text.js'

const YEARS_AHEAD = 60
export const BASIS_NOTE = { 'aria-amg': 'ARIA guideline', cog: 'COG value, not IGHG', placeholder: 'Placeholder' }
export const STRENGTH_NOTE = { strong: 'Strong recommendation', moderate: 'Moderate recommendation', shared: 'Shared decision', notRecommended: 'Not recommended', context: 'As clinically indicated' }

export const unique = (list) => [...new Set(list)]
const assumed = (entry) => (entry.assumed ? ' (assumed)' : '')

export function regimenName(plan) {
  const { history, content } = plan
  if (!history.regimen) return null
  const found = content.findRegimen?.(history.regimen)
  return found ? `${history.regimen} (${found.regimen.name})` : history.regimen
}

export function diagnoses(plan) {
  const { history, content } = plan
  return unique([history.diagnosis, ...(history.otherDiagnoses || [])].filter(Boolean)).map((id) => content.diagnosisById[id]?.name || id)
}

function chemotherapy({ history, content }) {
  const { status, agents = {} } = history.chemo || {}
  const lines = Object.entries(agents).map(([id, entry]) => {
    const agent = content.agentById[id]
    const dose = entry.dose == null ? 'dose not known' : `${number(entry.dose)} ${agent?.unit || ''}`.trim()
    return { text: `${agent?.name || id}: ${dose}${assumed(entry)}`, bullet: true }
  })
  if (status === 'no') return [{ text: 'None' }]
  if (!lines.length) return [{ text: status === 'yes' ? 'Given; drugs not known' : 'Not known' }]
  if (status !== 'yes') lines.push({ text: 'List may be incomplete', italic: true })
  const dox = doxorubicinEquivalent(history, content)
  if (dox.parts.length) {
    const total = dox.known ? `${dox.complete ? '' : 'at least '}${number(dox.known)} mg/m2` : 'not known'
    lines.push({ text: `Anthracyclines (doxorubicin equivalents): ${total}`, italic: true })
  }
  return lines
}

function radiation({ history, content }) {
  const { status, sites = [] } = history.rt || {}
  if (status === 'no') return [{ text: 'None' }]
  const lines = sites.map((s) => ({ text: `${content.siteById[s.site]?.name || s.site}: ${s.dose == null ? 'dose not known' : `${number(s.dose)} Gy`}${assumed(s)}`, bullet: true }))
  if (!lines.length) return [{ text: status === 'yes' ? 'Given; sites and doses not known' : 'Not known' }]
  if (status !== 'yes') lines.push({ text: 'List may be incomplete', italic: true })
  return lines
}

function listed(section, names) {
  if (section?.status === 'no') return [{ text: 'None' }]
  const lines = (section?.items || []).map((id) => ({ text: names[id]?.name || id, bullet: true }))
  if (!lines.length) return [{ text: section?.status === 'yes' ? 'Yes; details not known' : 'Not known' }]
  if (section.status !== 'yes') lines.push({ text: 'List may be incomplete', italic: true })
  return lines
}

function transplant({ history }) {
  const { status, type } = history.hct || {}
  if (status === 'no') return [{ text: 'None' }]
  if (status !== 'yes') return [{ text: 'Not known' }]
  const kind = { autologous: 'Autologous', allogeneic: 'Allogeneic' }[type]
  return [{ text: kind ? `${kind} stem cell transplant` : 'Stem cell transplant, type not known' }]
}

export function treatmentSummary(plan) {
  const { history, content } = plan
  const names = diagnoses(plan)
  const about = [{ text: names.length ? names.join('; ') : 'Not known', strong: true }]
  if (history.regimen) about.push({ text: `Treatment plan: ${regimenName(plan)}` })
  about.push({ text: `Diagnosed: ${history.yod ?? 'year not known'}` })
  about.push({ text: `Treatment completed: ${history.eot ?? 'year not known'}` })
  about.push({ text: `Sex at birth: ${history.sex || 'not known'}` })
  if ([history.diagnosis, ...(history.otherDiagnoses || [])].some((d) => d === 'RBU' || d === 'RBB')) {
    about.push({ text: `Heritable disease: ${history.heritable === 'yes' ? 'yes' : history.heritable === 'no' ? 'no' : 'not known'}` })
  }
  if ([history.diagnosis, ...(history.otherDiagnoses || [])].includes('NBL')) about.push({ text: `High-risk neuroblastoma: ${history.highRisk === 'yes' ? 'yes' : history.highRisk === 'no' ? 'no' : 'not known'}` })
  const conditions = history.conditions?.items?.length || history.conditions?.status === 'unknown' ? listed(history.conditions, content.conditionById) : null
  return {
    about,
    conditions,
    chemo: chemotherapy(plan),
    rt: radiation(plan),
    surgery: listed(history.surgery, content.surgeryById),
    hct: transplant(plan)
  }
}

export function followUp(plan) {
  const { history, content, level } = plan
  const suggested = level?.level ? content.riskLevels.levels[level.level] : null
  const chosen = history.level ? content.riskLevels.levels[history.level] : null
  const shown = chosen || suggested
  const notes = [...(level?.notes || [])]
  if (chosen && suggested && history.level !== level.level) notes.unshift(`The published table suggests ${suggested.name} (${suggested.short}).`)
  return {
    number: history.level || level?.level || null,
    title: shown ? `${shown.name}: ${shown.short}` : 'Not suggested',
    care: shown?.care || '',
    reason: chosen ? 'Level chosen by the clinician.' : level?.reason || '',
    notes
  }
}

const methodOf = (plan, test, year) => modality(test, plan.history, year, plan.content)
export function method(plan, test, year) {
  const m = methodOf(plan, test, year)
  if (!m?.name) return null
  return { ...m, label: `${m.name}${m.basis === 'placeholder' ? ' (placeholder)' : ''}` }
}

/** The recommended test, when the hospital's stratum offers only a stand-in. */
export const referral = (m) => (m?.basis === 'placeholder' && m.higher?.length ? `Recommended: ${m.higher[m.higher.length - 1].name}. Refer if it is not available here.` : '')

/** Methods over the years a test is due, when they change: "2026: palpation; from 2028: ultrasound". */
export function methodsOverTime(plan, row, from, years = 15) {
  const runs = []
  for (let y = from; y < from + years; y++) {
    if (row.cell(y).status !== 'due') continue
    const label = method(plan, row.test, y)?.label
    if (label && runs[runs.length - 1]?.label !== label) runs.push({ label, y })
  }
  return runs.length > 1 ? runs.map((r, i) => `${i === runs.length - 1 ? 'from ' : ''}${r.y}: ${r.label}`).join('; ') : runs[0]?.label || method(plan, row.test, from)?.label || ''
}

export function provider(plan, test) {
  const id = plan.history.providers?.[test.id] || test.provider
  return plan.content.providerById[id]?.name || ''
}

const context = (plan, assessment, year) => ({
  history: plan.history, content: plan.content, growing: isGrowing(plan.history, year), pubertyComplete: isPubertyComplete(plan.history, year),
  tier: assessment?.tier, possibleTiers: assessment?.possibleTiers
})

const missingFor = (plan, items, assessment, year = plan.history.start) => {
  const out = []
  for (const item of items) out.push(...explain(item.when, context(plan, assessment, year)).missing)
  return unique(out)
}


/** How a surveillance row behaves over the coming decades. */
export function rowSummary(plan, row, from = plan.history.start) {
  const start = Math.max(from, plan.history.start)
  const cells = Array.from({ length: YEARS_AHEAD }, (_, i) => ({ year: start + i, ...row.cell(start + i) }))
  const active = cells.filter((c) => c.status !== 'none' || c.label)
  const first = active.find((c) => c.status !== 'none') || active[0]
  const due = cells.find((c) => c.status === 'due')
  const waiting = row.entries.filter((e) => applies(e.item, context(plan, e.assessment, start)) === UNKNOWN)
  const gaps = (entries, year) => unique(entries.flatMap((e) => missingFor(plan, [e.item], e.assessment, year).concat(e.assessment?.missing || [])))
  const unsure = cells.find((c) => c.status === 'unknown')
  const missing = unique([...(waiting.length || !unsure ? gaps(waiting, start) : gaps(unsure.entries, unsure.year)), ...(due?.check || []), ...(due && cells[0].status === 'unknown' ? cells[0].check || [] : [])])
  let kind = 'context'
  let label = first?.label || ''
  if (due) {
    kind = 'regular'
    label = due.label
    const changes = cells.find((c) => c.year > due.year && c.status === 'due' && c.label !== due.label)
    if (changes && label !== 'Recommended this year') label += `, from ${changes.year} ${changes.label.toLowerCase()}`
  } else if (first?.status === 'unknown') kind = 'unknown'
  else if (first?.status === 'not') kind = 'not'
  if (kind === 'regular') {
    const later = cells.find((c) => c.year > due.year && c.status === 'shared')
    if (later && label !== 'Recommended this year') label += `; shared decision from ${later.year}`
    else if (label === 'Recommended this year') label = 'In the years marked in this plan'
  }
  const topics = plan.reasonsFor(row).map((a) => a.topic.name)
  const bases = row.entries.map((e) => e.item.basis)
  return {
    kind, label, missing,
    source: bases.includes('ighg') ? null : BASIS_NOTE[bases[0]] || null,
    mayChange: (waiting.length > 0 || Boolean(due?.check?.length) || cells[0].status === 'unknown') && kind !== 'unknown',
    nextDue: due?.year ?? null,
    because: topics.length ? topics.join(', ') : 'All survivors'
  }
}

/** Everything that cannot be settled with the history entered. Nothing in this list is dropped. */
export function needsHistory(plan) {
  const list = []
  for (const a of [...plan.atRisk, ...plan.possible]) {
    const waiting = a.topic.surveillance.filter((item) => applies(item, context(plan, a, plan.history.start)) === UNKNOWN)
    if (a.status === 'risk' && !a.possibleTiers.length && !waiting.length) continue
    list.push({
      topic: a.topic,
      assessment: a,
      could: unique(a.possibleTiers.map((t) => t.label)),
      missing: unique([...a.missing, ...missingFor(plan, waiting, a)]),
      advice: unique(waiting.map((i) => i.text))
    })
  }
  for (const row of plan.rows) {
    if (row.entries.some((e) => e.assessment)) continue
    const s = rowSummary(plan, row)
    if (s.kind !== 'unknown') continue
    list.push({ topic: { id: row.test.id, name: row.test.name, system: row.test.system }, assessment: null, could: [], missing: s.missing, advice: unique(row.entries.map((e) => `${row.test.name}: ${e.item.text}`)) })
  }
  return list
}

export const notRecorded = (plan) => missingEssentials(plan.history)

/** Surveillance items of one late effect that apply, or may apply, to this survivor. */
export function topicAdvice(plan, assessment) {
  const year = plan.history.start
  return assessment.topic.surveillance
    .map((item) => ({ item, value: Math.max(...[true, false].map((growing) => applies(item, { ...context(plan, assessment, year), growing }))) }))
    .filter(({ value }) => value !== NO)
    .map(({ item, value }) => {
      const test = plan.content.testById[item.test]
      const sch = item.schedule
      const choice = plan.history.choices?.[test.id]
      const chosen = sch.shared && choice && (typeof choice === 'number' ? Math.min(choice, methodOf(plan, test, year)?.everyYears || choice) : sch.chosenEvery || methodOf(plan, test, year)?.everyYears)
      return {
        item, test,
        unsure: value === UNKNOWN,
        frequency: chosen ? describe({ everyYears: chosen }) : sch.context || sch.onModifier ? item.label || describe(sch) : describe(sch),
        method: method(plan, test, year)
      }
    })
}

export function systemsInOrder(content, items, systemOf) {
  return content.systems.map((s) => ({ system: s, items: items.filter((i) => systemOf(i) === s.id) })).filter((g) => g.items.length)
}
