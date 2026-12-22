<script setup>
import { computed, ref } from 'vue'
import { bundledContent as c } from '../survivorship/content/index.js'
import { commentUrl } from '../survivorship/context.js'
const repo = { owner: 'nbhakta82', name: 'aria-survivorship' }
const who = ref('')
const all = computed(() => [
  ...c.topics.map((t) => ({ id: `late-effects/${t.id}`, name: t.name, group: 'Late effects', status: t.reviewed ? 'Reviewed' : 'Not reviewed', source: `${t.source.org} ${t.source.year}, page ${t.source.pages[0]}`, questions: t.openQuestions, to: { name: 'surv-topic', params: { topic: t.id } } })),
  ...c.regimenSets.map((s) => ({ id: `regimens/${s.slug}`, name: `${s.name}: doses of ${s.regimens.length} plans`, group: 'Treatment plans', status: s.reviewed ? 'Reviewed' : 'Not reviewed', source: `ARIA guideline ${s.source.version}, ${s.source.date}`, questions: s.notes, to: { name: 'surv-disease', params: { cancer: s.slug } } })),
  { id: 'shared/strata', name: 'Resource strata A to D', group: 'Shared decisions', status: 'Placeholder', source: 'Assignment rule: ARIA. Contents of each stratum: no source yet', questions: [c.strata.note], to: { name: 'surv-resources' } },
  { id: 'shared/radiation-fields', name: 'Which organs each radiation field reaches', group: 'Shared decisions', status: 'Draft', source: 'Drafted for this prototype', questions: [c.exposures.note], to: { name: 'surv-generator' } },
  { id: 'shared/anthracycline-factors', name: 'Anthracycline conversion factors', group: 'Shared decisions', status: 'Draft', source: c.exposures.anthracyclineFactors.source, questions: [c.exposures.anthracyclineFactors.openQuestion], to: { name: 'surv-topic', params: { topic: 'cardiomyopathy' }, query: { section: 'risk-factors' } } },
  { id: 'shared/follow-up-level', name: 'UK follow-up level', group: 'Shared decisions', status: 'Published table, with assumptions', source: 'Frobisher 2017, Figure 1', questions: c.riskLevels.assumptions, to: { name: 'surv-generator' } },
  { id: 'shared/visit-note', name: 'Visit note: symptoms, examination, assessments', group: 'Shared decisions', status: 'Draft', source: 'Printed templates; no guideline source', questions: [c.visit.source, 'Which validated screening tools may be linked, given licenses and languages?'], to: { name: 'surv-generator' } },
  { id: 'learn', name: 'Education pages', group: 'Shared decisions', status: 'Draft', source: 'Drafted for this prototype', questions: [c.learn.status], to: { name: 'surv-learn', params: { slug: 'what' } } }
])
const groups = computed(() => ['Late effects', 'Treatment plans', 'Shared decisions'].map((g) => ({ g, items: all.value.filter((x) => x.group === g && (!who.value || x.questions.length)) })))
const count = computed(() => all.value.reduce((n, x) => n + x.questions.length, 0))
</script>
<template>
  <div class="container py-4">
    <h1>Content to review</h1>
    <p class="lead fs-6">All clinical content here is a draft taken from published sources. It needs review before it goes near a patient. There are {{ count }} open questions.</p>
    <div class="form-check"><input id="only" v-model="who" class="form-check-input" type="checkbox"><label class="form-check-label" for="only">Show only items with open questions</label></div>
    <section v-for="{ g, items } in groups" :key="g" class="mt-4"><h2 class="h4">{{ g }}</h2>
      <article v-for="x in items" :key="x.id" class="card mb-2"><div class="card-body"><div class="d-flex flex-wrap justify-content-between gap-2"><h3 class="h6 mb-1"><RouterLink :to="x.to">{{ x.name }}</RouterLink></h3><span class="badge text-bg-light border">{{ x.status }}</span></div><p class="small mb-2 text-secondary">{{ x.source }}</p><ul v-if="x.questions.length" class="mb-2"><li v-for="q in x.questions" :key="q">{{ q }}</li></ul><a :href="commentUrl(repo, x.id)" target="_blank" rel="noopener" class="small">Answer or comment</a></div></article>
    </section>
  </div>
</template>
