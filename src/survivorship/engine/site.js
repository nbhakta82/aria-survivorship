/** ARIA writes the resources of a stratum as one text, separated by commas. */
export const resourceIds = (level) => String(level.resourceList || '').split(',').map((r) => r.trim()).filter(Boolean)

/**
 * The stratum of a hospital, by the rule ARIA 6.3.0 uses for treatment (its SiteResources page):
 * a stratum is met when every resource on its list is available; the highest one that is met applies.
 */
export function assignStratum(available, levels) {
  const has = new Set(available || [])
  return [...levels].reverse().find((l) => resourceIds(l).every((r) => has.has(r)))?.id ?? null
}

/**
 * What the host knows about the user's hospital, in one shape.
 * `resources`: IDs of the available resources. `stratum`: use this instead if the host has already worked it out.
 * Without either, the lowest stratum applies, as in ARIA, and `known` is false so that the screen can say so.
 */
export function readSite(site, content) {
  const levels = content.strata.levels
  // ARIA's own resource map wins over the placeholder lists that come with the module
  const table = (site?.levels || []).map((l) => ({ id: l.strataCode || l.stratumCode, resourceList: l.resourceList })).filter((l) => levels.some((x) => x.id === l.id)).sort((a, b) => a.id.localeCompare(b.id))
  const given = levels.some((l) => l.id === site?.stratum) ? site.stratum : null
  return {
    known: Boolean(given || Array.isArray(site?.resources)),
    name: site?.name || '', profile: site?.profile || null,
    stratum: given || assignStratum(site?.resources, table.length ? table : levels) || levels[0].id,
    treatmentStratum: (disease) => (site?.treatmentStrata || []).find((s) => s.diseaseCode === disease)?.strataCode || null
  }
}
