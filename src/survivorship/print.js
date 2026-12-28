import { onBeforeUnmount, onMounted } from 'vue'

/** Folded parts are opened for printing, so that paper never holds less than the screen offers. */
export function useOpenForPrint(root) {
  let closed = []
  const before = () => { closed = [...(root.value?.querySelectorAll('details.fold:not([open])') || [])]; closed.forEach((d) => { d.open = true }) }
  const after = () => { closed.forEach((d) => { d.open = false }); closed = [] }
  onMounted(() => { window.addEventListener('beforeprint', before); window.addEventListener('afterprint', after) })
  onBeforeUnmount(() => { window.removeEventListener('beforeprint', before); window.removeEventListener('afterprint', after) })
}
