<script setup>
/* Late effects grouped by organ system; choosing one shows its summary beside the list. */
import { computed } from 'vue'
import { useSurvivorship } from '../context.js'
const props = defineProps({ assessments: { type: Array, required: true }, selected: { type: String, default: '' } })
const emit = defineEmits(['select'])
const { content } = useSurvivorship()
const groups = computed(() => content.systems.map((s) => ({ ...s, items: props.assessments.filter((a) => a.topic.system === s.id) })).filter((g) => g.items.length))
</script>
<template>
  <section v-for="g in groups" :key="g.id" class="s-system" :class="{ on: g.items.some((a) => a.topic.id === selected) }">
    <div class="s-icon" :class="`tone-${g.tone}`"><i class="fas" :class="g.icon" aria-hidden="true"></i></div>
    <div class="flex-grow-1" style="min-width:0">
      <h3>{{ g.name }}</h3>
      <button v-for="a in g.items" :key="a.topic.id" type="button" class="s-pick" :aria-pressed="a.topic.id === selected" @click="emit('select', a.topic.id)">
        <span>{{ a.topic.name }}<span v-if="a.tier" class="d-block fw-normal s-small s-muted">{{ a.tier.label }}</span></span>
        <span class="d-flex align-items-center gap-2"><span v-if="a.missing.length" class="s-pill is-unknown">Check history</span><i class="fas fa-chevron-right s-small" aria-hidden="true"></i></span>
      </button>
    </div>
  </section>
</template>
