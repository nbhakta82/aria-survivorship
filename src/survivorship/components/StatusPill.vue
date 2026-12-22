<script setup>
import { computed } from 'vue'
import { STATUS } from '../context.js'
const props = defineProps({ status: { type: String, required: true }, label: { type: String, default: '' } })
const s = computed(() => STATUS[props.status])
</script>
<template><span class="s-pill" :class="s.cls"><i class="fas" :class="s.icon" aria-hidden="true"></i>{{ label || s.label }}</span></template>
