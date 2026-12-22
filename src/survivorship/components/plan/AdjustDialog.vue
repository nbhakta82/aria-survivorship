<script setup>
import { computed } from 'vue'
import { useSurvivorship } from '../../context.js'
import ModalDialog from '../ModalDialog.vue'
import PatientFactors from './PatientFactors.vue'
const props = defineProps({ plan: { type: Object, required: true }, year: { type: Number, required: true } })
const emit = defineEmits(['update', 'close'])
const { content } = useSurvivorship()
const h = computed(() => props.plan.history)
const changed = computed(() => Object.keys(h.value.strataByTest).map((id) => content.testById[id].name))
const tests = computed(() => props.plan.rows.filter((r) => ['lab', 'imaging', 'test'].includes(r.test.kind)))
</script>
<template>
  <ModalDialog title="Adjust care plan" @close="emit('close')">
    <h3>Resources</h3>
    <label class="form-label" for="adj-s">Resource stratum for the whole plan</label>
    <select id="adj-s" class="form-select mb-2" :value="h.stratum" @change="emit('update', (x) => { x.stratum = $event.target.value })"><option v-for="l in content.strata.levels" :key="l.id" :value="l.id">{{ l.name }}: {{ l.description }}</option></select>
    <p v-if="changed.length" class="s-small">Changed for single tests: {{ changed.join(', ') }}. <button type="button" class="btn btn-link s-small" @click="emit('update', (x) => { x.strataByTest = {} })">Undo all</button></p>
    <h3 class="mt-4">Patient factors in {{ year }}</h3><PatientFactors :history="h" :year="year" @update="(f) => emit('update', f)" />
    <h3 class="mt-4">Tests already done</h3><p class="s-small s-muted">Give the year of the latest test. The next one is counted from there.</p>
    <div v-for="r in tests" :key="r.test.id" class="d-flex justify-content-between align-items-center gap-3 mb-2"><label :for="`ld-${r.test.id}`">{{ r.test.name }}</label><input :id="`ld-${r.test.id}`" type="number" class="form-control" style="width:7rem;flex:none" placeholder="yyyy" :value="h.lastDone[r.test.id] ?? ''" @change="emit('update', (x) => { const v = Number($event.target.value); if (v >= 1950 && v <= new Date().getFullYear()) x.lastDone[r.test.id] = v; else delete x.lastDone[r.test.id] })"></div>
    <h3 class="mt-4">Follow-up level</h3><label class="form-label" for="adj-l">Level of follow-up care</label>
    <select id="adj-l" class="form-select" :value="h.level ?? ''" @change="emit('update', (x) => { x.level = Number($event.target.value) || null })"><option value="">Suggested: {{ plan.level.level ? `Level ${plan.level.level}` : 'none' }}</option><option v-for="(l, id) in content.riskLevels.levels" :key="id" :value="id">{{ l.name }}: {{ l.care }}</option></select>
    <p class="s-small s-muted mt-4 mb-0">Changes are saved in the link straight away. To correct the treatment history, use "Edit inputs".</p>
  </ModalDialog>
</template>
