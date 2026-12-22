// The ARIA diseases that have survivorship content, and their treatment plans.
const files = import.meta.glob('../survivorship/content/regimens/*.json', { eager: true, import: 'default' })

export const DISEASES = [
  { slug: 'hodgkin-lymphoma', name: 'Hodgkin Lymphoma' },
  { slug: 'acute-lymphoblastic-leukemia', name: 'Acute Lymphoblastic Leukemia' },
  { slug: 'osteosarcoma', name: 'Osteosarcoma' },
  { slug: 'low-grade-glioma', name: 'Low-Grade Glioma' },
  { slug: 'medulloblastoma', name: 'Medulloblastoma' },
  { slug: 'neuroblastoma', name: 'Neuroblastoma' },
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

// The live "Select a Disease" menu. Only diseases with survivorship content are links here.
export const MENU = [
  [{ title: 'Leukemia', icon: 'fa-tint', items: ['Acute Lymphoblastic Leukemia', 'Acute Myelocytic Leukemia', 'Acute Promyelocytic Leukemia'] },
    { title: 'Lymphoma', icon: 'fa-disease', items: ['Anaplastic Large Cell Lymphoma', 'Acute Lymphoblastic Lymphoma', 'Burkitt Lymphoma', 'Diffuse Large B-Cell Lymphoma', 'Hodgkin Lymphoma'] }],
  [{ title: 'Solid Tumor', icon: 'fa-bacterium', items: ['Ewing Sarcoma', 'Germ Cell Tumor', 'Hepatoblastoma', 'Neuroblastoma', 'Nasopharyngeal Carcinoma', 'Osteosarcoma', 'Retinoblastoma Bilateral', 'Retinoblastoma Unilateral', 'Rhabdomyosarcoma', 'Wilms Tumor'] }],
  [{ title: 'CNS Tumor', icon: 'fa-brain', items: ['Diffuse Pontine Glioma', 'Ependymoma', 'Glioblastoma Multiforme', 'High-Grade Glioma', 'Low-Grade Glioma', 'Medulloblastoma', 'Primary CNS Germ Cell Tumor'] },
    { title: 'Miscellaneous Tumor', icon: 'fa-virus', items: ['Langerhans Cell Histiocytosis'] }]
].map((column) => column.map((g) => ({ ...g, items: g.items.map((name) => ({ name, slug: DISEASES.find((d) => d.name === name)?.slug || null })) })))
