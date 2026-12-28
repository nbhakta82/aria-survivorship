// The changed screens: what is due comes first, "Mark done", and nothing is lost on paper. See docs/UI-DEVIATIONS.md.
import { createApp, h, nextTick } from 'vue'
import { createPinia } from 'pinia'
import { createRouter, createMemoryHistory, RouterView } from 'vue-router'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import { buildPlan, createSurvivorship, decodePlan, encodePlan, applyRegimen, emptyHistory, bundledContent as content } from '../src/survivorship/index.js'
import { planCode, planRoute } from '../src/survivorship/address.js'

const now = new Date().getFullYear()
const patient = () => {
  const { set, regimen } = content.findRegimen('HOD-C-3')
  const { history } = applyRegimen({ ...emptyHistory(now), sex: 'female', yob: now - 19, yod: now - 7, eot: now - 6 }, set, regimen)
  history.rt = { status: 'yes', sites: [{ site: 'chest', dose: 21 }], end: null }
  history.conditions = { status: 'unknown', items: [] }
  return history
}

let app
async function open(history) {
  window.scrollTo = vi.fn()
  const module = createSurvivorship()
  const router = createRouter({ history: createMemoryHistory(), routes: module.routes })
  app = createApp({ render: () => h(RouterView) }).use(createPinia()).use(router).use(module)
  document.body.innerHTML = '<div id="app"></div>'
  await router.push(planRoute(encodePlan(history)))
  app.mount('#app')
  await vi.waitFor(() => expect(document.querySelector('table.due')).toBeTruthy(), { timeout: 15000 })
  return { router }
}
const settle = async () => { await nextTick(); await new Promise((r) => setTimeout(r, 30)); await nextTick() }
const rows = () => [...document.querySelectorAll('table.due tr[data-test]')].map((tr) => tr.dataset.test)
const button = (scope, start) => [...scope.querySelectorAll('button')].find((b) => b.textContent.trim().startsWith(start))

beforeEach(() => { app?.unmount(); app = null })

describe('the care plan, what is due first', () => {
  test('the table holds every test and examination that is due, and questions that are open stay visible', async () => {
    const history = patient()
    await open(history)
    const visit = buildPlan(history, content).visit(now)
    const due = [...visit.due, ...visit.clinical.filter((c) => c.row.test.id !== 'history_physical')].map((c) => c.row.test.id)
    expect(rows().sort()).toEqual(due.sort())
    expect(visit.unknown.length).toBeGreaterThan(0)
    const note = document.querySelector('#unanswered').textContent
    for (const e of visit.unknown) expect(note).toContain(e.cell.name || e.row.test.name)
    expect(document.querySelector('[aria-labelledby=due]').textContent).toContain(`${visit.unknown.length} more may be due`)
  }, 30000)

  test('"Mark done" records the year only and can be undone', async () => {
    const history = patient()
    const { router } = await open(history)
    const link = router.currentRoute.value.fullPath
    const first = rows()[0]
    button(document.querySelector(`tr[data-test="${first}"]`), 'Mark done').click()
    await settle()
    const saved = decodePlan(planCode(router.currentRoute.value), content)
    expect(saved.lastDone).toEqual({ [first]: now })
    expect(rows()).not.toContain(first)
    button(document.querySelector('[role=status] .s-note'), 'Undo').click()
    await settle()
    expect(router.currentRoute.value.fullPath).toBe(link)
    expect(rows()).toContain(first)
  }, 30000)

  test('paper still has the diagnostic evaluations, the full summary and every test in full', async () => {
    const history = patient()
    await open(history)
    const visit = buildPlan(history, content).visit(now)
    const paper = document.querySelector('#v4').closest('section')
    expect(paper.querySelectorAll('li.line')).toHaveLength(visit.due.length + visit.unknown.length + visit.selective.length + visit.notAdvised.length)
    expect(document.querySelector('#plan-details #sum').textContent).toBe('Treatment summary')
  }, 30000)
})

describe('the late effects table', () => {
  test('a test that is not advised is never listed as if it were', async () => {
    window.scrollTo = vi.fn()
    const module = createSurvivorship()
    const router = createRouter({ history: createMemoryHistory(), routes: module.routes })
    app = createApp({ render: () => h(RouterView) }).use(createPinia()).use(router).use(module)
    document.body.innerHTML = '<div id="app"></div>'
    await router.push('/care-book/survivorship/late-effects')
    app.mount('#app')
    await vi.waitFor(() => expect(document.querySelector('table.effects')).toBeTruthy(), { timeout: 15000 })
    let checked = 0
    for (const row of document.querySelectorAll('table.effects tr')) {
      const href = row.querySelector('[data-kind=topic] a')?.getAttribute('href')
      if (!href) continue
      const topic = content.topicById[href.split('/').pop()]
      const words = [...row.querySelectorAll('[data-label="Tests and checks"] li')].map((li) => li.textContent)
      for (const id of new Set(topic.surveillance.map((x) => x.test))) {
        const never = topic.surveillance.filter((x) => x.test === id).every((x) => x.schedule.none)
        const name = content.testById[id].name
        if (never) { expect(words).toContain(`${name}: not routinely recommended`); checked++ } else expect(words).not.toContain(`${name}: not routinely recommended`)
      }
    }
    expect(checked).toBeGreaterThan(0)
  }, 30000)
})
