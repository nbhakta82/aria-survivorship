import { expect, test } from 'vitest'
import { sendAnswers } from '../src/host/send.js'

const answers = { form: 'screens', name: 'A. Example', role: 'Nurse', text: '1. Q (a)\n   Answer: Yes', website: '' }
const service = (status, data) => async () => ({ ok: status < 300, json: async () => data })

test('the reviewer is told what arrived, and to email when it did not', async () => {
  const sent = await sendAnswers(answers, service(200, { answered: 1, notAnswered: [2, 3], explain: [] }))
  expect(sent).toEqual({ ok: true, message: 'Sent. 1 answered. Not answered: 2, 3. That is fine. Thank you.' })
  const refused = await sendAnswers(answers, service(502, { error: 'The inbox is not reachable.' }))
  expect(refused.message).toBe('The inbox is not reachable. Use "Download my answers" and email the file instead.')
  const offline = await sendAnswers(answers, async () => { throw new TypeError('offline') })
  expect(offline.ok).toBe(false)
})
