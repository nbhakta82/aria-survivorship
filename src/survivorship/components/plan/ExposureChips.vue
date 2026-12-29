<script setup>
/* The treatments of the patient, one label each. */
import { computed } from 'vue'
import { useSurvivorship } from '../../context.js'
const props = defineProps({ history: { type: Object, required: true } })
const { content } = useSurvivorship()
const h = computed(() => props.history)
const yes = (v, none, unknown) => (v.status === 'no' ? none : unknown)
const drugs = computed(() => Object.entries(h.value.chemo.agents).map(([id, a]) => ({ name: content.agentById[id].name, dose: a.dose === null ? 'dose not known' : `${a.dose.toLocaleString('en-US')} ${content.agentById[id].unit}`, plain: ['corticosteroids', 'methotrexate', 'targeted', 'cytarabine'].includes(id) && a.dose === null, assumed: a.assumed })))
</script>
<template>
  <span v-if="!drugs.length" class="chip">{{ yes(h.chemo, 'No chemotherapy', 'Chemotherapy not known') }}</span><span v-for="d in drugs" :key="d.name" class="chip">{{ d.name }}<template v-if="!d.plain">, {{ d.dose }}</template><em v-if="d.assumed"> (assumed)</em></span><span v-if="drugs.length && h.chemo.status === 'unknown'" class="chip warn">Drug list may be incomplete</span>
  <span v-if="!h.rt.sites.length" class="chip">{{ yes(h.rt, 'No radiation', 'Radiation not known') }}</span><span v-for="s in h.rt.sites" :key="s.site" class="chip">Radiation: {{ content.siteById[s.site].name }}, {{ s.dose === null ? 'dose not known' : `${s.dose} Gy` }}<em v-if="s.assumed"> (assumed)</em></span>
  <span v-if="h.surgery.status === 'unknown'" class="chip">Surgery not known</span><span v-for="s in h.surgery.items.filter((x) => x !== 'other')" :key="s" class="chip">{{ content.surgeryById[s].name }}</span>
  <span v-if="h.hct.status !== 'no'" class="chip">{{ h.hct.status === 'yes' ? `Transplant: ${content.exposures.hct.find((t) => t.id === h.hct.type)?.name ?? 'type not known'}` : 'Transplant not known' }}</span>
  <span v-if="[h.diagnosis, ...h.otherDiagnoses].includes('NBL')" class="chip">{{ { yes: 'High-risk neuroblastoma', no: 'Neuroblastoma, not high risk', unknown: 'Neuroblastoma risk group not known' }[h.highRisk] }}</span>
  <span v-for="c in h.conditions.items" :key="c" class="chip">{{ content.conditionById[c].name }}</span>
</template>
<style scoped>.chip { display: inline-block; background: #f1f3f5; border: 1px solid var(--s-line); border-radius: .35rem; padding: .15rem .55rem; margin: 0 .4rem .4rem 0; } .chip.warn { background: var(--s-yellow-soft); border-color: #d6a50f; }</style>
