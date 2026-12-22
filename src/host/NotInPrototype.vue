<script setup>
import { RouterLink } from 'vue-router'
</script>

<template>
  <div class="container py-4">
    <div class="card p-4 text-center">
      <p class="display-5 text-primary mb-3" aria-hidden="true"><i class="fas fa-tools"></i></p>
      <h1>This page is not part of the prototype</h1>
      <p>Only the new Survivorship section was built here. Everything else is in the live ARIA Guide.</p>
      <div class="d-flex flex-wrap justify-content-center gap-2">
        <a class="btn btn-primary" href="https://aria.stjude.org" target="_blank" rel="noopener">
          Open the live ARIA Guide <i class="fas fa-external-link-alt ms-1" aria-hidden="true"></i>
          <span class="visually-hidden">(new tab)</span>
        </a>
        <RouterLink class="btn btn-outline-primary" to="/care-book/survivorship">Go to Survivorship</RouterLink>
        <RouterLink class="btn btn-outline-primary" to="/">Prototype home</RouterLink>
      </div>
    </div>
  </div>
</template>
