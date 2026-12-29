import { reactive } from 'vue'

/** A page of the module that is on its way, or that could not be loaded; and the plan last opened, held in memory only. */
export const routeState = reactive({ loading: false, failed: null, plan: '' })

export const isLoadError = (error) => /dynamically imported module|importing a module script|module script failed|preload CSS/i.test(error?.message || '')

let timer
/** Says "Loading" only when a page takes longer than a moment, so nothing flashes on a normal connection. */
export function watchRoutes(router, onFailure) {
  if (!router?.beforeEach) return
  const settle = () => { clearTimeout(timer); routeState.loading = false }
  router.beforeEach((to) => {
    settle()
    routeState.failed = null
    if (to.meta?.survivorship) timer = setTimeout(() => { routeState.loading = true }, 400)
  })
  router.afterEach(settle)
  router.onError((error, to, from) => {
    settle()
    if (!isLoadError(error)) return
    // Without a connection a reload would only show the browser's own error page
    if (window.navigator.onLine === false) routeState.failed = to
    else onFailure(error, to, from)
  })
}
