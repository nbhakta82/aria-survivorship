// Sends a reviewer's answers to the lead's private inbox, through a small free service (no account needed).
export const INBOX_URL = 'https://review-inbox.nbhakta.workers.dev'
const BY_EMAIL = 'Use "Download my answers" and email the file instead.'

export async function sendAnswers({ form, name, role, text, website }, send = fetch) {
  let reply, data
  try {
    reply = await send(INBOX_URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ project: 'aria-survivorship', form, name, role, text, website }) })
    data = await reply.json()
  } catch { return { ok: false, message: `Your answers could not be sent. ${BY_EMAIL}` } }
  if (!reply.ok) return { ok: false, message: `${data.error || 'Your answers could not be sent.'} ${BY_EMAIL}` }
  const parts = [`Sent. ${data.answered} answered.`]
  if (data.notAnswered?.length) parts.push(`Not answered: ${data.notAnswered.join(', ')}. That is fine.`)
  if (data.explain?.length) parts.push(`Explanation asked for: ${data.explain.join(', ')}; the lead will send it to you.`)
  parts.push('Thank you.')
  return { ok: true, message: parts.join(' ') }
}
