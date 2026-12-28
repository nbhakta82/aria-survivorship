<script setup>
/* "Last done": a year in the past. An entry that cannot be one is refused, and never wipes what was saved. */
import { ref } from 'vue'
defineOptions({ inheritAttrs: false })
const props = defineProps({ value: { type: Number, default: null } })
const emit = defineEmits(['save'])
const now = new Date().getFullYear()
const wrong = ref('')
function change(event) {
  const field = event.target
  const year = Number(field.value)
  if (field.value === '' && !field.validity.badInput) { wrong.value = ''; emit('save', null) } else if (Number.isInteger(year) && year >= 1950 && year <= now) { wrong.value = ''; emit('save', year) } else {
    wrong.value = `Not saved: give a year from 1950 to ${now}.`
    field.value = props.value ?? ''
  }
}
</script>
<template>
  <input v-bind="$attrs" type="number" inputmode="numeric" placeholder="yyyy" :value="value ?? ''" @change="change">
  <span v-if="wrong" class="wrong" role="alert">{{ wrong }}</span>
</template>
<style scoped>.wrong { display: block; color: var(--s-red); font-size: .8rem; font-weight: 600; white-space: normal; }</style>
