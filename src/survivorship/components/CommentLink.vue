<script setup>
import { computed } from 'vue'
import { useSurvivorship, commentUrl } from '../context.js'
const props = defineProps({ id: { type: String, required: true }, kind: { type: String, default: 'content' }, label: { type: String, default: 'Comment on this' } })
const ctx = useSurvivorship()
const url = computed(() => (ctx.review ? commentUrl(ctx.repo, props.id, props.kind) : null))
</script>
<template><a v-if="url" :href="url" target="_blank" rel="noopener" class="s-small no-print"><i class="far fa-comment me-1" aria-hidden="true"></i>{{ label }}<span class="visually-hidden"> ({{ id }}, opens GitHub)</span></a></template>
