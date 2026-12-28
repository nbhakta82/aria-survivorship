<script setup>
import { RouterLink } from 'vue-router'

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
  { to: '/team', icon: 'fa-users', title: 'Who is working', text: 'The people building and checking this section.' },
  { to: '/review', icon: 'fa-check-double', title: 'Questions for experts', text: 'Clinical questions that wait for your answer.' },
  { to: '/review/screens', icon: 'fa-desktop', title: 'Questions on the screens', text: 'For content and design experts: which screens to build on, and each difference from ARIA.' }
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
.home-choices h2 {
  font-size: 1.2rem;
  font-weight: 600;
}
.home-choices a {
  color: #491367;
  text-decoration: none;
}
.home-choices a:focus-visible {
  outline: none;
}
.home-choices p {
  margin: 0;
}
</style>
