import test from 'node:test'
import assert from 'node:assert/strict'
import { registrationsToCsv } from './registration-csv.ts'

test('CSV export quotes fields, escapes quotes and protects spreadsheet formulas', () => {
  const csv = registrationsToCsv([{
    registrationId: '7',
    studentUserId: 42,
    eventId: 18,
    studentName: 'Doe, "Jane"',
    studentEmail: '=HYPERLINK("https://example.invalid")',
    registeredAt: '2026-12-11T10:30:00',
  }])

  assert.match(csv, /^"Registration ID","Student User ID","Event ID","Student Name","Student Email","Registered At"\r\n/)
  assert.match(csv, /"Doe, ""Jane"""/)
  assert.match(csv, /"'=HYPERLINK\(""https:\/\/example\.invalid""\)"/)
})
