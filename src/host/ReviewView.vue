<script setup>
/*
 * Questions for experts, as a form: by default the clinical ones; ScreensReviewView passes the ones on the screens. Follows the rules for forms of the SHEENA kit: each question in three plain
 * parts, options with what each changes, a labelled suggestion with its source, a required note where an answer needs one,
 * "Explain this one to me first", points for information apart from the questions.
 * Answers stay in the reader's own browser until they send or download them.
 */
import { computed, reactive, ref, watch } from 'vue'
import { bundledContent as c } from '../survivorship/content/index.js'
import clinical from './review-form.json'
import { answered, asksFirst, blank, report, waiting } from './review.js'
import { sendAnswers } from './send.js'
import { VERSIONS, versionLink } from './versions.js'

const SETS = [
  { name: 'screens', to: '/review/screens', label: 'Screens and design' },
  { name: 'clinical', to: '/review', label: 'Clinical content' }
]
const CLINICAL = {
  name: 'clinical',
  form: clinical,
  key: 'aria-survivorship-review-1',
  title: 'Questions on clinical content',
  lead: `The survivorship tool is a draft. In ${clinical.items.length} places the guidelines leave a choice open, or do not agree. Please tell us what is right. You can answer as many or as few as you like.`,
  firstWhy: 'They change care for the most survivors.',
  heading: 'Answers to the questions for clinical experts, ARIA survivorship tool',
  tag: '[review]',
  label: 'content-comment',
  file: 'survivorship-review',
  roles: ['Oncologist', 'Survivorship or primary care physician', 'Cardiologist', 'Endocrinologist', 'Radiation oncologist', 'Nurse', 'Pharmacist', 'Psychologist or social worker', 'Survivor or family', 'Other'],
  infoTitle: 'Points to know about the guidelines',
  pages: true
}
const props = defineProps({ set: { type: Object, default: null } })
const set = props.set || CLINICAL
const form = set.form
const KEY = set.key
const ROLES = set.roles
const base = import.meta.env.BASE_URL

const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {} } catch { return {} } }
const saved = load()
const person = reactive({ name: '', role: '', ...saved.person })
const answers = reactive(Object.fromEntries(form.items.map((i) => [i.id, { ...blank(i), ...(saved.answers?.[i.id] || {}) }])))
const kept = ref(true)
watch([person, answers], () => { try { localStorage.setItem(KEY, JSON.stringify({ person, answers })); kept.value = true } catch { kept.value = false } }, { deep: true })

const show = ref('first')
const area = ref('')
const areas = [...new Set(form.items.map((i) => i.area))]
const first = form.items.filter((i) => i.matters)
const visible = computed(() => form.items.filter((i) => (!area.value || i.area === area.value) && (show.value === 'all' || (show.value === 'first' ? i.matters : !answered(i, answers[i.id])))))
const groups = computed(() => areas.map((a) => ({ a, items: visible.value.filter((i) => i.area === a) })).filter((g) => g.items.length))
const done = computed(() => form.items.filter((i) => answered(i, answers[i.id])).length)
const doneFirst = computed(() => first.filter((i) => answered(i, answers[i.id])).length)
const wishes = computed(() => form.items.filter((i) => asksFirst(i, answers[i.id])).length)
const ready = computed(() => done.value + wishes.value > 0 && person.name.trim() && person.role && !incomplete.value.length)
const incomplete = computed(() => form.items.filter((i) => waiting(i, answers[i.id])))
const byId = Object.fromEntries(form.items.map((i) => [i.id, i]))

const isPicked = (item, n) => (item.type === 'multi' ? answers[item.id].picks.includes(n) : answers[item.id].pick === n)
function pick(item, n, on = true) {
  const a = answers[item.id]
  if (item.type !== 'multi') { a.pick = n; return }
  if (n === 'none' || n === 'explain') a.picks = on ? [n] : []
  else a.picks = on ? [...a.picks.filter((x) => x !== 'none' && x !== 'explain'), n] : a.picks.filter((x) => x !== n)
}
const pictures = (item) => item.pictures || (item.ref ? [item.ref] : [])
const suggested = (item, n) => [item.recommended].flat().includes(n)
const extra = (item) => [...(item.type === 'multi' ? [{ n: 'none', text: 'None of these' }] : []), { n: 'other', text: 'Something else', note: 'Say what' }, { n: 'explain', text: 'Explain this one to me first', changes: 'This is not an answer. Send the form with this choice, and the explanation is sent to you.' }]
const choices = (item) => [...item.options.map((o, n) => ({ ...o, n })), ...extra(item)]
const state = (item) => (answered(item, answers[item.id]) ? ['Answered', 'text-bg-success'] : asksFirst(item, answers[item.id]) ? ['Explanation requested', 'text-bg-warning'] : waiting(item, answers[item.id]) ? ['A note is needed', 'text-bg-warning'] : ['Not answered', 'text-bg-light border'])
const link = (to) => (!to ? null : to.path ? to.path : to.topic ? { name: 'surv-topic', params: { topic: to.topic }, query: to.section ? { section: to.section } : {} } : to.cancer ? { name: 'surv-disease', params: { cancer: to.cancer, planId: to.planId } } : { name: { generator: 'surv-generator', learn: 'surv-learn', site: 'host-site' }[to.page] || 'surv-landing', params: to.page === 'learn' ? { slug: 'what' } : {} })

async function goTo(id) {
  if (!visible.value.some((i) => i.id === id)) { show.value = 'all'; area.value = '' }
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
  const e = document.getElementById(`q-${id}`); e?.scrollIntoView({ block: 'start' }); e?.focus({ preventScroll: true })
}

const message = ref('')
const sending = ref(false)
const website = ref('') // a hidden field only robots fill in
const text = () => report(form, person, answers, new Date(), set.heading)
function download() {
  const url = URL.createObjectURL(new Blob([text()], { type: 'text/plain;charset=utf-8' }))
  Object.assign(document.createElement('a'), { href: url, download: `${set.file}-${(person.name || 'answers').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.txt` }).click()
  setTimeout(() => URL.revokeObjectURL(url), 10000)
  message.value = 'The file is in your downloads. Attach it to an email to Nickhill Bhakta, or to the person who invited you.'
}
async function send() {
  sending.value = true
  message.value = ''
  const out = await sendAnswers({ form: set.tag.slice(1, -1), name: person.name, role: person.role, text: text(), website: website.value })
  message.value = out.message
  sending.value = false
}
function startAgain() {
  if (!window.confirm('Delete all your answers on this computer?')) return
  Object.assign(person, { name: '', role: '' })
  for (const i of form.items) Object.assign(answers[i.id], blank(i))
}

const pages = [
  ...c.topics.map((t) => ({ name: t.name, status: t.reviewed ? 'Reviewed' : 'Not reviewed yet', source: `${t.source.org} ${t.source.year}, page ${t.source.pages[0]}`, to: { name: 'surv-topic', params: { topic: t.id } } })),
  ...c.regimenSets.map((s) => ({ name: `${s.name}: doses of ${s.regimens.length} treatments`, status: s.reviewed ? 'Reviewed' : 'Not reviewed yet', source: `ARIA guideline ${s.source.version}, ${s.source.date}`, to: { name: 'surv-disease', params: { cancer: s.slug } } }))
]
const infoAreas = [...new Set(form.information.map((i) => i.area))]
</script>

<template>
  <div class="ag-surv container review">
    <h1>{{ set.title }}</h1>
    <p class="s-lead">{{ set.lead }}</p>
    <nav class="s-tabs no-print" aria-label="The two sets of questions">
      <RouterLink v-for="q in SETS" :key="q.to" class="s-tab" :to="q.to" :aria-current="q.name === set.name ? 'page' : undefined">{{ q.label }}</RouterLink>
    </nav>
    <section v-if="set.versions" class="s-card no-print" aria-labelledby="look">
      <h2 id="look">First, look at the three versions</h2>
      <p>Each opens in a new tab at the care plan. Press "Open the example" there, then come back here.</p>
      <ul class="list-unstyled mb-0"><li v-for="v in VERSIONS" :key="v.id" class="look"><a class="btn btn-outline-primary" :href="versionLink(v, '/care-book/survivorship/care-plan')" target="_blank" rel="noopener">{{ v.name }} version<span class="visually-hidden"> (new tab)</span></a><span>{{ v.what }}</span></li></ul>
    </section>

    <section class="s-card" aria-labelledby="how">
      <h2 id="how">How to answer</h2>
      <ol class="how">
        <li>Start with the <strong>{{ first.length }} questions that matter most</strong>. {{ set.firstWhy }}</li>
        <li>Choose one answer, or several where the question says so. Where a source supports one, it is marked <span class="s-tag aria-amg">Suggested</span>. Nothing is chosen for you: please decide yourself.</li>
        <li>Not sure what is meant? Open "More information and an example", or choose "Explain this one to me first".</li>
        <li>At the end, press Send (no account needed), or download your answers and email them. Your name, role and answers stay in this browser, so you can stop and come back; on a shared computer, press "Delete my answers" when you finish.</li>
      </ol>
      <p class="no-print"><button type="button" class="btn btn-link" @click="goTo(visible[0]?.id || form.items[0].id)">Go to the first question</button></p>
      <p class="s-note mb-3">Do not write anything about a real patient. Send passes your name, role and answers through a web service (Cloudflare) to a private inbox on GitHub that only the director of ARIA reads. If an answer changes the tool, your name may be recorded in this public project.</p>
      <div class="who no-print"><div><label class="form-label" for="r-name">Your name</label><input id="r-name" v-model="person.name" class="form-control" autocomplete="name"></div>
        <div><label class="form-label" for="r-role">Your role</label><select id="r-role" v-model="person.role" class="form-select"><option value="">Select</option><option v-for="r in ROLES" :key="r">{{ r }}</option></select></div></div>
      <details class="mt-3"><summary>Words used in the questions</summary><dl class="words"><template v-for="w in form.words" :key="w.term"><dt>{{ w.term }}</dt><dd>{{ w.meaning }}</dd></template></dl></details>
    </section>

    <div class="bar no-print" role="group" aria-label="Which questions to show">
      <div><label class="form-label" for="r-show">Show</label><select id="r-show" v-model="show" class="form-select"><option value="first">The {{ first.length }} that matter most</option><option value="all">All {{ form.items.length }} questions</option><option value="open">Not answered yet</option></select></div>
      <div><label class="form-label" for="r-area">Subject</label><select id="r-area" v-model="area" class="form-select"><option value="">All subjects</option><option v-for="a in areas" :key="a">{{ a }}</option></select></div>
      <p class="mb-0" role="status"><strong>{{ doneFirst }} of {{ first.length }}</strong> most important answered, <strong>{{ done }} of {{ form.items.length }}</strong> in all<template v-if="incomplete.length">; {{ incomplete.length }} need{{ incomplete.length === 1 ? 's' : '' }} a note</template><span v-if="!kept" class="d-block">This browser does not save. Download your answers before you leave.</span></p>
    </div>

    <p v-if="!visible.length" class="s-note">No question matches. <button type="button" class="btn btn-link" @click="show = 'all'; area = ''">Show all questions</button></p>

    <section v-for="{ a, items } in groups" :key="a" :aria-label="a">
      <h2 class="s-band">{{ a }}</h2>
      <article v-for="i in items" :id="`q-${i.id}`" :key="i.id" class="s-card question" tabindex="-1" :aria-labelledby="`t-${i.id}`">
        <div class="head"><h3 :id="`t-${i.id}`">{{ i.number }}. {{ i.title }}</h3><span class="badge" :class="state(i)[1]">{{ state(i)[0] }}</span></div>
        <div v-if="pictures(i).length" class="shots"><a v-for="(p, n) in pictures(i)" :key="p" class="shot" :href="`${base}review-screens/${p}.jpg`" target="_blank" rel="noopener"><img :src="`${base}review-screens/${p}.jpg`" :alt="`Picture ${n + 1} for: ${i.title}. Opens larger in a new tab.`" loading="lazy"><span class="s-small d-block">{{ i.captions?.[n] ? `${i.captions[n]}. ` : '' }}Open larger</span></a></div>
        <dl class="parts"><dt>What the tool does now</dt><dd>{{ i.now }}</dd><dt class="ask">What we ask you</dt><dd class="ask">{{ i.ask }}</dd><dt>What does not change</dt><dd>{{ i.same }}</dd></dl>

        <fieldset v-if="i.type !== 'longtext'"><legend class="visually-hidden">Your answer: {{ i.ask }}</legend>
          <div v-for="o in choices(i)" :key="o.n" class="choice" :class="{ on: isPicked(i, o.n), apart: o.n === 'explain' }">
            <input :id="`${i.id}-${o.n}`" class="form-check-input" :type="i.type === 'multi' ? 'checkbox' : 'radio'" :name="i.id" :checked="isPicked(i, o.n)" @change="pick(i, o.n, $event.target.checked)">
            <div><label :for="`${i.id}-${o.n}`" class="d-block"><strong>{{ o.text }}</strong> <span v-if="suggested(i, o.n)" class="s-tag aria-amg">Suggested</span><span v-if="o.changes" class="d-block s-small s-muted">{{ o.changes }}</span></label>
              <div v-if="o.note && isPicked(i, o.n)" class="mt-2"><label class="form-label" :for="`${i.id}-${o.n}-note`">{{ o.note }} (required)</label><textarea :id="`${i.id}-${o.n}-note`" v-model="answers[i.id].notes[o.n]" class="form-control" rows="2" maxlength="1500"></textarea></div></div>
          </div>
        </fieldset>
        <div v-else class="mb-3"><label class="form-label" :for="`${i.id}-text`">Your answer</label><textarea :id="`${i.id}-text`" v-model="answers[i.id].text" class="form-control" rows="4" maxlength="3000"></textarea></div>

        <p class="s-small mb-2"><strong>{{ i.recommended === null ? 'Why we suggest nothing:' : i.sure ? 'Why we suggest this:' : 'Why we suggest this (the sources do not settle it):' }}</strong> {{ i.why }}</p>
        <details><summary>More information and an example</summary><p class="mt-2">{{ i.more }}</p><p class="s-note"><strong>Example.</strong> {{ i.example }}</p></details>
        <details><summary>Technical detail</summary><p class="mt-2 s-small s-muted">{{ i.detail }}</p></details>
        <details :open="Boolean(answers[i.id].comment)"><summary>Add a comment or a source</summary><label class="visually-hidden" :for="`${i.id}-comment`">Comment on question {{ i.number }}</label><textarea :id="`${i.id}-comment`" v-model="answers[i.id].comment" class="form-control mt-2" rows="2" maxlength="1500"></textarea></details>
        <p class="s-small mt-2 mb-0 no-print"><RouterLink v-if="link(i.to)" :to="link(i.to)" target="_blank">See it in the tool<span class="visually-hidden"> (new tab)</span></RouterLink><template v-for="(l, n) in i.links || []" :key="l.url"><span v-if="n || link(i.to)"> | </span><a :href="l.url" target="_blank" rel="noopener">{{ l.label }}<span class="visually-hidden"> (new tab)</span></a></template><template v-if="i.linked.length"><span v-if="link(i.to) || i.links"> | </span>Goes together with <template v-for="(l, n) in i.linked" :key="l">{{ n ? ', ' : '' }}<button type="button" class="btn btn-link s-small" @click="goTo(l)">question {{ byId[l].number }}</button></template></template></p>
      </article>
    </section>
    <p v-if="show === 'first'" class="no-print"><button type="button" class="btn btn-outline-primary" @click="show = 'all'">Go on with the other {{ form.items.length - first.length }} questions</button></p>

    <section class="s-card no-print" aria-labelledby="send">
      <h2 id="send">Send your answers</h2>
      <p>You have answered {{ done }} of {{ form.items.length }}<template v-if="wishes">, and asked for an explanation of {{ wishes }}</template>. Unanswered questions are sent as "not answered"; that is fine.</p>
      <p v-if="incomplete.length" class="s-note warn">A note is still needed for <template v-for="(i, n) in incomplete" :key="i.id">{{ n ? ', ' : '' }}<button type="button" class="btn btn-link" @click="goTo(i.id)">question {{ i.number }}</button></template>.</p>
      <p v-if="!person.name || !person.role" class="s-note">Please fill in your name and role at the top of the page, so that we know whose answers these are.</p>
      <input v-model="website" type="text" name="hp-check" class="d-none" tabindex="-1" autocomplete="off" aria-hidden="true">
      <div class="d-flex flex-wrap gap-2"><button type="button" class="btn btn-primary" :disabled="!ready || sending" @click="send">{{ sending ? 'Sending…' : 'Send' }}</button><button type="button" class="btn btn-outline-primary" :disabled="!ready" @click="download">Download my answers, to send by email</button><button type="button" class="btn btn-link ms-auto" @click="startAgain">Delete my answers</button></div>
      <p role="status" class="mt-2 mb-0">{{ message }}</p>
      <p class="s-small s-muted mt-2 mb-0">Your answers do not change the tool by themselves. The director of ARIA reads all of them and decides, and each change says where it comes from.</p>
    </section>

    <section class="s-card" aria-label="Background"><h2>For information: nothing to answer here</h2>
      <details><summary>Already decided ({{ form.decided.length }})</summary><ul class="s-list mt-2"><li v-for="d in form.decided" :key="d.what"><strong>{{ d.what }}</strong> {{ d.why }}</li></ul></details>
      <details><summary>{{ set.infoTitle }} ({{ form.information.length }})</summary><template v-for="a in infoAreas" :key="a"><h3 class="mt-3">{{ a }}</h3><ul class="s-list"><li v-for="p in form.information.filter((x) => x.area === a)" :key="p.text">{{ p.text }}</li></ul></template></details>
      <details v-if="set.pages"><summary>Pages of the tool that wait for a full review ({{ pages.filter((p) => p.status !== 'Reviewed').length }})</summary><ul class="s-list mt-2"><li v-for="p in pages" :key="p.name"><RouterLink :to="p.to">{{ p.name }}</RouterLink>: {{ p.status }}. Source: {{ p.source }}.</li></ul></details>
    </section>
  </div>
</template>

<style scoped>
.shots { display: flex; flex-wrap: wrap; gap: 1rem; margin: .25rem 0 1rem; } .shot { display: block; flex: 1 1 18rem; max-width: 40rem; } .shot img { display: block; width: 100%; height: auto; max-height: 26rem; object-fit: contain; object-position: left top; border: 1px solid var(--s-line); border-radius: .25rem; }
.s-tab[aria-current='page'] { border-bottom-color: var(--s-primary); }
.look { display: flex; flex-wrap: wrap; align-items: center; gap: .5rem 1rem; margin-bottom: .75rem; } .look .btn { min-width: 13rem; } .look span { flex: 1 1 18rem; }
.how { padding-left: 1.25rem; } .how li { margin-bottom: .4rem; }
.who { display: grid; gap: 1rem; grid-template-columns: repeat(auto-fit, minmax(min(100%, 16rem), 1fr)); max-width: 46rem; }
.words { margin: .75rem 0 0; } .words dt { font-weight: 600; } .words dd { margin: 0 0 .5rem; }
.bar { display: flex; flex-wrap: wrap; gap: 1rem; align-items: end; background: #fff; border-top: 4px solid var(--s-primary); border-radius: .25rem; box-shadow: 0 .2rem .4rem #00000026; padding: 1rem 1.25rem; margin-bottom: 1.5rem; } .bar > div { flex: 1 1 14rem; max-width: 22rem; } .bar p { padding-bottom: .4rem; }
.question { padding: 1.5rem; scroll-margin-top: 1rem; } .question:focus { outline: none; }
/* A long word and the label do not fit side by side on a narrow phone: the label then goes under the title */
.head { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: flex-start; gap: 0 1rem; } .head h3 { flex-grow: 1; width: min-content; min-width: 0; } .head .badge { flex: none; }
.parts { display: grid; grid-template-columns: 12rem minmax(0, 1fr); gap: .5rem 1rem; margin: .5rem 0 1rem; } .parts dt { font-weight: 600; color: var(--s-muted); } .parts dd { margin: 0; max-width: 46rem; } .parts .ask { font-weight: 600; color: var(--s-dark); padding-block: .35rem; } .parts dd.ask { font-size: 1.2rem; line-height: 1.35; }
.choice { display: flex; gap: .75rem; border: 1px solid var(--s-line); border-radius: .35rem; padding: .65rem .9rem; margin-bottom: .5rem; } .choice.on { border-color: var(--s-primary); background: var(--s-lilac-soft); box-shadow: inset 0 0 0 1px var(--s-primary); } .choice > div { flex: 1; min-width: 0; } .choice.apart { margin-top: 1rem; border-style: dashed; } .choice input { flex: none; margin-top: .2rem; } .choice label { cursor: pointer; }
details { margin-bottom: .5rem; } summary { font-weight: 600; color: var(--s-link); min-height: 44px; display: flex; align-items: center; cursor: pointer; } summary::before { content: '+'; width: 1.25rem; font-weight: 800; } details[open] > summary::before { content: '\2212'; }
@media (max-width: 767.98px) { .parts { grid-template-columns: minmax(0, 1fr); gap: .15rem; } .parts dd { margin-bottom: .6rem; } .question { padding: 1rem; } }
</style>
