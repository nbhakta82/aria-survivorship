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
import ModuleNav from '../components/ModuleNav.vue'
import { routeState } from '../route-state.js'

const { content, planUrl } = useSurvivorship()
const route = useRoute()
const router = useRouter()
const code = computed(() => planCode(route))
useTopOfPage()
const loaded = computed(() => { try { return { history: decodePlan(code.value, content) } } catch (e) { return { error: e.message } } })
const plan = computed(() => (loaded.value.history ? buildPlan(loaded.value.history, content) : null))
watch(() => (plan.value ? code.value : ''), (c) => { if (c) routeState.plan = c }, { immediate: true })
const details = ref(false)
/* Keyboard focus is never left under the fixed patient line or the fixed year headings */
function keepInSight(event) {
  const target = event.target
  if (target.closest('.stuck, thead, dialog')) return
  const covers = [document.querySelector('.stuck'), target.closest('table.screen tbody') && document.querySelector('table.screen thead th')].filter((c) => c && getComputedStyle(c).position !== 'static')
  const covered = Math.max(0, ...covers.map((c) => c.getBoundingClientRect().bottom))
  const top = target.getBoundingClientRect().top
  if (covered && top < covered) window.scrollBy({ top: top - covered - 8, behavior: 'instant' })
}
async function skipToDue() {
  if (tab.value !== 'visit') await go({ tab: 'visit' })
  for (let i = 0; i < 20 && !document.getElementById('due'); i++) await new Promise((done) => setTimeout(done, 50))
  const due = document.getElementById('due')
  due?.focus({ preventScroll: true }); due?.scrollIntoView({ block: 'start' })
}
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
  <div class="ag-surv container" :class="{ 'print-wide': tab === 'overview' }" @focusin="keepInSight">
    <ModuleNav />
    <h1>Survivorship care plan</h1>
    <AppCrumbs :trail="[{ label: 'Care plans', to: { name: 'surv-plan-intro' } }]" current="Care plan" />
    <div v-if="!plan" class="s-note error" role="alert"><strong>{{ code ? loaded.error : 'No care plan is open.' }}</strong><p><RouterLink :to="{ name: 'surv-generator' }">Make a care plan</RouterLink></p></div>
    <template v-else>
      <button type="button" class="s-skip no-print" @click="skipToDue">Skip to what is due</button>
      <div v-if="history.start < thisYear" class="s-note warn no-print"><strong>This plan was made in {{ history.start }}.</strong><p class="mb-2">It assumes that the tests planned since then were done. Enter "Last done" for the tests you know of, or start again from this year: every test without a date is then due now.</p><button type="button" class="btn btn-outline-primary" @click="update((x) => { x.start = thisYear })">Start from {{ thisYear }}</button></div>
      <PlanSummary compact :plan="plan" :year="year" :code="code" :open="details" @details="(v) => (details = v)">
        <template #actions><button type="button" class="btn btn-primary" @click="dialog = 'export'"><i class="fas fa-print me-1" aria-hidden="true"></i>Export or print</button><button type="button" class="btn btn-outline-primary" @click="dialog = 'adjust'"><i class="fas fa-sliders-h me-1" aria-hidden="true"></i>Adjust care plan</button></template>
      </PlanSummary>
      <div id="plan-details" :class="{ 'd-none': !details }" class="d-print-block">
        <PlanSummary :plan="plan" :year="year" :code="code" />
        <div class="s-card how no-print"><h2>How to use this plan</h2><ul class="s-list"><li><strong>Visit</strong> shows what to do this year. <strong>Surveillance overview</strong> shows the years ahead. <strong>Late effects risks</strong> explains why.</li><li>Change a test to fit local resources, choose who does it, or record when it was last done.</li><li>The plan is saved in its link. Bookmark it, copy it to the patient's record or print the QR code. When you change the plan, save the new link.</li><li>The link holds the treatment history and birth year, but no name. Share it as you would share a treatment summary.</li></ul><p class="mt-3 mb-0"><RouterLink class="btn btn-outline-primary" :to="{ name: 'surv-resources' }"><i class="fas fa-book-open me-1" aria-hidden="true"></i>Patient education materials</RouterLink></p></div>
      </div>
      <div class="s-tabs no-print" role="tablist" aria-label="Views of the care plan" @keydown="keys"><button v-for="t in TABS" :id="`tab-${t}`" :key="t" type="button" role="tab" class="s-tab" :aria-selected="tab === t" :tabindex="tab === t ? 0 : -1" aria-controls="plan-panel" @click="go({ tab: t })">{{ labels[t] }}</button></div>
      <div id="plan-panel" role="tabpanel" :aria-labelledby="`tab-${tab}`">
        <VisitTab v-if="tab === 'visit'" :key="`visit-${person}`" :plan="plan" :year="year" :code="code" @year="(y) => go({ year: y })" @update="update" @modality="(r) => (modalityRow = r)" @open="(id) => go({ tab: 'risks', topic: id })" />
        <OverviewTab v-else-if="tab === 'overview'" :key="`overview-${person}`" :plan="plan" :year="year" @year="(y) => go({ year: y })" @update="update" @modality="(r) => (modalityRow = r)" @open="(id) => go({ tab: 'risks', topic: id })" />
        <RisksTab v-else :key="`risks-${person}`" :plan="plan" :year="year" :code="code" :topic="String(route.query.topic || '')" @select="(id) => go({ topic: id })" />
      </div>
      <div class="d-flex justify-content-center mt-4 no-print"><CommentLink :id="`care-plan/${tab}`" kind="design" label="Comment on this view" /></div>
      <AdjustDialog v-if="dialog === 'adjust'" :plan="plan" :year="year" @update="update" @close="dialog = ''" />
      <ExportDialog v-if="dialog === 'export'" :plan="plan" :year="year" :link="link" @close="dialog = ''" />
      <ModalityDialog v-if="modalityRow" :row="modalityRow" :history="history" :year="year" @update="update" @close="modalityRow = null" />
    </template>
  </div>
</template>
<style scoped>
/* The plan starts higher than other pages: what is due should be on the first screen */
.ag-surv.container { padding-top: 1rem; } .ag-surv h1 { margin-bottom: .25rem; } :deep(.s-crumbs) { padding: .35rem 0; margin-bottom: .75rem; } .s-tabs { margin: .5rem 0 .75rem; }
@media (max-width: 575.98px) { .s-tabs { gap: 0; } .ag-surv .s-tab { flex: 1 1 6rem; min-width: 0; overflow-wrap: anywhere; white-space: normal; font-size: .9rem; line-height: 1.25; padding: .25rem; } }
.s-skip { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; border: 0; padding: 0; background: #fff; color: var(--s-link); font-weight: 600; }
.s-skip:focus { position: static; width: auto; height: auto; clip-path: none; padding: .5rem 1rem; margin-bottom: .5rem; border-radius: .25rem; }
</style>
