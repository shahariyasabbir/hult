import { randomUUID } from 'node:crypto'
import {
  mkdirSync,
  readFileSync,
  renameSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import path from 'node:path'

const maxBodyBytes = 16 * 1024

function sendJson(response, status, payload) {
  response.statusCode = status
  response.setHeader('Content-Type', 'application/json; charset=utf-8')
  response.setHeader('X-Content-Type-Options', 'nosniff')
  response.end(JSON.stringify(payload))
}

function writeSnapshot(filePath, contents) {
  let existingContents
  try {
    existingContents = readFileSync(filePath, 'utf8')
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }
  if (existingContents === contents) return

  mkdirSync(path.dirname(filePath), { recursive: true })
  const temporaryPath = `${filePath}.${randomUUID()}.tmp`
  try {
    writeFileSync(temporaryPath, contents, { encoding: 'utf8', mode: 0o600 })
    renameSync(temporaryPath, filePath)
  } catch (error) {
    try {
      unlinkSync(temporaryPath)
    } catch (cleanupError) {
      if (cleanupError.code !== 'ENOENT') {
        console.error('Could not remove temporary registration export:', cleanupError)
      }
    }
    throw error
  }
}

function csvCell(value) {
  let text = String(value ?? '')
  if (/^[\t\r ]*[=+\-@]/.test(text)) text = `'${text}`
  return `"${text.replaceAll('"', '""')}"`
}

function writeRegistrationSnapshot(database, jsonPath, csvPath) {
  const registrations = database.prepare(`
    SELECT
      id,
      full_name AS fullName,
      email,
      phone,
      university,
      team_name AS teamName,
      team_size AS teamSize,
      idea,
      submitted_at AS submittedAt
    FROM registrations
    ORDER BY rowid
  `).all().map((registration) => ({
    ...registration,
    teamMembers: database.prepare(`
      SELECT full_name AS fullName, email, phone
      FROM registration_team_members
      WHERE registration_id = ?
      ORDER BY member_number
    `).all(registration.id).map((member) => ({ ...member })),
  }))
  const contents = `${JSON.stringify(registrations, null, 2)}\n`

  const columns = [
    'id',
    'fullName',
    'email',
    'phone',
    'university',
    'teamName',
    'teamSize',
    'idea',
    'submittedAt',
    ...[2, 3, 4].flatMap((memberNumber) => [
      `teamMember${memberNumber}Name`,
      `teamMember${memberNumber}Email`,
      `teamMember${memberNumber}Phone`,
    ]),
  ]
  const csvContents = [
    columns.map(csvCell).join(','),
    ...registrations.map((registration) => {
      const row = columns.map((column) => registration[column])
      registration.teamMembers.forEach((member, index) => {
        const offset = 9 + index * 3
        row[offset] = member.fullName
        row[offset + 1] = member.email
        row[offset + 2] = member.phone
      })
      return row.map(csvCell).join(',')
    }),
  ].join('\r\n') + '\r\n'

  writeSnapshot(jsonPath, contents)
  writeSnapshot(csvPath, csvContents)
}

async function readJsonBody(request) {
  let size = 0
  const chunks = []

  for await (const chunk of request) {
    size += chunk.length
    if (size > maxBodyBytes) {
      const error = new Error('Request body is too large.')
      error.statusCode = 413
      throw error
    }
    chunks.push(chunk)
  }

  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'))
  } catch {
    const error = new Error('Please submit valid JSON.')
    error.statusCode = 400
    throw error
  }
}

function validateRegistration(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return { error: 'Please submit a valid registration.' }
  }

  const fields = ['fullName', 'email', 'university', 'teamName', 'idea']
  const registration = {}

  for (const field of fields) {
    if (typeof payload[field] !== 'string') {
      return { error: `Please provide a valid ${field}.` }
    }
    registration[field] = payload[field].trim()
  }

  registration.phone = typeof payload.phone === 'string' ? payload.phone.trim() : ''
  registration.teamSize = Number(payload.teamSize)
  if (![2, 3, 4].includes(registration.teamSize)) {
    return { error: 'Team size must be between 2 and 4 people.' }
  }
  if (!Array.isArray(payload.teamMembers) || payload.teamMembers.length !== registration.teamSize - 1) {
    return { error: 'Please provide contact details for every other team member.' }
  }
  registration.teamMembers = []
  for (const [index, member] of payload.teamMembers.entries()) {
    if (!member || typeof member !== 'object' || Array.isArray(member)) {
      return { error: `Please provide valid contact details for team member ${index + 2}.` }
    }
    const fullName = typeof member.fullName === 'string' ? member.fullName.trim() : ''
    const email = typeof member.email === 'string' ? member.email.trim() : ''
    const phone = typeof member.phone === 'string' ? member.phone.trim() : ''
    if (fullName.length < 2 || fullName.length > 100) {
      return { error: `Team member ${index + 2} name must be between 2 and 100 characters.` }
    }
    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return { error: `Please provide a valid email address for team member ${index + 2}.` }
    }
    if (phone.length < 1 || phone.length > 30) {
      return { error: `Team member ${index + 2} phone number must be between 1 and 30 characters.` }
    }
    registration.teamMembers.push({ fullName, email: email.toLowerCase(), phone })
  }

  if (registration.fullName.length < 2 || registration.fullName.length > 100) {
    return { error: 'Your name must be between 2 and 100 characters.' }
  }
  if (registration.email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(registration.email)) {
    return { error: 'Please provide a valid email address.' }
  }
  if (registration.phone.length > 30) {
    return { error: 'Your phone number must be 30 characters or fewer.' }
  }
  if (registration.university.length < 2 || registration.university.length > 120) {
    return { error: 'University must be between 2 and 120 characters.' }
  }
  if (registration.teamName.length < 2 || registration.teamName.length > 80) {
    return { error: 'Team name must be between 2 and 80 characters.' }
  }
  if (registration.idea.length < 10 || registration.idea.length > 1000) {
    return { error: 'Your idea must be between 10 and 1,000 characters.' }
  }

  registration.email = registration.email.toLowerCase()
  return { registration }
}

function createRegistrationStore(databasePath) {
  const resolvedDatabasePath = path.resolve(databasePath)
  const legacyJsonPath =
    process.env.REGISTRATION_LEGACY_JSON_PATH ||
    path.join(path.dirname(resolvedDatabasePath), 'registrations.json')
  const csvPath = path.join(path.dirname(resolvedDatabasePath), 'registrations.csv')
  mkdirSync(path.dirname(resolvedDatabasePath), { recursive: true })

  const database = new DatabaseSync(resolvedDatabasePath)
  database.exec(`
    PRAGMA foreign_keys = ON;
    PRAGMA journal_mode = WAL;
    PRAGMA busy_timeout = 5000;
    CREATE TABLE IF NOT EXISTS registrations (
      id TEXT PRIMARY KEY,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL COLLATE NOCASE UNIQUE,
      phone TEXT NOT NULL DEFAULT '',
      university TEXT NOT NULL,
      team_name TEXT NOT NULL,
      team_size INTEGER NOT NULL CHECK (team_size BETWEEN 2 AND 4),
      idea TEXT NOT NULL,
      submitted_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS registration_team_members (
      registration_id TEXT NOT NULL REFERENCES registrations(id) ON DELETE CASCADE,
      member_number INTEGER NOT NULL CHECK (member_number BETWEEN 2 AND 4),
      full_name TEXT NOT NULL,
      email TEXT NOT NULL COLLATE NOCASE,
      phone TEXT NOT NULL,
      PRIMARY KEY (registration_id, member_number)
    );
  `)

  const insertLegacyRegistration = database.prepare(`
    INSERT INTO registrations (
      id, full_name, email, phone, university, team_name, team_size, idea, submitted_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(email) DO NOTHING
  `)
  const addRegistration = database.prepare(`
    INSERT INTO registrations (
      id, full_name, email, phone, university, team_name, team_size, idea, submitted_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(email) DO NOTHING
  `)
  const addTeamMember = database.prepare(`
    INSERT INTO registration_team_members (
      registration_id, member_number, full_name, email, phone
    ) VALUES (?, ?, ?, ?, ?)
  `)

  let legacyJson
  try {
    legacyJson = readFileSync(legacyJsonPath, 'utf8')
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }

  if (legacyJson !== undefined) {
    const legacyRegistrations = JSON.parse(legacyJson)
    if (!Array.isArray(legacyRegistrations)) {
      throw new Error('Existing registrations must be a JSON array.')
    }

    database.exec('BEGIN')
    try {
      for (const item of legacyRegistrations) {
        if (!item || typeof item !== 'object') {
          throw new Error('An existing registration is not a valid object.')
        }
        const id = typeof item.id === 'string' ? item.id : randomUUID()
        const result = insertLegacyRegistration.run(
          id,
          item.fullName,
          item.email,
          typeof item.phone === 'string' ? item.phone : '',
          item.university,
          item.teamName,
          Number(item.teamSize),
          item.idea,
          typeof item.submittedAt === 'string' ? item.submittedAt : new Date().toISOString(),
        )
        if (result.changes > 0) {
          for (const [index, member] of (Array.isArray(item.teamMembers) ? item.teamMembers : []).entries()) {
            addTeamMember.run(
              id,
              index + 2,
              member.fullName,
              member.email,
              member.phone,
            )
          }
        }
      }
      database.exec('COMMIT')
    } catch (error) {
      database.exec('ROLLBACK')
      throw error
    }
  }

  writeRegistrationSnapshot(database, legacyJsonPath, csvPath)

  return {
    count: () => database.prepare('SELECT COUNT(*) AS count FROM registrations').get().count,
    add(registration) {
      const id = randomUUID()
      const submittedAt = new Date().toISOString()
      database.exec('BEGIN')
      let result
      try {
        result = addRegistration.run(
          id,
          registration.fullName,
          registration.email,
          registration.phone,
          registration.university,
          registration.teamName,
          registration.teamSize,
          registration.idea,
          submittedAt,
        )
        if (result.changes === 0) {
          database.exec('ROLLBACK')
          return { duplicate: true }
        }
        registration.teamMembers.forEach((member, index) => {
          addTeamMember.run(id, index + 2, member.fullName, member.email, member.phone)
        })
        database.exec('COMMIT')
      } catch (error) {
        database.exec('ROLLBACK')
        throw error
      }
      const savedRegistration = { id, ...registration, submittedAt }
      try {
        writeRegistrationSnapshot(database, legacyJsonPath, csvPath)
        return { registration: savedRegistration }
      } catch (error) {
        console.error('Registration was saved to SQLite, but an export file could not be updated:', error)
        return {
          registration: savedRegistration,
          exportWarning: 'The registration was saved, but the JSON or spreadsheet export could not be updated.',
        }
      }
    },
    close: () => database.close(),
  }
}

export function createApiHandler({
  databasePath =
    process.env.REGISTRATION_DATABASE_PATH || path.resolve('data', 'registrations.sqlite'),
} = {}) {
  const store = createRegistrationStore(databasePath)

  const handler = async (request, response, next) => {
    const pathname = new URL(request.url, 'http://localhost').pathname
    if (!pathname.startsWith('/api/')) {
      next()
      return
    }

    try {
      if (request.method === 'GET' && pathname === '/api/registrations/count') {
        sendJson(response, 200, { count: await store.count() })
        return
      }

      if (request.method === 'POST' && pathname === '/api/registrations') {
        if (!request.headers['content-type']?.includes('application/json')) {
          sendJson(response, 415, { error: 'Content-Type must be application/json.' })
          return
        }

        const validation = validateRegistration(await readJsonBody(request))
        if (validation.error) {
          sendJson(response, 400, { error: validation.error })
          return
        }

        const result = store.add(validation.registration)
        if (result.duplicate) {
          sendJson(response, 409, { error: 'That email address is already registered.' })
          return
        }

        sendJson(response, 201, {
          registrationId: result.registration.id,
          message: 'Registration received.',
          ...(result.exportWarning ? { warning: result.exportWarning } : {}),
        })
        return
      }

      sendJson(response, 404, { error: 'API endpoint not found.' })
    } catch (error) {
      if (response.headersSent) {
        response.destroy(error)
        return
      }
      if (error.statusCode) {
        sendJson(response, error.statusCode, { error: error.message })
        return
      }
      console.error('Registration API error:', error)
      sendJson(response, 500, { error: 'Registration could not be completed. Please try again.' })
    }
  }

  handler.close = store.close
  return handler
}
