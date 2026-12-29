import { encodePlan } from '../src/survivorship/engine/codec.js'
import { emptyHistory } from '../src/survivorship/engine/history.js'

/** An invented survivor: Hodgkin lymphoma, treated on HOD-C-3. */
export const PLAN = encodePlan({
  ...emptyHistory(2026), sex: 'female', yob: 2007, diagnosis: 'HOD', yod: 2019, eot: 2020, regimen: 'HOD-C-3', stratum: 'C',
  chemo: { status: 'yes', agents: { doxorubicin: { dose: 160 }, cyclophosphamide: { dose: 4000 } } },
  rt: { status: 'yes', sites: [{ site: 'chest', dose: 21 }], end: 2020 },
  surgery: { status: 'no', items: [] }, hct: { status: 'no', type: null }, conditions: { status: 'no', items: [] }
})
const BASE = '#/care-book/survivorship'
export const planPage = (code, tab = 'visit') => `${BASE}/care-plan/view?tab=${tab}#p=${code}`

export const PAGES = {
  landing: BASE,
  learn: `${BASE}/learn/what`,
  'late effects': `${BASE}/late-effects`,
  'one late effect': `${BASE}/late-effects/cardiomyopathy`,
  'choose a cancer': `${BASE}/regimens`,
  'disease page': '#/hodgkin-lymphoma/survivorship/HOD-C-3',
  'care plan introduction': `${BASE}/care-plan`,
  generator: `${BASE}/care-plan/new`,
  'plan: visit': planPage(PLAN),
  'plan: overview': planPage(PLAN, 'overview'),
  'plan: risks': planPage(PLAN, 'risks'),
  resources: `${BASE}/resources`,
  'questions for experts': '#/review',
  'questions on the screens': '#/review/screens'
}
