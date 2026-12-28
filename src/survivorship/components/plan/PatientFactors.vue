<script setup>
import { computed, useId } from 'vue'
import { patientFactors } from './factors.js'
const props = defineProps({ history: { type: Object, required: true }, year: { type: Number, required: true } })
const emit = defineEmits(['update'])
const uid = useId()
const list = computed(() => patientFactors(props.history, props.year))
const set = (id, v) => emit('update', (h) => { (h.mods[props.year] ||= {})[id] = v })
</script>
<template>
  <div v-for="f in list" :key="f.id" class="mb-3"><div :id="`${uid}-${f.id}`" class="fw-semibold s-small mb-1">{{ f.name }}</div><div class="s-yesno" role="group" :aria-labelledby="`${uid}-${f.id}`"><button type="button" :aria-pressed="!f.asked && f.value === true" @click="set(f.id, true)">Yes</button><button type="button" :aria-pressed="!f.asked && f.value === false" @click="set(f.id, false)">No</button></div><div v-if="f.ask && f.value === null" class="s-small mt-1">Not recorded. Some checks depend on it.</div><div v-else-if="f.asked" class="s-small mt-1">Not recorded.</div></div>
  <p class="s-small s-muted mb-0">These apply to the {{ year }} visit and change what is due. "Still growing: No" and "Puberty complete: Yes" also apply to later years.</p>
</template>
