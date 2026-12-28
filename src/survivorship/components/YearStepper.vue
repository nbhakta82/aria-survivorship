<script setup>
import { computed } from 'vue'
import { ageIn, followUpYear } from '../engine/schedule.js'
const props = defineProps({ history: { type: Object, required: true }, year: { type: Number, required: true } })
const emit = defineEmits(['change'])
const around = computed(() => [props.year - 1, props.year, props.year + 1].filter((y) => y >= props.history.start))
const label = (y) => (followUpYear(props.history, y) !== null ? `Year ${followUpYear(props.history, y)}` : String(y))
</script>
<template>
  <nav class="stepper" aria-label="Visit year">
    <button type="button" class="arrow" :disabled="year <= history.start" aria-label="Previous year" @click="emit('change', year - 1)"><i class="fas fa-chevron-left" aria-hidden="true"></i></button>
    <button v-for="y in around" :key="y" type="button" class="step" :class="{ on: y === year }" :aria-current="y === year ? 'true' : undefined" @click="emit('change', y)">
      <strong>{{ label(y) }}</strong><span>{{ y }}</span><span v-if="ageIn(history, y) !== null">age {{ ageIn(history, y) }}</span>
    </button>
    <button type="button" class="arrow" :disabled="year >= history.start + 90" aria-label="Next year" @click="emit('change', year + 1)"><i class="fas fa-chevron-right" aria-hidden="true"></i></button>
  </nav>
</template>
<style scoped>
.stepper { display: flex; align-items: stretch; gap: .35rem; container-type: inline-size; }
/* In a narrow column only the year on screen stands between the arrows */
@container (max-width: 17rem) { .step:not(.on) { display: none; } }
.arrow { border: 0; background: var(--s-slate); color: #fff; border-radius: .35rem; min-width: 40px; min-height: 44px; } .arrow:disabled { background: #adb5bd; }
.step { flex: 1 1 4rem; min-width: 0; border: 2px solid var(--s-slate); background: #fff; border-radius: .5rem; padding: .35rem .3rem; line-height: 1.25; } .step span { display: block; white-space: nowrap; font-size: .8rem; color: var(--s-muted); } .step.on { background: var(--s-dark); border-color: var(--s-dark); color: #fff; } .step.on span { color: #fff; }
</style>
