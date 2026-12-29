import { createApp } from 'vue'
import { createPinia } from 'pinia'
import { createRouter, createWebHashHistory } from 'vue-router'
import 'bootstrap/dist/css/bootstrap.min.css'
import 'bootstrap/dist/js/bootstrap.bundle.min.js'
import '@fortawesome/fontawesome-free/css/all.min.css'
import './aria-theme.css'
import { createSurvivorship } from '../survivorship/index.js'
import App from './App.vue'
import DiseaseFrame from './DiseaseFrame.vue'
import HomeView from './HomeView.vue'
import NotInPrototype from './NotInPrototype.vue'
import TreatmentStub from './TreatmentStub.vue'
import { DISEASES, findPlan, plansFor } from './diseases'
import { currentSite } from './site'

const repo = { owner: 'nbhakta82', name: 'aria-survivorship' }
const survivorship = createSurvivorship({ repo, site: currentSite })
const slugs = DISEASES.map((d) => d.slug).join('|')

const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: '/', name: 'host-home', component: HomeView },
    {
      path: `/:cancer(${slugs})/treatment/:planId?`,
      name: 'host-treatment',
      component: TreatmentStub,
      meta: { host: 'disease', step: 'treatment', title: 'Treatment' },
      props: ({ params }) => ({
        slug: params.cancer,
        planId: params.planId || '',
        regimen: findPlan(params.cancer, params.planId),
        plans: plansFor(params.cancer)
      })
    },
    ...survivorship.routes,
    { path: '/site-settings', name: 'host-site', component: () => import('./SiteView.vue'), meta: { title: 'Site resources' } },
    { path: '/team', name: 'host-team', component: () => import('./TeamView.vue'), meta: { title: 'Who is working' } },
    {
      path: '/review',
      name: 'host-review',
      component: () => import('./ReviewView.vue'),
      meta: { title: 'Questions for clinical experts' }
    },
    { path: '/review/screens', name: 'host-screens', component: () => import('./ScreensReviewView.vue'), meta: { title: 'Questions on screens and design' } },
    { path: '/:pathMatch(.*)*', name: 'host-missing', component: NotInPrototype }
  ],
  scrollBehavior(to, from, saved) {
    if (saved) return saved
    if (to.path !== from.path) return { top: 0 }
    return false
  }
})

router.afterEach((to) => {
  document.title = to.meta.title ? `${to.meta.title} | ARIA Guide prototype` : 'ARIA Guide | Survivorship prototype'
})

createApp(App, { repo }).use(createPinia()).use(router).use(survivorship).mount('#app')
