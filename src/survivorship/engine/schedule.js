import { evaluate, explain, YES, NO, UNKNOWN } from './rules.js'

const HORIZON = 90

export function timeline(history) {
  const start = history.start
  const eot = history.eot ?? history.yod ?? null
  return { start, yob: history.yob, yod: history.yod ?? null, eot, rtEnd: history.rt?.end ?? eot, eotAssumed: history.eot == null && history.yod != null }
}
export const ageIn = (history, year) => (history.yob ? year - history.yob : null)
export const followUpYear = (history, year) => (history.eot ? year - history.eot : null)

export function isGrowing(history, year) {
  const set = history.mods?.[year]?.growing
  if (set !== undefined) return set
  const earlier = Object.keys(history.mods || {}).map(Number).filter((y) => y < year && history.mods[y].growing === false)
  return earlier.length ? false : (ageIn(history, year) ?? 99) < 18
}

/** true, false, or null when it is not recorded and age does not settle it (10 to 17). */
export function isPubertyComplete(history, year) {
  const set = history.mods?.[year]?.puberty_complete
  if (set !== undefined) return set
  if (Object.entries(history.mods || {}).some(([y, m]) => Number(y) < year && m.puberty_complete)) return true
  const age = ageIn(history, year)
  return age === null ? null : age >= 18 ? true : age < 10 ? false : null
}

/** `start` can be a list with conditions: the earliest start that applies to this survivor counts. */
function startYear(item, t, ctx) {
  if (!Array.isArray(item.start)) return oneStart(item.start || {}, t)
  const options = item.start.filter((s) => !s.when || evaluate(s.when, ctx) === YES).map((s) => oneStart(s, t))
  const known = options.filter((o) => !o.unresolved)
  const pool = known.length ? known : options
  return pool.length ? pool.reduce((a, b) => (b.first < a.first ? b : a)) : oneStart({}, t)
}

function oneStart(s, t) {
  const from = [t.start]
  const rule = []
  const missing = []
  if ((s.yearsAfterEot !== undefined || s.ltfuEntry) && t.eot === null) missing.push('Year treatment ended')
  if (s.yearsAfterRt !== undefined && t.rtEnd === null) missing.push('Year radiation ended')
  if (s.yearsAfterDx !== undefined) {
    if (t.yod !== null) rule.push(t.yod + s.yearsAfterDx)
    else missing.push('Year of diagnosis')
  }
  if (s.yearsAfterEot !== undefined && t.eot !== null) rule.push(t.eot + s.yearsAfterEot)
  if (s.yearsAfterRt !== undefined && t.rtEnd !== null) rule.push(t.rtEnd + s.yearsAfterRt)
  if (s.minAge !== undefined && t.yob) rule.push(t.yob + s.minAge)
  if (s.ltfuEntry && t.eot !== null) rule.push(t.eot + 2)
  const ruleYear = rule.length ? Math.max(...rule) : null
  return { ruleYear, first: Math.max(...from, ruleYear ?? 0), unresolved: missing.length > 0, missing }
}

const interval = (sch) => (sch.everyVisit ? 1 : sch.everyMonths ? sch.everyMonths / 12 : sch.everyYears ?? (sch.bands ? 1 : 99))

function dueYears(item, history, chosen, ctx) {
  const t = timeline(history)
  const { first } = startYear(item, t, ctx)
  const sch = chosen || item.schedule
  const last = history.lastDone?.[item.test] ?? null
  const end = t.start + HORIZON
  const years = new Set()
  const every = (y) => {
    if (sch.bands) return sch.bands.find((b) => b.toAge === undefined || (ageIn(history, y) ?? 99) < b.toAge).everyYears
    return Math.max(1, sch.everyYears || 1)
  }
  if (sch.once || sch.onceThenAges) {
    const done = last !== null
    if (!done) years.add(first)
    const from = done ? last : first
    // An age that has already passed is overdue, so it is due now
    for (const age of sch.onceThenAges || []) if (t.yob && t.yob + age > from) years.add(Math.max(t.yob + age, t.start))
    return years
  }
  const milestone = sch.alsoYearsAfterDx && t.yod ? t.yod + sch.alsoYearsAfterDx : null
  let y = last !== null ? Math.max(last + every(last), first) : first
  if (last !== null && milestone !== null && milestone > last && milestone < y) y = Math.max(milestone, t.start)
  while (y <= end) {
    years.add(y)
    let next = y + every(y)
    if (milestone !== null && milestone > y) next = Math.min(next, milestone)
    y = next
  }
  return years
}

export function describe(sch) {
  if (!sch) return ''
  if (sch.none) return 'Not routinely recommended'
  if (sch.shared) return 'Shared decision'
  if (sch.everyVisit) return 'Every visit'
  if (sch.everyMonths) return `Every ${sch.everyMonths} months`
  if (sch.range) return `Every ${sch.range[0]} to ${sch.range[1]} years`
  if (sch.everyYears) return sch.everyYears === 1 ? 'Yearly' : `Every ${sch.everyYears} years`
  if (sch.bands) return 'By age'
  if (sch.once) return 'Once, on entry to follow-up'
  if (sch.onceThenAges) return `On entry, then at age ${sch.onceThenAges.join(', ')}`
  return 'As clinically indicated'
}

function ended(item, history, year) {
  if (!item.end) return false
  const t = timeline(history)
  if (item.end.afterAge !== undefined) return (ageIn(history, year) ?? 0) > item.end.afterAge
  if (item.end.yearsAfterDx !== undefined) return t.yod !== null && year > t.yod + item.end.yearsAfterDx
  if (item.end.yearsAfterEot !== undefined) return t.eot !== null && year > t.eot + item.end.yearsAfterEot
  return false
}

/**
 * One row of the surveillance table for one test: merges every topic that asks for it,
 * so a test is listed once. The most frequent active schedule decides when it is due.
 */
export function buildRow(test, entries, history, content) {
  const cache = new Map()
  const choice = history.choices?.[test.id]
  const chosen = Boolean(choice)
  const dueFor = (entry, sch) => {
    const key = `${entry.key}|${JSON.stringify(sch || '')}`
    if (!cache.has(key)) cache.set(key, dueYears(entry.item, history, sch, { history, content }))
    return cache.get(key)
  }
  const at = (year) => ({ history, content, growing: isGrowing(history, year), pubertyComplete: isPubertyComplete(history, year) })
  /** A test the survivor chose needs an interval: from the guideline, or agreed with the clinician. */
  const agreed = (item, year) =>
    (typeof choice === 'number' ? choice : null) || item.schedule.chosenEvery || (item.end ? item.schedule.everyYears : null) || modality(test, history, year, content)?.everyYears || null
  const onChoice = (e, year) => {
    const every = agreed(e.item, year)
    if (!every) return { e, rank: 3, status: 'shared', label: 'Chosen: agree how often', needsInterval: true }
    const due = dueFor(e, { everyYears: every })
    return { e, rank: 1, every, status: due.has(year) ? 'due' : 'none', label: `${describe({ everyYears: every })}, by choice`, next: nextOf(due, year) }
  }
  const active = (year) => {
    const base = at(year)
    return entries
      .map((e) => ({ ...e, value: evaluate(e.item.when, { ...base, tier: e.assessment?.tier, possibleTiers: e.assessment?.possibleTiers }) }))
      .filter((e) => e.value !== NO)
  }
  function cell(year) {
    if (year < history.start) return { status: 'past', label: '' }
    const all = active(year)
    const sure = all.filter((e) => e.value === YES)
    if (!sure.length) return all.length ? { status: 'unknown', label: 'Depends on missing history', entries: all, check: checks(all, at(year)) } : { status: 'none', label: '' }
    const mods = history.mods?.[year] || {}
    const kinds = sure.map((e) => {
      const { item } = e
      const sch = item.schedule
      if (sch.onModifier?.some((m) => mods[m])) return { e, rank: 0, status: 'due', label: 'Recommended this year' }
      if (sch.none) return { e, rank: 6, status: 'not', label: describe(sch) }
      if (sch.context || sch.onModifier) {
        const { ruleYear } = startYear(item, timeline(history), { history, content })
        if (ruleYear && year < ruleYear) return { e, rank: 5, status: 'none', label: '', next: ruleYear }
        return { e, rank: 4, status: 'context', label: item.label || 'As clinically indicated' }
      }
      if (sch.shared) {
        const { ruleYear } = startYear(item, timeline(history), { history, content })
        if (ruleYear && year < ruleYear) return { e, rank: 5, status: 'none', label: '', next: ruleYear }
        if (chosen) return onChoice(e, year)
        return { e, rank: 3, status: 'shared', label: 'Shared decision' }
      }
      if (item.end?.then === 'context' && ended(item, history, year)) return { e, rank: 4, status: 'context', label: 'As clinically indicated' }
      if (ended(item, history, year)) return chosen ? onChoice(e, year) : { e, rank: 3, status: 'shared', label: 'Shared decision', continuation: true }
      const { ruleYear } = startYear(item, timeline(history), { history, content })
      if (ruleYear && year < ruleYear && item.beforeStart) return { e, rank: 4, status: 'context', label: item.beforeStart }
      const due = dueFor(e)
      const spent = (sch.once || sch.onceThenAges) && !nextOf(due, year) && !due.has(year)
      if (spent) return { e, rank: 4, status: 'context', label: 'As clinically indicated' }
      return { e, rank: 1, every: interval(sch), status: due.has(year) ? 'due' : 'none', label: ruleYear && year < ruleYear ? '' : describe(sch), next: nextOf(due, year) }
    })
    kinds.sort((a, b) => a.rank - b.rank || (a.every ?? 99) - (b.every ?? 99))
    const best = { ...kinds[0], entry: kinds[0].e, entries: sure, check: [] }
    // A higher risk group is still possible: say so, and never let a firm "not recommended" stand.
    const open = all.filter((e) => e.value === UNKNOWN && !e.item.schedule.none && !e.item.schedule.context && interval(e.item.schedule) < (best.every ?? 98))
    if (open.length) {
      best.check = checks(open, at(year))
      if (best.status === 'not' || best.status === 'none') return { ...best, status: 'unknown', label: 'Depends on missing history', entries: [...open, ...sure], entry: open[0] }
      best.unsettled = true
    }
    const timing = startYear(best.entry.item, timeline(history), { history, content })
    if (best.status === 'due' && timing.unresolved) {
      best.check = [...best.check, ...timing.missing]
      best.dateUnknown = true
    }
    return best
  }
  return { test, entries, cell, chosen, system: test.system }
}

function checks(entries, ctx) {
  const out = new Set()
  for (const { item, assessment } of entries) {
    explain(item.when, { ...ctx, tier: assessment?.tier, possibleTiers: assessment?.possibleTiers }).missing.forEach((m) => out.add(m))
    if (JSON.stringify(item.when).includes('"tier"')) assessment?.missing.forEach((m) => out.add(m))
  }
  return [...out]
}

function nextOf(set, year) {
  let best = null
  for (const y of set) if (y > year && (best === null || y < best)) best = y
  return best
}

export function modality(test, history, year, content) {
  if (!test.modalities) return null
  const levels = content.strata.levels.map((l) => l.id)
  const own = history.strataByTest?.[test.id]
  const stratum = own?.years?.[year] ?? own?.all ?? history.stratum ?? levels[levels.length - 1]
  const at = levels.indexOf(stratum)
  const options = test.modalities.filter((m) => levels.indexOf(m.from) <= at)
  const chosen = options[options.length - 1]
  const higher = test.modalities.filter((m) => levels.indexOf(m.from) > at)
  return { stratum, changed: Boolean(own?.years?.[year] || own?.all), ...chosen, higher }
}

/** Summary for a future age band; several labels when the advice changes inside the band. */
export function bandLabel(row, history, fromAge, toAge) {
  if (!history.yob) return []
  const labels = []
  const last = Math.min(toAge ?? fromAge + 15, 95)
  for (let age = fromAge; age <= last; age++) {
    const year = history.yob + age
    if (year < history.start) continue
    const c = row.cell(year)
    const label = c.label || (c.next ? `From age ${c.next - history.yob}` : '')
    if (label && labels[labels.length - 1]?.label !== label) labels.push({ label, status: c.status === 'none' ? 'due' : c.status })
  }
  return labels.filter((l, i) => !(l.label.startsWith('From age') && labels.length > 1 && i !== 0)).slice(0, 3)
}

export { explain }
