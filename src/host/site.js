// Stands in for ARIA's stores, with ARIA's own field names, so the prototype runs through the same connector as the real site.
// The hospitals are invented. Left behind at integration.
import { computed, reactive, watch } from 'vue'
import { bundledContent } from '../survivorship/content/index.js'
import { ariaSite } from '../survivorship/aria/site.js'
import { resourceIds } from '../survivorship/engine/site.js'

const strata = bundledContent.strata
const upTo = (id) => resourceIds(strata.levels.find((l) => l.id === id))
const row = (HOD, ALL, OST, LGG, RBU, MED, NBL) => Object.entries({ HOD, ALL, OST, LGG, RBU, MED, NBL }).map(([diseaseCode, strataCode]) => ({ diseaseCode, strataCode }))

export const SITES = [
  { siteGlobalId: 'ex-1', sitePreferredName: 'District Hospital (example)', has: [], treatment: row('A', 'A', 'A', 'A', 'A', 'A', 'A') },
  { siteGlobalId: 'ex-2', sitePreferredName: 'Provincial Hospital (example)', has: upTo('B'), treatment: row('B', 'B', 'A', 'A', 'A', 'A', 'A') },
  { siteGlobalId: 'ex-3', sitePreferredName: 'Regional Cancer Center (example)', has: upTo('C'), treatment: row('C', 'C', 'B', 'B', 'B', 'B', 'B') },
  { siteGlobalId: 'ex-4', sitePreferredName: 'National Children’s Hospital (example)', has: upTo('D'), treatment: row('D', 'D', 'C', 'C', 'C', 'C', 'C') },
  { siteGlobalId: 'ex-5', sitePreferredName: 'Hospital without a resource profile (example)', has: null, treatment: [] }
]
const byId = (id) => SITES.find((s) => s.siteGlobalId === id)
const profileOf = (id, has) => (has ? strata.resources.map((r) => ({ siteGlobalId: id, resourceId: r.id, selectionTypeValueCode: has.includes(r.id) ? 'A' : 'N' })) : [])

const KEY = 'aria-prototype-site'
let start = { id: 'ex-3', has: byId('ex-3').has }
try {
  const saved = JSON.parse(sessionStorage.getItem(KEY))
  if (byId(saved?.id)) start = { id: saved.id, has: Array.isArray(saved.has) ? saved.has : byId(saved.id).has }
} catch { /* storage is off or damaged: start from the example */ }

export const resources = reactive({ siteGlobalId: start.id, resourcesProfile: profileOf(start.id, start.has), strataResMap: [], GuestUserResources: [] })
export const siteInfo = reactive({ selectedSiteInfo: byId(start.id) })
export const globalSearch = reactive({ availableStrataForRes: byId(start.id).treatment })

export const available = computed(() => (resources.resourcesProfile.length ? resources.resourcesProfile.filter((r) => r.selectionTypeValueCode === 'A').map((r) => r.resourceId) : null))
watch(() => [resources.siteGlobalId, available.value], ([id, has]) => { try { sessionStorage.setItem(KEY, JSON.stringify({ id, has })) } catch { /* not kept */ } })

export function chooseSite(id, has = byId(id).has) {
  siteInfo.selectedSiteInfo = byId(id)
  globalSearch.availableStrataForRes = byId(id).treatment
  resources.siteGlobalId = id
  resources.resourcesProfile = profileOf(id, has)
}
export const currentSite = () => ariaSite({ resources, siteInfo, globalSearch }, { profile: { name: 'host-site' } })
