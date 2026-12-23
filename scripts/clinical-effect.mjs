// What would change for patients? Runs the approved version and this version of the content and the rules engine on the
// same reference patients, and lists every difference in words.
//   npm run clinical:effect                      compare with origin/main
//   npm run clinical:effect -- --base v0.1.0     compare with another version
//   ... --require-words                          fail if there is a difference and no save explains it (used on GitHub)
import { execFileSync } from 'node:child_process'
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

const ROOT = new URL('..', import.meta.url).pathname
const arg = (name, fallback) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : fallback }
const base = arg('--base', 'origin/main')
const git = (...a) => execFileSync('git', a, { cwd: ROOT, encoding: 'utf8', maxBuffer: 1e8 })

/** The content as the module builds it, without Vite. */
async function load(dir) {
  const read = (f) => JSON.parse(readFileSync(join(dir, 'content', f), 'utf8'))
  const all = (folder) => readdirSync(join(dir, 'content', folder)).filter((f) => f.endsWith('.json')).sort().map((f) => read(`${folder}/${f}`))
  const own = join(dir, 'content', 'build.js')
  let build
  if (existsSync(own)) build = (await import(pathToFileURL(own))).buildContent
  else { // versions up to 0.1.0 keep it in index.js
    const text = readFileSync(join(dir, 'content', 'index.js'), 'utf8')
    const code = `const byName = (a, b) => a.name.localeCompare(b.name)\nconst index = (list) => Object.fromEntries(list.map((x) => [x.id, x]))\n${text.slice(text.indexOf('export function buildContent'))}`
    build = (await import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`)).buildContent
  }
  const content = build({
    exposures: read('exposures.json'), tests: read('tests.json'), systems: read('organ-systems.json'), diagnoses: read('diagnoses.json'), riskLevels: read('risk-levels.json'),
    strata: read('strata.json'), providers: read('providers.json'), pending: read('pending-topics.json'), visit: read('visit.json'), learn: read('learn.json'), resources: read('resources.json'),
    topics: all('late-effects'), regimenSets: all('regimens')
  })
  const engine = async (f) => import(pathToFileURL(join(dir, 'engine', f)))
  return { content, ...(await engine('plan.js')), ...(await engine('history.js')) }
}

const NO = { status: 'no', items: [] }
/** Invented survivors: one woman and one man for every treatment plan, and some for single exposures and missing answers. */
function patients({ content, emptyHistory, applyRegimen }) {
  const list = []
  const person = (sex) => ({ ...emptyHistory(2026), sex, yob: 2008, yod: 2016, eot: 2018 })
  for (const set of content.regimenSets) for (const regimen of set.regimens) for (const sex of ['female', 'male']) {
    const { history } = applyRegimen(person(sex), set, regimen)
    if (history.rt.status === null) history.rt = { status: 'no', sites: [], end: null }
    history.conditions = NO
    list.push([`${regimen.id}, ${sex}`, history])
  }
  const plain = (sex, more) => ({ ...person(sex), diagnosis: 'HOD', chemo: { status: 'no', agents: {} }, rt: { status: 'no', sites: [], end: null }, surgery: NO, hct: { status: 'no', type: null }, conditions: NO, ...more })
  for (const agent of content.exposures.agents) for (const dose of [100, 250, 10000]) list.push([`${agent.name} ${dose}, female`, plain('female', { chemo: { status: 'yes', agents: { [agent.id]: { dose } } } })])
  for (const site of content.exposures.radiationSites) for (const dose of [10, 15, 30]) for (const sex of ['female', 'male']) list.push([`${site.name} ${dose} Gy, ${sex}`, plain(sex, { rt: { status: 'yes', sites: [{ site: site.id, dose }], end: 2018 } })])
  for (const s of content.exposures.surgeries) list.push([`${s.name}, male`, plain('male', { surgery: { status: 'yes', items: [s.id] } })])
  for (const x of content.exposures.conditions) list.push([`${x.name}, female`, plain('female', { conditions: { status: 'yes', items: [x.id] } })])
  list.push(['Transplant, female', plain('female', { hct: { status: 'yes', type: 'allogeneic' } })])
  list.push(['Nothing known, female', { ...emptyHistory(2026), sex: 'female', yob: 2008 }])
  list.push(['Doses not known, male', plain('male', { chemo: { status: 'yes', agents: { doxorubicin: { dose: null }, cisplatin: { dose: null } } }, rt: { status: 'yes', sites: [{ site: 'chest', dose: null }], end: null } })])
  return new Map(list)
}

/** What a clinician would see: the risk of each late effect, and each test with its words and its years in the next 25. */
function outcome(version, history) {
  const plan = version.buildPlan(JSON.parse(JSON.stringify(history)), version.content)
  const facts = new Map()
  for (const a of plan.assessments) facts.set(`Risk: ${a.topic.name}`, a.status === 'none' ? 'none' : a.status === 'possible' ? 'possible, history missing' : a.tier.label)
  for (const row of plan.rows) {
    const due = [], words = new Set()
    for (let y = 2026; y <= 2050; y++) { const cell = row.cell(y); if (cell.status === 'due') due.push(y); if (cell.label) words.add(cell.label) }
    const every = due.length < 2 ? due.join('') : due.every((y, i) => !i || y === due[i - 1] + 1) ? `every year from ${due[0]} to ${due.at(-1)}` : due.join(', ')
    facts.set(`Test: ${row.test.name}`, `${[...words].slice(0, 3).join('; ')}${every ? ` (due ${every})` : ' (not due)'}`)
  }
  facts.set('Follow-up level', plan.level?.level ? `Level ${plan.level.level}` : 'none')
  return facts
}

const temp = mkdtempSync(join(tmpdir(), 'aria-effect-'))
let failed = false
try {
  mkdirSync(join(temp, 'old'))
  const from = git('merge-base', base, 'HEAD').trim()
  execFileSync('tar', ['-x', '-C', join(temp, 'old')], { input: execFileSync('git', ['archive', from, 'src/survivorship/engine', 'src/survivorship/content'], { cwd: ROOT, maxBuffer: 1e8 }) })
  const [before, now] = [await load(join(temp, 'old/src/survivorship')), await load(join(ROOT, 'src/survivorship'))]
  const people = patients(now)
  const older = patients(before)
  const groups = new Map()
  let touched = 0
  for (const [name, history] of people) {
    const known = older.get(name)
    if (!known) continue // a new plan or drug: nothing to compare with
    // A plan is compared with its own doses at the time; a dose correction is a difference for the patient
    const [a, b] = [outcome(before, known), outcome(now, history)]
    let any = false
    for (const key of new Set([...a.keys(), ...b.keys()])) {
      const [was, is] = [a.get(key) ?? 'not in the plan', b.get(key) ?? 'not in the plan']
      if (was === is) continue
      any = true
      const id = `${key}\n${was}\n${is}`
      groups.set(id, [...(groups.get(id) || []), name])
    }
    if (any) touched++
  }
  const added = [...people.keys()].filter((n) => !older.has(n)).length
  const lines = [`## What changes for patients`, '', `${people.size} invented reference patients, compared with ${base}. ${touched ? `**${touched} get a different plan.**` : 'Nobody gets a different plan.'}${added ? ` ${added} are new and have nothing to be compared with.` : ''}`, '']
  if (groups.size) {
    lines.push('| What | Before | After | Patients | For example |', '|---|---|---|---|---|')
    const cell = (t) => t.replace(/\|/g, '/').slice(0, 220)
    const sorted = [...groups].sort((a, b) => b[1].length - a[1].length)
    for (const [id, who] of sorted.slice(0, 60)) { const [key, was, is] = id.split('\n'); lines.push(`| ${cell(key)} | ${cell(was)} | ${cell(is)} | ${who.length} | ${cell(who[0])} |`) }
    if (sorted.length > 60) lines.push('', `And ${sorted.length - 60} more kinds of difference.`)
  }
  const words = [...git('log', '--no-merges', '--format=%B', `${from}..HEAD`).matchAll(/^Clinical-effect: (.+)$/gm)].map((m) => m[1]).filter((w) => w.split(/\s+/).length >= 4)
  if (words.length) lines.push('', '**In the words of the people who made the change:**', ...words.map((w) => `- ${w}`))
  if (groups.size && !words.length) {
    lines.push('', '**Nobody has said in words what this changes for patients (RULES.md, R10).** Save again with: `python3 tools/work.py save "what you changed" --effect "what changes, for whom, and why"`')
    failed = process.argv.includes('--require-words')
  }
  const text = lines.join('\n')
  console.log(text)
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${text}\n`)
} finally { rmSync(temp, { recursive: true, force: true }) }
process.exitCode = failed ? 1 : 0
