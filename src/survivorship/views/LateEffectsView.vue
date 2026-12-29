<script setup>
import { computed, onBeforeUnmount, onMounted, ref, useId, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import AppCrumbs from '../components/AppCrumbs.vue'
import ModuleNav from '../components/ModuleNav.vue'
import BasisTag from '../components/BasisTag.vue'
import { useSurvivorship } from '../context.js'
import { stay } from '../address.js'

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
  stay(router, { query: { ...route.query, f: list.length ? list.join(',') : undefined } })
}
const toggle = (token, on) => setFilter(on ? [...ticked.value, token] : ticked.value.filter((t) => t !== token))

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

const search = ref(String(route.query.q || ''))
/* The search word is kept in the address, as the filters are, so that a reload or Back gives the same list */
const keepSearch = () => stay(router, { query: { ...route.query, q: search.value.trim() || undefined } })
watch(() => route.query.q, (v) => { if (String(v || '').trim() !== search.value.trim()) search.value = String(v || '') })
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
/* The words for a test say how firm the advice is and whether it applies to everybody at risk, so that a short
   table cannot read as "test everybody". Each wording of the guideline keeps its own name. */
function testsOf(topic) {
  const named = (x) => x.testName || content.testById[x.test].name
  /* Does a rule of this list apply to a risk group: by naming it, by having the group's own condition, or to all? */
  const reaches = (x, group) => !x.when || x.when.always || x.when.tier?.includes(group.id) || JSON.stringify(x.when) === JSON.stringify(group.when)
  const everyGroup = (list) => topic.risk.every((group) => list.some((x) => reaches(x, group)))
  const some = 'only after some exposures or in some risk groups'
  return [...new Set(topic.surveillance.map(named))].map((name) => {
    const all = topic.surveillance.filter((x) => named(x) === name)
    const firm = all.filter((x) => !x.schedule.none && !x.schedule.shared && !x.schedule.context && !x.schedule.onModifier)
    const shared = all.filter((x) => x.schedule.shared)
    if (firm.length) return everyGroup(firm) ? name : `${name} (${some}${shared.length ? '; otherwise it may be a shared decision' : ''})`
    if (shared.length) return everyGroup(shared) ? `${name} (shared decision)` : `${name} (shared decision, ${some})`
    if (all.some((x) => x.schedule.context || x.schedule.onModifier)) return `${name} (only in specific circumstances)`
    return `${name}: not routinely recommended`
  })
}
const basesOf = (topic) => [...new Set(topic.surveillance.map((x) => x.basis))]
/* A short search word and an organ system can arrive in the address, from the landing page */
const system = computed(() => content.systems.find((s) => s.id === route.query.system))
const listed = computed(() => (system.value ? systems.value.filter((s) => s.id === system.value.id) : systems.value))
const totals = computed(() => (system.value ? { shown: listed.value.reduce((n, s) => n + s.topics.length, 0), pending: listed.value.reduce((n, s) => n + s.pending.length, 0) } : { shown: shown.value.length, pending: pending.value.length }))
const labelOf = Object.fromEntries(groups.flatMap((g) => g.options.map((o) => [o.token, g.id === 'site' ? `Radiation: ${o.label}` : o.label])))
const drawer = ref(false)
const bar = ref(null)
/* One list of choices is open at a time, and a press elsewhere or Escape closes it */
function closeMenus(except) { bar.value?.querySelectorAll('details[open]').forEach((d) => { if (d !== except) d.open = false }) }
function escape(e) { const menu = e.target.closest('details'); if (menu?.open) { menu.open = false; menu.querySelector('summary').focus() } }
const outside = (e) => closeMenus(e.target.closest?.('details'))
onMounted(() => document.addEventListener('click', outside))
onBeforeUnmount(() => document.removeEventListener('click', outside))
function clearAll() {
  search.value = ''
  stay(router, { query: { ...route.query, f: undefined, q: undefined, system: undefined } })
}
const dropSystem = () => stay(router, { query: { ...route.query, system: undefined } })
</script>

<template>
  <div class="ag-surv container">
    <ModuleNav />
    <h1>Late effects guidelines</h1>
    <AppCrumbs current="Late effects" />
    <p class="s-lead">Problems that can follow cancer treatment, with the advice on who to check and how often.</p>

    <div class="s-card filters">
      <div class="d-flex flex-wrap align-items-end gap-2">
        <div class="search"><label class="form-label" :for="`${uid}-search`">Search by name</label><input :id="`${uid}-search`" v-model="search" type="search" class="form-control" autocomplete="off" @input="keepSearch" /></div>
        <button type="button" class="btn btn-outline-primary toggle" :aria-expanded="drawer" :aria-controls="`${uid}-bar`" @click="drawer = !drawer"><i class="fas fa-sliders-h me-1" aria-hidden="true"></i>Filters<template v-if="ticked.length"> ({{ ticked.length }})</template></button>
        <div :id="`${uid}-bar`" ref="bar" class="bar" :class="{ shut: !drawer }" @keydown.esc="escape">
          <details v-for="g in groups" :key="g.id" class="menu" @toggle="$event.target.open && closeMenus($event.target)">
            <summary><span>{{ g.title }}<template v-if="groupCount(g)"> ({{ groupCount(g).ticked }})</template></span></summary>
            <fieldset class="panel mb-0">
              <legend class="visually-hidden">{{ g.title }}</legend>
              <p v-if="groupCount(g)" class="s-small s-muted mb-1">{{ groupCount(g).ticked }} ticked, {{ groupCount(g).matches }} {{ groupCount(g).matches === 1 ? 'match' : 'matches' }}</p>
              <div v-for="o in g.options" :key="o.token" class="form-check">
                <input :id="`${uid}-${o.token}`" class="form-check-input" type="checkbox" :value="o.token" :checked="ticked.includes(o.token)" @change="toggle(o.token, $event.target.checked)" />
                <label class="form-check-label" :for="`${uid}-${o.token}`">{{ o.label }}</label>
              </div>
            </fieldset>
          </details>
          <button type="button" class="btn btn-link info" :aria-expanded="help" :aria-controls="`${uid}-help`" aria-label="How the filter works" @click="help = !help"><i class="fas fa-info-circle" aria-hidden="true"></i></button>
        </div>
      </div>
      <div v-show="help" :id="`${uid}-help`" class="s-note s-small mt-2 mb-0">
        <p>Tick the treatments a survivor had. A late effect is listed if it matches any one of them. Effects that apply to all survivors stay listed.</p>
        <p>The filter does not use doses, age or sex. For a personal schedule, use the care plan generator.</p>
      </div>
      <div v-if="ticked.length || search || system" class="chips">
        <button v-if="system" type="button" class="s-chip" @click="dropSystem">{{ system.name }} <i class="fas fa-times" aria-hidden="true"></i><span class="visually-hidden">: remove this filter</span></button>
        <button v-for="t in ticked" :key="t" type="button" class="s-chip" @click="toggle(t, false)">{{ labelOf[t] }} <i class="fas fa-times" aria-hidden="true"></i><span class="visually-hidden">: remove this filter</span></button>
        <button type="button" class="btn btn-link" @click="clearAll">Clear all</button>
      </div>
    </div>

    <div class="list s-card">
      <h2 class="s-band">Survivorship</h2>
      <p class="s-small s-muted" role="status" aria-live="polite">Showing {{ totals.shown }} of {{ content.topics.length }} late effects with a guideline, and {{ totals.pending }} pending.</p>
      <div v-if="!listed.length" class="s-note"><p>Nothing matches. Clear the search or the filter.</p><button type="button" class="btn btn-outline-primary" @click="clearAll">Clear the filter</button></div>
      <template v-if="listed.length">
        <p class="s-note warn s-small">A summary, not yet checked by the content panel. Which tests are needed, and how often, depends on dose, age and risk group: open the late effect before you decide.</p>
        <table class="s-table s-stack effects">
          <thead><tr><th scope="col" class="what">Late effect</th><th scope="col" class="risk">Risk factors</th><th scope="col">Tests and checks</th><th scope="col" class="from">Source</th></tr></thead>
          <tbody v-for="s in listed" :key="s.id">
            <tr class="s-group"><th colspan="4" scope="colgroup">{{ s.name }}</th></tr>
            <tr v-for="t in s.topics" :key="t.id">
              <th scope="row" data-kind="topic">
                <RouterLink :to="{ name: 'surv-topic', params: { topic: t.id } }"><template v-if="underReview(t)"><span aria-hidden="true">*</span></template>{{ t.name }}</RouterLink><span v-if="underReview(t)" class="visually-hidden"> (currently under content panel review)</span>
                <span v-if="t.filters.includes('any')" class="d-block s-small s-muted">Applies to all survivors</span>
              </th>
              <td data-label="Risk factors"><ul class="list-unstyled mb-0"><li v-for="r in t.riskFactors" :key="r.text">{{ r.text }}</li></ul></td>
              <td data-label="Tests and checks"><ul class="list-unstyled mb-0"><li v-for="x in testsOf(t)" :key="x">{{ x }}</li></ul></td>
              <td data-label="Source"><BasisTag v-for="b in basesOf(t)" :key="b" :basis="b" class="me-1" /></td>
            </tr>
            <tr v-for="t in s.during" :key="t.id">
              <th scope="row" data-kind="during">
                <a :href="t.url" target="_blank" rel="noopener">{{ t.name }}<i class="fas fa-external-link-alt ms-1 s-small" aria-hidden="true"></i><span class="visually-hidden"> (IGHG website, opens in a new tab)</span></a>
                <span class="d-block s-small s-muted">{{ t.note }}</span>
              </th>
              <td colspan="2">Not a late effect: IGHG advice for use during treatment, on its website.</td><td data-label="Source"><span class="s-tag ighg">IGHG</span></td>
            </tr>
            <tr v-for="t in s.pending" :key="t.id" class="off">
              <th scope="row" data-kind="pending"><span aria-hidden="true">**</span>{{ t.name }}<span class="visually-hidden"> (pending finalized recommendations)</span></th>
              <td data-label="Risk factors">{{ t.why }}</td><td data-label="Tests and checks">{{ t.note }}</td><td data-label="Source"><span class="s-muted">{{ /ARIA/.test(t.note) ? 'ARIA guideline (in the note); IGHG awaited' : 'IGHG awaited' }}</span></td>
            </tr>
          </tbody>
        </table>
      </template>
      <p class="disclaimer">*Currently under content panel review <span>**Pending finalized recommendations</span></p>
    </div>

    <aside class="s-card" :aria-labelledby="`${uid}-begin`">
      <h2 :id="`${uid}-begin`" class="s-band">Unsure where to begin?</h2>
      <div class="d-flex flex-wrap gap-2">
        <RouterLink class="btn btn-primary" :to="{ name: 'surv-generator' }">Use the care plan generator</RouterLink>
        <RouterLink class="btn btn-outline-primary" :to="{ name: 'surv-learn', params: { slug: 'what' } }">Learn about survivorship care</RouterLink>
      </div>
    </aside>
  </div>
</template>

<style scoped>
.filters { padding: .85rem 1.25rem; } .search { flex: 1 1 14rem; max-width: 22rem; } .bar { display: flex; flex-wrap: wrap; gap: .5rem; align-items: center; }
.toggle { display: none; }
.menu { position: relative; } .bar, .menu, .panel .form-check-label { min-width: 0; } .panel { overflow-wrap: anywhere; }
@media (min-width: 768px) { .menu:nth-of-type(n+3) .panel { left: auto; right: 0; } }
.menu summary { display: flex; align-items: center; justify-content: space-between; gap: .75rem; min-height: 44px; padding: 0 .75rem; border: 1px solid var(--s-line); border-radius: .35rem; background: #fff; font-weight: 600; cursor: pointer; list-style: none; }
.menu summary::after { content: '\25BE'; } .menu summary::-webkit-details-marker { display: none; } .menu[open] summary::after { content: '\25B4'; }
.menu .panel { position: absolute; z-index: 1020; top: calc(100% + .25rem); left: 0; width: min(20rem, 80vw); max-height: 60vh; overflow-y: auto; background: #fff; border: 1px solid var(--s-line); border-radius: .35rem; box-shadow: 0 .4rem .9rem #0003; padding: .75rem; }
.chips { display: flex; flex-wrap: wrap; align-items: center; gap: .5rem; margin-top: .75rem; }
.list { margin-bottom: 1rem; }
.effects .what { width: 18%; } .effects .risk { width: 34%; } .effects .from { width: 14%; } @media (max-width: 991.98px) { .effects th, .effects td { overflow-wrap: break-word; } .effects .s-tag { white-space: normal; } .effects .from { width: 18%; } } .effects li + li { margin-top: .15rem; } .effects .off th, .effects .off td { color: #6c757d; }
.disclaimer { font-size: .9rem; border-top: 1px solid #dee2e6; margin: 1.5rem 0 0; padding-top: .75rem; font-style: italic; } .disclaimer span { border-left: 1px solid #ced4da; margin-left: 10px; padding-left: 10px; }
.info { font-size: 1.2rem; min-width: 44px; min-height: 44px; text-align: center; }
@media (max-width: 767.98px) {
  .toggle { display: inline-block; min-height: 44px; } .bar.shut { display: none; } .bar { flex: 1 1 100%; flex-direction: column; align-items: stretch; }
  .menu .panel { position: static; width: auto; max-height: 40vh; margin-top: .25rem; box-shadow: none; } .search { flex: 1 1 9rem; max-width: none; } .filters { padding: .6rem .75rem; } .disclaimer span { display: block; border: 0; margin: .35rem 0 0; padding: 0; } .list { padding-top: .75rem; } .list .s-band { position: absolute; width: 1px; height: 1px; min-height: 0; margin: -1px; padding: 0; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
}
</style>
