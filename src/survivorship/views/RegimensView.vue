<script setup>
import { useSurvivorship } from '../context.js'
import AppCrumbs from '../components/AppCrumbs.vue'
const { content } = useSurvivorship()
</script>
<template>
  <div class="ag-surv container">
    <h1>Survivorship by cancer</h1>
    <AppCrumbs current="Survivorship by cancer" />
    <p class="s-lead">See the late effects and tests to expect after each ARIA Guide treatment plan. To fit one patient, make a care plan.</p>
    <div class="s-grid my-4"><RouterLink v-for="s in content.regimenSets" :key="s.disease" class="s-tile" :to="{ name: 'surv-disease', params: { cancer: s.slug } }"><strong>{{ s.name }}</strong><span>{{ s.regimens.length }} treatment plans</span><span class="s-small s-muted">ARIA guideline {{ s.source.version }}, {{ s.source.date }}</span></RouterLink></div>
    <p class="s-note">Medulloblastoma and neuroblastoma plans are in the ARIA Guide, but their full guidelines are not in the Library yet, so total doses could not be read. For any other cancer, <RouterLink :to="{ name: 'surv-generator' }">enter the treatment by hand</RouterLink>.</p>
  </div>
</template>
