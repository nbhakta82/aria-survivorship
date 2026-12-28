<script setup>
import AnthracyclineCalculator from '../components/AnthracyclineCalculator.vue'
import AppCrumbs from '../components/AppCrumbs.vue'
import ModuleNav from '../components/ModuleNav.vue'
import StratumDots from '../components/StratumDots.vue'
import { useSurvivorship } from '../context.js'

const { content } = useSurvivorship()
const audiences = [
  { id: 'family', title: 'For survivors and families' },
  { id: 'clinician', title: 'For clinicians' }
].map((a) => ({ ...a, items: content.resources.items.filter((r) => r.audience === a.id) })).filter((a) => a.items.length)
</script>

<template>
  <div class="ag-surv container">
    <ModuleNav />
    <h1>Tools and resources</h1>
    <AppCrumbs current="Tools and resources" />
    <p class="s-lead">{{ content.resources.note }}</p>

    <div class="s-grid">
      <section v-for="a in audiences" :key="a.id" class="s-card">
        <h2>{{ a.title }}</h2>
        <ul class="s-list">
          <li v-for="r in a.items" :key="r.url">
            <a :href="r.url" target="_blank" rel="noopener">{{ r.name }}<span class="visually-hidden"> (opens in a new tab)</span></a>
            <span class="d-block s-small s-muted">{{ r.org }}</span>
          </li>
        </ul>
      </section>
    </div>

    <AnthracyclineCalculator />

    <section class="s-card" aria-labelledby="surv-strata">
      <h2 id="surv-strata">Resource strata</h2>
      <p class="s-note warn">{{ content.strata.note }}</p>
      <div class="s-scroll" tabindex="0" role="region" aria-label="Resource strata table">
        <table class="s-table">
          <thead><tr><th scope="col">Stratum</th><th scope="col">What is available</th></tr></thead>
          <tbody>
            <tr v-for="l in content.strata.levels" :key="l.id">
              <th scope="row" class="text-nowrap">{{ l.name }} <StratumDots :level="l.id" /></th>
              <td>{{ l.description }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <section class="s-card" aria-labelledby="surv-read">
      <h2 id="surv-read">Read about survivorship care</h2>
      <ul class="s-list">
        <li v-for="p in content.learn.pages" :key="p.slug"><RouterLink :to="{ name: 'surv-learn', params: { slug: p.slug } }">{{ p.title }}</RouterLink></li>
      </ul>
    </section>
  </div>
</template>
