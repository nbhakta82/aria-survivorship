/* The answers of an expert to the review form: when a question counts as answered, and the text that is sent. */

/* A difference from ARIA always asks the same thing with the same choices; those are written once. */
export const complete = (form) => ({ ...form, items: form.items.map((i) => ({ type: 'choice', ...(i.ref ? form.difference : {}), ...i })) })
export const blank = (item) => (item.type === 'multi' ? { picks: [], notes: {}, comment: '' } : item.type === 'longtext' ? { text: '', comment: '' } : { pick: null, notes: {}, comment: '' })

const chosen = (item, a) => (item.type === 'multi' ? a.picks || [] : a.pick === null || a.pick === undefined ? [] : [a.pick])
const needsNote = (item, n) => n === 'other' || Boolean(item.options[n]?.note)
const noteMissing = (item, a) => item.type !== 'longtext' && chosen(item, a).some((n) => needsNote(item, n) && !(a.notes?.[n] || '').trim())

/** An answer was begun but asks for a note that is not there yet. */
export const waiting = (item, a) => noteMissing(item, a)
/** "Explain this one to me first" decides nothing: the question stays open, and the wish is passed on. */
export const asksFirst = (item, a) => item.type !== 'longtext' && chosen(item, a).includes('explain')
export const answered = (item, a) => (item.type === 'longtext' ? Boolean((a.text || '').trim()) : chosen(item, a).length > 0 && !asksFirst(item, a) && !noteMissing(item, a))

const FIXED = { none: 'None of these', other: 'Something else', explain: 'Explain this one to me first' }
const words = (item, n) => FIXED[n] || item.options[n].text

function answerText(item, a) {
  if (asksFirst(item, a)) return 'EXPLANATION WANTED before answering'
  if (!answered(item, a)) return 'Not answered'
  if (item.type === 'longtext') return a.text.trim()
  return chosen(item, a).map((n) => `${words(item, n)}${(a.notes?.[n] || '').trim() ? `: ${a.notes[n].trim()}` : ''}`).join('; ')
}
const same = (item, a) => item.recommended !== null && item.type !== 'longtext' && answered(item, a) && JSON.stringify([...chosen(item, a)].sort()) === JSON.stringify([item.recommended].flat().sort())

/** Plain text for the director, readable by an agent too: the id of each question stands behind its number. */
export function report(form, person, answers, now, heading = 'Answers to the questions for clinical experts, ARIA survivorship tool') {
  const done = form.items.filter((i) => answered(i, answers[i.id]))
  const lines = [
    heading, `Name: ${person.name}`, `Role: ${person.role}`, `Date: ${[now.getFullYear(), now.getMonth() + 1, now.getDate()].map((n) => String(n).padStart(2, "0")).join("-")}`,
    `Answered: ${done.length} of ${form.items.length}`, ''
  ]
  for (const item of form.items) {
    const a = answers[item.id]
    if (!answered(item, a) && !asksFirst(item, a) && !(a.comment || '').trim()) continue
    lines.push(`${item.number}. ${item.title} (${item.id})`, `   Answer: ${answerText(item, a)}${same(item, a) ? ' (as suggested)' : ''}`)
    if ((a.comment || '').trim()) lines.push(`   Comment: ${a.comment.trim()}`)
    lines.push('')
  }
  const open = form.items.filter((i) => !answered(i, answers[i.id]) && !asksFirst(i, answers[i.id])).map((i) => i.number)
  if (open.length) lines.push(`Not answered: ${open.join(', ')}`)
  return lines.join('\n')
}
