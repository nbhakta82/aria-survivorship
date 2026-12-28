<script setup>
import { computed, ref } from 'vue'
import { planRoute } from '../address.js'
import { useSurvivorship } from '../context.js'
import { applyRegimen, emptyHistory } from '../engine/history.js'
import { encodePlan } from '../engine/codec.js'
import AppCrumbs from '../components/AppCrumbs.vue'
import ModuleNav from '../components/ModuleNav.vue'
import { routeState } from '../route-state.js'
import OpenPlan from '../components/OpenPlan.vue'
import CommentLink from '../components/CommentLink.vue'
const { content } = useSurvivorship()
const failed = ref(false)
/* An invented patient, so that people can look around before entering anything. */
const example = computed(() => {
  const { set, regimen } = content.findRegimen('HOD-C-3')
  const now = new Date().getFullYear()
  const { history } = applyRegimen({ ...emptyHistory(now), sex: 'female', yob: now - 19, yod: now - 7, eot: now - 6 }, set, regimen)
  history.rt = { status: 'yes', sites: [{ site: 'chest', dose: 21 }, { site: 'neck', dose: 21 }], end: null }
  history.conditions = { status: 'no', items: [] }
  return encodePlan(history)
})
async function template() {
  failed.value = false
  try {
    const { buildSummaryTemplate } = await import('../pdf/template.js')
    const url = URL.createObjectURL(new Blob([await buildSummaryTemplate()], { type: 'application/pdf' }))
    Object.assign(document.createElement('a'), { href: url, download: 'treatment-summary-template.pdf' }).click()
    setTimeout(() => URL.revokeObjectURL(url), 10000)
  } catch (e) { console.error(e); failed.value = true }
}
</script>
<template>
  <div class="ag-surv container">
    <ModuleNav />
    <h1>Survivorship care plans</h1>
    <AppCrumbs current="Care plans" />
    <p v-if="routeState.plan" class="s-note">A care plan is open in this window. <RouterLink :to="planRoute(routeState.plan)">Return to the open plan</RouterLink></p>
    <div class="s-two">
      <div class="s-card">
        <h2>What is a survivorship care plan?</h2><p>A summary of the cancer treatment, the late effects it can cause, and the checks that are due each year. It is made for one patient.</p>
        <h2 class="mt-4">Who is it for?</h2><p>Anyone who has finished treatment for a childhood cancer, and every clinician who sees them: oncology, primary care, nursing and specialists.</p>
        <h2 class="mt-4">How do I use it?</h2><ul class="s-list"><li>Many tests are done regularly, even when the survivor feels well.</li><li>Before a visit: see what is due and arrange it.</li><li>During a visit: use the annual visit view as a checklist.</li><li>After a visit: record what was done, and share the plan with the survivor and other clinicians.</li></ul>
        <h2 class="mt-4">What information do I need?</h2><ul class="s-list"><li>Year of birth, sex assigned at birth and diagnosis</li><li>When treatment started and ended</li><li>Drugs with total doses, radiation fields with doses, operations and transplant</li></ul><p class="mt-2">If you do not have everything, start anyway. The plan shows what is missing.</p>
        <p class="mb-0"><button type="button" class="btn btn-outline-primary" @click="template"><i class="fas fa-file-pdf me-1" aria-hidden="true"></i>Download a treatment summary template</button></p><p v-if="failed" role="alert" class="s-note error mt-2">The template could not be made. Try again.</p>
      </div>
      <div>
        <div class="s-card"><h2 class="s-band">Create a plan</h2><p>Enter the treatment, or choose the ARIA treatment plan and the doses are filled in.</p><RouterLink class="btn btn-primary btn-lg" :to="{ name: 'surv-generator' }">Create a plan</RouterLink></div>
        <div class="s-card"><h2 class="s-band">Update an existing plan</h2><p>Open the link or scan the QR code of the plan. You can also paste the link here.</p><OpenPlan /></div>
        <div class="s-card"><h2 class="s-band">Example care plan</h2><p>An invented patient treated for Hodgkin lymphoma on ARIA plan HOD-C-3 with radiation to the neck and chest.</p><RouterLink class="btn btn-outline-primary" :to="planRoute(example)">Open the example</RouterLink></div>
        <CommentLink id="care-plan-intro" kind="design" label="Comment on this page" />
      </div>
    </div>
  </div>
</template>
