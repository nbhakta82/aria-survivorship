<script setup>
// Simplified ARIA "Treatment Summary": enough to show where the survivorship link sits.
import { computed, ref, watch } from 'vue'
import { RouterLink, useRouter } from 'vue-router'

const props = defineProps({
  slug: { type: String, required: true },
  planId: { type: String, default: '' },
  // { id, name, components: [{ label, cycles }], surgery, radiation }
  regimen: { type: Object, default: null },
  plans: { type: Array, default: () => [] }
})

const router = useRouter()

const stratum = ref('')
const subtype = ref('')
const entered = ref('')

watch(
  () => [props.slug, props.regimen],
  () => {
    stratum.value = props.regimen?.stratum || ''
    subtype.value = props.regimen?.subtype || ''
    entered.value = ''
  },
  { immediate: true }
)

const unique = (values) => [...new Set(values.filter(Boolean))].sort()
const strata = computed(() => unique(props.plans.map((p) => p.stratum)))
const subtypes = computed(() =>
  unique(props.plans.filter((p) => !stratum.value || p.stratum === stratum.value).map((p) => p.subtype))
)
watch(subtypes, (list) => {
  if (subtype.value && !list.includes(subtype.value)) subtype.value = ''
})
const matching = computed(() =>
  props.plans.filter(
    (p) => (!stratum.value || p.stratum === stratum.value) && (!subtype.value || p.subtype === subtype.value)
  )
)

function openPlan(id) {
  const wanted = id.trim()
  if (!wanted) return
  const known = props.plans.find((p) => p.id.toUpperCase() === wanted.toUpperCase())
  router.push(`/${props.slug}/treatment/${encodeURIComponent(known?.id || wanted)}`)
}

const toList = (value) => (Array.isArray(value) ? value : value ? [value] : [])
const sentence = (text) => String(text).replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase())

const surgery = computed(() =>
  toList(props.regimen?.surgery).map((s) => {
    if (typeof s === 'string') return { title: sentence(s), note: '' }
    const title = !s.label || s.label === 'other' ? '' : sentence(s.label)
    return { title, note: s.note || '' }
  })
)
const radiation = computed(() =>
  toList(props.regimen?.radiation).map((r) => {
    if (typeof r === 'string') return { title: sentence(r), note: '' }
    const parts = [sentence(r.site || 'Radiotherapy')]
    if (r.doseGy != null) parts.push(`${r.doseGy} Gy`)
    if (r.conditional) parts.push('(only in some patients)')
    return { title: parts.join(' '), note: r.note || '' }
  })
)

// Short whole-cycle regimens show one numbered chip per cycle, as ARIA does
const chips = computed(() => {
  const components = props.regimen?.components || []
  const numbered = components.every(
    (c) => Number.isInteger(c.cycles) && c.cycles > 0 && c.cycles <= 12 && c.label.length <= 12
  )
  if (!numbered) {
    return components.map((c, i) => ({
      key: i,
      number: null,
      label: c.cycles > 1 ? `${c.label} × ${c.cycles}` : c.label
    }))
  }
  const labels = components.flatMap((c) => Array(c.cycles).fill(c.label))
  return labels.map((label, i) => ({ key: i, number: i + 1, label }))
})
</script>

<template>
  <div class="treatment">
    <aside class="ag-sidebar treatment__side d-print-none" aria-labelledby="find-treatment">
      <h2 id="find-treatment" class="ag-sidebar__header">Find treatment</h2>
      <div class="ag-sidebar__container">
        <template v-if="strata.length">
          <label class="form-label" for="tx-stratum">Stratum</label>
          <select id="tx-stratum" v-model="stratum" class="form-select mb-3">
            <option value="">All strata</option>
            <option v-for="s in strata" :key="s" :value="s">Stratum {{ s }}</option>
          </select>
        </template>
        <template v-if="subtypes.length">
          <label class="form-label" for="tx-subtype">Disease subtype</label>
          <select id="tx-subtype" v-model="subtype" class="form-select mb-3">
            <option value="">All subtypes</option>
            <option v-for="s in subtypes" :key="s" :value="s">{{ sentence(s) }}</option>
          </select>
        </template>

        <p class="treatment__or"><span>or</span></p>

        <form @submit.prevent="openPlan(entered)">
          <label class="form-label" for="tx-plan">View treatment plan</label>
          <div class="input-group">
            <input id="tx-plan" v-model="entered" class="form-control" placeholder="Enter Plan ID" />
            <button type="submit" class="btn btn-primary" aria-label="View plan">
              <i class="fas fa-search" aria-hidden="true"></i>
            </button>
          </div>
        </form>
      </div>
    </aside>

    <div class="treatment__main">
      <ol class="treatment__path d-print-none" aria-label="Treatment steps">
        <li><RouterLink :to="`/${slug}/treatment`" exact-active-class="">Treatment Plan</RouterLink></li>
        <li v-if="regimen" class="current">Treatment Summary: {{ regimen.id }}</li>
      </ol>

      <template v-if="regimen">
        <div class="treatment__head">
          <h2>Treatment Summary</h2>
          <RouterLink class="d-print-none" :to="`/${slug}/treatment`" exact-active-class="">
            <i class="fas fa-prescription-bottle-alt" aria-hidden="true"></i> View other treatment plans
          </RouterLink>
        </div>
        <p class="treatment__name">
          <strong>{{ regimen.name }}</strong>
          <span v-if="regimen.riskGroup"> &middot; {{ regimen.riskGroup }}</span>
        </p>

        <ol class="treatment__cards">
          <li class="card">
            <span class="treatment__icon treatment__icon--surgery" aria-hidden="true"><i class="fas fa-procedures"></i></span>
            <div class="treatment__text">
              <h3>Surgery</h3>
              <p v-if="!surgery.length">None listed for this plan.</p>
              <p v-for="(s, i) in surgery" :key="i">
                <strong v-if="s.title">{{ s.title }}</strong>
                <span v-if="s.note" class="treatment__note">{{ s.note }}</span>
              </p>
            </div>
          </li>
          <li class="card">
            <span class="treatment__icon treatment__icon--chemo" aria-hidden="true"><i class="fas fa-syringe"></i></span>
            <div class="treatment__text">
              <h3>Principal Chemotherapy</h3>
              <p v-if="!chips.length">None in this plan.</p>
              <ul v-else class="treatment__chips">
                <li v-for="chip in chips" :key="chip.key">
                  <span v-if="chip.number" class="treatment__cycle"
                    ><span class="visually-hidden">Cycle </span>{{ chip.number }}</span
                  >
                  <span class="treatment__chip">{{ chip.label }}</span>
                </li>
              </ul>
            </div>
          </li>
          <li v-if="radiation.length" class="card">
            <span class="treatment__icon treatment__icon--radiation" aria-hidden="true"
              ><i class="fas fa-radiation-alt"></i
            ></span>
            <div class="treatment__text">
              <h3>Radiotherapy</h3>
              <p v-for="(r, i) in radiation" :key="i">
                <strong>{{ r.title }}</strong>
                <span v-if="r.note" class="treatment__note">{{ r.note }}</span>
              </p>
            </div>
          </li>
          <li class="card">
            <span class="treatment__icon treatment__icon--end" aria-hidden="true"><i class="fas fa-stethoscope"></i></span>
            <div class="treatment__text">
              <h3>End of Therapy Evaluation</h3>
              <p>Not reproduced in this prototype.</p>
              <p>
                <a href="https://aria.stjude.org" target="_blank" rel="noopener">View details in the live ARIA Guide</a>
              </p>
            </div>
          </li>
          <li class="card treatment__survivorship">
            <span class="treatment__icon treatment__icon--survivorship" aria-hidden="true"
              ><i class="fas fa-ribbon"></i
            ></span>
            <div class="treatment__text">
              <h3>
                <RouterLink class="stretched-link" :to="`/${slug}/survivorship/${regimen.id}`">
                  Prepare your patient for survivorship care
                </RouterLink>
              </h3>
              <p>See the late effects to watch for after this treatment plan and when to check for them.</p>
            </div>
          </li>
        </ol>
      </template>

      <template v-else>
        <h2>Choose a treatment plan</h2>
        <p v-if="planId" class="alert alert-warning" role="alert">
          No plan with the ID “{{ planId }}” is in this prototype.
        </p>
        <p v-if="!matching.length">No treatment plans are available for this disease.</p>
        <ul v-else class="treatment__plans card">
          <li v-for="p in matching" :key="p.id">
            <RouterLink :to="`/${slug}/treatment/${p.id}`">
              <strong>{{ p.id }}</strong> {{ p.name }}
            </RouterLink>
          </li>
        </ul>
      </template>
    </div>
  </div>
</template>

<style scoped>
.treatment {
  display: flex;
  align-items: flex-start;
  gap: 1.5rem;
}
.treatment__side {
  flex: 0 0 16.5rem;
}
.treatment__main {
  flex: 1;
  min-width: 0;
}
.treatment__or {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  margin: 1.5rem 0;
  font-weight: 600;
  text-transform: uppercase;
}
.treatment__or::before,
.treatment__or::after {
  content: '';
  flex: 1;
  border-top: 1px solid #adb5bd;
}
.treatment__path {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
  margin: 0 0 1.5rem;
  padding: 0;
  list-style: none;
  font-size: 0.875rem;
  font-weight: 600;
}
.treatment__path li {
  padding: 0.25rem 0.75rem;
  border: 2px solid #712d91;
  border-radius: 0.25rem;
}
.treatment__path a {
  color: #712d91;
  text-decoration: none;
}
.treatment__path .current {
  background: #712d91;
  color: #fff;
}
.treatment__head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 0.5rem;
  margin-bottom: 1rem;
  border-bottom: 1px solid #ced4da;
}
.treatment h2:not(.ag-sidebar__header) {
  font-size: 1.35rem;
  font-weight: 700;
}
.treatment__cards {
  margin: 0;
  padding: 0;
  list-style: none;
}
.treatment__cards > .card {
  position: relative;
  display: flex;
  flex-direction: row;
  align-items: flex-start;
  gap: 1.25rem;
  margin-bottom: 2.25rem;
  padding: 1rem;
}
.treatment__cards > .card:not(:last-child)::after {
  content: '\f078';
  content: '\f078' / '';
  position: absolute;
  top: calc(100% + 0.4rem);
  left: 50%;
  color: #adb5bd;
  font-family: 'Font Awesome 5 Free';
  font-size: 1.25rem;
  font-weight: 900;
}
.treatment__icon {
  display: flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 80px;
  height: 80px;
  border-radius: 0.25rem;
  color: #495057;
  font-size: 2rem;
}
.treatment__icon--surgery {
  background: #c120264d;
}
.treatment__icon--chemo {
  background: #4871b766;
}
.treatment__icon--radiation {
  background: #ec7c3566;
}
.treatment__icon--end {
  background: #fac01366;
}
.treatment__icon--survivorship {
  background: #71ab4566;
}
.treatment__text {
  min-width: 0;
}
.treatment__text h3 {
  font-size: 1.05rem;
  font-weight: 700;
}
.treatment__text p {
  margin-bottom: 0.25rem;
}
.treatment__note {
  display: block;
  color: var(--bs-secondary-color);
  font-size: 0.9rem;
}
.treatment__chips {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin: 0;
  padding: 0;
  list-style: none;
}
.treatment__chips li {
  display: flex;
  flex-direction: column;
  align-items: center;
  max-width: 100%;
}
.treatment__cycle {
  font-weight: 700;
}
.treatment__chip {
  padding: 0.2rem 0.75rem;
  border-radius: 1rem;
  background: #456db2;
  color: #fff;
  font-size: 0.875rem;
}
.treatment__survivorship {
  border: 2px solid #71ab45;
}
.treatment__survivorship:focus-within {
  outline: 3px solid #712d91;
  outline-offset: 2px;
}
.treatment__plans {
  margin: 0;
  padding: 0.5rem 1rem;
  list-style: none;
}
.treatment__plans li {
  padding: 0.4rem 0;
}
.treatment__plans li + li {
  border-top: 1px solid #e9ecef;
}
.treatment__plans a {
  text-decoration: none;
}

@media (max-width: 767.98px) {
  .treatment {
    flex-direction: column;
  }
  .treatment__side,
  .treatment__main {
    flex: none;
    width: 100%;
  }
  .treatment__cards > .card {
    gap: 0.75rem;
  }
  .treatment__icon {
    width: 48px;
    height: 48px;
    font-size: 1.25rem;
  }
}

@media print {
  .treatment__cards > .card {
    break-inside: avoid;
    border: 1px solid #000;
    box-shadow: none;
  }
  .treatment__chip {
    border: 1px solid #000;
    background: none;
    color: #000;
  }
}
</style>
