<script setup>
/* The plan as it stands while the form is being filled in. */
import { computed } from 'vue'
import { useSurvivorship } from '../../context.js'
import { assessTopic } from '../../engine/rules.js'
import { followUpLevel } from '../../engine/ncsi.js'
const props = defineProps({ history: { type: Object, required: true } })
const { content } = useSurvivorship()
const SECTIONS = ['chemo', 'rt', 'surgery', 'hct', 'conditions']
const answered = computed(() => SECTIONS.filter((k) => props.history[k].status).length)
const all = computed(() => content.topics.filter((t) => !t.filters.includes('any')).map((t) => assessTopic(t, props.history, content)))
const risk = computed(() => all.value.filter((a) => a.status === 'risk'))
const possible = computed(() => all.value.filter((a) => a.status === 'possible'))
const level = computed(() => followUpLevel(props.history, content))
</script>
<template>
  <section aria-labelledby="live">
    <h2 id="live">Your plan so far</h2>
    <p v-if="!answered" class="s-small mb-0">Late effects appear here as you enter the treatment.</p>
    <template v-else>
      <p class="s-small" role="status">{{ risk.length }} late effects to watch for<template v-if="possible.length">, {{ possible.length }} not settled yet</template>. {{ answered }} of 5 sections answered.</p>
      <TransitionGroup tag="ul" name="s-live" class="live"><li v-for="a in risk" :key="a.topic.id"><i class="fas fa-check" aria-hidden="true"></i><span>{{ a.topic.name }}<small>{{ a.tier.label }}</small></span></li></TransitionGroup>
      <details v-if="possible.length" class="s-small mb-2"><summary>Not settled yet ({{ possible.length }})</summary><ul class="mb-0 mt-1 ps-3"><li v-for="a in possible" :key="a.topic.id">{{ a.topic.name }}</li></ul></details>
      <p v-if="level.level" class="mb-0"><span class="s-level" :class="content.riskLevels.levels[level.level].tone">{{ level.possible.length > 1 ? `Level ${level.possible.join(' or ')}` : `Level ${level.level}` }}</span> <span class="s-small">follow-up (UK)</span></p>
    </template>
  </section>
</template>
<style scoped>.live { list-style: none; padding: 0; margin: 0 0 .75rem; } .live li { display: flex; gap: .6rem; padding: .3rem 0; border-bottom: 1px solid #6c757d; font-weight: 600; line-height: 1.3; } .live i { color: #b8d5a2; margin-top: .2rem; } .live small { display: block; font-weight: 400; color: #dee2e6; } summary { cursor: pointer; font-weight: 600; min-height: 28px; } .s-live-enter-from { background: transparent; }</style>
