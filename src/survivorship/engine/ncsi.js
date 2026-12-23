const all = (values) => [...new Set(values)].sort()

/** Suggested follow-up level from the published NCSI table. Unknown treatments give every level still possible. */
export function followUpLevel(history, content) {
  const diagnoses = [history.diagnosis, ...(history.otherDiagnoses || [])]
  const known = diagnoses.filter((d) => content.diagnosisById[d]?.ncsi)
  if (!known.length && !history.diagnosis) return none('The diagnosis is not known.')
  if (!known.length) return none('This diagnosis is not in the published table. The clinician decides the level.')

  const notes = new Set()
  const levels = new Set()
  // Every treatment that is still possible is tried once, for all diagnoses together: they share the same history.
  for (const given of possibleTreatments(history, notes)) {
    const each = known.map((d) => levelFor(d, given, history, content)).filter(Boolean)
    if (each.length) levels.add(Math.max(...each))
  }
  if (!levels.size) return none('No treatment is recorded, and the published table starts from the treatment given.')
  if (!history.diagnosis) notes.add('The first diagnosis is not known and could raise the level.')
  const keys = known.map((d) => content.diagnosisById[d].ncsi)
  if (keys.includes('RETINO') && history.heritable === 'unknown') notes.add('Heritability is not known, so it is treated as heritable.')
  if (history.hct?.status === 'yes' && keys.some((k) => k !== 'ALL')) notes.add('Transplant is outside the published table and is placed in Level 3.')
  if (diagnoses.length > 1) notes.add('More than one diagnosis: all treatment is counted together and the highest level is shown.')
  if (!keys.includes('ALL')) for (const n of ALL_NOTES) notes.delete(n)
  const sorted = all(levels)
  return { level: sorted[sorted.length - 1], possible: sorted, notes: [...notes], reason: sorted.length > 1 ? `Level ${sorted.join(' or ')}, depending on missing history. The higher level is shown.` : 'From diagnosis and treatment.' }
}

const spread = (v) => (v === true ? [true] : v === false ? [false] : [false, true])
const status = (section, some) => (section?.status === 'no' ? false : some ? true : section?.status === 'yes' ? false : null)

function possibleTreatments(h, notes) {
  const relapse = (h.conditions?.items || []).includes('relapse') ? true : ['yes', 'no'].includes(h.conditions?.status) ? false : null
  const out = []
  for (const hct of spread(h.hct?.status === 'yes' ? true : h.hct?.status === 'no' ? false : null))
    for (const rt of spread(status(h.rt, (h.rt?.sites || []).length)))
      for (const chemo of spread(status(h.chemo, Object.keys(h.chemo?.agents || {}).length)))
        for (const surgery of spread(status(h.surgery, (h.surgery?.items || []).some((s) => s !== 'other'))))
          for (const again of spread(relapse))
            for (const allLevel of rt ? levelsAfterRadiationForAll(h, notes) : [1]) out.push({ hct, rt, chemo, surgery, relapse: again, allLevel })
  return out
}

function levelFor(diagnosis, given, history, content) {
  if (given.hct) return 3
  const key = content.diagnosisById[diagnosis].ncsi
  if (key === 'ALL') return given.relapse ? 3 : given.allLevel
  const code = `${given.surgery ? 'S' : ''}${given.rt ? 'R' : ''}${given.chemo ? 'C' : ''}`
  if (!code) return null
  const row = key === 'RETINO' ? (history.heritable === 'no' && diagnosis !== 'RBB' ? 'RETINO_NONHERITABLE' : 'RETINO_HERITABLE') : key
  return content.riskLevels.matrix[row][code]
}

const ALL_NOTES = ['Radiation outside the brain is not covered by the published ALL rule and is placed in Level 3.', 'Exactly 24 Gy is not covered by the published wording and is placed in Level 3.']

/** ALL: Level 2 after brain radiation under 24 Gy, otherwise Level 3. A list that may be incomplete can always hide a Level 3 field. */
function levelsAfterRadiationForAll(h, notes) {
  const sites = h.rt?.sites || []
  if (!sites.length) return [2, 3]
  let possible = [2]
  for (const s of sites) {
    const brain = ['cranial', 'craniospinal'].includes(s.site)
    if (!brain) notes.add(ALL_NOTES[0])
    if (brain && s.dose === 24) notes.add(ALL_NOTES[1])
    const own = !brain ? [3] : s.dose == null ? [2, 3] : s.dose < 24 ? [2] : [3]
    possible = all(possible.flatMap((p) => own.map((o) => Math.max(p, o))))
  }
  return h.rt.status === 'unknown' ? all([...possible, 3]) : possible
}
const none = (reason) => ({ level: null, possible: [], notes: [], reason })
