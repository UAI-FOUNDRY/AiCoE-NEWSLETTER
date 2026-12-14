import test from 'node:test'
import assert from 'node:assert/strict'
import { portalPathForUser, postLoginDestination } from './portal-routing.ts'

const student = { id: '1', userId: 1, name: 'Student', email: 's@universalai.in', role: 'guest' }
const president = { id: '2', userId: 2, name: 'Pres', email: 'p@aicoe.demo', role: 'club_admin', club: 'ai-foundry', clubId: 1, representativePosition: 'president' }
const vp = { id: '3', userId: 3, name: 'VP', email: 'v@aicoe.demo', role: 'club_admin', club: 'ai-foundry', clubId: 1, representativePosition: 'vice_president' }
const admin = { id: '4', userId: 4, name: 'Admin', email: 'a@aicoe.demo', role: 'primary_admin' }

test('postLoginDestination sends students to the feed and staff to their portal by default', () => {
  assert.equal(postLoginDestination(student), '/')
  assert.equal(postLoginDestination(president), '/president')
  assert.equal(postLoginDestination(vp), '/vice-president')
  assert.equal(postLoginDestination(admin), '/super-admin')
  assert.equal(postLoginDestination(admin, { pathname: '/login' }), '/super-admin')
  assert.equal(postLoginDestination(student, { pathname: '/' }), '/')
  assert.equal(postLoginDestination(admin, { pathname: '/' }), '/')
})

test('postLoginDestination preserves authorized deep links and falls back to / on unauthorized links', () => {
  assert.equal(postLoginDestination(student, { pathname: '/events' }), '/events')
  assert.equal(postLoginDestination(student, { pathname: '/super-admin' }), '/')
  assert.equal(postLoginDestination(president, { pathname: '/super-admin' }), '/president')
  assert.equal(postLoginDestination(admin, { pathname: '/super-admin' }), '/super-admin')
  assert.equal(postLoginDestination(president, { pathname: '/president' }), '/president')
  assert.equal(postLoginDestination(vp, { pathname: '/vice-president' }), '/vice-president')
})

test('portalPathForUser maps each role to its expected portal', () => {
  assert.equal(portalPathForUser(student), '/student')
  assert.equal(portalPathForUser(president), '/president')
  assert.equal(portalPathForUser(vp), '/vice-president')
  assert.equal(portalPathForUser(admin), '/super-admin')
  assert.equal(portalPathForUser(null), null)
})
