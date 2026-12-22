<script setup>
/* A number field that reports every keystroke without rewriting what is being typed ("0.0" on the way to "0.05"). */
import { ref, watch } from 'vue'
const props = defineProps({ modelValue: { type: Number, default: null } })
const emit = defineEmits(['update:modelValue'])
const read = (v) => (v === '' || v === null || Number.isNaN(Number(v)) || Number(v) < 0 ? null : Number(v))
const text = ref(props.modelValue ?? '')
watch(() => props.modelValue, (v) => { if (read(text.value) !== v) text.value = v ?? '' })
</script>
<template><input v-model="text" class="form-control" type="number" min="0" step="any" inputmode="decimal" placeholder="Dose not known" @input="emit('update:modelValue', read($event.target.value))"></template>
