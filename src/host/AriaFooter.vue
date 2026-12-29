<script setup>
import { computed } from 'vue'
import { useRoute } from 'vue-router'

const props = defineProps({
  repo: { type: Object, required: true }
})

const route = useRoute()
const year = new Date().getFullYear()
const partners = ['St. Jude Global', 'SIOP', 'Childhood Cancer International', 'PROS', 'IPSO']
const links = [
  { label: 'About ARIA Guide', href: 'https://aria.stjude.org/about' },
  { label: 'FAQ', href: 'https://aria.stjude.org/faq' },
  { label: 'Terms of Use and Medical Disclaimer', href: 'https://aria.stjude.org/terms-of-use' },
  { label: 'St. Jude Global', href: 'https://global.stjude.org' },
  { label: 'stjude.org', href: 'https://www.stjude.org' },
  { label: 'together.stjude.org', href: 'https://together.stjude.org' }
]

const feedbackUrl = computed(() => {
  const query = new URLSearchParams({
    title: `Feedback on ${route.path}`,
    body: `Page: ${route.path}\n\nDo not include any patient information.\n\n`
  })
  return `https://github.com/${props.repo.owner}/${props.repo.name}/issues/new?${query}`
})
</script>

<template>
  <footer class="ag-footer d-print-none">
    <div class="container">
      <p>The ongoing ARIA global initiative is only made possible through close partnerships with these organizations:</p>
      <ul class="ag-footer__partners">
        <li v-for="partner in partners" :key="partner">{{ partner }}</li>
      </ul>
    </div>
    <div class="ag-footer__bottom"><div class="container">
      <p class="ag-footer__disclaimer">
        This is a prototype for testing, built as a stand-in for the ARIA Guide. It is not for clinical use. Content has
        not completed expert review and is not to replace or direct medical judgment. Users must independently verify all
        content and outputs.
      </p>
      <ul class="ag-footer__links">
        <li v-for="link in links" :key="link.label">
          <a :href="link.href" target="_blank" rel="noopener">{{ link.label }}</a>
        </li>
      </ul>
      <p class="ag-footer__copyright">
        &copy; Copyright {{ year }}. St. Jude Children's Research Hospital, a not-for-profit, section 501(c)(3).
      </p>
    </div></div>
    <a v-if="!['host-review', 'host-screens'].includes(route.name)" class="ag-feedback" :href="feedbackUrl" target="_blank" rel="noopener">
      <i class="far fa-question-circle" aria-hidden="true"></i> <span class="ag-feedback__text">Feedback</span>
      <span class="visually-hidden">(opens GitHub in a new tab)</span>
    </a>
  </footer>
</template>

<style scoped>
.ag-footer {
  clear: both;
  margin-top: 3rem;
  /* room for the floating Feedback button */
  padding: 1.5rem 0 0;
  background: #fff;
  color: #495057;
  font-size: .9rem;
  text-align: center;
}
.ag-footer ul {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  margin: 0 0 1.25rem;
  padding: 0;
  list-style: none;
}
.ag-footer__partners {
  gap: 0.5rem 2.5rem;
  color: #491367;
  font-size: 1rem;
  font-weight: 600;
}
.ag-footer__links {
  gap: 0.25rem 1.5rem;
}
.ag-footer__links a {
  color: #712d91;
  font-weight: 600;
}
.ag-footer__disclaimer {
  font-size: .8rem;
  max-width: 60rem;
  margin-inline: auto;
}
.ag-footer__copyright {
  margin: 0;
}
.ag-feedback {
  position: fixed;
  right: 1rem;
  bottom: 1rem;
  z-index: 1030;
  padding: 0.6rem 1.1rem;
  border: 1px solid #fff;
  border-radius: 2rem;
  background: #491367;
  box-shadow: 0 0.2rem 0.6rem #00000040;
  color: #fff;
  font-weight: 600;
  text-decoration: none;
}
@media (max-width: 575.98px) {
  .ag-feedback {
    display: grid;
    place-items: center;
    width: 44px;
    height: 44px;
    padding: 0;
  }
  .ag-feedback__text {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }
}
.ag-feedback:hover {
  background: #712d91;
  color: #fff;
}
.ag-footer__bottom {
  margin-top: 1rem;
  /* room below the last line for the floating Feedback button */
  padding: 1rem 1rem 4.5rem;
  background: #491367;
  color: #fff;
}
.ag-footer__bottom .ag-footer__disclaimer,
.ag-footer__bottom .ag-footer__copyright,
.ag-footer__bottom a {
  color: #fff;
}
.ag-footer__links a {
  font-size: .9rem;
  font-weight: 400;
  text-decoration: underline;
}
</style>
