<script setup>
import { RouterLink } from 'vue-router'
import clinical from './review-form.json'
import screens from './screens-form.json'
import { VERSION, VERSIONS, versionLink } from './versions'

const questions = [
  { to: '/review/screens', who: 'Content and design experts', title: 'Questions on screens and design', button: 'Answer the screen and design questions', text: `Which version to build on, and where it may differ from the ARIA Guide. ${screens.items.length} questions with pictures.` },
  { to: '/review', who: 'Clinical experts', title: 'Questions on clinical content', button: 'Answer the clinical questions', text: `Places where the guidelines leave a choice open. ${clinical.items.length} questions.` }
]

const jump = (id) => document.getElementById(id)?.scrollIntoView?.()

const choices = [
  {
    to: '/care-book/survivorship',
    icon: 'fa-ribbon',
    title: 'Survivorship landing page',
    text: 'The new section of the Care Book: what survivorship care is, and the late effects guidance.'
  },
  {
    to: '/care-book/survivorship/care-plan/new',
    icon: 'fa-clipboard-list',
    title: 'Care plan generator',
    text: 'Enter what a survivor was treated with and get a follow-up plan.'
  },
  {
    to: '/hodgkin-lymphoma/treatment/HOD-A-2',
    icon: 'fa-prescription-bottle-alt',
    title: 'Hodgkin lymphoma example',
    text: 'Start from treatment plan HOD-A-2 and follow the link into survivorship care.'
  },
  { to: '/team', icon: 'fa-users', title: 'Who is working', text: 'The people building and checking this section.' }
]
</script>

<template>
  <div class="container py-4">
    <h1>Survivorship in the ARIA Guide: a prototype</h1>
    <p class="lead">
      This site shows a proposed Survivorship section in the place it would have in the ARIA Guide, so that clinicians can
      try it and say what should change. The menus and page frame around it are a stand-in, not the real ARIA Guide.
      <strong>Do not use it to care for patients.</strong>
    </p>

    <p class="home-jump">Go to: <button type="button" class="btn btn-link" @click="jump('h-versions')">the three versions</button> | <button type="button" class="btn btn-link" @click="jump('h-questions')">our questions</button></p>

    <h2 id="h-versions" class="home-step">1. Look at the three versions</h2>
    <ul class="home-choices">
      <li v-for="v in VERSIONS" :key="v.id" class="card">
        <h3>{{ v.name }}</h3>
        <p>{{ v.what }}</p>
        <p class="home-links">
          <span v-if="v.id === VERSION" class="home-here">You are here</span>
          <a v-else class="btn btn-outline-primary" :href="versionLink(v)">Open the {{ v.name }}</a>
          <a :href="versionLink(v, '/care-book/survivorship/care-plan')">Care plan page: press “Open the example”<span class="visually-hidden"> ({{ v.name }})</span></a>
        </p>
      </li>
    </ul>

    <h2 id="h-questions" class="home-step">2. Answer our questions</h2>
    <ul class="home-choices">
      <li v-for="q in questions" :key="q.to" class="card">
        <span class="home-who">For {{ q.who.toLowerCase() }}</span>
        <h3>{{ q.title }}</h3>
        <p>{{ q.text }} No account needed.</p>
        <p class="home-links"><RouterLink class="btn btn-primary stretched-link" :to="q.to">{{ q.button }}</RouterLink></p>
      </li>
    </ul>

    <h2 class="home-step">Parts of the tool</h2>
    <ul class="home-choices">
      <li v-for="choice in choices" :key="choice.to" class="card">
        <span class="home-choices__icon" aria-hidden="true"><i class="fas" :class="choice.icon"></i></span>
        <h2>
          <RouterLink class="stretched-link" :to="choice.to">{{ choice.title }}</RouterLink>
        </h2>
        <p>{{ choice.text }}</p>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.home-choices {
  display: flex;
  flex-wrap: wrap;
  gap: 1.25rem;
  margin: 1.5rem 0 0;
  padding: 0;
  list-style: none;
}
.home-choices .card {
  display: flex;
  flex-direction: column;
  position: relative;
  flex: 1 1 20rem;
  padding: 1.5rem;
  text-align: center;
  border: 2px solid #e3d5e9;
}
.home-choices .card:hover {
  background: #f8f4fa;
  border-color: #712d91;
}
.home-choices .card:focus-within {
  outline: 3px solid #712d91;
  outline-offset: 2px;
}
.home-choices__icon {
  margin-bottom: 0.75rem;
  color: #712d91;
  font-size: 2rem;
}
.home-step {
  margin: 2rem 0 0;
  font-size: 1.5rem;
  font-weight: 600;
}
.home-choices h2,
.home-choices h3 {
  font-size: 1.2rem;
  font-weight: 600;
}
.home-who {
  color: #495057;
  font-size: 0.9rem;
  font-weight: 600;
}
.home-here {
  padding: 0.375rem 1rem;
  border-radius: 15px;
  background: #e3d5e9;
  color: #491367;
  font-weight: 600;
}
.home-jump {
  margin: 0;
}
.home-choices .home-links {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  align-items: center;
  margin-top: auto;
  padding-top: 1rem;
}
.home-choices a:not(.btn) {
  color: #491367;
}
.home-choices a:focus-visible {
  outline: none;
}
.home-choices p {
  margin: 0;
}
</style>
