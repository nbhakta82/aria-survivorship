<script setup>
/* One treatment section: "none", "I don't know", and a list the clinician adds to. Doses are optional. */
import { computed } from 'vue'
const props = defineProps({
  id: { type: String, required: true }, title: { type: String, required: true }, hint: { type: String, default: '' }, noneLabel: { type: String, required: true },
  options: { type: Array, required: true }, rows: { type: Array, required: true }, status: { type: String, default: null },
  unit: { type: Function, default: null }, addLabel: { type: String, required: true }, invalid: { type: Boolean, default: false }
})
const emit = defineEmits(['status', 'add', 'remove', 'dose'])
const left = computed(() => props.options.filter((o) => !props.rows.some((r) => r.id === o.id)))
const name = (id) => props.options.find((o) => o.id === id)?.name
function add(e) { if (e.target.value) emit('add', e.target.value); e.target.value = '' }
const number = (v) => (v === '' || Number.isNaN(Number(v)) || Number(v) < 0 ? null : Number(v))
</script>
<template>
  <fieldset :id="id" :class="{ bad: invalid }">
    <legend>{{ title }}</legend>
    <p v-if="hint" class="s-small s-muted">{{ hint }}</p>
    <div class="d-flex flex-wrap gap-4">
      <div class="form-check"><input :id="`${id}-none`" class="form-check-input" type="checkbox" :checked="status === 'no'" @change="emit('status', $event.target.checked ? 'no' : rows.length ? 'yes' : null)"><label class="form-check-label" :for="`${id}-none`">{{ noneLabel }}</label></div>
      <div class="form-check"><input :id="`${id}-unknown`" class="form-check-input" type="checkbox" :checked="status === 'unknown'" @change="emit('status', $event.target.checked ? 'unknown' : rows.length ? 'yes' : null)"><label class="form-check-label" :for="`${id}-unknown`">I don't know, or the list may be incomplete</label></div>
    </div>
    <template v-if="status !== 'no'">
      <ul v-if="rows.length" class="list-unstyled mb-2">
        <li v-for="r in rows" :key="r.id" class="item">
          <span class="name">{{ name(r.id) }} <span v-if="r.assumed" class="s-pill is-unknown">Assumed</span></span>
          <span v-if="unit" class="dose"><label class="visually-hidden" :for="`${id}-${r.id}`">Total dose of {{ name(r.id) }} in {{ unit(r.id) }}</label><input :id="`${id}-${r.id}`" class="form-control" type="number" min="0" step="any" inputmode="decimal" placeholder="Dose not known" :value="r.dose ?? ''" @change="emit('dose', r.id, number($event.target.value))"><span class="s-small">{{ unit(r.id) }}</span></span>
          <button type="button" class="btn btn-link" @click="emit('remove', r.id)">Remove<span class="visually-hidden"> {{ name(r.id) }}</span></button>
        </li>
      </ul>
      <label class="form-label" :for="`${id}-add`">{{ addLabel }}</label>
      <select :id="`${id}-add`" class="form-select" @change="add"><option value="">Select</option><option v-for="o in left" :key="o.id" :value="o.id">{{ o.name }}</option></select>
    </template>
  </fieldset>
</template>
<style scoped>
fieldset.bad { border-left: 4px solid var(--s-red); padding-left: .75rem; }
.item { display: flex; flex-wrap: wrap; align-items: center; gap: .5rem 1rem; padding: .5rem 0; border-bottom: 1px solid var(--s-line); } .name { flex: 1 1 12rem; font-weight: 600; } .dose { display: flex; align-items: center; gap: .5rem; } .dose input { width: 10rem; } .form-select { max-width: 26rem; }
</style>
