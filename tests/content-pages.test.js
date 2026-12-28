import { afterEach, describe, expect, test, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { createMemoryHistory, createRouter, RouterView } from 'vue-router'
import { createSurvivorship } from '../src/survivorship/index.js'
import { useHistoryStore } from '../src/survivorship/store.js'
import BasisTag from '../src/survivorship/components/BasisTag.vue'

enableAutoUnmount(afterEach)

const base = '/care-book/survivorship'

async function open(path) {
  const survivorship = createSurvivorship()
  const router = createRouter({ history: createMemoryHistory(), routes: survivorship.routes })
  const pinia = createPinia()
  router.push(path)
  await router.isReady()
  const wrapper = mount(RouterView, { global: { plugins: [pinia, router, survivorship] } })
  await flushPromises()
  return { wrapper, router, content: survivorship.content, store: useHistoryStore(pinia) }
}
const names = (wrapper, kind = 'topic') => wrapper.findAll(`[data-kind="${kind}"]`).map((li) => li.text().replace(/^\*+/, ''))
const lists = (wrapper, name, kind) => names(wrapper, kind).some((t) => t.startsWith(name))

describe('late effects filter', () => {
  test('the URL query drives the filter', async () => {
    const { wrapper, content } = await open(`${base}/late-effects?f=site:chest`)
    expect(lists(wrapper, 'Cardiomyopathy')).toBe(true)
    expect(lists(wrapper, 'Nephrotoxicity')).toBe(false)
    expect(lists(wrapper, 'Fatigue')).toBe(true)
    expect(wrapper.find('input[value="site:chest"]').element.checked).toBe(true)
    expect(names(wrapper).length).toBeLessThan(content.topics.length)
  })

  test('ticking updates the URL, agents match their class, Clear all resets', async () => {
    const { wrapper, router, content } = await open(`${base}/late-effects`)
    expect(names(wrapper)).toHaveLength(content.topics.length)
    await wrapper.find('input[value="agent:daunorubicin"]').setValue(true)
    await flushPromises()
    expect(router.currentRoute.value.query.f).toBe('agent:daunorubicin')
    expect(lists(wrapper, 'Cardiomyopathy')).toBe(true)
    expect(lists(wrapper, 'Ototoxicity')).toBe(false)
    await wrapper.findAll('button').find((b) => b.text() === 'Clear all').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.query.f).toBeUndefined()
    expect(names(wrapper)).toHaveLength(content.topics.length)
  })

  test('a search word stays in the address, and Clear all removes it with the filters', async () => {
    const { wrapper, router } = await open(`${base}/late-effects?f=site:chest`)
    await wrapper.find('input[type=search]').setValue('cardio')
    await flushPromises()
    expect(router.currentRoute.value.query).toMatchObject({ q: 'cardio', f: 'site:chest' })
    await wrapper.findAll('button').find((b) => b.text() === 'Clear all').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.query.q).toBeUndefined()
    expect(router.currentRoute.value.query.f).toBeUndefined()
  })

  test('kidney problems show only for exposures that affect the kidney', async () => {
    const chest = await open(`${base}/late-effects?f=site:chest`)
    const cisplatin = await open(`${base}/late-effects?f=agent:cisplatin`)
    const kidney = chest.content.topicById.nephrotoxicity.name
    expect(lists(chest.wrapper, kidney)).toBe(false)
    expect(lists(cisplatin.wrapper, kidney)).toBe(true)
  })
})

describe('anthracycline calculator', () => {
  test('converts doses, names the group, rejects negatives and fills the care plan', async () => {
    const { wrapper, router, store } = await open(`${base}/resources`)
    const input = wrapper.find('input[data-agent="daunorubicin"]')
    await input.setValue('100')
    expect(wrapper.find('[data-equivalent="daunorubicin"]').text()).toBe('60')
    expect(wrapper.find('[data-total]').text()).toBe('60 mg/m2')
    expect(wrapper.find('[data-tier]').text()).toBe('Low risk')
    await wrapper.find('input[data-agent="doxorubicin"]').setValue('190,0')
    expect(wrapper.find('[data-tier]').text()).toBe('High risk')

    await input.setValue('-5')
    expect(wrapper.text()).toContain('Enter a number of 0 or more for: Daunorubicin')

    await input.setValue('12.5')
    await wrapper.findAll('button').find((b) => b.text().startsWith('Use these doses')).trigger('click')
    await flushPromises()
    expect(store.history.chemo).toEqual({ status: 'yes', agents: { doxorubicin: { dose: 190 }, daunorubicin: { dose: 12.5 } } })
    await vi.waitFor(() => expect(router.currentRoute.value.name).toBe('surv-generator'), { timeout: 15000 })
  })
})

describe('topic pages', () => {
  test('render for every topic and pending id', async () => {
    const { wrapper, router, content } = await open(`${base}/late-effects/cardiomyopathy`)
    const all = [...content.topics, ...content.pending.topics, ...content.pending.duringTreatment]
    for (const { id, name } of all) {
      await router.push(`${base}/late-effects/${id}`)
      await flushPromises()
      expect(wrapper.find('h1').text()).toBe(name)
    }
    await router.push(`${base}/late-effects/constructor`)
    await flushPromises()
    expect(wrapper.find('h1').text()).toBe('Topic not found')
  })

  test('section tab comes from the URL and moves with the arrow keys; back link keeps the plan', async () => {
    const { wrapper, router } = await open(`${base}/late-effects/cardiomyopathy?section=surveillance#p=abc`)
    const selected = () => wrapper.find('[role="tab"][aria-selected="true"]')
    expect(selected().text()).toBe('Surveillance')
    await selected().trigger('keydown', { key: 'ArrowRight' })
    await flushPromises()
    expect(router.currentRoute.value.query).toEqual({ section: 'actions' })
    expect(router.currentRoute.value.hash).toBe('#p=abc')
    expect(selected().text()).toBe('Recommended Actions')
    const back = wrapper.findAll('a').find((a) => a.text() === 'Back to the care plan')
    expect(back.attributes('href')).toBe(`${base}/care-plan/view?tab=risks#p=abc`)
  })
})

describe('other pages', () => {
  test('the placeholder source tag is not greyed out by Bootstrap\'s own "placeholder" class', () => {
    const tag = mount(BasisTag, { props: { basis: 'placeholder' } })
    expect(tag.classes()).not.toContain('placeholder')
    expect(tag.text()).toContain('Placeholder')
  })

  test('landing page opens a pasted plan link and explains a bad one', async () => {
    const { wrapper, router } = await open(base)
    const submit = async (value) => {
      await wrapper.find('.s-card form input').setValue(value)
      await wrapper.find('form').trigger('submit')
      await flushPromises()
    }
    await submit('hello there')
    expect(wrapper.find('[role="alert"]').text()).toContain('does not look like a plan link')
    await submit('https://example.org/#/x?p=notaplan')
    expect(wrapper.find('[role="alert"]').text()).toContain('damaged')
    const code = btoa(JSON.stringify({ v: 1, start: 2026 }))
    await submit(`https://example.org/#/care-book/survivorship/care-plan/view?p=${code}&tab=risks`)
    await vi.waitFor(() => expect(router.currentRoute.value.name).toBe('surv-plan'), { timeout: 15000 })
    expect(router.currentRoute.value.hash).toBe(`#p=${code}`)
  })

  test('learn pages and an unknown slug', async () => {
    const { wrapper, router, content } = await open(`${base}/learn/what`)
    for (const page of content.learn.pages) {
      await router.push(`${base}/learn/${page.slug}`)
      await flushPromises()
      expect(wrapper.find('h1').text()).toBe(page.title)
    }
    expect(wrapper.text()).toContain('Generate a care plan')
    await router.push(`${base}/learn/nothing`)
    await flushPromises()
    expect(wrapper.find('h1').text()).toBe('Page not found')
  })
})
