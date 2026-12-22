import { applyRegimen, emptyHistory } from './history.js'
import { assessTopic, evaluate, NO } from './rules.js'
import { describe } from './schedule.js'

/** Late effects and surveillance for a treatment plan, before anything is known about the patient. */
export function regimenOutlook(set, regimen, radiation, content) {
  const start = new Date().getFullYear()
  const { history } = applyRegimen({ ...emptyHistory(start), eot: start, yod: start - 1, yob: start - 10 }, set, regimen)
  history.conditions = { status: 'no', items: [] }
  const sites = [...history.rt.sites, ...radiation]
  history.rt = { status: sites.length ? 'yes' : 'no', sites }
  const bySex = ['female', 'male'].map((sex) => ({ sex, h: { ...history, sex } }))
  const topics = new Map()
  for (const { sex, h } of bySex) for (const topic of content.topics) {
    const a = assessTopic(topic, h, content)
    if (a.status === 'none') continue
    const seen = topics.get(topic.id)
    if (seen) seen.sexes.push(sex)
    else topics.set(topic.id, { ...a, history: h, sexes: [sex] })
  }
  const assessments = [...topics.values()]
  const rows = new Map()
  const every = (s) => (s.everyMonths ? s.everyMonths / 12 : s.everyVisit ? 1 : s.everyYears ?? (s.bands ? 2 : 50))
  const add = (item, a) => {
    const row = rows.get(item.test)
    const entry = { item, topic: a?.topic || null, sexes: a?.sexes || ['female', 'male'] }
    if (row) { row.entries.push(entry); if (every(item.schedule) < every(row.main.schedule)) row.main = item } else rows.set(item.test, { test: content.testById[item.test], main: item, entries: [entry] })
  }
  content.visit.baseline.forEach((i) => add(i, null))
  for (const a of assessments) for (const item of a.topic.surveillance) {
    const on = [true, false].some((growing) => evaluate(item.when, { pubertyComplete: !growing, history: a.history, content, tier: a.tier, possibleTiers: a.possibleTiers, growing }) !== NO)
    if (on) add(item, a)
  }
  const list = [...rows.values()].map((r) => ({ ...r, frequency: r.main.label || describe(r.main.schedule), sexes: [...new Set(r.entries.flatMap((e) => e.sexes))] }))
  return { history, assessments, rows: list }
}

/** Radiation options a clinician can switch on for a plan where only some patients are irradiated. */
export function radiationOptions(regimen) {
  const out = []
  for (const r of regimen.radiation) {
    const key = `${r.site}-${r.doseGy ?? 'x'}`
    if (r.conditional && r.site !== 'involved_site' && !out.some((o) => o.key === key)) out.push({ key, site: r.site, dose: r.doseGy ?? null, note: r.note })
  }
  return out
}
