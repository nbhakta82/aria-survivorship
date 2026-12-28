<script setup>
import { computed, useId } from 'vue'
import { ageIn, isGrowing, isPubertyComplete } from '../../engine/schedule.js'
const props = defineProps({ history: { type: Object, required: true }, year: { type: Number, required: true } })
const emit = defineEmits(['update'])
const uid = useId()
const age = computed(() => ageIn(props.history, props.year))
const list = computed(() => [
  { id: 'growing', name: 'Still growing', value: isGrowing(props.history, props.year), show: age.value === null || age.value < 22 },
  { id: 'puberty_complete', name: 'Puberty complete', value: isPubertyComplete(props.history, props.year), ask: true, show: age.value === null || (age.value >= 8 && age.value < 22) },
  { id: 'pregnant', name: 'Pregnant', value: Boolean(props.history.mods[props.year]?.pregnant), show: props.history.sex === 'female' && (age.value ?? 20) >= 10 && (age.value ?? 20) <= 60 },
  { id: 'planning_pregnancy', name: 'Planning pregnancy', value: Boolean(props.history.mods[props.year]?.planning_pregnancy), show: props.history.sex === 'female' && (age.value ?? 20) >= 16 && (age.value ?? 20) <= 60 },
  { id: 'fertility_question', name: 'Asks about fertility', value: Boolean(props.history.mods[props.year]?.fertility_question), show: true }
].filter((f) => f.show).map((f) => ({ ...f, asked: ['pregnant', 'planning_pregnancy', 'fertility_question'].includes(f.id) && props.history.mods[props.year]?.[f.id] === undefined })))
const set = (id, v) => emit('update', (h) => { (h.mods[props.year] ||= {})[id] = v })
</script>
<template>
  <div v-for="f in list" :key="f.id" class="mb-3"><div :id="`${uid}-${f.id}`" class="fw-semibold s-small mb-1">{{ f.name }}</div><div class="s-yesno" role="group" :aria-labelledby="`${uid}-${f.id}`"><button type="button" :aria-pressed="!f.asked && f.value === true" @click="set(f.id, true)">Yes</button><button type="button" :aria-pressed="!f.asked && f.value === false" @click="set(f.id, false)">No</button></div><div v-if="f.ask && f.value === null" class="s-small mt-1">Not recorded. Some checks depend on it.</div><div v-else-if="f.asked" class="s-small mt-1">Not recorded.</div></div>
  <p class="s-small s-muted mb-0">These apply to the {{ year }} visit and change what is due. "Still growing: No" and "Puberty complete: Yes" also apply to later years.</p>
</template>
