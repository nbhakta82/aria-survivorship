<script setup>
// Show/hide menu (disclosure pattern): Tab moves through it, Escape closes it.
import { nextTick, onBeforeUnmount, onMounted, ref, useId, watch } from 'vue'
import { useRoute } from 'vue-router'

defineProps({
  label: { type: String, default: undefined },
  buttonClass: { type: String, default: '' }
})

const route = useRoute()
const id = useId()
const root = ref(null)
const button = ref(null)
const open = ref(false)

async function place() {
  const panel = document.getElementById(id)
  panel.style.transform = ''
  if (!open.value) return
  await nextTick()
  const box = panel.getBoundingClientRect()
  const wide = document.documentElement.clientWidth
  const shift = box.right > wide - 12 ? Math.max(wide - 12 - box.right, 12 - box.left) : box.left < 12 ? 12 - box.left : 0
  panel.style.transform = shift ? `translateX(${shift}px)` : ''
  panel.style.maxHeight = `${Math.max(200, window.innerHeight - box.top - 12)}px`
}
watch(open, place)

function close() {
  open.value = false
}
function onEscape() {
  if (!open.value) return
  close()
  button.value.focus()
}
function onFocusout(event) {
  if (event.relatedTarget && !root.value.contains(event.relatedTarget)) close()
}
function onPanelClick(event) {
  if (event.target.closest('a, button')) close()
}
function onDocumentClick(event) {
  if (!root.value.contains(event.target)) close()
}

watch(() => route.fullPath, close)
onMounted(() => document.addEventListener('click', onDocumentClick))
onBeforeUnmount(() => document.removeEventListener('click', onDocumentClick))
</script>

<template>
  <div ref="root" class="host-menu" @keydown.esc="onEscape" @focusout="onFocusout">
    <button
      ref="button"
      type="button"
      :class="buttonClass"
      :aria-label="label"
      :aria-expanded="open"
      :aria-controls="id"
      @click="open = !open"
    >
      <slot name="button" />
    </button>
    <div v-show="open" :id="id" class="host-menu__panel" @click="onPanelClick">
      <slot />
    </div>
  </div>
</template>

<style>
.host-menu {
  position: relative;
}
.host-menu__panel {
  position: absolute;
  top: calc(100% + 0.5rem);
  left: 0;
  z-index: 1050;
  width: max-content;
  min-width: 13rem;
  max-width: calc(100vw - 1.5rem);
  max-height: 75vh;
  overflow-y: auto;
  padding: 0.5rem 0;
  border-radius: 0.5rem;
  background: #fff;
  box-shadow: 0 0.4rem 1rem #00000040;
  color: #212529;
  text-align: left;
}
.host-menu__panel ul {
  margin: 0;
  padding: 0;
  list-style: none;
}
.host-menu--end .host-menu__panel {
  right: 0;
  left: auto;
}
.host-menu__panel .dropdown-item {
  padding: 0.5rem 1rem;
  white-space: normal;
}
.host-menu__panel .dropdown-item.active {
  color: #fff;
}
</style>
