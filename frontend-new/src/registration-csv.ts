import type { EventRegistration } from './api'

const columns: Array<[keyof EventRegistration, string]> = [
  ['registrationId', 'Registration ID'],
  ['studentUserId', 'Student User ID'],
  ['eventId', 'Event ID'],
  ['studentName', 'Student Name'],
  ['studentEmail', 'Student Email'],
  ['registeredAt', 'Registered At'],
]

function csvCell(value: unknown) {
  const text = String(value ?? '')
  const protectedText = /^[\t\r ]*[=+\-@]/.test(text) ? `'${text}` : text
  return `"${protectedText.replace(/"/g, '""')}"`
}

export function registrationsToCsv(registrations: readonly EventRegistration[]) {
  const header = columns.map(([, label]) => csvCell(label)).join(',')
  const rows = registrations.map(registration =>
    columns.map(([key]) => csvCell(registration[key])).join(','),
  )
  return [header, ...rows].join('\r\n')
}
