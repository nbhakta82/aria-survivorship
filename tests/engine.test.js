import { reactive } from 'vue'
import { describe, expect, test } from 'vitest'
import { bundledContent as c } from '../src/survivorship/content/index.js'
import { emptyHistory, applyRegimen, yearProblems } from '../src/survivorship/engine/history.js'
import { buildPlan } from '../src/survivorship/engine/plan.js'
import { assessTopic, doxorubicinEquivalent } from '../src/survivorship/engine/rules.js'
import { followUpLevel } from '../src/survivorship/engine/ncsi.js'
import { encodePlan, decodePlan } from '../src/survivorship/engine/codec.js'
import { likelyExposures } from '../src/survivorship/engine/estimate.js'

const none = { status: 'no', items: [] }
function history(over = {}) {
  const h = { ...emptyHistory(2026), sex: 'female', yob: 2010, yod: 2018, eot: 2020, diagnosis: 'OTH', chemo: { status: 'no', agents: {} }, rt: { status: 'no', sites: [] }, surgery: none, hct: { status: 'no', type: null } }
  return { ...h, ...over }
}
const chemo = (agents, status = 'yes') => ({ status, agents: Object.fromEntries(Object.entries(agents).map(([k, dose]) => [k, { dose }])) })
const rt = (sites, status = 'yes') => ({ status, sites: Object.entries(sites).map(([site, dose]) => ({ site, dose })) })
const topic = (id, h) => assessTopic(c.topicById[id], h, c)
const row = (h, id) => buildPlan(h, c).rows.find((r) => r.test.id === id)
const due = (h, id, from, to) => { const r = row(h, id); const out = []; for (let y = from; y <= to; y++) if (r?.cell(y).status === 'due') out.push(y); return out }

describe('cardiomyopathy follows the IGHG 2022 table', () => {
  test.each([
    [99, 14, 'low'], [99, 15, 'moderate'], [99, 29.9, 'moderate'], [99, 30, 'high'],
    [100, 0, 'moderate'], [249, 14, 'moderate'], [100, 15, 'high'], [250, 0, 'high'], [0, 30, 'high'], [0, 14, 'low']
  ])('doxorubicin %s mg/m2 and heart %s Gy: %s', (dose, gy, tier) => {
    const h = history({ chemo: dose ? chemo({ doxorubicin: dose }) : chemo({}, 'no'), rt: gy ? rt({ chest: gy }) : rt({}, 'no') })
    expect(topic('cardiomyopathy', h).tier.id).toBe(tier)
  })
  test('converts to doxorubicin equivalents', () => {
    const dox = doxorubicinEquivalent(history({ chemo: chemo({ daunorubicin: 100, mitoxantrone: 10, doxorubicin: 75 }) }), c)
    expect(dox.known).toBeCloseTo(60 + 105 + 75)
  })
  test('high risk every 2 years; moderate at 2 years, 5 years from diagnosis, then every 5', () => {
    expect(due(history({ chemo: chemo({ doxorubicin: 300 }) }), 'echo', 2026, 2032)).toEqual([2026, 2028, 2030, 2032])
    expect(due(history({ start: 2026, yod: 2025, eot: 2026, chemo: chemo({ doxorubicin: 150 }) }), 'echo', 2026, 2042)).toEqual([2028, 2030, 2035, 2040])
  })
  test('a recorded earlier test moves the next one', () => {
    expect(due(history({ chemo: chemo({ doxorubicin: 300 }), lastDone: { echo: 2025 } }), 'echo', 2026, 2031)).toEqual([2027, 2029, 2031])
    expect(due(history({ chemo: chemo({ doxorubicin: 300 }), lastDone: { echo: 2015 } }), 'echo', 2026, 2028)).toEqual([2026, 2028])
  })
})

describe('missing history is never read as no risk', () => {
  test('dose not known', () => {
    const a = topic('cardiomyopathy', history({ chemo: chemo({ doxorubicin: null }) }))
    expect(a.tier.id).toBe('low')
    expect(a.possibleTiers.map((t) => t.id)).toEqual(['high', 'moderate'])
    expect(a.missing).toContain('Total anthracycline dose')
    expect(row(history({ chemo: chemo({ doxorubicin: null }) }), 'echo').cell(2026).status).not.toBe('none')
  })
  test('chemotherapy not known gives a possible risk and no tick', () => {
    const h = history({ chemo: chemo({}, 'unknown') })
    expect(topic('ototoxicity', h).status).toBe('possible')
    expect(row(h, 'audiometry').cell(2026).status).toBe('unknown')
  })
  test('one known drug already over the threshold settles it', () => {
    expect(topic('cardiomyopathy', history({ chemo: chemo({ doxorubicin: 300 }, 'unknown') })).possibleTiers).toEqual([])
  })
  test('a field that may include the organ asks for confirmation', () => {
    const a = topic('cardiomyopathy', history({ rt: rt({ craniospinal: 36 }) }))
    expect(a.status).toBe('possible')
    expect(a.missing.join()).toMatch(/heart/)
  })
  test('unanswered sections count as not known', () => {
    expect(topic('hepatic-toxicity', history({ rt: { status: null, sites: [] } })).status).toBe('possible')
  })
})

describe('other recommendations', () => {
  test('breast imaging: later of age 25 and 8 years after radiation, shared decision after 60', () => {
    const h = history({ yob: 2000, yod: 2014, eot: 2015, rt: rt({ chest: 10 }) })
    expect(due(h, 'breast_imaging', 2026, 2028)).toEqual([2026, 2027, 2028])
    const late = history({ yob: 2004, yod: 2022, eot: 2023, rt: rt({ chest: 21 }) })
    expect(due(late, 'breast_imaging', 2026, 2032)).toEqual([2031, 2032])
    expect(row(h, 'breast_imaging').cell(2060).status).toBe('due')
    expect(row(h, 'breast_imaging').cell(2061).status).toBe('shared')
    expect(topic('breast-cancer', history({ rt: rt({ chest: 9.9 }) })).status).toBe('none')
    expect(topic('breast-cancer', history({ sex: 'male', rt: rt({ chest: 30 }) })).status).toBe('none')
  })
  test('hearing tests follow age', () => {
    expect(due(history({ yob: 2022, yod: 2024, eot: 2025, chemo: chemo({ cisplatin: 400 }) }), 'audiometry', 2026, 2045)).toEqual([2026, 2027, 2028, 2030, 2032, 2034, 2036, 2041])
    expect(topic('ototoxicity', history({ chemo: chemo({ carboplatin: 3000 }) })).status).toBe('none')
  })
  test('DXA on entry and at age 25', () => {
    expect(due(history({ rt: rt({ cranial: 24 }) }), 'dxa', 2026, 2060)).toEqual([2026, 2035])
    expect(due(history({ yob: 1995, rt: rt({ cranial: 24 }) }), 'dxa', 2026, 2060)).toEqual([2026])
  })
  test('pituitary blood tests yearly until 15 years after diagnosis, then shared', () => {
    const h = history({ rt: rt({ cranial: 30 }) })
    expect(row(h, 'cortisol').cell(2033).status).toBe('due')
    expect(row(h, 'cortisol').cell(2034).status).toBe('shared')
  })
  test('lung function tests are not advised; bleomycin alone is not an IGHG lung risk', () => {
    expect(row(history({ rt: rt({ chest: 20 }) }), 'pft').cell(2026).status).toBe('not')
    expect(topic('pulmonary-dysfunction', history({ chemo: chemo({ bleomycin: 120 }) })).status).toBe('none')
  })
  test('pregnancy adds the heart scan to that year only', () => {
    const h = history({ yob: 2000, chemo: chemo({ doxorubicin: 60 }), mods: { 2027: { pregnant: true } } })
    expect(due(h, 'pregnancy_echo', 2026, 2029)).toEqual([2027])
  })
  test('growth checks stop when growth is complete', () => {
    const h = history({ rt: rt({ cranial: 18 }) })
    expect(row(h, 'growth_puberty').cell(2026).status).toBe('due')
    expect(row(h, 'growth_puberty').cell(2029).status).toBe('none')
    expect(row({ ...h, mods: { 2026: { growing: false } } }, 'growth_puberty')?.cell(2026).status ?? 'none').toBe('none')
  })
  test('a test asked for by two topics appears once, at the higher frequency', () => {
    const rows = buildPlan(history({ rt: rt({ tbi: 12 }), hct: { status: 'yes', type: 'allogeneic' } }), c).rows
    expect(rows.filter((r) => r.test.id === 'bp')).toHaveLength(1)
    expect(due(history({ rt: rt({ tbi: 12 }), hct: { status: 'yes', type: 'allogeneic' } }), 'bp', 2026, 2028)).toEqual([2026, 2027, 2028])
  })
  test('a chosen thyroid check is scheduled by the stratum method', () => {
    const h = history({ rt: rt({ neck: 21 }), choices: { thyroid_check: true } })
    expect(due({ ...h, stratum: 'A' }, 'thyroid_check', 2026, 2030)).toEqual([2026, 2028, 2030])
    expect(due({ ...h, stratum: 'D' }, 'thyroid_check', 2026, 2031)).toEqual([2026, 2031])
  })
  test('a survivor treated with surgery alone keeps the care everyone gets', () => {
    const p = buildPlan(history({ surgery: { status: 'yes', items: ['other'] } }), c)
    expect(p.atRisk.map((a) => a.topic.id).sort()).toEqual(['education-employment', 'fatigue', 'mental-health'])
  })
})

describe('NCSI follow-up level', () => {
  const level = (over) => followUpLevel(history(over), c)
  test.each([
    ['HOD', 'no', 'yes', 2], ['HOD', 'yes', 'yes', 3], ['NHL', 'yes', 'yes', 2], ['OST', 'yes', 'yes', 3], ['OST', 'yes', 'no', 2], ['LGG', 'yes', 'no', 3]
  ])('%s radiation %s chemotherapy %s', (diagnosis, r, ch, expected) => {
    expect(level({ diagnosis, rt: r === 'yes' ? rt({ extremity: 30 }) : rt({}, 'no'), chemo: ch === 'yes' ? chemo({ vincristine: 10 }) : chemo({}, 'no') }).level).toBe(expected)
  })
  test('ALL uses its own rule', () => {
    const all = (o) => level({ diagnosis: 'ALL', chemo: chemo({ vincristine: 10 }), ...o }).level
    expect(all({})).toBe(1)
    expect(all({ rt: rt({ cranial: 18 }) })).toBe(2)
    expect(all({ rt: rt({ cranial: 24 }) })).toBe(3)
    expect(all({ hct: { status: 'yes', type: 'allogeneic' } })).toBe(3)
    expect(all({ conditions: { status: 'yes', items: ['relapse'] } })).toBe(3)
  })
  test('unknown treatment shows the higher possible level', () => {
    const l = level({ diagnosis: 'HOD', chemo: chemo({ doxorubicin: 200 }), rt: { status: 'unknown', sites: [] } })
    expect(l).toMatchObject({ level: 3, possible: [2, 3] })
  })
  test('gives no level when the published table has none', () => {
    expect(level({ diagnosis: 'AML' }).level).toBeNull()
  })
})

describe('regimens and links', () => {
  test('a plan prefills exposures but asks about conditional radiation', () => {
    const { set, regimen } = c.findRegimen('HOD-C-3')
    const r = applyRegimen(emptyHistory(2026), set, regimen)
    expect(r.history.chemo.agents.doxorubicin.dose).toBe(160)
    expect(r.history.rt.status).toBeNull()
    expect(r.radiationToConfirm.length).toBeGreaterThan(0)
  })
  test('a plan can be applied to the live form', () => {
    const { set, regimen } = c.findRegimen('OST-C-1')
    expect(applyRegimen(reactive(emptyHistory(2026)), set, regimen).history.chemo.agents.cisplatin.dose).toBe(480)
  })
  test('every regimen produces a plan', () => {
    for (const set of c.regimenSets) for (const regimen of set.regimens) {
      const { history: h } = applyRegimen({ ...emptyHistory(2026), sex: 'male', yob: 2015, eot: 2024 }, set, regimen)
      const plan = buildPlan(h, c)
      plan.visit(2026)
      expect(plan.rows.length).toBeGreaterThan(3)
    }
  })
  test('a link gives the same plan back', () => {
    const h = history({ diagnosis: 'HOD', chemo: chemo({ doxorubicin: 300 }), rt: rt({ chest: 21 }), mods: { 2027: { pregnant: true } }, strataByTest: { echo: { all: 'C', years: { 2028: 'A' } } }, providers: { echo: 'primary' }, lastDone: { echo: 2024 }, choices: { thyroid_check: true } })
    expect(decodePlan(encodePlan(h), c)).toEqual({ ...h, conditions: { status: 'no', items: [] } })
  })
  test('a tampered link keeps only known values', () => {
    const bad = btoa(JSON.stringify({ v: 1, start: 2026, sex: '<img>', diagnosis: 'constructor', yob: '1990', chemo: { status: 'yes', agents: { __proto__x: { dose: 1 }, doxorubicin: { dose: -5 } } }, rt: { status: 'yes', sites: [{ site: 'toString' }, null] }, providers: { echo: '<b>' }, name: 'Jane' }))
    const h = decodePlan(bad, c)
    expect(h).toMatchObject({ sex: null, diagnosis: null, yob: null, chemo: { agents: { doxorubicin: { dose: null } } }, rt: { sites: [] }, providers: { echo: null } })
    expect(h).not.toHaveProperty('name')
    expect(() => decodePlan('%%%', c)).toThrow(/damaged/)
  })
  test('impossible years are reported', () => {
    expect(yearProblems(history({ yob: 2020, yod: 2018 }), 2026)).toHaveLength(1)
  })
  test('likely exposures come only from ARIA plans', () => {
    const e = likelyExposures(history({ diagnosis: 'HOD' }), c)
    expect(e.agents.find((a) => a.agent === 'doxorubicin')).toMatchObject({ min: 100, max: 300 })
    expect(likelyExposures(history({ diagnosis: 'WLM' }), c)).toBeNull()
  })
})
