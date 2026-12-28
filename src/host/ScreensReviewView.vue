<script setup>
/* The questionnaire on the screens and design, on the same form as the clinical questions. */
import ReviewView from './ReviewView.vue'
import form from './screens-form.json'
import { complete } from './review.js'

const set = {
  form: complete(form),
  key: 'aria-survivorship-screens-1',
  title: 'Questions on the screens',
  lead: `For content and design experts. Which screens should the survivorship section be built on, and where may it differ from the ARIA Guide? ${form.items.length} questions; answer as many or as few as you like.`,
  firstWhy: 'They decide the most.',
  heading: 'Answers to the questions on the screens, ARIA survivorship tool',
  tag: '[screens]',
  label: 'design-comment',
  file: 'survivorship-screens',
  roles: ['UI or UX designer', 'Informatics or software', 'Oncologist', 'Survivorship or primary care physician', 'Nurse', 'Pharmacist', 'Psychologist or social worker', 'Survivor or family', 'Other'],
  infoTitle: 'Points to know about these screens',
  pages: false,
  other: { to: '/review', text: 'The clinical questions about the guidelines are on the first page.' }
}
</script>

<template><ReviewView :set="set" /></template>
