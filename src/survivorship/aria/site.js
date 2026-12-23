/**
 * Connects the module to ARIA's own stores. Written against ARIA 6.3.0; the names on the right are ARIA's.
 *
 *   import { ariaSite } from './survivorship/aria/site.js'
 *   createSurvivorship({ site: () => ariaSite({ resources: useResources(), siteInfo: useSiteInfo(), globalSearch: useGlobalSearch() }) })
 *
 * The three arguments are the Pinia stores with the IDs `..._resources`, `..._siteInfo` and `..._globalSearch`.
 * Called inside a computed value, so a change of hospital or of its resources reaches the screen at once.
 */
export const GUEST_SITE_ID = '0-001'
const AVAILABLE = ['A', 'M', 'Y'] // available, most of the time, yes

export function ariaSite({ resources, siteInfo, globalSearch }, { diseaseCode = 'SURV', profile = null } = {}) {
  const site = siteInfo.selectedSiteInfo || {}
  const id = resources.siteGlobalId || site.siteGlobalId
  const rows = id === GUEST_SITE_ID
    ? resources.GuestUserResources?.resources || []
    : (resources.resourcesProfile || []).filter((r) => r.siteGlobalId === id)
  const map = (resources.strataResMap || []).find((d) => d.diseaseCode === diseaseCode)
  const has = rows.filter((r) => AVAILABLE.includes(r.selectionTypeValueCode)).map((r) => String(r.resourceId).trim())
  return {
    name: site.sitePreferredName || '',
    resources: rows.length ? has : null,
    // ARIA keeps the table of a disease with subtypes one level deeper
    levels: (map?.diseaseSubCodes ? map.diseaseSubCodes.flatMap((s) => s?.stratumTable || []) : map?.stratumTable) || null,
    treatmentStrata: globalSearch.availableStrataForRes || [],
    profile
  }
}
