<script setup>
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useSurvivorship } from '../context.js'
import OpenPlan from '../components/OpenPlan.vue'
import ModuleNav from '../components/ModuleNav.vue'

const { content } = useSurvivorship()
const router = useRouter()
const systems = computed(() => content.systems.filter((s) => content.topics.some((t) => t.system === s.id)))
const search = ref('')
const find = () => router.push({ name: 'surv-late-effects', query: search.value.trim() ? { q: search.value.trim() } : {} })
</script>

<template>
  <div class="ag-surv container">
    <ModuleNav />
    <div class="s-hero">
      <h1>Survivorship care: beyond the cure</h1>
      <p class="mb-0">Navigating lifelong care for childhood cancer survivors</p>
    </div>

    <div class="tasks">
      <section class="s-card" aria-labelledby="surv-plan-task">
        <h2 id="surv-plan-task" class="s-band">Care plan for one patient</h2>
        <p>Enter the treatment history to get a follow-up schedule.</p>
        <p><RouterLink class="btn btn-primary btn-lg" :to="{ name: 'surv-generator' }"><i class="fas fa-clipboard-list me-1" aria-hidden="true"></i>Create a care plan</RouterLink></p>
        <OpenPlan />
        <p class="mb-0 mt-3"><RouterLink :to="{ name: 'surv-plan-intro' }">About care plans, and an example</RouterLink></p>
      </section>
      <section class="s-card" aria-labelledby="surv-late-task">
        <h2 id="surv-late-task" class="s-band">Look up a late effect</h2>
        <p>Find surveillance advice by name, organ system or treatment.</p>
        <form role="search" novalidate @submit.prevent="find">
          <label class="form-label" for="surv-search">Search by name</label>
          <div class="d-flex gap-2"><input id="surv-search" v-model="search" type="search" class="form-control" autocomplete="off"><button type="submit" class="btn btn-outline-primary">Search</button></div>
        </form>
        <h3 class="mt-3">Or choose an organ system</h3>
        <ul class="s-list two"><li v-for="s in systems" :key="s.id"><RouterLink :to="{ name: 'surv-late-effects', query: { system: s.id } }">{{ s.name }}</RouterLink></li></ul>
        <p class="mb-0 mt-2"><RouterLink :to="{ name: 'surv-late-effects' }">All late effects, and filter by treatment</RouterLink></p>
      </section>
    </div>

    <div class="tasks">
      <section class="s-card" aria-labelledby="surv-by-cancer">
        <h2 id="surv-by-cancer" class="s-band">Survivorship by cancer</h2>
        <ul class="s-list"><li v-for="s in content.regimenSets" :key="s.disease"><RouterLink :to="{ name: 'surv-disease', params: { cancer: s.slug } }">{{ s.name }}</RouterLink> <span class="s-small s-muted">{{ s.regimens.length }} treatment plans</span></li></ul>
      </section>
      <section class="s-card" aria-labelledby="surv-learn-more">
        <h2 id="surv-learn-more" class="s-band">Learn more</h2>
        <ul class="s-list"><li v-for="p in content.learn.pages" :key="p.slug"><RouterLink :to="{ name: 'surv-learn', params: { slug: p.slug } }">{{ p.title }}</RouterLink><span class="d-block s-small s-muted">{{ p.lead }}</span></li></ul>
        <p class="mb-0 mt-3"><RouterLink :to="{ name: 'surv-resources' }">Tools and resources</RouterLink></p>
      </section>
    </div>
  </div>
</template>

<style scoped>
.tasks { display: grid; grid-template-columns: minmax(0, 1fr); gap: 0 1.5rem; align-items: start; }
@media (min-width: 768px) { .tasks { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); } }
.two { columns: 2 12rem; column-gap: 2rem; } .two li { break-inside: avoid; }
.s-hero { padding: 1.25rem 2rem; margin: 0 0 1rem; }
</style>

