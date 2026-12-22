<script setup>
/* Opens an existing plan from a pasted link or code. */
import { ref, useId } from 'vue'
import { useRouter } from 'vue-router'
import { useSurvivorship } from '../context.js'
import { decodePlan } from '../engine/codec.js'
import { planRoute } from '../address.js'
const { content } = useSurvivorship()
const router = useRouter()
const uid = useId()
const link = ref('')
const error = ref('')
function open() {
  const text = link.value.trim()
  const found = text.match(/[?&#]p=([^&#\s]*)/)
  const code = found ? found[1] : /^[A-Za-z0-9_-]+$/.test(text) ? text : ''
  if (!code) { error.value = text ? 'This does not look like a plan link or code. Copy the whole link and try again.' : 'Paste a plan link or code first.'; return }
  try { decodePlan(code, content) } catch (e) { error.value = e.message; return }
  error.value = ''
  router.push(planRoute(code))
}
</script>
<template>
  <form novalidate @submit.prevent="open">
    <label class="form-label" :for="uid">Paste the plan link or code</label>
    <div class="d-flex flex-wrap gap-2"><input :id="uid" v-model="link" type="text" class="form-control" style="flex:1 1 14rem;max-width:32rem" autocomplete="off" spellcheck="false" :aria-invalid="Boolean(error)" :aria-describedby="error ? `${uid}-e` : undefined"><button type="submit" class="btn btn-primary">Open plan</button></div>
    <p v-if="error" :id="`${uid}-e`" class="s-note error mt-2 mb-0" role="alert">{{ error }}</p>
  </form>
</template>
