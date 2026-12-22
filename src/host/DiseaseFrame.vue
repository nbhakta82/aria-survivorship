<script setup>
// Stand-in for the ARIA disease page: title, five-step bar and breadcrumb around the slot.
import { computed } from 'vue'
import { RouterLink } from 'vue-router'

const props = defineProps({
  diseaseName: { type: String, required: true },
  slug: { type: String, required: true },
  updated: { type: String, default: '' },
  activeStep: { type: String, default: 'survivorship' }
})

const steps = computed(() => [
  { id: 'pre-evaluations', label: 'Pre-evaluations', icon: 'fa-stethoscope', to: `/${props.slug}/pre-evaluations` },
  { id: 'staging-risk', label: 'Staging/Risk', icon: 'fa-exclamation-triangle', to: `/${props.slug}/staging-risk` },
  { id: 'treatment', label: 'Treatment', icon: 'fa-prescription-bottle-alt', to: `/${props.slug}/treatment` },
  { id: 'supportive-care', label: 'Supportive Care', icon: 'fa-hand-holding-medical', to: null },
  { id: 'survivorship', label: 'Survivorship', icon: 'fa-ribbon', to: `/${props.slug}/survivorship` }
])
const current = computed(() => steps.value.find((s) => s.id === props.activeStep))
</script>

<template>
  <div class="container disease-frame">
    <div class="disease-frame__title">
      <h1>{{ diseaseName }}</h1>
      <span v-if="updated" class="badge disease-frame__badge">Updated {{ updated }}</span>
    </div>

    <nav class="disease-steps d-print-none" aria-label="Disease pathway">
      <ol>
        <li v-for="step in steps" :key="step.id" :class="{ active: step.id === activeStep }">
          <RouterLink
            v-if="step.to"
            :to="step.to"
            active-class=""
            exact-active-class=""
            :aria-current="step.id === activeStep ? 'step' : undefined"
          >
            <i class="fas" :class="step.icon" aria-hidden="true"></i> {{ step.label }}
          </RouterLink>
          <span v-else class="disease-steps__disabled">
            <i class="fas" :class="step.icon" aria-hidden="true"></i> {{ step.label }}
            <span class="visually-hidden">(not in this prototype)</span>
          </span>
        </li>
      </ol>
    </nav>

    <nav class="ag-breadcrumb d-print-none" aria-label="Breadcrumb">
      <ol>
        <li><RouterLink to="/">Home</RouterLink></li>
        <li>
          <RouterLink :to="`/${slug}/treatment`" exact-active-class="" :aria-current="undefined">{{
            diseaseName
          }}</RouterLink>
        </li>
        <li v-if="current" aria-current="page">{{ current.label }}</li>
      </ol>
    </nav>

    <slot />
  </div>
</template>

<style scoped>
.disease-frame {
  padding-top: 2rem;
}
.disease-frame__title {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.25rem 0.75rem;
  margin-bottom: 1.75rem;
}
.disease-frame__title h1 {
  margin: 0;
}
.disease-frame__badge {
  background: var(--bs-success);
  font-size: 0.95rem;
  white-space: normal;
}
.disease-steps ol {
  display: flex;
  flex-wrap: wrap;
  gap: 1px;
  margin: 0;
  padding: 0;
  overflow: hidden;
  border-radius: 0.25rem;
  background: #e3d5e9;
  box-shadow: var(--ag-shadow);
  list-style: none;
}
.disease-steps li {
  position: relative;
  display: flex;
  flex: 1 1 9rem;
  background: #fff;
}
.disease-steps a,
.disease-steps__disabled {
  display: flex;
  flex: 1;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  padding: 1rem 0.5rem;
  color: #712d91;
  font-weight: 600;
  text-align: center;
  text-decoration: none;
}
.disease-steps a:hover {
  text-decoration: underline;
}
.disease-steps a:focus-visible {
  outline-offset: -3px;
}
.disease-steps__disabled {
  color: #6c757d;
  cursor: default;
}
.disease-steps li.active {
  background: #e3d5e9;
}
.disease-steps li.active a {
  color: #491367;
}

/* Chevrons pointing into and out of the active step, when the bar is one row */
@media (min-width: 992px) {
  .disease-steps li.active:not(:first-child)::before,
  .disease-steps li.active:not(:last-child)::after {
    content: '';
    position: absolute;
    top: 0;
    bottom: 0;
    z-index: 1;
    width: 14px;
    pointer-events: none;
  }
  .disease-steps li.active::before {
    left: 0;
    background: #fff;
    clip-path: polygon(0 0, 100% 50%, 0 100%);
  }
  .disease-steps li.active::after {
    left: 100%;
    background: #e3d5e9;
    clip-path: polygon(0 0, 100% 50%, 0 100%);
  }
  .disease-steps ol {
    overflow: visible;
  }
}
</style>
