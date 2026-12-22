import agentsFile from './exposures.json'
import tests from './tests.json'
import systems from './organ-systems.json'
import diagnoses from './diagnoses.json'
import riskLevels from './risk-levels.json'
import strata from './strata.json'
import providers from './providers.json'
import pending from './pending-topics.json'
import visit from './visit.json'
import learn from './learn.json'
import resources from './resources.json'

const topicFiles = import.meta.glob('./late-effects/*.json', { eager: true, import: 'default' })
const regimenFiles = import.meta.glob('./regimens/*.json', { eager: true, import: 'default' })
const byName = (a, b) => a.name.localeCompare(b.name)
const index = (list) => Object.fromEntries(list.map((x) => [x.id, x]))

export const bundledContent = buildContent({
  exposures: agentsFile, tests, systems, diagnoses, riskLevels, strata, providers, pending, visit, learn, resources,
  topics: Object.values(topicFiles),
  regimenSets: Object.values(regimenFiles)
})

/** Accepts the same documents from any source (for example ARIA's JSON document service). */
export function buildContent(docs) {
  const order = Object.fromEntries(docs.systems.map((s, i) => [s.id, i]))
  const topics = [...docs.topics].sort((a, b) => order[a.system] - order[b.system] || byName(a, b))
  return {
    ...docs,
    topics,
    topicById: index(topics),
    testById: index(docs.tests),
    systemById: index(docs.systems),
    agentById: index(docs.exposures.agents),
    siteById: index(docs.exposures.radiationSites),
    surgeryById: index(docs.exposures.surgeries),
    conditionById: index(docs.exposures.conditions),
    providerById: index(docs.providers),
    diagnosisById: index(docs.diagnoses),
    regimenSetByDisease: Object.fromEntries(docs.regimenSets.map((r) => [r.disease, r])),
    regimenSetBySlug: Object.fromEntries(docs.regimenSets.map((r) => [r.slug, r])),
    findRegimen(id) {
      for (const set of docs.regimenSets) {
        const regimen = set.regimens.find((r) => r.id === id || r.ariaPlanIds?.includes(id))
        if (regimen) return { set, regimen }
      }
      return null
    }
  }
}
