import assert from 'node:assert/strict'
import test from 'node:test'
import { sendRegistrationEmails } from './email.js'
import sendRegistrationEmailsHandler from '../netlify/functions/send-registration-emails.mjs'

const registration = {
  fullName: 'Samira Rahman',
  email: 'samira@example.com',
  teamName: 'Bright Futures',
  teamMembers: [
    { fullName: 'Rafi Hasan', email: 'rafi@example.com' },
    { fullName: 'Nadia Akter', email: 'nadia@example.com' },
  ],
}

test('sends a leader confirmation and personalized member confirmations', async () => {
  const requests = []
  const result = await sendRegistrationEmails(registration, {
    apiKey: 'test-key',
    from: 'Hult Prize <registration@example.com>',
    fetchImpl: async (url, options) => {
      requests.push({ url, ...options, body: JSON.parse(options.body) })
      return { ok: true }
    },
  })

  assert.deepEqual(result, { sent: true })
  assert.equal(requests.length, 3)
  assert.deepEqual(requests.map(({ body }) => body.to), [
    ['samira@example.com'],
    ['rafi@example.com'],
    ['nadia@example.com'],
  ])
  assert.match(requests[0].body.text, /Your registration has been confirmed\./)
  assert.match(requests[1].body.text, /team name is "Bright Futures"/)
  assert.match(requests[1].body.text, /Team leader is "Samira Rahman"/)
  assert.match(requests[2].body.text, /team name is "Bright Futures"/)
  assert.match(requests[2].body.text, /Team leader is "Samira Rahman"/)
})

test('reports when email delivery is not configured', async () => {
  let requestCount = 0
  const result = await sendRegistrationEmails(registration, {
    apiKey: '',
    from: '',
    fetchImpl: async () => {
      requestCount += 1
      return { ok: true }
    },
  })

  assert.deepEqual(result, { sent: false })
  assert.equal(requestCount, 0)
})

test('surfaces email provider failures', async () => {
  await assert.rejects(
    sendRegistrationEmails(registration, {
      apiKey: 'test-key',
      from: 'Hult Prize <registration@example.com>',
      fetchImpl: async () => ({ ok: false, status: 422 }),
    }),
    /HTTP 422/,
  )
})

test('Netlify email handler rejects invalid registrations before sending', async () => {
  const response = await sendRegistrationEmailsHandler(new Request(
    'https://example.com/.netlify/functions/send-registration-emails',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    },
  ))

  assert.equal(response.status, 400)
  assert.match((await response.json()).error, /valid fullName/)
})
