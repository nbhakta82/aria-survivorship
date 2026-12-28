<script setup>
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useSurvivorship } from '../context.js'
import { planCode, planRoute, planHash, stay, useTopOfPage } from '../address.js'
import { decodePlan, encodePlan } from '../engine/codec.js'
import { buildPlan } from '../engine/plan.js'
import { followUpYear, ageIn } from '../engine/schedule.js'
import AppCrumbs from '../components/AppCrumbs.vue'
import CommentLink from '../components/CommentLink.vue'
import PlanSummary from '../components/plan/PlanSummary.vue'
import VisitTab from '../components/plan/VisitTab.vue'
import OverviewTab from '../components/plan/OverviewTab.vue'
import RisksTab from '../components/plan/RisksTab.vue'
import AdjustDialog from '../components/plan/AdjustDialog.vue'
import ExportDialog from '../components/plan/ExportDialog.vue'
import ModalityDialog from '../components/plan/ModalityDialog.vue'

const { content, planUrl } = useSurvivorship()
const route = useRoute()
const router = useRouter()
const code = computed(() => planCode(route))
useTopOfPage()
const loaded = computed(() => { try { return { history: decodePlan(code.value, content) } } catch (e) { return { error: e.message } } })
const plan = computed(() => (loaded.value.history ? buildPlan(loaded.value.history, content) : null))
const history = computed(() => loaded.value.history)
const thisYear = new Date().getFullYear()
const year = computed(() => { const y = Number(route.query.year); return Number.isInteger(y) && y >= history.value.start && y <= history.value.start + 90 ? y : Math.max(thisYear, history.value.start) })
const TABS = ['visit', 'overview', 'risks']
const tab = computed(() => (TABS.includes(route.query.tab) ? route.query.tab : 'visit'))
const go = (change, next = code.value) => stay(router, { name: 'surv-plan', query: { ...route.query, p: undefined, ...change }, hash: planHash(next) })
/** Every change rewrites the link, so the address bar always holds the current plan. */
function update(change) { const next = JSON.parse(JSON.stringify(history.value)); change(next); const coded = encodePlan(next); mine = coded; go({}, coded) }
/* Another plan's link in the same window starts with fresh tabs: no filter, sort or open row carried over */
let mine = ''
const person = ref(0)
watch(code, (now) => { if (now !== mine) person.value++; mine = '' })
const link = computed(() => (planUrl ? planUrl(code.value) : new URL(router.resolve(planRoute(code.value)).href, window.location.href).href))
const dialog = ref('')
const modalityRow = ref(null)
const labels = computed(() => {
  const n = followUpYear(history.value, year.value); const a = ageIn(history.value, year.value)
  return { visit: `Visit ${year.value}${a !== null || n !== null ? ` (${[a !== null && `age ${a}`, n !== null && `year ${n}`].filter(Boolean).join(', ')})` : ''}`, overview: 'Surveillance overview', risks: 'Late effects risks' }
})
function keys(e) {
  const at = TABS.indexOf(tab.value)
  const next = TABS[{ ArrowRight: (at + 1) % 3, ArrowLeft: (at + 2) % 3, Home: 0, End: 2 }[e.key]]
  if (!next) return
  e.preventDefault()
  go({ tab: next })
  const tabEl = document.getElementById(`tab-${next}`)
  tabEl?.focus({ preventScroll: true }); tabEl?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })
}
</script>
<template>
  <div class="ag-surv container" :class="{ 'print-wide': tab === 'overview' }">
    <h1>Survivorship care plan</h1>
    <AppCrumbs :trail="[{ label: 'Care plans', to: { name: 'surv-plan-intro' } }]" current="Care plan" />
    <div v-if="!plan" class="s-note error" role="alert"><strong>{{ code ? loaded.error : 'No care plan is open.' }}</strong><p><RouterLink :to="{ name: 'surv-generator' }">Make a care plan</RouterLink></p></div>
    <template v-else>
      <div v-if="history.start < thisYear" class="s-note warn no-print"><strong>This plan was made in {{ history.start }}.</strong><p class="mb-2">It assumes that the tests planned since then were done. Enter "Last done" for the tests you know of, or start again from this year: every test without a date is then due now.</p><button type="button" class="btn btn-outline-primary" @click="update((x) => { x.start = thisYear })">Start from {{ thisYear }}</button></div>
      <PlanSummary :plan="plan" :year="year" :code="code" />
      <div class="top no-print">
        <details class="s-card how"><summary><i class="fas fa-info-circle me-1" aria-hidden="true"></i>How to use this plan</summary><ul class="s-list mt-2"><li><strong>Visit</strong> shows what to do this year. <strong>Surveillance overview</strong> shows the years ahead. <strong>Late effects risks</strong> explains why.</li><li>Change a test to fit local resources, choose who does it, or record when it was last done.</li><li>The plan is saved in its link. Bookmark it, copy it to the patient's record or print the QR code. When you change the plan, save the new link.</li><li>The link holds the treatment history and birth year, but no name. Share it as you would share a treatment summary.</li></ul></details>
        <div class="actions"><button type="button" class="btn btn-primary" @click="dialog = 'export'"><i class="fas fa-print me-1" aria-hidden="true"></i>Export or print</button><button type="button" class="btn btn-outline-primary" @click="dialog = 'adjust'"><i class="fas fa-sliders-h me-1" aria-hidden="true"></i>Adjust care plan</button><RouterLink class="btn btn-outline-primary" :to="{ name: 'surv-resources' }"><i class="fas fa-book-open me-1" aria-hidden="true"></i>Patient education materials</RouterLink></div>
      </div>
      <div class="s-tabs no-print" role="tablist" aria-label="Views of the care plan" @keydown="keys"><button v-for="t in TABS" :id="`tab-${t}`" :key="t" type="button" role="tab" class="s-tab" :aria-selected="tab === t" :tabindex="tab === t ? 0 : -1" aria-controls="plan-panel" @click="go({ tab: t })">{{ labels[t] }}</button></div>
      <div id="plan-panel" role="tabpanel" :aria-labelledby="`tab-${tab}`">
        <VisitTab v-if="tab === 'visit'" :key="`visit-${person}`" :plan="plan" :year="year" @year="(y) => go({ year: y })" @update="update" @modality="(r) => (modalityRow = r)" @open="(id) => go({ tab: 'risks', topic: id })" />
        <OverviewTab v-else-if="tab === 'overview'" :key="`overview-${person}`" :plan="plan" :year="year" @year="(y) => go({ year: y })" @update="update" @modality="(r) => (modalityRow = r)" @open="(id) => go({ tab: 'risks', topic: id })" />
        <RisksTab v-else :key="`risks-${person}`" :plan="plan" :year="year" :code="code" :topic="String(route.query.topic || '')" @select="(id) => go({ topic: id })" />
      </div>
      <div class="d-flex flex-wrap gap-3 justify-content-center align-items-center mt-4 no-print"><button type="button" class="btn btn-outline-primary" @click="dialog = 'adjust'">Adjust care plan</button><button type="button" class="btn btn-primary" @click="dialog = 'export'">Export or print</button><CommentLink :id="`care-plan/${tab}`" kind="design" label="Comment on this view" /></div>
      <AdjustDialog v-if="dialog === 'adjust'" :plan="plan" :year="year" @update="update" @close="dialog = ''" />
      <ExportDialog v-if="dialog === 'export'" :plan="plan" :year="year" :link="link" @close="dialog = ''" />
      <ModalityDialog v-if="modalityRow" :row="modalityRow" :history="history" :year="year" @update="update" @close="modalityRow = null" />
    </template>
  </div>
</template>
<style scoped>
.top { display: grid; gap: 1rem; align-items: start; } .how { margin: 0; padding: .85rem 1.25rem; } .how summary { font-weight: 600; cursor: pointer; min-height: 28px; } .actions { display: flex; flex-wrap: wrap; gap: .5rem; }
@media (min-width: 992px) { .top { grid-template-columns: 1fr auto; } .actions { flex-direction: column; } }
</style>
