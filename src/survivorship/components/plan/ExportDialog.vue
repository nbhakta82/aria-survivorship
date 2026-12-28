<script setup>
import { computed, ref } from 'vue'
import ModalDialog from '../ModalDialog.vue'
import QrCode from './QrCode.vue'
import { ageIn } from '../../engine/schedule.js'
import { useSurvivorship } from '../../context.js'
const { track } = useSurvivorship()
const props = defineProps({ plan: { type: Object, required: true }, year: { type: Number, required: true }, link: { type: String, required: true } })
const emit = defineEmits(['close'])
const PARTS = [['cover', 'Cover page with treatment summary'], ['schedule', 'Surveillance schedule'], ['lateEffects', 'Late effects guidance tables'], ['visit', 'Annual visit note'], ['ros', 'Review of systems checklist']]
const parts = ref(PARTS.map((p) => p[0]))
const years = ref([props.year])
const choices = computed(() => Array.from({ length: 6 }, (_, i) => props.year + i))
const size = ref('a4')
/* Three ready-made sets, agreed in proposal 8: what each receiver needs */
const SETS = [
  { id: 'visit', label: 'For this visit', holds: 'The visit note for the year on screen', parts: ['visit'] },
  { id: 'clinician', label: 'For another clinician', holds: 'Treatment summary and surveillance schedule', parts: ['cover', 'schedule'] },
  { id: 'record', label: 'For the medical record', holds: 'Everything', parts: PARTS.map((p) => p[0]) }
]
const choosing = ref(false)
/* Without a year the PDF would quietly take the plan's first one */
const needYear = computed(() => !years.value.length && (parts.value.includes('visit') || parts.value.includes('ros')))
const state = ref('')
const copied = ref(false)
async function copy() { try { await navigator.clipboard.writeText(props.link); copied.value = true } catch { document.getElementById('plan-link').select() } }
/* The file is named for the visit years it holds, not for the year on screen */
const named = (which, held) => (held.length && (which.includes('visit') || which.includes('ros')) ? [...held].sort().join('-') : props.year)
async function download(which = parts.value, visitYears = years.value) {
  track('Survivorship care plan', 'exported')
  state.value = 'busy'
  try {
    const { buildCarePlanPdf } = await import('../../pdf/index.js')
    const bytes = await buildCarePlanPdf({ plan: props.plan, url: props.link, years: [...visitYears].sort(), parts: which, pageSize: size.value })
    const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }))
    const a = Object.assign(document.createElement('a'), { href: url, download: `survivorship-care-plan-${named(which, visitYears)}.pdf` })
    a.click(); setTimeout(() => URL.revokeObjectURL(url), 10000); state.value = 'done'
  } catch (e) { console.error(e); state.value = 'error' }
}
const print = (close) => { close(); setTimeout(() => window.print(), 150) }
</script>
<template>
  <ModalDialog title="Export or print" @close="emit('close')">
    <template #default="{ close }">
      <h3>Fillable PDF</h3>
      <div class="sets">
        <button v-for="s in SETS" :key="s.id" type="button" class="set" :disabled="state === 'busy'" :data-set="s.id" @click="download(s.parts, [year])"><strong><i class="fas fa-file-pdf me-1" aria-hidden="true"></i>{{ s.label }}</strong><span class="s-small">{{ s.holds }}</span></button>
      </div>
      <div class="d-flex flex-wrap align-items-center gap-2 mb-2"><button type="button" class="s-toggle" :aria-expanded="choosing" aria-controls="choose-pages" @click="choosing = !choosing">Choose the pages</button><span class="d-inline-flex align-items-center gap-2 ms-2"><label class="form-label mb-0 text-nowrap" for="size">Paper size</label><select id="size" v-model="size" class="form-select" style="max-width:10rem"><option value="a4">A4</option><option value="letter">US Letter</option></select></span></div>
      <p role="status" class="s-small">{{ state === 'busy' ? 'Making the PDF' : state === 'done' ? 'The PDF is in your downloads.' : state === 'error' ? 'The PDF could not be made. Try again, or print this view.' : '' }}</p>
      <p v-if="!choosing"><button type="button" class="btn btn-link" @click="print(close)">Print this view</button></p>
      <p class="s-small s-muted">Names and dates of birth are typed into the PDF on your own computer. They are never sent to this website.</p>
      <div v-show="choosing" id="choose-pages">
        <div class="cols"><fieldset><legend class="fs-6">Include</legend><div v-for="p in PARTS" :key="p[0]" class="form-check"><input :id="`x-${p[0]}`" v-model="parts" class="form-check-input" type="checkbox" :value="p[0]"><label class="form-check-label" :for="`x-${p[0]}`">{{ p[1] }}</label></div></fieldset>
          <fieldset v-if="parts.includes('visit') || parts.includes('ros')"><legend class="fs-6">Visit years</legend><div v-for="y in choices" :key="y" class="form-check"><input :id="`y-${y}`" v-model="years" class="form-check-input" type="checkbox" :value="y"><label class="form-check-label" :for="`y-${y}`">{{ y }}<template v-if="ageIn(plan.history, y) !== null">, age {{ ageIn(plan.history, y) }}</template></label></div></fieldset></div>
        <button type="button" class="btn btn-primary" :disabled="state === 'busy' || !parts.length || needYear" @click="download()">{{ state === 'busy' ? 'Making the PDF' : 'Download PDF' }}</button> <button type="button" class="btn btn-outline-primary" @click="print(close)">Print this view</button>
        <p v-if="needYear" class="s-note warn mt-2" role="alert">Choose at least one visit year, or leave out the visit note and the checklist.</p>
      </div>
      <h3 class="mt-3">Link and QR code</h3>
      <p>Anyone with this link can see the treatment history, birth year and plan. It holds no name. Keep it in the patient's record.</p>
      <div class="linkrow"><div class="flex-grow-1"><label class="form-label" for="plan-link">Plan link</label><input id="plan-link" class="form-control" readonly :value="link" @focus="$event.target.select()"><button type="button" class="btn btn-outline-primary mt-2" @click="copy">{{ copied ? 'Copied' : 'Copy link' }}</button></div><div class="qr"><QrCode :text="link" /></div></div>
    </template>
  </ModalDialog>
</template>
<style scoped>.sets { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 11rem), 1fr)); gap: .5rem; margin-bottom: .75rem; } .set { display: flex; flex-direction: column; gap: .2rem; text-align: left; background: #fff; border: 1px solid var(--s-primary); border-radius: .5rem; padding: .6rem .75rem; min-height: 44px; color: var(--s-primary); } .set:hover { background: var(--s-lilac-soft); } .set strong { font-weight: 600; } .set span { color: var(--s-muted); } .cols { display: grid; grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr)); gap: 0 1rem; } .linkrow { display: flex; flex-wrap: wrap; gap: 1rem; } .qr { flex: none; }</style>
