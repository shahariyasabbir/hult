export function validateRegistration(payload) {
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
