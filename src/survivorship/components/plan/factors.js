import { ageIn, isGrowing, isPubertyComplete } from '../../engine/schedule.js'

/** The patient facts that can change from year to year, as they stand for one visit. */
export function patientFactors(history, year) {
  const age = ageIn(history, year)
  return [
    { id: 'growing', name: 'Still growing', value: isGrowing(history, year), show: age === null || age < 22 },
    { id: 'puberty_complete', name: 'Puberty complete', value: isPubertyComplete(history, year), ask: true, show: age === null || (age >= 8 && age < 22) },
    { id: 'pregnant', name: 'Pregnant', value: Boolean(history.mods[year]?.pregnant), show: history.sex === 'female' && (age ?? 20) >= 10 && (age ?? 20) <= 60 },
    { id: 'planning_pregnancy', name: 'Planning pregnancy', value: Boolean(history.mods[year]?.planning_pregnancy), show: history.sex === 'female' && (age ?? 20) >= 16 && (age ?? 20) <= 60 },
    { id: 'fertility_question', name: 'Asks about fertility', value: Boolean(history.mods[year]?.fertility_question), show: true }
  ].filter((f) => f.show).map((f) => ({ ...f, asked: ['pregnant', 'planning_pregnancy', 'fertility_question'].includes(f.id) && history.mods[year]?.[f.id] === undefined }))
}
