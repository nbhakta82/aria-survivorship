<script setup>
import { computed } from 'vue'
import { useSurvivorship } from '../../context.js'
import ModalDialog from '../ModalDialog.vue'
import SiteStratum from '../SiteStratum.vue'
import PatientFactors from './PatientFactors.vue'
import YearDone from '../YearDone.vue'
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
    <SiteStratum id="adj-s" class="mb-2" light :model-value="h.stratum" @update:model-value="(id) => emit('update', (x) => { x.stratum = id })" />
    <p v-if="changed.length" class="s-small">Changed for single tests: {{ changed.join(', ') }}. <button type="button" class="btn btn-link s-small" @click="emit('update', (x) => { x.strataByTest = {} })">Undo all</button></p>
    <h3 class="mt-4">Patient factors in {{ year }}</h3><PatientFactors :history="h" :year="year" @update="(f) => emit('update', f)" />
    <h3 class="mt-4">Tests already done</h3><p class="s-small s-muted">Give the year of the latest test. The next one is counted from there.</p>
    <div v-for="r in tests" :key="r.test.id" class="d-flex justify-content-between align-items-center gap-3 mb-2"><label :for="`ld-${r.test.id}`">{{ r.test.name }}</label><span style="width:9rem;flex:none"><YearDone :id="`ld-${r.test.id}`" class="form-control" :value="h.lastDone[r.test.id] ?? null" @save="(v) => emit('update', (x) => { if (v === null) delete x.lastDone[r.test.id]; else x.lastDone[r.test.id] = v })" /></span></div>
    <h3 class="mt-4">Follow-up level</h3><label class="form-label" for="adj-l">Level of follow-up care</label>
    <select id="adj-l" class="form-select" :value="h.level ?? ''" @change="emit('update', (x) => { x.level = Number($event.target.value) || null })"><option value="">Suggested: {{ plan.level.level ? `Level ${plan.level.level}` : 'none' }}</option><option v-for="(l, id) in content.riskLevels.levels" :key="id" :value="id">{{ l.name }}: {{ l.care }}</option></select>
    <p class="s-small s-muted mt-4 mb-0">Changes are saved in the link straight away. To correct the treatment history, use "Edit inputs".</p>
  </ModalDialog>
</template>
