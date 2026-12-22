<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { useSurvivorship } from '../context.js'
import { decodePlan } from '../engine/codec.js'

const { content } = useSurvivorship()
const router = useRouter()

const tools = [
  { route: 'surv-generator', icon: 'fa-clipboard-list', title: 'Generate or update a care plan', text: 'Enter the treatment history to get a follow-up schedule.' },
  { route: 'surv-late-effects', icon: 'fa-search', title: 'Browse late effects guidelines', text: 'Find surveillance advice by organ system or exposure.' },
  { route: 'surv-regimens', icon: 'fa-ribbon', title: 'View survivorship by cancer', text: 'See the late effects linked to each ARIA treatment plan.' },
  { route: 'surv-resources', icon: 'fa-tools', title: 'Tools and resources', text: 'Dose calculator, resource strata and links for families.' }
]

const link = ref('')
const error = ref('')

function openPlan() {
  const text = link.value.trim()
  const found = text.match(/[?&#]p=([^&#\s]*)/)
  const code = found ? found[1] : /^[A-Za-z0-9_-]+$/.test(text) ? text : ''
  if (!code) {
    error.value = text ? 'This does not look like a plan link or code. Copy the whole link and try again.' : 'Paste a plan link or code first.'
    return
  }
  try {
    decodePlan(code, content)
  } catch (e) {
    error.value = e.message
    return
  }
  error.value = ''
  router.push({ name: 'surv-plan', query: { p: code } })
}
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
      <form novalidate @submit.prevent="openPlan">
        <label class="form-label" for="surv-plan-link">Paste the plan link or code</label>
        <div class="d-flex flex-wrap gap-2">
          <input id="surv-plan-link" v-model="link" type="text" class="form-control link-input" autocomplete="off" spellcheck="false" :aria-invalid="Boolean(error)" :aria-describedby="error ? 'surv-plan-link-error' : undefined" />
          <button type="submit" class="btn btn-primary">Open plan</button>
        </div>
        <p v-if="error" id="surv-plan-link-error" class="s-note error mt-2 mb-0" role="alert">{{ error }}</p>
      </form>
    </section>
  </div>
</template>

<style scoped>
.tiles { list-style: none; padding: 0; margin: 0; }
.link-input { flex: 1 1 14rem; width: auto; min-width: 0; max-width: 32rem; }
</style>
