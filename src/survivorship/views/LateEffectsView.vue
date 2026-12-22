<script setup>
import { computed, ref, useId } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import AppCrumbs from '../components/AppCrumbs.vue'
import { useSurvivorship } from '../context.js'

const { content } = useSurvivorship()
const route = useRoute()
const router = useRouter()
const ex = content.exposures
const uid = useId()

const used = new Set(content.topics.flatMap((t) => t.filters))
const option = (token, label) => ({ token, label })
const groups = [
  { id: 'site', title: 'Radiation site', options: ex.radiationSites.filter((s) => used.has(`site:${s.id}`)).map((s) => option(`site:${s.id}`, s.name)) },
  { id: 'chemo', title: 'Chemotherapy', options: ex.agents.filter((a) => used.has(`agent:${a.id}`) || a.classes.some((c) => used.has(`class:${c}`))).map((a) => option(`agent:${a.id}`, a.name)) },
  { id: 'surgery', title: 'Surgery', options: ex.surgeries.filter((s) => used.has(`surgery:${s.id}`)).map((s) => option(`surgery:${s.id}`, s.name)) },
  { id: 'other', title: 'Other', options: [used.has('hct') && option('hct', 'Stem cell transplant'), used.has('any') && option('any', 'Any childhood cancer')].filter(Boolean) }
].filter((g) => g.options.length)
const known = new Set(groups.flatMap((g) => g.options.map((o) => o.token)))

const ticked = computed(() => [...new Set([route.query.f ?? ''].flat().join(',').split(','))].filter((t) => known.has(t)))

function setFilter(list) {
  router.replace({ query: { ...route.query, f: list.length ? list.join(',') : undefined } })
}
const toggle = (token, on) => setFilter(on ? [...ticked.value, token] : ticked.value.filter((t) => t !== token))

// Groups holding a ticked exposure (for example from a shared link) start open
const open = ref(Object.fromEntries(groups.map((g) => [g.id, g.options.some((o) => ticked.value.includes(o.token))])))

function matches(filters, token) {
  if (filters.includes(token)) return true
  const agent = token.startsWith('agent:') && content.agentById[token.slice(6)]
  return Boolean(agent) && agent.classes.some((c) => filters.includes(`class:${c}`))
}

/** Pending topics have rules instead of a filter list; read the exposures the rules name. */
function tokensOf(when) {
  if (when.all || when.any) return (when.all || when.any).flatMap(tokensOf)
  if (when.site) return [`site:${when.site}`]
  if (when.agent) return [`agent:${when.agent}`]
  if (when.class) return [`class:${when.class}`]
  if (when.surgery) return [`surgery:${when.surgery}`]
  if (when.hct) return ['hct']
  if (when.rt) return ex.radiationSites.filter((s) => s.reaches[when.rt]).map((s) => `site:${s.id}`)
  return []
}

const search = ref('')
const found = (name) => name.toLowerCase().includes(search.value.trim().toLowerCase())
const hit = (filters) => !ticked.value.length || ticked.value.some((t) => matches(filters, t))

const shown = computed(() => content.topics.filter((t) => found(t.name) && (t.filters.includes('any') || hit(t.filters))))
const pending = computed(() => content.pending.topics.filter((t) => found(t.name) && hit(tokensOf(t.when))))
const during = computed(() => (ticked.value.length ? [] : (content.pending.duringTreatment || []).filter((t) => found(t.name))))

const systems = computed(() => content.systems.map((s) => ({
  ...s,
  topics: shown.value.filter((t) => t.system === s.id),
  pending: pending.value.filter((t) => t.system === s.id),
  during: during.value.filter((t) => t.system === s.id)
})).filter((s) => s.topics.length + s.pending.length + s.during.length))

const groupCount = (g) => {
  const mine = g.options.map((o) => o.token).filter((t) => ticked.value.includes(t))
  if (!mine.length) return null
  return { ticked: mine.length, matches: content.topics.filter((t) => mine.some((m) => matches(t.filters, m))).length }
}

const underReview = (t) => /panel review/i.test(t.ariaStatus || '')
const help = ref(false)
function clearAll() {
  search.value = ''
  setFilter([])
}
</script>

<template>
  <div class="ag-surv container">
    <AppCrumbs current="Late effects" />
    <h1>Late effects guidelines</h1>
    <p class="s-lead">Problems that can follow cancer treatment, with the advice on who to check and how often.</p>

    <div class="layout">
      <aside class="filter s-card" :aria-labelledby="`${uid}-filter`">
        <div class="d-flex align-items-start gap-2">
          <h2 :id="`${uid}-filter`" class="flex-grow-1">Filter by treatment or exposure</h2>
          <button type="button" class="btn btn-link info" :aria-expanded="help" :aria-controls="`${uid}-help`" aria-label="How the filter works" @click="help = !help"><i class="fas fa-info-circle" aria-hidden="true"></i></button>
        </div>
        <div v-show="help" :id="`${uid}-help`" class="s-note s-small">
          <p>Tick the treatments a survivor had. A late effect is listed if it matches any one of them. Effects that apply to all survivors stay listed.</p>
          <p>The filter does not use doses, age or sex. For a personal schedule, use the care plan generator.</p>
        </div>
        <label class="form-label" :for="`${uid}-search`">Search by name</label>
        <input :id="`${uid}-search`" v-model="search" type="search" class="form-control mb-2" autocomplete="off" />
        <button type="button" class="btn btn-link mb-2" :disabled="!ticked.length && !search" @click="clearAll"><i class="fas fa-times-circle me-1" aria-hidden="true"></i>Clear all</button>

        <details v-for="g in groups" :key="g.id" class="group" :open="open[g.id]" @toggle="open[g.id] = $event.target.open">
          <summary>
            <span>{{ g.title }}</span>
            <span v-if="groupCount(g)" class="s-small fw-normal">{{ groupCount(g).ticked }} ticked, {{ groupCount(g).matches }} {{ groupCount(g).matches === 1 ? 'match' : 'matches' }}</span>
          </summary>
          <fieldset class="mb-0 pt-2">
            <legend class="visually-hidden">{{ g.title }}</legend>
            <div v-for="o in g.options" :key="o.token" class="form-check">
              <input :id="`${uid}-${o.token}`" class="form-check-input" type="checkbox" :value="o.token" :checked="ticked.includes(o.token)" @change="toggle(o.token, $event.target.checked)" />
              <label class="form-check-label" :for="`${uid}-${o.token}`">{{ o.label }}</label>
            </div>
          </fieldset>
        </details>
      </aside>

      <div class="list">
        <h2>Late effects by organ system</h2>
        <p class="s-muted" role="status" aria-live="polite">Showing {{ shown.length }} of {{ content.topics.length }} late effects with a guideline, and {{ pending.length }} pending.</p>
        <p v-if="!systems.length" class="s-note">Nothing matches. Clear the search or the filter.</p>
        <div class="s-grid systems">
          <section v-for="s in systems" :key="s.id" class="s-system">
            <div class="s-icon" :class="`tone-${s.tone}`"><i class="fas" :class="s.icon" aria-hidden="true"></i></div>
            <div class="flex-grow-1" style="min-width: 0">
              <h3>{{ s.name }}</h3>
              <ul class="s-list">
                <li v-for="t in s.topics" :key="t.id" data-kind="topic">
                  <RouterLink :to="{ name: 'surv-topic', params: { topic: t.id } }">{{ t.name }}</RouterLink><template v-if="underReview(t)"><span aria-hidden="true">*</span><span class="visually-hidden"> (currently under content panel review)</span></template>
                  <span v-if="t.filters.includes('any')" class="d-block s-small s-muted">applies to all survivors</span>
                </li>
                <li v-for="t in s.during" :key="t.id" data-kind="during">
                  <a :href="t.url" target="_blank" rel="noopener">{{ t.name }}<i class="fas fa-external-link-alt ms-1 s-small" aria-hidden="true"></i><span class="visually-hidden"> (IGHG website, opens in a new tab)</span></a>
                  <span class="d-block s-small s-muted">{{ t.note }}</span>
                </li>
                <li v-for="t in s.pending" :key="t.id" class="s-muted" data-kind="pending">
                  {{ t.name }}<span aria-hidden="true">**</span><span class="visually-hidden"> (pending finalized recommendations)</span>
                </li>
              </ul>
            </div>
          </section>
        </div>
        <p class="s-small s-muted mt-3">*Currently under content panel review<br />**Pending finalized recommendations</p>
      </div>

      <aside class="begin s-card" :aria-labelledby="`${uid}-begin`">
        <h2 :id="`${uid}-begin`" class="s-band">Unsure where to begin?</h2>
        <div class="d-flex flex-column gap-2">
          <RouterLink class="btn btn-primary" :to="{ name: 'surv-generator' }">Use the care plan generator</RouterLink>
          <RouterLink class="btn btn-outline-primary" :to="{ name: 'surv-learn', params: { slug: 'what' } }">Learn about survivorship care</RouterLink>
        </div>
      </aside>
    </div>
  </div>
</template>

<style scoped>
.layout { display: grid; grid-template-columns: minmax(0, 1fr); gap: 0 1.5rem; align-items: start; margin-top: 1rem; }
.list { min-width: 0; margin-bottom: 1.5rem; }
@media (min-width: 992px) {
  .layout { grid-template-columns: minmax(0, 1fr) 20rem; grid-template-rows: auto 1fr; }
  .list { grid-column: 1; grid-row: 1 / span 2; }
  .filter { grid-column: 2; grid-row: 1; }
  .begin { grid-column: 2; grid-row: 2; }
}
.systems { align-items: stretch; }
.systems .s-system { margin: 0; }
.systems .s-icon { width: 2.5rem; height: 2.5rem; font-size: 1.1rem; }
.info { font-size: 1.25rem; min-width: 2rem; text-align: center; }
.group { border: 1px solid var(--s-line); border-radius: .25rem; padding: 0 .75rem; margin-bottom: .5rem; }
.group summary { display: flex; justify-content: space-between; align-items: center; gap: .5rem; min-height: 44px; font-weight: 600; cursor: pointer; }
.group summary > span:first-child { margin-right: auto; }
.group summary::after { content: '\25BE'; }
.group summary::-webkit-details-marker { display: none; }
.group[open] summary::after { content: '\25B4'; }
</style>
