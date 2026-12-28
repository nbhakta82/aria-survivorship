<script setup>
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useSurvivorship } from '../context.js'
import { showOnSmallScreen, stay } from '../address.js'
import { useHistoryStore } from '../store.js'
import { applyRegimen, emptyHistory } from '../engine/history.js'
import { radiationOptions, regimenOutlook } from '../engine/generic.js'
import SystemRiskList from '../components/SystemRiskList.vue'
import TopicSummary from '../components/TopicSummary.vue'
import BasisTag from '../components/BasisTag.vue'
import StatusPill from '../components/StatusPill.vue'
import CommentLink from '../components/CommentLink.vue'
import ModuleNav from '../components/ModuleNav.vue'

const { content, site: readSite, onDisease } = useSurvivorship()
const site = computed(readSite)
const route = useRoute()
const router = useRouter()
const store = useHistoryStore()
const set = computed(() => content.regimenSetBySlug[route.params.cancer])
const found = computed(() => (route.params.planId ? content.findRegimen(route.params.planId) : null))
/** ARIA has a plan that this module does not know. Never show the doses of another plan in its place. */
const notLinked = computed(() => Boolean(route.params.planId && set.value && found.value?.set !== set.value))
watch(set, (s) => s && onDisease({ code: s.disease, name: s.name, slug: s.slug }), { immediate: true })
const ownStratum = computed(() => site.value.treatmentStratum(set.value?.disease))
const regimen = computed(() => (found.value?.set === set.value ? found.value.regimen : set.value?.regimens.find((r) => r.stratum === ownStratum.value) || set.value?.regimens[0]))
const uniq = (l) => [...new Set(l.filter(Boolean))].sort()
const strata = computed(() => uniq(set.value.regimens.map((r) => r.stratum)))
const subtypes = computed(() => uniq(set.value.regimens.filter((r) => r.stratum === regimen.value.stratum).map((r) => r.subtype)))
const plans = computed(() => set.value.regimens.filter((r) => r.stratum === regimen.value.stratum && (!regimen.value.subtype || r.subtype === regimen.value.subtype)))
/** ARIA gives one plan ID to several treatments in some diseases: first the ID, then what was given. */
const idsOf = (r) => r.ariaPlanIds || [r.id]
const group = computed(() => [route.params.planId, route.query.of].find((id) => idsOf(regimen.value).includes(id)) || idsOf(regimen.value)[0])
const planChoices = computed(() => uniq(plans.value.flatMap(idsOf)).map((id) => { const items = plans.value.filter((r) => idsOf(r).includes(id)); const about = set.value.planGroups?.[id]; return { id, items, label: about ? `${id}: ${about}` : `${id}: ${items[0].name}` } }))
const choices = computed(() => planChoices.value.find((g) => g.id === group.value)?.items || [])
const open = (r, id = r?.id, of) => r && stay(router, { name: 'surv-disease', params: { cancer: route.params.cancer, planId: id }, query: { ...route.query, of } }, 'push')
const byStratum = (s) => open(set.value.regimens.find((r) => r.stratum === s && r.subtype === regimen.value.subtype) || set.value.regimens.find((r) => r.stratum === s))
const bySubtype = (s) => open(set.value.regimens.find((r) => r.stratum === regimen.value.stratum && r.subtype === s))

const options = computed(() => radiationOptions(regimen.value))
const unspecified = computed(() => regimen.value.radiation.some((r) => r.site === 'involved_site'))
const extra = ref([])
watch(regimen, () => { extra.value = [] })
const added = computed(() => options.value.filter((o) => extra.value.includes(o.key)).map(({ site, dose }) => ({ site, dose })).reduce((all, s) => { const same = all.find((x) => x.site === s.site); if (same) same.dose = Math.max(same.dose ?? 0, s.dose ?? 0) || null; else all.push({ ...s }); return all }, []))
const outlook = computed(() => regimenOutlook(set.value, regimen.value, added.value, content))
const plain = computed(() => regimenOutlook(set.value, regimen.value, [], content))
/* Two doses ticked for one field count once: say so */
const twice = computed(() => added.value.filter((a) => options.value.filter((o) => extra.value.includes(o.key) && o.site === a.site).length > 1).map((a) => content.siteById[a.site].name))
const changed = computed(() => {
  if (!added.value.length) return ''
  const had = Object.fromEntries(plain.value.rows.map((r) => [r.test.id, r.frequency]))
  const more = outlook.value.rows.filter((r) => !(r.test.id in had)).map((r) => r.test.name)
  const faster = outlook.value.rows.filter((r) => r.test.id in had && had[r.test.id] !== r.frequency).map((r) => `${r.test.name} (${had[r.test.id].toLowerCase()} becomes ${r.frequency.toLowerCase()})`)
  return [more.length && `Added: ${more.join(', ')}.`, faster.length && `Changed: ${faster.join(', ')}.`].filter(Boolean).join(' ') || 'No tests are added or changed.'
})
const tab = computed(() => (route.query.tab === 'risks' ? 'risks' : 'schedule'))
const setTab = (t) => stay(router, { query: { ...route.query, tab: t } })
async function otherTab() { const next = tab.value === 'risks' ? 'schedule' : 'risks'; await setTab(next); document.getElementById(`d-tab-${next}`)?.focus({ preventScroll: true }) }
const chosen = ref('')
const current = computed(() => outlook.value.assessments.find((a) => a.topic.id === chosen.value) || outlook.value.assessments[0])
const sort = ref('system')
const every = (s) => (s.everyMonths ? 0.5 : s.everyVisit ? 1 : s.everyYears ?? (s.bands ? 2 : s.once || s.onceThenAges ? 20 : s.shared ? 40 : s.none ? 60 : 30))
const groups = computed(() => {
  if (sort.value === 'frequency') return uniq(outlook.value.rows.map((r) => r.frequency)).map((f) => ({ id: f, name: f, rows: outlook.value.rows.filter((r) => r.frequency === f) })).sort((a, b) => every(a.rows[0].main.schedule) - every(b.rows[0].main.schedule))
  const g = content.systems.map((s) => ({ id: s.id, name: s.name, rows: outlook.value.rows.filter((r) => r.test.system === s.id) })).filter((x) => x.rows.length)
  return [...g.filter((x) => x.id === 'general'), ...g.filter((x) => x.id !== 'general')]
})
const kind = (s) => (s.none ? 'not' : s.shared ? 'shared' : s.context || s.onModifier ? 'context' : null)
const sexNote = (sexes) => (sexes.length === 1 ? (sexes[0] === 'female' ? 'Female survivors' : 'Male survivors') : '')
function makePlan() {
  const r = applyRegimen({ ...emptyHistory(), stratum: site.value.stratum }, set.value, regimen.value)
  if (added.value.length) r.history.rt = { status: 'yes', sites: [...r.history.rt.sites, ...added.value], end: null }
  store.stratumChanged = false
  store.set(r.history, { radiation: r.radiationToConfirm, surgery: r.surgeryToConfirm, addOns: r.addOns })
  store.carried = true
  router.push({ name: 'surv-generator' })
}
const exposures = ref(false)
const radiation = ref(false)
const given = computed(() => regimen.value.exposures.length + regimen.value.radiation.filter((x) => !x.conditional && content.siteById[x.site]).length + (regimen.value.hct ? 1 : 0))
</script>
<template>
  <div class="ag-surv">
    <ModuleNav />
    <p v-if="!set" class="s-note">There is no survivorship content for this cancer yet. <RouterLink :to="{ name: 'surv-generator' }">Enter the treatment by hand</RouterLink>.</p>
    <section v-else-if="notLinked" class="s-card" role="alert">
      <h2>Plan {{ route.params.planId }} is not linked to survivorship care yet</h2>
      <p>No doses or recommendations are shown, because they would belong to another plan. Choose the treatment that was given, or enter it by hand.</p>
      <label for="d-any" class="form-label">Treatment given for {{ set.name }}</label>
      <select id="d-any" class="form-select mb-3" @change="open(set.regimens.find((r) => r.id === $event.target.value))"><option value="">Select</option><optgroup v-for="s in strata" :key="s" :label="/^[A-E]$/.test(s) ? `Stratum ${s}` : s"><option v-for="r in set.regimens.filter((x) => x.stratum === s)" :key="r.id" :value="r.id">{{ r.id }}: {{ r.name }}</option></optgroup></select>
      <RouterLink class="btn btn-outline-primary" :to="{ name: 'surv-generator' }">Enter the treatment by hand</RouterLink>
    </section>
    <div v-else>
      <aside class="s-dark choose" aria-label="Treatment plan">
        <h2 class="s-dark-head visually-hidden">Find survivorship care</h2>
        <div class="selects">
          <div><label for="d-s">Stratum</label><select id="d-s" class="form-select" :value="regimen.stratum" @change="byStratum($event.target.value)"><option v-for="s in strata" :key="s" :value="s">{{ /^[A-E]$/.test(s) ? `Stratum ${s}` : s }}{{ s === ownStratum ? ' (your hospital)' : '' }}</option></select></div>
          <div v-if="subtypes.length > 1"><label for="d-t">Disease subtype</label><select id="d-t" class="form-select" :value="regimen.subtype" @change="bySubtype($event.target.value)"><option v-for="s in subtypes" :key="s" :value="s">{{ s.charAt(0).toUpperCase() + s.slice(1) }}</option></select></div>
          <div class="plan"><label for="d-p">ARIA treatment plan</label><select id="d-p" class="form-select" :value="group" @change="open(planChoices.find((g) => g.id === $event.target.value).items[0], $event.target.value)"><option v-for="g in planChoices" :key="g.id" :value="g.id">{{ g.label }}</option></select></div>
          <div v-if="choices.length > 1" class="plan"><label for="d-g">Treatment given</label><select id="d-g" class="form-select" :value="regimen.id" @change="open(choices.find((r) => r.id === $event.target.value), $event.target.value, group)"><option v-for="r in choices" :key="r.id" :value="r.id">{{ r.name }}</option></select></div>
        </div>
        <p v-if="regimen.idStatus === 'prototype' && !regimen.ariaPlanIds" class="s-small mt-2 mb-0">The name {{ regimen.id }} was made up for this prototype; ARIA has no plan ID for it.</p>
        <div class="make">
          <button type="button" class="btn btn-primary" @click="makePlan">Generate a survivorship care plan</button>
          <p class="s-small mb-0">The doses of this plan are carried over.</p>
        </div>
        <div class="folds d-flex flex-wrap gap-2">
          <button type="button" class="fold-button d-print-none" :aria-expanded="exposures" aria-controls="d-exposures" @click="exposures = !exposures">Key exposures ({{ given }}) <i class="fas" :class="exposures ? 'fa-caret-up' : 'fa-caret-down'" aria-hidden="true"></i></button>
          <button v-if="options.length" type="button" class="fold-button d-print-none" :aria-expanded="radiation" aria-controls="d-radiation" @click="radiation = !radiation">Radiation given to some patients ({{ extra.length }} of {{ options.length }} selected) <i class="fas" :class="radiation ? 'fa-caret-up' : 'fa-caret-down'" aria-hidden="true"></i></button>
        </div>
        <div v-show="exposures" id="d-exposures" class="folded">
          <h3 class="mt-3">Key exposures</h3>
          <ul class="list-unstyled s-small mb-0 doses"><li v-for="e in regimen.exposures" :key="e.agent" class="s-dose" :title="e.basis"><span>{{ content.agentById[e.agent].name }}</span><strong v-if="e.dose !== null">{{ e.dose.toLocaleString('en-US') }} {{ e.unit }}</strong></li><li v-if="!regimen.exposures.length">No chemotherapy</li><li v-for="r in regimen.radiation.filter((x) => !x.conditional && content.siteById[x.site])" :key="r.site" class="s-dose"><span>Radiation: {{ content.siteById[r.site].name }}</span><strong v-if="r.doseGy">{{ r.doseGy }} Gy</strong></li><li v-if="regimen.hct">Transplant: {{ regimen.hct }}</li></ul>
        </div>
        <fieldset v-if="options.length" v-show="radiation" id="d-radiation" class="folded mb-0 mt-3"><legend class="fs-6 text-white">Radiation given to some patients</legend><p class="s-small">Tick to see what it changes.</p><div v-for="o in options" :key="o.key" class="form-check"><input :id="`o-${o.key}`" v-model="extra" class="form-check-input" type="checkbox" :value="o.key"><label class="form-check-label fw-normal" :for="`o-${o.key}`">{{ content.siteById[o.site].name }}{{ o.dose ? `, ${o.dose} Gy` : ', dose not stated' }}</label></div></fieldset>
        <p v-if="twice.length" class="s-small mt-2 mb-0" role="alert"><strong>More than one dose is ticked for {{ twice.join(', ') }}.</strong> Only the highest is counted and carried over. Check the radiation record.</p>
        <p v-for="a in regimen.addOns || []" :key="a.label" class="s-small mt-3 mb-0">Some patients also receive {{ a.label }}. It is not counted here; the care plan form asks about it.</p>
        <p v-if="unspecified" class="s-small mt-3 mb-0">Radiation to the original disease site may be given. The field differs between patients, so it is not counted here.</p>
      </aside>
      <div>
        <div class="d-flex flex-wrap align-items-baseline gap-3 mt-2 mb-1"><h2 class="mb-0">What to expect after {{ regimen.name }}</h2><p class="s-muted s-small mb-0">For the plan as written, at full dose. Not adjusted to a patient.<template v-if="options.length"> Radiation given to some patients is counted only when ticked.</template></p></div>
        <p v-if="set.status === 'steering-committee-draft'" class="s-note warn">These doses come from a guideline draft for the ARIA Steering Committee ({{ set.source.date }}). They may still change.</p>
        <div class="views">
          <div class="s-tabs" role="tablist" aria-label="Survivorship views" @keydown.left.right.prevent="otherTab"><button v-for="t in [['schedule','Surveillance schedule'],['risks','Late effects risks']]" :key="t[0]" type="button" role="tab" class="s-tab" :id="`d-tab-${t[0]}`" :tabindex="tab === t[0] ? 0 : -1" :aria-selected="tab === t[0]" @click="setTab(t[0])">{{ t[1] }}</button></div>
          <div v-if="tab === 'schedule'" class="d-flex flex-wrap align-items-center gap-2 no-print"><label class="form-label mb-0" for="d-sort">Sort by</label><select id="d-sort" v-model="sort" class="form-select"><option value="system">Organ system</option><option value="frequency">Frequency</option></select></div>
        </div>
        <p v-show="changed" class="s-note" role="status"><strong>With this radiation.</strong> {{ changed }}</p>
        <template v-if="tab === 'schedule'">
          <div class="s-scroll" tabindex="0" role="region" aria-label="Surveillance schedule"><table class="s-table s-stack"><thead><tr><th scope="col">Test</th><th scope="col">How often</th><th scope="col">Details and reason</th></tr></thead><tbody v-for="g in groups" :key="g.id"><tr class="s-group"><th colspan="3" scope="colgroup">{{ g.name }}</th></tr><tr v-for="r in g.rows" :key="r.test.id" :class="{ fresh: !plain.rows.some((x) => x.test.id === r.test.id) }"><th scope="row">{{ r.test.name }} <BasisTag :basis="r.main.basis" /><span v-if="sexNote(r.sexes)" class="d-block s-small s-muted fw-normal">{{ sexNote(r.sexes) }}</span></th><td data-label="How often"><StatusPill v-if="kind(r.main.schedule)" :status="kind(r.main.schedule)" :label="r.frequency" /><template v-else>{{ r.frequency }}</template></td><td>{{ r.main.text }}<span class="d-block s-small s-muted">{{ [...new Set(r.entries.filter((e) => e.topic).map((e) => e.topic.name))].join(', ') }}</span></td></tr></tbody></table></div>
        </template>
        <div v-else class="s-two"><div><SystemRiskList :assessments="outlook.assessments" :selected="current.topic.id" @select="(id) => { chosen = id; showOnSmallScreen('disease-detail') }" /></div><div id="disease-detail" class="s-sticky" tabindex="-1"><p v-if="sexNote(current.sexes)" class="s-note">{{ sexNote(current.sexes) }} only.</p><TopicSummary :assessment="current" :history="current.history" :year="outlook.history.start" /></div></div>
        <section class="s-card prep mt-3" aria-labelledby="prep"><h3 id="prep">Preparing your patient for long-term follow-up</h3><ul class="list-unstyled"><li v-for="t in ['Give the patient a treatment summary','Create a survivorship care plan','Discuss the plan with the patient and family']" :key="t"><i class="fas fa-check me-2" aria-hidden="true"></i>{{ t }}</li></ul><RouterLink :to="{ name: 'surv-resources' }">More survivorship resources</RouterLink></section>
        <details class="s-card mt-3 s-fold"><summary class="fw-semibold">Where these doses come from, and what to check</summary><p class="mt-2">{{ set.source.title }}, version {{ set.source.version }}, {{ set.source.date }}. <a :href="set.source.pdf" target="_blank" rel="noopener">ARIA Library</a></p><div class="s-scroll" tabindex="0" role="region" aria-label="Where the doses come from"><table class="s-table"><thead><tr><th scope="col">Drug</th><th scope="col">Calculation</th><th scope="col">Page</th></tr></thead><tbody><tr v-for="e in regimen.exposures" :key="e.agent"><th scope="row">{{ content.agentById[e.agent].name }}</th><td>{{ e.basis }}</td><td>{{ e.pages.join(', ') }}</td></tr></tbody></table></div><p v-if="regimen.otherAgents.length" class="mt-2">Also given, without a late-effects rule here: {{ regimen.otherAgents.join(', ') }}.</p><template v-if="regimen.questions.length"><h3 class="mt-3">Questions for the disease experts</h3><ul class="s-list"><li v-for="q in regimen.questions" :key="q">{{ q }}</li></ul></template><p class="mt-3 mb-0"><CommentLink :id="`regimens/${set.slug}/${regimen.id}`" /></p></details>
      </div>
    </div>
  </div>
</template>
<style scoped>
.prep { background: var(--s-lilac-soft); } .prep i { color: var(--s-green); } .fresh > * { background: #71ab4526; } summary { cursor: pointer; color: var(--s-link); }
.choose { padding: .75rem 1.25rem; border-radius: .25rem; }
.selects { display: flex; flex-wrap: wrap; gap: .75rem 1rem; } .selects > div { flex: 1 1 16rem; } .selects > .plan { flex: 3 1 22rem; } .selects label { display: block; }
.make { display: inline-flex; flex-wrap: wrap; align-items: center; gap: .5rem 1rem; margin: .6rem 1rem 0 0; } .make p { line-height: 1.35; } .folds { display: inline-flex !important; vertical-align: top; margin-top: .6rem; }
.views { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 0 1rem; border-bottom: 1px solid #ced4da; margin-bottom: .75rem; } .views .s-tabs { margin: 0; border: 0; } .views .form-select { width: auto; max-width: 100%; margin-block: .25rem; }
@media (max-width: 575.98px) { .views .s-tabs { flex: 1 1 100%; } .views .s-tab { flex: 1 1 6rem; min-width: 0; overflow-wrap: anywhere; white-space: normal; font-size: .9rem; line-height: 1.25; padding: .25rem; } }
.fold-button { background: transparent; color: #fff; border: 1px solid #dee2e6; border-radius: .25rem; font-weight: 600; font-size: .9rem; padding: .35rem .75rem; min-height: 44px; text-align: left; } .fold-button[aria-expanded='true'] { background: #6c757d; }
.doses { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 17rem), 1fr)); column-gap: 2rem; } .doses .s-dose { padding-block: .2rem; }
@media print { .folded { display: block !important; } }
</style>
