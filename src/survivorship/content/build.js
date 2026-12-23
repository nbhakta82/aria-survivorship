const byName = (a, b) => a.name.localeCompare(b.name)
const index = (list) => Object.fromEntries(list.map((x) => [x.id, x]))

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
