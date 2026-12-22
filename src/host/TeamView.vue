<script setup>
import { onMounted, onUnmounted, ref } from 'vue'
import { loadTeam } from './team.js'
const props = defineProps({ repo: { type: Object, default: () => ({ owner: 'nbhakta82', name: 'aria-survivorship' }) } })
const team = ref(null)
const base = `https://github.com/${props.repo.owner}/${props.repo.name}`
const load = async () => { team.value = await loadTeam({ owner: props.repo.owner, repo: props.repo.name }) }
let timer
onMounted(() => { load(); timer = setInterval(load, 120000) })
onUnmounted(() => clearInterval(timer))
const ago = (t) => { if (!t) return ''; const h = (Date.now() - new Date(t)) / 36e5; return h < 1 ? 'less than an hour ago' : h < 24 ? `${Math.round(h)} hours ago` : `${Math.round(h / 24)} days ago` }
</script>
<template>
  <div class="container py-4">
    <h1>Who is working on what</h1>
    <p class="lead fs-6">Before anyone changes a part of the tool, they check it out here. While it is checked out, changes to that part by other people are stopped until it is handed back.</p>
    <p v-if="!team" role="status">Loading from GitHub</p>
    <template v-else>
      <p v-if="team.rateLimited" class="alert alert-warning">GitHub limits how often this page can ask. Try again in a few minutes, or <a :href="`${base}/issues?q=is%3Aopen+label%3Acheck-out`">see the list on GitHub</a>.</p>
      <p v-else-if="team.error" class="alert alert-warning">The list could not be loaded. <a :href="`${base}/issues?q=is%3Aopen+label%3Acheck-out`">See it on GitHub</a>.</p>
      <h2 class="h4 mt-4">Checked out now</h2>
      <p v-if="!team.checkouts.length && !team.error">Nothing is checked out. Every part is free.</p>
      <div class="row g-3"><div v-for="c in team.checkouts" :key="c.issueUrl" class="col-md-6"><article class="card h-100"><div class="card-body"><h3 class="h5">{{ c.area }} <span v-if="c.stale" class="badge text-bg-warning">Quiet for 2 days</span></h3><p class="mb-1">{{ c.what }}</p><p class="mb-2 small">{{ c.person }}<template v-if="c.agent"> with {{ c.agent }}</template>, since {{ ago(c.since) }}; last activity {{ ago(c.lastActivity) }}</p><a :href="c.issueUrl" target="_blank" rel="noopener">Message them</a></div></article></div></div>
      <h2 class="h4 mt-4">Changes ready to look at</h2>
      <p v-if="!team.pulls.length">No changes are waiting.</p>
      <ul class="list-group"><li v-for="p in team.pulls" :key="p.url" class="list-group-item d-flex flex-wrap justify-content-between gap-2"><span>{{ p.title }} <span class="small text-secondary">{{ p.person }}, {{ ago(p.updated) }}</span></span><span class="d-flex gap-3"><a v-if="p.previewUrl" :href="p.previewUrl">Try it</a><a :href="p.url" target="_blank" rel="noopener">Read and approve</a></span></li></ul>
      <h2 class="h4 mt-4">Latest changes in the live prototype</h2>
      <ul><li v-for="r in team.recent" :key="r.url"><a :href="r.url" target="_blank" rel="noopener">{{ r.message }}</a> <span class="small text-secondary">{{ r.person }}, {{ ago(r.when) }}</span></li></ul>
      <h2 class="h4 mt-4">Take part</h2>
      <ul><li><strong>Only comment:</strong> use "Comment on this" on any page. It opens a short form on GitHub.</li><li><strong>Change something:</strong> follow <a :href="`${base}/blob/main/docs/WORKING-TOGETHER.md`" target="_blank" rel="noopener">Working together</a>. Your AI agent does the check-out for you.</li></ul>
    </template>
  </div>
</template>
