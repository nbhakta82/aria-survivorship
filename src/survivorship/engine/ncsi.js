const spread = (v) => (v === true ? [1] : v === false ? [0] : [0, 1])

/** Suggested follow-up level from the published NCSI table. Unknown treatments give every level still possible. */
export function followUpLevel(history, content) {
  const all = [history.diagnosis, ...(history.otherDiagnoses || [])].map((diagnosis) => levelFor({ ...history, diagnosis }, content))
  if (all.length === 1) return all[0]
  const best = all.reduce((a, b) => ((b.level || 0) > (a.level || 0) ? b : a))
  return { ...best, notes: [...best.notes, 'More than one diagnosis: all treatment is counted together and the highest level is shown.'] }
}

function levelFor(history, content) {
  const { matrix } = content.riskLevels
  const key = history.diagnosis ? content.diagnosisById[history.diagnosis].ncsi : null
  if (!history.diagnosis) return none('The diagnosis is not known.')
  if (!key) return none('This diagnosis is not in the published table. The clinician decides the level.')
  const given = (section, test) => (section?.status === 'no' ? false : test ? true : section?.status === 'yes' ? false : null)
  const chemo = given(history.chemo, Object.keys(history.chemo?.agents || {}).length)
  const rt = given(history.rt, (history.rt?.sites || []).length)
  const surgery = given(history.surgery, (history.surgery?.items || []).some((s) => s !== 'other'))
  const hct = history.hct?.status === 'yes' ? true : history.hct?.status === 'no' ? false : null
  const relapse = (history.conditions?.items || []).includes('relapse') ? true : ['yes', 'no'].includes(history.conditions?.status) ? false : null
  const notes = []
  const levels = new Set()

  for (const t of spread(hct)) for (const r of spread(rt)) {
    if (t) { levels.add(3); continue }
    if (key === 'ALL') {
      for (const again of spread(relapse)) {
        if (again) levels.add(3)
        else if (!r) levels.add(1)
        else for (const l of allRadiation(history, notes)) levels.add(l)
      }
      continue
    }
    for (const c of spread(chemo)) for (const s of spread(surgery)) {
      const code = `${s ? 'S' : ''}${r ? 'R' : ''}${c ? 'C' : ''}`
      if (!code) continue
      const rows = key === 'RETINO' ? (history.heritable === 'no' && history.diagnosis !== 'RBB' ? 'RETINO_NONHERITABLE' : 'RETINO_HERITABLE') : key
      levels.add(matrix[rows][code])
    }
  }
  if (!levels.size) return none('No treatment is recorded, and the published table starts from the treatment given.')
  if (key === 'RETINO' && history.heritable === 'unknown') notes.push('Heritability is not known, so it is treated as heritable.')
  if (hct && key !== 'ALL') notes.push('Transplant is outside the published table and is placed in Level 3.')
  const sorted = [...levels].sort()
  return { level: sorted[sorted.length - 1], possible: sorted, notes: [...new Set(notes)], reason: sorted.length > 1 ? `Level ${sorted.join(' or ')}, depending on missing history. The higher level is shown.` : 'From diagnosis and treatment.' }
}

function allRadiation(history, notes) {
  const sites = history.rt?.sites || []
  if (!sites.length) return [2, 3]
  if (sites.some((s) => !['cranial', 'craniospinal'].includes(s.site))) {
    notes.push('Radiation outside the brain is not covered by the published ALL rule and is placed in Level 3.')
    return [3]
  }
  return sites.reduce((worst, s) => {
    const l = s.dose == null ? [2, 3] : s.dose < 24 ? [2] : [3]
    if (s.dose === 24) notes.push('Exactly 24 Gy is not covered by the published wording and is placed in Level 3.')
    return Math.max(...l) > Math.max(...worst) ? l : worst
  }, [2])
}
const none = (reason) => ({ level: null, possible: [], notes: [], reason })
