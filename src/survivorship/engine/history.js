export const SCHEMA_VERSION = 1

export function emptyHistory(year = new Date().getFullYear()) {
  return {
    v: SCHEMA_VERSION, start: year, sex: null, yob: null, diagnosis: null, otherDiagnoses: [], yod: null, eot: null, country: '', regimen: null,
    chemo: { status: null, agents: {} }, rt: { status: null, sites: [], end: null }, surgery: { status: null, items: [] },
    hct: { status: null, type: null }, conditions: { status: null, items: [] }, heritable: 'unknown', highRisk: 'unknown',
    stratum: 'D', strataByTest: {}, providers: {}, mods: {}, lastDone: {}, choices: {}, level: null
  }
}

/** Prefills a history from an ARIA treatment plan. Radiation that only some patients get is returned as a question. */
export function applyRegimen(history, set, regimen, planId = regimen.id) {
  const h = JSON.parse(JSON.stringify(history)) // also works for a Vue reactive object, which structuredClone does not
  h.diagnosis = set.disease
  h.regimen = planId
  const agents = {}
  for (const e of regimen.exposures) agents[e.agent] = { dose: e.dose ?? null }
  h.chemo = { status: Object.keys(agents).length ? 'yes' : 'no', agents }
  const fixed = regimen.radiation.filter((r) => !r.conditional && r.site !== 'involved_site')
  const asks = regimen.radiation.filter((r) => r.conditional || r.site === 'involved_site')
  h.rt = { status: fixed.length ? 'yes' : asks.length ? null : 'no', sites: fixed.map((r) => ({ site: r.site, dose: r.doseGy ?? null })), end: null }
  h.highRisk = regimen.highRisk === undefined ? 'unknown' : regimen.highRisk ? 'yes' : 'no'
  const surgeries = [...new Set(regimen.surgery.filter((s) => s.relevant).map((s) => s.id))]
  const either = surgeries.includes('amputation') && surgeries.includes('limb_salvage')
  h.surgery = { status: surgeries.length ? 'yes' : 'no', items: either ? surgeries.filter((s) => s !== 'amputation') : surgeries }
  h.hct = regimen.hct ? { status: 'yes', type: regimen.hct } : { status: 'no', type: null }
  return { history: h, radiationToConfirm: asks, surgeryToConfirm: either, addOns: (regimen.addOns || []).map((a) => ({ ...a, done: false })) }
}

/** Fields without which dates and risks cannot be worked out, in plain words. */
export function missingEssentials(h) {
  const list = []
  if (!h.sex) list.push('Sex assigned at birth')
  if (!h.yob) list.push('Year of birth')
  for (const [key, label] of [['chemo', 'Chemotherapy'], ['rt', 'Radiation therapy'], ['surgery', 'Surgery'], ['hct', 'Stem cell transplant'], ['conditions', 'Other history that changes the plan']]) if (!h[key].status) list.push(label)
  return list
}

export function yearProblems(h, now = new Date().getFullYear()) {
  const out = []
  const range = (v) => v === null || (Number.isInteger(v) && v >= now - 110 && v <= now)
  if (!range(h.yob)) out.push('Year of birth is not a valid year.')
  if (!range(h.yod)) out.push('Year of diagnosis is not a valid year.')
  if (h.eot !== null && !(Number.isInteger(h.eot) && h.eot >= now - 110 && h.eot <= now + 1)) out.push('End of treatment is not a valid year.')
  if (h.yob && h.yod && h.yod < h.yob) out.push('Diagnosis is before the year of birth.')
  if (h.yod && h.eot && h.eot < h.yod) out.push('End of treatment is before the diagnosis.')
  if (h.rt.end && !range(h.rt.end)) out.push('Year radiation ended is not a valid year.')
  if (h.yob && h.rt.end && h.rt.end < h.yob) out.push('Radiation ended before the year of birth.')
  if (h.yod && h.rt.end && h.rt.end < h.yod && !(h.otherDiagnoses || []).length) out.push('Radiation ended before the diagnosis.')
  if (h.yob && h.eot && h.eot < h.yob) out.push('End of treatment is before the year of birth.')
  return out
}
