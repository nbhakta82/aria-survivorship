<script setup>
import { computed } from 'vue'
import { ageIn, followUpYear } from '../engine/schedule.js'
const props = defineProps({ history: { type: Object, required: true }, year: { type: Number, required: true }, compact: { type: Boolean, default: false } })
const emit = defineEmits(['change'])
const around = computed(() => (props.compact ? [] : [props.year - 1, props.year, props.year + 1].filter((y) => y >= props.history.start)))
const label = (y) => (followUpYear(props.history, y) !== null ? `Year ${followUpYear(props.history, y)}` : String(y))
const now = computed(() => [props.year, ageIn(props.history, props.year) !== null && `age ${ageIn(props.history, props.year)}`, followUpYear(props.history, props.year) !== null && `year ${followUpYear(props.history, props.year)}`].filter(Boolean).join(', '))
</script>
<template>
  <nav class="stepper" :class="{ compact }" aria-label="Visit year">
    <button type="button" class="arrow" :disabled="year <= history.start" aria-label="Previous year" @click="emit('change', year - 1)"><i class="fas fa-chevron-left" aria-hidden="true"></i></button>
    <strong v-if="compact" class="now" aria-live="polite">{{ now }}</strong>
    <button v-for="y in around" :key="y" type="button" class="step" :class="{ on: y === year }" :aria-current="y === year ? 'true' : undefined" @click="emit('change', y)">
      <strong>{{ label(y) }}</strong><span>{{ y }}</span><span v-if="ageIn(history, y) !== null">age {{ ageIn(history, y) }}</span>
    </button>
    <button type="button" class="arrow" :disabled="year >= history.start + 90" aria-label="Next year" @click="emit('change', year + 1)"><i class="fas fa-chevron-right" aria-hidden="true"></i></button>
  </nav>
</template>
<style scoped>
.stepper { display: flex; flex-wrap: wrap; align-items: stretch; gap: .35rem; }
.compact { align-items: center; flex-wrap: nowrap; gap: .5rem; } .now { white-space: nowrap; }
.arrow { border: 0; background: var(--s-slate); color: #fff; border-radius: .35rem; min-width: 40px; min-height: 44px; } .arrow:disabled { background: #adb5bd; }
.step { flex: 1 1 4rem; min-width: 0; border: 2px solid var(--s-slate); background: #fff; border-radius: .5rem; padding: .35rem .3rem; line-height: 1.25; } .step span { display: block; white-space: nowrap; font-size: .8rem; color: var(--s-muted); } .step.on { background: var(--s-dark); border-color: var(--s-dark); color: #fff; } .step.on span { color: #fff; }
</style>
