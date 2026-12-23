<script setup>
import { computed, ref } from 'vue'
import { useSurvivorship } from '../../context.js'
import YearStepper from '../YearStepper.vue'
import PatientFactors from './PatientFactors.vue'
import TestLine from './TestLine.vue'
const props = defineProps({ plan: { type: Object, required: true }, year: { type: Number, required: true } })
const emit = defineEmits(['year', 'update', 'modality', 'open'])
const { content } = useSurvivorship()
const visit = computed(() => props.plan.visit(props.year))
const all = ref(false)
const targeted = (s) => s.items.filter((i) => i.topics.length)
const shown = computed(() => visit.value.systems.map((s) => ({ ...s, items: all.value ? s.items : targeted(s) })).filter((s) => s.items.length))
const forward = { onUpdate: (f) => emit('update', f), onModality: (r) => emit('modality', r), onOpen: (id) => emit('open', id) }
const bedside = computed(() => visit.value.clinical.filter((c) => c.row.test.id !== 'history_physical'))
const names = (topics) => topics.map((t) => t.name).join(', ')
</script>
<template>
  <div class="s-side">
    <div class="s-sticky">
      <div class="s-card"><h2>{{ year }} annual visit</h2><YearStepper :history="plan.history" :year="year" @change="(y) => emit('year', y)" /></div>
      <div class="s-card no-print"><h2>Patient factors</h2><PatientFactors :history="plan.history" :year="year" @update="(f) => emit('update', f)" /></div>
      <div class="s-card"><h2>Coming up</h2><p v-if="!visit.upcoming.length" class="mb-0 s-muted">Apart from yearly checks, nothing falls due in the next two years.</p><ul class="s-list"><li v-for="u in visit.upcoming" :key="u.name"><strong>{{ u.when }}:</strong> {{ u.name }}</li></ul></div>
    </div>
    <div>
      <section class="s-card" aria-labelledby="v1"><div class="d-flex justify-content-between flex-wrap gap-2"><h2 id="v1">1. Review of systems</h2><button type="button" class="btn btn-link no-print" :aria-expanded="all" @click="all = !all">{{ all ? 'Show targeted symptoms only' : 'Show all symptoms' }}</button></div>
        <p class="s-muted">Symptoms linked to this survivor's treatment are marked <i class="fas fa-star star" aria-hidden="true"></i><span class="visually-hidden">with the late effect they point to</span>.</p>
        <div class="ros"><div v-for="s in shown" :key="s.id" class="box"><h3>{{ s.name }}</h3><ul class="list-unstyled mb-0"><li v-for="i in s.items" :key="i.id" :class="{ 'fw-semibold': i.topics.length }"><i v-if="i.topics.length" class="fas fa-star star me-1" aria-hidden="true"></i>{{ i.name }}<span v-if="i.topics.length" class="d-block fw-normal s-small s-muted">{{ names(i.topics) }}</span></li></ul></div></div>
      </section>
      <section class="s-card" aria-labelledby="v2"><h2 id="v2">2. Psychosocial and health behavior</h2>
        <div class="ros"><details v-for="a in content.visit.assessments" :key="a.id" class="box"><summary>{{ a.name }}</summary><p class="mt-2 mb-1">{{ a.prompt }}</p><p v-for="t in a.tools || []" :key="t.url" class="mb-1 s-small"><a :href="t.url" target="_blank" rel="noopener">{{ t.name }}</a></p><p v-if="a.tools" class="s-small s-muted mb-1">Check license terms before use.</p><p v-else class="s-small s-muted mb-1">Screening tools: to be chosen by the content panel.</p><button v-if="a.topic" type="button" class="btn btn-link s-small no-print" @click="emit('open', a.topic)">See guidance</button></details></div>
      </section>
      <section class="s-card" aria-labelledby="v3"><h2 id="v3">3. Physical examination</h2>
        <template v-if="bedside.length"><h3>Questions and examination due in {{ year }}</h3><ul class="list-unstyled"><TestLine v-for="e in bedside" :key="e.row.test.id" :entry="e" :plan="plan" :year="year" v-bind="forward" /></ul></template><div class="s-scroll"><table class="s-table s-stack"><thead><tr><th scope="col">System</th><th scope="col">Examine</th><th scope="col">Give extra attention because of</th></tr></thead><tbody><tr v-for="e in visit.exam" :key="e.id" :class="{ hot: e.topics.length }"><th scope="row">{{ e.name }}</th><td>{{ e.text }}<span v-if="e.noTest" class="s-pill is-unknown d-inline-flex ms-2"><i class="fas fa-exclamation-triangle" aria-hidden="true"></i>No test planned: examination matters</span></td><td data-label="Extra attention">{{ names(e.topics) || 'Routine' }}</td></tr></tbody></table></div></section>
      <section class="s-card" aria-labelledby="v4"><h2 id="v4">4. Diagnostic evaluations</h2>
        <h3>Due in {{ year }}</h3><p v-if="!visit.due.length" class="s-muted">No tests are due this year.</p><ul class="list-unstyled"><TestLine v-for="e in visit.due" :key="e.row.test.id" :entry="e" :plan="plan" :year="year" v-bind="forward" /></ul>
        <template v-if="visit.unknown.length"><h3>Needs more history</h3><p class="s-small s-muted">These may be needed. The missing detail decides.</p><ul class="list-unstyled"><TestLine v-for="e in visit.unknown" :key="e.row.test.id" :entry="e" :plan="plan" :year="year" v-bind="forward" /></ul></template>
        <template v-if="visit.selective.length"><h3>If indicated, or by shared decision</h3><ul class="list-unstyled"><TestLine v-for="e in visit.selective" :key="e.row.test.id" :entry="e" :plan="plan" :year="year" v-bind="forward" /></ul></template>
        <template v-if="visit.notAdvised.length"><h3>Not routinely recommended</h3><ul class="list-unstyled mb-0"><TestLine v-for="e in visit.notAdvised" :key="e.row.test.id" :entry="e" :plan="plan" :year="year" v-bind="forward" /></ul></template>
      </section>
      <section class="s-card" aria-labelledby="v5"><h2 id="v5">5. Guidance and education</h2><ul class="s-list"><li v-for="g in content.visit.guidance" :key="g">{{ g }}</li></ul><p class="mt-3 mb-0 no-print"><RouterLink :to="{ name: 'surv-resources' }">Materials for families</RouterLink></p></section>
    </div>
  </div>
</template>
<style scoped>
.ros { display: grid; gap: .75rem; grid-template-columns: repeat(auto-fill, minmax(min(100%, 14rem), 1fr)); } .box { border: 1px solid var(--s-line); border-radius: .35rem; padding: .75rem; } .box li { margin-bottom: .35rem; } .box summary { font-weight: 600; color: var(--s-link); cursor: pointer; min-height: 28px; } .star { color: var(--s-primary); font-size: .8rem; } .hot { background: var(--s-lilac-soft); }
</style>
