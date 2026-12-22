/**
 * Help when the history is missing. Lists what the ARIA treatment plans for this cancer contain,
 * as a prompt for the clinician. It is a lookup, not a prediction: it does not use era or country,
 * and nothing is added to the plan until the clinician accepts it.
 * A validated model can replace it through the `estimateExposures` option of the module.
 */
export function likelyExposures(history, content) {
  const set = content.regimenSetByDisease[history.diagnosis]
  if (!set) return null
  const regimens = set.regimens
  const agents = {}
  const sites = {}
  for (const r of regimens) {
    for (const e of r.exposures) {
      const a = (agents[e.agent] ||= { agent: e.agent, count: 0, doses: [] })
      a.count++
      if (e.dose != null) a.doses.push(e.dose)
    }
    for (const id of new Set(r.radiation.filter((x) => x.site !== 'involved_site').map((x) => x.site))) {
      const s = (sites[id] ||= { site: id, count: 0, doses: [] })
      s.count++
      r.radiation.filter((x) => x.site === id && x.doseGy != null).forEach((x) => s.doses.push(x.doseGy))
    }
  }
  const tidy = (x) => ({ ...x, total: regimens.length, min: x.doses.length ? Math.min(...x.doses) : null, max: x.doses.length ? Math.max(...x.doses) : null })
  const most = (a, b) => b.count - a.count
  return { set, total: regimens.length, agents: Object.values(agents).map(tidy).sort(most), sites: Object.values(sites).map(tidy).sort(most) }
}
