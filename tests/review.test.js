import { mount } from '@vue/test-utils'
import { existsSync, readFileSync } from 'node:fs'
import { createMemoryHistory, createRouter } from 'vue-router'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import ReviewView from '../src/host/ReviewView.vue'
import form from '../src/host/review-form.json'
import screens from '../src/host/screens-form.json'
import ScreensReviewView from '../src/host/ScreensReviewView.vue'
import AriaHeader from '../src/host/AriaHeader.vue'
import { answered, blank, complete, report, waiting } from '../src/host/review.js'
import { VERSION, VERSIONS, versionLink } from '../src/host/versions.js'
import { createSurvivorship } from '../src/survivorship/index.js'

const { routes, content } = createSurvivorship()
const covered = new Set([...form.items, ...form.decided, ...form.information].flatMap((x) => x.covers))

describe('the questions for experts', () => {
  test('every open question in the content is asked, or shown as decided', () => {
    const asked = new Set([...form.items, ...form.decided].flatMap((x) => x.covers))
    expect(content.topics.flatMap((t) => t.openQuestions).filter((q) => !asked.has(q))).toEqual([])
    expect(content.regimenSets.flatMap((s) => s.notes).filter((n) => !covered.has(n))).toEqual([])
  })

  test('each can be decided from the page: three parts, real options, a suggestion with its reason', () => {
    expect(form.items.map((i) => i.number)).toEqual(form.items.map((_, n) => n + 1))
    expect(new Set(form.items.map((i) => i.id)).size).toBe(form.items.length)
    expect(form.items.filter((i) => i.matters).length).toBeLessThanOrEqual(8)
    for (const i of form.items) {
      for (const part of ['title', 'now', 'ask', 'same', 'why', 'more', 'example', 'detail']) expect(i[part]?.length, `${i.id}: ${part}`).toBeGreaterThan(5)
      if (i.type !== 'longtext') expect(i.options.length, i.id).toBeGreaterThan(1)
      for (const n of [i.recommended].flat()) if (n !== null) expect(i.options[n], i.id).toBeTruthy()
      for (const id of i.linked) expect(form.items.some((x) => x.id === id), `${i.id}: ${id}`).toBe(true)
      // Names from the files belong in the technical detail
      for (const part of ['title', 'now', 'ask', 'same', 'why', 'more', 'example']) expect(i[part], i.id).not.toMatch(/`|\.json|[a-z]_[a-z]/)
      if (i.to?.topic) expect(content.topicById[i.to.topic], i.id).toBeTruthy()
      if (i.to?.planId) expect(content.findRegimen(i.to.planId), i.id).toBeTruthy()
    }
  })

  test('an answer that needs a note counts only with the note, and asking for an explanation decides nothing', () => {
    const item = form.items.find((i) => i.type === 'choice')
    const a = { ...blank(item), pick: 'other' }
    expect([answered(item, a), waiting(item, a)]).toEqual([false, true])
    a.notes = { other: 'Use 4, by Smith 2025' }
    expect([answered(item, a), waiting(item, a)]).toEqual([true, false])
    const answers = Object.fromEntries(form.items.map((i) => [i.id, blank(i)]))
    answers[item.id] = a
    const other = form.items.find((i) => i.type === 'choice' && i !== item)
    answers[other.id] = { ...blank(other), pick: 'explain' }
    expect(answered(other, answers[other.id])).toBe(false)
    const text = report(form, { name: 'Ana', role: 'Nurse' }, answers, new Date('2026-12-22'))
    expect(text).toContain(`Answered: 1 of ${form.items.length}`)
    expect(text).toContain(`${item.number}. ${item.title} (${item.id})\n   Answer: Something else: Use 4, by Smith 2025`)
    expect(text).toContain('EXPLANATION WANTED')
  })
})

describe('the form on the screen', () => {
  const open = async () => {
    const router = createRouter({ history: createMemoryHistory(), routes: [...routes, { path: '/', component: { template: '<div />' } }, { path: '/s', name: 'host-site', component: { template: '<div />' } }] })
    await router.push('/')
    return mount(ReviewView, { global: { plugins: [router] }, attachTo: document.body })
  }
  beforeEach(() => {
    const kept = new Map() // Node has a localStorage of its own that is switched off
    vi.stubGlobal('localStorage', { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, String(v)) })
    document.body.innerHTML = ''
  })

  test('nothing is chosen beforehand; answers are kept; sending needs a name, a role and every note', async () => {
    const page = await open()
    expect(page.findAll('.question')).toHaveLength(form.items.filter((i) => i.matters).length)
    expect(page.findAll('input:checked')).toHaveLength(0)
    const first = form.items.find((i) => i.matters && i.type === 'choice')
    const send = () => page.findAll('button').find((b) => b.text().startsWith('Download my answers'))
    await page.find(`#${first.id}-other`).setValue(true)
    await page.find('#r-name').setValue('Ana'); await page.find('#r-role').setValue('Nurse')
    expect(send().attributes('disabled')).toBeDefined()
    await page.find(`#${first.id}-other-note`).setValue('Something with a source')
    expect(send().attributes('disabled')).toBeUndefined()
    await vi.waitFor(() => expect(localStorage.getItem('aria-survivorship-review-1')).toContain('Something with a source'))
    page.unmount()
    const again = await open()
    expect(again.find(`#${first.id}-other`).element.checked).toBe(true)
    await again.find('#r-show').setValue('all')
    expect(again.findAll('.question')).toHaveLength(form.items.length)
    again.unmount()
  })
})

describe('the questions on the screens', () => {
  const items = complete(screens).items

  test('each can be decided from the page, and each numbered difference from ARIA is asked with its picture', () => {
    expect(items.map((i) => i.number)).toEqual(items.map((_, n) => n + 1))
    expect(new Set(items.map((i) => i.id)).size).toBe(items.length)
    expect(items.filter((i) => i.matters).length).toBeLessThanOrEqual(8)
    for (const i of items) {
      for (const part of ['title', 'now', 'ask', 'same', 'why', 'more', 'example', 'detail']) expect(i[part]?.length, `${i.id}: ${part}`).toBeGreaterThan(5)
      expect(i.options.length, i.id).toBeGreaterThan(1)
      for (const n of [i.recommended].flat()) if (n !== null) expect(i.options[n], i.id).toBeTruthy()
      for (const part of ['title', 'now', 'ask', 'same', 'why', 'more', 'example']) expect(i[part], i.id).not.toMatch(/`|\.json|[a-z]_[a-z]/)
      for (const p of i.pictures || (i.ref ? [i.ref] : [])) expect(existsSync(`public/review-screens/${p}.jpg`), p).toBe(true)
    }
    const listed = [...readFileSync('docs/ARIA-DIFFERENCES.md', 'utf8').matchAll(/^\| (LIVE-\d+) \|/gm)].map((m) => m[1])
    expect(listed.length).toBeGreaterThan(10)
    expect(listed.filter((id) => !items.some((i) => i.ref === id))).toEqual([])
  })

  test('the page keeps its answers apart from the clinical ones and sends them as answers to the screens', async () => {
    const kept = new Map()
    vi.stubGlobal('localStorage', { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, String(v)) })
    const sent = vi.fn(async () => ({ ok: true, json: async () => ({ answered: 1 }) }))
    vi.stubGlobal('fetch', sent)
    document.body.innerHTML = ''
    const router = createRouter({ history: createMemoryHistory(), routes: [...routes, { path: '/', component: { template: '<div />' } }, { path: '/review', component: { template: '<div />' } }, { path: '/s', name: 'host-site', component: { template: '<div />' } }] })
    await router.push('/')
    const page = mount(ScreensReviewView, { global: { plugins: [router] }, attachTo: document.body })
    expect(page.findAll('.question')).toHaveLength(items.filter((i) => i.matters).length)
    expect(page.findAll('input:checked')).toHaveLength(0)
    await page.find('#which-version-1').setValue(true)
    await page.find('#r-name').setValue('Ana'); await page.find('#r-role').setValue('UI or UX designer')
    await page.findAll('button').find((b) => b.text() === 'Send').trigger('click')
    const body = JSON.parse(sent.mock.calls[0][1].body)
    expect(body).toMatchObject({ project: 'aria-survivorship', form: 'screens', name: 'Ana', website: '' })
    expect(body.text).toContain('(which-version)')
    await vi.waitFor(() => expect(localStorage.getItem('aria-survivorship-screens-1')).toContain('which-version'))
    expect(localStorage.getItem('aria-survivorship-review-1')).toBeNull()
    page.unmount()
    vi.unstubAllGlobals()
  })
})

describe('the three versions', () => {
  /* The front page's words are not tested: the director edits them straight on GitHub, and a test on them would then
     fail everybody else's change */
  test('each has a permanent address that goes where the site links', () => {
    for (const v of VERSIONS.filter((x) => x.at)) expect(readFileSync(`public/${v.id}/index.html`, 'utf8')).toContain(`url=../${v.at}`)
    expect(VERSIONS.map((v) => v.id)).toContain(VERSION)
    expect(versionLink(VERSIONS[1], '/a?b=1#p=x')).toBe('https://nbhakta82.github.io/aria-survivorship/pr/29/#/a?b=1#p=x')
  })

  test('the header names this version and links to the same page in the others, but not from the questionnaires', async () => {
    const Blank = { template: '<div />' }
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/', component: Blank }, { path: '/care-book/survivorship/late-effects', component: Blank }, { path: '/review', name: 'host-review', component: Blank }, { path: '/:rest(.*)*', component: Blank }] })
    await router.push('/care-book/survivorship/late-effects?f=site:chest')
    const page = mount(AriaHeader, { global: { plugins: [router] } })
    const strip = () => page.find('.ag-notice')
    expect(strip().text()).toContain(VERSIONS.find((v) => v.id === VERSION).name)
    expect(strip().findAll('a').map((a) => a.attributes('href'))).toEqual(VERSIONS.filter((v) => v.id !== VERSION).map((v) => versionLink(v, '/care-book/survivorship/late-effects?f=site:chest')))
    await router.push('/review')
    expect(strip().findAll('a')).toHaveLength(0)
    page.unmount()
  })
})
