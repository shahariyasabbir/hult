import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { DatabaseSync } from 'node:sqlite'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { createApiHandler } from './api.js'

async function startTestApi(t, {
  legacyRegistrations,
  databaseRegistrations = [],
  sendEmails = async () => ({ sent: true }),
} = {}) {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'hult-prize-api-'))
  const databasePath = path.join(directory, 'registrations.sqlite')
  if (legacyRegistrations) {
    await writeFile(
      path.join(directory, 'registrations.json'),
      JSON.stringify(legacyRegistrations),
    )
  }
  if (databaseRegistrations.length > 0) {
    const database = new DatabaseSync(databasePath)
    database.exec(`
      CREATE TABLE registrations (
        id TEXT PRIMARY KEY,
        full_name TEXT NOT NULL,
        email TEXT NOT NULL COLLATE NOCASE UNIQUE,
        phone TEXT NOT NULL DEFAULT '',
        university TEXT NOT NULL,
        team_name TEXT NOT NULL,
        team_size INTEGER NOT NULL CHECK (team_size BETWEEN 2 AND 4),
        idea TEXT NOT NULL,
        submitted_at TEXT NOT NULL
      )
    `)
    const insert = database.prepare(`
      INSERT INTO registrations (
        id, full_name, email, phone, university, team_name, team_size, idea, submitted_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)
    for (const item of databaseRegistrations) {
      insert.run(
        item.id,
        item.fullName,
        item.email,
        item.phone,
        item.university,
        item.teamName,
        Number(item.teamSize),
        item.idea,
        item.submittedAt,
      )
    }
    database.close()
  }
  const handler = createApiHandler({ databasePath, sendEmails })
  const server = createServer((request, response) => {
    handler(request, response, () => {
      response.statusCode = 404
      response.end()
    })
  })

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  t.after(async () => {
    await new Promise((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve())
    })
    handler.close()
    await rm(directory, { recursive: true, force: true })
  })

  const address = server.address()
  return {
    databasePath,
    jsonPath: path.join(directory, 'registrations.json'),
    url: `http://127.0.0.1:${address.port}`,
  }
}

const validRegistration = {
  fullName: 'Samira Rahman',
  email: 'Samira@example.com',
  phone: '+880 1700 000000',
  university: 'BAIUST',
  teamName: 'Bright Futures',
  teamSize: '3',
  teamMembers: [
    { fullName: 'Rafi Hasan', email: 'rafi@example.com', phone: '+880 1700 000001' },
    { fullName: 'Nadia Akter', email: 'nadia@example.com', phone: '+880 1700 000002' },
  ],
  idea: 'Make clean energy more accessible in rural communities.',
}

function submit(url, registration = validRegistration) {
  return fetch(`${url}/api/registrations`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(registration),
  })
}

test('saves team member contacts to SQLite and spreadsheet exports', async (t) => {
  const { url, databasePath, jsonPath } = await startTestApi(t)
  const response = await submit(url)
  const result = await response.json()

  assert.equal(response.status, 201)
  assert.match(result.registrationId, /^[0-9a-f-]{36}$/)
  const database = new DatabaseSync(databasePath)
  try {
    assert.deepEqual(
      { ...database.prepare('SELECT email, team_name AS teamName FROM registrations').get() },
      { email: 'samira@example.com', teamName: 'Bright Futures' },
    )
    assert.deepEqual(
      database.prepare(`
        SELECT member_number AS memberNumber, full_name AS fullName, email, phone
        FROM registration_team_members
        ORDER BY member_number
      `).all().map((member) => ({ ...member })),
      [
        { memberNumber: 2, fullName: 'Rafi Hasan', email: 'rafi@example.com', phone: '+880 1700 000001' },
        { memberNumber: 3, fullName: 'Nadia Akter', email: 'nadia@example.com', phone: '+880 1700 000002' },
      ],
    )
  } finally {
    database.close()
  }
  const jsonRegistrations = JSON.parse(await readFile(jsonPath, 'utf8'))
  assert.equal(jsonRegistrations.length, 1)
  assert.equal(jsonRegistrations[0].email, 'samira@example.com')
  assert.deepEqual(jsonRegistrations[0].teamMembers.map((member) => member.email), [
    'rafi@example.com',
    'nadia@example.com',
  ])
  const csv = await readFile(path.join(path.dirname(jsonPath), 'registrations.csv'), 'utf8')
  assert.match(csv, /"teamMember2Name","teamMember2Email","teamMember2Phone"/)
  assert.match(csv, /"Rafi Hasan","rafi@example\.com","'\+880 1700 000001"/)

  const countResponse = await fetch(`${url}/api/registrations/count`)
  assert.deepEqual(await countResponse.json(), { count: 1 })
})

test('rejects duplicate emails even when requests arrive concurrently', async (t) => {
  const { url } = await startTestApi(t)
  const [first, second] = await Promise.all([
    submit(url),
    submit(url, { ...validRegistration, email: 'samira@example.com' }),
  ])

  assert.deepEqual([first.status, second.status].sort(), [201, 409])
  assert.deepEqual(await (await fetch(`${url}/api/registrations/count`)).json(), { count: 1 })
})

test('rejects invalid registration data without writing it', async (t) => {
  const { url } = await startTestApi(t)
  const response = await submit(url, { ...validRegistration, teamSize: '8' })

  assert.equal(response.status, 400)
  assert.match((await response.json()).error, /Team size/)
  assert.equal((await fetch(`${url}/api/registrations/count`).then((result) => result.json())).count, 0)
})

test('rejects registrations missing a required team member contact', async (t) => {
  const { url } = await startTestApi(t)
  const response = await submit(url, {
    ...validRegistration,
    teamMembers: validRegistration.teamMembers.slice(0, 1),
  })

  assert.equal(response.status, 400)
  assert.match((await response.json()).error, /every other team member/)
  assert.equal((await fetch(`${url}/api/registrations/count`).then((result) => result.json())).count, 0)
})

test('keeps a registration when confirmation email delivery is not configured', async (t) => {
  const { url } = await startTestApi(t, {
    sendEmails: async () => ({ sent: false }),
  })
  const response = await submit(url)
  const result = await response.json()

  assert.equal(response.status, 201)
  assert.match(result.emailWarning, /email delivery is not configured/)
  assert.deepEqual(await (await fetch(`${url}/api/registrations/count`)).json(), { count: 1 })
})

test('rejects request bodies above the configured limit', async (t) => {
  const { url } = await startTestApi(t)
  const response = await submit(url, { ...validRegistration, idea: 'x'.repeat(17_000) })

  assert.equal(response.status, 413)
  assert.match((await response.json()).error, /too large/)
})

test('imports existing JSON registrations into an empty SQLite database', async (t) => {
  const { url, databasePath } = await startTestApi(t, {
    legacyRegistrations: [
      {
        id: 'legacy-registration-id',
        ...validRegistration,
        email: 'legacy@example.com',
        submittedAt: '2025-01-01T00:00:00.000Z',
      },
    ],
  })
  const count = await fetch(`${url}/api/registrations/count`)

  assert.deepEqual(await count.json(), { count: 1 })
  const database = new DatabaseSync(databasePath)
  try {
    assert.equal(
      database.prepare('SELECT id FROM registrations').get().id,
      'legacy-registration-id',
    )
  } finally {
    database.close()
  }
})

test('refreshes the JSON file with existing and newly saved registrations', async (t) => {
  const { url, jsonPath } = await startTestApi(t, {
    legacyRegistrations: [{
      id: 'legacy-registration-id',
      ...validRegistration,
      email: 'legacy@example.com',
      submittedAt: '2025-01-01T00:00:00.000Z',
    }],
    databaseRegistrations: [
      {
        id: 'database-registration-one',
        ...validRegistration,
        email: 'one@example.com',
        submittedAt: '2025-02-01T00:00:00.000Z',
      },
      {
        id: 'database-registration-two',
        ...validRegistration,
        email: 'two@example.com',
        submittedAt: '2025-02-02T00:00:00.000Z',
      },
    ],
  })

  const initialSnapshot = JSON.parse(await readFile(jsonPath, 'utf8'))
  assert.equal(initialSnapshot.length, 3)
  assert.deepEqual(
    initialSnapshot.map((registration) => registration.email).sort(),
    ['legacy@example.com', 'one@example.com', 'two@example.com'],
  )

  const response = await submit(url, { ...validRegistration, email: 'new@example.com' })
  assert.equal(response.status, 201)
  const refreshedSnapshot = JSON.parse(await readFile(jsonPath, 'utf8'))
  assert.equal(refreshedSnapshot.length, 4)
  assert.ok(refreshedSnapshot.some((registration) => registration.email === 'new@example.com'))
})
