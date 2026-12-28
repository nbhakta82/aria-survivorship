<script setup>
import { BASIS } from '../context.js'
defineProps({ basis: { type: String, required: true } })
</script>
<template><span class="s-tag" :class="basis === 'placeholder' ? 'is-placeholder' : basis" :title="BASIS[basis].title">{{ BASIS[basis].label }}<span class="visually-hidden">: {{ BASIS[basis].title }}</span></span></template>
