<script setup>
import { computed, reactive, ref } from 'vue'
import { useSurvivorship, STATUS } from '../../context.js'
import { AGE_BANDS, bandLabel } from '../../engine/plan.js'
import { ageIn, followUpYear, modality, testName } from '../../engine/schedule.js'
import YearStepper from '../YearStepper.vue'
import StatusPill from '../StatusPill.vue'
import StratumDots from '../StratumDots.vue'
import YearDone from '../YearDone.vue'
const props = defineProps({ plan: { type: Object, required: true }, year: { type: Number, required: true } })
const emit = defineEmits(['year', 'update', 'modality', 'open'])
const { content } = useSurvivorship()
const sort = ref('system')
const only = ref('')
const h = computed(() => props.plan.history)
const years = computed(() => [props.year - 1, props.year, props.year + 1].filter((y) => y >= h.value.start))
const bands = computed(() => AGE_BANDS.filter(([, to]) => to === null || to >= (ageIn(h.value, h.value.start) ?? 0)))
const provider = (row) => h.value.providers[row.test.id] || row.test.provider
const often = (row) => { for (let y = props.year; y < props.year + 12; y++) { const c = row.cell(y); if (c.every) return c.every } return { context: 60, shared: 61, unknown: 62, not: 70 }[row.cell(props.year).status] ?? 50 }
const oftenName = (n) => (n < 1 ? 'More than once a year' : n === 1 ? 'Every year' : n <= 5 ? 'Every 2 to 5 years' : n < 60 ? 'Once or at set ages' : n === 60 ? 'If clinically indicated' : n === 61 ? 'Shared decision' : n === 62 ? 'Needs more history' : 'Not routinely recommended')
const reason = (row) => [...new Set(props.plan.reasonsFor(row).flatMap((a) => a.because))].join('; ')
function allGroups(rows = props.plan.rows) {
  const by = (list, key, name) => list.map((x) => ({ id: x.id, name: name(x), rows: rows.filter((r) => key(r) === x.id) })).filter((g) => g.rows.length)
  if (sort.value === 'provider') return by(content.providers, provider, (p) => p.name)
  if (sort.value === 'frequency') { const seen = [...new Set(rows.map((r) => oftenName(often(r))))]; return seen.map((n) => ({ id: n, name: n, at: Math.min(...rows.filter((r) => oftenName(often(r)) === n).map(often)), rows: rows.filter((r) => oftenName(often(r)) === n) })).sort((a, b) => a.at - b.at) }
  const list = by(content.systems, (r) => r.system, (s) => s.name)
  return [...list.filter((g) => g.id === 'general'), ...list.filter((g) => g.id !== 'general')]
}
/* Paper shows the same tests as the screen, also when the key filters them */
const groups = computed(() => allGroups(props.plan.rows.filter((r) => !only.value || six.value.some((y) => r.cell(y).status === only.value))))
const via = (row) => modality(row.test, h.value, props.year, content)
const setLast = (row, v) => emit('update', (x) => { if (v === null) delete x.lastDone[row.test.id]; else x.lastDone[row.test.id] = v })

/* On screen: six years side by side, the years after them in words, and one line per test */
const six = computed(() => Array.from({ length: 6 }, (_, i) => props.year + i))
const undecided = (row) => six.value.every((y) => row.cell(y).status === 'unknown')
const openQuestions = computed(() => props.plan.rows.filter(undecided))
const showUndecided = ref(false)
const screenGroups = computed(() => {
  const keep = (row) => (only.value ? six.value.some((y) => row.cell(y).status === only.value) : showUndecided.value || !undecided(row))
  return allGroups().map((g) => ({ ...g, rows: g.rows.filter(keep) })).filter((g) => g.rows.length)
})
/* Age by age, so that a range never runs past the last year a test is advised */
function later(row) {
  if (!h.value.yob) return []
  const first = testName(row, row.cell(props.year))
  const out = []
  const after = ageIn(h.value, props.year + 5) + 1
  // Far enough for the oldest survivor too: where the looking stops is not where the advice stops
  const until = Math.max(100, after + 30)
  for (let age = after; age <= until; age++) {
    const cell = row.cell(h.value.yob + age)
    if (!cell.label) continue
    const name = testName(row, cell)
    const text = name === first ? cell.label : `${cell.label} (${name})`
    const before = out[out.length - 1]
    if (before && before.text === text && before.to === age - 1) before.to = age
    else out.push({ from: age, to: age, text })
  }
  if (out.length && out[out.length - 1].to === until) out[out.length - 1].to = null
  return out
}
/* A panel that grows later, such as LH added to testosterone, is named with the year it starts */
function renamed(row) {
  const first = testName(row, row.cell(props.year))
  const year = six.value.find((y) => row.cell(y).status === 'due' && testName(row, row.cell(y)) !== first)
  return year ? `From ${year}: ${testName(row, row.cell(year))}` : ''
}
const ages = (s) => (s.to === null ? `From age ${s.from}` : s.from === s.to ? `Age ${s.from}` : `Age ${s.from} to ${s.to}`)
const open = reactive({})
const checks = (row, y) => (row.cell(y).status === 'due' && row.cell(y).check?.length ? row.cell(y).check : null)
</script>
<template>
  <section>
    <div class="bar no-print">
      <div><label class="form-label" for="sort">Sort by</label><select id="sort" v-model="sort" class="form-select"><option value="system">Organ system</option><option value="frequency">Frequency</option><option value="provider">Who coordinates it</option></select></div>
      <div class="legend" role="group" aria-label="Show only one kind"><span class="s-small s-muted">Key. Select one to filter:</span><button v-for="(s, id) in STATUS" :key="id" type="button" class="key" :aria-pressed="only === id" @click="only = only === id ? '' : id"><StatusPill :status="id" /></button></div>
    </div>
    <div class="stepcard no-print"><YearStepper compact :history="h" :year="year" @change="(y) => emit('year', y)" /></div>
    <div v-if="openQuestions.length && !only" class="s-note warn no-print">
      <p class="mb-1"><strong>{{ openQuestions.length }} {{ openQuestions.length === 1 ? 'test depends' : 'tests depend' }} on a missing answer:</strong> {{ [...new Set(openQuestions.flatMap((r) => r.cell(year).check || []))].join('; ') }}.</p>
      <p class="s-small mb-2">{{ openQuestions.map((r) => testName(r, r.cell(year))).join(' · ') }}</p>
      <button type="button" class="s-toggle" :aria-expanded="showUndecided" @click="showUndecided = !showUndecided">{{ showUndecided ? 'Take out of the table' : 'Show in the table' }}</button>
    </div>

    <p class="s-small s-muted no-print swipe mb-1">Scroll the table sideways for later years <i class="fas fa-long-arrow-alt-right" aria-hidden="true"></i></p>
    <div class="s-scroll wide no-print" tabindex="0" role="region" aria-label="Surveillance table">
      <table class="s-table screen">
        <thead><tr><th scope="col" class="test">Test</th><th v-for="y in six" :key="y" scope="col" class="yr" :class="{ now: y === year }"><template v-if="followUpYear(h, y) !== null">Year {{ followUpYear(h, y) }}<br></template>{{ y }}<template v-if="ageIn(h, y) !== null"><br>age {{ ageIn(h, y) }}</template></th><th scope="col" class="later">Later in life</th><th scope="col">Who coordinates</th></tr></thead>
        <tbody v-for="g in screenGroups" :key="g.id">
          <tr class="s-group"><th colspan="9" scope="colgroup">{{ g.name }}</th></tr>
          <template v-for="row in g.rows" :key="row.test.id">
            <tr :data-test="row.test.id">
              <th scope="row" class="test"><button type="button" class="name" :aria-expanded="Boolean(open[row.test.id])" @click="open[row.test.id] = !open[row.test.id]"><i class="fas" :class="open[row.test.id] ? 'fa-caret-down' : 'fa-caret-right'" aria-hidden="true"></i><span>{{ testName(row, row.cell(year)) }}</span></button><span v-if="renamed(row)" class="d-block fw-normal s-small">{{ renamed(row) }}</span></th>
              <td v-for="y in six" :key="y" class="yr" :class="{ now: y === year }"><template v-if="row.cell(y).status !== 'none' && row.cell(y).status !== 'past'"><span class="s-pill" :class="STATUS[row.cell(y).status].cls" :title="row.cell(y).label"><i class="fas" :class="STATUS[row.cell(y).status].icon" aria-hidden="true"></i><span class="visually-hidden">{{ row.cell(y).label || STATUS[row.cell(y).status].label }}</span></span><span v-if="checks(row, y)" class="d-block s-small" :title="checks(row, y).join('; ')">check history</span></template><span v-else class="s-muted"><span aria-hidden="true">–</span><span class="visually-hidden">Not due</span></span></td>
              <td class="later s-small"><span v-for="s in later(row)" :key="s.from" class="d-block">{{ ages(s) }}: {{ s.text }}</span><span v-if="!h.yob">Year of birth not known</span><span v-else-if="!later(row).length" class="s-muted">Nothing planned</span></td>
              <td class="s-small">{{ content.providers.find((p) => p.id === provider(row))?.name }}</td>
            </tr>
            <tr v-if="open[row.test.id]" class="detail"><td colspan="9">
              <div class="more">
                <div>
                  <button v-if="via(row)" type="button" class="btn btn-link s-small s-tap d-flex" @click="emit('modality', row)"><StratumDots :level="via(row).stratum" /> Stratum {{ via(row).stratum }}: {{ via(row).name }}<template v-if="via(row).basis === 'placeholder'"> (placeholder)</template></button>
                  <span v-if="via(row)?.basis === 'placeholder' && via(row).higher?.length" class="d-block fw-normal s-small mb-1">Recommended: {{ via(row).higher[via(row).higher.length - 1].name }}. Refer if it is not available here</span>
                  <p v-if="reason(row)" class="s-small mb-1">{{ reason(row) }}</p>
                  <p v-if="row.cell(year).check?.length" class="s-small mb-1"><strong>Check history:</strong> {{ row.cell(year).check.join('; ') }}</p>
                  <button v-for="a in plan.reasonsFor(row)" :key="a.topic.id" type="button" class="btn btn-link s-small s-tap me-2" @click="emit('open', a.topic.id)">{{ a.topic.name }}</button>
                </div>
                <div><strong class="s-small">By age</strong><ul class="list-unstyled s-small mb-0"><li v-for="b in bands" :key="b[0]">Age {{ b[1] === null ? 'over 60' : b[0] === 0 ? 'under 20' : `${b[0]} to ${b[1]}` }}: <span v-for="l in bandLabel(row, h, b[0], b[1])" :key="l.label"><template v-if="l.status === 'due'">{{ l.label }}</template><StatusPill v-else :status="l.status" :label="l.label" /> </span></li></ul></div>
                <div class="set"><label class="form-label s-small" :for="`who-${row.test.id}`">Who coordinates</label><select :id="`who-${row.test.id}`" class="form-select form-select-sm mb-2" :value="provider(row)" @change="emit('update', (x) => { x.providers[row.test.id] = $event.target.value })"><option v-for="p in content.providers" :key="p.id" :value="p.id">{{ p.name }}</option></select><label class="form-label s-small" :for="`last-${row.test.id}`">Last done (year)</label><YearDone :id="`last-${row.test.id}`" class="form-control form-control-sm" :value="h.lastDone[row.test.id] ?? null" @save="(v) => setLast(row, v)" /></div>
              </div>
            </td></tr>
          </template>
        </tbody>
      </table>
    </div>
    <p v-if="!screenGroups.length" class="s-note mt-3 no-print">Nothing of this kind in these six years.<template v-if="only"> <button type="button" class="btn btn-link" @click="only = ''">Show every test</button></template></p>

    <!-- Paper keeps the table as it was: the years around this one, then every age band -->
    <p class="d-none d-print-flex flex-wrap gap-2 align-items-center s-small mb-2"><span>Key:</span><StatusPill v-for="(x, id) in STATUS" :key="id" :status="id" /></p>
    <div class="s-scroll d-none d-print-block">
      <table class="s-table paper">
        <thead><tr><th scope="col" class="test">Test</th><th v-for="y in years" :key="y" scope="col" class="yr" :class="{ now: y === year }"><template v-if="followUpYear(h, y) !== null">Year {{ followUpYear(h, y) }}<br></template>{{ y }}<template v-if="ageIn(h, y) !== null"><br>age {{ ageIn(h, y) }}</template></th><th v-for="b in bands" :key="b[0]" scope="col">Age {{ b[1] === null ? 'over 60' : b[0] === 0 ? 'under 20' : `${b[0]} to ${b[1]}` }}</th></tr></thead>
        <tbody v-for="g in groups" :key="g.id">
          <tr class="s-group"><th :colspan="1 + years.length + bands.length" scope="colgroup">{{ g.name }}</th></tr>
          <tr v-for="row in g.rows" :key="row.test.id">
            <th scope="row" class="test">{{ testName(row, row.cell(year)) }}
              <span v-if="via(row)" class="d-block s-small"><StratumDots :level="via(row).stratum" /> Stratum {{ via(row).stratum }}: {{ via(row).name }}<template v-if="via(row).basis === 'placeholder'"> (placeholder)</template></span>
              <span v-if="via(row)?.basis === 'placeholder' && via(row).higher?.length" class="d-block fw-normal s-small">Recommended: {{ via(row).higher[via(row).higher.length - 1].name }}. Refer if it is not available here</span>
              <span v-if="reason(row)" class="d-block fw-normal s-small s-muted">{{ reason(row) }}</span>
            </th>
            <td v-for="y in years" :key="y" class="yr" :class="{ now: y === year }"><template v-if="row.cell(y).status !== 'none' && row.cell(y).status !== 'past'"><span class="s-pill" :class="STATUS[row.cell(y).status].cls" :title="row.cell(y).label"><i class="fas" :class="STATUS[row.cell(y).status].icon" aria-hidden="true"></i><span class="visually-hidden">{{ row.cell(y).label || STATUS[row.cell(y).status].label }}</span></span><span v-if="checks(row, y)" class="d-block s-small">check history</span></template><span v-else class="s-muted"><span aria-hidden="true">–</span><span class="visually-hidden">Not due</span></span></td>
            <td v-for="b in bands" :key="b[0]"><span v-for="l in bandLabel(row, h, b[0], b[1])" :key="l.label" class="d-block mb-1"><template v-if="l.status === 'due'">{{ l.label }}</template><StatusPill v-else :status="l.status" :label="l.label" /></span></td>
          </tr>
        </tbody>
      </table>
    </div>
    <div v-if="plan.pending.length" class="s-note mt-3"><strong>No schedule yet: IGHG recommendations are awaited</strong><ul class="s-list"><li v-for="p in plan.pending" :key="p.id">{{ p.name }} ({{ p.why.toLowerCase() }})</li></ul></div>
  </section>
</template>
<style scoped>
.bar { display: flex; flex-wrap: wrap; gap: 1rem 2rem; align-items: end; margin-bottom: 1rem; } .legend { display: flex; flex-wrap: wrap; gap: .4rem; align-items: center; } .key { background: none; border: 2px solid transparent; border-radius: 1.2rem; padding: .15rem; min-height: 36px; } .key[aria-pressed='true'] { border-color: var(--s-primary); }
.stepcard { margin-bottom: .5rem; } .yr { text-align: center !important; } td.now { background: var(--s-lilac-soft); border-left: 2px solid #712d91; border-right: 2px solid #712d91; } th.now { background: #712d91; color: #fff !important; border-radius: .25rem .25rem 0 0; }
.screen .test { min-width: 13rem; } .screen .yr { width: 5rem; min-width: 4.25rem; } .screen .later { min-width: 12rem; } .screen td, .screen th { padding-block: .35rem; }
.name { display: flex; width: 100%; justify-content: flex-start; gap: .5rem; align-items: baseline; background: none; border: 0; padding: 0; text-align: left; font-weight: 600; color: var(--s-link); min-height: 28px; } .name i { width: .6rem; } .name span { text-align: left; }
.more { display: grid; gap: .75rem 2rem; grid-template-columns: repeat(auto-fit, minmax(min(100%, 14rem), 1fr)); max-width: 62rem; padding: .35rem 0; position: sticky; left: 0; } .set { max-width: 16rem; } .detail > td { background: var(--s-lilac-soft); }
thead .test { background: #e2eedb; } .test { position: sticky; left: 0; z-index: 1; } tbody .test { background: #fff; } .s-group th { position: static; }
.wide { scroll-padding-left: 14rem; } .swipe { display: none; }
@media (max-width: 991.98px) { .swipe { display: block; } }
/* Where the whole table fits, the years stay in view below the patient line */
@media (min-width: 1200px) { .wide { overflow: visible; } .screen thead th { position: sticky; top: 2.9rem; z-index: 2; background: #e2eedb; } .screen thead th.now { background: #712d91; } }
@media (max-width: 575.98px) { .screen .test { min-width: 9.5rem; max-width: 9.5rem; } .wide { scroll-padding-left: 10rem; } .more { max-width: calc(100vw - 4rem); } }
@media print {
  .test { position: static; min-width: 0; width: 24%; } .s-scroll { overflow: visible; }
  .s-table { font-size: .8rem; table-layout: fixed; } .s-table th, .s-table td { min-width: 0; padding: .2rem .15rem; overflow-wrap: break-word; } .yr { min-width: 0; }
  .s-table .btn { padding: 0; color: #000; text-decoration: none !important; }
}
</style>
