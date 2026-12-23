// Checks the content files: every rule, reference and source is usable. Run by npm run check:content and on every change.
import { readdirSync, readFileSync } from 'node:fs'
import Ajv from 'ajv/dist/2020.js'
const dir = new URL('../src/survivorship/content/', import.meta.url)
const read = (f) => JSON.parse(readFileSync(new URL(f, dir), 'utf8'))
const problems = []
const say = (file, text) => problems.push(`${file}: ${text}`)
const ids = (list) => new Set(list.map((x) => x.id))
const ex = read('exposures.json'); const tests = ids(read('tests.json')); const systems = ids(read('organ-systems.json')); const providers = ids(read('providers.json'))
const agents = ids(ex.agents); const sites = ids(ex.radiationSites); const surgeries = ids(ex.surgeries); const conditions = ids(ex.conditions); const classes = new Set(ex.agents.flatMap((a) => a.classes))
const organs = new Set(ex.radiationSites.flatMap((s) => Object.keys(s.reaches))); const diagnoses = ids(read('diagnoses.json')); const strata = ids(read('strata.json').levels)
const BASIS = ['ighg', 'aria-amg', 'cog', 'placeholder']; const STRENGTH = ['strong', 'moderate', 'shared', 'notRecommended', 'context']
const SCHEDULE = ['everyYears', 'everyMonths', 'everyVisit', 'once', 'onceThenAges', 'bands', 'range', 'alsoYearsAfterDx', 'chosenEvery', 'shared', 'none', 'context', 'onModifier']

const KINDS = ['all', 'any', 'not', 'agent', 'class', 'rt', 'site', 'surgery', 'condition', 'hct', 'sex', 'tier', 'diagnosis', 'always', 'never', 'doxEq', 'growing', 'postpubertal', 'highRiskNeuroblastoma']
const START = ['when', 'yearsAfterEot', 'yearsAfterRt', 'yearsAfterDx', 'minAge', 'ltfuEntry']
const END = ['then', 'afterAge', 'yearsAfterDx', 'yearsAfterRt', 'yearsAfterEot']
const strange = (file, object, known, what) => { for (const k of Object.keys(object || {})) if (!known.includes(k)) say(file, `unknown word "${k}" in a ${what}: ${JSON.stringify(object)}`) }

function rule(file, c, tiers = new Set()) {
  if (!c || typeof c !== 'object') return say(file, 'a rule is empty')
  for (const l of [c.all, c.any]) if (l) { if (!l.length) say(file, 'an all/any rule has no parts'); l.forEach((x) => rule(file, x, tiers)) }
  if (c.not) rule(file, c.not, tiers)
  const known = (key, set) => { if (c[key] !== undefined && !set.has(c[key])) say(file, `unknown ${key} "${c[key]}"`) }
  known('agent', agents); known('class', classes); known('rt', organs); known('site', sites); known('surgery', surgeries); known('condition', conditions)
  known('hct', new Set(['any', 'autologous', 'allogeneic'])); known('sex', new Set(['female', 'male']))
  for (const t of c.tier || []) if (!tiers.has(t)) say(file, `unknown risk group "${t}"`)
  for (const d of c.diagnosis || []) if (!diagnoses.has(d)) say(file, `unknown diagnosis "${d}"`)
  if (!KINDS.some((k) => k in c)) say(file, `rule not understood: ${JSON.stringify(c)}`)
  // A misspelled limit would be ignored by the engine, and the rule would then be true at any dose
  strange(file, c, [...KINDS, 'gte', 'gt'], 'rule')
  for (const limit of ['gte', 'gt']) if (limit in c && !(typeof c[limit] === 'number' && (c.agent || c.rt || c.doxEq))) say(file, `"${limit}" needs a number, and a drug, organ or anthracycline total: ${JSON.stringify(c)}`)
  if (c.doxEq && c.gte === undefined && c.gt === undefined) say(file, 'doxEq needs a limit')
}
function item(file, i, tiers) {
  if (!tests.has(i.test)) say(file, `unknown test "${i.test}"`)
  if (!BASIS.includes(i.basis)) say(file, `${i.test}: every recommendation needs a basis (${BASIS.join(', ')})`)
  if (!STRENGTH.includes(i.strength)) say(file, `${i.test}: unknown strength "${i.strength}"`)
  if (!i.text || !i.evidence) say(file, `${i.test}: text or evidence is missing`)
  const keys = Object.keys(i.schedule || {}); if (!keys.length || keys.some((k) => !SCHEDULE.includes(k))) say(file, `${i.test}: schedule not understood`)
  for (const start of [i.start || []].flat()) { strange(file, start, START, 'start'); if (start.when) rule(file, start.when, tiers) }
  strange(file, i.end, END, 'end'); strange(file, i.early, ['everyMonths', 'years', 'label'], 'early')
  rule(file, i.when, tiers); if (i.unless) rule(file, i.unless, tiers)
}
const visit = read('visit.json'); const ros = new Set(visit.reviewOfSystems.flatMap((s) => s.items.map((x) => x.id))); const exam = ids(visit.exam)
visit.baseline.forEach((i) => item('visit.json', i, new Set()))
for (const f of readdirSync(new URL('late-effects/', dir)).filter((x) => x.endsWith('.json'))) {
  const t = read(`late-effects/${f}`)
  if (`${t.id}.json` !== f) say(f, 'the id must match the file name')
  if (!systems.has(t.system)) say(f, `unknown organ system "${t.system}"`)
  if (!t.source?.citation || !t.source?.pages?.length || !/^https:\/\//.test(t.source?.url || '')) say(f, 'the source needs a citation, pages and an https link')
  const tiers = ids(t.risk); t.risk.forEach((r) => rule(f, r.when)); t.surveillance.forEach((i) => item(f, i, tiers))
  t.ros.filter((x) => !ros.has(x)).forEach((x) => say(f, `unknown symptom "${x}"`)); t.exam.filter((x) => !exam.has(x)).forEach((x) => say(f, `unknown examination "${x}"`))
  for (const x of t.filters) { const [k, v] = x.split(':'); if (!(['any', 'hct'].includes(x) || { site: sites, agent: agents, class: classes, surgery: surgeries }[k]?.has(v))) say(f, `unknown filter "${x}"`) }
}
read('pending-topics.json').topics.forEach((t) => rule('pending-topics.json', t.when))
for (const t of read('tests.json')) { if (!providers.has(t.provider)) say('tests.json', `${t.id}: unknown provider`); for (const m of t.modalities || []) if (!strata.has(m.from) || !BASIS.includes(m.basis)) say('tests.json', `${t.id}: stratum or basis not understood`); if (t.modalities && t.modalities[0].from !== 'A') say('tests.json', `${t.id}: needs an entry for stratum A`) }
// The format of the files: schemas/. Also refuses unknown words, empty texts, and a value that nobody has filled in yet
const ajv = new Ajv({ allErrors: true, strict: false })
for (const [folder, name] of [['late-effects', 'late-effect'], ['regimens', 'treatment-plans']]) {
  const valid = ajv.compile(JSON.parse(readFileSync(new URL(`../schemas/${name}.schema.json`, import.meta.url), 'utf8')))
  for (const f of readdirSync(new URL(`${folder}/`, dir)).filter((x) => x.endsWith('.json'))) {
    const text = readFileSync(new URL(`${folder}/${f}`, dir), 'utf8')
    if (/\bTODO\b/.test(text)) say(f, `${text.match(/\bTODO\b/g).length} places still say TODO`)
    if (!valid(JSON.parse(text))) for (const e of valid.errors.filter((e) => !['if', 'oneOf'].includes(e.keyword)).slice(0, 8)) say(f, `${e.instancePath || 'the file'} ${e.message}${e.params?.additionalProperty ? `: "${e.params.additionalProperty}"` : ''}`)
  }
}
for (const i of visit.baseline) if (i.basis !== 'ighg' && !i.ighgGap) say('visit.json', `${i.test}: say in ighgGap why IGHG does not cover this`)
const seen = new Set()
for (const f of readdirSync(new URL('regimens/', dir)).filter((x) => x.endsWith('.json'))) {
  const s = read(`regimens/${f}`)
  if (!diagnoses.has(s.disease) || `${s.slug}.json` !== f) say(f, 'disease or file name not understood')
  const planIds = new Set(s.regimens.flatMap((r) => r.ariaPlanIds || [r.id])); if (s.planGroups) for (const id of [...planIds, ...Object.keys(s.planGroups)]) if (!planIds.has(id) || !s.planGroups[id]) say(f, `${id}: planGroups and regimens do not match`)
  for (const r of s.regimens) {
    if (seen.has(r.id)) say(f, `${r.id} appears twice`); seen.add(r.id)
    for (const e of r.exposures) { if (!agents.has(e.agent)) say(f, `${r.id}: unknown drug "${e.agent}"`); if (e.dose !== null && !(e.dose >= 0)) say(f, `${r.id}: ${e.agent} dose is not a number`); if (e.dose !== null && (!e.basis || !e.pages.length)) say(f, `${r.id}: ${e.agent} has a dose without a calculation or page`) }
    for (const x of r.radiation) if (x.site !== 'involved_site' && !sites.has(x.site)) say(f, `${r.id}: unknown radiation site "${x.site}"`)
    for (const x of r.surgery) if (!surgeries.has(x.id)) say(f, `${r.id}: unknown surgery "${x.id}"`)
  }
}
if (problems.length) { console.error(`${problems.length} problem(s) in the content:\n- ${problems.join('\n- ')}`); process.exit(1) }
console.log(`Content is consistent: ${readdirSync(new URL('late-effects/', dir)).length} late effects, ${seen.size} treatment plans.`)
