import { reactive } from 'vue'
import { describe, expect, test } from 'vitest'
import { bundledContent as c } from '../src/survivorship/content/index.js'
import { emptyHistory, applyRegimen, yearProblems } from '../src/survivorship/engine/history.js'
import { buildPlan } from '../src/survivorship/engine/plan.js'
import { assessTopic, doseToOrgan, doxorubicinEquivalent } from '../src/survivorship/engine/rules.js'
import { followUpLevel } from '../src/survivorship/engine/ncsi.js'
import { encodePlan, decodePlan } from '../src/survivorship/engine/codec.js'
import { readSite } from '../src/survivorship/engine/site.js'
import { ariaSite } from '../src/survivorship/aria/site.js'
import { readDose } from '../src/survivorship/engine/number.js'
import { likelyExposures } from '../src/survivorship/engine/estimate.js'

const none = { status: 'no', items: [] }
function history(over = {}) {
  const h = { ...emptyHistory(2026), sex: 'female', yob: 2010, yod: 2018, eot: 2020, diagnosis: 'OTH', chemo: { status: 'no', agents: {} }, rt: { status: 'no', sites: [], end: null }, surgery: none, conditions: none, hct: { status: 'no', type: null } }
  return { ...h, ...over }
}
const chemo = (agents, status = 'yes') => ({ status, agents: Object.fromEntries(Object.entries(agents).map(([k, dose]) => [k, { dose }])) })
const rt = (sites, status = 'yes') => ({ status, sites: Object.entries(sites).map(([site, dose]) => ({ site, dose })), end: null })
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
    expect(topic('ototoxicity', history({ chemo: chemo({ carboplatin: 3000 }) })).tier.id).toBe('carboplatin')
  })
  test('DXA on entry and at age 25', () => {
    expect(due(history({ rt: rt({ cranial: 24 }) }), 'dxa', 2026, 2060)).toEqual([2026, 2035])
    expect(due(history({ yob: 1995, rt: rt({ cranial: 24 }) }), 'dxa', 2026, 2060)).toEqual([2026])
  })
  test('pituitary blood tests yearly until 15 years after diagnosis or radiation, whichever is later, then shared', () => {
    const h = history({ rt: rt({ cranial: 30 }) })
    expect(row(h, 'cortisol').cell(2035).status).toBe('due')
    expect(row(h, 'cortisol').cell(2036).status).toBe('shared')
  })
  test('lung function tests are not advised; bleomycin alone is not an IGHG lung risk', () => {
    expect(row(history({ rt: rt({ chest: 20 }) }), 'pft').cell(2026).status).toBe('not')
    expect(topic('pulmonary-dysfunction', history({ chemo: chemo({ bleomycin: 120 }) })).status).toBe('none')
  })
  test('pregnancy adds the heart scan to that year only', () => {
    const h = history({ yob: 2000, chemo: chemo({ doxorubicin: 60 }), mods: { 2027: { pregnant: true } } })
    expect(due(h, 'pregnancy_echo', 2026, 2029)).toEqual([2027])
  })
  test('growth checks stop when growth and puberty are complete', () => {
    const h = history({ rt: rt({ cranial: 18 }) })
    expect(row(h, 'growth_puberty').cell(2026).status).toBe('due')
    expect(row(h, 'growth_puberty').cell(2029).status).toBe('none')
    expect(row({ ...h, mods: { 2026: { growing: false, puberty_complete: true } } }, 'growth_puberty')?.cell(2026).status ?? 'none').toBe('none')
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
  test('CVP plans ask about OEPA, which adds 160 mg/m2 of doxorubicin', () => {
    for (const id of ['HOD-A-4', 'HOD-B-5', 'HOD-C-5', 'HOD-D-5']) {
      const { set, regimen } = c.findRegimen(id)
      const r = applyRegimen(emptyHistory(2026), set, regimen)
      expect(r.history.chemo.agents.doxorubicin).toBeUndefined()
      expect(r.addOns[0].exposures.find((e) => e.agent === 'doxorubicin').dose).toBe(160)
    }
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
    expect(decodePlan(encodePlan(h), c)).toEqual(h)
  })
  test('a tampered link keeps only known values', () => {
    const bad = btoa(JSON.stringify({ v: 1, start: 2026, sex: '<img>', diagnosis: 'constructor', yob: '1990', chemo: { status: 'yes', agents: { __proto__x: { dose: 1 }, doxorubicin: { dose: -5 } } }, rt: { status: 'yes', sites: [{ site: 'toString' }, null] }, providers: { echo: '<b>' }, name: 'Jane' }))
    const h = decodePlan(bad, c)
    expect(h).toMatchObject({ sex: null, diagnosis: null, yob: null, chemo: { agents: { doxorubicin: { dose: null } } }, rt: { sites: [] }, conditions: { status: null }, providers: { echo: null } })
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

describe('findings of the independent review against IGHG (22 December 2026)', () => {
  const cell = (h, id, y = 2026) => row(h, id)?.cell(y)
  test('an unknown chest dose never gives a firm "not recommended" or a firm 5-year schedule', () => {
    const low = cell(history({ chemo: chemo({ doxorubicin: 50 }), rt: rt({ chest: null }) }), 'echo')
    expect(low.status).toBe('unknown')
    expect(low.check.join()).toMatch(/Radiation dose/)
    const mid = cell(history({ chemo: chemo({ doxorubicin: 150 }), rt: rt({ chest: null }) }), 'echo')
    expect(mid).toMatchObject({ status: 'due', unsettled: true })
  })
  test('pituitary checks start at diagnosis for tumor or surgery, 1 year after radiation otherwise', () => {
    const base = { start: 2026, yod: 2026, eot: 2029 }
    expect(cell(history({ ...base, conditions: { status: 'yes', items: ['cns_tumor_hp'] } }), 'cortisol').status).toBe('due')
    const h = history({ ...base, rt: { ...rt({ cranial: 30 }), end: 2027 } })
    expect(cell(h, 'cortisol', 2027).status).toBe('none')
    expect(cell(h, 'cortisol', 2028).status).toBe('due')
  })
  test('the heart scan 5 years after diagnosis stays after an earlier scan is recorded', () => {
    expect(due(history({ yod: 2022, eot: 2024, chemo: chemo({ doxorubicin: 150 }), lastDone: { echo: 2026 } }), 'echo', 2026, 2033)).toEqual([2027, 2032])
  })
  test('timing from radiation uses the year radiation ended, and says when it is not known', () => {
    const h = history({ yob: 1995, yod: 2010, eot: 2022, rt: { ...rt({ chest: 21 }), end: 2012 } })
    expect(cell(h, 'breast_imaging').status).toBe('due')
    const unknown = cell(history({ yob: 1995, yod: null, eot: null, rt: rt({ chest: 21 }) }), 'breast_imaging')
    expect(unknown).toMatchObject({ dateUnknown: true })
    expect(unknown.check).toContain('Year radiation ended')
  })
  test('puberty is asked about, not guessed from age', () => {
    const h = history({ yob: 2012, chemo: chemo({ cyclophosphamide: 4000 }) })
    expect(cell(h, 'growth_puberty').status).toBe('due')
    expect(cell(h, 'menstrual_history').status).toBe('unknown')
    expect(cell({ ...h, mods: { 2026: { puberty_complete: true } } }, 'menstrual_history', 2027).status).toBe('due')
  })
  test('boys with pituitary radiation and alkylating agents get testosterone in puberty', () => {
    expect(cell(history({ sex: 'male', yob: 2013, rt: rt({ cranial: 30 }), chemo: chemo({ cyclophosphamide: 4000 }) }), 'testosterone').status).toBe('context')
  })
  test('unknown chemotherapy does not cancel what known treatment already requires', () => {
    expect(cell(history({ rt: rt({ abdomen_upper: 20 }), chemo: chemo({}, 'unknown') }), 'urine_protein').status).toBe('due')
    expect(cell(history({ chemo: chemo({ cisplatin: 400 }, 'unknown') }), 'electrolytes').status).toBe('due')
  })
  test('breast imaging after upper abdominal radiation waits for the survivor to decide', () => {
    const h = history({ yob: 1995, yod: 2005, eot: 2006, rt: rt({ abdomen_upper: 20 }) })
    expect(cell(h, 'breast_imaging').status).toBe('shared')
    expect(due({ ...h, choices: { breast_imaging: true } }, 'breast_imaging', 2026, 2028)).toEqual([2026, 2027, 2028])
  })
  test('the thyroid decision, and a chosen ultrasound, appear in the visit', () => {
    const h = history({ rt: rt({ neck: 21 }) })
    const has = (list) => list.some((x) => x.row.test.id === 'thyroid_check')
    expect(has(buildPlan(h, c).visit(2026).selective)).toBe(true)
    expect(has(buildPlan({ ...h, choices: { thyroid_check: true } }, c).visit(2026).due)).toBe(true)
  })
  test('a chosen test without a guideline interval needs one to be agreed', () => {
    const h = history({ rt: rt({ cranial: 24 }), choices: { brain_mri: true } })
    expect(cell(h, 'brain_mri')).toMatchObject({ status: 'shared', needsInterval: true })
    expect(due({ ...h, choices: { brain_mri: 5 }, lastDone: { brain_mri: 2024 } }, 'brain_mri', 2026, 2035)).toEqual([2029, 2034])
  })
  test('surveillance can continue by choice after the guideline limit', () => {
    const h = history({ yob: 1960, yod: 1975, eot: 1976, rt: rt({ chest: 30 }) })
    expect(cell(h, 'breast_imaging').status).toBe('shared')
    expect(cell({ ...h, choices: { breast_imaging: true } }, 'breast_imaging').status).toBe('due')
  })
  test('a missed bone scan at 25 is overdue, not dropped', () => {
    expect(due(history({ yob: 2000, yod: 2008, eot: 2010, rt: rt({ cranial: 24 }), lastDone: { dxa: 2013 } }), 'dxa', 2026, 2030)).toEqual([2026])
  })
  test('brain surgery away from the pituitary gets one hormone check', () => {
    expect(due(history({ surgery: { status: 'yes', items: ['tumor_resection_brain'] } }), 'cortisol', 2026, 2040)).toEqual([2026])
  })
  test('unknown relapse history does not settle the ALL level', () => {
    expect(followUpLevel(history({ diagnosis: 'ALL', chemo: chemo({ vincristine: 10 }), conditions: { status: 'unknown', items: [] } }), c)).toMatchObject({ level: 3, possible: [1, 3] })
  })
})

describe('the stratum of the hospital', () => {
  const stores = (codes, extra = {}) => ({
    resources: { siteGlobalId: '1-23', resourcesProfile: Object.entries(codes).map(([resourceId, selectionTypeValueCode]) => ({ siteGlobalId: '1-23', resourceId: ` ${resourceId} `, selectionTypeValueCode })), strataResMap: [], GuestUserResources: [], ...extra },
    siteInfo: { selectedSiteInfo: { siteGlobalId: '1-23', sitePreferredName: 'Hospital' } },
    globalSearch: { availableStrataForRes: [{ diseaseCode: 'HOD', strataCode: 'C' }] }
  })
  const read = (s) => readSite(ariaSite(s), c)

  test('is the highest one whose resources are all available, from ARIA store fields', () => {
    expect(read(stores({ ultrasound: 'A', xray: 'M' })).stratum).toBe('B')
    expect(read(stores({ ultrasound: 'A', xray: 'N', echo: 'Y', audiometry: 'Y', mammography: 'Y' })).stratum).toBe('A')
    expect(read(stores({ ultrasound: 'A', xray: 'A', echo: 'Y', audiometry: 'A', mammography: 'M' })).stratum).toBe('C')
    expect(read(stores({})).known).toBe(false)
    expect(read(stores({})).stratum).toBe('A')
    expect(read(stores({})).treatmentStratum('HOD')).toBe('C')
  })
  test('ignores the resources of another hospital, and reads a guest profile from its own place', () => {
    const s = stores({ ultrasound: 'A', xray: 'A' }); s.resources.siteGlobalId = '9-99'
    expect(read(s).known).toBe(false)
    s.resources.siteGlobalId = '0-001'
    s.resources.GuestUserResources = { siteGlobalId: '0-001', resources: [{ resourceId: 'ultrasound', selectionTypeValueCode: 'A' }, { resourceId: 'xray', selectionTypeValueCode: 'A' }] }
    expect(read(s).stratum).toBe('B')
  })
  test('uses the resource map of ARIA when it has a row for survivorship', () => {
    const s = stores({ R12: 'A' }, { strataResMap: [{ diseaseCode: 'SURV', stratumTable: [{ strataCode: 'C', resourceList: 'R12, R99' }, { strataCode: 'B', resourceList: 'R12' }, { strataCode: 'A', resourceList: '' }] }] })
    expect(read(s).stratum).toBe('B')
  })
})

describe('follow-up from the ARIA guidelines', () => {
  test('carboplatin alone: yearly hearing tests for 5 years, then as indicated; cisplatin follows IGHG', () => {
    const cell = (h, y) => buildPlan(h, c).rows.find((r) => r.test.id === 'audiometry')?.cell(y)
    const h = history({ chemo: chemo({ carboplatin: 4000 }), eot: 2024 })
    expect([2026, 2027, 2028, 2029].map((y) => cell(h, y).status)).toEqual(['due', 'due', 'due', 'due'])
    expect(cell(h, 2030).status).toBe('context')
    expect(cell(history({ chemo: chemo({ cisplatin: 400 }), eot: 2024 }), 2035).status).not.toBe('context')
  })
  test('neck radiation: yearly TSH and T4', () => {
    expect(due(history({ rt: rt({ neck: 21 }) }), 'ft4_tsh', 2026, 2029)).toEqual([2026, 2027, 2028, 2029])
  })
})

test('craniospinal radiation with a boost counts the highest dose to an organ, not the sum', () => {
  const { set, regimen } = c.findRegimen('MED-B-AR-A9961A')
  const h = applyRegimen(history({ yob: 2018 }), set, regimen).history
  expect(doseToOrgan('brain', { history: h, content: c }).map((s) => s.total)).toEqual([23.4, 54])
  expect(topic('ototoxicity', h).tier.id).toBe('risk')
  expect(followUpLevel(h, c).level).toBe(3)
})

test('doses typed with a comma are read as written, or questioned', () => {
  for (const [text, dose] of [['37,5', 37.5], ['37.5', 37.5], ['0,125', 0.125], ['.5', 0.5], ['1200', 1200], ['1 200', 1200], ['1,200.5', 1200.5], ['1,200,000', 1200000], ['', null]]) expect([text, readDose(text)]).toEqual([text, dose])
  for (const text of ['1,200', '12a', '-3', '1.2.3', '1e5']) expect(readDose(text)).toBeUndefined()
})
