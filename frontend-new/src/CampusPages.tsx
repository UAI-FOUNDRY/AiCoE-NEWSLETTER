import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Bell, Bookmark, BookmarkCheck, Briefcase, CalendarDays, CheckCheck, MapPin, Megaphone, MessageSquarePlus, Search, Users } from 'lucide-react'
import Calendar from './Calendar'
import Socials from './Socials'
import { useStore } from './store'
import type { Ev } from './mock'
import {
  cancelEventRegistration,
  createOpportunity,
  getMyFeedback,
  getMyRegistrations,
  submitFeedback,
  type MyRegistration,
  type Opportunity,
  type StudentFeedbackItem,
} from './api'
import { Badge, btn, clubName, fmt, fmtDateTime, ghost, input, isPastEvent, plural, useLoginLink, ymd } from './ui'
import { filterArticles } from './newsletter-filter.mjs'
import NewsletterContent from './NewsletterContent'

const API_ORIGIN = import.meta.env.VITE_API_URL || 'http://localhost:5000'
const posterSrc = (path?: string) => (path ? `${API_ORIGIN}${path}` : undefined)
const OPPORTUNITY_CATEGORIES: Opportunity['category'][] = ['Hackathon', 'Competition', 'Workshop', 'Internship', 'Volunteering']

function DataNotice() {
  const { dataError, dataLoading, reload } = useStore()
  return dataError ? (
    <div role="alert" className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
      <span>We couldn't load the latest campus updates. Please try again in a moment.</span>
      <button type="button" className="font-semibold underline underline-offset-2 disabled:opacity-50" disabled={dataLoading} onClick={() => void reload()}>
        {dataLoading ? 'Retrying…' : 'Try again'}
      </button>
    </div>
  ) : null
}

function MembershipBadge({ status }: { status?: 'pending' | 'approved' | 'rejected' | null }) {
  if (!status) return null
  const styles =
    status === 'approved'
      ? 'bg-emerald-100 text-emerald-900'
      : status === 'pending'
        ? 'bg-amber-100 text-amber-900'
        : 'bg-red-100 text-red-900'
  const labels = { approved: 'Approved member', pending: 'Pending approval', rejected: 'Rejected' }
  return <span className={`rounded-full px-2.5 py-1 font-mono text-xs ${styles}`}>{labels[status]}</span>
}

export function EventDetails({ event, onClose }: { event: Ev; onClose: () => void }) {
  const { user, clubs, register, savedEventIds, toggleSaveEvent } = useStore()
  const loginLink = useLoginLink()
  const registerLink = useLoginLink('register')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [bookmarking, setBookmarking] = useState(false)
  const isSaved = savedEventIds.includes(event.id)
  const ended = isPastEvent(event)
  const club = clubs.find(item => item.slug === event.club)
  const image = posterSrc(event.posterUrl) ?? event.img
  const isFull = event.expectedParticipants != null && event.expectedParticipants > 0 && (event.registrationCount ?? 0) >= event.expectedParticipants

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    const previous = document.body.style.overflow
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = previous }
  }, [onClose])

  const saveRegistration = async () => {
    setSaving(true)
    setError('')
    try {
      const result = await register(event.id)
      setMessage(result.alreadyRegistered ? 'You are already registered for this event.' : 'You are registered. It is now in your Student Portal.')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not register for this event.')
    } finally {
      setSaving(false)
    }
  }

  const handleBookmark = async () => {
    setBookmarking(true)
    setError('')
    try {
      await toggleSaveEvent(event.id)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not update saved event.')
    } finally {
      setBookmarking(false)
    }
  }

  return (
    <div className="fixed inset-0 z-[60] grid place-items-center overflow-y-auto bg-ink/60 p-4 backdrop-blur-sm" data-lenis-prevent onMouseDown={e => { if (e.target === e.currentTarget) onClose() }}>
      <section role="dialog" aria-modal="true" aria-labelledby="event-dialog-title" className="my-auto w-full max-w-xl overflow-hidden rounded-2xl bg-white shadow-2xl">
        {image && <img className="max-h-72 w-full bg-slate-100 object-cover" src={image} alt={`${event.title} poster`} />}
        <div className="p-6 sm:p-8">
          <div className="flex items-start justify-between gap-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-brand">{event.category} · {clubName(event.club)}</p>
            <button type="button" autoFocus className="-mr-2 -mt-2 grid h-9 w-9 shrink-0 place-items-center rounded-full text-xl text-ink/60 hover:bg-ink/5 hover:text-ink" onClick={onClose} aria-label="Close event details">×</button>
          </div>
          <h2 id="event-dialog-title" className="mt-2 text-3xl font-bold">{event.title}</h2>
          <dl className="mt-4 grid gap-2 text-sm text-ink/75 sm:grid-cols-2">
            <div className="flex items-center gap-2"><CalendarDays size={16} aria-hidden className="text-ink/60" /><dt className="sr-only">Date</dt><dd>{fmt(event.date)}{event.time ? ` · ${event.time}` : ''}</dd></div>
            <div className="flex items-center gap-2"><MapPin size={16} aria-hidden className="text-ink/60" /><dt className="sr-only">Venue</dt><dd>{event.venue || 'Venue to be announced'}</dd></div>
            {event.expectedParticipants != null && event.expectedParticipants > 0 && <div className="flex items-center gap-2"><Users size={16} aria-hidden className="text-ink/60" /><dt className="sr-only">Seats</dt><dd>{event.registrationCount ?? 0} of {event.expectedParticipants} seats taken</dd></div>}
          </dl>
          <p className="mt-5 leading-7 text-ink/80">{event.short}</p>
          {club && (club.president || club.phone) && (
            <div className="mt-5 rounded-xl border border-ink/10 bg-slate-50 p-4 text-sm">
              <p className="text-xs font-semibold uppercase tracking-wider text-ink/60">Organised by {club.name}</p>
              {club.president && <p className="mt-1.5">President: <strong>{club.president}</strong></p>}
              {club.phone && <p className="mt-1">Phone: <a className="font-semibold underline decoration-ink/30 underline-offset-2" href={`tel:${club.phone.replace(/[^+\d]/g, '')}`}>{club.phone}</a></p>}
            </div>
          )}
          <div className="mt-6 flex flex-wrap gap-3">
            {ended ? (
              <p className="rounded-lg bg-slate-100 px-4 py-2.5 text-sm font-medium text-ink/70">This event has ended.</p>
            ) : !user ? (
              <Link className={btn} {...loginLink}>Log in to register</Link>
            ) : (
              <button type="button" disabled={saving || !!message || isFull} className={btn} onClick={() => void saveRegistration()}>
                {saving ? 'Registering…' : message ? 'Registered' : isFull ? 'Event full' : 'Register for event'}
              </button>
            )}
            {user ? (
              <button type="button" disabled={bookmarking} className={ghost} onClick={() => void handleBookmark()}>
                {isSaved ? <BookmarkCheck size={16} aria-hidden /> : <Bookmark size={16} aria-hidden />}
                {isSaved ? 'Saved' : 'Save event'}
              </button>
            ) : !ended && <Link className={ghost} {...loginLink}><Bookmark size={16} aria-hidden />Save event</Link>}
            {event.regUrl && !ended && <a className={ghost} href={event.regUrl} target="_blank" rel="noopener noreferrer">Organiser's registration page</a>}
          </div>
          {!user && !ended && <p className="mt-3 text-xs text-ink/60">New here? <Link className="font-semibold text-brand underline" {...registerLink}>Create a free student account</Link> with your university email.</p>}
          {message && <p role="status" className="mt-4 text-sm text-emerald-800">{message}</p>}
          {error && <p role="alert" className="mt-4 text-sm text-red-700">{error}</p>}
        </div>
      </section>
    </div>
  )
}

export function EventsPage() {
  const { events, clubs, dataLoading, user, savedEventIds, toggleSaveEvent } = useStore()
  const loginLink = useLoginLink()
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('')
  const [club, setClub] = useState('')
  const [selected, setSelected] = useState<Ev | null>(null)
  const published = events.filter(event => event.status === 'published')
  const categories = [...new Set(published.map(event => event.category))].sort()
  const visible = published.filter(event =>
    (!category || event.category === category) &&
    (!club || event.club === club) &&
    `${event.title} ${event.short} ${event.category} ${event.venue} ${clubName(event.club)}`.toLowerCase().includes(search.trim().toLowerCase()),
  )
  const today = ymd(new Date())
  const upcoming = visible.filter(event => !!event.date && event.date >= today).sort((a, b) => a.date.localeCompare(b.date))
  const previous = visible.filter(event => !event.date || event.date < today).sort((a, b) => b.date.localeCompare(a.date))

  const renderEvents = (items: Ev[]) =>
    items.length ? (
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {items.map(event => {
          const isSaved = savedEventIds.includes(event.id)
          return (
            <article key={event.id} className="card-lift flex flex-col overflow-hidden rounded-2xl border border-ink/10 bg-white">
              {(event.posterUrl || event.img) && <img className="h-44 w-full bg-slate-100 object-cover" src={posterSrc(event.posterUrl) ?? event.img} alt="" loading="lazy" />}
              <div className="flex flex-1 flex-col p-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs text-ink/60">{event.category} · {clubName(event.club)}</span>
                  {!user ? (
                    <Link {...loginLink} aria-label={`Log in to save ${event.title}`} className="rounded-full p-1.5 text-ink/60 hover:bg-ink/5 hover:text-brand"><Bookmark size={16} aria-hidden /></Link>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void toggleSaveEvent(event.id)}
                      aria-label={isSaved ? `Remove ${event.title} from saved events` : `Save ${event.title}`}
                      className="rounded-full p-1.5 text-ink/60 hover:bg-ink/5 hover:text-brand"
                    >
                      {isSaved ? <BookmarkCheck size={16} className="text-brand" aria-hidden /> : <Bookmark size={16} aria-hidden />}
                    </button>
                  )}
                </div>
                <h2 className="mt-2 text-xl font-bold">{event.title}</h2>
                <p className="mt-3 line-clamp-3 text-sm text-ink/65">{event.short}</p>
                <p className="mt-4 text-sm text-ink/75">{fmt(event.date)} · {event.time || 'Time not set'} · {event.venue}</p>
                <div className="mt-4 pt-2">
                  <button type="button" className={ghost} onClick={() => setSelected(event)}>{isPastEvent(event) ? 'View details' : 'View & register'}</button>
                </div>
              </div>
            </article>
          )
        })}
      </div>
    ) : (
      <p className="rounded-2xl bg-white p-8 text-center text-ink/60">{dataLoading ? 'Loading published events…' : 'No published events match your filters.'}</p>
    )

  return (
    <div className="mx-auto max-w-6xl px-5 py-12">
      <DataNotice />
      <p className="font-mono text-xs uppercase tracking-widest text-ink/60">Campus events</p>
      <h1 className="mt-3 text-5xl font-bold tracking-tight">Find your next event</h1>
      <p className="mt-4 max-w-2xl text-ink/65">Search approved campus events, bookmark favourites, filter by category, view details, and register with your account.</p>
      <div className="my-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_220px_220px]">
        <label className="relative"><Search aria-hidden size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink/60" /><input className={`${input} pl-10`} type="search" value={search} onChange={e => setSearch(e.target.value)} placeholder="Search events, clubs, venues" aria-label="Search events" /></label>
        <select className={input} value={category} onChange={e => setCategory(e.target.value)} aria-label="Filter by category"><option value="">All categories</option>{categories.map(item => <option key={item}>{item}</option>)}</select>
        <select className={input} value={club} onChange={e => setClub(e.target.value)} aria-label="Filter by club"><option value="">All clubs</option>{clubs.map(item => <option key={item.slug} value={item.slug}>{item.name}</option>)}</select>
      </div>
      {visible.length ? <><section className="mb-10"><h2 className="mb-4 text-2xl font-bold">Upcoming events</h2>{renderEvents(upcoming)}</section><section><h2 className="mb-4 text-2xl font-bold">Previous events</h2>{renderEvents(previous)}</section></>
        : <p className="rounded-2xl bg-white p-8 text-center text-ink/60">{dataLoading ? 'Loading published events…' : 'No published events match your filters.'}</p>}
      {selected && <EventDetails event={selected} onClose={() => setSelected(null)} />}
      <p className="sr-only">{clubs.length} clubs available</p>
    </div>
  )
}

export function StudentPortal() {
  const {
    user,
    clubs,
    events,
    announcements,
    savedEventIds,
    notifications,
    unreadNotifications,
    leave,
    toggleSaveEvent,
    markNotificationRead,
    markAllNotificationsRead,
    refreshNotifications,
  } = useStore()

  const [myRegs, setMyRegs] = useState<MyRegistration[]>([])
  const [regsLoading, setRegsLoading] = useState(true)
  const [regsError, setRegsError] = useState('')
  const [regsNotice, setRegsNotice] = useState('')
  const [cancellingId, setCancellingId] = useState<string | null>(null)
  const [selectedEvent, setSelectedEvent] = useState<Ev | null>(null)
  const [clubNotice, setClubNotice] = useState('')
  const [clubError, setClubError] = useState('')
  const [leavingClubId, setLeavingClubId] = useState<number | null>(null)

  const [feedbackList, setFeedbackList] = useState<StudentFeedbackItem[]>([])
  const [fbCategory, setFbCategory] = useState('Campus Events')
  const [fbSubject, setFbSubject] = useState('')
  const [fbMessage, setFbMessage] = useState('')
  const [fbSending, setFbSending] = useState(false)
  const [fbStatus, setFbStatus] = useState('')
  const [fbError, setFbError] = useState('')

  const loadMyRegistrations = useCallback(async () => {
    if (!user) return
    setRegsLoading(true)
    setRegsError('')
    try {
      const result = await getMyRegistrations()
      setMyRegs(result.registrations)
    } catch (reason) {
      setRegsError(reason instanceof Error ? reason.message : 'Could not load your registrations.')
    } finally {
      setRegsLoading(false)
    }
  }, [user])

  const loadMyFeedback = useCallback(async () => {
    if (!user) return
    try {
      const res = await getMyFeedback()
      setFeedbackList(res.feedback)
    } catch {
      // ignore initial load error
    }
  }, [user])

  useEffect(() => {
    void loadMyRegistrations()
    void loadMyFeedback()
  }, [loadMyRegistrations, loadMyFeedback])

  const handleCancel = async (registration: MyRegistration) => {
    setCancellingId(registration.eventId)
    setRegsError('')
    setRegsNotice('')
    try {
      await cancelEventRegistration(registration.eventId)
      setMyRegs(current => current.filter(item => item.eventId !== registration.eventId))
      setRegsNotice(`Cancelled your registration for "${registration.title}".`)
    } catch (reason) {
      setRegsError(reason instanceof Error ? reason.message : 'Could not cancel registration.')
    } finally {
      setCancellingId(null)
    }
  }

  const handleLeaveClub = async (clubId: number, name: string) => {
    setLeavingClubId(clubId)
    setClubError('')
    setClubNotice('')
    try {
      await leave(clubId)
      setClubNotice(`Left ${name}.`)
    } catch (reason) {
      setClubError(reason instanceof Error ? reason.message : 'Could not leave club.')
    } finally {
      setLeavingClubId(null)
    }
  }

  const handleFeedbackSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setFbError('')
    setFbStatus('')
    if (!fbSubject.trim() || !fbMessage.trim()) {
      setFbError('Enter both a subject and your feedback message.')
      return
    }
    setFbSending(true)
    try {
      const res = await submitFeedback({ category: fbCategory, subject: fbSubject.trim(), message: fbMessage.trim() })
      setFeedbackList(current => [res.feedback, ...current])
      setFbSubject('')
      setFbMessage('')
      setFbStatus('Thank you! Your feedback has been submitted to campus administrators.')
    } catch (reason) {
      setFbError(reason instanceof Error ? reason.message : 'Could not submit feedback.')
    } finally {
      setFbSending(false)
    }
  }

  const myClubs = clubs.filter(c => c.membershipStatus)
  const approvedClubSlugs = new Set(clubs.filter(c => c.membershipStatus === 'approved').map(c => c.slug))
  const myClubAnnouncements = announcements.filter(a => a.club && approvedClubSlugs.has(a.club))
  const savedEvents = events.filter(e => e.status === 'published' && savedEventIds.includes(e.id))

  return (
    <>
      <header className="mx-auto max-w-6xl px-5 pt-12">
        <p className="font-mono text-xs uppercase tracking-widest text-ink/60">Student Portal</p>
        <h1 className="mt-3 text-5xl font-bold tracking-tight">Campus Hub</h1>
        <p className="mt-4 max-w-2xl text-ink/65">Manage your club memberships, saved events, registrations, notifications, and campus feedback.</p>
        <div className="mt-5 flex flex-wrap gap-3">
          <Link className={btn} to="/clubs">Explore Clubs</Link>
          <Link className={ghost} to="/opportunities">Campus Opportunities</Link>
          <Link className={ghost} to="/calendar">Event Calendar</Link>
          <Link className={ghost} to="/account">Account Settings</Link>
        </div>
      </header>

      {/* Notifications */}
      <section id="notifications" className="mx-auto max-w-6xl px-5 pt-10" aria-labelledby="notifications-heading">
        <div className="rounded-2xl border border-ink/10 bg-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Bell size={20} className="text-brand" aria-hidden />
              <div>
                <h2 id="notifications-heading" className="text-2xl font-bold tracking-tight">
                  Notifications {unreadNotifications > 0 && <span className="ml-1 rounded-full bg-brand px-2.5 py-0.5 text-xs font-semibold text-white">{unreadNotifications} unread</span>}
                </h2>
                <p className="mt-0.5 text-xs text-ink/60">Membership decisions, club announcements, and event updates.</p>
              </div>
            </div>
            <div className="flex gap-2">
              <button type="button" className={ghost} onClick={() => void refreshNotifications()}>Refresh</button>
              {unreadNotifications > 0 && (
                <button type="button" className={btn} onClick={() => void markAllNotificationsRead()}>
                  <CheckCheck size={15} className="mr-1.5" aria-hidden />Mark all read
                </button>
              )}
            </div>
          </div>
          {notifications.length ? (
            <ul className="mt-4 space-y-2.5">
              {notifications.slice(0, 12).map(n => (
                <li key={n.id} className={`flex flex-wrap items-start justify-between gap-3 rounded-xl border p-4 ${n.isRead ? 'border-ink/10 bg-white/60' : 'border-brand/30 bg-brand/5'}`}>
                  <div>
                    <div className="flex items-center gap-2">
                      {!n.isRead && <span className="h-2 w-2 rounded-full bg-brand" aria-hidden />}
                      <p className="font-semibold text-ink">{n.title}</p>
                    </div>
                    <p className="mt-1 text-sm text-ink/70">{n.message}</p>
                    <p className="mt-1 font-mono text-[11px] text-ink/60">{fmtDateTime(n.createdAt)}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void markNotificationRead(n.id, !n.isRead)}
                    className="rounded-full border border-ink/20 px-3 py-1 font-mono text-xs text-ink/75 hover:bg-white"
                  >
                    {n.isRead ? 'Mark unread' : 'Mark read'}
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 text-sm text-ink/60">You have no notifications yet.</p>
          )}
        </div>
      </section>

      {/* My Clubs */}
      <section className="mx-auto max-w-6xl px-5 pt-8" aria-labelledby="my-clubs-heading">
        <div className="rounded-2xl border border-ink/10 bg-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 id="my-clubs-heading" className="text-2xl font-bold tracking-tight">My Clubs</h2>
              <p className="mt-1 text-sm text-ink/65">Your club memberships, application statuses, and club announcements.</p>
            </div>
            <Link className={ghost} to="/clubs">Browse all clubs</Link>
          </div>
          {clubNotice && <p role="status" className="mt-3 text-sm text-emerald-800">{clubNotice}</p>}
          {clubError && <p role="alert" className="mt-3 text-sm text-red-700">{clubError}</p>}
          {myClubs.length ? (
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              {myClubs.map(club => {
                const clubUpcoming = events.filter(e => e.status === 'published' && e.club === club.slug)
                return (
                  <article key={club.id} className="rounded-xl border border-ink/10 bg-white p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-lg font-bold">{club.name}</h3>
                      <MembershipBadge status={club.membershipStatus} />
                    </div>
                    <p className="mt-1 font-mono text-xs text-ink/60">{club.category || 'Campus Club'} · {club.memberCount} members</p>
                    <p className="mt-2 text-sm text-ink/70">{club.blurb}</p>
                    {club.membershipStatus === 'rejected' && club.reviewNote && (
                      <p className="mt-2 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-800">Note: {club.reviewNote}</p>
                    )}
                    {club.membershipStatus === 'approved' && clubUpcoming.length > 0 && (
                      <div className="mt-3 border-t border-ink/10 pt-2">
                        <p className="font-mono text-[11px] uppercase text-ink/60">Club Events</p>
                        <ul className="mt-1 space-y-1 text-xs">
                          {clubUpcoming.slice(0, 3).map(ev => (
                            <li key={ev.id}>
                              <button type="button" className="underline hover:text-brand" onClick={() => setSelectedEvent(ev)}>
                                {ev.title} ({fmt(ev.date)})
                              </button>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                    <div className="mt-4 flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={leavingClubId === club.id}
                        onClick={() => void handleLeaveClub(club.id, club.name)}
                        className="rounded-full border border-red-200 px-3 py-1 font-mono text-xs text-red-700 hover:bg-red-50 disabled:opacity-50"
                      >
                        {leavingClubId === club.id ? 'Leaving…' : club.membershipStatus === 'pending' ? 'Withdraw request' : 'Leave club'}
                      </button>
                    </div>
                  </article>
                )
              })}
            </div>
          ) : (
            <p className="mt-4 text-sm text-ink/60">You have not joined or applied to any clubs yet. Visit <Link to="/clubs" className="underline">Explore Clubs</Link> to apply.</p>
          )}

          {myClubAnnouncements.length > 0 && (
            <div className="mt-6 border-t border-ink/10 pt-4">
              <div className="flex items-center gap-2">
                <Megaphone size={16} className="text-brand" aria-hidden />
                <h3 className="font-bold">My Club Announcements</h3>
              </div>
              <ul className="mt-3 grid gap-3 sm:grid-cols-2">
                {myClubAnnouncements.slice(0, 4).map(item => (
                  <li key={item.id} className="rounded-xl border border-ink/10 bg-slate-50 p-3.5 text-sm">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs text-ink/60">{item.clubName} · {item.category}</span>
                      {item.isImportant && <span className="rounded-full bg-amber-100 px-2 py-0.5 font-mono text-[10px] font-semibold text-amber-900">Important</span>}
                    </div>
                    <p className="mt-1 font-semibold">{item.title}</p>
                    <p className="mt-1 text-xs text-ink/70">{item.description}</p>
                    {item.deadline && <p className="mt-1.5 font-mono text-[11px] text-ink/60">{item.deadline}</p>}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </section>

      {/* Saved Events */}
      <section className="mx-auto max-w-6xl px-5 pt-8" aria-labelledby="saved-events-heading">
        <div className="rounded-2xl border border-ink/10 bg-white p-6">
          <h2 id="saved-events-heading" className="text-2xl font-bold tracking-tight">Saved Events</h2>
          <p className="mt-1 text-sm text-ink/65">Events you bookmarked for quick access.</p>
          {savedEvents.length ? (
            <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {savedEvents.map(ev => (
                <li key={ev.id} className="flex flex-col justify-between gap-3 rounded-xl border border-ink/10 bg-white p-4">
                  <div>
                    <p className="font-mono text-xs text-ink/60">{clubName(ev.club)} · {ev.category}</p>
                    <h3 className="mt-1 font-bold">{ev.title}</h3>
                    <p className="mt-1 font-mono text-xs text-ink/60">{fmt(ev.date)} · {ev.venue}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" className={ghost} onClick={() => setSelectedEvent(ev)}>View details</button>
                    <button
                      type="button"
                      onClick={() => void toggleSaveEvent(ev.id)}
                      className="rounded-full border border-red-200 px-3 py-1.5 font-mono text-xs text-red-700 hover:bg-red-50"
                    >
                      Remove
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 text-sm text-ink/60">No saved events yet. Click the bookmark icon on any event to save it here.</p>
          )}
        </div>
      </section>

      {/* My Registrations */}
      <section className="mx-auto max-w-6xl px-5 pt-8" aria-labelledby="my-registrations-heading">
        <div className="rounded-2xl border border-ink/10 bg-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 id="my-registrations-heading" className="text-2xl font-bold tracking-tight">My Registrations</h2>
              <p className="mt-1 text-sm text-ink/65">Events you have registered for with your campus account.</p>
            </div>
            <button type="button" className={ghost} disabled={regsLoading} onClick={() => void loadMyRegistrations()}>
              {regsLoading ? 'Refreshing…' : 'Refresh'}
            </button>
          </div>
          {regsNotice && <p role="status" className="mt-4 text-sm text-emerald-800">{regsNotice}</p>}
          {regsError && <p role="alert" className="mt-4 text-sm text-red-700">{regsError}</p>}
          {regsLoading ? (
            <p className="mt-4 text-sm text-ink/60">Loading your registrations…</p>
          ) : myRegs.length ? (
            <ul className="mt-4 grid gap-3 sm:grid-cols-2">
              {myRegs.map(reg => (
                <li key={reg.registrationId} className="flex flex-col justify-between gap-3 rounded-xl border border-ink/10 bg-white p-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge s={reg.status} />
                      <span className="font-mono text-xs text-ink/60">{clubName(reg.club)} · {reg.category}</span>
                    </div>
                    <h3 className="mt-2 font-bold">{reg.title}</h3>
                    <p className="mt-1 font-mono text-xs text-ink/60">{fmt(reg.date)} · {reg.time || 'Time not set'} · {reg.venue}</p>
                    <p className="mt-1 font-mono text-[11px] text-ink/60">Registered {fmtDateTime(reg.registeredAt)}</p>
                  </div>
                  <div>
                    <button
                      type="button"
                      disabled={cancellingId === reg.eventId}
                      onClick={() => void handleCancel(reg)}
                      className="rounded-full border border-red-200 px-3 py-1 font-mono text-xs text-red-700 hover:bg-red-50 disabled:opacity-50"
                    >
                      {cancellingId === reg.eventId ? 'Cancelling…' : 'Cancel registration'}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 text-sm text-ink/60">You have not registered for any events yet. <Link to="/events" className="underline">Browse upcoming events</Link> to register.</p>
          )}
        </div>
      </section>

      {/* Student Feedback */}
      <section className="mx-auto max-w-6xl px-5 pt-8" aria-labelledby="student-feedback-heading">
        <div className="grid gap-6 rounded-2xl border border-ink/10 bg-white p-6 lg:grid-cols-2">
          <form onSubmit={handleFeedbackSubmit} className="space-y-3" noValidate>
            <div className="flex items-center gap-2">
              <MessageSquarePlus size={18} className="text-brand" aria-hidden />
              <h2 id="student-feedback-heading" className="text-2xl font-bold tracking-tight">Student Feedback</h2>
            </div>
            <p className="text-sm text-ink/65">Share campus suggestions, club ideas, or event feedback with administrators.</p>
            <div>
              <label className="mb-1 block font-mono text-xs" htmlFor="fb-category">Category</label>
              <select id="fb-category" className={input} value={fbCategory} onChange={e => setFbCategory(e.target.value)}>
                <option>Campus Events</option>
                <option>Clubs &amp; Communities</option>
                <option>Facilities &amp; Logistics</option>
                <option>Platform Suggestion</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block font-mono text-xs" htmlFor="fb-subject">Subject</label>
              <input id="fb-subject" className={input} value={fbSubject} onChange={e => setFbSubject(e.target.value)} maxLength={200} placeholder="Brief summary of your feedback" />
            </div>
            <div>
              <label className="mb-1 block font-mono text-xs" htmlFor="fb-message">Message</label>
              <textarea id="fb-message" rows={3} className={input} value={fbMessage} onChange={e => setFbMessage(e.target.value)} maxLength={2000} placeholder="Share details or suggestions…" />
            </div>
            {fbError && <p role="alert" className="text-sm text-red-700">{fbError}</p>}
            {fbStatus && <p role="status" className="text-sm text-emerald-800">{fbStatus}</p>}
            <button type="submit" disabled={fbSending} className={btn}>{fbSending ? 'Submitting…' : 'Submit feedback'}</button>
          </form>

          <div>
            <h3 className="text-lg font-bold">My Submitted Feedback</h3>
            {feedbackList.length ? (
              <ul className="mt-3 space-y-2.5">
                {feedbackList.map(item => (
                  <li key={item.id} className="rounded-xl border border-ink/10 bg-white p-3.5 text-sm">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs text-ink/60">{item.category}</span>
                      <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium capitalize ${item.status === 'reviewed' ? 'bg-emerald-100 text-emerald-900' : 'bg-amber-100 text-amber-900'}`}>
                        {item.status}
                      </span>
                    </div>
                    <p className="mt-1 font-semibold">{item.subject}</p>
                    <p className="mt-1 text-xs text-ink/70">{item.message}</p>
                    {item.adminNote && <p className="mt-2 rounded-lg bg-slate-50 px-2.5 py-1.5 text-xs text-ink/80"><strong>Admin response:</strong> {item.adminNote}</p>}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-sm text-ink/60">No feedback submitted yet.</p>
            )}
          </div>
        </div>
      </section>

      <div className="pb-16" />
      {selectedEvent && <EventDetails event={selectedEvent} onClose={() => setSelectedEvent(null)} />}
    </>
  )
}

export function ClubsPage() {
  const { clubs, events, announcements, articles, user, join, leave, dataLoading } = useStore()
  const loginLink = useLoginLink()
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('')
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [selectedEvent, setSelectedEvent] = useState<Ev | null>(null)
  const [feedback, setFeedback] = useState('')
  const [error, setError] = useState('')
  const [busyClubId, setBusyClubId] = useState<number | null>(null)

  const categories = [...new Set(clubs.map(club => club.category).filter(Boolean))].sort()
  const visible = clubs.filter(club =>
    (!category || club.category === category) &&
    `${club.name} ${club.blurb} ${club.category}`.toLowerCase().includes(search.trim().toLowerCase()),
  )
  const selected = clubs.find(club => club.id === selectedId)
  const selectedEvents = selected ? events.filter(e => e.status === 'published' && e.club === selected.slug) : []
  const selectedAnnouncements = selected ? announcements.filter(a => a.club === selected.slug) : []
  const selectedArticles = articles.filter(article => article.club === selected?.slug)

  const handleJoin = async (clubId: number) => {
    setBusyClubId(clubId)
    setFeedback('')
    setError('')
    try {
      const res = await join(clubId)
      setFeedback(res.status === 'pending' ? 'Membership request sent for club review.' : 'Your membership is active.')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not join this club.')
    } finally {
      setBusyClubId(null)
    }
  }

  const handleLeave = async (clubId: number) => {
    setBusyClubId(clubId)
    setFeedback('')
    setError('')
    try {
      await leave(clubId)
      setFeedback('You have left this club.')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not leave this club.')
    } finally {
      setBusyClubId(null)
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-5 py-12">
      <DataNotice />
      <p className="font-mono text-xs uppercase tracking-widest text-ink/60">Student communities</p>
      <h1 className="mt-3 text-5xl font-bold tracking-tight">Explore Clubs</h1>
      <p className="mt-4 max-w-2xl text-ink/65">Search clubs, explore their events and announcements, and apply for membership.</p>
      <div className="my-8 grid gap-3 sm:grid-cols-[1fr_260px]">
        <label className="relative"><Search aria-hidden size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink/60" /><input className={`${input} pl-10`} type="search" value={search} onChange={e => setSearch(e.target.value)} placeholder="Search clubs by name or topic" aria-label="Search clubs" /></label>
        <select className={input} value={category} onChange={e => setCategory(e.target.value)} aria-label="Filter clubs by category"><option value="">All categories</option>{categories.map(item => <option key={item}>{item}</option>)}</select>
      </div>
      {feedback && <p role="status" className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">{feedback}</p>}
      {error && <p role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">{error}</p>}
      {visible.length ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map(club => {
            const clubEvents = events.filter(e => e.status === 'published' && e.club === club.slug)
            const busy = busyClubId === club.id
            return (
              <article key={club.id} className="flex flex-col justify-between rounded-2xl border border-ink/10 bg-white p-6">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-mono text-xs uppercase tracking-wider text-ink/60">{plural(club.memberCount, 'member')} · {plural(clubEvents.length, 'event')}</p>
                    <MembershipBadge status={club.membershipStatus} />
                  </div>
                  <h2 className="mt-3 text-2xl font-bold">{club.name}</h2>
                  {club.category && <p className="mt-1 font-mono text-xs text-brand">{club.category}</p>}
                  <p className="mt-3 min-h-12 text-sm leading-6 text-ink/65">{club.blurb}</p>
                </div>
                <div>
                  <div className="mt-5 flex flex-wrap items-center gap-2.5">
                    <button className={ghost} type="button" onClick={() => { setSelectedId(club.id); setFeedback(''); setError('') }}>Details</button>
                    {!user ? (
                      <Link className={btn} {...loginLink}>Log in to join</Link>
                    ) : club.membershipStatus === 'approved' ? (
                      user.role !== 'club_admin' && (
                        <button type="button" disabled={busy} onClick={() => void handleLeave(club.id)} className="rounded-full border border-red-200 px-3.5 py-2 font-mono text-xs text-red-700 hover:bg-red-50">
                          {busy ? 'Updating…' : 'Leave club'}
                        </button>
                      )
                    ) : club.membershipStatus === 'pending' ? (
                      <button type="button" disabled={busy} onClick={() => void handleLeave(club.id)} className="rounded-full border border-amber-300 px-3.5 py-2 font-mono text-xs text-amber-900 hover:bg-amber-50">
                        {busy ? 'Updating…' : 'Withdraw request'}
                      </button>
                    ) : (
                      <button type="button" className={btn} disabled={busy} onClick={() => void handleJoin(club.id)}>
                        {busy ? 'Applying…' : club.membershipStatus === 'rejected' ? 'Re-apply' : 'Join club'}
                      </button>
                    )}
                  </div>
                  <Socials links={club.socials} name={club.name} className="mt-4" />
                </div>
              </article>
            )
          })}
        </div>
      ) : (
        <p className="rounded-2xl bg-white p-8 text-center text-ink/60">{dataLoading ? 'Loading clubs…' : 'No clubs match your search.'}</p>
      )}

      {selected && (
        <div className="fixed inset-0 z-[60] grid place-items-center overflow-y-auto bg-ink/60 p-4" onMouseDown={e => { if (e.target === e.currentTarget) setSelectedId(null) }}>
          <section role="dialog" aria-modal="true" aria-labelledby="club-dialog-title" className="my-auto w-full max-w-xl rounded-2xl bg-mist p-7 shadow-2xl">
            <button type="button" className="float-right rounded-full px-3 py-1 hover:bg-ink/10" onClick={() => setSelectedId(null)} aria-label="Close club details">×</button>
            <div className="flex flex-wrap items-center gap-2">
              <h2 id="club-dialog-title" className="text-3xl font-bold">{selected.name}</h2>
              <MembershipBadge status={selected.membershipStatus} />
            </div>
            <p className="mt-1 font-mono text-xs text-ink/60">{selected.category || 'Campus Club'} · {selected.memberCount} approved members</p>
            <p className="mt-4 leading-7 text-ink/75">{selected.blurb || 'Club description not provided.'}</p>
            {selected.president && <p className="mt-3 text-sm"><strong>President:</strong> {selected.president}</p>}
            <Socials links={selected.socials} name={selected.name} className="mt-4" />

            <div className="mt-6 space-y-4 border-t border-ink/10 pt-4">
              <div>
                <h3 className="font-mono text-xs uppercase tracking-wider text-ink/60">Club Events ({selectedEvents.length})</h3>
                {selectedEvents.length ? (
                  <ul className="mt-2 space-y-2 text-sm">
                    {selectedEvents.map(ev => (
                      <li key={ev.id} className="flex items-center justify-between rounded-xl bg-white px-3.5 py-2.5">
                        <span><strong>{ev.title}</strong> · {fmt(ev.date)}</span>
                        <button type="button" className="font-mono text-xs underline" onClick={() => { setSelectedId(null); setSelectedEvent(ev) }}>Details &amp; Register</button>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-1 text-xs text-ink/60">No published events for this club yet.</p>
                )}
              </div>

              <div>
                <h3 className="font-mono text-xs uppercase tracking-wider text-ink/60">Club Announcements ({selectedAnnouncements.length})</h3>
                {selectedAnnouncements.length ? (
                  <ul className="mt-2 space-y-2 text-sm">
                    {selectedAnnouncements.map(a => (
                      <li key={a.id} className="rounded-xl bg-white px-3.5 py-2.5">
                        <p className="font-semibold">{a.title}</p>
                        <p className="mt-0.5 text-xs text-ink/70">{a.description}</p>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-1 text-xs text-ink/60">No announcements for this club yet.</p>
                )}
              </div>
              <div>
                <h3 className="font-mono text-xs uppercase tracking-wider text-ink/55">Club Newsletters ({selectedArticles.length})</h3>
                {selectedArticles.length ? <ul className="mt-2 space-y-2 text-sm">{selectedArticles.map(article => <li key={article.id} className="rounded-xl bg-white px-3.5 py-2.5">{article.coverImageUrl && <img className="mb-2 aspect-video w-full rounded-lg object-cover" src={posterSrc(article.coverImageUrl)} alt={`Cover for ${article.title}`} />}<p className="font-semibold">{article.title}</p><p className="mt-0.5 text-xs text-ink/70">By {article.authorName} · {new Date(article.publishedAt).toLocaleDateString()}</p><p className="mt-1 text-xs text-ink/70">{article.summary}</p><Link className="mt-1 inline-block text-xs underline" to={`/newsletter/${article.id}`}>Read story</Link></li>)}</ul> : <p className="mt-1 text-xs text-ink/60">No newsletters for this club yet.</p>}
              </div>
            </div>
          </section>
        </div>
      )}
      {selectedEvent && <EventDetails event={selectedEvent} onClose={() => setSelectedEvent(null)} />}
    </div>
  )
}

export function OpportunitiesPage() {
  const { opportunities, user, dataLoading, refreshOpportunities } = useStore()
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('')
  const [title, setTitle] = useState('')
  const [oppCategory, setOppCategory] = useState<Opportunity['category']>('Hackathon')
  const [organization, setOrganization] = useState('')
  const [description, setDescription] = useState('')
  const [deadline, setDeadline] = useState('')
  const [applyUrl, setApplyUrl] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')

  const canPublish = Boolean(
    user && (user.role === 'primary_admin' || user.role === 'secondary_admin' || (user.role === 'club_admin' && user.representativePosition)),
  )

  const visible = opportunities.filter(item =>
    (!category || item.category === category) &&
    `${item.title} ${item.organization} ${item.description} ${item.category}`.toLowerCase().includes(search.trim().toLowerCase()),
  )

  const handlePublish = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')
    setStatus('')
    if (!title.trim() || !organization.trim() || !description.trim()) {
      setError('Enter a title, organization, and description.')
      return
    }
    setSaving(true)
    try {
      await createOpportunity({ title: title.trim(), category: oppCategory, organization: organization.trim(), description: description.trim(), deadline, applyUrl: applyUrl.trim() })
      await refreshOpportunities()
      setTitle('')
      setOrganization('')
      setDescription('')
      setDeadline('')
      setApplyUrl('')
      setStatus('Opportunity published.')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not publish opportunity.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-5 py-12">
      <DataNotice />
      <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-widest text-ink/60">
        <Briefcase size={15} aria-hidden />
        <span>Campus Opportunities</span>
      </div>
      <h1 className="mt-3 text-5xl font-bold tracking-tight">Hackathons, internships &amp; more</h1>
      <p className="mt-4 max-w-2xl text-ink/65">Discover upcoming hackathons, competitions, workshops, internships, and volunteering opportunities.</p>

      <div className="my-8 grid gap-3 sm:grid-cols-[1fr_240px]">
        <label className="relative"><Search aria-hidden size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink/60" /><input className={`${input} pl-10`} type="search" value={search} onChange={e => setSearch(e.target.value)} placeholder="Search opportunities" aria-label="Search opportunities" /></label>
        <select className={input} value={category} onChange={e => setCategory(e.target.value)} aria-label="Filter opportunities by category">
          <option value="">All categories</option>
          {OPPORTUNITY_CATEGORIES.map(c => <option key={c}>{c}</option>)}
        </select>
      </div>

      {visible.length ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map(item => (
            <article key={item.id} className="flex flex-col justify-between rounded-2xl border border-ink/10 bg-white p-6">
              <div>
                <span className="rounded-full bg-brand/10 px-2.5 py-1 font-mono text-xs text-brand">{item.category}</span>
                <h2 className="mt-3 text-xl font-bold">{item.title}</h2>
                <p className="mt-1 font-mono text-xs text-ink/60">{item.organization}</p>
                <p className="mt-3 text-sm leading-6 text-ink/70">{item.description}</p>
              </div>
              <div className="mt-4 border-t border-ink/10 pt-3">
                <p className="font-mono text-xs text-ink/60">Deadline: {item.deadline ? fmt(item.deadline) : 'Rolling / Open'}</p>
                {item.applyUrl && (
                  <a className={`${btn} mt-3`} href={item.applyUrl} target="_blank" rel="noopener noreferrer">Apply / Learn more</a>
                )}
              </div>
            </article>
          ))}
        </div>
      ) : (
        <p className="rounded-2xl bg-white p-8 text-center text-ink/60">{dataLoading ? 'Loading opportunities…' : 'No opportunities match your search.'}</p>
      )}

      {canPublish && (
        <form onSubmit={handlePublish} className="mt-12 max-w-2xl space-y-4 rounded-2xl border border-ink/10 bg-white p-6" noValidate>
          <h2 className="text-2xl font-bold tracking-tight">Publish an Opportunity</h2>
          <p className="text-sm text-ink/65">Available to authorized administrators and club representatives.</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-mono text-xs" htmlFor="opp-title">Title</label>
              <input id="opp-title" className={input} value={title} onChange={e => setTitle(e.target.value)} maxLength={200} />
            </div>
            <div>
              <label className="mb-1 block font-mono text-xs" htmlFor="opp-category">Category</label>
              <select id="opp-category" className={input} value={oppCategory} onChange={e => setOppCategory(e.target.value as Opportunity['category'])}>
                {OPPORTUNITY_CATEGORIES.map(c => <option key={c}>{c}</option>)}
              </select>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-mono text-xs" htmlFor="opp-org">Organization</label>
              <input id="opp-org" className={input} value={organization} onChange={e => setOrganization(e.target.value)} maxLength={160} />
            </div>
            <div>
              <label className="mb-1 block font-mono text-xs" htmlFor="opp-deadline">Deadline (optional)</label>
              <input id="opp-deadline" type="date" className={input} value={deadline} onChange={e => setDeadline(e.target.value)} />
            </div>
          </div>
          <div>
            <label className="mb-1 block font-mono text-xs" htmlFor="opp-url">Application URL (optional)</label>
            <input id="opp-url" type="url" className={input} value={applyUrl} onChange={e => setApplyUrl(e.target.value)} placeholder="https://..." />
          </div>
          <div>
            <label className="mb-1 block font-mono text-xs" htmlFor="opp-desc">Description</label>
            <textarea id="opp-desc" rows={3} className={input} value={description} onChange={e => setDescription(e.target.value)} maxLength={4000} />
          </div>
          {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
          {status && <p role="status" className="text-sm text-emerald-800">{status}</p>}
          <button type="submit" disabled={saving} className={btn}>{saving ? 'Publishing…' : 'Publish opportunity'}</button>
        </form>
      )}
    </div>
  )
}

export function CalendarPage() {
  const { events, clubs, dataLoading, dataError, reload } = useStore()
  const [selected, setSelected] = useState<Ev | null>(null)
  const [category, setCategory] = useState('')
  const published = events.filter(event => event.status === 'published')
  const categories = [...new Set(published.map(event => event.category))].sort()
  const filtered = useMemo(() => published.filter(event => !!event.date && (!category || event.category === category)), [published, category])
  const today = ymd(new Date())
  const upcoming = filtered.filter(event => event.date >= today).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 8)
  return (
    <div className="mx-auto max-w-6xl px-5 py-12">
      <DataNotice />
      <p className="font-mono text-xs uppercase tracking-widest text-ink/60">Campus calendar</p>
      <h1 className="mt-3 text-5xl font-bold tracking-tight">Plan the month</h1>
      <p className="mt-4 max-w-2xl text-ink/65">Browse approved event dates, filter the calendar, and open each day for its event details.</p>
      <label className="my-7 block max-w-xs"><span className="sr-only">Filter calendar by category</span><select className={input} value={category} onChange={e => setCategory(e.target.value)}><option value="">All categories</option>{categories.map(item => <option key={item}>{item}</option>)}</select></label>
      {dataLoading && !events.length && <p role="status" className="mb-5 text-sm text-ink/60">Loading calendar events…</p>}
      {dataError && <button type="button" className={`${ghost} mb-5`} onClick={() => void reload()} disabled={dataLoading}>{dataLoading ? 'Refreshing…' : 'Retry loading campus data'}</button>}
      <Calendar events={filtered} clubs={clubs} onOpen={setSelected} />
      <section className="mt-10"><h2 className="mb-4 text-2xl font-bold">Upcoming events</h2>{upcoming.length ? <ul className="grid gap-3 sm:grid-cols-2">{upcoming.map(event => <li key={event.id} className="rounded-xl bg-white p-4"><button className="w-full text-left" type="button" onClick={() => setSelected(event)}><span className="font-semibold">{event.title}</span><span className="mt-1 block text-sm text-ink/60">{fmt(event.date)} · {event.venue}</span></button></li>)}</ul> : <p className="rounded-xl bg-white p-5 text-sm text-ink/60">No upcoming events match this category.</p>}</section>
      {selected && <EventDetails event={selected} onClose={() => setSelected(null)} />}
    </div>
  )
}

export function NewsletterPage() {
  const { articles, announcements, clubs, dataLoading } = useStore()
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('All')
  const [clubFilter, setClubFilter] = useState('')
  const categories = [...new Set(articles.map(article => article.category))]
  const query = search.trim().toLowerCase()
  const visible = filterArticles(articles, { club: clubFilter, category, query })
  const featured = visible.find(article => article.featured)
  return (
    <div className="mx-auto max-w-6xl px-5 py-12">
      <DataNotice />
      <p className="font-mono text-xs uppercase tracking-widest text-ink/60">Campus newsletter</p>
      <h1 className="mt-3 text-5xl font-bold tracking-tight">Stories and announcements</h1>
      <p className="mt-4 max-w-2xl text-ink/65">Search published campus stories, filter by category or club, and open an individual story to read it.</p>
      {featured && <article className="my-8 overflow-hidden rounded-2xl bg-brand text-white">{featured.coverImageUrl && <img className="aspect-[16/7] w-full object-cover" src={posterSrc(featured.coverImageUrl)} alt={`Cover for ${featured.title}`} />}<div className="p-6 sm:p-9"><p className="font-mono text-xs uppercase tracking-widest text-white/60">Featured · {featured.category}</p><h2 className="mt-3 text-3xl font-bold">{featured.title}</h2><p className="mt-2 font-mono text-xs text-white/60">By {featured.authorName} · {fmt(featured.publishedAt)}</p><p className="mt-4 max-w-3xl leading-7 text-white/75">{featured.summary}</p><Link className="mt-5 inline-block underline" to={`/newsletter/${featured.id}`}>Read full story</Link></div></article>}
      <div className="my-8 grid gap-3 sm:grid-cols-3"><label className="relative"><Search aria-hidden size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink/60" /><input className={`${input} pl-10`} type="search" value={search} onChange={e => setSearch(e.target.value)} placeholder="Search articles" aria-label="Search articles" /></label><select className={input} value={category} onChange={e => setCategory(e.target.value)} aria-label="Filter articles by category"><option>All</option>{categories.map(item => <option key={item}>{item}</option>)}</select><select className={input} value={clubFilter} onChange={e => setClubFilter(e.target.value)} aria-label="Filter articles by club"><option value="">All clubs</option>{clubs.map(club => <option key={club.id} value={club.slug}>{club.name}</option>)}</select></div>
      {visible.length ? <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{visible.map(article => <article key={article.id} className="overflow-hidden rounded-2xl border border-ink/10 bg-white">{article.coverImageUrl && <Link to={`/newsletter/${article.id}`} aria-label={`Read ${article.title}`}><img className="aspect-video w-full object-cover" src={posterSrc(article.coverImageUrl)} alt={`Cover for ${article.title}`} /></Link>}<div className="p-5 sm:p-6"><p className="font-mono text-xs uppercase text-ink/60">{article.clubName ? `${article.clubName} · ` : ''}{article.category} · {fmt(article.publishedAt)}</p><h2 className="mt-3 text-xl font-bold">{article.title}</h2><p className="mt-2 font-mono text-xs text-ink/60">By {article.authorName}</p><p className="mt-3 text-sm leading-6 text-ink/65">{article.summary}</p><Link className="mt-5 inline-block font-mono text-sm underline" to={`/newsletter/${article.id}`}>Read story</Link></div></article>)}</div>
        : <p className="rounded-2xl bg-white p-8 text-center text-ink/60">{dataLoading ? 'Loading newsletter…' : 'No published articles match your search.'}</p>}
      <section className="mt-12"><h2 className="mb-5 text-2xl font-bold">Announcements</h2>{announcements.length ? <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{announcements.map(item => <article key={item.id} className="rounded-2xl border border-ink/10 bg-white p-5"><p className="font-mono text-xs uppercase text-ink/60">{item.clubName ? `${item.clubName} · ` : ''}{item.category} · {fmt(item.publishedAt)}</p><h3 className="mt-2 text-lg font-bold">{item.title}</h3><p className="mt-2 text-sm leading-6 text-ink/65">{item.description}</p>{item.deadline && <p className="mt-4 text-sm font-semibold">{item.deadline}</p>}{item.to ? (item.to.startsWith('http') ? <a className="mt-4 inline-block text-sm font-semibold text-brand underline" href={item.to} target="_blank" rel="noopener noreferrer">Details</a> : <Link className="mt-4 inline-block text-sm font-semibold text-brand underline" to={item.to}>Details</Link>) : null}</article>)}</div>
          : <p className="rounded-2xl bg-white p-5 text-sm text-ink/60">{dataLoading ? 'Loading announcements…' : 'No announcements have been published yet.'}</p>}</section>
    </div>
  )
}

export function NewsletterArticlePage() {
  const { id } = useParams()
  const { articles, dataLoading } = useStore()
  const article = articles.find(item => item.id === id)
  if (!article) return <div className="mx-auto max-w-3xl px-5 py-16"><Link className="font-mono text-sm underline" to="/newsletter">← Back to newsletter</Link><p className="mt-8 text-center text-ink/60">{dataLoading ? 'Loading story…' : 'This published newsletter story was not found.'}</p></div>
  return <article className="mx-auto w-full max-w-4xl px-4 py-8 sm:px-6 sm:py-14">
    <Link className="font-mono text-sm underline" to="/newsletter">← Back to newsletter</Link>
    {article.coverImageUrl && <img className="mt-6 aspect-[16/9] w-full rounded-2xl bg-ink/5 object-cover" src={posterSrc(article.coverImageUrl)} alt={`Cover for ${article.title}`} />}
    <header className="mt-8 border-b border-ink/10 pb-6">
      <p className="font-mono text-xs uppercase tracking-widest text-ink/55">{article.clubName ? `${article.clubName} · ` : ''}{article.category}</p>
      <h1 className="mt-3 text-4xl font-bold tracking-tight sm:text-5xl">{article.title}</h1>
      {article.summary && <p className="mt-4 max-w-3xl text-lg leading-7 text-ink/70">{article.summary}</p>}
      <p className="mt-5 flex flex-wrap gap-x-4 gap-y-1 font-mono text-xs text-ink/55"><span>By {article.authorName}</span><time dateTime={article.publishedAt}>{new Date(article.publishedAt).toLocaleDateString()}</time></p>
    </header>
    <NewsletterContent content={article.content} className="mt-8 text-base text-ink/85 sm:text-lg" />
  </article>
}
