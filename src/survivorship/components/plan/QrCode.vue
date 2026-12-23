<script setup>
import { computed } from 'vue'
import qrcode from 'qrcode-generator'
const props = defineProps({ text: { type: String, required: true }, label: { type: String, default: 'QR code for this care plan' } })
const code = computed(() => { try { const q = qrcode(0, 'L'); q.addData(props.text); q.make(); const n = q.getModuleCount(); let d = ''; for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c} ${r}h1v1h-1z`; return { n, d } } catch { return null } })
const side = computed(() => (code.value.n + 8) * Math.max(2, Math.floor(260 / (code.value.n + 8))))
</script>
<template><svg v-if="code" role="img" :aria-label="label" :width="side" :height="side" :viewBox="`-4 -4 ${code.n + 8} ${code.n + 8}`" shape-rendering="crispEdges"><rect x="-4" y="-4" :width="code.n + 8" :height="code.n + 8" fill="#fff" /><path :d="code.d" fill="#000" /></svg><p v-else class="s-small s-muted">This plan is too long for a QR code. Use the link.</p></template>
