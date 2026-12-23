import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, test } from 'vitest'

/* The parts of RULES.md that can be read from the code. Fixed: see RULES.md, "How to override a rule". */
const look = JSON.parse(readFileSync('.github/aria-look.json', 'utf8'))
const files = (dir) => readdirSync(dir, { recursive: true }).filter((f) => /\.(vue|css|js)$/.test(f)).map((f) => [`${dir}/${f}`, readFileSync(`${dir}/${f}`, 'utf8')])
const mod = files('src/survivorship')
const code = mod.filter(([f]) => !f.endsWith('.css')).map(([f, text]) => [f, text.replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, '')])
const found = (list, pattern) => list.flatMap(([f, text]) => [...text.matchAll(pattern)].map((m) => `${m[0]} in ${f}`))

describe('fixed rules', () => {
  test('R4: only the colors of the ARIA Guide', () => {
    const long = (c) => (c.length <= 5 ? `#${[...c.slice(1)].map((x) => x + x).join('')}` : c).toLowerCase()
    const allowed = new Set([...look.colors.aria, ...look.colors.shades].map(long))
    const styles = [...mod, ...files('src/host')].filter(([f]) => /\.(vue|css)$/.test(f)).map(([f, text]) => [f, text.replace(/href="[^"]*"|url\([^)]*\)/g, '')])
    expect(found(styles, /#[0-9a-fA-F]{3,8}\b/g).filter((x) => !allowed.has(long(x.split(' in ')[0])))).toEqual([])
    expect(found(mod.filter(([f]) => /\.(vue|css)$/.test(f)), /\b(?:rgba?|hsla?|oklch|color-mix)\(/g)).toEqual([])
    expect(found(mod, /font-family:(?!\s*inherit)[^;}]+/g)).toEqual([])
  })

  test('R7: the module sends nothing, stores nothing and inserts no raw HTML', () => {
    expect(found(code, /\bfetch\(|XMLHttpRequest|sendBeacon|WebSocket|EventSource|\baxios\b/g)).toEqual([])
    expect(found(code, /\blocalStorage\b|indexedDB|document\.cookie|\bcaches\./g)).toEqual([])
    // One use: the time of the last reload after an update (index.js)
    expect([...new Set(found(code, /\bsessionStorage\b/g))]).toEqual(['sessionStorage in src/survivorship/index.js'])
    expect(found(code, /v-html|innerHTML|insertAdjacentHTML|document\.write|\beval\(|new Function/g)).toEqual([])
  })

  test('R8: the module stays separate from the stand-in site and from the names of the ARIA stores', () => {
    expect(found(code, /from ['"][^'"]*\/host\/[^'"]*['"]/g)).toEqual([])
    const names = /\b(?:resourcesProfile|GuestUserResources|strataResMap|selectedSiteInfo|availableStrataForRes|selectionTypeValueCode|setDiagnosisURL)\b/g
    expect(found(code.filter(([f]) => !f.startsWith('src/survivorship/aria/')), names)).toEqual([])
  })
})
