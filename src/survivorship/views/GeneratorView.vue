<script setup>
import { computed, nextTick, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { storeToRefs } from 'pinia'
import { useSurvivorship } from '../context.js'
import { useHistoryStore } from '../store.js'
import { applyRegimen, emptyHistory, missingEssentials, yearProblems } from '../engine/history.js'
import { likelyExposures } from '../engine/estimate.js'
import { encodePlan, decodePlan } from '../engine/codec.js'
import { planCode, planRoute, useTopOfPage } from '../address.js'
import AppCrumbs from '../components/AppCrumbs.vue'
import ModalDialog from '../components/ModalDialog.vue'
import ExposureList from '../components/generator/ExposureList.vue'
import LiveOutlook from '../components/generator/LiveOutlook.vue'
import CommentLink from '../components/CommentLink.vue'
import ModuleNav from '../components/ModuleNav.vue'
import SiteStratum from '../components/SiteStratum.vue'

const { content, site: readSite, track } = useSurvivorship()
const site = computed(readSite)
const route = useRoute()
const router = useRouter()
const store = useHistoryStore()
const { history: h, ask, stratumChanged } = storeToRefs(store)
const ex = content.exposures
const editing = Boolean(planCode(route))
useTopOfPage()
/* The history is kept while the site is open, so say so before it is taken for the next patient's */
const patientOnly = ({ v, start, stratum, ...rest }) => JSON.stringify(rest)
/* Doses just carried over from a disease page are this patient's: no warning on that first arrival */
const held = ref(!editing && !store.carried && patientOnly(h.value) !== patientOnly(emptyHistory()))
store.carried = false
if (editing) { try { store.set(decodePlan(planCode(route), content)) } catch { store.reset(site.value.stratum) } stratumChanged.value = h.value.stratum !== site.value.stratum } else if (!stratumChanged.value) h.value.stratum = site.value.stratum
function setStratum(id) { h.value.stratum = id; stratumChanged.value = id !== site.value.stratum; track('Stratum', `Stratum ${id}`) }

const dialog = ref('')
const errorBox = ref(null)
const planId = ref(h.value.regimen || '')
const notKnown = ref({ diagnosis: editing && !h.value.diagnosis, yod: editing && !h.value.yod, eot: editing && !h.value.eot })

const planGroups = computed(() => {
  const one = content.regimenSetByDisease[h.value.diagnosis]
  const label = (r) => (one?.planGroups ? r.name : `${r.ariaPlanIds?.join(', ') || r.id}: ${r.name}`)
  const items = (list) => list.map((r) => ({ id: r.id, label: label(r) }))
  if (one?.planGroups) return Object.entries(one.planGroups).map(([id, about]) => ({ name: `${id}: ${about}`, items: items(one.regimens.filter((r) => (r.ariaPlanIds?.[0] || r.id) === id)) })).filter((g) => g.items.length)
  return (one ? [one] : content.regimenSets).map((s) => ({ name: s.name, items: items(s.regimens) }))
})
const before = ref(null)
function fillFromPlan() {
  const found = content.findRegimen(planId.value)
  if (!found) return
  before.value = JSON.stringify({ history: h.value, ask: ask.value })
  const r = applyRegimen(h.value, found.set, found.regimen)
  store.set(r.history, { radiation: r.radiationToConfirm, surgery: r.surgeryToConfirm, addOns: r.addOns })
  notKnown.value.diagnosis = false
}
function undoFill() { const b = JSON.parse(before.value); store.set(b.history, b.ask); planId.value = b.history.regimen || ''; before.value = null }
watch(() => h.value.diagnosis, (d) => { if (planId.value && content.findRegimen(planId.value)?.set.disease !== d) planId.value = '' })
const askSites = computed(() => ask.value.radiation.filter((r) => r.site !== 'involved_site').filter((r, i, all) => all.findIndex((x) => x.site === r.site && x.doseGy === r.doseGy) === i))
const openFields = computed(() => askSites.value.filter((r) => !h.value.rt.sites.some((s) => s.site === r.site)))
const pendingAddOns = computed(() => (ask.value.addOns || []).filter((a) => !a.done))
/** Adds the doses of an optional part of the plan to what is already there. */
function addOn(a, given) {
  if (given) for (const e of a.exposures) {
    const now = h.value.chemo.agents[e.agent]
    h.value.chemo.agents[e.agent] = { dose: e.dose === null || now?.dose === null ? null : (now?.dose || 0) + e.dose }
  }
  a.done = true
}
const siteName = (id) => content.siteById[id].name

const chemoRows = computed(() => Object.entries(h.value.chemo.agents).map(([id, v]) => ({ id, ...v })))
const rtRows = computed(() => h.value.rt.sites.map((s) => ({ id: s.site, dose: s.dose, assumed: s.assumed })))
const listRows = (key) => computed(() => h.value[key].items.map((id) => ({ id })))
const surgeryRows = listRows('surgery')
const settle = (section, count) => { if (section.status !== 'unknown') section.status = count ? 'yes' : null }
/* "No chemotherapy" empties the list; unticking it gives the list back, but never into another plan's history */
let kept = {}
const entries = (key) => Object.keys(h.value[key].agents || h.value[key].sites || h.value[key].items).length
const setStatus = (key, v) => {
  const section = h.value[key]
  if (v === 'no') {
    if (entries(key)) kept[key] = { of: h.value, data: JSON.stringify(section) }
    if (key === 'chemo') section.agents = {}
    else if (key === 'rt') { section.sites = []; section.end = null } else section.items = []
  } else if (kept[key]?.of === h.value && !entries(key)) {
    Object.assign(section, JSON.parse(kept[key].data))
    delete kept[key]
    if (v !== 'unknown') v = 'yes'
  }
  section.status = v
}
const addAgent = (id, dose = null, assumed) => { h.value.chemo.agents[id] = { dose, ...(assumed ? { assumed } : {}) }; settle(h.value.chemo, 1) }
const removeAgent = (id) => { delete h.value.chemo.agents[id]; settle(h.value.chemo, chemoRows.value.length) }
const addSite = (site, dose = null, assumed) => { h.value.rt.sites = [...h.value.rt.sites.filter((s) => s.site !== site), { site, dose, ...(assumed ? { assumed } : {}) }]; settle(h.value.rt, 1) }
const removeSite = (id) => { h.value.rt.sites = h.value.rt.sites.filter((s) => s.site !== id); settle(h.value.rt, rtRows.value.length) }
const addItem = (key, id) => { h.value[key].items.push(id); settle(h.value[key], 1) }
const removeItem = (key, id) => { h.value[key].items = h.value[key].items.filter((x) => x !== id); settle(h.value[key], h.value[key].items.length) }
const doseUnknown = computed(() => h.value.chemo.status === 'unknown' || h.value.rt.status === 'unknown' || chemoRows.value.some((r) => r.dose == null && !['corticosteroids', 'methotrexate', 'targeted', 'cytarabine'].includes(r.id)))
const likely = computed(() => (doseUnknown.value ? likelyExposures(h.value, content) : null))
const range = (e, unit) => (e.min === null ? 'dose not stated' : e.min === e.max ? `${e.min} ${unit}` : `${e.min} to ${e.max} ${unit}`)
const isNeuroblastoma = computed(() => [h.value.diagnosis, ...h.value.otherDiagnoses].includes('NBL'))
const isRetino = computed(() => [h.value.diagnosis, ...h.value.otherDiagnoses].some((d) => ['RBU', 'RBB'].includes(d)))

const year = (key, e) => { const v = Number(e.target.value); h.value[key] = e.target.value === '' ? null : v }
const SECTIONS = { Chemotherapy: ['chemo', 'chemo-none'], 'Radiation therapy': ['rt', 'rt-none'], Surgery: ['surgery', 'surgery-none'], 'Stem cell transplant': ['hct', 'hct-no'], 'Other history that changes the plan': ['conditions', 'conditions-none'] }
/** What stops the plan. Everything except sex and year of birth can be left as not known. */
function check() {
  const out = missingEssentials(h.value).map((x) => (SECTIONS[x]
    ? { text: x, to: SECTIONS[x][1], skip: () => { h.value[SECTIONS[x][0]].status = 'unknown' } }
    : { text: x, to: x === 'Year of birth' ? 'yob' : 'sex' }))
  for (const [key, id, text] of [['diagnosis', 'dx', 'Diagnosis'], ['yod', 'yod', 'Year of diagnosis'], ['eot', 'eot', 'Year treatment ended']]) if (!h.value[key] && !notKnown.value[key]) out.push({ text, to: id, skip: () => { notKnown.value[key] = true } })
  for (const a of pendingAddOns.value) out.push({ text: `Whether the patient also received ${a.label}`, to: 'add-ons' })
  return [...out, ...yearProblems(h.value).map((text) => ({ text, to: /radiation/i.test(text) ? 'rt-end' : /diagnosis/i.test(text) ? 'yod' : /treatment/i.test(text) ? 'eot' : 'yob' }))]
}
/* The form in three steps. Answers stay where they are: the steps only decide what is on screen. */
const STEPS = [{ id: 'patient', name: 'Patient' }, { id: 'treatment', name: 'Treatment' }, { id: 'other', name: 'Other history' }]
const step = ref(['treatment', 'other'].includes(route.query.step) ? route.query.step : 'patient')
const waiting = ref(editing ? [...store.waiting] : [])
store.waiting = []
const stepOf = (to) => (['sex', 'yob', 'dx', 'yod', 'eot'].includes(to) ? 'patient' : to === 'conditions-none' ? 'other' : 'treatment')
// Listed in the order of the steps, so that one step is cleared before the next
const stillOpen = computed(() => check().sort((a, b) => STEPS.findIndex((s) => s.id === stepOf(a.to)) - STEPS.findIndex((s) => s.id === stepOf(b.to))))
const openIn = (id) => stillOpen.value.filter((p) => stepOf(p.to) === id)
const at = computed(() => STEPS.findIndex((s) => s.id === step.value))
async function show(id) { step.value = id; await nextTick(); document.getElementById('gen-steps')?.scrollIntoView?.({ block: 'nearest' }); document.getElementById(`step-${id}`)?.focus({ preventScroll: true }) }
const conditionChoices = computed(() => ex.conditions.filter((c) => c.id !== 'rb1'))

const asked = ref(false)
const live = computed(() => (asked.value ? stillOpen.value : []))
const canSkip = computed(() => live.value.length > 0 && live.value.every((p) => p.skip))
async function submit() {
  const unclear = document.querySelector('form [aria-invalid="true"]')
  if (unclear) { goTo(unclear.id); return }
  asked.value = true
  if (live.value.length) { await nextTick(); errorBox.value.focus(); return }
  track('Survivorship care plan', editing ? 'changed' : 'created')
  router.push(planRoute(encodePlan(h.value)))
}
function skipAll() { live.value.forEach((p) => p.skip()); submit() }
async function goTo(id) {
  const e = document.getElementById(id)
  const panel = e?.closest('[data-step]')
  if (panel) step.value = panel.dataset.step
  await nextTick()
  e?.scrollIntoView({ block: 'center' }); (e?.matches('input, select, button') ? e : e?.querySelector('button, input'))?.focus({ preventScroll: true })
}
function startAgain() { kept = {}; store.reset(site.value.stratum); planId.value = ''; before.value = null; asked.value = false; held.value = false; step.value = 'patient'; notKnown.value = { diagnosis: false, yod: false, eot: false } }
/* The button goes with its note, so the keyboard is put at the start of the form */
function clearHeld() { startAgain(); return show('patient') }
</script>
<template>
  <div class="ag-surv container">
    <ModuleNav />
    <h1>{{ editing ? 'Edit the treatment history' : 'Generate a survivorship care plan' }}</h1>
    <AppCrumbs :trail="[{ label: 'Care plans', to: { name: 'surv-plan-intro' } }]" current="Generate a survivorship care plan" />
    <p class="s-lead">Enter what you know. Anything left unknown is carried into the plan as a question, not as "no risk". Do not enter names or other identifying details; there is no field for them.</p>
    <div v-if="held" class="s-note warn"><p class="mb-2"><strong>The form already holds answers</strong><template v-if="h.yob || h.regimen"> ({{ [h.yob && `born ${h.yob}`, h.regimen && `ARIA plan ${h.regimen}`].filter(Boolean).join(', ') }})</template>. Check all three steps, or clear the form if this is another patient.<template v-if="Object.keys(h.lastDone).length"> It also holds when tests were last done, which the form does not show: clear it unless this is the same patient.</template></p><button type="button" class="btn btn-outline-primary" @click="clearHeld">Clear the form</button></div>
    <nav id="gen-steps" class="s-steps" aria-label="Steps of the form">
      <button v-for="(s, i) in STEPS" :key="s.id" type="button" :aria-current="step === s.id ? 'step' : undefined" @click="show(s.id)">{{ i + 1 }}. {{ s.name }}<span v-if="openIn(s.id).length" class="d-block s-small fw-normal">{{ openIn(s.id).length }} still needed</span></button>
    </nav>
    <div class="gen">
      <form class="s-card" novalidate @submit.prevent="submit">
        <div v-show="step === 'patient'" data-step="patient">
          <h2 id="step-patient" tabindex="-1" class="visually-hidden">Step 1 of 3: Patient</h2>
          <div class="autofill">
            <h2>Treated on an ARIA Guide plan?</h2>
            <p class="s-small">Choose the plan and its doses are filled in. Correct them if the patient received something else.</p>
            <label class="form-label" for="plan-id">ARIA plan</label>
            <select id="plan-id" v-model="planId" class="form-select" @change="fillFromPlan"><option value="">Select</option><optgroup v-for="g in planGroups" :key="g.name" :label="g.name"><option v-for="r in g.items" :key="r.id" :value="r.id">{{ r.label }}</option></optgroup></select>
            <p v-if="h.regimen" class="s-small mt-2 mb-0" role="status"><i class="fas fa-check me-1" aria-hidden="true"></i>Filled in from {{ h.regimen }}. Check the doses in step 2. <button v-if="before" type="button" class="btn btn-link s-small" @click="undoFill">Undo</button></p>
          </div>
          <fieldset>
            <legend class="h2">Demographics and diagnosis</legend>
            <div class="fields">
              <div><label class="form-label" for="sex">Sex assigned at birth</label><select id="sex" v-model="h.sex" class="form-select"><option :value="null">Select</option><option value="female">Female</option><option value="male">Male</option></select></div>
              <div><label class="form-label" for="yob">Year of birth</label><input id="yob" class="form-control" type="number" inputmode="numeric" placeholder="yyyy" :value="h.yob ?? ''" @input="year('yob', $event)"></div>
              <div><label class="form-label" for="dx">Childhood cancer diagnosis</label><select id="dx" v-model="h.diagnosis" class="form-select" :disabled="notKnown.diagnosis"><option :value="null">Select</option><option v-for="d in content.diagnoses" :key="d.id" :value="d.id">{{ d.name }}</option></select><div class="form-check mt-1"><input id="dx-u" v-model="notKnown.diagnosis" class="form-check-input" type="checkbox" @change="notKnown.diagnosis && (h.diagnosis = null)"><label class="form-check-label" for="dx-u">I don't know</label></div></div>
              <div><label class="form-label" for="yod">Year of diagnosis</label><input id="yod" class="form-control" type="number" inputmode="numeric" placeholder="yyyy" :value="h.yod ?? ''" :disabled="notKnown.yod" @input="year('yod', $event)"><div class="form-check mt-1"><input id="yod-u" v-model="notKnown.yod" class="form-check-input" type="checkbox" @change="notKnown.yod && (h.yod = null)"><label class="form-check-label" for="yod-u">I don't know</label></div></div>
              <div><label class="form-label" for="eot">Year treatment ended</label><input id="eot" class="form-control" type="number" inputmode="numeric" placeholder="yyyy" :value="h.eot ?? ''" :disabled="notKnown.eot" @input="year('eot', $event)"><div class="form-check mt-1"><input id="eot-u" v-model="notKnown.eot" class="form-check-input" type="checkbox" @change="notKnown.eot && (h.eot = null)"><label class="form-check-label" for="eot-u">I don't know</label></div></div>
            </div>
            <div v-for="(d, i) in h.otherDiagnoses" :key="i" class="d-flex gap-2 align-items-end mt-2"><div class="flex-grow-1" style="max-width:26rem"><label class="form-label" :for="`dx-${i}`">Additional diagnosis</label><select :id="`dx-${i}`" v-model="h.otherDiagnoses[i]" class="form-select"><option v-for="x in content.diagnoses" :key="x.id" :value="x.id">{{ x.name }}</option></select></div><button type="button" class="btn btn-link" @click="h.otherDiagnoses.splice(i, 1)">Remove</button></div>
            <p class="mt-2"><button type="button" class="btn btn-link" @click="h.otherDiagnoses.push('OTH')"><i class="fas fa-plus-circle me-1" aria-hidden="true"></i>Add another diagnosis</button><span v-if="h.otherDiagnoses.length" class="s-small s-muted d-block">Enter the treatment for all diagnoses together in step 2.</span></p>
            <div v-if="isRetino"><span id="her" class="form-label d-block">Heritable retinoblastoma (RB1)?</span><div class="s-yesno" role="group" aria-labelledby="her"><button v-for="o in [['yes','Yes'],['no','No'],['unknown','Not known']]" :key="o[0]" type="button" :aria-pressed="h.heritable === o[0]" @click="h.heritable = o[0]">{{ o[1] }}</button></div></div>
            <div v-if="isNeuroblastoma"><span id="nbl" class="form-label d-block">High-risk neuroblastoma?</span><div class="s-yesno" role="group" aria-labelledby="nbl"><button v-for="o in [['yes','Yes'],['no','No'],['unknown','Not known']]" :key="o[0]" type="button" :aria-pressed="h.highRisk === o[0]" @click="h.highRisk = o[0]">{{ o[1] }}</button></div><p class="s-small s-muted mt-1 mb-0">The ARIA guideline asks for more follow-up after high-risk treatment.</p></div>
          </fieldset>
        </div>

        <div v-show="step === 'treatment'" data-step="treatment">
          <h2 id="step-treatment" tabindex="-1">Treatment received</h2>
          <p class="s-muted">Enter total (cumulative) doses. Leave a dose empty if it is not known.</p>
          <div v-for="(a, i) in pendingAddOns" :id="i ? undefined : 'add-ons'" :key="a.label" class="s-note warn"><strong>Did this patient also receive {{ a.label }}?</strong><p>The ARIA guideline allows it (page {{ a.pages[0] }}), and it changes the follow-up.</p><div class="d-flex flex-wrap gap-2"><button type="button" class="btn btn-sm btn-outline-primary" @click="addOn(a, true)">Yes, add the doses</button><button type="button" class="btn btn-sm btn-outline-primary" @click="addOn(a, false)">No</button></div></div>
          <div v-if="openFields.length && !['no', 'unknown'].includes(h.rt.status)" class="s-note warn"><strong>Did this patient have radiation?</strong><p>{{ h.regimen }} gives radiation to some patients only. Add what was given, or tick "No radiation" or "I don't know" below.</p><div class="d-flex flex-wrap gap-2"><button v-for="r in openFields" :key="r.site + r.doseGy" type="button" class="btn btn-sm btn-outline-primary" @click="addSite(r.site, r.doseGy)">Add {{ siteName(r.site) }}{{ r.doseGy ? `, ${r.doseGy} Gy` : '' }}</button><button v-if="h.rt.sites.length" type="button" class="btn btn-sm btn-outline-primary" @click="ask.radiation = []">No other field</button></div></div>
          <div v-if="ask.surgery" class="s-note warn">This plan includes limb surgery. Limb-sparing surgery is filled in; change it if the limb was amputated.</div>
          <ExposureList id="chemo" title="Chemotherapy" none-label="No chemotherapy" add-label="Add a drug" :options="ex.agents" :rows="chemoRows" :status="h.chemo.status" :unit="(id) => content.agentById[id].unit" @status="(v) => setStatus('chemo', v)" @add="(id) => addAgent(id)" @remove="removeAgent" @dose="(id, d) => { h.chemo.agents[id] = { dose: d } }" />
          <ExposureList id="rt" title="Radiation therapy (RT)" none-label="No radiation" add-label="Add a radiation field" hint="Choose the field, then the total dose to it. If a field may have reached another organ, the plan will ask you to check." :options="ex.radiationSites" :rows="rtRows" :status="h.rt.status" :unit="() => 'Gy'" @status="(v) => setStatus('rt', v)" @add="(id) => addSite(id)" @remove="removeSite" @dose="(id, d) => { const s = h.rt.sites.find((x) => x.site === id); s.dose = d; delete s.assumed }" />

          <div v-if="h.rt.sites.length" class="mb-4" style="max-width:26rem"><label class="form-label" for="rt-end">Year radiation ended, if different from the end of treatment</label><input id="rt-end" class="form-control" type="number" inputmode="numeric" placeholder="yyyy" :value="h.rt.end ?? ''" @input="h.rt.end = $event.target.value === '' ? null : Number($event.target.value)"></div>
          <section v-if="likely" class="s-note" aria-label="Help with a missing history">
            <strong>What {{ likely.set.name }} plans in ARIA usually contain</strong>
            <p class="s-small">A list to jog the memory, taken from {{ likely.total }} ARIA treatment plans. It is not a prediction for this patient and does not use the year or country of treatment. What you add is marked "assumed" throughout the plan.</p>
            <ul class="list-unstyled mb-0"><li v-for="a in likely.agents" :key="a.agent" class="d-flex flex-wrap gap-2 justify-content-between border-bottom py-1"><span>{{ content.agentById[a.agent].name }} <span class="s-small s-muted">in {{ a.count }} of {{ a.total }} plans; {{ range(a, content.agentById[a.agent].unit) }}</span></span><button v-if="!h.chemo.agents[a.agent]" type="button" class="btn btn-link" @click="addAgent(a.agent, a.max, true)">Add as assumed{{ a.max !== null ? ` (${a.max}, the highest)` : '' }}</button></li>
              <li v-for="s in likely.sites" :key="s.site" class="d-flex flex-wrap gap-2 justify-content-between border-bottom py-1"><span>Radiation: {{ siteName(s.site) }} <span class="s-small s-muted">possible in {{ s.count }} of {{ s.total }} plans; {{ range(s, 'Gy') }}</span></span><button v-if="!h.rt.sites.some((x) => x.site === s.site)" type="button" class="btn btn-link" @click="addSite(s.site, s.max, true)">Add as assumed</button></li></ul>
          </section>

          <ExposureList id="surgery" title="Surgery" none-label="No surgery" add-label="Add an operation" :options="ex.surgeries" :rows="surgeryRows" :status="h.surgery.status" @status="(v) => setStatus('surgery', v)" @add="(id) => addItem('surgery', id)" @remove="(id) => removeItem('surgery', id)" />

          <fieldset><legend>Hematopoietic cell transplantation (HCT)</legend>
            <div class="s-yesno" role="group" aria-label="Transplant"><button v-for="o in [['no','No'],['yes','Yes'],['unknown','I don\'t know']]" :id="`hct-${o[0]}`" :key="o[0]" type="button" :aria-pressed="h.hct.status === o[0]" @click="h.hct = { status: o[0], type: o[0] === 'yes' ? h.hct.type || 'unspecified' : null }">{{ o[1] }}</button></div>
            <div v-if="h.hct.status === 'yes'" class="mt-2"><label class="form-label" for="hct-type">Type</label><select id="hct-type" v-model="h.hct.type" class="form-select" style="max-width:26rem"><option v-for="t in ex.hct.filter((t) => t.id !== 'none')" :key="t.id" :value="t.id">{{ t.name }}</option></select></div>
          </fieldset>
        </div>

        <div v-show="step === 'other'" data-step="other">
          <h2 id="step-other" tabindex="-1" class="visually-hidden">Step 3 of 3: Other history</h2>
          <fieldset id="conditions">
            <legend class="h2">Other history that changes the plan</legend>
            <div class="d-flex flex-wrap gap-4 mb-3">
              <div class="form-check"><input id="conditions-none" class="form-check-input" type="checkbox" :checked="h.conditions.status === 'no'" @change="setStatus('conditions', $event.target.checked ? 'no' : h.conditions.items.length ? 'yes' : null)"><label class="form-check-label" for="conditions-none">None of these</label></div>
              <div class="form-check"><input id="conditions-unknown" class="form-check-input" type="checkbox" :checked="h.conditions.status === 'unknown'" @change="setStatus('conditions', $event.target.checked ? 'unknown' : h.conditions.items.length ? 'yes' : null)"><label class="form-check-label" for="conditions-unknown">I don't know, or the list may be incomplete</label></div>
            </div>
            <div v-for="c in conditionChoices" :key="c.id" class="form-check"><input :id="`c-${c.id}`" class="form-check-input" type="checkbox" :checked="h.conditions.items.includes(c.id)" @change="$event.target.checked ? addItem('conditions', c.id) : removeItem('conditions', c.id)"><label class="form-check-label" :for="`c-${c.id}`">{{ c.name }}</label></div>
          </fieldset>
        </div>

        <p v-if="waiting.length" class="s-note warn">The plan is waiting for: {{ waiting.join('; ') }}.</p>
        <p v-if="openIn(step).length && !live.length" class="s-note">Still needed on this step: <template v-for="(p, i) in openIn(step)" :key="p.text"><button type="button" class="btn btn-link" @click="goTo(p.to)">{{ p.text }}</button><template v-if="i < openIn(step).length - 1">, </template></template></p>
        <div v-if="live.length" ref="errorBox" class="s-note error" role="alert" tabindex="-1">
          <strong>{{ live.length === 1 ? 'One answer is' : `${live.length} answers are` }} still needed before the plan can be made:</strong>
          <ul class="s-list my-2"><li v-for="p in live" :key="p.text"><button type="button" class="btn btn-link" @click="goTo(p.to)">{{ p.text }}</button> <span class="s-small">(step {{ STEPS.findIndex((s) => s.id === stepOf(p.to)) + 1 }})</span></li></ul>
          <template v-if="canSkip"><p class="mb-2">You can also go on without them. The plan then shows what depends on them.</p><button type="button" class="btn btn-outline-primary" @click="skipAll">Mark as not known and see the plan</button></template>
        </div>
        <div class="d-flex flex-wrap gap-3 align-items-center">
          <button v-if="at > 0" type="button" class="btn btn-outline-primary btn-lg" @click="show(STEPS[at - 1].id)">Back</button>
          <button v-if="at < 2" type="button" class="btn btn-primary btn-lg" @click="show(STEPS[at + 1].id)">Next: {{ STEPS[at + 1].name }}</button>
          <button type="submit" class="btn btn-lg" :class="at < 2 ? 'btn-outline-primary' : 'btn-primary'">See your plan</button>
          <CommentLink id="generator" kind="design" label="Comment on this page" />
        </div>
      </form>

      <aside class="s-dark" aria-label="Help and live plan">
        <h2 class="s-dark-head">Care plan</h2>
        <p><button type="button" class="btn btn-link" @click="dialog = 'need'">What information do I need?</button></p>
        <p><button type="button" class="btn btn-link" @click="dialog = 'how'">How are recommendations generated?</button></p>
        <SiteStratum class="mt-3" :model-value="h.stratum" @update:model-value="setStratum" />
        <div class="s-or" aria-hidden="true"></div>
        <LiveOutlook :history="h" />
        <p class="mt-3 mb-0"><button type="button" class="btn btn-link" @click="startAgain">Clear the form</button></p>
      </aside>
    </div>

    <ModalDialog v-if="dialog === 'need'" title="What information do I need?" @close="dialog = ''"><ul class="s-list"><li>Sex assigned at birth and year of birth</li><li>Diagnosis, year of diagnosis and year treatment ended</li><li>Each drug with its total dose, if known</li><li>Radiation fields and doses</li><li>Operations, and any stem cell transplant</li></ul><p class="mt-3 mb-0">A treatment summary or discharge letter usually has these. If something is missing, tick "I don't know" and carry on.</p></ModalDialog>
    <ModalDialog v-if="dialog === 'how'" title="How are recommendations generated?" @close="dialog = ''"><p>The plan compares the treatment you enter with the published IGHG recommendations (July 2026) and, where IGHG has none, with the follow-up tables of the ARIA guidelines. Each recommendation shows where it comes from.</p><ul class="s-list"><li><strong>Risk:</strong> drugs, doses, radiation fields, surgery and sex are checked against the thresholds in each guideline.</li><li><strong>Missing information:</strong> shown as "Check history". It is never taken to mean no risk.</li><li><strong>Timing:</strong> ages are worked out from the year of birth, so they can be one year out.</li><li><strong>Follow-up level:</strong> from the published UK NCSI table.</li><li><strong>Resources:</strong> the tests shown fit your hospital's resource stratum, which ARIA works out from its resource profile. Alternatives marked "Placeholder" are not recommendations.</li></ul><p class="mt-3 mb-0">No artificial intelligence is used to make the plan. The content has not yet been reviewed by ARIA panels. Clinical judgement comes first.</p></ModalDialog>
  </div>
</template>
<style scoped>
@media (max-width: 767.98px) { .s-steps button { flex: 1 1 6rem; min-width: 0; overflow-wrap: anywhere; font-size: .9rem; } }
.btn-lg { max-width: 100%; }
@media (max-width: 575.98px) { .ag-surv .btn-lg { padding-inline: 1rem; } }
.fields { display: grid; gap: 1rem; grid-template-columns: repeat(auto-fit, minmax(min(100%, 14rem), 1fr)); }
.autofill { border: 1px solid var(--s-line); border-radius: .35rem; background: var(--s-lilac-soft); padding: 1rem; margin-bottom: 1.5rem; } .autofill .form-select { max-width: 32rem; }
/* The form comes first in the page, and stands beside ARIA's dark panel where there is room */
.gen { display: grid; grid-template-columns: minmax(0, 1fr); gap: 1.5rem; align-items: start; }
@media (min-width: 576px) { .gen { grid-template-columns: 30% minmax(0, 1fr); gap: 3%; } .gen > aside { grid-area: 1 / 1; } .gen > form { grid-area: 1 / 2; } }
@media (min-width: 992px) { .gen { grid-template-columns: 25% minmax(0, 1fr); gap: 2.375rem; } .gen > aside { position: sticky; top: 1rem; max-height: calc(100vh - 2rem); overflow-y: auto; } }
@media (max-width: 991.98px) { .gen > aside { padding: 1rem; } .gen > aside .s-dark-head { margin: -1rem -1rem 1rem; padding: 1rem; } .gen > aside .btn { max-width: 100%; white-space: normal; text-align: left; } }
</style>
