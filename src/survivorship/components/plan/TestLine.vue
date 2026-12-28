<script setup>
/* One test in the visit: what, how in this stratum, why, who. */
import { computed, useId } from 'vue'
import { useSurvivorship } from '../../context.js'
import BasisTag from '../BasisTag.vue'
import StatusPill from '../StatusPill.vue'
import StratumDots from '../StratumDots.vue'
import { modality, testName } from '../../engine/schedule.js'
const props = defineProps({ entry: { type: Object, required: true }, plan: { type: Object, required: true }, year: { type: Number, required: true } })
const emit = defineEmits(['update', 'modality', 'open'])
const { content } = useSurvivorship()
const uid = useId()
const test = computed(() => props.entry.row.test)
const name = computed(() => testName(props.entry.row, props.entry.cell))
const via = computed(() => modality(test.value, props.plan.history, props.year, content))
const why = computed(() => props.entry.cell.entries.filter((e) => e.assessment))
const lastWhy = computed(() => why.value.findLastIndex((e, i) => why.value.findIndex((x) => x.assessment.topic.id === e.assessment.topic.id) === i))
const main = computed(() => props.entry.cell.main || (props.entry.cell.entry || props.entry.cell.entries[0]).item)
const missing = computed(() => props.entry.cell.check || [])
const choice = computed(() => props.plan.history.choices[test.value.id])
const note = computed(() => (props.entry.cell.dateUnknown ? 'The timing is uncertain. Find out' : props.entry.cell.unsettled ? 'It may be needed more often. Find out' : 'Find out'))
const choose = (v) => emit('update', (h) => { if (v) h.choices[test.value.id] = v; else delete h.choices[test.value.id] })
const canChoose = computed(() => props.entry.cell.status === 'shared' || Boolean(choice.value))
</script>
<template>
  <li class="line">
    <div class="body">
      <strong>{{ name }}</strong> <BasisTag :basis="main.basis" /> <StatusPill v-if="entry.cell.status !== 'due'" :status="entry.cell.status" :label="entry.cell.label" />
      <div v-if="via && entry.cell.status !== 'not'" class="via"><StratumDots :level="via.stratum" /> <span>Stratum {{ via.stratum }}: {{ via.name }}<template v-if="via.basis === 'placeholder' && via.higher?.length">. Recommended: {{ via.higher[via.higher.length - 1].name }}. Refer if it is not available here</template></span> <BasisTag :basis="via.basis" /> <button type="button" class="btn btn-link s-small no-print" @click="emit('modality', entry.row)">{{ via.higher.length ? 'Higher stratum available: change' : 'Change' }}<span class="visually-hidden"> stratum for {{ test.name }}</span></button></div>
      <div class="s-small">{{ main.text }}<template v-if="entry.cell.entry && entry.cell.entry.item !== main && entry.cell.label">. This year: {{ entry.cell.label.toLowerCase() }}</template></div>
      <div v-if="why.length" class="s-small s-muted">For: <template v-for="(e, i) in why" :key="i"><button v-if="why.findIndex((x) => x.assessment.topic.id === e.assessment.topic.id) === i" type="button" class="btn btn-link s-small" @click="emit('open', e.assessment.topic.id)">{{ e.assessment.topic.name }}</button><template v-if="lastWhy !== i && why.findIndex((x) => x.assessment.topic.id === e.assessment.topic.id) === i">, </template></template></div>
      <div v-if="missing.length" class="s-small"><strong>{{ note }}:</strong> {{ missing.join('; ') }}</div>
      <div v-if="canChoose" class="d-flex flex-wrap align-items-center gap-2 mt-1 no-print">
        <button type="button" class="btn btn-sm btn-outline-primary" :aria-pressed="Boolean(choice)" @click="choose(choice ? null : true)">{{ choice ? 'Survivor chose this. Undo' : 'Survivor chooses this test' }}</button>
        <template v-if="choice"><label class="s-small" :for="`${uid}-often`">How often</label><select :id="`${uid}-often`" class="form-select form-select-sm w-auto" :value="choice === true ? '' : choice" @change="choose(Number($event.target.value) || true)"><option value="">{{ entry.cell.needsInterval ? 'Agree how often' : 'As in the guideline' }}</option><option v-for="n in [1, 2, 3, 5]" :key="n" :value="n">{{ n === 1 ? 'Every year' : `Every ${n} years` }}</option></select></template>
      </div>
    </div>
    <div class="who no-print"><label :for="`${uid}-who`" class="s-small">Who</label><select :id="`${uid}-who`" class="form-select form-select-sm" :value="plan.history.providers[test.id] || test.provider" @change="emit('update', (h) => { h.providers[test.id] = $event.target.value })"><option v-for="p in content.providers" :key="p.id" :value="p.id">{{ p.name }}</option></select></div>
  </li>
</template>
<style scoped>
.line { display: flex; flex-wrap: wrap; gap: .75rem; padding: .8rem 0; border-bottom: 1px solid var(--s-line); } .body { flex: 1 1 20rem; min-width: 0; } .who { flex: 0 1 16rem; } .via { margin: .2rem 0; } .via .btn { min-height: 28px; }
</style>
