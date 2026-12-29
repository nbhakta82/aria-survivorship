/* The three screen versions and where each is published. A trial branch changes only this-version.js. */
export { VERSION } from './this-version.js'

export const SITE = 'https://nbhakta82.github.io/aria-survivorship/'

export const VERSIONS = [
  { id: 'current', name: 'Current version', at: '', what: 'The approved screens, as they are today.' },
  { id: 'recommended', name: 'Recommended trial', at: 'pr/29/', what: 'A trial. What is due this year comes first, one line about the patient, a bar with five places, and the care plan form in three steps.' },
  { id: 'full', name: 'Full trial', at: 'pr/30/', what: 'A trial. Everything in Recommended, plus a late effects table and three ready-made exports.' }
]

/** The same page in another version: all three use the same addresses after the #. */
export const versionLink = (version, path = '/') => `${SITE}${version.at}#${path}`
