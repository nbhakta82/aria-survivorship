<script setup>
import { useSurvivorship } from '../context.js'
defineProps({ level: { type: String, required: true } })
const total = useSurvivorship().content.strata.levels.length
const dots = (id, levels) => levels.findIndex((l) => l.id === id) + 1
const levels = useSurvivorship().content.strata.levels
</script>
<template><span class="s-dots" aria-hidden="true">{{ '●'.repeat(dots(level, levels)) }}{{ '○'.repeat(total - dots(level, levels)) }}</span></template>
