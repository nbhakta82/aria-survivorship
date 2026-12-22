import './styles/survivorship.css'
import { bundledContent, buildContent } from './content/index.js'
import { SURVIVORSHIP } from './context.js'
import { readSite } from './engine/site.js'

const page = (name, path, load, meta = {}) => ({ name, path, component: load, meta: { survivorship: true, requiresAuth: true, ...meta } })

/**
 * The one entry point for the host site.
 *   const survivorship = createSurvivorship({ ...options })
 *   router: [...routes, ...survivorship.routes];  app.use(survivorship)
 * Options are described in docs/INTEGRATION.md. Needs Vue, Vue Router, Pinia and Bootstrap from the host.
 */
export function createSurvivorship(options = {}) {
  const content = options.content ? buildContent(options.content) : bundledContent
  const context = {
    content,
    repo: options.repo || null,
    review: options.review ?? Boolean(options.repo),
    site: () => readSite(options.site?.() || null, content),
    estimateExposures: options.estimateExposures || null,
    planUrl: options.planUrl || null,
    onDisease: options.onDisease || (() => {}),
    track: options.track || (() => {})
  }
  const base = options.basePath || '/care-book/survivorship'
  const routes = [
    page('surv-landing', base, () => import('./views/LandingView.vue')),
    page('surv-learn', `${base}/learn/:slug`, () => import('./views/LearnView.vue')),
    page('surv-late-effects', `${base}/late-effects`, () => import('./views/LateEffectsView.vue')),
    page('surv-topic', `${base}/late-effects/:topic`, () => import('./views/TopicView.vue')),
    page('surv-regimens', `${base}/regimens`, () => import('./views/RegimensView.vue')),
    page('surv-plan-intro', `${base}/care-plan`, () => import('./views/PlanIntroView.vue')),
    page('surv-generator', `${base}/care-plan/new`, () => import('./views/GeneratorView.vue')),
    page('surv-plan', `${base}/care-plan/view`, () => import('./views/CarePlanView.vue')),
    page('surv-resources', `${base}/resources`, () => import('./views/ResourcesView.vue')),
    page('surv-disease', '/:cancer/survivorship/:planId?', () => import('./views/DiseaseSurvivorshipView.vue'), { host: 'disease' })
  ]
  return { routes, content, install: (app) => app.provide(SURVIVORSHIP, context) }
}
export { bundledContent, buildContent }
export { buildPlan } from './engine/plan.js'
export { emptyHistory, applyRegimen } from './engine/history.js'
export { encodePlan, decodePlan } from './engine/codec.js'
export { assignStratum } from './engine/site.js'
export { ariaSite } from './aria/site.js'
export { survivorshipLink, diseaseLink, syncDisease } from './aria/links.js'
