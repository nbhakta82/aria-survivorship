<script setup>
/* A dose-by-dose table from a topic file. Each cell is [text, 'strong' | 'moderate' | 'none']. */
defineProps({ table: { type: Object, required: true } })
const WORDS = { strong: 'Strong', moderate: 'Moderate' }
</script>

<template>
  <figure class="mb-4">
    <div class="s-scroll s-swipe" tabindex="0" role="region" :aria-label="table.title">
      <table class="s-table">
        <caption class="caption-top fw-semibold text-body">{{ table.title }}</caption>
        <thead>
          <tr>
            <th scope="col" rowspan="2">{{ table.rowHead }}</th>
            <th scope="colgroup" :colspan="table.cols.length">{{ table.colHead }}</th>
          </tr>
          <tr><th v-for="c in table.cols" :key="c" scope="col">{{ c }}</th></tr>
        </thead>
        <tbody>
          <tr v-for="r in table.rows" :key="r.name">
            <th scope="row">{{ r.name }}</th>
            <td v-for="([text, level], i) in r.cells" :key="i" :class="`cell-${level}`">
              {{ text }}<span v-if="WORDS[level]" class="d-block s-small fw-normal">{{ WORDS[level] }}</span>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <figcaption class="s-small mt-2">
      <ul class="legend">
        <li><span class="key cell-strong" aria-hidden="true"></span>Strong: strong recommendation (green)</li>
        <li><span class="key cell-moderate" aria-hidden="true"></span>Moderate: moderate recommendation (yellow)</li>
        <li><span class="key cell-none" aria-hidden="true"></span>Not recommended (grey)</li>
      </ul>
    </figcaption>
  </figure>
</template>

<style scoped>
.s-table { min-width: 32rem; }
.legend { display: flex; flex-wrap: wrap; gap: .25rem 1.25rem; list-style: none; padding: 0; margin: 0; }
.key { display: inline-block; width: .9rem; height: .9rem; border: 1px solid var(--s-muted); margin-right: .35rem; vertical-align: -.1rem; }
@media print { .key, td { print-color-adjust: exact; -webkit-print-color-adjust: exact; } .s-table { min-width: 0; } }
</style>
