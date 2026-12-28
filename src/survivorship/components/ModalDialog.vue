<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'
defineProps({ title: { type: String, required: true } })
const emit = defineEmits(['close'])
const el = ref(null)
/* The page behind stays where it is while the window is open */
let before = ''
onMounted(() => { before = document.documentElement.style.overflow; document.documentElement.style.overflow = 'hidden'; el.value.showModal?.() })
onBeforeUnmount(() => { document.documentElement.style.overflow = before })
</script>
<template>
  <dialog ref="el" :aria-label="title" @close="emit('close')" @click.self="el.close()">
    <div class="d-flex justify-content-between align-items-start gap-3"><h2>{{ title }}</h2><button type="button" class="btn-close" aria-label="Close" @click="el.close()"></button></div>
    <slot :close="() => el.close()" />
  </dialog>
</template>
