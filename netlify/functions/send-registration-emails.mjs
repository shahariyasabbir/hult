import { sendRegistrationEmails } from '../../server/email.js'
import { validateRegistration } from '../../server/registration.js'

function jsonResponse(status, payload) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  })
}

export default async function sendRegistrationEmailsHandler(request) {
  if (request.method !== 'POST') {
    return jsonResponse(405, { error: 'Method not allowed.' })
  }
  if (!request.headers.get('content-type')?.includes('application/json')) {
    return jsonResponse(415, { error: 'Content-Type must be application/json.' })
  }

  let payload
  try {
    payload = await request.json()
  } catch {
    return jsonResponse(400, { error: 'Please submit valid JSON.' })
  }

  const validation = validateRegistration(payload)
  if (validation.error) return jsonResponse(400, { error: validation.error })

  try {
    const result = await sendRegistrationEmails(validation.registration)
    if (!result.sent) {
      return jsonResponse(503, { error: 'Email delivery is not configured.' })
    }
  } catch (error) {
    console.error('Registration was received, but confirmation emails could not be sent:', error)
    return jsonResponse(502, { error: 'Confirmation emails could not be sent.' })
  }

  return jsonResponse(200, { message: 'Confirmation emails sent.' })
}
