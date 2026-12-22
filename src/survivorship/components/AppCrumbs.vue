<script setup>
defineProps({ trail: { type: Array, default: () => [] }, current: { type: String, required: true } })
</script>
<template>
  <nav aria-label="Breadcrumb" class="no-print">
    <ol class="s-crumbs">
      <li><RouterLink :to="{ name: 'surv-landing' }">Survivorship care</RouterLink></li>
      <li v-for="t in trail" :key="t.label"><RouterLink :to="t.to">{{ t.label }}</RouterLink></li>
      <li aria-current="page">{{ current }}</li>
    </ol>
  </nav>
</template>
