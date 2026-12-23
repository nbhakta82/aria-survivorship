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
import { buildContent } from './build.js'

const topicFiles = import.meta.glob('./late-effects/*.json', { eager: true, import: 'default' })
const regimenFiles = import.meta.glob('./regimens/*.json', { eager: true, import: 'default' })

export const bundledContent = buildContent({
  exposures: agentsFile, tests, systems, diagnoses, riskLevels, strata, providers, pending, visit, learn, resources,
  topics: Object.values(topicFiles),
  regimenSets: Object.values(regimenFiles)
})

export { buildContent }
