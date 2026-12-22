import { inject } from 'vue'

export const SURVIVORSHIP = Symbol('survivorship')
export function useSurvivorship() {
  const context = inject(SURVIVORSHIP)
  if (!context) throw new Error('Survivorship is not installed: call app.use(createSurvivorship())')
  return context
}

/** Link to a comment form on GitHub, filled in with the identifier of the content on screen. Never carries patient details. */
export function commentUrl(repo, id, kind = 'content') {
  if (!repo) return null
  const query = new URLSearchParams({ template: `${kind}-comment.yml`, title: `[${kind}] ${id}`, 'content-id': id })
  return `https://github.com/${repo.owner}/${repo.name}/issues/new?${query}`
}

export const BASIS = {
  ighg: { label: 'IGHG', title: 'From the IGHG published recommendations, July 2026' },
  'aria-draft': { label: 'ARIA draft', title: 'From the draft ARIA content in the MURAL; not in IGHG' },
  wireframe: { label: 'Wireframe', title: 'Shown in the MURAL wireframe; no guideline source yet' },
  placeholder: { label: 'Placeholder', title: 'Not a recommendation. Stands in until the ARIA panel decides' }
}
export const STATUS = {
  due: { label: 'Recommended this year', icon: 'fa-check', cls: 'is-due' },
  context: { label: 'As clinically indicated or in specific circumstances', icon: 'fa-circle', cls: 'is-context' },
  shared: { label: 'Shared decision', icon: 'fa-comments', cls: 'is-shared' },
  not: { label: 'Not routinely recommended', icon: 'fa-times', cls: 'is-not' },
  unknown: { label: 'Depends on missing history', icon: 'fa-question', cls: 'is-unknown' }
}
export const STRENGTH = {
  strong: 'Strong recommendation', moderate: 'Moderate recommendation', shared: 'Shared decision',
  notRecommended: 'Not recommended', context: 'As clinically indicated'
}
