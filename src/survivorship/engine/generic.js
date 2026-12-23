import { applyRegimen, emptyHistory } from './history.js'
import { assessTopic, evaluate, NO, YES } from './rules.js'
import { describe } from './schedule.js'

/** Late effects and surveillance for a treatment plan, before anything is known about the patient. */
export function regimenOutlook(set, regimen, radiation, content) {
  const start = new Date().getFullYear()
  const { history } = applyRegimen({ ...emptyHistory(start), eot: start, yod: start - 1, yob: start - 10 }, set, regimen)
  history.conditions = { status: 'no', items: [] }
  const sites = [...history.rt.sites, ...radiation]
  history.rt = { status: sites.length ? 'yes' : 'no', sites }
  const topics = new Map()
  const rows = new Map()
  const every = (x) => (x.everyMonths ? x.everyMonths / 12 : x.everyVisit ? 1 : x.everyYears ?? (x.bands ? 2 : 50))
  const add = (item, topic, sex) => {
    if (!rows.has(item.test)) rows.set(item.test, { test: content.testById[item.test], main: item, entries: [] })
    const row = rows.get(item.test)
    const same = row.entries.find((e) => e.item === item && e.topic === topic)
    if (same) same.sexes.push(sex)
    else row.entries.push({ item, topic, sexes: [sex] })
    if (every(item.schedule) < every(row.main.schedule)) row.main = item
  }
  for (const sex of ['female', 'male']) {
    const h = { ...history, sex }
    content.visit.baseline.forEach((item) => evaluate(item.when, { history: h, content }) !== NO && add(item, null, sex))
    for (const topic of content.topics) {
      const a = assessTopic(topic, h, content)
      if (a.status === 'none') continue
      const seen = topics.get(topic.id)
      if (seen) seen.sexes.push(sex)
      else topics.set(topic.id, { ...a, history: h, sexes: [sex] })
      for (const item of topic.surveillance) {
        const on = [true, false].some((growing) => evaluate(item.when, { pubertyComplete: !growing, history: h, content, tier: a.tier, possibleTiers: a.possibleTiers, growing }) !== NO && !(item.unless && evaluate(item.unless, { history: h, content, tier: a.tier, possibleTiers: a.possibleTiers, growing }) === YES))
        if (on) add(item, topic, sex)
      }
    }
  }
  const assessments = [...topics.values()]
  const order = [...content.visit.baseline, ...content.topics.flatMap((x) => x.surveillance)].map((i) => i.test)
  const list = [...rows.values()].sort((x, y) => order.indexOf(x.test.id) - order.indexOf(y.test.id)).map((r) => ({ ...r, frequency: r.main.label || describe(r.main.schedule), sexes: [...new Set(r.entries.flatMap((e) => e.sexes))] }))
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
