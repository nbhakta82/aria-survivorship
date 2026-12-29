<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useSurvivorship } from '../../context.js'
import { planRoute } from '../../address.js'
import { ageIn, followUpYear } from '../../engine/schedule.js'
import ExposureChips from './ExposureChips.vue'
const props = defineProps({ plan: { type: Object, required: true }, year: { type: Number, required: true }, code: { type: String, required: true }, compact: { type: Boolean, default: false }, open: { type: Boolean, default: false } })
const emit = defineEmits(['details'])
const { content } = useSurvivorship()
const h = computed(() => props.plan.history)
const diagnosis = computed(() => [h.value.diagnosis, ...h.value.otherDiagnoses].filter(Boolean).map((d) => content.diagnosisById[d].name).join('; '))
const sex = computed(() => (h.value.sex === 'female' ? 'Female' : h.value.sex === 'male' ? 'Male' : 'Not known'))
const level = computed(() => (h.value.level ? { level: h.value.level, reason: 'Set by the clinician.', notes: [] } : props.plan.level))
const info = computed(() => (level.value.level ? content.riskLevels.levels[level.value.level] : null))
const oneLine = computed(() => [
  h.value.sex ? sex.value : 'Sex not known',
  ageIn(h.value, props.year) === null ? 'age not known' : `age ${ageIn(h.value, props.year)}`,
  diagnosis.value || 'diagnosis not known',
  followUpYear(h.value, props.year) === null ? String(props.year) : `year ${followUpYear(h.value, props.year)}`
].join(', '))

const bar = ref(null)
const passed = ref(false)
/* A scroll listener, not an observer: a jump from below the window to above it must be noticed too */
const follow = () => { passed.value = bar.value.getBoundingClientRect().bottom <= 0 }
onMounted(() => {
  if (!props.compact) return
  window.addEventListener('scroll', follow, { passive: true })
  window.addEventListener('resize', follow)
  // The keyboard focus must never end up under the fixed line
  document.documentElement.style.scrollPaddingTop = '4rem'
})
onBeforeUnmount(() => {
  if (!props.compact) return
  window.removeEventListener('scroll', follow)
  window.removeEventListener('resize', follow)
  document.documentElement.style.scrollPaddingTop = ''
})
/* The button goes with the fixed line, so the keyboard moves to the summary it opens */
function showDetails() { emit('details', true); bar.value.scrollIntoView({ block: 'start' }); bar.value.querySelector('[aria-controls="plan-details"]')?.focus({ preventScroll: true }) }
</script>
<template>
  <template v-if="compact">
    <section ref="bar" class="s-card summary bar no-print" aria-labelledby="sum-bar">
      <h2 id="sum-bar" class="visually-hidden">Treatment summary in brief</h2>
      <div class="top">
        <p class="mini"><strong>{{ oneLine }}</strong></p>
        <dl class="facts">
          <div><dt>Diagnosis</dt><dd>{{ diagnosis || 'Not known' }}<template v-if="h.regimen">, {{ h.regimen }}</template></dd></div>
          <div><dt>Sex</dt><dd>{{ sex }}</dd></div>
          <div><dt>Year of birth</dt><dd>{{ h.yob ?? 'Not known' }}<template v-if="ageIn(h, year) !== null"> (age {{ ageIn(h, year) }})</template></dd></div>
          <div><dt>End of treatment</dt><dd>{{ h.eot ?? 'Not known' }}<template v-if="followUpYear(h, year) !== null"> (follow-up year {{ followUpYear(h, year) }})</template><span v-if="plan.time.eotAssumed" class="d-block s-small s-muted">Dates count from diagnosis</span></dd></div>
          <div><dt>Follow-up level (UK NCSI)</dt><dd><span v-if="info" class="s-level" :class="info.tone">{{ info.name }}</span><template v-else>Not settled</template></dd></div>
        </dl>
        <div class="acts"><slot name="actions" /></div>
      </div>
      <div class="links"><p class="expo mb-0"><strong>Key exposures:</strong> <ExposureChips :history="h" /></p><RouterLink :to="planRoute(code, {}, 'surv-generator')"><i class="fas fa-pen me-1" aria-hidden="true"></i>Edit inputs</RouterLink><button type="button" class="s-toggle" :aria-expanded="open" aria-controls="plan-details" @click="emit('details', !open)">{{ open ? 'Hide Details' : 'Show Details' }}</button></div>
    </section>
    <div v-if="passed" class="stuck no-print"><div class="container"><strong>{{ oneLine }}</strong><button type="button" class="s-toggle" @click="showDetails">Details</button></div></div>
  </template>
  <section v-else class="s-card summary" aria-labelledby="sum">
    <div class="d-flex justify-content-between gap-2 flex-wrap"><h2 id="sum">Treatment summary</h2><RouterLink class="no-print" :to="planRoute(code, {}, 'surv-generator')"><i class="fas fa-pen me-1" aria-hidden="true"></i>Edit inputs</RouterLink></div>
    <dl class="full">
      <div><dt>Diagnosis</dt><dd>{{ diagnosis || 'Not known' }}<span v-if="h.regimen" class="s-small s-muted d-block">ARIA plan {{ h.regimen }}</span></dd></div>
      <div><dt>Sex</dt><dd>{{ sex }}</dd></div>
      <div><dt>Year of birth</dt><dd>{{ h.yob ?? 'Not known' }}</dd></div>
      <div><dt>End of treatment</dt><dd>{{ h.eot ?? 'Not known' }}<span v-if="plan.time.eotAssumed" class="s-small s-muted d-block">Dates count from diagnosis</span></dd></div>
      <div v-if="followUpYear(h, year) !== null"><dt>Follow-up</dt><dd>Year {{ followUpYear(h, year) }}</dd></div>
      <div class="wide"><dt>Key exposures</dt><dd><ExposureChips :history="h" /></dd></div>
      <div class="wide"><dt>Follow-up level (UK NCSI)</dt><dd><span v-if="info" class="s-level" :class="info.tone">{{ info.name }}</span> <template v-if="info">{{ info.care }}. </template><span class="s-small s-muted">{{ level.reason }} {{ level.notes.join(' ') }} <a :href="content.riskLevels.source.url" target="_blank" rel="noopener">Source</a></span></dd></div>
    </dl>
  </section>
</template>
<style scoped>
.summary { border-top: 4px solid var(--s-primary); } .full { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 9rem), 1fr)); gap: .85rem 1.25rem; margin: 0; } .wide { grid-column: 1 / -1; } dt { font-size: .8rem; color: var(--s-muted); font-weight: 600; } dd { margin: 0; font-weight: 600; } dd .s-small, .wide dd { font-weight: 400; }
.bar { padding: .6rem 1.25rem; margin-bottom: .5rem; } .top { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: .5rem 1.5rem; } .facts { display: flex; flex-wrap: wrap; gap: .6rem 1.5rem; margin: 0; flex: 1 1 30rem; line-height: 1.3; } .acts { display: flex; flex-wrap: wrap; gap: .5rem; } .mini { display: none; margin: 0; }
.expo { font-size: .9rem; flex: 1 1 30rem; line-height: 2; } .links { display: flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: .5rem 1rem; margin-top: .35rem; } .expo :deep(.chip) { margin-bottom: 0; }
.stuck { position: fixed; top: 0; left: 0; right: 0; z-index: 1030; background: #fff; border-bottom: 3px solid var(--s-primary); box-shadow: 0 .2rem .4rem #00000026; } .stuck .container { display: flex; align-items: center; justify-content: space-between; gap: .75rem; padding-block: .3rem; } .stuck strong { min-width: 0; line-height: 1.3; }
@media (max-width: 767.98px) { .mini { display: block; flex: 1 1 100%; } .facts, .expo { display: none; } .acts { flex: 1 1 100%; flex-wrap: nowrap; } .acts :deep(.btn) { flex: 1 1 0; font-size: .9rem; padding-inline: .4rem; } .links { justify-content: space-between; margin-top: .25rem; } .bar { padding: .5rem .75rem; } .stuck strong { font-size: .9rem; } }
</style>

