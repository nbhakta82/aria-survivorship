import { onMounted } from 'vue'

/**
 * The plan sits after the # of the address. Browsers do not send that part to a server, so no treatment history
 * reaches server logs. A plan in the part after ? is ignored on purpose: that part does reach servers.
 */
export function planCode(route) {
  return /^#(?:.*&)?p=([^&]*)/.exec(route.hash || '')?.[1] || ''
}
export const planHash = (code) => (code ? `#p=${code}` : '')
export const planRoute = (code, query = {}, name = 'surv-plan') => ({ name, query, hash: planHash(code) })

/**
 * Changes the address without moving the page. ARIA's router scrolls to the top after every change of address,
 * which would throw the user out of the table each time a choice is made.
 */
export async function stay(router, to, how = 'replace') {
  const { scrollX: left, scrollY: top } = window
  await router[how](to)
  requestAnimationFrame(() => window.scrollTo({ left, top, behavior: 'instant' }))
}

/** On a phone the details are below the list: go there after a choice, once the page has settled. */
export function showOnSmallScreen(id) {
  if (window.innerWidth >= 992) return
  requestAnimationFrame(() => requestAnimationFrame(() => {
    const panel = document.getElementById(id)
    panel?.scrollIntoView({ block: 'start' }); panel?.focus({ preventScroll: true })
  }))
}

/** ARIA's router takes a # for a place on the page and then does not go to the top of a new page. */
export function useTopOfPage() {
  onMounted(() => window.scrollTo({ left: 0, top: 0, behavior: 'instant' }))
}
