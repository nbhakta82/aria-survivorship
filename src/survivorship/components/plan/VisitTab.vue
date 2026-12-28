<script setup>
import { computed, nextTick, reactive, ref, watch } from 'vue'
import { useSurvivorship } from '../../context.js'
import { useHistoryStore } from '../../store.js'
import { planRoute } from '../../address.js'
import { useOpenForPrint } from '../../print.js'
import BasisTag from '../BasisTag.vue'
import YearStepper from '../YearStepper.vue'
import PatientFactors from './PatientFactors.vue'
import TestLine from './TestLine.vue'
import { patientFactors } from './factors.js'
import { lineOf } from './line.js'
const props = defineProps({ plan: { type: Object, required: true }, year: { type: Number, required: true }, code: { type: String, required: true } })
const emit = defineEmits(['year', 'update', 'modality', 'open'])
const { content } = useSurvivorship()
const visit = computed(() => props.plan.visit(props.year))
const all = ref(false)
const targeted = (s) => s.items.filter((i) => i.topics.length)
const shown = computed(() => visit.value.systems.map((s) => ({ ...s, items: all.value ? s.items : targeted(s) })).filter((s) => s.items.length))
const forward = { onUpdate: (f) => emit('update', f), onModality: (r) => emit('modality', r), onOpen: (id) => emit('open', id) }
const bedside = computed(() => visit.value.clinical.filter((c) => c.row.test.id !== 'history_physical'))
const examined = computed(() => visit.value.clinical.some((c) => c.row.test.id === 'history_physical'))
const names = (topics) => topics.map((t) => t.name).join(', ')
const count = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

const providerOf = (row) => content.providers.find((p) => p.id === (props.plan.history.providers[row.test.id] || row.test.provider))?.name
const topicsOf = (cell) => [...new Map(cell.entries.filter((e) => e.assessment).map((e) => [e.assessment.topic.id, e.assessment.topic])).values()]
const dueRows = (list) => list.map((entry) => {
  const via = entry.modality
  return { entry, id: entry.row.test.id, line: lineOf(entry), topics: topicsOf(entry.cell), placeholder: via?.basis === 'placeholder' ? via : null }
})
const groups = computed(() => [
  { id: 'tests', name: 'Tests, vaccines and referrals', rows: dueRows(visit.value.due) },
  { id: 'bedside', name: 'Questions and examination', rows: dueRows(bedside.value) }
].filter((g) => g.rows.length))
const heading = computed(() => `Due in ${props.year}: ${count(visit.value.due.length, 'test')}${bedside.value.length ? ` and ${count(bedside.value.length, 'question or examination', 'questions or examinations')}` : ''}`)
/* A test that no answer can make advisable is not counted as waiting for one */
const never = (e) => e.cell.entries.every((x) => x.item.schedule.none)
const unknown = computed(() => {
  const open = visit.value.unknown.filter((e) => !never(e))
  const missing = [...new Set(open.flatMap((e) => e.cell.check || []))]
  const puberty = (m) => /puberty/i.test(m)
  const dated = (m) => m.startsWith('Whether the test planned for')
  // The form has no question for what a radiation field reached: only the record can say
  const record = (m) => m.includes(' field reached the ')
  return { open: open.length, names: open.map((e) => lineOf(e).name), notAdvised: visit.value.unknown.filter(never).map((e) => lineOf(e).name), missing, factors: missing.some(puberty), date: missing.some(dated), record: missing.some(record), form: missing.some((m) => !puberty(m) && !dated(m) && !record(m)) }
})
async function setFactors() {
  factors.value = true
  await nextTick()
  const panel = document.getElementById('factors')
  panel.scrollIntoView({ block: 'center' }); panel.querySelector('button')?.focus({ preventScroll: true })
}
const based = computed(() => patientFactors(props.plan.history, props.year).map((f) => `${f.name}: ${f.value === null || f.asked ? 'not recorded' : f.value ? 'yes' : 'no'}`).join(' · '))
const factors = ref(false)
/* "Answer now" opens the step of the form that holds the question, and the form says what is waited for */
const store = useHistoryStore()
const answerStep = computed(() => (unknown.value.missing.some((m) => /transplant|anthracycline|radiation/i.test(m)) ? 'treatment' : 'patient'))
function wait() { store.waiting = unknown.value.missing }
function toUnanswered() { const note = document.getElementById('unanswered'); note.scrollIntoView({ block: 'start' }); note.focus({ preventScroll: true }) }
const expanded = reactive({})

/* "Last done" holds a year and nothing else, and never a year that has not come */
const canMark = computed(() => props.year <= Math.max(new Date().getFullYear(), props.plan.history.start) && props.year >= (props.plan.history.eot ?? props.plan.history.yod ?? props.year))
const done = ref([])
/* Undo belongs to the plan and year it was made in: any other change of the plan, such as another patient's link, ends it */
let own = false
watch(() => props.year, () => { done.value = [] })
watch(() => props.code, () => { if (!own) done.value = []; own = false })
function change(edit) { own = true; emit('update', edit) }
function markDone(row) {
  done.value = [...done.value, { id: row.id, name: row.line.name, year: props.year, previous: props.plan.history.lastDone[row.id] }]
  change((h) => { h.lastDone[row.id] = props.year })
}
function undo(item) {
  done.value = done.value.filter((d) => d !== item)
  if (props.plan.history.lastDone[item.id] !== item.year) return
  change((h) => { if (item.previous === undefined) delete h.lastDone[item.id]; else h.lastDone[item.id] = item.previous })
}

const marked = computed(() => visit.value.systems.reduce((n, s) => n + targeted(s).length, 0))
const attention = computed(() => visit.value.exam.filter((e) => e.topics.length).length)
const root = ref(null)
const opened = ref(false)
function openAll() {
  opened.value = !opened.value
  root.value.querySelectorAll('details.fold').forEach((d) => { d.open = opened.value })
}
useOpenForPrint(root)
</script>
<template>
  <div ref="root">
    <div class="d-none d-print-block">
      <div class="s-card"><h2>{{ year }} annual visit</h2></div>
      <div class="s-card"><h2>Coming up</h2><p v-if="!visit.upcoming.length" class="mb-0">Apart from yearly checks, nothing falls due in the next two years.</p><ul class="s-list"><li v-for="u in visit.upcoming" :key="u.name"><strong>{{ u.when }}:</strong> {{ u.name }}</li></ul></div>
    </div>

    <section class="s-card no-print" aria-labelledby="due">
      <div class="head"><h2 id="due" tabindex="-1">{{ heading }}</h2><YearStepper compact :history="plan.history" :year="year" @change="(y) => emit('year', y)" /></div>
      <p v-if="unknown.open" class="mb-2"><button type="button" class="btn btn-link s-small s-tap" @click="toUnanswered"><i class="fas fa-question-circle me-1" aria-hidden="true"></i>{{ count(unknown.open, 'test waits', 'tests wait') }} for a missing answer</button></p>
      <div role="status">
        <p v-for="d in done" :key="d.id" class="s-note">Marked as done in {{ year }}: <strong>{{ d.name }}</strong>. The plan link holds the year only; save the new link. <button type="button" class="btn btn-link" @click="undo(d)">Undo<span class="visually-hidden"> for {{ d.name }}</span></button></p>
      </div>

      <p v-if="!groups.length" class="s-muted">No tests are due this year.</p>
      <table v-else class="s-table s-stack due">
        <thead><tr><th scope="col" class="what">What is due</th><th scope="col">Because of</th><th scope="col">Who</th><th scope="col"><span class="visually-hidden">Actions</span></th></tr></thead>
        <tbody v-for="g in groups" :key="g.id">
          <tr class="s-group"><th colspan="4" scope="colgroup">{{ g.name }}</th></tr>
          <template v-for="r in g.rows" :key="r.id">
            <tr :data-test="r.id">
              <th scope="row"><span>{{ r.line.name }}</span> <BasisTag :basis="r.line.main.basis" />
                <span class="d-block fw-normal s-small">{{ r.line.text }}</span>
                <span v-if="r.placeholder" class="d-block fw-normal s-small">Stratum {{ r.placeholder.stratum }}: {{ r.placeholder.name }} <BasisTag basis="placeholder" /><template v-if="r.placeholder.higher?.length"> Recommended: {{ r.placeholder.higher[r.placeholder.higher.length - 1].name }}. Refer if it is not available here</template></span>
                <span v-if="r.line.missing.length" class="d-block fw-normal s-small"><strong>{{ r.line.note }}:</strong> {{ r.line.missing.join('; ') }}</span>
              </th>
              <td data-label="Because of"><template v-for="(t, i) in r.topics" :key="t.id"><button type="button" class="btn btn-link s-small s-tap" @click="emit('open', t.id)">{{ t.name }}</button><br v-if="i < r.topics.length - 1"></template><span v-if="!r.topics.length" class="s-small">Every survivor</span></td>
              <td data-label="Who">{{ providerOf(r.entry.row) }}</td>
              <td class="act"><button type="button" class="s-toggle" :aria-expanded="Boolean(expanded[r.id])" @click="expanded[r.id] = !expanded[r.id]">{{ expanded[r.id] ? 'Hide Details' : 'Show Details' }}<span class="visually-hidden">: {{ r.line.name }}</span></button> <button v-if="canMark" type="button" class="btn btn-sm btn-outline-primary" @click="markDone(r)">Mark done<span class="visually-hidden">: {{ r.line.name }}</span></button></td>
            </tr>
            <tr v-if="expanded[r.id]" class="detail"><td colspan="4"><ul class="list-unstyled mb-0"><TestLine brief :entry="r.entry" :plan="plan" :year="year" v-bind="forward" /></ul></td></tr>
          </template>
        </tbody>
      </table>

      <p v-if="examined" class="s-small mt-2 mb-0">Plus the history and physical examination, as at every visit.</p>

      <div v-if="visit.unknown.length" id="unanswered" class="s-note warn mt-3" tabindex="-1">
        <template v-if="unknown.open">
          <p class="mb-1"><strong>{{ count(unknown.open, 'test waits', 'tests wait') }} for a missing answer:</strong> {{ unknown.missing.join('; ') }}. Some may be needed.</p>
          <p class="mb-2 s-small">{{ unknown.names.join(' · ') }}</p>
          <div class="d-flex flex-wrap gap-2 align-items-center">
            <RouterLink v-if="unknown.form" class="btn btn-outline-primary" :to="planRoute(code, { step: answerStep }, 'surv-generator')" @click="wait">Answer now</RouterLink>
            <button v-if="unknown.factors" type="button" class="btn btn-outline-primary" @click="setFactors">Set patient factors</button>
            <span v-if="unknown.record" class="s-small">Check the radiation record for what each field reached.</span>
            <span v-if="unknown.date" class="s-small">Record when a test was done under "Last done" in the Surveillance overview.</span>
          </div>
        </template>
        <p v-if="unknown.notAdvised.length" class="s-small mt-2 mb-0">Not routinely recommended, whatever the answer: {{ unknown.notAdvised.join(' · ') }}</p>
        <details class="s-fold mt-2"><summary class="s-small">Needs more history: show each test ({{ visit.unknown.length }})</summary><ul class="list-unstyled mb-0"><TestLine v-for="e in visit.unknown" :key="e.row.test.id" :entry="e" :plan="plan" :year="year" v-bind="forward" /></ul></details>
      </div>

      <p class="s-small mb-2 mt-3">Based on: {{ based }}. <button type="button" class="btn btn-link s-small s-tap" :aria-expanded="factors" aria-controls="factors" @click="factors = !factors">{{ factors ? 'Hide patient factors' : 'Change patient factors' }}</button></p>
      <div v-show="factors" id="factors" class="factors"><PatientFactors :history="plan.history" :year="year" @update="(f) => emit('update', f)" /></div>

      <details v-if="visit.selective.length" class="s-fold mt-3"><summary>If indicated, or by shared decision ({{ visit.selective.length }})</summary><ul class="list-unstyled"><TestLine v-for="e in visit.selective" :key="e.row.test.id" :entry="e" :plan="plan" :year="year" v-bind="forward" /></ul></details>
      <details v-if="visit.notAdvised.length" class="s-fold mt-2"><summary>Not routinely recommended ({{ visit.notAdvised.length }})</summary><ul class="list-unstyled mb-0"><TestLine v-for="e in visit.notAdvised" :key="e.row.test.id" :entry="e" :plan="plan" :year="year" v-bind="forward" /></ul></details>
    </section>

    <section class="s-card no-print" aria-labelledby="soon"><h2 id="soon">Coming up</h2><p v-if="visit.upcoming.length" class="s-small s-muted">What is not on this year's list and falls due in the next two years.</p><p v-if="!visit.upcoming.length" class="mb-0 s-muted">Apart from yearly checks, nothing falls due in the next two years.</p><ul class="s-list"><li v-for="u in visit.upcoming" :key="u.name"><strong>{{ u.when }}:</strong> {{ u.name }}</li></ul></section>

    <div class="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-2 no-print"><h2 class="mb-0">Also at this visit</h2><button type="button" class="s-toggle" :aria-expanded="opened" @click="openAll">{{ opened ? 'Close all' : 'Open all' }}</button></div>

    <details class="s-card fold s-fold"><summary><h2 class="d-inline"><span class="d-none d-print-inline">1. </span>Review of systems</h2> <span class="s-small s-muted no-print">{{ count(marked, 'symptom') }} marked for this survivor</span></summary>
      <p class="no-print mb-1"><button type="button" class="btn btn-link" :aria-expanded="all" @click="all = !all">{{ all ? 'Show targeted symptoms only' : 'Show all symptoms' }}</button></p>
      <p class="s-muted">Symptoms linked to this survivor's treatment are marked <i class="fas fa-star star" aria-hidden="true"></i><span class="visually-hidden">with the late effect they point to</span>.</p>
      <div class="ros"><div v-for="s in shown" :key="s.id" class="box"><h3>{{ s.name }}</h3><ul class="list-unstyled mb-0"><li v-for="i in s.items" :key="i.id" :class="{ 'fw-semibold': i.topics.length }"><i v-if="i.topics.length" class="fas fa-star star me-1" aria-hidden="true"></i>{{ i.name }}<span v-if="i.topics.length" class="d-block fw-normal s-small s-muted">{{ names(i.topics) }}</span></li></ul></div></div>
    </details>
    <details class="s-card fold s-fold"><summary><h2 class="d-inline"><span class="d-none d-print-inline">2. </span>Psychosocial and health behavior</h2> <span class="s-small s-muted no-print">{{ count(content.visit.assessments.length, 'topic') }}</span></summary>
      <div class="ros mt-2"><details v-for="a in content.visit.assessments" :key="a.id" class="box"><summary>{{ a.name }}</summary><p class="mt-2 mb-1">{{ a.prompt }}</p><p v-for="t in a.tools || []" :key="t.url" class="mb-1 s-small"><a :href="t.url" target="_blank" rel="noopener">{{ t.name }}</a></p><p v-if="a.tools" class="s-small s-muted mb-1">Check license terms before use.</p><p v-else class="s-small s-muted mb-1">Screening tools: to be chosen by the content panel.</p><button v-if="a.topic" type="button" class="btn btn-link s-small no-print" @click="emit('open', a.topic)">See guidance</button></details></div>
    </details>
    <details class="s-card fold s-fold"><summary><h2 class="d-inline"><span class="d-none d-print-inline">3. </span>Physical examination</h2> <span class="s-small s-muted no-print">{{ count(attention, 'system needs', 'systems need') }} extra attention<template v-if="visit.exam.some((e) => e.noTest)">, one with no test planned</template></span></summary>
      <div class="d-none d-print-block"><template v-if="bedside.length"><h3>Questions and examination due in {{ year }}</h3><ul class="list-unstyled"><TestLine v-for="e in bedside" :key="e.row.test.id" :entry="e" :plan="plan" :year="year" v-bind="forward" /></ul></template></div>
      <div class="s-scroll mt-2"><table class="s-table s-stack"><thead><tr><th scope="col">System</th><th scope="col">Examine</th><th scope="col">Give extra attention because of</th></tr></thead><tbody><tr v-for="e in visit.exam" :key="e.id" :class="{ hot: e.topics.length }"><th scope="row">{{ e.name }}</th><td>{{ e.text }}<span v-if="e.noTest" class="s-pill is-unknown d-inline-flex ms-2"><i class="fas fa-exclamation-triangle" aria-hidden="true"></i>No test planned: examination matters</span></td><td data-label="Extra attention">{{ names(e.topics) || 'Routine' }}</td></tr></tbody></table></div>
    </details>
    <section class="s-card d-none d-print-block" aria-labelledby="v4"><h2 id="v4">4. Diagnostic evaluations</h2>
      <h3>Due in {{ year }}</h3><p v-if="!visit.due.length" class="s-muted">No tests are due this year.</p><ul class="list-unstyled"><TestLine v-for="e in visit.due" :key="e.row.test.id" :entry="e" :plan="plan" :year="year" v-bind="forward" /></ul>
      <template v-if="visit.unknown.length"><h3>Needs more history</h3><p class="s-small s-muted">These may be needed. The missing detail decides.</p><ul class="list-unstyled"><TestLine v-for="e in visit.unknown" :key="e.row.test.id" :entry="e" :plan="plan" :year="year" v-bind="forward" /></ul></template>
      <template v-if="visit.selective.length"><h3>If indicated, or by shared decision</h3><ul class="list-unstyled"><TestLine v-for="e in visit.selective" :key="e.row.test.id" :entry="e" :plan="plan" :year="year" v-bind="forward" /></ul></template>
      <template v-if="visit.notAdvised.length"><h3>Not routinely recommended</h3><ul class="list-unstyled mb-0"><TestLine v-for="e in visit.notAdvised" :key="e.row.test.id" :entry="e" :plan="plan" :year="year" v-bind="forward" /></ul></template>
    </section>
    <details class="s-card fold s-fold"><summary><h2 class="d-inline"><span class="d-none d-print-inline">5. </span>Guidance and education</h2> <span class="s-small s-muted no-print">{{ count(content.visit.guidance.length, 'point') }}</span></summary><ul class="s-list mt-2"><li v-for="g in content.visit.guidance" :key="g">{{ g }}</li></ul><p class="mt-3 mb-0 no-print"><RouterLink :to="{ name: 'surv-resources' }">Materials for families</RouterLink></p></details>
  </div>
</template>
<style scoped>
.head { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: .5rem 1.5rem; margin-bottom: .5rem; } .head h2 { margin: 0; } section[aria-labelledby='due'] { padding-top: .85rem; }
.factors { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 12rem), 1fr)); gap: 0 1rem; border: 1px solid var(--s-line); border-radius: .35rem; padding: .75rem; margin-bottom: 1rem; } .factors > p { grid-column: 1 / -1; }
.due .what { width: 46%; } .due .act { white-space: nowrap; } .due .act > * { min-height: 36px; vertical-align: middle; } .due td[data-label] .btn { min-height: 28px; } .detail > td { background: var(--s-lilac-soft); }
@media (max-width: 767.98px) { .due .act { white-space: normal; } }
@media (max-width: 575.98px), (pointer: coarse) { .due .act > * { min-height: 44px; } }
.ros { display: grid; gap: .75rem; grid-template-columns: repeat(auto-fill, minmax(min(100%, 14rem), 1fr)); } .box { border: 1px solid var(--s-line); border-radius: .35rem; padding: .75rem; } .box li { margin-bottom: .35rem; } .box summary { font-weight: 600; color: var(--s-link); cursor: pointer; min-height: 28px; } .star { color: var(--s-primary); font-size: .8rem; } .hot { background: var(--s-lilac-soft); }
summary h2 { margin: 0 .75rem 0 0; }
</style>
