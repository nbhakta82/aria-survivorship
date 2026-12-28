<script setup>
/* The five places of the module, on every page, with the messages about loading. */
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import { routeState } from '../route-state.js'

const route = useRoute()
const PLACES = [
  { id: 'plans', label: 'Care plans', icon: 'fa-clipboard-list', to: { name: 'surv-plan-intro' }, pages: ['surv-plan-intro', 'surv-generator', 'surv-plan'] },
  { id: 'late', label: 'Late effects', icon: 'fa-search', to: { name: 'surv-late-effects' }, pages: ['surv-late-effects', 'surv-topic'] },
  { id: 'cancer', label: 'By cancer', icon: 'fa-ribbon', to: { name: 'surv-regimens' }, pages: ['surv-regimens', 'surv-disease'] },
  { id: 'tools', label: 'Tools', icon: 'fa-tools', to: { name: 'surv-resources' }, pages: ['surv-resources'] },
  { id: 'learn', label: 'Learn', icon: 'fa-seedling', to: { name: 'surv-learn', params: { slug: 'what' } }, pages: ['surv-learn'] }
]
const here = computed(() => PLACES.find((p) => p.pages.includes(route.name))?.id)
const stillOffline = ref(false)
function retry() {
  stillOffline.value = window.navigator.onLine === false
  if (stillOffline.value) return
  window.history.pushState(window.history.state, '', routeState.failed.href || routeState.failed.fullPath)
  window.location.reload()
}
</script>
<template>
  <nav class="s-module no-print" aria-label="Survivorship">
    <ul>
      <li v-for="p in PLACES" :key="p.id"><RouterLink :to="p.to" :class="{ on: here === p.id }" :aria-current="here === p.id ? (route.name === p.to.name ? 'page' : 'true') : undefined"><i class="fas" :class="p.icon" aria-hidden="true"></i><span>{{ p.label }}</span></RouterLink></li>
    </ul>
  </nav>
  <div class="notice no-print" role="status">
    <p v-if="routeState.loading" class="s-note mb-0">Loading the page.</p>
    <div v-else-if="routeState.failed" class="s-note error mb-0">
      <p><strong>This page could not be loaded.</strong> Check the connection and try again.<template v-if="stillOffline"> There is still no connection.</template></p>
      <button type="button" class="btn btn-outline-primary" @click="retry">Try again</button>
    </div>
  </div>
</template>
<style scoped>
.s-module { margin: 0 0 .75rem; }
.s-module ul { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); list-style: none; margin: 0; padding: 0; background: #fff; border-radius: .25rem; box-shadow: 0 .2rem .4rem #00000026; }
.s-module li + li { border-left: 1px solid #712d9133; }
.ag-surv .s-module a:not(.btn):not(.s-tile):not(.s-tab) { display: flex; align-items: center; justify-content: center; gap: .4rem; height: 100%; min-height: 44px; padding: .3rem .25rem; text-align: center; color: var(--s-primary); font-weight: 600; text-decoration: none; border-bottom: 4px solid transparent; }
.ag-surv .s-module a:not(.btn):not(.s-tile):not(.s-tab):hover { background: var(--s-lilac-soft); }
.ag-surv .s-module a.on:not(.btn):not(.s-tile):not(.s-tab) { border-bottom-color: var(--s-yellow); background: var(--s-lilac); color: var(--s-dark); }
@media (max-width: 767.98px) { .s-module i { display: none; } .ag-surv .s-module a:not(.btn):not(.s-tile):not(.s-tab) { font-size: .8rem; line-height: 1.2; } }
.notice { position: fixed; left: 1rem; right: 1rem; bottom: 1rem; max-width: 32rem; margin: 0 auto; z-index: 1040; }
.notice .s-note { box-shadow: 0 .4rem .9rem #0003; }
</style>
