import { evaluate, explain, YES, NO, UNKNOWN } from './rules.js'

const HORIZON = 90
const OLDEST = 120

export function timeline(history) {
  const start = history.start
  const eot = history.eot ?? history.yod ?? null
  return { start, yob: history.yob, yod: history.yod ?? null, eot, rtEnd: history.rt?.end ?? eot, eotAssumed: history.eot == null && history.yod != null, rtAssumed: history.rt?.end == null && history.eot == null }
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
  const rule = []
  const missing = []
  if ((s.yearsAfterEot !== undefined || s.ltfuEntry) && (t.eot === null || t.eotAssumed)) missing.push('Year treatment ended')
  if (s.yearsAfterRt !== undefined && (t.rtEnd === null || t.rtAssumed)) missing.push('Year radiation ended')
  if (s.minAge !== undefined && !t.yob) missing.push('Year of birth')
  if (s.yearsAfterDx !== undefined) {
    if (t.yod !== null) rule.push(t.yod + s.yearsAfterDx)
    else missing.push('Year of diagnosis')
  }
  if (s.yearsAfterEot !== undefined && t.eot !== null) rule.push(t.eot + s.yearsAfterEot)
  if (s.yearsAfterRt !== undefined && t.rtEnd !== null) rule.push(t.rtEnd + s.yearsAfterRt)
  if (s.minAge !== undefined && t.yob) rule.push(t.yob + s.minAge)
  if (s.ltfuEntry && t.eot !== null) rule.push(t.eot + 2)
  const ruleYear = rule.length ? Math.max(...rule) : null
  return { ruleYear, first: Math.max(t.start, ruleYear ?? 0), unresolved: missing.length > 0, missing }
}

const interval = (sch) => (sch.everyVisit ? 1 : sch.everyMonths ? sch.everyMonths / 12 : sch.everyYears ?? (sch.bands ? 1 : 99))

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

/** Several limits: the latest one that is known counts, so surveillance is never stopped too early. */
function ended(item, history, year) {
  if (!item.end) return false
  const t = timeline(history)
  const { afterAge, yearsAfterDx, yearsAfterRt, yearsAfterEot } = item.end
  if (afterAge !== undefined) return (ageIn(history, year) ?? 0) > afterAge
  const limits = [[yearsAfterDx, t.yod], [yearsAfterRt, history.rt?.sites?.length ? t.rtEnd : null], [yearsAfterEot, t.eot]].filter(([n, from]) => n !== undefined && from !== null).map(([n, from]) => from + n)
  return limits.length > 0 && year > Math.max(...limits)
}

/**
 * One row of the surveillance table for one test: merges every topic that asks for it, so a test is listed once.
 * The years are worked through in order. A test is due when any of its reasons asks for it, and once done it counts for
 * all of them: a reason that starts later never hides one that applies now, and two reasons never cause a test twice.
 */
export function buildRow(test, entries, history, content) {
  const t = timeline(history)
  const choice = history.choices?.[test.id]
  const chosen = Boolean(choice)
  const values = new Map()
  const active = (year) => {
    if (!values.has(year)) {
      const base = { history, content, growing: isGrowing(history, year), pubertyComplete: isPubertyComplete(history, year) }
      values.set(year, entries.map((e) => {
        const ctx = { ...base, tier: e.assessment?.tier, possibleTiers: e.assessment?.possibleTiers }
        // `unless` hands over to a stricter reason, but only once that one is certain: until then this one still counts
        const value = e.item.unless && evaluate(e.item.unless, ctx) === YES ? NO : evaluate(e.item.when, ctx)
        return { ...e, value }
      }).filter((e) => e.value !== NO))
    }
    return values.get(year)
  }
  const starts = new Map(entries.map((e) => [e.key, startYear(e.item, t, { history, content })]))
  const begun = (e, year) => year >= (starts.get(e.key).ruleYear ?? t.start)
  /** A test the survivor chose needs an interval: from the guideline, or agreed with the clinician. */
  const agreed = (item, year) => {
    const method = modality(test, history, year, content)?.everyYears
    if (typeof choice === 'number') return Math.min(choice, method || choice)
    return item.schedule.chosenEvery || (item.end ? item.schedule.everyYears : null) || method || null
  }
  const isEarly = (item, year) => Boolean(item.early && t.eot !== null && year - t.eot < item.early.years)

  /** Years until the next test, counted from the last one and from the method used then. */
  function every(e, last) {
    const sch = e.item.schedule
    if (sch.shared || ended(e.item, history, last)) return agreed(e.item, last)
    const n = sch.bands ? sch.bands.find((b) => b.toAge === undefined || (ageIn(history, last) ?? 99) < b.toAge).everyYears : Math.max(1, sch.everyYears || 1)
    // An interval agreed earlier stays, when it is the shorter one
    return typeof choice === 'number' ? Math.min(n, choice) : n
  }
  const over = (item, year) => item.end?.then === 'context' && ended(item, history, year)
  function isDue(e, year, last) {
    const { item } = e
    const sch = item.schedule
    if (sch.onModifier?.some((m) => history.mods?.[year]?.[m])) return true
    if (sch.none || sch.context || sch.onModifier || over(item, year)) return false
    if ((sch.shared || ended(item, history, year)) && !(chosen && agreed(item, year))) return false
    // "Again 5 years after diagnosis": only if that falls after treatment
    const mark = sch.alsoYearsAfterDx && t.yod !== null ? t.yod + sch.alsoYearsAfterDx : null
    const marked = mark !== null && mark >= (t.eot ?? mark) && year >= mark && (last === null || last < mark)
    if (!begun(e, year)) return marked
    if (last === null) return true
    // An age that has already passed is overdue, so it is due now
    if ((sch.once || sch.onceThenAges) && typeof choice === 'number' && year >= last + choice) return true
    if (sch.once || sch.onceThenAges) return (sch.onceThenAges || []).some((age) => t.yob && t.yob + age > last && year >= t.yob + age)
    return marked || year >= last + (every(e, last) || 1)
  }
  const today = new Date().getFullYear()
  const given = history.lastDone?.[test.id] ?? null
  // A year that has not come yet cannot have a completed test
  const done = given !== null && given <= Math.max(today, t.start) ? given : null
  let plan = null
  function dueYears() {
    if (plan) return plan
    plan = new Map()
    const recorded = done
    // A test from before or during treatment does not replace the first one afterwards
    let last = recorded !== null && recorded >= (history.eot ?? history.yod ?? recorded) ? recorded : null
    const end = Math.max(t.start + HORIZON, (t.yob ?? t.start) + OLDEST)
    for (let y = t.start; y <= end; y++) {
      if (last !== null && y <= last) continue
      const by = active(y).filter((e) => e.value === YES && isDue(e, y, last))
      if (by.length) { plan.set(y, by.map((e) => e.key)); last = y }
    }
    return plan
  }
  const nextDue = (year) => { for (const y of dueYears().keys()) if (y > year) return y; return null }

  /** An older plan: a one-time test that was planned but never recorded cannot be taken as done. */
  function unproven(year) {
    if (done !== null || year <= t.start || year > today) return null
    const planned = [...dueYears().keys()].filter((y) => y < year)
    return planned.length ? planned[planned.length - 1] : null
  }

  /** What one reason says about one year. Lower rank wins. */
  function claim(e, year) {
    const { item } = e
    const sch = item.schedule
    const due = dueYears().get(year)?.includes(e.key)
    const waits = starts.get(e.key).ruleYear
    if (due) {
      if (sch.onModifier) return { e, rank: 0, status: 'due', label: 'Recommended this year' }
      const own = sch.shared || ended(item, history, year)
      const n = own ? agreed(item, year) : isEarly(item, year) ? item.early.everyMonths / 12 : sch.bands ? every(e, year) : interval(sch)
      return { e, rank: 1, every: n, soon: Boolean(sch.everyMonths || isEarly(item, year)), status: 'due', label: own ? `${describe({ everyYears: n })}, by choice` : isEarly(item, year) ? item.early.label || describe(item.early) : describe(sch) }
    }
    if (sch.none) return { e, rank: 6, status: 'not', label: describe(sch) }
    const later = { e, rank: 5, status: 'none', label: '', next: waits }
    if (sch.context || sch.onModifier) return begun(e, year) ? { e, rank: 4, status: 'context', label: item.label || describe({}) } : later
    if (over(item, year)) return { e, rank: 4, status: 'context', label: describe({}) }
    const open = sch.shared || ended(item, history, year)
    if (open && !begun(e, year)) return later
    if (open && !chosen) return { e, rank: 3, status: 'shared', label: 'Shared decision', continuation: !sch.shared }
    if (open && !agreed(item, year)) return { e, rank: 3, status: 'shared', label: 'Chosen: agree how often', needsInterval: true }
    if (!begun(e, year)) return item.beforeStart ? { e, rank: 4, status: 'context', label: item.beforeStart } : later
    if (sch.once || sch.onceThenAges) {
      const planned = unproven(year)
      if (planned) return { e, rank: 2, status: 'unknown', label: 'Confirm that the first test was done', ask: `Whether the test planned for ${planned} was done` }
      if (!nextDue(year)) return { e, rank: 4, status: 'context', label: describe({}) }
    }
    const n = open ? agreed(item, year) : interval(sch)
    // Done this year, and wanted again in six months
    return { e, rank: 2, every: n, soon: done === year && Boolean(sch.everyMonths || isEarly(item, year)), status: 'none', label: open ? `${describe({ everyYears: n })}, by choice` : describe(sch) }
  }

  function cell(year) {
    if (year < history.start) return { status: 'past', label: '' }
    const all = active(year)
    const sure = all.filter((e) => e.value === YES)
    const ctx = { history, content, growing: isGrowing(history, year), pubertyComplete: isPubertyComplete(history, year) }
    const next = nextDue(year)
    if (!sure.length) return all.length ? { status: 'unknown', label: 'Depends on missing history', entries: all, check: checks(all, ctx), next } : { status: 'none', label: '', next }
    const claims = sure.map((e) => claim(e, year)).sort((a, b) => a.rank - b.rank || (a.every ?? 99) - (b.every ?? 99))
    const best = { ...claims[0], entry: claims[0].e, entries: sure, check: claims[0].ask ? [claims[0].ask] : [], next, opens: claims[0].next ?? null }
    best.soon = claims.some((c) => c.soon)
    // The fullest version of the test among the reasons that apply now, for example with free T4 or LH
    const named = claims.filter((c) => c.rank === claims[0].rank || c.rank <= 2).map((c) => c.e.item).sort((a, b) => (b.panel ?? 1) - (a.panel ?? 1))[0]
    best.name = named.testName || test.name
    // A firmer or more frequent recommendation is still possible: say so, and never let a "not recommended" stand.
    const rank = ({ item: { schedule: s } }) => (s.none || s.context || s.onModifier ? 9 : s.shared ? 3 : 1)
    const open = all.filter((e) => e.value === UNKNOWN && (best.rank > 2 ? rank(e) < best.rank : rank(e) === 1 && interval(e.item.schedule) < (best.every ?? 98)))
    if (open.length) {
      best.check = [...best.check, ...checks(open, ctx)]
      if (best.status === 'not' || best.status === 'none') return { ...best, status: 'unknown', label: 'Depends on missing history', entries: [...open, ...sure], entry: open[0] }
      best.unsettled = true
    }
    const timing = starts.get(best.entry.key)
    if (best.status === 'due' && timing.unresolved) {
      best.check = [...new Set([...best.check, ...timing.missing])]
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

export function modality(test, history, year, content) {
  if (!test.modalities) return null
  const levels = content.strata.levels.map((l) => l.id)
  const own = history.strataByTest?.[test.id]
  const stratum = own?.years?.[year] ?? own?.all ?? history.stratum ?? levels[levels.length - 1]
  const at = levels.indexOf(stratum)
  const age = history.yob ? year - history.yob : null
  const changed = Boolean(own?.years?.[year] || own?.all)
  if (test.young && age !== null && age < test.young.below) return { stratum, changed, from: stratum, ...test.young, higher: [] }
  const options = test.modalities.filter((m) => levels.indexOf(m.from) <= at)
  const chosen = options[options.length - 1]
  const higher = test.modalities.filter((m) => levels.indexOf(m.from) > at)
  return { stratum, changed, ...chosen, higher }
}

/** The name of the test, in the words of the reason that asks for it this time. */
export const testName = (row, cell) => cell?.name || row.test.name

/** Summary for a future age band; several labels when the advice changes inside the band. */
export function bandLabel(row, history, fromAge, toAge) {
  if (!history.yob) return []
  const labels = []
  const first = Math.max(fromAge, history.start - history.yob)
  const last = toAge ?? first + 15
  for (let age = first; age <= last; age++) {
    const c = row.cell(history.yob + age)
    const label = c.label || (c.next || c.opens ? `From age ${(c.next || c.opens) - history.yob}` : '')
    if (label && labels[labels.length - 1]?.label !== label) labels.push({ label, status: c.status === 'none' ? 'due' : c.status })
  }
  return labels.filter((l, i) => !(l.label.startsWith('From age') && labels.length > 1 && i !== 0)).slice(0, 3)
}

export { explain }
