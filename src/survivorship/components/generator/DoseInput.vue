<script setup>
/* A dose field that keeps what is typed as it is, and says so when the number is not clear. */
import { computed, ref, useId, watch } from 'vue'
import { readDose } from '../../engine/number.js'
defineOptions({ inheritAttrs: false })
const props = defineProps({ modelValue: { type: Number, default: null } })
const emit = defineEmits(['update:modelValue'])
const uid = useId()
const text = ref(props.modelValue ?? '')
const unclear = computed(() => readDose(text.value) === undefined)
const twoWays = computed(() => /^\d{1,3},\d{3}$/.test(String(text.value).trim()))
watch(() => props.modelValue, (v) => { if ((readDose(text.value) ?? null) !== v) text.value = v ?? '' })
</script>
<template>
  <span class="field"><input v-bind="$attrs" v-model="text" class="form-control" type="text" inputmode="decimal" autocomplete="off" placeholder="Dose not known" :aria-invalid="unclear || undefined" :aria-describedby="unclear ? uid : undefined" @input="emit('update:modelValue', readDose($event.target.value) ?? null)">
    <span v-if="unclear" :id="uid" class="s-small why" role="alert">{{ twoWays ? `Write ${String(text).trim().replace(',', '')} or ${Number(String(text).trim().replace(',', '.'))}` : 'Write a number, for example 37.5' }}</span></span>
</template>
<style scoped>.field { display: inline-block; } .why { display: block; color: var(--s-red); font-weight: 600; } input[aria-invalid] { border-bottom-color: var(--s-red) !important; }</style>
