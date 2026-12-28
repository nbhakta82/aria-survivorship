<script setup>
/* Total anthracycline dose in doxorubicin equivalents. Factors and risk thresholds come from the content files. */
import { computed, reactive, useId } from 'vue'
import { useRouter } from 'vue-router'
import BasisTag from './BasisTag.vue'
import { useSurvivorship } from '../context.js'
import { assessTopic, doxorubicinEquivalent } from '../engine/rules.js'
import { emptyHistory } from '../engine/history.js'
import { useHistoryStore } from '../store.js'

defineProps({ heading: { type: String, default: 'h2' } })

const { content, site } = useSurvivorship()
const router = useRouter()
const store = useHistoryStore()
const uid = useId()
const { factors, basis, source, openQuestion } = content.exposures.anthracyclineFactors
const drugs = Object.keys(factors).map((id) => ({ id, name: content.agentById[id].name, factor: factors[id], basis: basis[id] }))

const typed = reactive(Object.fromEntries(drugs.map((d) => [d.id, ''])))

/** Blank means not given. Returns NaN for anything that is not a dose of zero or more. */
function parse(text) {
  const value = text.trim().replace(',', '.')
  if (!value) return null
  return /^(\d+(\.\d*)?|\.\d+)$/.test(value) ? Number(value) : NaN
}
const doses = computed(() => Object.fromEntries(drugs.map((d) => [d.id, parse(typed[d.id])])))
const invalid = computed(() => drugs.filter((d) => Number.isNaN(doses.value[d.id])))
const agents = computed(() => Object.fromEntries(drugs.filter((d) => doses.value[d.id] > 0).map((d) => [d.id, { dose: doses.value[d.id] }])))

const history = computed(() => {
  const given = Object.keys(agents.value).length > 0
  return { ...emptyHistory(), chemo: { status: given ? 'yes' : 'no', agents: agents.value }, rt: { status: 'no', sites: [] } }
})
const total = computed(() => doxorubicinEquivalent(history.value, content).known)
const tier = computed(() => assessTopic(content.topicById.cardiomyopathy, history.value, content).tier)

const show = (n) => Number(n.toFixed(1)).toLocaleString('en-US')
const equivalent = (d) => (doses.value[d.id] >= 0 && doses.value[d.id] !== null ? show(doses.value[d.id] * d.factor) : '-')

function reset() {
  for (const d of drugs) typed[d.id] = ''
}

function useInPlan() {
  if (!store.history.regimen && !store.history.chemo.status) store.history.stratum = site().stratum
  const others = Object.fromEntries(Object.entries(store.history.chemo?.agents || {}).filter(([id]) => !(id in factors)))
  store.history.chemo = { status: 'yes', agents: { ...others, ...agents.value } }
  router.push({ name: 'surv-generator' })
}
</script>

<template>
  <section class="s-card" :aria-labelledby="`${uid}-title`">
    <component :is="heading" :id="`${uid}-title`" class="title">Anthracycline dose calculator</component>
    <p>Enter the total dose of each drug received. Leave blank if not given.</p>
    <form novalidate @submit.prevent>
      <div class="s-scroll" tabindex="0" role="region" aria-label="Anthracycline conversion table">
        <table class="s-table">
          <thead>
            <tr><th scope="col">Drug</th><th scope="col">Total dose (mg/m2)</th><th scope="col">Factor</th><th scope="col">Doxorubicin equivalent</th></tr>
          </thead>
          <tbody>
            <tr v-for="d in drugs" :key="d.id">
              <th scope="row"><label :for="`${uid}-${d.id}`">{{ d.name }}</label></th>
              <td>
                <input :id="`${uid}-${d.id}`" v-model="typed[d.id]" :data-agent="d.id" type="text" inputmode="decimal" autocomplete="off" class="form-control dose" :class="{ 'is-invalid': Number.isNaN(doses[d.id]) }" :aria-invalid="Number.isNaN(doses[d.id])" :aria-describedby="Number.isNaN(doses[d.id]) ? `${uid}-error` : undefined" />
              </td>
              <td>&times; {{ d.factor }}<br /><BasisTag :basis="d.basis" /></td>
              <td :data-equivalent="d.id">{{ equivalent(d) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p v-if="invalid.length" :id="`${uid}-error`" class="s-note error mt-2" role="alert">Enter a number of 0 or more for: {{ invalid.map((d) => d.name).join(', ') }}.</p>

      <div class="s-note mt-3" role="status" aria-live="polite">
        <p class="mb-1">Total: <strong data-total>{{ show(total) }} mg/m2</strong> in doxorubicin equivalents</p>
        <p v-if="invalid.length" class="mb-0">The total is not complete until the errors are fixed.</p>
        <p v-else-if="tier" class="mb-0">From this dose alone, IGHG cardiomyopathy group: <strong data-tier>{{ tier.label }}</strong>. Radiation to the chest can raise the group.</p>
        <p v-else class="mb-0">No anthracycline dose entered.</p>
      </div>

      <div class="d-flex flex-wrap gap-2 mb-3 no-print">
        <button type="button" class="btn btn-primary" :disabled="invalid.length > 0 || !Object.keys(agents).length" @click="useInPlan">Use these doses in a care plan</button>
        <button type="button" class="btn btn-outline-primary" @click="reset">Reset</button>
      </div>
    </form>
    <p class="s-small mb-1">Source of the factors: {{ source }}.</p>
    <p class="s-small mb-0"><strong>Open question:</strong> {{ openQuestion }}</p>
  </section>
</template>

<style scoped>
.title { font-weight: 600; }
/* Keeps the screen-reader text in table cells inside the scrolling box */
.s-scroll { position: relative; }
.dose { min-width: 4.5rem; max-width: 9rem; min-height: 40px; }
@media (max-width: 575px) {
  .s-table { font-size: .9rem; }
  .s-table th, .s-table td { padding: .4rem .3rem; }
  .s-table thead th { font-size: .8rem; }
}
</style>
