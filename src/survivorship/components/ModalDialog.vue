<script setup>
import { onMounted, ref } from 'vue'
defineProps({ title: { type: String, required: true } })
const emit = defineEmits(['close'])
const el = ref(null)
onMounted(() => el.value.showModal?.())
</script>
<template>
  <dialog ref="el" :aria-label="title" @close="emit('close')" @click.self="el.close()">
    <div class="d-flex justify-content-between align-items-start gap-3"><h2>{{ title }}</h2><button type="button" class="btn-close" aria-label="Close" @click="el.close()"></button></div>
    <slot :close="() => el.close()" />
  </dialog>
</template>
