<script setup>
/* Quick reference for one late effect: who, what, how often, what next. Used on the regimen page and in the care plan. */
import { computed } from 'vue'
import { useSurvivorship, STRENGTH } from '../context.js'
import { planHash } from '../address.js'
import { modality } from '../engine/schedule.js'
import { evaluate, NO } from '../engine/rules.js'
import { isGrowing, isPubertyComplete } from '../engine/schedule.js'
import BasisTag from './BasisTag.vue'
import StratumDots from './StratumDots.vue'
import CommentLink from './CommentLink.vue'
const props = defineProps({ assessment: { type: Object, required: true }, history: { type: Object, required: true }, year: { type: Number, required: true }, backToPlan: { type: String, default: '' } })
const { content } = useSurvivorship()
const items = computed(() => props.assessment.topic.surveillance.filter((i) => evaluate(i.when, { history: props.history, content, tier: props.assessment.tier, possibleTiers: props.assessment.possibleTiers, growing: isGrowing(props.history, props.year), pubertyComplete: isPubertyComplete(props.history, props.year) }) !== NO))
const via = (test) => modality(content.testById[test], props.history, props.year, content)
</script>
<template>
  <article class="s-card" aria-live="polite">
    <div class="d-flex justify-content-between gap-2 flex-wrap"><h2>{{ assessment.topic.name }}</h2><span class="s-small s-muted">{{ assessment.topic.source.org }} {{ assessment.topic.source.year }}</span></div>
    <p>{{ assessment.topic.summary }}</p>
    <template v-if="assessment.because.length"><h3>Why it is listed</h3><ul class="s-list mb-3"><li v-for="b in assessment.because" :key="b">{{ b }}</li></ul></template>
    <div v-if="assessment.missing.length" class="s-note warn"><strong>Cannot be settled without:</strong><ul class="s-list"><li v-for="m in assessment.missing" :key="m">{{ m }}</li></ul></div>
    <h3>Recommended surveillance</h3>
    <div v-for="(i, n) in items" :key="n" class="border rounded p-2 mb-2">
      <strong>{{ content.testById[i.test].name }}</strong> <BasisTag :basis="i.basis" />
      <div>{{ i.text }}</div>
      <div class="s-small s-muted">{{ STRENGTH[i.strength] }}</div>
      <div v-if="via(i.test) && !['notRecommended'].includes(i.strength)" class="s-small mt-1"><StratumDots :level="via(i.test).stratum" /> Stratum {{ via(i.test).stratum }}: {{ via(i.test).name }} <BasisTag :basis="via(i.test).basis" /></div>
    </div>
    <template v-for="p in assessment.topic.specialPopulations" :key="p.name"><h3>{{ p.name }}</h3><p>{{ p.text }}</p></template>
    <h3>When something is abnormal</h3><ul class="s-list mb-3"><li v-for="a in assessment.topic.actions" :key="a">{{ a }}</li></ul>
    <template v-if="assessment.topic.considerations.length"><h3>Also consider</h3><ul class="s-list mb-3"><li v-for="a in assessment.topic.considerations" :key="a">{{ a }}</li></ul></template>
    <div class="d-flex flex-wrap gap-3 align-items-center"><RouterLink class="btn btn-primary" :to="{ name: 'surv-topic', params: { topic: assessment.topic.id }, hash: planHash(backToPlan) }">View full guideline</RouterLink><CommentLink :id="`late-effects/${assessment.topic.id}`" /></div>
  </article>
</template>
