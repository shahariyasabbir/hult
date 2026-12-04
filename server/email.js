const resendEndpoint = 'https://api.resend.com/emails'

function createMessages(registration, from) {
  const teamName = registration.teamName
  const leaderName = registration.fullName
  const subject = 'Your registration has been confirmed'
  const messages = [{
    from,
    to: [registration.email],
    subject,
    text: `Hello ${leaderName},\n\nYour registration has been confirmed.\n\nTeam name: ${teamName}\n\nThank you for registering for the Hult Prize at BAIUST.`,
  }]

  for (const member of registration.teamMembers) {
    messages.push({
      from,
      to: [member.email],
      subject,
      text: `Hello ${member.fullName},\n\nYour registration has been confirmed and your team name is "${teamName}".\n\nTeam leader is "${leaderName}".\n\nThank you for registering for the Hult Prize at BAIUST.`,
    })
  }

  return messages
}

export async function sendRegistrationEmails(
  registration,
  {
    apiKey = process.env.RESEND_API_KEY,
    from = process.env.REGISTRATION_EMAIL_FROM,
    fetchImpl = fetch,
  } = {},
) {
  if (!apiKey || !from) return { sent: false }

  for (const message of createMessages(registration, from)) {
    const response = await fetchImpl(resendEndpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(message),
    })
    if (!response.ok) {
      throw new Error(`Email provider rejected a confirmation message (HTTP ${response.status}).`)
    }
  }

  return { sent: true }
}
