<script setup>
// Imitates ARIA's "Site resources" page: ticking what a hospital has sets its stratum everywhere, at once.
import { computed } from 'vue'
import { bundledContent as content } from '../survivorship/content/index.js'
import { assignStratum, resourceIds } from '../survivorship/engine/site.js'
import { SITES, available, chooseSite, resources } from './site'

const levels = content.strata.levels
const stratum = computed(() => (available.value ? assignStratum(available.value, levels) : null))
const next = computed(() => {
  const above = levels[levels.findIndex((l) => l.id === stratum.value) + 1]
  if (!stratum.value || !above) return null
  return { name: above.name, missing: content.strata.resources.filter((r) => resourceIds(above).includes(r.id) && !available.value.includes(r.id)).map((r) => r.name) }
})
const toggle = (id, on) => chooseSite(resources.siteGlobalId, content.strata.resources.map((r) => r.id).filter((r) => (r === id ? on : available.value?.includes(r))))
</script>

<template>
  <div class="container py-4">
    <h1>Site resources</h1>
    <p>In ARIA, each hospital has a resource profile and ARIA works out its stratum from it. This page imitates that with invented hospitals, so you can see how the care plans follow.</p>
    <div class="row g-4">
      <div class="col-12 col-lg-5">
        <label class="form-label" for="site">Hospital or clinic</label>
        <select id="site" class="form-select mb-4" :value="resources.siteGlobalId" @change="chooseSite($event.target.value)">
          <option v-for="s in SITES" :key="s.siteGlobalId" :value="s.siteGlobalId">{{ s.sitePreferredName }}</option>
        </select>
        <div class="card" role="status">
          <div class="card-body">
            <h2 class="h3">Recommended stratum for survivorship care</h2>
            <p class="mb-1"><strong>{{ stratum ? `Stratum ${stratum}` : 'Not known yet' }}</strong></p>
            <p v-if="!stratum" class="mb-0">Tick what this hospital has.</p>
            <p v-else-if="next" class="mb-0">For {{ next.name }} this hospital also needs: {{ next.missing.join(', ') }}.</p>
            <p v-else class="mb-0">All listed resources are available.</p>
          </div>
        </div>
        <p class="mt-4"><RouterLink :to="{ name: 'surv-generator' }">Make a care plan with this stratum</RouterLink></p>
      </div>
      <fieldset class="col-12 col-lg-7">
        <legend class="h3">Available at this hospital</legend>
        <div v-for="r in content.strata.resources" :key="r.id" class="form-check py-1">
          <input :id="`res-${r.id}`" class="form-check-input" type="checkbox" :checked="Boolean(available?.includes(r.id))" @change="toggle(r.id, $event.target.checked)">
          <label class="form-check-label" :for="`res-${r.id}`">{{ r.name }}</label>
        </div>
        <p class="mt-3 mb-0 ag-small">{{ content.strata.note }}</p>
      </fieldset>
    </div>
  </div>
</template>
