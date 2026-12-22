/**
 * The places where ARIA 6.3.0 opens the module. See docs/INTEGRATION.md.
 */

/** For `navToSurvivorshipPage(itemName, isDataAvailable)`, which ARIA's CareBook.vue calls but does not define yet. */
export function survivorshipLink(itemName, content) {
  const plain = (s) => String(s || '').toLowerCase().replace(/[^a-z]/g, '')
  const topic = [...content.topics, ...content.pending.topics].find((t) => plain(t.name) === plain(itemName))
  return topic ? { name: 'surv-topic', params: { topic: topic.id } } : { name: 'surv-landing' }
}

/** For the Survivorship step on disease pages and the card on the treatment plan page. */
export const diseaseLink = (globalSearch, planId) => ({ name: 'surv-disease', params: { cancer: globalSearch.diagnosisUrl, ...(planId ? { planId } : {}) } })

/** For the option `onDisease`: ARIA's other pages read the disease from this store, not from the address. */
export const syncDisease = (globalSearch) => ({ code, name, slug }) => {
  if (globalSearch.diagnosis === code) return
  globalSearch.setDiagnosis(code)
  globalSearch.setDiagnosisName(name)
  globalSearch.setDiagnosisURL(slug)
}
