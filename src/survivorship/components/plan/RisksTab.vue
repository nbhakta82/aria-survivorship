<script setup>
import { computed, watch } from 'vue'
import { showOnSmallScreen } from '../../address.js'
import SystemRiskList from '../SystemRiskList.vue'
import TopicSummary from '../TopicSummary.vue'
const props = defineProps({ plan: { type: Object, required: true }, year: { type: Number, required: true }, code: { type: String, required: true }, topic: { type: String, default: '' } })
const emit = defineEmits(['select'])
const all = computed(() => [...props.plan.atRisk, ...props.plan.possible])
const chosen = computed(() => all.value.find((a) => a.topic.id === props.topic) || all.value[0])
const select = (id) => (id === chosen.value?.topic.id ? showOnSmallScreen('topic-detail') : emit('select', id))
watch(() => props.topic, () => { document.getElementById('topic-detail')?.scrollTo?.(0, 0); showOnSmallScreen('topic-detail') }, { flush: 'post' })
</script>
<template>
  <div class="s-two">
    <div>
      <h2 class="s-band">Late effects this survivor is at risk for</h2><SystemRiskList :assessments="plan.atRisk" :selected="chosen?.topic.id" @select="select" />
      <template v-if="plan.possible.length"><h2 class="s-band mt-4">Possible: the history is incomplete</h2><p class="s-muted">Something is missing that would settle these. They are kept here so they are not overlooked.</p><SystemRiskList :assessments="plan.possible" :selected="chosen?.topic.id" @select="select" /></template>
      <template v-if="plan.pending.length"><h2 class="s-band mt-4">Awaiting IGHG recommendations</h2><ul class="s-list"><li v-for="p in plan.pending" :key="p.id"><strong>{{ p.name }}</strong> ({{ p.why.toLowerCase() }}). {{ p.note }}</li></ul></template>
    </div>
    <div id="topic-detail" class="s-sticky detail" tabindex="-1"><TopicSummary v-if="chosen" :assessment="chosen" :history="plan.history" :year="year" :back-to-plan="code" /></div>
  </div>
</template>
