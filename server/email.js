const googleTokenEndpoint = 'https://oauth2.googleapis.com/token'
const gmailSendEndpoint = 'https://gmail.googleapis.com/gmail/v1/users/me/messages/send'

function createMessages(registration, senderEmail) {
  const teamName = registration.teamName
  const leaderName = registration.fullName
  const subject = 'Your registration has been confirmed'
  const messages = [{
    from: senderEmail,
    to: registration.email,
    subject,
    text: `Hello ${leaderName},\n\nYour registration has been confirmed.\n\nTeam name: ${teamName}\n\nThank you for registering for the Hult Prize at BAIUST.`,
  }]

  for (const member of registration.teamMembers) {
    messages.push({
      from: senderEmail,
      to: member.email,
      subject,
      text: `Hello ${member.fullName},\n\nYour registration has been confirmed and your team name is "${teamName}".\n\nTeam leader is "${leaderName}".\n\nThank you for registering for the Hult Prize at BAIUST.`,
    })
  }

  return messages
}

function encodeMessage(message) {
  const contents = [
    `From: ${message.from}`,
    `To: ${message.to}`,
    `Subject: ${message.subject}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: 8bit',
    '',
    message.text,
  ].join('\r\n')

  return Buffer.from(contents, 'utf8').toString('base64url')
}

export async function sendRegistrationEmails(
  registration,
  {
    clientId = process.env.GMAIL_CLIENT_ID,
    clientSecret = process.env.GMAIL_CLIENT_SECRET,
    refreshToken = process.env.GMAIL_REFRESH_TOKEN,
    senderEmail = process.env.GMAIL_SENDER_EMAIL,
    fetchImpl = fetch,
  } = {},
) {
  if (!clientId || !clientSecret || !refreshToken || !senderEmail) {
    return { sent: false }
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(senderEmail)) {
    throw new Error('GMAIL_SENDER_EMAIL must be a valid email address.')
  }

  const tokenResponse = await fetchImpl(googleTokenEndpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
      grant_type: 'refresh_token',
    }),
  })
  if (!tokenResponse.ok) {
    throw new Error(`Google OAuth rejected the refresh token (HTTP ${tokenResponse.status}).`)
  }

  const token = await tokenResponse.json()
  if (typeof token.access_token !== 'string' || token.access_token.length === 0) {
    throw new Error('Google OAuth did not return an access token.')
  }

  for (const message of createMessages(registration, senderEmail)) {
    const response = await fetchImpl(gmailSendEndpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token.access_token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ raw: encodeMessage(message) }),
    })
    if (!response.ok) {
      throw new Error(`Gmail rejected a confirmation message (HTTP ${response.status}).`)
    }
  }

  return { sent: true }
}
