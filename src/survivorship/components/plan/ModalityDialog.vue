<script setup>
import { computed, ref } from 'vue'
import { useSurvivorship } from '../../context.js'
import { modality } from '../../engine/schedule.js'
import ModalDialog from '../ModalDialog.vue'
import BasisTag from '../BasisTag.vue'
import StratumDots from '../StratumDots.vue'
const props = defineProps({ row: { type: Object, required: true }, history: { type: Object, required: true }, year: { type: Number, required: true } })
const emit = defineEmits(['update', 'close'])
const { content } = useSurvivorship()
const id = props.row.test.id
const current = computed(() => modality(props.row.test, props.history, props.year, content))
const pick = ref(current.value.stratum)
const options = content.strata.levels.map((l) => ({ ...l, via: modality(props.row.test, { ...props.history, strataByTest: { [id]: { all: l.id } } }, props.year, content) }))
function apply(scope, close) {
  emit('update', (h) => {
    const own = (h.strataByTest[id] ||= { all: null, years: {} })
    if (scope === 'year') own.years[props.year] = pick.value
    else { own.all = pick.value; own.years = {} }
  }); close()
}
function reset(close) { emit('update', (h) => { delete h.strataByTest[id] }); close() }
</script>
<template>
  <ModalDialog :title="`${row.test.name}: change the resource stratum`" @close="emit('close')">
    <template #default="{ close }">
      <p>Choose what this patient can have, even if it differs from what your center usually offers.</p>
      <div v-for="o in options" :key="o.id" class="form-check border rounded p-2 ps-5 mb-2"><input :id="`m-${o.id}`" v-model="pick" class="form-check-input" type="radio" :value="o.id" name="modality"><label class="form-check-label w-100" :for="`m-${o.id}`"><StratumDots :level="o.id" /> <strong>Stratum {{ o.id }}</strong><span class="d-block">{{ o.via.name }} <BasisTag :basis="o.via.basis" /></span><span v-if="o.via.note" class="d-block s-small s-muted">{{ o.via.note }}</span></label></div>
      <p class="s-note warn s-small">{{ content.strata.note }}</p>
      <div class="d-flex flex-wrap gap-2"><button type="button" class="btn btn-primary" @click="apply('year', close)">Replace for {{ year }} only</button><button type="button" class="btn btn-outline-primary" @click="apply('all', close)">Replace in all years</button><button v-if="current.changed" type="button" class="btn btn-link" @click="reset(close)">Back to the plan's stratum</button></div>
    </template>
  </ModalDialog>
</template>
