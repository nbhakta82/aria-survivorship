<script setup>
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import AppCrumbs from '../components/AppCrumbs.vue'
import ModuleNav from '../components/ModuleNav.vue'
import CommentLink from '../components/CommentLink.vue'
import { useSurvivorship } from '../context.js'

const { content } = useSurvivorship()
const route = useRoute()
const pages = content.learn.pages
const page = computed(() => pages.find((p) => p.slug === route.params.slug))
const next = computed(() => pages.find((p) => p.slug === page.value?.next))
const others = computed(() => pages.filter((p) => p !== page.value))
</script>

<template>
  <div class="ag-surv container">
    <ModuleNav />

    <article v-if="page">
      <h1>{{ page.title }}</h1>
    <AppCrumbs :current="page ? page.title : 'Page not found'" />
      <p class="s-lead">{{ page.lead }}</p>
      <p class="s-note warn draft">{{ content.learn.status }}.</p>

      <section v-for="b in page.blocks" :key="b.h" class="s-card">
        <h2>{{ b.h }}</h2>
        <p v-if="b.p">{{ b.p }}</p>
        <ul v-if="b.list" class="s-list">
          <li v-for="item in b.list" :key="item">{{ item }}</li>
        </ul>
        <p v-if="b.source" class="s-small mb-0">Source: <a :href="b.source.url" target="_blank" rel="noopener">{{ b.source.text }}</a></p>
      </section>

      <section v-if="page.journey" class="mb-4" aria-labelledby="surv-journey">
        <h2 id="surv-journey">The survivorship journey</h2>
        <ol class="steps">
          <li v-for="([name, text], i) in page.journey" :key="name">
            <span class="num" aria-hidden="true">{{ i + 1 }}</span>
            <span><strong class="d-block">{{ name }}</strong><span class="s-small s-muted">{{ text }}</span></span>
          </li>
        </ol>
      </section>

      <div class="d-flex flex-wrap gap-2 mb-4 no-print">
        <RouterLink v-if="next" class="btn btn-primary" :to="{ name: 'surv-learn', params: { slug: next.slug } }">Next: {{ next.title }}</RouterLink>
        <template v-else>
          <RouterLink class="btn btn-primary" :to="{ name: 'surv-generator' }">Generate a care plan</RouterLink>
          <RouterLink class="btn btn-outline-primary" :to="{ name: 'surv-late-effects' }">Browse late effects</RouterLink>
        </template>
      </div>

      <nav aria-labelledby="surv-more-pages" class="no-print">
        <h2 id="surv-more-pages">More to read</h2>
        <ul class="s-list mb-3">
          <li v-for="p in others" :key="p.slug"><RouterLink :to="{ name: 'surv-learn', params: { slug: p.slug } }">{{ p.title }}</RouterLink></li>
        </ul>
      </nav>
      <CommentLink :id="`learn/${page.slug}`" />
    </article>

    <div v-else>
      <h1>Page not found</h1>
      <p>There is no page with this address. Choose one of these instead.</p>
      <ul class="s-list">
        <li v-for="p in pages" :key="p.slug"><RouterLink :to="{ name: 'surv-learn', params: { slug: p.slug } }">{{ p.title }}</RouterLink></li>
      </ul>
    </div>
  </div>
</template>

<style scoped>
.draft { display: inline-block; font-size: .9rem; }
.steps { display: flex; flex-direction: column; gap: .75rem; list-style: none; padding: 0; margin: 0; }
.steps li { display: flex; gap: .75rem; align-items: flex-start; position: relative; }
.steps li:not(:last-child)::after { content: ''; position: absolute; background: var(--s-lilac); left: calc(1.125rem - 1px); top: 2.25rem; bottom: -.75rem; width: 2px; }
.num { flex: none; width: 2.25rem; height: 2.25rem; border-radius: 50%; display: grid; place-items: center; background: var(--s-primary); color: #fff; font-weight: 600; }
@media (min-width: 768px) {
  .steps { flex-direction: row; }
  .steps li { flex: 1 1 0; flex-direction: column; align-items: center; text-align: center; min-width: 0; }
  .steps li:not(:last-child)::after { left: calc(50% + 1.125rem); right: calc(-50% - .75rem + 1.125rem); top: calc(1.125rem - 1px); bottom: auto; width: auto; height: 2px; }
}
</style>
