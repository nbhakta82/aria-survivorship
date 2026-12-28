<script setup>
import { computed, nextTick, ref, watch } from 'vue'
import { RouterView, useRoute } from 'vue-router'
import AriaFooter from './AriaFooter.vue'
import AriaHeader from './AriaHeader.vue'
import DiseaseFrame from './DiseaseFrame.vue'
import { diseaseName, updatedDate } from './diseases'

defineProps({
  repo: { type: Object, required: true }
})

const route = useRoute()
const main = ref(null)

const frame = computed(() => {
  if (route.meta.host !== 'disease') return null
  const slug = route.params.cancer
  return {
    slug,
    diseaseName: diseaseName(slug),
    updated: updatedDate(slug),
    activeStep: route.meta.step || 'survivorship'
  }
})

// A plain #main-content link would be read as a route by the hash router
function skip() {
  main.value.focus()
  main.value.scrollIntoView()
}

// After following a link in the header or footer, move keyboard users to the new page
watch(
  () => route.path,
  async () => {
    const from = document.activeElement
    await nextTick()
    if (!main.value.contains(document.activeElement) && from !== document.body) {
      main.value.focus({ preventScroll: true })
    }
  }
)
</script>

<template>
  <a class="skip-link d-print-none" href="#main-content" @click.prevent="skip">Skip to main content</a>
  <AriaHeader />
  <!-- The header does not print, so paper needs its own warning -->
  <p class="d-none d-print-block print-warning">Prototype for testing. Not for clinical use.</p>
  <main id="main-content" ref="main" tabindex="-1">
    <RouterView v-slot="{ Component }">
      <DiseaseFrame v-if="frame" v-bind="frame">
        <component :is="Component" />
      </DiseaseFrame>
      <component :is="Component" v-else />
    </RouterView>
  </main>
  <AriaFooter :repo="repo" />
</template>

<style>
#app {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
}
#app > main {
  flex: 1;
  min-height: 80vh;
}
#app > main:focus {
  outline: none;
}
@media (min-width: 1270px) {
  #app .container {
    max-width: 1270px;
  }
}
@media print {
  .print-warning {
    margin: 0 0 .5rem;
    font-weight: 600;
  }
  /* Repeats on every page where the browser supports it (Chrome, Edge) */
  @page {
    @bottom-center {
      content: 'Prototype for testing. Not for clinical use.';
      font: .8rem Arial, sans-serif;
    }
  }
}
.skip-link {
  position: absolute;
  top: -10rem;
  left: 0.5rem;
  z-index: 1100;
  padding: 0.5rem 1rem;
  border-radius: 0.25rem;
  background: #fff;
  font-weight: 600;
}
.skip-link:focus {
  top: 0.5rem;
}
</style>
