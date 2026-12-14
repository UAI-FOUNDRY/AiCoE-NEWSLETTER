export type Status = 'draft' | 'pending' | 'changes_requested' | 'rejected' | 'published' | 'unpublished' | 'deleted'
export type Role = 'guest' | 'primary_admin' | 'secondary_admin' | 'club_admin'

export interface Club {
  id: number
  slug: string
  name: string
  blurb: string
  category: string
  president: string | null
  phone: string | null
  socials: {
    discord: string | null
    instagram: string | null
    linkedin: string | null
  }
  memberCount: number
  isMember: boolean
  membershipStatus?: 'pending' | 'approved' | 'rejected' | null
  reviewNote?: string | null
}

export interface User {
  userId: number
  email: string
  name: string
  role: Role
  club?: string
  clubId?: number
  representativePosition?: 'president' | 'vice_president'
}

export interface Ev {
  id: string
  club: string
  title: string
  short: string
  category: string
  date: string
  time: string
  expectedParticipants: number | null
  venue: string
  regUrl: string
  status: Status
  feedback?: string
  img?: string
  video?: string
  posterUrl?: string
  registrationCount?: number
  history: { by: string; action: string; note?: string; createdAt?: string }[]
}

export const CATEGORIES = ['Workshop', 'Hackathon', 'Talk', 'Meetup', 'Announcement', 'Achievement']
