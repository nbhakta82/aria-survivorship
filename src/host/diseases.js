// The five ARIA diseases that have survivorship content, and their treatment plans.
const files = import.meta.glob('../survivorship/content/regimens/*.json', { eager: true, import: 'default' })

export const DISEASES = [
  { slug: 'hodgkin-lymphoma', name: 'Hodgkin Lymphoma' },
  { slug: 'acute-lymphoblastic-leukemia', name: 'Acute Lymphoblastic Leukemia' },
  { slug: 'osteosarcoma', name: 'Osteosarcoma' },
  { slug: 'low-grade-glioma', name: 'Low-Grade Glioma' },
  { slug: 'retinoblastoma-unilateral', name: 'Retinoblastoma Unilateral' }
]

const bySlug = new Map(Object.values(files).map((file) => [file.slug, file]))

export function isDisease(slug) {
  return DISEASES.some((d) => d.slug === slug)
}

export function diseaseName(slug) {
  const known = DISEASES.find((d) => d.slug === slug)
  if (known) return known.name
  return String(slug || '').replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase())
}

// Date of the ARIA guideline that the regimen file was read from
export function updatedDate(slug) {
  return bySlug.get(slug)?.source?.date || ''
}

export function plansFor(slug) {
  return bySlug.get(slug)?.regimens || []
}

export function findPlan(slug, planId) {
  if (!planId) return null
  const wanted = planId.trim().toUpperCase()
  const plans = plansFor(slug)
  return (
    plans.find((p) => p.id.toUpperCase() === wanted) ||
    plans.find((p) => p.ariaPlanIds?.some((id) => id.toUpperCase() === wanted)) ||
    null
  )
}
