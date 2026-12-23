/*
 * Fillable PDF of a care plan, made in the browser. Load it only when needed:
 *   const { buildCarePlanPdf } = await import('.../survivorship/pdf/index.js')
 * Every form field is empty: no name or other identifying data is ever written to the file.
 */
import { Doc } from './layout.js'
import { cover } from './cover.js'
import { lateEffects } from './lateEffects.js'
import { schedule } from './schedule.js'
import { visitNote, reviewOfSystems } from './visit.js'
import { makeQr } from './summary.js'
import { clean } from './text.js'

export const PARTS = ['cover', 'lateEffects', 'schedule', 'visit', 'ros']

export async function buildCarePlanPdf({ plan, url = '', years, parts = PARTS, pageSize = 'a4', now = new Date() }) {
  const wanted = PARTS.filter((p) => parts.includes(p))
  if (!wanted.length) throw new Error('Choose at least one part of the care plan.')
  const visitYears = [...new Set(years?.length ? years : [plan.history.start])].sort((a, b) => a - b)
  const from = Math.max(visitYears[0], plan.history.start)
  const doc = await Doc.create({ pageSize, now, planId: plan.history.regimen ? clean(plan.history.regimen) : null })
  const link = { url, code: makeQr(url) }

  const ranges = {}
  const part = (name, draw) => {
    const first = doc.pages.length + 1
    const result = draw()
    ranges[name] = [ranges[name]?.[0] ?? first, doc.pages.length]
    return result
  }

  const toc = wanted.includes('cover') ? part('cover', () => cover(doc, plan, { ...link, parts: wanted, from })) : null
  if (wanted.includes('lateEffects')) part('lateEffects', () => lateEffects(doc, plan))
  if (wanted.includes('schedule')) part('schedule', () => schedule(doc, plan, from))
  const notes = wanted.includes('visit')
  const ros = wanted.includes('ros')
  if (notes || ros) {
    for (const year of visitYears) {
      if (notes) part('visit', () => visitNote(doc, plan, year, link))
      if (ros) part('ros', () => reviewOfSystems(doc, plan, notes || years?.length ? year : null))
    }
  }
  if (notes && ros && visitYears.length > 1) ranges.ros = 'after each note'
  if (toc) toc(ranges)
  return doc.save()
}
