import { emptyHistory, SCHEMA_VERSION } from './history.js'

/* A lifetime of yearly answers is about 10,000 characters. Browsers accept far longer addresses. */
const MAX_LENGTH = 40000
const toBase64Url = (text) => btoa(String.fromCharCode(...new TextEncoder().encode(text))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const fromBase64Url = (text) => new TextDecoder().decode(Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)))

/** The plan travels inside its own link. Nothing is stored on a server and there is no field for a name. */
export function encodePlan(history) {
  const blank = emptyHistory(history.start)
  const slim = Object.fromEntries(Object.entries(history).filter(([k, v]) => k === 'v' || k === 'start' || JSON.stringify(v) !== JSON.stringify(blank[k])))
  return toBase64Url(JSON.stringify(slim))
}

/** Reads a link. Everything in it is untrusted: only known identifiers and sensible numbers are kept. */
export function decodePlan(text, content) {
  if (!text || text.length > MAX_LENGTH) throw new Error('This plan link is not complete.')
  let raw
  try { raw = JSON.parse(fromBase64Url(text)) } catch { throw new Error('This plan link is damaged. Check that it was copied in full.') }
  if (!raw || typeof raw !== 'object' || raw.v !== SCHEMA_VERSION) throw new Error('This plan link was made with another version of the tool.')
  const year = (v) => (Number.isInteger(v) && v > 1900 && v < 2200 ? v : null)
  const dose = (v) => (typeof v === 'number' && v >= 0 && v < 1e7 ? v : null)
  const one = (v, allowed) => (allowed.includes(v) ? v : null)
  const has = (map, k) => Object.prototype.hasOwnProperty.call(map, k)
  const pick = (obj, ok, map) => Object.fromEntries(Object.entries(obj && typeof obj === 'object' ? obj : {}).filter(([k]) => ok(k)).map(([k, v]) => [k, map(v)]))
  const STATUS = ['yes', 'no', 'unknown']
  const levels = content.strata.levels.map((l) => l.id)
  const h = emptyHistory(year(raw.start) || new Date().getFullYear())
  const list = (section, map) => ({ status: one(section?.status, STATUS), items: [...new Set(Array.isArray(section?.items) ? section.items : [])].filter((i) => typeof i === 'string' && has(map, i)) })
  Object.assign(h, {
    sex: one(raw.sex, ['female', 'male']), yob: year(raw.yob), yod: year(raw.yod), eot: year(raw.eot),
    diagnosis: typeof raw.diagnosis === 'string' && has(content.diagnosisById, raw.diagnosis) ? raw.diagnosis : null,
    otherDiagnoses: [...new Set((Array.isArray(raw.otherDiagnoses) ? raw.otherDiagnoses : []).filter((d) => typeof d === 'string' && has(content.diagnosisById, d)))],
    country: typeof raw.country === 'string' && /^[A-Z]{2}$/.test(raw.country) ? raw.country : '',
    regimen: typeof raw.regimen === 'string' && content.findRegimen(raw.regimen) ? raw.regimen : null,
    heritable: one(raw.heritable, STATUS) || 'unknown', highRisk: one(raw.highRisk, STATUS) || 'unknown', stratum: one(raw.stratum, levels) || 'D', level: one(raw.level, [1, 2, 3])
  })
  if (raw.chemo) h.chemo = { status: one(raw.chemo.status, STATUS), agents: pick(raw.chemo.agents, (k) => has(content.agentById, k), (v) => ({ dose: dose(v?.dose), ...(v?.assumed === true ? { assumed: true } : {}) })) }
  if (raw.rt) h.rt = { status: one(raw.rt.status, STATUS), sites: (Array.isArray(raw.rt.sites) ? raw.rt.sites : []).slice(0, 20).filter((s) => typeof s?.site === 'string' && has(content.siteById, s.site)).map((s) => ({ site: s.site, dose: dose(s.dose), ...(s.assumed === true ? { assumed: true } : {}) })), end: year(raw.rt.end) }
  if (raw.surgery) h.surgery = list(raw.surgery, content.surgeryById)
  if (raw.conditions) h.conditions = { ...list(raw.conditions, content.conditionById), status: one(raw.conditions.status, STATUS) }
  if (raw.hct) h.hct = { status: one(raw.hct.status, STATUS), type: one(raw.hct.type, ['autologous', 'allogeneic', 'unspecified']) }
  const isTest = (k) => has(content.testById, k)
  h.providers = pick(raw.providers, isTest, (v) => (typeof v === 'string' && has(content.providerById, v) ? v : null))
  h.lastDone = pick(raw.lastDone, isTest, year)
  h.choices = pick(raw.choices, isTest, (v) => (v === true || (Number.isInteger(v) && v >= 1 && v <= 10) ? v : null))
  h.strataByTest = pick(raw.strataByTest, isTest, (v) => ({ all: one(v?.all, levels), years: pick(v?.years, year2, (s) => one(s, levels)) }))
  h.mods = pick(raw.mods, year2, (v) => Object.fromEntries(Object.entries(v && typeof v === 'object' ? v : {}).filter(([k, x]) => ['growing', 'puberty_complete', 'pregnant', 'planning_pregnancy', 'fertility_question'].includes(k) && typeof x === 'boolean')))
  return h
}
const year2 = (k) => /^(19|20|21)\d\d$/.test(k)
