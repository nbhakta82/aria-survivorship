// Cases from the independent review of 22 December 2026: combinations of treatments, dates and answers that once gave a wrong plan.
// E = engine, C = clinical rule, P = print. Page numbers refer to the IGHG recommendations of July 2026 or the ARIA guideline (AMG).
import {test,expect,vi} from 'vitest'
import {createApp,h,nextTick} from 'vue'
import {createPinia} from 'pinia'
import {createRouter,createMemoryHistory,RouterView} from 'vue-router'
import {bundledContent as c,buildPlan,createSurvivorship,applyRegimen,encodePlan,decodePlan,emptyHistory} from '../src/survivorship/index.js'
import {regimenOutlook} from '../src/survivorship/engine/generic.js'
import {yearProblems} from '../src/survivorship/engine/history.js'
import {followUpLevel} from '../src/survivorship/engine/ncsi.js'
import {readSite} from '../src/survivorship/engine/site.js'
import {ariaSite} from '../src/survivorship/aria/site.js'
import {bandLabel} from '../src/survivorship/engine/schedule.js'
import {rowSummary,treatmentSummary} from '../src/survivorship/pdf/facts.js'
import {useHistoryStore} from '../src/survivorship/store.js'

function patient({sex='female',age=15,since=4,dx=1,drugs={},fields=[],op=[],hx=[],hct=null,...rest}={}){
  return {...emptyHistory(2026),sex,diagnosis:'HOD',yob:2026-age,yod:2026-since-dx,eot:2026-since,
    chemo:{status:Object.keys(drugs).length?'yes':'no',agents:Object.fromEntries(Object.entries(drugs).map(([k,dose])=>[k,{dose}]))},
    rt:{status:fields.length?'yes':'no',end:null,sites:fields.map(([site,dose])=>({site,dose}))},
    surgery:{status:op.length?'yes':'no',items:op},conditions:{status:hx.length?'yes':'no',items:hx},
    hct:{status:hct?'yes':'no',type:hct},...rest}
}
const row=(p,id)=>p.rows.find(r=>r.test.id===id)
const cell=(p,id,y=2026)=>row(p,id)?.cell(y)
const ass=(p,id)=>p.assessments.find(x=>x.topic.id===id)
const p=opts=>buildPlan(patient(opts),c)
const regimen=(id,opts={})=>{
  const {set,regimen}=c.findRegimen(id)
  return applyRegimen(patient(opts),set,regimen).history
}
const check=(plan,id,y=2026)=>cell(plan,id,y)?.status??'absent'
const inSix=(plan,id)=>plan.visit(2026).upcoming.some(x=>x.when==='In 6 months'&&[c.testById[id].name,row(plan,id).cell(2026).entry.item.testName].includes(x.name))

test('E1: neck RT thyroid test at EOT is not displaced by future HP schedule',()=>{
  expect(check(p({since:0,fields:[['neck',20]]}),'ft4_tsh')).toBe('due')
  expect(check(p({since:0,fields:[['neck',20],['cranial',18]]}),'ft4_tsh')).toBe('due')
})
test('E1: prepubertal ovarian growth check survives new cranial RT',()=>{
  const h={age:7,since:0,drugs:{cyclophosphamide:1000}}
  expect(check(p(h),'growth_puberty')).toBe('due')
  expect(check(p({...h,fields:[['cranial',18]]}),'growth_puberty')).toBe('due')
})
test('E2: a pre-treatment ferritin cannot satisfy the transplant entry screen',()=>{
  const plan=p({hct:'allogeneic',since:2,lastDone:{ferritin:2018}})
  expect(check(plan,'ferritin')).toBe('due')
})
test('E2: a pre-treatment DXA cannot postpone entry DXA to age 25',()=>{
  expect(check(p({since:2,fields:[['cranial',18]],lastDone:{dxa:2018}}),'dxa')).toBe('due')
})
test('E3: an incomplete RT history with a recorded low-dose field can change ALL level',()=>{
  const a=patient({diagnosis:'ALL',fields:[['cranial',18]]})
  a.rt.status='unknown'
  expect(followUpLevel(a,c).possible).toEqual([2,3])
})
test('E4: ALL plus HOD always needs level 3 with known RT',()=>{
  expect(followUpLevel(patient({diagnosis:'ALL',otherDiagnoses:['HOD'],fields:[['cranial',null]]}),c).possible).toEqual([3])
})
test('E4: a confirmed 30 Gy field rules out level 2 regardless of field order',()=>{
  expect(followUpLevel(patient({diagnosis:'ALL',fields:[['craniospinal',null],['cranial',30]]}),c).possible).toEqual([3])
})
test('E5: generic male HP follow-up includes testosterone',()=>{
  const {set,regimen:r}=c.findRegimen('MED-B-AR-A9961A')
  const g=regimenOutlook(set,r,[],c)
  expect(check(buildPlan(regimen(r.id,{sex:'male',age:18}),c),'testosterone')).toBe('due')
  expect(g.rows.filter(x=>x.sexes.includes('male')).map(x=>x.test.id)).toContain('testosterone')
})
test('E5: generic pregnancy echo is not a male recommendation',()=>{
  const {set,regimen:r}=c.findRegimen('ALL-B-SR-DE')
  expect(regimenOutlook(set,r,[],c).rows.find(x=>x.test.id==='pregnancy_echo').sexes).toEqual(['female'])
})
test('E6: hormone labs are not started by a shunt before the head radiation anniversary',()=>{
  const plan=p({since:0,op:['csf_shunt'],fields:[['cranial',18]]})
  expect(check(plan,'cortisol')).not.toBe('due')
})
test('E7: the next due year respects the end of a timed schedule',()=>{
  const plan=p({age:60,since:45,fields:[['chest',21]]})
  expect(check(plan,'breast_imaging',2027)).toBe('shared')
  expect(cell(plan,'breast_imaging').next).toBeFalsy()
})
test('E8: the over-60 overview includes an 89-year-old survivor',()=>{
  const plan=p({age:89,since:79,drugs:{doxorubicin:300}})
  expect(check(plan,'echo')).toBe('due')
  expect(bandLabel(row(plan,'echo'),plan.history,61,null)).not.toEqual([])
})
test('E9: the next thyroid surveillance date cannot be skipped on a one-year modality override',()=>{
  const plan=p({age:25,since:10,fields:[['neck',21]],stratum:'A',choices:{thyroid_check:true},strataByTest:{thyroid_check:{all:null,years:{2028:'D'}}}})
  expect(cell(plan,'thyroid_check').next).toBe(2028)
  expect(check(plan,'thyroid_check',2028)).toBe('due')
})
test('E10: unknown year of treatment cannot provide a firm five-year thyroid start',()=>{
  const plan=p({fields:[['neck',15]],eot:null,yod:null,choices:{thyroid_check:true}})
  expect(cell(plan,'thyroid_check').check).toContain('Year radiation ended')
})
test('E11: unknown birth year cannot bypass the breast start age without a warning',()=>{
  const plan=p({yob:null,fields:[['chest',21]],since:10})
  expect(cell(plan,'breast_imaging').check).toContain('Year of birth')
})
test('E12: a generated link must not lose a later high-risk diagnosis',()=>{
  const h=patient({diagnosis:'NHL',otherDiagnoses:['OST','EWS','RMS','NBL','WLM','HOD'],fields:[['neck',10]]})
  expect(followUpLevel(h,c).level).toBe(3)
  expect(followUpLevel(decodePlan(encodePlan(h),c),c).level).toBe(3)
})
test('E13: an ordinary long history generated by the module remains readable',()=>{
  const h=patient({age:1,since:0,dx:0})
  for(let i=0;i<80;i++)h.mods[2026+i]={fertility_question:false,growing:i<17,puberty_complete:i>=15}
  expect(decodePlan(encodePlan(h),c)).toEqual(h)
})
test('E14: ARIA disease subtable must participate in the resource match',()=>{
  const x=ariaSite({resources:{siteGlobalId:'1',resourcesProfile:[{resourceId:'r',siteGlobalId:'1',selectionTypeValueCode:'A'}],strataResMap:[{diseaseCode:'SURV',diseaseSubCodes:[{stratumTable:[{strataCode:'C',resourceList:'r'}]}]}]},globalSearch:{},siteInfo:{}})
  expect(readSite(x,c).stratum).toBe('C')
})
test('E14: no resources available does not qualify a hospital for a restricted B row',()=>{
  expect(readSite({resources:[],levels:[{strataCode:'B',resourceList:'r'}]},c).stratum).toBe('A')
})
test('E15: radiation cannot end before the sole cancer was diagnosed',()=>{
  const h=patient({fields:[['neck',20]]});h.rt.end=2017
  expect(yearProblems(h,2026).length).toBeGreaterThan(0)
})
test('E16: the next visit date is not silently computed from a pre-existing radiation year after refill',()=>{
  const h=patient({fields:[['neck',20]]});h.rt.end=2017
  const {set,regimen:r}=c.findRegimen('MED-B-AR-A9961A')
  expect(applyRegimen(h,set,r).history.rt.end).toBeNull()
})
test('C1: Hodgkin AMG p77, 6-month thyroid assessment',()=>{
  expect(inSix(p({since:0,fields:[['neck',21]]}),'ft4_tsh')).toBe(true)
})
test('C1: NB AMG p89, 6-month thyroid assessment',()=>{
  expect(inSix(buildPlan(regimen('NBL-A-SIOPEN-HR-OPEC',{since:1}),c),'ft4_tsh')).toBe(true)
})
test('C1: LGG AMG p80, first two years require audiology within six months',()=>{
  expect(inSix(buildPlan(regimen('LGG-P-CARBO',{since:1}),c),'audiometry')).toBe(true)
})
test.each(['NBL-A-SIOPEN-HR-L2-CE4','NBL-A-SIOPEN-HR-L2-CE4-CADO4','NBL-B-SIOPEN-HR-CE4-CADO2'])('C2: high-risk NB needs thyroid surveillance %s',id=>{
  const h=regimen(id,{since:1})
  h.rt.status='no'
  expect(check(buildPlan(h,c),'ft4_tsh')).toBe('due')
})
test('C3: incomplete puberty still needs a six-monthly HP exam even if growth stopped',()=>{
  const plan=p({age:14,fields:[['cranial',20]],mods:{2026:{growing:false,puberty_complete:false}}})
  expect(inSix(plan,'growth_puberty')).toBe(true)
})
test('C4: a shunt cannot cancel the existing LGG carboplatin audiogram',()=>{
  const h=regimen('LGG-P-CARBO',{since:1,lastDone:{audiometry:2025}})
  expect(check(buildPlan(h,c),'audiometry')).toBe('due')
  h.surgery={status:'yes',items:['csf_shunt']}
  expect(check(buildPlan(h,c),'audiometry')).toBe('due')
})
test('C6: no automatic fertility test for a prepubertal boy solely because of a fertility question',()=>{
  expect(check(p({age:5,sex:'male',drugs:{cyclophosphamide:500},mods:{2026:{fertility_question:true}}}),'semen')).not.toBe('due')
})
test('C6: prepubertal girl without delayed puberty should not automatically get FSH for fertility',()=>{
  expect(check(p({age:5,sex:'female',drugs:{cyclophosphamide:500},mods:{2026:{fertility_question:true}}}),'fsh_estradiol')).not.toBe('due')
})
test('C7: unknown RT can change a steroid-only shared DXA to a definite indication',()=>{
  const plan=p({rt:{status:'unknown',sites:[],end:null},drugs:{corticosteroids:null}})
  expect(cell(plan,'dxa').check.length).toBeGreaterThan(0)
})
test('C8: a known extended course of therapy must not erase the diagnosis+5 echo',()=>{
  const plan=p({age:10,since:1,dx:4,drugs:{doxorubicin:100}})
  expect(check(plan,'echo')).toBe('due')
})
test('C9: a known pregnancy with uncertain anthracycline history cannot be reported as no test',()=>{
  const plan=p({age:21,chemo:{status:'unknown',agents:{}},mods:{2026:{pregnant:true}}})
  expect(check(plan,'pregnancy_echo')).toBe('unknown')
})
test('E19: reversing two TBI records cannot withdraw echo',()=>{
  const fields=[['tbi',10],['tbi',2],['chest',8]]
  const a=p({fields}),b=p({fields:fields.slice().reverse()})
  expect(check(a,'echo')).toBe(check(b,'echo'))
})
test.each(['A','B','C','D'].flatMap(level=>['COG','SIOPEN'].map(group=>'NBL-'+level+'-'+group+'-LR-SURG')))('E20: surgery-only neuroblastoma cannot say no treatment recorded %s',id=>{
  const plan=buildPlan(regimen(id),c)
  expect(plan.history.surgery.status).toBe('yes')
  expect(plan.level.level).toBe(1)
})
test('E21: rounding must not put doxorubicin on the other side of the threshold',()=>{
  const plan=p({drugs:{doxorubicin:99.99}})
  expect(check(plan,'echo')).toBe('not')
  expect(ass(plan,'cardiomyopathy').because.join(' ')).not.toContain('100 mg/m2')
})
test('E21: a 9.99 Gy field must not print as 10 Gy in the PDF',()=>{
  const plan=p({fields:[['chest',9.99]]})
  expect(treatmentSummary(plan).rt[0].text).not.toContain('10 Gy')
})
test('E23: an old plan must not print an elapsed next due date for a current visit',()=>{
  const plan=p({age:25,start:2020,since:10,drugs:{doxorubicin:300}})
  expect(check(plan,'echo')).toBe('due')
  expect(rowSummary(plan,row(plan,'echo'),2026).nextDue).toBe(2026)
})
test('E24: an old plan must not run out of lifelong visits at age 90',()=>{
  const plan=p({age:90,since:90,dx:0,start:1936,drugs:{doxorubicin:300}})
  expect(check(plan,'echo')).toBe('due')
  expect(cell(plan,'echo').next).toBe(2028)
})
test('E25: incomplete history for a single option should not invent completion from a string',()=>{
  const h=patient({age:15,fields:[['testes',15]],sex:'male',mods:{2026:{puberty_complete:'false'}}})
  expect(decodePlan(encodePlan(h),c).mods[2026].puberty_complete).not.toBe(true)
})
test.each(['NBL-C-SIOPEN-IR-OPEC','NBL-D-SIOPEN-5'])('C2: intermediate NB must not be labelled high risk by cisplatin %s',id=>{
  const h=regimen(id,{since:1})
  h.rt.status='no'
  expect(ass(buildPlan(h,c),'thyroid-dysfunction').tier?.id).not.toBe('neuroblastoma')
})
test('P1: the printed upcoming text must not deny future checks',async()=>{
  const {buildCarePlanPdf}=await import('../src/survivorship/pdf/index.js')
  const {Doc}=await import('../src/survivorship/pdf/layout.js')
  const capture=vi.spyOn(Doc.prototype,'para')
  try{
    const plan=p({age:24,drugs:{doxorubicin:300}})
    expect(check(plan,'echo',2028)).toBe('due')
    await buildCarePlanPdf({plan,parts:['visit'],years:[2026]})
    expect(capture.mock.calls.map(x=>x[0])).not.toContain('Nothing further scheduled.')
  }finally{capture.mockRestore()}
})
test('P2: stratum A visit-only PDF must mention the indicated imaging referral',async()=>{
  const {buildCarePlanPdf}=await import('../src/survivorship/pdf/index.js')
  const {Doc}=await import('../src/survivorship/pdf/layout.js')
  const capture=vi.spyOn(Doc.prototype,'para')
  try{
    const plan=p({age:28,since:15,fields:[['chest',21]],stratum:'A'})
    await buildCarePlanPdf({plan,parts:['visit'],years:[2026]})
    expect(capture.mock.calls.map(x=>x[0]).join(' ')).toMatch(/mammogram|mammography/i)
  }finally{capture.mockRestore()}
})
test('C10: 4-year-olds need referral, not simply the adult audiometry modality',()=>{
  const plan=p({age:4,since:2,drugs:{cisplatin:125}})
  const entry=plan.visit(2026).due.find(e=>e.row.test.id==='audiometry')
  expect(entry.modality.name+' '+entry.cell.entry.item.text).toMatch(/audiologist/i)
})
test('C11: adult male pituitary review requires LH as well as testosterone',()=>{
  const plan=p({age:19,sex:'male',fields:[['cranial',30]]})
  expect(cell(plan,'testosterone').entry.item.text).toContain('and LH')
  expect(row(plan,'testosterone').test.name).not.toContain('if indicated')
})
test('C12: moderate echo earlier appointment must persist after increasing dose',()=>{
  const opts={age:16,since:2,dx:2,lastDone:{echo:2025}}
  const mid=p({...opts,drugs:{doxorubicin:150}})
  const high=p({...opts,drugs:{doxorubicin:300}})
  expect(check(mid,'echo',2027)).toBe('due')
  expect(check(high,'echo',2027)).toBe('due')
})
test('E17: an unknown birth sex from an incomplete plan does not display as Male',async()=>{
  const view=await mount({name:'surv-plan',hash:'#p='+encodePlan(patient({sex:null}))})
  try{expect(document.querySelector('.summary').textContent).not.toContain('SexMale')}finally{view.app.unmount()}
})
test('E18: consolidation question must return on the next patient',async()=>{
  const view=await mount({name:'surv-generator'})
  try{
    const click=async label=>{[...document.querySelectorAll('button')].find(x=>x.textContent.includes(label)).click();await nextTick()}
    const load=async()=>{const select=document.querySelector('#plan-id');select.value='NBL-B-COG-4';select.dispatchEvent(new Event('change'));await nextTick()}
    await load()
    await click('Yes, add the doses')
    const store=useHistoryStore(view.pinia)
    expect(store.history.chemo.agents.doxorubicin.dose).toBe(120)
    await click('Clear the form')
    await load()
    expect(store.history.chemo.agents.doxorubicin.dose).toBe(60)
    expect(document.body.textContent.includes('Yes, add the doses')).toBe(true)
  }finally{
    delete c.findRegimen('NBL-B-COG-4').regimen.addOns[0].done
    view.app.unmount()
  }
})
async function mount(at){
  window.scrollTo=vi.fn()
  document.body.innerHTML='<div id="app"></div>'
  const module=createSurvivorship(),pinia=createPinia(),router=createRouter({history:createMemoryHistory(),routes:module.routes})
  const app=createApp({render:()=>h(RouterView)}).use(pinia).use(router).use(module)
  await router.push(at);await router.isReady();app.mount('#app');await nextTick()
  return {app,pinia}
}
