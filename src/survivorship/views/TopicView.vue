<script setup>
import { computed, useId } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import AnthracyclineCalculator from '../components/AnthracyclineCalculator.vue'
import AppCrumbs from '../components/AppCrumbs.vue'
import BasisTag from '../components/BasisTag.vue'
import CommentLink from '../components/CommentLink.vue'
import DoseTable from '../components/DoseTable.vue'
import StratumDots from '../components/StratumDots.vue'
import { useSurvivorship, STRENGTH } from '../context.js'
import { planCode, planRoute, stay, useTopOfPage } from '../address.js'
import { describe, modality } from '../engine/schedule.js'
import { ORGANS } from '../engine/rules.js'

const { content } = useSurvivorship()
const route = useRoute()
const router = useRouter()
const uid = useId()

const id = computed(() => String(route.params.topic || ''))
const topic = computed(() => (Object.hasOwn(content.topicById, id.value) ? content.topicById[id.value] : null))
const pending = computed(() => content.pending.topics.find((t) => t.id === id.value))
const during = computed(() => content.pending.duringTreatment?.find((t) => t.id === id.value))
const name = computed(() => (topic.value || pending.value || during.value)?.name || 'Topic not found')

const TABS = [
  { id: 'background', label: 'Background', icon: 'fa-stethoscope' },
  { id: 'risk', label: 'Risk Factors', icon: 'fa-exclamation-triangle' },
  { id: 'surveillance', label: 'Surveillance', icon: 'fa-calendar-check' },
  { id: 'actions', label: 'Recommended Actions', icon: 'fa-prescription-bottle-alt' },
  { id: 'considerations', label: 'Additional Considerations', icon: 'fa-user-nurse' },
  { id: 'resources', label: 'Resources', icon: 'fa-hand-holding-medical' }
]
const section = computed(() => (TABS.some((t) => t.id === route.query.section) ? route.query.section : 'background'))
const select = (tab) => stay(router, { query: { ...route.query, section: tab }, hash: route.hash })
const planOpen = computed(() => planCode(route) || String(route.query.plan || ''))
useTopOfPage()

function onKey(event, i) {
  const n = TABS.length
  const to = { ArrowRight: (i + 1) % n, ArrowLeft: (i + n - 1) % n, Home: 0, End: n - 1 }[event.key]
  if (to === undefined) return
  event.preventDefault()
  select(TABS[to].id)
  event.currentTarget.parentElement.children[to].focus()
}

const current = computed(() => TABS.find((t) => t.id === section.value))
/** The headings of the open section; choosing one scrolls to it. */
const outline = computed(() => {
  const t = topic.value
  if (!t) return []
  return {
    background: ['Summary', 'Risk groups'],
    risk: ['Who is at risk', ...(t.id === 'cardiomyopathy' ? ['Dose calculator'] : [])],
    surveillance: [...items.value.map((i) => i.name + (items.value.filter((x) => x.name === i.name).length > 1 ? `: ${i.who.toLowerCase()}` : '')), ...(byStratum.value.length ? ['By resource stratum'] : []), ...t.tables.map((x) => x.title)],
    actions: ['When something is abnormal'],
    considerations: ['Other advice', ...t.specialPopulations.map((p) => p.name)],
    resources: ['Sources', ...(t.openQuestions?.length ? ['Questions for the review panel'] : [])]
  }[section.value]
})
function jump(n) {
  const heads = [...document.querySelectorAll(`[data-panel="${section.value}"] h3`)]
  const list = section.value === 'surveillance' ? heads : [document.querySelector(`[data-panel="${section.value}"]`), ...heads]
  list[n]?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

const tierIds = (when) => (when.tier ? when.tier : (when.all || when.any || []).flatMap(tierIds))

/** The parts of a rule that are not a risk group, in words. */
function words(when) {
  if (when.all) return when.all.map(words).filter(Boolean).join('; ')
  if (when.any) return when.any.map(words).filter(Boolean).join(' or ')
  if (when.not) return when.not.growing ? 'after growth is complete' : `no ${words(when.not)}`
  if (when.growing !== undefined) return when.growing ? 'while still growing' : 'after growth is complete'
  if (when.sex) return `${when.sex}s`
  if (when.doxEq) return when.gte ? `anthracyclines ${when.gte} mg/m2 or more` : 'any anthracycline'
  if (when.agent) return content.agentById[when.agent].name.toLowerCase()
  if (when.class) return `any ${when.class}`
  if (when.rt) return `radiation reaching the ${ORGANS[when.rt] || when.rt}`
  if (when.site) return `radiation: ${content.siteById[when.site].name.toLowerCase()}`
  if (when.surgery) return content.surgeryById[when.surgery].name.toLowerCase()
  if (when.condition) return content.conditionById[when.condition].name.toLowerCase()
  if (when.hct) return 'stem cell transplant'
  if (when.diagnosis) return when.diagnosis.map((d) => content.diagnosisById[d].name).join(' or ')
  if (when.always) return 'all survivors'
  return ''
}

function who(item) {
  const ids = new Set(tierIds(item.when))
  const tiers = topic.value.risk.filter((t) => ids.has(t.id)).map((t) => t.label)
  const rest = words(item.when)
  if (!tiers.length) return rest
  return rest ? `${tiers.join('; ')} (only: ${rest})` : tiers.join('; ')
}

const years = (n) => (n === 1 ? '1 year' : `${n} years`)

function howOften(sch) {
  if (sch.onModifier) {
    const when = sch.onModifier.includes('pregnant') ? 'When pregnant or planning a pregnancy' : 'When there is a question about fertility'
    return sch.context ? `${when}, as clinically indicated` : when
  }
  if (sch.context) return 'As clinically indicated'
  if (sch.bands) return capital(sch.bands.map((b) => `${describe(b).toLowerCase()} ${b.toAge ? `before age ${b.toAge}` : 'after that'}`).join(', '))
  const also = sch.alsoYearsAfterDx ? `; also ${years(sch.alsoYearsAfterDx)} after diagnosis` : ''
  return describe(sch) + also
}

function starts(item) {
  const s = item.start
  if (!s) return ''
  const parts = []
  if (s.yearsAfterEot !== undefined) parts.push(s.yearsAfterEot ? `${years(s.yearsAfterEot)} after the end of treatment` : 'at the end of treatment')
  if (s.yearsAfterRt !== undefined) parts.push(`${years(s.yearsAfterRt)} after radiation`)
  if (s.minAge !== undefined) parts.push(`at age ${s.minAge}`)
  if (s.ltfuEntry) parts.push('on entry to long-term follow-up (about 2 years after treatment)')
  return parts.join(' or ') + (parts.length > 1 ? ', whichever is later' : '')
}

function ends(item) {
  const e = item.end
  if (e) {
    const at = e.afterAge !== undefined ? `at age ${e.afterAge}` : `${years(e.yearsAfterDx)} after diagnosis`
    return e.then === 'shared' ? `${at}; after that, a shared decision` : at
  }
  const s = item.schedule
  return s.everyYears || s.everyMonths || s.everyVisit || s.bands ? 'no stop age given' : ''
}

const capital = (text) => text.charAt(0).toUpperCase() + text.slice(1)

const items = computed(() => (topic.value?.surveillance || []).map((i) => ({
  ...i,
  name: content.testById[i.test].name,
  who: capital(who(i)),
  often: howOften(i.schedule),
  starts: capital(starts(i)),
  ends: capital(ends(i))
})))

const levels = content.strata.levels
const byStratum = computed(() => {
  const ids = new Set(items.value.filter((i) => i.strength !== 'notRecommended').map((i) => i.test))
  return [...ids].map((t) => content.testById[t]).filter((t) => t.modalities).map((test) => ({
    test,
    cells: levels.map((l) => ({ level: l.id, ...modality(test, { stratum: l.id }, 0, content) })),
    notes: test.modalities.filter((m) => m.note)
  }))
})

const pages = computed(() => {
  const [a, b] = topic.value.source.pages || []
  if (!a) return ''
  return !b || a === b ? `page ${a}` : `pages ${a} to ${b}`
})
const pdfLink = computed(() => `${topic.value.source.pdf}${topic.value.source.pages?.length ? `#page=${topic.value.source.pages[0]}` : ''}`)
</script>

<template>
  <div class="ag-surv container">
    <AppCrumbs :trail="[{ label: 'Late effects', to: { name: 'surv-late-effects' } }]" :current="name" />
    <p v-if="planOpen" class="no-print">
      <RouterLink :to="planRoute(planOpen, { tab: 'risks' })"><i class="fas fa-arrow-left me-1" aria-hidden="true"></i>Back to the care plan</RouterLink>
    </p>

    <article v-if="topic" :key="topic.id">
      <h1 class="s-topic">{{ topic.name }}</h1><span class="badge" style="background:#4b7a2b">{{ topic.source.org }} {{ topic.source.year }}</span>
      <p class="s-muted mb-2">
        {{ topic.ariaStatus }}<template v-if="!topic.reviewed">. <strong>Not yet reviewed for ARIA</strong></template>.
      </p>

      <div class="s-steps no-print" role="tablist" :aria-label="`${topic.name} sections`">
        <button v-for="(t, i) in TABS" :id="`${uid}-tab-${t.id}`" :key="t.id" type="button" role="tab" :aria-selected="section === t.id" :aria-controls="`${uid}-panel-${t.id}`" :tabindex="section === t.id ? 0 : -1" @click="select(t.id)" @keydown="onKey($event, i)"><i class="fas" :class="t.icon" aria-hidden="true"></i> {{ t.label }}</button>
      </div>

      <div class="s-side">
      <nav class="s-dark" :aria-label="`On this page: ${current.label}`">
        <h2 class="s-dark-head">{{ current.label }}</h2>
        <ul class="list-unstyled mb-0"><li v-for="(x, n) in outline" :key="x"><button type="button" class="btn btn-link jump" @click="jump(n)">{{ x }}</button></li></ul>
      </nav>
      <div>
      <section v-for="t in TABS" :id="`${uid}-panel-${t.id}`" :key="t.id" role="tabpanel" tabindex="0" class="panel s-card" :class="{ off: section !== t.id }" :aria-labelledby="`${uid}-tab-${t.id}`" :data-panel="t.id">
        <h2>{{ t.label }}</h2>

        <template v-if="t.id === 'background'">
          <p class="s-lead">{{ topic.summary }}</p>
          <h3>Risk groups</h3>
          <ul class="s-list"><li v-for="r in topic.risk" :key="r.id">{{ r.label }}</li></ul>
        </template>

        <template v-else-if="t.id === 'risk'">
          <ul class="s-list mb-3">
            <li v-for="r in topic.riskFactors" :key="r.text">{{ r.text }} <span class="s-small s-muted">(Evidence: {{ r.evidence }})</span></li>
          </ul>
          <AnthracyclineCalculator v-if="topic.id === 'cardiomyopathy'" heading="h3" />
        </template>

        <template v-else-if="t.id === 'surveillance'">
          <div v-for="(i, n) in items" :key="n" class="rec">
            <div class="d-flex flex-wrap justify-content-between gap-2"><h3>{{ i.name }}</h3><span><BasisTag :basis="i.basis" /></span></div>
            <p>{{ i.text }}</p>
            <dl class="facts">
              <dt>Applies to</dt><dd>{{ i.who }}</dd>
              <dt>How often</dt><dd>{{ i.often }}</dd>
              <template v-if="i.starts"><dt>Starts</dt><dd>{{ i.starts }}</dd></template>
              <template v-if="i.ends"><dt>Ends</dt><dd>{{ i.ends }}</dd></template>
              <template v-if="i.beforeStart"><dt>Before then</dt><dd>{{ i.beforeStart }}</dd></template>
              <dt>Strength</dt><dd>{{ STRENGTH[i.strength] }}</dd>
              <template v-if="i.evidence"><dt>Evidence</dt><dd>{{ i.evidence }}</dd></template>
            </dl>
          </div>

          <template v-if="byStratum.length">
            <h3>By resource stratum</h3>
            <p class="s-note warn">{{ content.strata.note }}</p>
            <div class="s-scroll s-swipe mb-2" tabindex="0" role="region" aria-label="Tests by resource stratum">
              <table class="s-table strata">
                <thead>
                  <tr>
                    <th scope="col">Recommended test</th>
                    <th v-for="l in levels" :key="l.id" scope="col">{{ l.name }} <StratumDots :level="l.id" class="dots" /></th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="row in byStratum" :key="row.test.id">
                    <th scope="row">{{ row.test.name }}</th>
                    <td v-for="c in row.cells" :key="c.level">
                      <template v-if="c.name">{{ c.name }}<br /><BasisTag :basis="c.basis" /></template>
                      <template v-else>No option listed</template>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            <template v-for="row in byStratum" :key="row.test.id">
              <ul v-if="row.notes.length" class="s-list s-small mb-3">
                <li v-for="m in row.notes" :key="m.name"><strong>{{ m.name }}:</strong> {{ m.note }}</li>
              </ul>
            </template>
          </template>

          <DoseTable v-for="table in topic.tables" :key="table.title" :table="table" />
        </template>

        <template v-else-if="t.id === 'actions'">
          <ul v-if="topic.actions.length" class="s-list"><li v-for="a in topic.actions" :key="a">{{ a }}</li></ul>
          <p v-else class="s-muted">No actions are listed.</p>
        </template>

        <template v-else-if="t.id === 'considerations'">
          <ul v-if="topic.considerations.length" class="s-list mb-3"><li v-for="a in topic.considerations" :key="a">{{ a }}</li></ul>
          <template v-for="p in topic.specialPopulations" :key="p.name"><h3>{{ p.name }}</h3><p>{{ p.text }}</p></template>
          <p v-if="!topic.considerations.length && !topic.specialPopulations?.length" class="s-muted">Nothing more is listed.</p>
        </template>

        <template v-else>
          <ul class="s-list mb-3">
            <li>Citation: {{ topic.source.citation }}</li>
            <li v-if="topic.source.url"><a :href="topic.source.url" target="_blank" rel="noopener">{{ topic.source.org === 'IGHG' ? 'IGHG topic page' : 'ARIA Library' }}</a></li>
            <li v-if="topic.source.pdf"><a :href="pdfLink" target="_blank" rel="noopener">{{ topic.source.document }} (PDF<template v-if="pages">, {{ pages }}</template>)</a></li>
          </ul>
          <template v-if="topic.openQuestions?.length">
            <h3>Questions for the review panel</h3>
            <ul class="s-list mb-3"><li v-for="q in topic.openQuestions" :key="q">{{ q }}</li></ul>
          </template>
          <CommentLink :id="`late-effects/${topic.id}`" />
        </template>
      </section>
      </div>
      </div>
    </article>

    <article v-else-if="pending">
      <h1>{{ pending.name }}</h1>
      <p class="s-muted">Pending finalized recommendations</p>
      <p class="s-note">{{ pending.note }}</p>
      <p v-if="pending.why">May matter after: {{ pending.why.charAt(0).toLowerCase() + pending.why.slice(1) }}.</p>
      <RouterLink :to="{ name: 'surv-late-effects' }">See all late effects</RouterLink>
    </article>

    <article v-else-if="during">
      <h1>{{ during.name }}</h1>
      <p class="s-note">{{ during.note }}</p>
      <p><a :href="during.url" target="_blank" rel="noopener">Read it on the IGHG site</a></p>
      <RouterLink :to="{ name: 'surv-late-effects' }">See all late effects</RouterLink>
    </article>

    <div v-else>
      <h1>Topic not found</h1>
      <p>There is no late effect with this address.</p>
      <RouterLink :to="{ name: 'surv-late-effects' }">See all late effects</RouterLink>
    </div>
  </div>
</template>

<style scoped>
.panel.off { display: none; } .panel { padding: 1.5rem; } .jump { color: #fff; font-weight: 400; text-decoration: none; padding: .3rem 0; min-height: 32px; } .jump:hover { text-decoration: underline; } .rec { border-bottom: 1px solid #ced4da; padding: 0 0 1rem; margin-bottom: 1rem; }
/* Keeps the screen-reader text in table cells inside the scrolling box */
.s-scroll { position: relative; }
.facts { display: grid; grid-template-columns: max-content minmax(0, 1fr); gap: .15rem 1rem; margin: 0; }
.facts dd { margin: 0; }
.strata { min-width: 44rem; }
.dots { color: inherit; display: block; }
@media screen { .panel > h2 { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; } }
@media (max-width: 575px) { .facts { grid-template-columns: minmax(0, 1fr); } .facts dd { margin-bottom: .4rem; } }
@media print { nav.s-dark { display: none; } .panel.off { display: block; } .strata { min-width: 0; font-size: .8rem; } }
</style>
