<script setup>
import { computed } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import HostMenu from './HostMenu.vue'
import { MENU, diseaseName, isDisease } from './diseases'
import { VERSION, VERSIONS, versionLink } from './versions'

const route = useRoute()
const here = VERSIONS.find((v) => v.id === VERSION)
const others = VERSIONS.filter((v) => v.id !== VERSION)
const base = import.meta.env.BASE_URL

const topLinks = [
  { label: 'Care Book', to: '/care-book/survivorship', prefix: '/care-book' },
  { label: 'Care Tools', to: '/care-tools', prefix: '/care-tools' },
  { label: 'Library', to: '/library', prefix: '/library' },
  { label: 'Collaborations', to: '/collaborations', prefix: '/collaborations' },
  { label: 'User Guides', to: '/user-guides', prefix: '/user-guides' }
]
const moreLinks = [
  { label: 'Contacts and Support', href: 'https://aria.stjude.org/contact' },
  { label: 'About ARIA Guide', href: 'https://aria.stjude.org/about' },
  { label: 'FAQ', href: 'https://aria.stjude.org/faq' },
  { label: 'Together', href: 'https://together.stjude.org/en-us' },
  {
    label: 'Cure4Kids',
    href: 'https://global.stjude.org/en-us/programs/education-and-leadership-development/cure4kids.html'
  }
]

// The disease of the current page, if the purple bar should show the disease sub menu
const disease = computed(() => {
  const name = String(route.name || '')
  if (name === 'surv-disease') return route.params.cancer
  const first = route.path.split('/')[1]
  return isDisease(first) ? first : null
})

const subLinks = computed(() => {
  const slug = disease.value
  if (slug) {
    return [
      { label: 'Plan Overview', to: `/${slug}/treatment`, current: route.name === 'host-treatment' || route.name === 'surv-disease' ? 'page' : null },
      { label: 'Surgery', to: `/${slug}/surgery`, current: route.path === `/${slug}/surgery` ? 'page' : null },
      {
        label: 'Radiotherapy',
        to: `/${slug}/radiotherapy`,
        current: route.path === `/${slug}/radiotherapy` ? 'page' : null
      }
    ]
  }
  const survivorship = String(route.name || '').startsWith('surv-')
  return [
    { label: 'Supportive Care', to: '/care-book/supportive-care' },
    { label: 'Palliative Care', to: '/care-book/palliative-care' },
    { label: 'Survivorship', to: '/care-book/survivorship', current: survivorship ? 'true' : null }
  ].map((link) => ({
    ...link,
    current: route.path === link.to ? 'page' : link.current || null
  }))
})

function print() {
  // let the menu close before the print dialogue takes the page
  setTimeout(() => window.print(), 0)
}
</script>

<template>
  <header class="ag-header d-print-none">
    <div class="ag-notice">
      <p class="container">
        <span class="ag-notice__pill d-none d-sm-inline-block">{{ here.id === 'current' ? 'New' : 'Trial' }}</span>
        <strong>Prototype<span class="d-none d-sm-inline"> for testing</span>. Not for clinical use.</strong>
        <span class="ag-notice__version"><span class="d-none d-sm-inline">You are on the </span><strong>{{ here.name }}</strong>.
          <span v-if="!['host-review', 'host-screens'].includes(route.name)" class="d-block d-md-inline"><span class="d-none d-sm-inline">This page in</span><span class="d-sm-none">See also</span>: <template v-for="(v, n) in others" :key="v.id"><template v-if="n"> | </template><a :href="versionLink(v, route.fullPath)">{{ v.name }}</a></template></span>
        </span>
      </p>
    </div>

    <div class="container ag-top">
      <RouterLink class="ag-top__logo" to="/">
        <img :src="`${base}aria-logo.png`" alt="ARIA Guide, prototype home" width="600" height="200" />
      </RouterLink>

      <HostMenu class="ag-top__disease" button-class="ag-disease-toggle">
        <template #button>{{ disease ? diseaseName(disease) : 'Select a Disease' }} <i class="fas fa-caret-down" aria-hidden="true"></i></template>
        <div class="mega">
          <div v-for="(column, n) in MENU" :key="n">
            <template v-for="g in column" :key="g.title">
              <h4 class="ag-menu__title">{{ g.title }} <i class="fas" :class="g.icon" aria-hidden="true"></i></h4>
              <ul>
                <li v-for="d in g.items" :key="d.name">
                  <RouterLink v-if="d.slug" class="mega__link" :aria-current="disease === d.slug ? 'true' : undefined" :to="route.name === 'host-treatment' ? `/${d.slug}/treatment` : `/${d.slug}/survivorship`">{{ d.name }}</RouterLink>
                  <span v-else class="mega__off">{{ d.name }}</span>
                </li>
              </ul>
            </template>
          </div>
          <p class="mega__note">*Survivorship content is not available yet for the inactive diseases.</p>
        </div>
      </HostMenu>

      <nav class="ag-top__nav d-none d-lg-block" aria-label="ARIA Guide">
        <ul>
          <li v-for="link in topLinks" :key="link.label">
            <RouterLink :to="link.to" :aria-current="route.path.startsWith(link.prefix) ? 'true' : undefined">
              {{ link.label }}
            </RouterLink>
          </li>
        </ul>
      </nav>

      <div class="ag-top__icons">
        <RouterLink class="ag-icon d-none d-sm-flex" to="/site-settings" aria-label="Account" title="Account">
          <i class="fas fa-user-circle" aria-hidden="true"></i>
        </RouterLink>
        <RouterLink
          class="ag-icon d-none d-sm-flex"
          to="/notifications"
          aria-label="Notifications"
          title="Notifications"
        >
          <i class="fas fa-bell" aria-hidden="true"></i>
        </RouterLink>
        <HostMenu class="host-menu--end" button-class="ag-icon" label="Main menu">
          <template #button><i class="fas fa-bars" aria-hidden="true"></i></template>
          <nav aria-label="Main menu">
            <div class="d-lg-none">
              <ul>
                <li v-for="link in topLinks" :key="link.label">
                  <RouterLink class="dropdown-item" :to="link.to">{{ link.label }}</RouterLink>
                </li>
              </ul>
              <hr class="dropdown-divider" />
              <ul>
                <li v-for="link in subLinks" :key="link.label">
                  <RouterLink class="dropdown-item" :to="link.to" :aria-current="link.current || undefined">
                    {{ link.label }}
                  </RouterLink>
                </li>
                <li class="d-sm-none">
                  <button type="button" class="dropdown-item" @click="print">Print or save as PDF</button>
                </li>
                <li class="d-sm-none"><RouterLink class="dropdown-item" to="/site-settings">Account</RouterLink></li>
                <li class="d-sm-none">
                  <RouterLink class="dropdown-item" to="/notifications">Notifications</RouterLink>
                </li>
              </ul>
              <hr class="dropdown-divider" />
            </div>
            <ul>
              <li v-for="link in moreLinks" :key="link.label">
                <a class="dropdown-item" :href="link.href" target="_blank" rel="noopener">{{ link.label }}</a>
              </li>
            </ul>
          </nav>
        </HostMenu>
      </div>
    </div>

    <div class="ag-bar">
      <nav class="container" :aria-label="disease ? 'Disease sections' : 'Care Book sections'">
        <RouterLink class="ag-home-icon" to="/" aria-label="Home" title="Home">
          <i class="fas fa-home" aria-hidden="true"></i>
        </RouterLink>
        <ul class="ag-plan-nav">
          <li v-for="link in subLinks" :key="link.label">
            <RouterLink
              class="nav-link"
              :class="{ active: link.current }"
              active-class=""
              exact-active-class=""
              :to="link.to"
              :aria-current="link.current || undefined"
            >
              {{ link.label }}
            </RouterLink>
          </li>
        </ul>
        <HostMenu class="host-menu--end d-none d-sm-block" button-class="ag-export">
          <template #button>Export <i class="fas fa-caret-down" aria-hidden="true"></i></template>
          <ul>
            <li><button type="button" class="dropdown-item" @click="print">Print or save as PDF</button></li>
          </ul>
        </HostMenu>
      </nav>
    </div>
  </header>
</template>

<style scoped>
.mega { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 17rem), 1fr)); gap: 0 1.5rem; width: min(78rem, calc(100vw - 3rem)); padding: 0.75rem 1rem; }
.mega ul { padding: 0.5rem 0 1rem 1rem; }
.mega li { padding: 0.2rem 0; font-weight: 600; }
.mega__link { display: inline-block; padding: 0.15rem 0; color: #4871b7; text-decoration: none; }
.mega__link:hover { text-decoration: underline; }
.mega__off { color: #6c757d; }
.mega .ag-menu__title i { color: #712d91; font-size: 1.6rem; }
.mega__note { grid-column: 1 / -1; margin: 0; padding-top: 0.75rem; border-top: 1px solid #ced4da; font-size: 0.9rem; font-style: italic; }
.ag-header {
  background: #fff;
}
.ag-notice {
  background: #edf1f9;
}
.ag-notice p {
  margin-bottom: 0;
  padding-block: 0.5rem;
  font-size: 0.9rem;
  text-align: center;
}
.ag-notice__version {
  display: inline-block;
  margin-left: 0.75rem;
}
@media (max-width: 575.98px) {
  .ag-notice p { padding-block: 0.25rem; font-size: 0.8rem; line-height: 1.35; }
  .ag-notice__version { margin-left: 0.25rem; }
}
.ag-notice__version a {
  color: #491367;
  font-weight: 600;
  text-decoration: underline;
}
.ag-notice__pill {
  display: inline-block;
  margin-right: 0.5rem;
  padding: 0 0.5rem;
  border-radius: 1rem;
  background: #712d91;
  color: #fff;
  font-size: .8rem;
  font-weight: 600;
}
.ag-top {
  position: relative;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 1rem;
  min-height: 76px;
}
.ag-top__logo {
  flex: none;
}
.ag-top__logo img {
  display: block;
  width: 170px;
  height: auto;
}
.ag-top :deep(.ag-disease-toggle) {
  padding: 0.4rem 1rem;
  border: 0;
  border-radius: 1rem;
  background: #e3d5e9;
  color: #491367;
  font-weight: 600;
  white-space: nowrap;
}
.ag-top__nav ul {
  display: flex;
  margin: 0;
  padding: 0;
  list-style: none;
}
.ag-top__nav li + li {
  border-left: 1px solid #ced4da;
}
.ag-top__nav a {
  display: block;
  padding: 0 0.9rem;
  color: #4871b7;
  font-weight: 700;
  text-decoration: none;
  white-space: nowrap;
}
.ag-top__nav a:hover {
  text-decoration: underline;
}
.ag-top__icons {
  display: flex;
  flex: none;
  align-items: center;
  margin-left: auto;
}
.ag-top__icons :deep(.ag-icon) {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  border: 0;
  border-radius: 50%;
  background: transparent;
  color: #495057;
  font-size: 1.4rem;
  text-decoration: none;
}
.ag-top__icons :deep(.ag-icon.d-none) {
  display: none;
}
@media (min-width: 576px) {
  .ag-top__icons :deep(.ag-icon.d-sm-flex) {
    display: flex;
  }
}

.ag-bar {
  background: #491367;
  color: #fff;
}
.ag-bar nav {
  display: flex;
  align-items: center;
  gap: 2rem;
  min-height: 55px;
}
.ag-bar :focus-visible {
  outline-color: #fff;
}
.ag-bar .host-menu__panel :focus-visible {
  outline-color: #712d91;
}
.ag-home-icon {
  flex: none;
  color: #fff;
  font-size: 1.4rem;
}
.ag-bar :deep(.ag-export) {
  padding: 0.15rem 0.9rem;
  border: 1px solid #fff;
  border-radius: 1rem;
  background: transparent;
  color: #fff;
  font-size: 0.9rem;
  white-space: nowrap;
}

@media (max-width: 1199.98px) {
  .ag-top {
    gap: 0.5rem;
  }
  .ag-top__logo img {
    width: 136px;
  }
  .ag-top__nav a {
    padding: 0 0.4rem;
    font-size: .9rem;
  }
}
@media (max-width: 575.98px) {
  .ag-top {
    gap: 0.5rem;
  }
  .ag-top__logo img {
    width: 126px;
  }
  .ag-top :deep(.ag-disease-toggle) {
    padding: 0.35rem 0.6rem;
    font-size: 0.8rem;
  }
  /* the disease menu opens across the header row so it never leaves the screen */
  .ag-top__disease {
    position: static;
  }
  .ag-top__disease :deep(.host-menu__panel) {
    top: 100%;
    right: 12px;
    left: 12px;
    width: auto;
  }
  .ag-bar nav {
    gap: 1rem;
    font-size: .9rem;
  }
  .ag-bar .ag-plan-nav {
    column-gap: 1rem;
  }
}
@media (max-width: 359.98px) {
  .ag-top {
    gap: 0.25rem;
  }
  .ag-top__logo img {
    width: 100px;
  }
  .ag-top :deep(.ag-disease-toggle) {
    padding: 0.3rem 0.5rem;
    font-size: .8rem;
  }
}
</style>
