<script setup>
import { computed } from 'vue'
import { useSurvivorship } from '../../context.js'
import { planRoute } from '../../address.js'
import { followUpYear } from '../../engine/schedule.js'
const props = defineProps({ plan: { type: Object, required: true }, year: { type: Number, required: true }, code: { type: String, required: true } })
const { content } = useSurvivorship()
const h = computed(() => props.plan.history)
const yes = (v, none, unknown) => (v.status === 'no' ? none : unknown)
const drugs = computed(() => Object.entries(h.value.chemo.agents).map(([id, a]) => ({ name: content.agentById[id].name, dose: a.dose === null ? 'dose not known' : `${a.dose.toLocaleString('en-US')} ${content.agentById[id].unit}`, plain: ['corticosteroids', 'methotrexate', 'targeted', 'cytarabine'].includes(id) && a.dose === null, assumed: a.assumed })))
const level = computed(() => (h.value.level ? { level: h.value.level, reason: 'Set by the clinician.', notes: [] } : props.plan.level))
const info = computed(() => (level.value.level ? content.riskLevels.levels[level.value.level] : null))
</script>
<template>
  <section class="s-card summary" aria-labelledby="sum">
    <div class="d-flex justify-content-between gap-2 flex-wrap"><h2 id="sum">Treatment summary</h2><RouterLink class="no-print" :to="planRoute(code, {}, 'surv-generator')"><i class="fas fa-pen me-1" aria-hidden="true"></i>Edit inputs</RouterLink></div>
    <dl>
      <div><dt>Diagnosis</dt><dd>{{ [h.diagnosis, ...h.otherDiagnoses].filter(Boolean).map((d) => content.diagnosisById[d].name).join('; ') || 'Not known' }}<span v-if="h.regimen" class="s-small s-muted d-block">ARIA plan {{ h.regimen }}</span></dd></div>
      <div><dt>Sex</dt><dd>{{ h.sex === 'female' ? 'Female' : h.sex === 'male' ? 'Male' : 'Not known' }}</dd></div>
      <div><dt>Year of birth</dt><dd>{{ h.yob ?? 'Not known' }}</dd></div>
      <div><dt>End of treatment</dt><dd>{{ h.eot ?? 'Not known' }}<span v-if="plan.time.eotAssumed" class="s-small s-muted d-block">Dates count from diagnosis</span></dd></div>
      <div v-if="followUpYear(h, year) !== null"><dt>Follow-up</dt><dd>Year {{ followUpYear(h, year) }}</dd></div>
      <div class="wide"><dt>Key exposures</dt><dd>
        <span v-if="!drugs.length" class="chip">{{ yes(h.chemo, 'No chemotherapy', 'Chemotherapy not known') }}</span><span v-for="d in drugs" :key="d.name" class="chip">{{ d.name }}<template v-if="!d.plain">, {{ d.dose }}</template><em v-if="d.assumed"> (assumed)</em></span><span v-if="drugs.length && h.chemo.status === 'unknown'" class="chip warn">Drug list may be incomplete</span>
        <span v-if="!h.rt.sites.length" class="chip">{{ yes(h.rt, 'No radiation', 'Radiation not known') }}</span><span v-for="s in h.rt.sites" :key="s.site" class="chip">Radiation: {{ content.siteById[s.site].name }}, {{ s.dose === null ? 'dose not known' : `${s.dose} Gy` }}<em v-if="s.assumed"> (assumed)</em></span>
        <span v-if="h.surgery.status === 'unknown'" class="chip">Surgery not known</span><span v-for="s in h.surgery.items.filter((x) => x !== 'other')" :key="s" class="chip">{{ content.surgeryById[s].name }}</span>
        <span v-if="h.hct.status !== 'no'" class="chip">{{ h.hct.status === 'yes' ? `Transplant: ${content.exposures.hct.find((t) => t.id === h.hct.type)?.name ?? 'type not known'}` : 'Transplant not known' }}</span>
        <span v-if="[h.diagnosis, ...h.otherDiagnoses].includes('NBL')" class="chip">{{ { yes: 'High-risk neuroblastoma', no: 'Neuroblastoma, not high risk', unknown: 'Neuroblastoma risk group not known' }[h.highRisk] }}</span>
        <span v-for="c in h.conditions.items" :key="c" class="chip">{{ content.conditionById[c].name }}</span>
      </dd></div>
      <div class="wide"><dt>Follow-up level (UK NCSI)</dt><dd><span v-if="info" class="s-level" :class="info.tone">{{ info.name }}</span> <template v-if="info">{{ info.care }}. </template><span class="s-small s-muted">{{ level.reason }} {{ level.notes.join(' ') }} <a :href="content.riskLevels.source.url" target="_blank" rel="noopener">Source</a></span></dd></div>
    </dl>
  </section>
</template>
<style scoped>
.summary { border-top: 4px solid var(--s-primary); } dl { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 9rem), 1fr)); gap: .85rem 1.25rem; margin: 0; } .wide { grid-column: 1 / -1; } dt { font-size: .8rem; color: var(--s-muted); font-weight: 600; } dd { margin: 0; font-weight: 600; } dd .s-small, .wide dd { font-weight: 400; }
.chip { display: inline-block; background: #f1f3f5; border: 1px solid var(--s-line); border-radius: .35rem; padding: .15rem .55rem; margin: 0 .4rem .4rem 0; } .chip.warn { background: var(--s-yellow-soft); border-color: #d6a50f; }
</style>
