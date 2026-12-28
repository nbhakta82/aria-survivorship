<script setup>
import { computed, ref } from 'vue'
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
const groups = computed(() => {
  const rows = props.plan.rows.filter((r) => !only.value || years.value.some((y) => r.cell(y).status === only.value))
  const by = (list, key, name) => list.map((x) => ({ id: x.id, name: name(x), rows: rows.filter((r) => key(r) === x.id) })).filter((g) => g.rows.length)
  if (sort.value === 'provider') return by(content.providers, provider, (p) => p.name)
  if (sort.value === 'frequency') { const seen = [...new Set(rows.map((r) => oftenName(often(r))))]; return seen.map((n) => ({ id: n, name: n, at: Math.min(...rows.filter((r) => oftenName(often(r)) === n).map(often)), rows: rows.filter((r) => oftenName(often(r)) === n) })).sort((a, b) => a.at - b.at) }
  const list = by(content.systems, (r) => r.system, (s) => s.name)
  return [...list.filter((g) => g.id === 'general'), ...list.filter((g) => g.id !== 'general')]
})
const via = (row) => modality(row.test, h.value, props.year, content)
</script>
<template>
  <section>
    <div class="bar no-print">
      <div><label class="form-label" for="sort">Sort by</label><select id="sort" v-model="sort" class="form-select"><option value="system">Organ system</option><option value="frequency">Frequency</option><option value="provider">Who coordinates it</option></select></div>
      <div class="legend" role="group" aria-label="Show only one kind"><span class="s-small s-muted">Key. Select one to filter:</span><button v-for="(s, id) in STATUS" :key="id" type="button" class="key" :aria-pressed="only === id" @click="only = only === id ? '' : id"><StatusPill :status="id" /></button></div>
    </div>
    <div class="s-card stepcard no-print"><YearStepper :history="h" :year="year" @change="(y) => emit('year', y)" /></div>
    <p class="s-small s-muted no-print mb-1">Scroll the table sideways for older ages <i class="fas fa-long-arrow-alt-right" aria-hidden="true"></i></p>
    <p class="d-none d-print-flex flex-wrap gap-2 align-items-center s-small mb-2"><span>Key:</span><StatusPill v-for="(x, id) in STATUS" :key="id" :status="id" /></p>
    <div class="s-scroll" tabindex="0" role="region" aria-label="Surveillance table, scrolls sideways">
      <table class="s-table">
        <thead><tr><th scope="col" class="test">Test</th><th scope="col" class="no-print">Who coordinates</th><th v-for="y in years" :key="y" scope="col" class="yr" :class="{ now: y === year }"><template v-if="followUpYear(h, y) !== null">Year {{ followUpYear(h, y) }}<br></template>{{ y }}<template v-if="ageIn(h, y) !== null"><br>age {{ ageIn(h, y) }}</template></th><th v-for="b in bands" :key="b[0]" scope="col">Age {{ b[1] === null ? 'over 60' : b[0] === 0 ? 'under 20' : `${b[0]} to ${b[1]}` }}</th></tr></thead>
        <tbody v-for="g in groups" :key="g.id">
          <tr class="s-group"><th :colspan="2 + years.length + bands.length" scope="colgroup">{{ g.name }}</th></tr>
          <tr v-for="row in g.rows" :key="row.test.id">
            <th scope="row" class="test">{{ testName(row, row.cell(year)) }}
              <button v-if="via(row)" type="button" class="btn btn-link s-small d-block" @click="emit('modality', row)"><StratumDots :level="via(row).stratum" /> Stratum {{ via(row).stratum }}: {{ via(row).name }}<template v-if="via(row).basis === 'placeholder'"> (placeholder)</template></button>
              <span v-if="via(row)?.basis === 'placeholder' && via(row).higher?.length" class="d-block fw-normal s-small">Recommended: {{ via(row).higher[via(row).higher.length - 1].name }}. Refer if it is not available here</span>
              <span v-if="reason(row)" class="d-block fw-normal s-small s-muted">{{ reason(row) }}</span>
              <button v-for="a in plan.reasonsFor(row)" :key="a.topic.id" type="button" class="btn btn-link s-small me-2 no-print" @click="emit('open', a.topic.id)">{{ a.topic.name }}</button>
            </th>
            <td class="no-print who"><select class="form-select form-select-sm" :aria-label="`Who coordinates: ${row.test.name}`" :value="provider(row)" @change="emit('update', (x) => { x.providers[row.test.id] = $event.target.value })"><option v-for="p in content.providers" :key="p.id" :value="p.id">{{ p.name }}</option></select><label class="s-small mt-1 d-flex align-items-center gap-1">Last done <YearDone class="form-control form-control-sm" :value="h.lastDone[row.test.id] ?? null" @save="(v) => emit('update', (x) => { if (v === null) delete x.lastDone[row.test.id]; else x.lastDone[row.test.id] = v })" /></label></td>
            <td v-for="y in years" :key="y" class="yr" :class="{ now: y === year }"><template v-if="row.cell(y).status !== 'none' && row.cell(y).status !== 'past'"><span class="s-pill" :class="STATUS[row.cell(y).status].cls" :title="row.cell(y).label"><i class="fas" :class="STATUS[row.cell(y).status].icon" aria-hidden="true"></i><span class="visually-hidden">{{ row.cell(y).label || STATUS[row.cell(y).status].label }}</span></span><span v-if="row.cell(y).status === 'due' && row.cell(y).check?.length" class="d-block s-small" :title="row.cell(y).check.join('; ')">check history</span></template><span v-else class="s-muted"><span aria-hidden="true">–</span><span class="visually-hidden">Not due</span></span></td>
            <td v-for="b in bands" :key="b[0]"><span v-for="l in bandLabel(row, h, b[0], b[1])" :key="l.label" class="d-block mb-1"><template v-if="l.status === 'due'">{{ l.label }}</template><StatusPill v-else :status="l.status" :label="l.label" /></span></td>
          </tr>
        </tbody>
      </table>
    </div>
    <p v-if="!groups.length" class="s-note mt-3">Nothing of this kind in these three years.</p>
    <div v-if="plan.pending.length" class="s-note mt-3"><strong>No schedule yet: IGHG recommendations are awaited</strong><ul class="s-list"><li v-for="p in plan.pending" :key="p.id">{{ p.name }} ({{ p.why.toLowerCase() }})</li></ul></div>
  </section>
</template>
<style scoped>
.bar { display: flex; flex-wrap: wrap; gap: 1rem 2rem; align-items: end; margin-bottom: 1rem; } .legend { display: flex; flex-wrap: wrap; gap: .4rem; align-items: center; } .key { background: none; border: 2px solid transparent; border-radius: 1.2rem; padding: .15rem; min-height: 36px; } .key[aria-pressed='true'] { border-color: var(--s-primary); }
.stepcard { max-width: 26rem; padding: .75rem; } .test { min-width: 15rem; } td.who { min-width: 18.5rem; } .who :deep(input) { width: 5.5rem; } .yr { text-align: center !important; min-width: 4.5rem; } td.now { background: var(--s-lilac-soft); border-left: 2px solid #712d91; border-right: 2px solid #712d91; } th.now { background: #712d91; color: #fff !important; border-radius: .25rem .25rem 0 0; } td { min-width: 6.5rem; }
thead .test { background: #e2eedb; } .test { position: sticky; left: 0; z-index: 1; } tbody .test { background: #fff; } .s-group th { position: static; }
@media (max-width: 575.98px) { .test { min-width: 9.5rem; max-width: 9.5rem; } td.who { min-width: 12rem; } }
/* Where the whole table fits, the headings stay in view while it scrolls */
@media (min-width: 1600px) { .s-scroll { overflow: visible; } thead th { position: sticky; top: 0; z-index: 2; background: #e2eedb; } thead th.now { background: #712d91; } }
@media print {
  .test { position: static; min-width: 0; width: 24%; } .s-scroll { overflow: visible; }
  .s-table { font-size: .8rem; table-layout: fixed; } .s-table th, .s-table td { min-width: 0; padding: .2rem .15rem; overflow-wrap: break-word; } .yr { min-width: 0; }
  .s-table .btn { padding: 0; color: #000; text-decoration: none !important; }
}
</style>
