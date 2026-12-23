// Second round of the independent review, 22 December 2026. See combinations.test.js.
import {expect,test,vi} from 'vitest'
import {createApp,h,nextTick} from 'vue'
import {createMemoryHistory,createRouter,RouterView} from 'vue-router'
import {createPinia} from 'pinia'
import {bundledContent as c,createSurvivorship,emptyHistory,buildPlan,encodePlan,decodePlan,applyRegimen} from '../src/survivorship/index.js'
import {rowSummary,treatmentSummary} from '../src/survivorship/pdf/facts.js'
import {testName} from '../src/survivorship/engine/schedule.js'
import {readSite} from '../src/survivorship/engine/site.js'
import {ariaSite} from '../src/survivorship/aria/site.js'
import {yearProblems} from '../src/survivorship/engine/history.js'
import {planRoute} from '../src/survivorship/address.js'
import {buildCarePlanPdf} from '../src/survivorship/pdf/index.js'
import {Doc} from '../src/survivorship/pdf/layout.js'

const history=({drugs={},rt=[],op=[],age=16,since=4,dx=1,...rest}={})=>({
  ...emptyHistory(2026),yob:2026-age,yod:2026-since-dx,eot:2026-since,diagnosis:'HOD',sex:'female',
  chemo:{status:Object.keys(drugs).length?'yes':'no',agents:Object.fromEntries(Object.entries(drugs).map(([k,dose])=>[k,{dose}]))},
  rt:{status:rt.length?'yes':'no',sites:rt.map(([site,dose])=>({site,dose})),end:null},
  surgery:{status:op.length?'yes':'no',items:op},conditions:{status:'no',items:[]},hct:{status:'no',type:null},...rest
})
const plan=opts=>buildPlan(history(opts),c)
const row=(p,id)=>p.rows.find(r=>r.test.id===id)
const cell=(p,id,y=2026)=>row(p,id)?.cell(y)
const status=(p,id,y)=>cell(p,id,y)?.status??'absent'
const due=(p,id)=>p.visit(2026).due.some(x=>x.row.test.id===id)
const next=(p,id)=>row(p,id)&&rowSummary(p,row(p,id),2026).nextDue
const upcoming=(p,id)=>p.visit(2026).upcoming.filter(u=>u.name===c.testById[id].name||u.name===cell(p,id)?.entry?.item.testName).map(u=>u.when)
const nb={diagnosis:'NBL',highRisk:'yes',since:1,age:7}
const cranial=[['cranial',18]]
const neck=[['neck',20]]
const cis={cisplatin:100}
const carbo={carboplatin:1000}
const alk={cyclophosphamide:500}
const thyroid={age:24,rt:neck,since:10,choices:{thyroid_check:true},stratum:'D'}
async function pdfWords(p,parts=['visit']){
  const spy=vi.spyOn(Doc.prototype,'para')
  try{
    await buildCarePlanPdf({plan:p,parts,years:[2026]})
    return spy.mock.calls.map(x=>x[0]).join(' ')
  }finally{spy.mockRestore()}
}
test('R1 mandatory free T4 for pituitary surveillance survives faster NB TSH',()=>{
  const p=plan({...nb,rt:cranial})
  expect(due(p,'ft4_tsh')).toBe(true)
  expect(testName(row(p,'ft4_tsh'),cell(p,'ft4_tsh'))).not.toContain('if TSH is abnormal')
})
test('R2 high-risk NB: adding neck RT cannot remove the year-one six-month check',()=>{
  expect(cell(plan(nb),'ft4_tsh').soon).toBe(true)
  expect(cell(plan({...nb,rt:neck}),'ft4_tsh').soon).toBe(true)
})
test.each([
  ['ft4_tsh',{since:0,rt:neck}],
  ['ft4_tsh',nb],
  ['audiometry',{diagnosis:'LGG',drugs:carbo,since:1}],
  ['growth_puberty',{age:7,rt:cranial}]
])('R3 %s completed this year must not erase the next six-month reminder', (id,o)=>{
  expect(cell(plan(o),id).soon).toBe(true)
  expect(cell(plan({...o,lastDone:{[id]:2026}}),id).soon).toBe(true)
})
test.each(['cortisol','ft4_tsh'])('R4 possible field cannot hide a neurosurgery check: %s',id=>{
  const o={op:['tumor_resection_brain']}
  expect(status(plan(o),id)).toBe('due')
  expect(status(plan({...o,rt:[['eye_orbit',20]]}),id)).toBe('due')
})
test('R5 an uncertain cisplatin history must not hide known carboplatin follow-up',()=>{
  const h=history({diagnosis:'LGG',age:5,since:1,drugs:carbo})
  expect(due(buildPlan(h,c),'audiometry')).toBe(true)
  h.chemo.status='unknown'
  expect(due(buildPlan(h,c),'audiometry')).toBe(true)
})
test('R6 high-risk NB without a known platinum still has an audiogram in Table 35',()=>{
  expect(status(plan(nb),'audiometry')).toBe('due')
})
test('R7 old unverified plan cannot presume entry ferritin was completed',()=>{
  const p=plan({start:2025,since:3,hct:{status:'yes',type:'allogeneic'}})
  expect(status(p,'ferritin',2025)).toBe('due')
  expect(['due','unknown']).toContain(status(p,'ferritin'))
})
test('R8 known diagnosis but unknown end must be flagged for RT-anchored tests too',()=>{
  const p=plan({age:29,yod:2015,eot:null,rt:[['chest',21]]})
  expect(cell(p,'breast_imaging').check.length).toBeGreaterThan(0)
})
test('R9 year-only future lastDone cannot clear a real current indication',()=>{
  const h=history({drugs:{doxorubicin:300},lastDone:{echo:2035}})
  const d=decodePlan(encodePlan(h),c)
  expect(yearProblems(d,2026).length>0||due(buildPlan(d,c),'echo')).toBe(true)
})
test('R10 unchosen thyroid surveillance is a discussion, not an upcoming order',()=>{
  const p=plan({rt:neck,since:4})
  expect(status(p,'thyroid_check',2027)).toBe('shared')
  expect(upcoming(p,'thyroid_check')).not.toContain('In 2027')
})
test('R10 already completed once-only electrolytes must not appear in coming up as due',()=>{
  const p=plan({drugs:cis,since:1,lastDone:{electrolytes:2026}})
  expect(status(p,'electrolytes',2027)).toBe('context')
  expect(upcoming(p,'electrolytes')).not.toContain('In 2027')
})
test('R11 biennial hearing follow-up belongs in the two-year upcoming list',()=>{
  const p=plan({drugs:cis,age:7})
  expect(cell(p,'audiometry').next).toBe(2028)
  expect(upcoming(p,'audiometry')).toContain('In 2028')
})
test('R12 age transition: newly due adult hormones must appear in upcoming and next',()=>{
  const p=plan({age:17,rt:cranial})
  expect(next(p,'sex_hormones_f')).toBe(2027)
  expect(upcoming(p,'sex_hormones_f')).toContain('In 2027')
})
test('R13 the PDF must not say no tests are due when an annual vaccine is due',async()=>{
  const p=plan({op:['lung_chest_surgery']})
  expect(status(p,'flu_vaccine',2027)).toBe('due')
  expect(await pdfWords(p)).not.toContain('No test falls due in the next two years.')
})
test('R14 newer selected thyroid method must not inherit a prior method name in later years',async()=>{
  const p=plan({...thyroid,strataByTest:{thyroid_check:{all:null,years:{2026:'A'}}}})
  expect(cell(p,'thyroid_check').next).toBe(2028)
  expect(status(p,'thyroid_check',2028)).toBe('due')
  expect(await pdfWords(p,['schedule'])).toMatch(/ultrasound/i)
})
test('R15 the overview and standalone schedule must retain mandatory LH',async()=>{
  const p=plan({age:19,sex:'male',rt:cranial})
  expect(testName(row(p,'testosterone'),cell(p,'testosterone'))).toContain('and LH')
  expect(await pdfWords(p,['schedule'])).toContain('and LH')
})
test('R15 standalone schedule must distinguish reflex T4 in high-risk NB',async()=>{
  const p=plan(nb)
  expect(await pdfWords(p,['schedule'])).toContain('if TSH is abnormal')
})
test('R16 unknown primary cannot suppress a known additional Hodgkin diagnosis',()=>{
  expect(plan({diagnosis:null,otherDiagnoses:['HOD'],rt:neck}).level.level).toBe(3)
})
test('R17 an empty parent resource table must not eclipse child tables',()=>{
  const site=ariaSite({resources:{siteGlobalId:'1',resourcesProfile:[{resourceId:'r',siteGlobalId:'1',selectionTypeValueCode:'A'}],strataResMap:[{diseaseCode:'SURV',stratumTable:[],diseaseSubCodes:[{stratumTable:[{strataCode:'C',resourceList:'r'}]}]}]},globalSearch:{},siteInfo:{}})
  expect(readSite(site,c).stratum).toBe('C')
})
test('R18 precision must not put 9.9999 Gy on the other side of the boundary',()=>{
  const p=plan({rt:[['chest',9.9999]]})
  expect(treatmentSummary(p).rt[0].text).not.toContain('10 Gy')
})
test('R19 the 90th year must not jump back to the first year',async()=>{
  window.scrollTo=vi.fn()
  const mod=createSurvivorship(),router=createRouter({history:createMemoryHistory(),routes:mod.routes})
  const app=createApp({render:()=>h(RouterView)}).use(createPinia()).use(router).use(mod)
  document.body.innerHTML='<div id="app"></div>'
  try{
    await router.push(planRoute(encodePlan(history({age:0,since:0,dx:0,drugs:{doxorubicin:300}})),{year:2116}));await router.isReady();app.mount('#app');await nextTick()
    expect(document.querySelector('#tab-visit').textContent).toContain('2116')
  }finally{app.unmount()}
})
test('R20 an agreed interval cannot silently vanish once a steroid user adds cranial RT',()=>{
  const h={age:12,since:6,drugs:{corticosteroids:1},choices:{dxa:2},lastDone:{dxa:2024}}
  expect(due(plan(h),'dxa')).toBe(true)
  expect(due(plan({...h,rt:cranial}),'dxa')).toBe(true)
})
test('R20 an agreed mammogram cannot silently revert to an unchosen option',()=>{
  const h={age:32,since:15,drugs:{doxorubicin:200},choices:{breast_mammogram:1}}
  expect(due(plan(h),'breast_mammogram')).toBe(true)
  const p=plan({...h,rt:[['abdomen_upper',20]]})
  expect(due(p,'breast_imaging')||due(p,'breast_mammogram')).toBe(true)
})
test('R21 the high-risk group is seen every 2 years: a scan of last year is followed by one next year (IGHG p 15)',()=>{
  const p=plan({age:12,since:4,lastDone:{echo:2025},drugs:{doxorubicin:250}})
  expect(cell(p,'echo').next).toBe(2027)
})
test('R22 adding TBI at age 40 should not postpone already due lipid testing',()=>{
  const h={age:40,since:0,rt:cranial}
  expect(due(plan(h),'lipids')).toBe(true)
  expect(due(plan({...h,rt:[...cranial,['tbi',8]]}),'lipids')).toBe(true)
})
test('R23 a five-year patient choice cannot make thyroid palpation a five-year test labelled 1 to 2',()=>{
  const p=plan({...thyroid,stratum:'A',choices:{thyroid_check:5}})
  expect(cell(p,'thyroid_check').next).toBeLessThanOrEqual(2028)
})
test('R24 a chosen 5-year DXA schedule cannot be ignored when RT changes from unknown to confirmed',()=>{
  const o={age:19,since:10,drugs:{corticosteroids:1},choices:{dxa:5},lastDone:{dxa:2021}}
  const h=history(o);h.rt.status='unknown'
  expect(status(buildPlan(h,c),'dxa')).toBe('due')
  expect(status(plan({...o,rt:cranial}),'dxa')).toBe('due')
})
test('R25 exact mixed-agent doses must not fall below the 100 mg/m2 echo threshold',()=>{
  const p=plan({drugs:{doxorubicin:13.6,daunorubicin:144}})
  expect(status(p,'echo')).toBe('due')
})
test.each([[99.6,.5,'moderate'],[248.7,2,'high']])('R25 drug order must not change the clinical tier for %s + %s plus 0.1 epirubicin',(d,a,expected)=>{
  const drugs={doxorubicin:d,daunorubicin:a,epirubicin:.1}
  const tiers=[drugs,Object.fromEntries(Object.entries(drugs).reverse())].map(agents=>plan({drugs:agents}).assessments.find(x=>x.topic.id==='cardiomyopathy').tier.id)
  expect(tiers).toEqual([expected,expected])
})
test('R26 transition after the first two years must not be printed as perpetual six-monthly TSH',()=>{
  const p=plan({...nb,rt:cranial})
  expect(cell(p,'ft4_tsh',2027).label).toBe('Yearly')
  expect(rowSummary(p,row(p,'ft4_tsh')).label).toMatch(/yearly|annual/i)
})
test('R27 schedule-only PDF still needs imaging referral at stratum A',async()=>{
  const p=plan({age:28,since:15,rt:[['chest',21]],stratum:'A'})
  expect(await pdfWords(p,['schedule'])).toMatch(/mammogram|mammography/i)
})
test('R28 an ended carboplatin follow-up must stay contextual if an obsolete choice is present',()=>{
  const p=plan({age:14,since:7,diagnosis:'LGG',drugs:carbo,choices:{audiometry:true}})
  expect(status(p,'audiometry')).toBe('context')
})
test('R29 a previous five-year ultrasound interval should not be retrospectively reset by a palpation override',()=>{
  const p=plan({...thyroid,lastDone:{thyroid_check:2024},strataByTest:{thyroid_check:{years:{2026:'A'}}}})
  expect(next(p,'thyroid_check')).toBe(2029)
})
test('R30 an earlier year of diagnosis used as end does not erase the early surveillance warning',()=>{
  const p=plan({diagnosis:'LGG',drugs:carbo,age:6,yod:2025,eot:null})
  expect(cell(p,'audiometry').check).toContain('Year treatment ended')
  expect(cell(p,'audiometry').soon||cell(p,'audiometry').label.includes('months')).toBe(true)
})
test('R31 a high-risk NB TSH choice cannot extend its time-limited schedule into lifelong testing',()=>{
  const p=plan({...nb,age:30,since:20,rt:cranial,choices:{ft4_tsh:5},lastDone:{ft4_tsh:2025}})
  expect(next(p,'ft4_tsh')).toBe(2030)
})
test('R32 a confirmed but incomplete radiation record must not give a definite surgery-only recommendation',()=>{
  const h=history({op:['tumor_resection_brain']})
  h.rt.status='unknown'
  expect(cell(buildPlan(h,c),'cortisol').check.length).toBeGreaterThan(0)
})
test('R33 approved C5 correction: 0–9 Gy chest with doxorubicin 200 is eligible',()=>{
  const p=plan({age:32,since:15,drugs:{doxorubicin:200},rt:[['chest',8]]})
  expect(status(p,'breast_mammogram')).toBe('shared')
})
test('control: thyroid method at last examination fixes the next due year',()=>{
  const p=plan({...thyroid,lastDone:{thyroid_check:2025},strataByTest:{thyroid_check:{years:{2025:'A',2027:'D'}}}})
  expect(next(p,'thyroid_check')).toBe(2027)
  expect(cell(p,'thyroid_check',2027).next).toBe(2032)
})
test('control: actual RT and diagnosis years both constrain pituitary end',()=>{
  const h=history({age:27,yod:2010,eot:2015,rt:cranial});h.rt.end=2014
  const p=buildPlan(h,c)
  expect(status(p,'cortisol',2029)).toBe('due')
  expect(status(p,'cortisol',2030)).toBe('shared')
  h.choices.cortisol=true
  expect(status(buildPlan(h,c),'cortisol',2030)).toBe('due')
})
test('control: high-risk prefills and old unknown statuses survive roundtrip',()=>{
  for(const r of c.regimenSetByDisease.NBL.regimens){
    const h=applyRegimen(history({since:1}),c.regimenSetByDisease.NBL,r).history
    const d=decodePlan(encodePlan(h),c)
    expect(d.highRisk).toBe(r.id==='NBL-A-COG-3'?'unknown':r.riskGroup.startsWith('High')?'yes':'no')
  }
})
test('control: a same-year done echo is not duplicated, and a pre-therapy test cannot cancel it',()=>{
  const o={drugs:{doxorubicin:250},since:2}
  expect(next(plan({...o,lastDone:{echo:2026}}),'echo')).toBe(2028)
  expect(next(plan({...o,lastDone:{echo:2023}}),'echo')).toBe(2026)
})
