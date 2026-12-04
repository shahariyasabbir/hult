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
    clientId: 'test-client-id',
    clientSecret: 'test-client-secret',
    refreshToken: 'test-refresh-token',
    senderEmail: 'hultprize.baiust@gmail.com',
    fetchImpl: async (url, options) => {
      if (url === 'https://oauth2.googleapis.com/token') {
        requests.push({ url, ...options })
        return { ok: true, json: async () => ({ access_token: 'test-access-token' }) }
      }

      const { raw } = JSON.parse(options.body)
      const decodedMessage = Buffer.from(raw, 'base64url').toString('utf8')
      requests.push({ url, ...options, decodedMessage })
      return { ok: true }
    },
  })

  assert.deepEqual(result, { sent: true })
  assert.equal(requests.length, 4)
  assert.equal(requests[0].url, 'https://oauth2.googleapis.com/token')
  assert.deepEqual(requests.slice(1).map(({ decodedMessage }) =>
    decodedMessage.match(/^To: (.+)$/m)[1],
  ), [
    'samira@example.com',
    'rafi@example.com',
    'nadia@example.com',
  ])
  assert.match(requests[1].decodedMessage, /Your registration has been confirmed\./)
  assert.match(requests[2].decodedMessage, /team name is "Bright Futures"/)
  assert.match(requests[2].decodedMessage, /Team leader is "Samira Rahman"/)
  assert.match(requests[3].decodedMessage, /team name is "Bright Futures"/)
  assert.match(requests[3].decodedMessage, /Team leader is "Samira Rahman"/)
})

test('reports when email delivery is not configured', async () => {
  let requestCount = 0
  const result = await sendRegistrationEmails(registration, {
    clientId: '',
    clientSecret: '',
    refreshToken: '',
    senderEmail: '',
    fetchImpl: async () => {
      requestCount += 1
      return { ok: true }
    },
  })

  assert.deepEqual(result, { sent: false })
  assert.equal(requestCount, 0)
})

test('surfaces Google OAuth failures', async () => {
  await assert.rejects(
    sendRegistrationEmails(registration, {
      clientId: 'test-client-id',
      clientSecret: 'test-client-secret',
      refreshToken: 'test-refresh-token',
      senderEmail: 'hultprize.baiust@gmail.com',
      fetchImpl: async () => ({ ok: false, status: 422 }),
    }),
    /HTTP 422/,
  )
})

test('surfaces Gmail API send failures', async () => {
  let requestCount = 0
  await assert.rejects(
    sendRegistrationEmails(registration, {
      clientId: 'test-client-id',
      clientSecret: 'test-client-secret',
      refreshToken: 'test-refresh-token',
      senderEmail: 'hultprize.baiust@gmail.com',
      fetchImpl: async (url) => {
        requestCount += 1
        if (url === 'https://oauth2.googleapis.com/token') {
          return { ok: true, json: async () => ({ access_token: 'test-access-token' }) }
        }
        return { ok: false, status: 403 }
      },
    }),
    /Gmail rejected a confirmation message \(HTTP 403\)/,
  )
  assert.equal(requestCount, 2)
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
