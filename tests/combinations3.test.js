// Third round of the independent review, 22 December 2026. See combinations.test.js.
import {test,expect,vi} from 'vitest'
import {createApp,h,nextTick} from 'vue'
import {createPinia} from 'pinia'
import {createMemoryHistory,createRouter,RouterView} from 'vue-router'
import {buildPlan,bundledContent as c,createSurvivorship,emptyHistory,encodePlan} from '../src/survivorship/index.js'
import {planRoute} from '../src/survivorship/address.js'
import {testName} from '../src/survivorship/engine/schedule.js'
import {rowSummary} from '../src/survivorship/pdf/facts.js'
import {Doc} from '../src/survivorship/pdf/layout.js'
import {buildCarePlanPdf} from '../src/survivorship/pdf/index.js'

const now=new Date().getFullYear()
const make=({age=12,since=4,drugs={},rt=[],transplant=false,op=[],...args}={})=>buildPlan({
  ...emptyHistory(now),diagnosis:'HOD',sex:'female',yob:now-age,yod:now-since-1,eot:now-since,
  chemo:{status:Object.keys(drugs).length?'yes':'no',agents:Object.fromEntries(Object.entries(drugs).map(([k,dose])=>[k,{dose}]))},
  rt:{status:rt.length?'yes':'no',end:null,sites:rt.map(([site,dose])=>({site,dose}))},
  surgery:{status:op.length?'yes':'no',items:op},hct:{status:transplant?'yes':'no',type:transplant?'allogeneic':null},
  conditions:{status:'no',items:[]},...args
},c)
const row=(p,id)=>p.rows.find(r=>r.test.id===id)
const at=(p,id,y=now)=>row(p,id)?.cell(y)
const summary=(p,id)=>rowSummary(p,row(p,id),now)
async function visitLine(p,id){
  window.scrollTo=vi.fn()
  const mod=createSurvivorship(),router=createRouter({history:createMemoryHistory(),routes:mod.routes})
  const app=createApp({render:()=>h(RouterView)}).use(createPinia()).use(router).use(mod)
  document.body.innerHTML='<div id="app"></div>'
  try{
    await router.push(planRoute(encodePlan(p.history)));await router.isReady();app.mount('#app');await nextTick()
    const name=testName(row(p,id),at(p,id))
    const li=[...document.querySelectorAll('li.line')].find(x=>x.querySelector('strong')?.textContent===name)
    expect(li).toBeTruthy()
    return li.textContent
  }finally{app.unmount()}
}
async function words(plan,part){
  const spy=vi.spyOn(Doc.prototype,'para')
  try{
    await buildCarePlanPdf({plan,parts:[part],years:[now]})
    return spy.mock.calls.map(x=>x[0]).join(' ')
  }finally{spy.mockRestore()}
}
const cranial=[['cranial',18]]

// engine/schedule.js:143–165. Track the last valid completion relative to the
// unconfirmed milestone, not just whether there is a date anywhere in the record.
test('A1 IGHG p40: old transplant entry ferritin cannot be retired by a pretreatment test',()=>{
  const p=make({since:3,transplant:true,start:now-1,lastDone:{ferritin:now-5}})
  expect(at(p,'ferritin',now-1).status).toBe('due')
  expect(['due','unknown']).toContain(at(p,'ferritin').status)
})
test('A1 IGHG p34: recorded entry DXA cannot confirm a later unrecorded age-25 repeat',()=>{
  const p=make({age:26,since:12,rt:cranial,start:now-10,lastDone:{dxa:now-10}})
  expect(at(p,'dxa',now-1).status).toBe('due')
  expect(['due','unknown']).toContain(at(p,'dxa').status)
})

// schedule.js:206–211 changes the heading, TestLine.vue:17,27–29 still uses the other reason.
test('A2 IGHG p31 vs NB AMG p89: mandatory free T4 must not be described as conditional in the visit',async()=>{
  const p=make({age:7,since:1,diagnosis:'NBL',highRisk:'yes',rt:cranial})
  const line=await visitLine(p,'ft4_tsh')
  expect(line).toContain('TSH and free T4')
  expect(line).not.toMatch(/free T4 if TSH is abnormal/i)
})

// content/late-effects/breast-cancer.json:146–197; engine/plan.js:13–19.
// Count the mammography component of the chosen combined study only once.
test('A3 IGHG pp3–5: doxorubicin plus upper abdomen, both choices, one mammogram with MRI',()=>{
  const p=make({age:32,since:15,drugs:{doxorubicin:200},rt:[['abdomen_upper',20]],choices:{breast_imaging:true,breast_mammogram:1}})
  const imaging=p.visit(now).due.filter(x=>x.row.test.id.startsWith('breast_'))
  expect(imaging.find(x=>x.row.test.id==='breast_imaging')?.modality.name).toContain('Mammogram')
  expect(imaging.map(x=>x.row.test.id)).toEqual(['breast_imaging'])
})

// pdf/facts.js:208–222 omits the unless check in engine/schedule.js:99.
test('B1 IGHG pp3–5: chest 21 Gy suppresses separate doxorubicin-only mammography in PDF as well',async()=>{
  const p=make({age:32,since:15,drugs:{doxorubicin:200},rt:[['chest',21]]})
  expect(row(p,'breast_mammogram')).toBeUndefined()
  expect(await words(p,'lateEffects')).not.toContain('mammogram from age 30')
})
test('B1 IGHG pp30–32: after HP irradiation PDF must not also prescribe the surgery-only cortisol rule',async()=>{
  const p=make({op:['tumor_resection_brain'],rt:cranial})
  expect(at(p,'cortisol').status).toBe('due')
  expect(await words(p,'lateEffects')).not.toContain('Morning cortisol once after brain surgery outside the pituitary')
})

// engine/schedule.js:136,177–178; pdf/facts.js:159–164. IGHG p34 gives the default;
// here it is the earlier shared choice, not p34, that requires a 2-year interval.
test('B2 IGHG p34 and agreed shorter-interval decision: print retained DXA frequency, not just age 25',()=>{
  const p=make({age:12,since:6,drugs:{corticosteroids:1},rt:cranial,choices:{dxa:2},lastDone:{dxa:now-2}})
  expect(at(p,'dxa').next).toBe(now+2)
  expect(summary(p,'dxa').label).toMatch(/2 years|biennial/i)
})

// pdf/facts.js:217–221 reads the raw choice instead of engine/schedule.js:108–111.
test('B3 IGHG p11: PDF must not override a capped 2-year palpation interval with 5 years',async()=>{
  const p=make({age:25,since:10,rt:[['neck',20]],stratum:'A',choices:{thyroid_check:5}})
  expect(at(p,'thyroid_check').next).toBe(now+2)
  expect(await words(p,'lateEffects')).not.toContain('Every 5 years')
})

// TestLine.vue:17,29 and ototoxicity.json:92–119,174–211. Describe the handover too.
test('B4 IGHG p21 and AMG NB p89: both platinums, do not imply hearing checks cease after year five',async()=>{
  const p=make({age:14,since:5,diagnosis:'NBL',highRisk:'yes',drugs:{cisplatin:100,carboplatin:1000}})
  expect(at(p,'audiometry').next).toBe(now+5)
  expect(await visitLine(p,'audiometry')).not.toContain('then as clinically indicated')
})
// pdf/facts.js:152–164 and pdf/cover.js:184–189. A future due date wins over
// today's question and the missing list does not include the unconfirmed exam.
test('B5 IGHG p34: outstanding DXA must still be flagged in the PDF cover even with the future age-25 repeat',async()=>{
  const p=make({age:12,since:3,start:now-1,rt:cranial})
  expect(at(p,'dxa').status).toBe('unknown')
  expect(await words(p,'cover')).toMatch(/whether the test planned|confirm that the first test/i)
})
// engine/rules.js:21–25. Synthetic precision edge: either limit accepted input
// precision explicitly or compare the decimal total without rounding it up.
test('B6 IGHG pp14–15: a genuine value just below the threshold must not round into surveillance',()=>{
  expect(at(make({drugs:{doxorubicin:99.9999996}}),'echo').status).toBe('not')
})
