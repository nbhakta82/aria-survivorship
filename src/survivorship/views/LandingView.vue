<script setup>
import { useSurvivorship } from '../context.js'
import OpenPlan from '../components/OpenPlan.vue'

const { content } = useSurvivorship()

const tools = [
  { route: 'surv-plan-intro', icon: 'fa-clipboard-list', title: 'Generate or update a care plan', text: 'Enter the treatment history to get a follow-up schedule.' },
  { route: 'surv-late-effects', icon: 'fa-search', title: 'Browse late effects guidelines', text: 'Find surveillance advice by organ system or exposure.' },
  { route: 'surv-regimens', icon: 'fa-ribbon', title: 'View survivorship by cancer', text: 'See the late effects linked to each ARIA treatment plan.' },
  { route: 'surv-resources', icon: 'fa-tools', title: 'Tools and resources', text: 'Dose calculator, resource strata and links for families.' }
]
</script>

<template>
  <div class="ag-surv container">
    <div class="s-hero">
      <h1>Survivorship care: beyond the cure</h1>
      <p class="mb-0 fs-5">Navigating lifelong care for childhood cancer survivors</p>
    </div>

    <section aria-labelledby="surv-tools">
      <h2 id="surv-tools">Explore the survivorship tools</h2>
      <ul class="s-grid tiles">
        <li v-for="t in tools" :key="t.route">
          <RouterLink class="s-tile" :to="{ name: t.route }">
            <i class="fas" :class="t.icon" aria-hidden="true"></i>
            <strong>{{ t.title }}</strong>
            <span>{{ t.text }}</span>
          </RouterLink>
        </li>
      </ul>
    </section>

    <section aria-labelledby="surv-learn-more" class="mt-4">
      <h2 id="surv-learn-more" class="s-band">Learn more</h2>
      <ul class="s-grid tiles">
        <li v-for="p in content.learn.pages" :key="p.slug">
          <RouterLink class="s-tile align-items-center text-center" :to="{ name: 'surv-learn', params: { slug: p.slug } }">
            <i class="fas" :class="p.icon" aria-hidden="true"></i>
            <strong>{{ p.title }}</strong>
            <span>{{ p.lead }}</span>
          </RouterLink>
        </li>
      </ul>
    </section>

    <section aria-labelledby="surv-have-link" class="s-card mt-4 no-print">
      <h2 id="surv-have-link">Have a plan link?</h2>
      <OpenPlan />
    </section>
  </div>
</template>

<style scoped>
.tiles { list-style: none; padding: 0; margin: 0; }
</style>
