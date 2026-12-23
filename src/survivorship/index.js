import './styles/survivorship.css'
import { bundledContent, buildContent } from './content/index.js'
import { SURVIVORSHIP } from './context.js'
import { readSite } from './engine/site.js'

const page = (name, path, load, meta = {}) => ({ name, path, component: load, meta: { survivorship: true, requiresAuth: true, ...meta } })

/**
 * A page that was open while a new version was published asks for files that no longer exist, and the click seems to do
 * nothing. Load the new version and continue to the page the user asked for; the plan is in its address.
 */
export function reloadIfOutdated(error, to, _from, page = window) {
  if (!/dynamically imported module|importing a module script|module script failed|preload CSS/i.test(error?.message || '')) return
  const key = 'survivorship-reloaded'
  let last = 0
  try { last = Number(page.sessionStorage.getItem(key)); page.sessionStorage.setItem(key, String(Date.now())) } catch { /* storage is off */ }
  if (Date.now() - last < 20000) { page.alert('This page could not be loaded. Check the internet connection and try again.'); return }
  page.history.replaceState(page.history.state, '', to.href || to.fullPath)
  page.location.reload()
}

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
  return {
    routes, content,
    install(app) {
      app.provide(SURVIVORSHIP, context)
      app.config.globalProperties.$router?.onError(reloadIfOutdated)
    }
  }
}
export { bundledContent, buildContent }
export { buildPlan } from './engine/plan.js'
export { emptyHistory, applyRegimen } from './engine/history.js'
export { encodePlan, decodePlan } from './engine/codec.js'
export { assignStratum } from './engine/site.js'
export { ariaSite } from './aria/site.js'
export { survivorshipLink, diseaseLink, syncDisease } from './aria/links.js'
