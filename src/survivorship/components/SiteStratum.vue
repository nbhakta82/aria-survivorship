<script setup>
/* Same control as ARIA's "Stratum" dropdown: filled in for the user's hospital, changed for this patient only. */
import { computed } from 'vue'
import { useSurvivorship } from '../context.js'
const props = defineProps({ modelValue: { type: String, required: true }, id: { type: String, default: 'stratum' }, light: Boolean })
const emit = defineEmits(['update:modelValue'])
const { content, site: readSite } = useSurvivorship()
const site = computed(readSite)
const level = (id) => content.strata.levels.find((l) => l.id === id)
const hospital = computed(() => site.value.name || 'your hospital')
</script>
<template>
  <div>
    <label class="form-label" :for="id">Stratum</label>
    <select :id="id" class="form-select mb-1" :value="modelValue" :aria-describedby="`${id}-note`" @change="emit('update:modelValue', $event.target.value)"><option v-for="l in content.strata.levels" :key="l.id" :value="l.id">{{ l.name }}{{ light ? `: ${l.description}` : '' }}</option></select>
    <p :id="`${id}-note`" class="s-small mb-0" :class="{ 's-muted': light }" role="status">
      <template v-if="!site.known">No resource profile for {{ hospital }} yet, so {{ level(site.stratum).name }} is filled in. Choose the right one.</template>
      <template v-else-if="modelValue === site.stratum">Filled in for {{ hospital }}.</template>
      <template v-else>Changed for this patient. <button type="button" class="btn btn-link s-small" @click="emit('update:modelValue', site.stratum)">Use {{ level(site.stratum).name }}</button>, the stratum of {{ hospital }}.</template>
      <RouterLink v-if="site.profile" :to="site.profile" class="d-block">Site resources</RouterLink>
    </p>
  </div>
</template>
