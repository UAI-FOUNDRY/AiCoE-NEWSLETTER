import type { Club, Ev, Status, User } from './mock'

const API_BASE_URL = `${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api`
const TOKEN_KEY = 'aicoe_token'
export const UNIVERSITY_EMAIL_DOMAIN = 'universalai.in'
export const DEMO_EMAIL_DOMAIN = 'aicoe.demo'

function hasDomain(email: string, domain: string) {
  const normalizedEmail = email.trim().toLowerCase()
  const separator = normalizedEmail.lastIndexOf('@')
  return separator > 0 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail) &&
    normalizedEmail.slice(separator + 1) === domain
}

export function isUniversityEmail(email: string) {
  return hasDomain(email, UNIVERSITY_EMAIL_DOMAIN)
}

export function isLoginEmailAllowed(email: string) {
  return hasDomain(email, UNIVERSITY_EMAIL_DOMAIN) || hasDomain(email, DEMO_EMAIL_DOMAIN)
}

export interface AuthUser {
  userId: number
  fullName: string
  email: string
  role: string
  clubId: number | null
  club: string | null
  representativePosition: 'president' | 'vice_president' | null
}

export interface Article {
  id: string
  title: string
  summary: string
  content: string
  category: string
  publishedAt: string
  featured: boolean
  clubId?: number | null
  club?: string | null
  clubName?: string | null
  authorName: string
  coverImageUrl?: string | null
}

export interface ManagedArticle extends Omit<Article, 'publishedAt'> {
  publishedAt: string | null
}

export type NewsletterInput = Pick<Article, 'title' | 'summary' | 'content' | 'category' | 'featured'>
export type NewsletterCoverUpload = { data: string; mimeType: 'image/png' | 'image/jpeg' }

export interface Announcement {
  id: string
  category: string
  title: string
  description: string
  deadline: string
  to: string
  clubId?: number | null
  club?: string | null
  clubName?: string | null
  isImportant?: boolean
  publishedAt: string
}

export interface ClubMembershipRecord {
  membershipId: number
  userId: number
  clubId: number
  fullName: string
  email: string
  status: 'pending' | 'approved' | 'rejected'
  representativePosition: 'president' | 'vice_president' | null
  reviewNote: string | null
  joinedAt: string
  reviewedAt: string | null
}

export interface ClubMembershipHistoryItem {
  historyId: string
  action: 'requested' | 'approved' | 'rejected' | 'left'
  note: string | null
  createdAt: string
  studentName: string
  studentEmail: string
  actorName: string | null
}

export interface Opportunity {
  id: string
  title: string
  category: 'Hackathon' | 'Competition' | 'Workshop' | 'Internship' | 'Volunteering'
  organization: string
  description: string
  deadline: string
  applyUrl: string
  createdAt: string
}

export interface AppNotification {
  id: string
  type: string
  title: string
  message: string
  link: string | null
  isRead: boolean
  relatedEntityType?: string | null
  relatedEntityId?: string | null
  createdAt: string
}

export interface StudentFeedbackItem {
  id: string
  category: string
  subject: string
  message: string
  status: 'open' | 'reviewed'
  adminNote: string | null
  studentName?: string
  studentEmail?: string
  createdAt: string
}

export interface ClubRepresentativeOptions {
  users: Array<{
    userId: number
    fullName: string
    email: string
    role: string
    memberships: Array<{ clubId: number; clubName: string; representativePosition: 'president' | 'vice_president' | null }>
  }>
  clubs: Array<{
    clubId: number
    clubName: string
    representatives: Array<{ position: 'president' | 'vice_president'; userId: number; fullName: string }>
  }>
}

export interface ClubRepresentativeAssignment {
  clubId: number
  clubName: string
  representatives: Array<{
    userId: number
    fullName: string
    email: string
    role: 'club_admin'
    representativePosition: 'president' | 'vice_president'
  }>
}

export interface EventRegistration {
  registrationId: number | string
  studentUserId: number
  eventId: number
  studentName: string
  studentEmail: string
  registeredAt: string
}

interface ApiResponse {
  success: boolean
  message?: string
  [key: string]: unknown
}

export class ApiError extends Error {
  status: number

  constructor(message: string, status: number) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

async function request<T>(
  path: string,
  options: RequestInit = {},
  token = localStorage.getItem(TOKEN_KEY),
): Promise<T> {
  let response: Response
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...options.headers,
      },
    })
  } catch {
    throw new ApiError('Cannot connect to the backend. Check that it is running.', 0)
  }

  if (response.status === 401 && token) {
    localStorage.removeItem(TOKEN_KEY)
    localStorage.removeItem('aicoe_user')
    window.dispatchEvent(new Event('aicoe:session-expired'))
  }

  const contentType = response.headers.get('content-type')?.toLowerCase() || ''
  if (!contentType.includes('application/json')) {
    if (response.status === 404) {
      throw new ApiError('The backend does not have this API route. Restart the backend using the current project version.', 404)
    }
    if (!response.ok) {
      throw new ApiError(`The backend could not complete the request (HTTP ${response.status}).`, response.status)
    }
    throw new ApiError('The backend returned an unexpected response. Check the API URL and backend configuration.', response.status)
  }

  let data: ApiResponse
  try {
    data = (await response.json()) as ApiResponse
  } catch {
    throw new ApiError('The backend returned malformed JSON.', response.status)
  }
  if (typeof data !== 'object' || data === null || typeof data.success !== 'boolean') {
    throw new ApiError('The backend returned an unexpected JSON response.', response.status)
  }
  if (!response.ok || data.success !== true) {
    throw new ApiError(typeof data.message === 'string' ? data.message : `The request could not be completed (HTTP ${response.status}).`, response.status)
  }
  return data as T
}

function json(body: unknown): RequestInit {
  return { method: 'POST', body: JSON.stringify(body) }
}

export async function loginUser(email: string, password: string) {
  return request<{ token: string; user: AuthUser; message: string }>(
    '/login',
    json({ email, password }),
    null,
  )
}

export async function registerUser(name: string, email: string, password: string) {
  return request<{ user: AuthUser; message: string }>(
    '/register',
    json({ name, email, password }),
    null,
  )
}

export async function updatePassword(
  currentPassword: string,
  newPassword: string,
  confirmNewPassword: string,
) {
  return request<{ message: string }>(
    '/auth/update-password',
    {
      method: 'PUT',
      body: JSON.stringify({ currentPassword, newPassword, confirmNewPassword }),
    },
  )
}

export async function getCurrentUser(token: string) {
  return request<{ user: AuthUser }>('/me', {}, token)
}

export async function getEvents(token?: string | null) {
  return request<{ events: Ev[] }>('/events', {}, token)
}

export async function getClubs(token?: string | null) {
  return request<{ clubs: Club[] }>('/clubs', {}, token)
}

export interface AdminStats {
  totalUsers: number
  totalClubs: number
  totalEvents: number
  pendingEvents: number
  publishedEvents: number
  unpublishedEvents?: number
  rejectedEvents: number
  changesRequestedEvents: number
  draftEvents: number
  deletedEvents?: number
  totalRegistrations?: number
}

export async function getAdminStats() {
  return request<{ stats: AdminStats }>('/admin/stats')
}

export async function getClubRepresentativeOptions() {
  return request<ClubRepresentativeOptions>('/admin/club-representatives/options')
}

export async function assignClubRepresentatives(clubId: number, presidentUserId: number, vicePresidentUserId: number) {
  return request<{ message: string; assignment: ClubRepresentativeAssignment }>(
    '/admin/club-representatives',
    json({ clubId, presidentUserId, vicePresidentUserId }),
  )
}

export async function getArticles() {
  return request<{ articles: Article[] }>('/newsletters', {}, null)
}

export async function getClubNewsletters() {
  return request<{ articles: ManagedArticle[] }>('/club/newsletters')
}

export async function saveClubNewsletter(article: NewsletterInput, id?: string, publish = true, coverImage?: NewsletterCoverUpload | null) {
  return request<{ article: ManagedArticle }>(id ? `/club/newsletters/${encodeURIComponent(id)}` : '/club/newsletters', {
    method: id ? 'PUT' : 'POST', body: JSON.stringify({ ...article, publish, ...(coverImage !== undefined ? { coverImage } : {}) }),
  })
}

export async function publishClubNewsletter(id: string) {
  return request<{ article: ManagedArticle }>(`/club/newsletters/${encodeURIComponent(id)}/publish`, json({}))
}

export async function deleteClubNewsletter(id: string) {
  return request<{ deletedId: string }>(`/club/newsletters/${encodeURIComponent(id)}`, { method: 'DELETE' })
}

export async function getAnnouncements() {
  return request<{ announcements: Announcement[] }>('/announcements', {}, null)
}

export async function saveEvent(
  event: Omit<Ev, 'id' | 'club' | 'status' | 'history'> & { poster?: { data: string; mimeType: string } },
  status: Extract<Status, 'draft' | 'pending'>,
  id?: string,
) {
  return request<{ event: Ev }>(
    id ? `/events/${encodeURIComponent(id)}` : '/events',
    {
      method: id ? 'PUT' : 'POST',
      body: JSON.stringify({ ...event, status }),
    },
  )
}

export async function reviewEvent(
  id: string,
  action: 'approve' | 'reject' | 'changes',
  note?: string,
) {
  return request<{ event: Ev }>(
    `/events/${encodeURIComponent(id)}/review`,
    json({ action, note }),
  )
}

export async function manageEventLifecycle(
  id: string,
  action: 'unpublish' | 'republish' | 'delete',
) {
  return request<{ event: Ev }>(
    `/admin/events/${encodeURIComponent(id)}/lifecycle`,
    json({ action }),
  )
}

export async function getEventRegistrations(eventId: string) {
  return request<{ registrations: EventRegistration[] }>(
    `/events/${encodeURIComponent(eventId)}/registrations`,
  )
}

export async function joinClub(clubId: number) {
  return request<{ joined: boolean; alreadyMember: boolean; status?: string }>(
    `/clubs/${clubId}/join`,
    json({}),
  )
}

export async function leaveClub(clubId: number) {
  return request<{ left: boolean }>(
    `/clubs/${clubId}/leave`,
    { method: 'DELETE' },
  )
}

export async function getClubMemberships(clubId: number) {
  return request<{ memberships: ClubMembershipRecord[]; history: ClubMembershipHistoryItem[] }>(
    `/clubs/${clubId}/memberships`,
  )
}

export async function reviewClubMembership(
  clubId: number,
  membershipId: number,
  action: 'approve' | 'reject',
  note = '',
) {
  return request<{ status: 'approved' | 'rejected' }>(
    `/clubs/${clubId}/memberships/${membershipId}/review`,
    json({ action, note }),
  )
}

export async function publishAnnouncement(payload: {
  category: string
  title: string
  description: string
  deadline?: string
  targetUrl?: string
  isImportant?: boolean
}) {
  return request<{ announcement: Announcement }>('/announcements', json(payload))
}

export async function getSavedEventIds() {
  return request<{ savedEventIds: string[] }>('/me/saved-events')
}

export async function saveEventBookmark(eventId: string) {
  return request<{ saved: boolean }>(`/events/${encodeURIComponent(eventId)}/save`, json({}))
}

export async function removeSavedEventBookmark(eventId: string) {
  return request<{ saved: boolean }>(`/events/${encodeURIComponent(eventId)}/save`, { method: 'DELETE' })
}

export async function getOpportunities() {
  return request<{ opportunities: Opportunity[] }>('/opportunities', {}, null)
}

export async function createOpportunity(payload: {
  title: string
  category: Opportunity['category']
  organization: string
  description: string
  deadline?: string
  applyUrl?: string
}) {
  return request<{ opportunity: Opportunity }>('/opportunities', json(payload))
}

export async function getNotifications() {
  return request<{ unreadCount: number; notifications: AppNotification[] }>('/me/notifications')
}

export async function markNotificationRead(id: string, isRead = true) {
  return request<{ isRead: boolean }>(`/me/notifications/${encodeURIComponent(id)}/read`, {
    method: 'PATCH',
    body: JSON.stringify({ isRead }),
  })
}

export async function markAllNotificationsRead() {
  return request<Record<string, unknown>>('/me/notifications/read-all', json({}))
}

export async function submitFeedback(payload: { category: string; subject: string; message: string }) {
  return request<{ feedback: StudentFeedbackItem }>('/feedback', json(payload))
}

export async function getMyFeedback() {
  return request<{ feedback: StudentFeedbackItem[] }>('/me/feedback')
}

export async function getAdminFeedback() {
  return request<{ feedback: StudentFeedbackItem[] }>('/admin/feedback')
}

export async function reviewFeedback(feedbackId: string, adminNote = '') {
  return request<{ status: 'reviewed' }>(`/admin/feedback/${encodeURIComponent(feedbackId)}`, {
    method: 'PATCH',
    body: JSON.stringify({ adminNote }),
  })
}

export interface MyRegistration {
  registrationId: string
  eventId: string
  title: string
  club: string
  category: string
  date: string
  time: string
  venue: string
  status: Status
  registeredAt: string
}

export async function getMyRegistrations() {
  return request<{ registrations: MyRegistration[] }>('/me/registrations')
}

export async function registerForEvent(eventId: string) {
  return request<{ registered: boolean; alreadyRegistered: boolean }>(
    `/events/${encodeURIComponent(eventId)}/register`,
    json({}),
  )
}

export async function cancelEventRegistration(eventId: string) {
  return request<{ cancelled: boolean }>(
    `/events/${encodeURIComponent(eventId)}/register`,
    { method: 'DELETE' },
  )
}

export function toStoreUser(user: AuthUser): User {
  const role = user.role.trim().toLowerCase().replace(/[\s-]+/g, '_')
  if (
    role !== 'guest' &&
    role !== 'primary_admin' &&
    role !== 'secondary_admin' &&
    role !== 'club_admin'
  ) {
    throw new Error('This account has an unsupported role. Please contact an administrator.')
  }
  return {
    userId: user.userId,
    email: user.email,
    name: user.fullName,
    role,
    club: user.club || undefined,
    clubId: user.clubId || undefined,
    representativePosition: user.representativePosition || undefined,
  }
}

export { TOKEN_KEY }
