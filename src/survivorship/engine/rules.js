/*
 * Three-valued logic. A missing dose or an "I don't know" must never read as "no risk",
 * so every rule is YES (1), NO (0) or UNKNOWN (0.5): and = min, or = max, not = 1 - x.
 */
export const YES = 1
export const NO = 0
export const UNKNOWN = 0.5

const fromStatus = (section) => (section?.status === 'yes' || section?.status === 'no' ? NO : UNKNOWN)
const compare = (value, { gte, gt }) => (gte !== undefined ? value >= gte : gt !== undefined ? value > gt : true)

export function doxorubicinEquivalent(history, content) {
  const { factors } = content.exposures.anthracyclineFactors
  const parts = []
  let known = 0
  let complete = history.chemo?.status !== 'unknown' && Boolean(history.chemo?.status)
  for (const [agent, entry] of Object.entries(history.chemo?.agents || {})) {
    if (!(agent in factors)) continue
    const dose = entry.dose
    if (dose === null || dose === undefined) complete = false
    else known += dose * factors[agent]
    parts.push({ agent, dose: dose ?? null, factor: factors[agent], equivalent: dose == null ? null : dose * factors[agent] })
  }
  // Sums of decimals drift in binary arithmetic, enough to miss a threshold that is met exactly
  return { known: Math.round(known * 1e9) / 1e9, complete, parts }
}

function agentValue(cond, ctx) {
  const { chemo } = ctx.history
  if (chemo?.status === 'no') return NO
  const entry = chemo?.agents?.[cond.agent]
  if (!entry) return fromStatus(chemo)
  if (cond.gte === undefined && cond.gt === undefined) return YES
  if (entry.dose === null || entry.dose === undefined) return UNKNOWN
  return compare(entry.dose, cond) ? YES : NO
}

function doxValue(cond, ctx) {
  if (ctx.history.chemo?.status === 'no') return NO
  const dox = doxorubicinEquivalent(ctx.history, ctx.content)
  if (cond.gt === 0 && dox.parts.length) return YES
  if (compare(dox.known, cond)) return YES
  return dox.complete ? NO : UNKNOWN
}

export function doseToOrgan(organ, ctx) {
  const sites = (ctx.history.rt?.status === 'no' ? [] : ctx.history.rt?.sites || [])
    .map((s) => ({ ...s, reach: ctx.content.siteById[s.site]?.reaches[organ] }))
    .filter((s) => s.reach)
  // Total body irradiation adds to every other field. `sure` is the part of the dose that is known.
  const body = sites.filter((s) => s.site === 'tbi')
  const bodyDose = body.reduce((n, s) => n + (s.dose || 0), 0)
  const bodyKnown = body.every((s) => s.dose != null)
  return sites.map((s) => {
    const sure = (s.site === 'tbi' ? 0 : s.dose || 0) + bodyDose
    return { ...s, sure, total: bodyKnown && (s.site === 'tbi' || s.dose != null) ? sure : null }
  })
}

function radiationValue(cond, ctx) {
  if (ctx.history.rt?.status === 'no') return NO
  let value = fromStatus(ctx.history.rt)
  for (const site of doseToOrgan(cond.rt, ctx)) {
    const certainty = site.reach === 'yes' ? YES : UNKNOWN
    let hit = certainty
    if (cond.gte !== undefined) hit = compare(site.sure, cond) ? certainty : site.total === null ? UNKNOWN : NO
    value = Math.max(value, hit)
  }
  return value
}

function siteValue(cond, ctx) {
  if (ctx.history.rt?.status === 'no') return NO
  return (ctx.history.rt?.sites || []).some((s) => s.site === cond.site) ? YES : fromStatus(ctx.history.rt)
}

function hctValue(cond, ctx) {
  const hct = ctx.history.hct
  if (hct?.status === 'no') return NO
  if (hct?.status !== 'yes') return UNKNOWN
  if (cond.hct === 'any' || hct.type === cond.hct) return YES
  return hct.type === 'autologous' || hct.type === 'allogeneic' ? NO : UNKNOWN
}

function listValue(section, id) {
  if (section?.status === 'no') return NO
  return (section?.items || []).includes(id) ? YES : fromStatus(section)
}

export function evaluate(cond, ctx) {
  if (cond.all) return cond.all.reduce((v, c) => Math.min(v, evaluate(c, ctx)), YES)
  if (cond.any) return cond.any.reduce((v, c) => Math.max(v, evaluate(c, ctx)), NO)
  if (cond.not) return 1 - evaluate(cond.not, ctx)
  if (cond.always) return YES
  if (cond.never) return NO
  if (cond.doxEq) return doxValue(cond, ctx)
  if (cond.agent) return agentValue(cond, ctx)
  if (cond.class) {
    const members = ctx.content.exposures.agents.filter((a) => a.classes.includes(cond.class))
    return members.reduce((v, a) => Math.max(v, agentValue({ agent: a.id }, ctx)), NO)
  }
  if (cond.rt) return radiationValue(cond, ctx)
  if (cond.site) return siteValue(cond, ctx)
  if (cond.surgery) return listValue(ctx.history.surgery, cond.surgery)
  if (cond.condition) return listValue(ctx.history.conditions, cond.condition)
  if (cond.hct) return hctValue(cond, ctx)
  if (cond.sex) return ctx.history.sex ? (ctx.history.sex === cond.sex ? YES : NO) : UNKNOWN
  if (cond.diagnosis) {
    const all = [ctx.history.diagnosis, ...(ctx.history.otherDiagnoses || [])]
    return all.some((d) => cond.diagnosis.includes(d)) ? YES : ctx.history.diagnosis ? NO : UNKNOWN
  }
  if (cond.highRiskNeuroblastoma) {
    const all = [ctx.history.diagnosis, ...(ctx.history.otherDiagnoses || [])]
    if (!all.includes('NBL')) return ctx.history.diagnosis ? NO : UNKNOWN
    return ctx.history.highRisk === 'yes' ? YES : ctx.history.highRisk === 'no' ? NO : UNKNOWN
  }
  if (cond.postpubertal !== undefined) return pubertyValue(cond.postpubertal, ctx.pubertyComplete)
  if (cond.growing !== undefined) return ctx.growing === cond.growing ? YES : NO
  if (cond.tier) {
    if (ctx.tier && cond.tier.includes(ctx.tier.id)) return YES
    return (ctx.possibleTiers || []).some((t) => cond.tier.includes(t.id)) ? UNKNOWN : NO
  }
  throw new Error(`Unknown rule: ${JSON.stringify(cond)}`)
}

/** Does a recommendation apply? `unless` hands over to a stricter one, but only once that is certain; until then this one counts. */
export const applies = (item, ctx) => (item.unless && evaluate(item.unless, ctx) === YES ? NO : evaluate(item.when, ctx))

/* Not known: keep checking growth and puberty, and ask before relying on puberty being complete. */
const pubertyValue = (wanted, complete) => (wanted ? (complete === true ? YES : complete === false ? NO : UNKNOWN) : complete === true ? NO : YES)

/* As entered: rounding must not move a dose to the other side of a threshold. */
const mg = (dose, unit) => `${dose.toLocaleString('en-US', { maximumFractionDigits: 10 })} ${unit}`

/** Plain-language reasons behind a rule: what in the history made it true, and what is missing. */
export function explain(cond, ctx, out = { because: new Set(), missing: new Set() }) {
  for (const list of [cond.all, cond.any]) if (list) list.forEach((c) => explain(c, ctx, out))
  if (cond.all || cond.any || cond.not) return out
  const value = evaluate(cond, ctx)
  if (value === NO) return out
  const { history: h, content: c } = ctx
  if (cond.doxEq) {
    const dox = doxorubicinEquivalent(h, c)
    if (value === YES && dox.parts.length) out.because.add(`Anthracycline ${dox.known ? mg(dox.known, 'mg/m2') + ' (doxorubicin equivalents)' : '(dose not known)'}`)
    if (value === UNKNOWN) out.missing.add(dox.parts.length ? 'Total anthracycline dose' : 'Whether anthracyclines were given')
  } else if (cond.agent || cond.class) {
    const ids = cond.agent ? [cond.agent] : c.exposures.agents.filter((a) => a.classes.includes(cond.class)).map((a) => a.id)
    const given = ids.filter((id) => h.chemo?.agents?.[id] && h.chemo.status !== 'no')
    given.forEach((id) => {
      const dose = h.chemo.agents[id].dose
      if (value === YES) out.because.add(`${c.agentById[id].name}${dose != null ? ` ${mg(dose, c.agentById[id].unit)}` : ''}`)
      else out.missing.add(`Total dose of ${c.agentById[id].name}`)
    })
    if (!given.length) out.missing.add('Complete list of chemotherapy')
  } else if (cond.rt || cond.site) {
    const sites = cond.rt ? doseToOrgan(cond.rt, ctx) : (h.rt?.sites || []).filter((s) => s.site === cond.site)
    sites.forEach((s) => {
      const name = c.siteById[s.site].name
      if (value === YES && s.reach !== 'possible') out.because.add(`Radiation: ${name}${s.dose != null ? ` ${s.dose} Gy` : ''}`)
      if (value === UNKNOWN && s.reach === 'possible' && !(s.total !== null && cond.gte && s.total < cond.gte)) out.missing.add(`Whether the ${name.toLowerCase()} field reached the ${ORGANS[cond.rt] || cond.rt}`)
      else if (value === UNKNOWN && s.dose == null) out.missing.add(`Radiation dose: ${name}`)
    })
    if (!sites.length) out.missing.add('Radiation history')
  } else if (cond.surgery) {
    if (value === YES) out.because.add(c.surgeryById[cond.surgery].name)
    else out.missing.add('Surgical history')
  } else if (cond.condition) {
    if (value === YES) out.because.add(c.conditionById[cond.condition].name)
    else out.missing.add('Other relevant conditions')
  } else if (cond.hct) {
    if (value === YES) out.because.add('Stem cell transplant')
    else out.missing.add(h.hct?.status === 'yes' ? 'Type of transplant' : 'Whether a transplant was done')
  } else if (cond.postpubertal && value === UNKNOWN) out.missing.add('Whether puberty is complete')
  else if (cond.sex && value === UNKNOWN) out.missing.add('Sex assigned at birth')
  else if (cond.diagnosis) value === YES ? out.because.add([h.diagnosis, ...(h.otherDiagnoses || [])].filter((d) => cond.diagnosis.includes(d)).map((d) => c.diagnosisById[d].name).join(', ')) : out.missing.add('Diagnosis')
  else if (cond.highRiskNeuroblastoma) value === YES ? out.because.add('High-risk neuroblastoma') : out.missing.add('Whether the neuroblastoma was high risk')
  else if (cond.always) out.because.add('All survivors')
  return out
}

export const ORGANS = {
  brain: 'brain', hp: 'pituitary area', head: 'ears', thyroid: 'thyroid', heart: 'heart', lung: 'lungs', breast: 'breast tissue',
  breastUpperAbdomen: 'breast tissue', liver: 'liver', kidney: 'kidneys', ovary: 'ovaries', uterus: 'uterus', testis: 'testes', pelvis: 'pelvis'
}

export function assessTopic(topic, history, content) {
  const ctx = { history, content }
  const tiers = topic.risk.map((t) => ({ ...t, value: evaluate(t.when, ctx) }))
  const at = tiers.findIndex((t) => t.value === YES)
  const possibleTiers = tiers.filter((t, i) => t.value === UNKNOWN && (at === -1 || i < at))
  const tier = at === -1 ? null : tiers[at]
  const because = tier ? [...explain(tier.when, ctx).because] : []
  const missing = [...new Set(possibleTiers.flatMap((t) => [...explain(t.when, ctx).missing]))]
  return { topic, tier, possibleTiers, because, missing, status: tier ? 'risk' : possibleTiers.length ? 'possible' : 'none' }
}
