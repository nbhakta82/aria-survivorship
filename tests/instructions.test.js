import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { describe, expect, test } from 'vitest'
import * as survivorship from '../src/survivorship/index.js'

/* The documents for the ARIA engineer repeat names and numbers from the code. This finds the ones that are out of date. */
const read = (f) => readFileSync(f, 'utf8')
const DOCS = ['README.md', 'SECURITY.md', 'CHANGELOG.md', 'THIRD-PARTY-NOTICES.md', 'AGENTS.md', ...readdirSync('docs').filter((f) => f.endsWith('.md')).map((f) => join('docs', f))]
const spec = read('docs/SPECIFICATION.md')
const integration = read('docs/INTEGRATION.md')
const handoff = read('docs/HANDOFF.md')
const pkg = JSON.parse(read('package.json'))
const { bundledContent: content, createSurvivorship } = survivorship
const inCode = (word) => '`' + word + '`'

describe('the instructions match the code', () => {
  test('every export and every route is described, and every page has a title', () => {
    for (const name of Object.keys(survivorship).filter((n) => n !== 'reloadIfOutdated')) expect(spec, name).toContain(inCode(name))
    for (const route of createSurvivorship().routes) {
      expect(spec).toContain('| ' + inCode(route.name) + ' | ' + inCode(route.path) + ' |')
      expect(handoff, route.name).toContain(inCode(route.name))
      expect(route.meta.title, route.name).toBeTruthy()
    }
  })

  test('every option of createSurvivorship is described', () => {
    const used = new Set([...read('src/survivorship/index.js').matchAll(/options\.(\w+)/g)].map((m) => m[1]))
    const table = integration.split('## Options of ')[1].split('\n## ')[0]
    for (const option of used) expect(table, option).toContain(option)
  })

  test('versions and counts are right', () => {
    const notices = read('THIRD-PARTY-NOTICES.md')
    for (const [name, version] of Object.entries(pkg.dependencies)) {
      expect(notices, name).toContain('| ' + version + ' |')
      if (!name.startsWith('@')) expect(spec, name).toContain(inCode(name) + ' ' + version)
    }
    expect(spec).toContain('Version ' + pkg.version)
    expect(handoff).toContain('version ' + pkg.version)
    const treatments = content.regimenSets.reduce((n, s) => n + s.regimens.length, 0)
    expect(handoff).toContain(content.topics.length + ' topics, and ' + content.pending.topics.length + ' more')
    expect(handoff).toContain(treatments + ' treatments, ' + content.regimenSets.length + ' cancers')
    expect(spec).toContain(content.regimenSets.length + ' files, ' + treatments + ' treatments')
    expect(spec).toContain('One late effect. ' + content.topics.length + ' files')
    expect(spec).toContain(content.tests.length + ' tests with their methods')
    expect(content.topics.some((t) => t.reviewed), 'SPECIFICATION.md says that no topic is reviewed yet').toBe(false)
  })

  test('plan IDs that the guide calls "not linked" are still not linked', () => {
    const listed = [...integration.split('### 4.')[1].split('### 5.')[0].matchAll(/`([A-Z]{3}-[A-E]-)(\w+)`((?:, `-\w+`)*)/g)]
      .flatMap(([, stem, first, more]) => [first, ...[...more.matchAll(/`-(\w+)`/g)].map((m) => m[1])].map((end) => stem + end))
      .filter((id) => /^(LGG|RBU)/.test(id))
    expect(listed).toHaveLength(22)
    expect(listed.filter((id) => content.findRegimen(id))).toEqual([])
  })

  test('every field of a treatment history and every kind of rule and schedule is described', () => {
    for (const field of Object.keys(survivorship.emptyHistory())) expect(spec, field).toContain(inCode(field))
    const checker = read('scripts/check-content.mjs')
    const words = (from, to) => [...checker.split(from)[1].split(to)[0].matchAll(/'(\w+)'/g)].map((m) => m[1])
    const schedules = words('const SCHEDULE = [', ']')
    const rules = words('const KINDS = [', ']')
    expect(schedules.length + rules.length).toBeGreaterThan(25)
    for (const key of schedules) expect(spec, key).toContain(inCode(key))
    for (const key of rules) expect(spec.includes(inCode(key)) || spec.includes('"' + key + '"'), key).toBe(true)
  })

  test('links, headings, files and commands exist', () => {
    const anchors = (text) => [...text.matchAll(/^#+ (.+)$/gm)].map((m) => m[1].toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, '').trim().replace(/\s/g, '-'))
    const wrong = []
    for (const doc of DOCS) {
      const text = read(doc)
      for (const [, target] of text.matchAll(/\]\((?!https?:|mailto:)([^)\s]+)\)/g)) {
        const [file, anchor] = target.split('#')
        const path = file ? join(dirname(doc), file) : doc
        if (!existsSync(path)) wrong.push(doc + ': ' + target)
        else if (anchor && !anchors(read(path)).includes(anchor)) wrong.push(doc + ': no heading ' + target)
      }
      for (const [, script] of text.matchAll(/npm run ([\w:-]+)/g)) if (!pkg.scripts[script]) wrong.push(doc + ': npm run ' + script)
      for (const [, path] of text.matchAll(/`((?:src|tests|e2e|scripts|tools|docs|\.github)\/[\w./-]+)`/g)) if (!existsSync(path)) wrong.push(doc + ': ' + path)
    }
    expect(wrong).toEqual([])
  })
})
