import { readFileSync, readdirSync } from 'node:fs'
import { expect, test } from 'vitest'

// Many people and agents edit these files. ARIA's type scale is small; sizes in between are what made screens look uneven.
const dir = 'src/survivorship'
const files = readdirSync(dir, { recursive: true }).filter((f) => /\.(vue|css)$/.test(f)).map((f) => [f, readFileSync(`${dir}/${f}`, 'utf8')])
const used = (pattern) => files.flatMap(([f, text]) => [...text.matchAll(pattern)].map((m) => `${m[1].replace(/^0/, '')} in ${f}`))

test('only the text sizes and weights of the ARIA Guide are used', () => {
  const sizes = ['2rem', '1.6rem', '1.4rem', '1.2rem', '1rem', '.9rem', '.8rem', 'inherit']
  expect(used(/font-size: ?([^;}"]+)/g).filter((x) => !sizes.includes(x.split(' in ')[0]))).toEqual([])
  expect(used(/font-weight: ?(\d+)/g).filter((x) => !['400', '600', '800'].includes(x.split(' in ')[0]))).toEqual([])
})
