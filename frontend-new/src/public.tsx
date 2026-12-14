import { useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import {
  ArrowRight, Bookmark, BookmarkCheck, Briefcase, CalendarDays, CheckCircle2, Eye, EyeOff, Info, MapPin,
  Megaphone, Newspaper, ShieldCheck, Sparkles, UserRound, Users,
} from 'lucide-react'
import { useStore, AUDIENCE_LABEL, type LoginAudience } from './store'
import { isLoginEmailAllowed, isUniversityEmail, registerUser, type Announcement, type Article, type Opportunity } from './api'
import type { Ev } from './mock'
import { EventDetails } from './CampusPages'
import UniversityLogo from './UniversityLogo'
import { RecentCard, btn, clubName, fmt, ghost, input, localDate, plural, timeAgo, useLoginLink, ymd } from './ui'
import { postLoginDestination, portalPathForUser } from './portal-routing'

/* ─────────────────────────────── Home: public campus feed ─────────────────────────────── */

type FeedKind = 'event' | 'announcement' | 'article' | 'opportunity'
type FeedItem =
  | { kind: 'event'; key: string; at: string; item: Ev }
  | { kind: 'announcement'; key: string; at: string; item: Announcement }
  | { kind: 'article'; key: string; at: string; item: Article }
  | { kind: 'opportunity'; key: string; at: string; item: Opportunity }

const FILTERS: { id: FeedKind | 'all'; label: string }[] = [
  { id: 'all', label: 'All updates' },
  { id: 'event', label: 'Events' },
  { id: 'announcement', label: 'Announcements' },
  { id: 'article', label: 'Newsletter' },
  { id: 'opportunity', label: 'Opportunities' },
]
const KIND: Record<FeedKind, { label: string; icon: typeof CalendarDays; tone: string }> = {
  event: { label: 'Event', icon: CalendarDays, tone: 'bg-brand/10 text-brand' },
  announcement: { label: 'Announcement', icon: Megaphone, tone: 'bg-amber-100 text-amber-800' },
  article: { label: 'Newsletter', icon: Newspaper, tone: 'bg-emerald-100 text-emerald-800' },
  opportunity: { label: 'Opportunity', icon: Briefcase, tone: 'bg-sky-100 text-sky-800' },
}
const PAGE = 8
const CLUB_TONE: Record<string, string> = { 'ai-connectx': '#fbe0ec', 'ai-foundry': '#dcf3e6', 'ai-builders': '#dcecfb', 'ai-pulse': '#fdf0cc' }

function DateTile({ date }: { date: string }) {
  const d = localDate(date)
  return <span className="date-tile" aria-hidden><b>{d.getDate()}</b>{d.toLocaleString('en-IN', { month: 'short' })}</span>
}

function FeedCard({ entry, onOpenEvent }: { entry: FeedItem; onOpenEvent: (e: Ev) => void }) {
  const { user, savedEventIds, toggleSaveEvent } = useStore()
  const loginLink = useLoginLink()
  const [open, setOpen] = useState(false)
  const meta = KIND[entry.kind]
  const Icon = meta.icon
  let source: string, body: ReactNode, footer: ReactNode = null, title: string, important = false

  if (entry.kind === 'event') {
    const e = entry.item, saved = savedEventIds.includes(e.id)
    title = e.title; source = clubName(e.club)
    body = (
      <div className="mt-3 flex gap-4">
        <div className="min-w-0 flex-1">
          <p className="line-clamp-3 text-[0.95rem] leading-6 text-ink/75">{e.short}</p>
          <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-ink/70">
            <span className="inline-flex items-center gap-1.5"><CalendarDays size={15} aria-hidden />{fmt(e.date)}{e.time ? ` · ${e.time}` : ''}</span>
            <span className="inline-flex items-center gap-1.5"><MapPin size={15} aria-hidden />{e.venue}</span>
          </p>
        </div>
        {e.img && <img src={e.img} alt="" loading="lazy" className="hidden h-24 w-32 shrink-0 rounded-xl object-cover sm:block" />}
      </div>)
    footer = <>
      <button type="button" className={btn} onClick={() => onOpenEvent(e)}>View &amp; register</button>
      {user
        ? <button type="button" className={ghost} onClick={() => void toggleSaveEvent(e.id)} aria-pressed={saved}>{saved ? <BookmarkCheck size={16} aria-hidden /> : <Bookmark size={16} aria-hidden />}{saved ? 'Saved' : 'Save'}</button>
        : <Link className={ghost} {...loginLink}><Bookmark size={16} aria-hidden />Save</Link>}
    </>
  } else if (entry.kind === 'announcement') {
    const a = entry.item
    title = a.title; source = a.clubName || a.category; important = !!a.isImportant
    body = <>
      <p className="mt-2 text-[0.95rem] leading-6 text-ink/75">{a.description}</p>
      {a.deadline && <p className="mt-3 text-sm font-semibold text-ink/80">{a.deadline}</p>}
    </>
    if (a.to) footer = a.to.startsWith('http')
      ? <a className={ghost} href={a.to} target="_blank" rel="noopener noreferrer">Details<ArrowRight size={15} aria-hidden /></a>
      : <Link className={ghost} to={a.to}>Details<ArrowRight size={15} aria-hidden /></Link>
  } else if (entry.kind === 'article') {
    const a = entry.item
    title = a.title; source = a.category
    body = <>
      <p className="mt-2 text-[0.95rem] leading-6 text-ink/75">{a.summary}</p>
      {open && <div className="mt-4 whitespace-pre-wrap border-l-2 border-brand/40 pl-4 text-[0.95rem] leading-7 text-ink/80">{a.content}</div>}
    </>
    footer = <button type="button" className={ghost} aria-expanded={open} onClick={() => setOpen(v => !v)}>{open ? 'Show less' : 'Read story'}</button>
  } else {
    const o = entry.item
    title = o.title; source = o.organization
    body = <>
      <p className="mt-2 text-[0.95rem] leading-6 text-ink/75">{o.description}</p>
      <p className="mt-3 text-sm text-ink/70">{o.category} · Deadline: <strong className="font-semibold text-ink/85">{o.deadline ? fmt(o.deadline) : 'Rolling'}</strong></p>
    </>
    if (o.applyUrl) footer = <a className={ghost} href={o.applyUrl} target="_blank" rel="noopener noreferrer">Apply<ArrowRight size={15} aria-hidden /></a>
  }

  return (
    <article className="feed-card">
      <header className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink/65">
        <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-semibold ${meta.tone}`}><Icon size={13} aria-hidden />{meta.label}</span>
        {important && <span className="rounded-full bg-red-50 px-2.5 py-1 font-semibold text-red-700">Important</span>}
        <span className="font-semibold text-ink/80">{source}</span>
        <span aria-hidden>·</span><span>{timeAgo(entry.at)}</span>
      </header>
      <h3 className="mt-3 text-xl font-bold leading-snug">{title}</h3>
      {body}
      {footer && <div className="mt-5 flex flex-wrap gap-2.5">{footer}</div>}
    </article>)
}

function SideCard({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="side-card">
      <div className="mb-3 flex items-center justify-between gap-3"><h2 className="text-base font-bold">{title}</h2>{action}</div>
      {children}
    </section>)
}

export function Home() {
  const { events, clubs, articles, announcements, opportunities, user, unreadNotifications, dataLoading, dataError, reload } = useStore()
  const registerLink = useLoginLink('register')
  const loginLink = useLoginLink()
  const [filter, setFilter] = useState<FeedKind | 'all'>('all')
  const [shown, setShown] = useState(PAGE)
  const [openEvent, setOpenEvent] = useState<Ev | null>(null)
  const today = ymd(new Date())

  const published = useMemo(() => events.filter(e => e.status === 'published' && !!e.date), [events])
  const upcoming = useMemo(() => published.filter(e => e.date >= today).sort((a, b) => a.date.localeCompare(b.date)), [published, today])
  const recent = useMemo(() => published.filter(e => e.date < today).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 3), [published, today])
  const closingSoon = useMemo(() => opportunities.filter(o => !o.deadline || o.deadline.slice(0, 10) >= today).sort((a, b) => (a.deadline || '9999').localeCompare(b.deadline || '9999')).slice(0, 3), [opportunities, today])

  const feed = useMemo<FeedItem[]>(() => {
    const items: FeedItem[] = [
      ...upcoming.map(e => ({ kind: 'event' as const, key: `e${e.id}`, at: e.history?.[e.history.length - 1]?.createdAt || e.date, item: e })),
      ...announcements.map(a => ({ kind: 'announcement' as const, key: `a${a.id}`, at: a.publishedAt, item: a })),
      ...articles.map(a => ({ kind: 'article' as const, key: `n${a.id}`, at: a.publishedAt, item: a })),
      ...opportunities.map(o => ({ kind: 'opportunity' as const, key: `o${o.id}`, at: o.createdAt, item: o })),
    ]
    const pinned = (f: FeedItem) => (f.kind === 'announcement' && f.item.isImportant ? 1 : 0)
    return items.sort((a, b) => pinned(b) - pinned(a) || String(b.at).localeCompare(String(a.at)))
  }, [upcoming, announcements, articles, opportunities])
  const visible = feed.filter(f => filter === 'all' || f.kind === filter)
  const next = upcoming[0]
  const portal = portalPathForUser(user)

  return (<>
    {dataError && <div role="alert" className="mx-auto mt-4 flex max-w-6xl flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-5 py-3 text-sm text-amber-900"><span>We couldn't load the latest campus updates. Please try again in a moment.</span><button type="button" disabled={dataLoading} className="font-semibold underline underline-offset-2 disabled:opacity-50" onClick={() => void reload()}>{dataLoading ? 'Retrying…' : 'Try again'}</button></div>}

    {/* Hero */}
    <section className="mx-auto max-w-6xl px-5 pt-6 sm:pt-8" aria-labelledby="home-title">
      <div className="hero">
        <img src="/universal-ai-university-campus.png" alt="" className="hero-img" />
        <div className="hero-shade" />
        <div className="relative grid gap-8 p-7 sm:p-10 lg:grid-cols-[1.35fr_1fr] lg:items-end lg:p-12">
          <div className="text-white">
            <p className="text-sm font-semibold tracking-wide text-white/85">Universal Ai University · Ai Centre of Excellence</p>
            <h1 id="home-title" className="mt-3 text-4xl font-bold leading-[1.05] sm:text-5xl">Everything happening on campus, in one feed.</h1>
            <p className="mt-4 max-w-xl text-base text-white/85 sm:text-lg">Events, club news, announcements and opportunities from AiCoE and its student clubs.</p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link to="/events" className="hero-btn-primary">Browse events<ArrowRight size={17} aria-hidden /></Link>
              <Link to="/clubs" className="hero-btn-secondary">Explore clubs</Link>
            </div>
          </div>
          {next && (
            <button type="button" onClick={() => setOpenEvent(next)} className="next-card" aria-label={`Next event: ${next.title}, view details`}>
              <span className="text-xs font-semibold uppercase tracking-wider text-brand">Next up</span>
              <span className="mt-3 flex items-start gap-4">
                <DateTile date={next.date} />
                <span className="min-w-0 text-left">
                  <span className="block text-lg font-bold leading-snug text-ink">{next.title}</span>
                  <span className="mt-1 block text-sm text-ink/70">{clubName(next.club)} · {next.venue}</span>
                </span>
              </span>
              <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-brand">View details<ArrowRight size={15} aria-hidden /></span>
            </button>
          )}
        </div>
      </div>
    </section>

    {/* Feed + sidebar */}
    <div className="mx-auto grid max-w-6xl gap-8 px-5 py-10 lg:grid-cols-[minmax(0,1fr)_340px]">
      <section aria-labelledby="feed-title">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="feed-title" className="text-2xl font-bold sm:text-3xl">Latest from campus</h2>
            <p className="mt-1 text-sm text-ink/65">New posts from AiCoE and the student clubs.</p>
          </div>
        </div>
        <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="Filter the feed">
          {FILTERS.map(f => {
            const count = f.id === 'all' ? feed.length : feed.filter(x => x.kind === f.id).length
            return <button key={f.id} type="button" aria-pressed={filter === f.id} className="filter-chip" onClick={() => { setFilter(f.id); setShown(PAGE) }}>{f.label}<span className="filter-count">{count}</span></button>
          })}
        </div>
        <div className="mt-6 space-y-4">
          {visible.length
            ? visible.slice(0, shown).map(entry => <FeedCard key={entry.key} entry={entry} onOpenEvent={setOpenEvent} />)
            : <p className="rounded-2xl border border-dashed border-ink/20 bg-white p-10 text-center text-ink/65">{dataLoading ? 'Loading the campus feed…' : 'Nothing here yet. Check back soon.'}</p>}
        </div>
        {visible.length > shown && <div className="mt-6 text-center"><button type="button" className={ghost} onClick={() => setShown(n => n + PAGE)}>Show more updates</button></div>}
      </section>

      <aside className="space-y-5 lg:sticky lg:top-28 lg:self-start" aria-label="Campus at a glance">
        {!user ? (
          <section className="side-card side-card-brand">
            <Sparkles size={20} aria-hidden />
            <h2 className="mt-3 text-lg font-bold">Join Campus Connect</h2>
            <p className="mt-1.5 text-sm text-white/85">Sign up with your university email to register for events, join clubs and get notified about what matters to you.</p>
            <div className="mt-4 flex flex-wrap gap-2.5">
              <Link className="hero-btn-primary !py-2 text-sm" {...registerLink}>Sign up</Link>
              <Link className="hero-btn-secondary !py-2 text-sm" {...loginLink}>Log in</Link>
            </div>
          </section>
        ) : (
          <section className="side-card">
            <p className="text-sm text-ink/65">Signed in as</p>
            <p className="text-lg font-bold">{user.name}</p>
            <div className="mt-4 flex flex-wrap gap-2.5">
              <Link className={btn} to={portal ?? '/portal-unavailable'}>{user.role === 'guest' ? 'Student portal' : user.role === 'club_admin' ? 'Club dashboard' : 'Admin dashboard'}</Link>
              {user.role === 'guest' && unreadNotifications > 0 && <Link className={ghost} to="/student#notifications">{plural(unreadNotifications, 'new notification')}</Link>}
            </div>
          </section>
        )}

        <SideCard title="Upcoming events" action={<Link className="text-sm font-semibold text-brand hover:underline" to="/calendar">Calendar</Link>}>
          {upcoming.length ? <ul className="divide-y divide-ink/10">{upcoming.slice(0, 5).map(e => (
            <li key={e.id}><button type="button" className="flex w-full items-center gap-3 py-2.5 text-left hover:text-brand" onClick={() => setOpenEvent(e)}>
              <DateTile date={e.date} />
              <span className="min-w-0"><span className="block truncate font-semibold">{e.title}</span><span className="block truncate text-xs text-ink/65">{clubName(e.club)} · {e.venue}</span></span>
            </button></li>))}</ul>
            : <p className="text-sm text-ink/65">{dataLoading ? 'Loading…' : 'No upcoming events yet.'}</p>}
        </SideCard>

        <SideCard title="Student clubs" action={<Link className="text-sm font-semibold text-brand hover:underline" to="/clubs">View all</Link>}>
          <ul className="space-y-2">{clubs.map(c => (
            <li key={c.slug}><Link to="/clubs" className="flex items-center gap-3 rounded-xl p-2 hover:bg-slate-50">
              <span className="club-avatar" style={{ background: CLUB_TONE[c.slug] }} aria-hidden>{c.name.replace(/^AI\.?\s*/i, '').slice(0, 1).toUpperCase() || 'C'}</span>
              <span className="min-w-0"><span className="block font-semibold">{c.name}</span><span className="block text-xs text-ink/65">{plural(c.memberCount, 'member')}{c.membershipStatus === 'approved' ? ' · You are a member' : ''}</span></span>
            </Link></li>))}</ul>
        </SideCard>

        {closingSoon.length > 0 && <SideCard title="Closing soon" action={<Link className="text-sm font-semibold text-brand hover:underline" to="/opportunities">All</Link>}>
          <ul className="space-y-3">{closingSoon.map(o => (
            <li key={o.id} className="text-sm"><p className="font-semibold">{o.title}</p><p className="text-xs text-ink/65">{o.organization} · {o.deadline ? `Apply by ${fmt(o.deadline)}` : 'Rolling'}</p></li>))}</ul>
        </SideCard>}
      </aside>
    </div>

    {recent.length > 0 && (
      <section className="mx-auto max-w-6xl px-5 pb-16" aria-labelledby="recent-title">
        <div className="mb-5 flex items-end justify-between gap-3">
          <div><h2 id="recent-title" className="text-2xl font-bold sm:text-3xl">Recent events</h2><p className="mt-1 text-sm text-ink/65">Highlights from the last few weeks.</p></div>
          <Link className="text-sm font-semibold text-brand hover:underline" to="/events">All events</Link>
        </div>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{recent.map(e => <RecentCard key={e.id} e={e} onOpen={setOpenEvent} />)}</div>
      </section>
    )}

    {openEvent && <EventDetails event={openEvent} onClose={() => setOpenEvent(null)} />}
  </>)
}

/* ───────────────────────────── Login & sign-up with three roles ───────────────────────────── */

const AUDIENCES: { id: LoginAudience; icon: typeof UserRound; blurb: string }[] = [
  { id: 'student', icon: UserRound, blurb: 'Register for events and join clubs' },
  { id: 'club', icon: Users, blurb: 'Submit and manage club events' },
  { id: 'admin', icon: ShieldCheck, blurb: 'Review, publish and manage' },
]

function PasswordField({ id, label, value, onChange, autoComplete, minLength }: { id: string; label: string; value: string; onChange: (v: string) => void; autoComplete: string; minLength?: number }) {
  const [show, setShow] = useState(false)
  return (
    <div>
      <label className="auth-label" htmlFor={id}>{label}</label>
      <div className="relative">
        <input id={id} type={show ? 'text' : 'password'} className={`${input} pr-11`} value={value} onChange={e => onChange(e.target.value)} autoComplete={autoComplete} minLength={minLength} maxLength={128} required />
        <button type="button" className="absolute right-1.5 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-md text-ink/60 hover:bg-ink/5 hover:text-ink" onClick={() => setShow(v => !v)} aria-label={show ? 'Hide password' : 'Show password'}>{show ? <EyeOff size={17} /> : <Eye size={17} />}</button>
      </div>
    </div>)
}

function AuthPage({ mode }: { mode: 'login' | 'register' }) {
  const { login, user, authReady, authError } = useStore()
  const nav = useNavigate()
  const loc = useLocation()
  const [params, setParams] = useSearchParams()
  const from = (loc.state as { from?: { pathname?: string; search?: string; hash?: string } } | null)?.from
  const audienceParam = params.get('role')
  const audience: LoginAudience = audienceParam === 'club' || audienceParam === 'admin' ? audienceParam : 'student'
  const setAudience = (a: LoginAudience) => { setErr(''); setParams(a === 'student' ? {} : { role: a }, { replace: true, state: loc.state }) }

  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [err, setErr] = useState('')
  const [loading, setLoading] = useState(false)
  const [created, setCreated] = useState(false)

  if (!authReady) return <p className="px-5 py-20 text-center">Checking your session…</p>
  if (user && !created) return <Navigate to={postLoginDestination(user, from)} replace />

  const label = AUDIENCE_LABEL[audience]
  const switchTo = (m: 'login' | 'register') => ({ pathname: m === 'login' ? '/login' : '/register', search: audience === 'student' ? '' : `?role=${audience}` })

  const submitLogin = async (ev: FormEvent) => {
    ev.preventDefault()
    setErr('')
    if (!isLoginEmailAllowed(email)) { setErr('Use your official Universal Ai University email address (@universalai.in).'); return }
    setLoading(true)
    try {
      const signedIn = await login(email.trim(), password, audience)
      nav(postLoginDestination(signedIn, from), { replace: true })
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Login failed. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const submitRegister = async (ev: FormEvent) => {
    ev.preventDefault()
    setErr('')
    if (!name.trim() || name.trim().length > 120) { setErr('Enter your full name (up to 120 characters).'); return }
    if (!isUniversityEmail(email)) { setErr('Use your official Universal Ai University email address (@universalai.in).'); return }
    if (password.length < 8 || password.length > 128) { setErr('Choose a password of 8 to 128 characters.'); return }
    if (password !== confirm) { setErr('The two passwords do not match.'); return }
    setLoading(true)
    try {
      await registerUser(name.trim(), email.trim(), password)
      if (audience === 'student') {
        const signedIn = await login(email.trim(), password, 'student')
        nav(postLoginDestination(signedIn, from), { replace: true })
      } else {
        setCreated(true)
      }
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Registration failed. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  let content: ReactNode
  if (mode === 'register' && audience === 'admin') {
    content = (
      <div className="auth-note">
        <Info size={18} aria-hidden className="mt-0.5 shrink-0 text-brand" />
        <div>
          <p className="font-semibold">Admin accounts are not created here</p>
          <p className="mt-1 text-sm text-ink/70">Admin access is set up for AiCoE staff by the Super Admin. If you already have an admin account, log in instead.</p>
          <Link className={`${btn} mt-4`} to={switchTo('login')} state={loc.state}>Go to admin log in</Link>
        </div>
      </div>)
  } else if (created) {
    content = (
      <div className="auth-note">
        <CheckCircle2 size={18} aria-hidden className="mt-0.5 shrink-0 text-emerald-700" />
        <div role="status">
          <p className="font-semibold">Account created</p>
          <p className="mt-1 text-sm text-ink/70">Ask the AiCoE Super Admin to assign you as President or Vice President of your club. Until then you can log in with student access.</p>
          <Link className={`${btn} mt-4`} to={{ pathname: '/login' }} state={loc.state}>Continue to log in</Link>
        </div>
      </div>)
  } else if (mode === 'login') {
    content = (
      <form onSubmit={submitLogin} className="space-y-4" noValidate>
        <div>
          <label className="auth-label" htmlFor="em">University email</label>
          <input id="em" type="email" className={input} value={email} onChange={e => setEmail(e.target.value)} placeholder="name@universalai.in" autoComplete="email" required />
        </div>
        <PasswordField id="pw" label="Password" value={password} onChange={setPassword} autoComplete="current-password" />
        {(err || authError) && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{err || authError}</p>}
        <button type="submit" disabled={loading} className={`${btn} w-full py-3`}>{loading ? 'Logging in…' : `Log in as ${label}`}</button>
      </form>)
  } else {
    content = (
      <form onSubmit={submitRegister} className="space-y-4" noValidate>
        {audience === 'club' && (
          <div className="auth-note text-sm">
            <Info size={18} aria-hidden className="mt-0.5 shrink-0 text-brand" />
            <p className="text-ink/75">Club representative roles are assigned by the AiCoE Super Admin. Create your account here, then ask for your club role to be assigned.</p>
          </div>)}
        <div>
          <label className="auth-label" htmlFor="rn">Full name</label>
          <input id="rn" className={input} value={name} onChange={e => setName(e.target.value)} maxLength={120} autoComplete="name" required />
        </div>
        <div>
          <label className="auth-label" htmlFor="re">University email</label>
          <input id="re" type="email" className={input} value={email} onChange={e => setEmail(e.target.value)} placeholder="name@universalai.in" autoComplete="email" required />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <PasswordField id="rp" label="Password" value={password} onChange={setPassword} autoComplete="new-password" minLength={8} />
          <PasswordField id="rc" label="Confirm password" value={confirm} onChange={setConfirm} autoComplete="new-password" minLength={8} />
        </div>
        <p className="text-xs text-ink/60">At least 8 characters.</p>
        {err && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{err}</p>}
        <button type="submit" disabled={loading} className={`${btn} w-full py-3`}>{loading ? 'Creating account…' : 'Create account'}</button>
      </form>)
  }

  return (
    <div className="mx-auto max-w-6xl px-5 py-8 sm:py-12">
      <div className="auth-shell">
        <div className="auth-aside">
          <img src="/universal-ai-university-campus.png" alt="" className="hero-img" />
          <div className="hero-shade" />
          <div className="relative flex h-full flex-col p-8 text-white lg:p-10">
            <div className="flex items-center gap-3">
              <span className="rounded-xl bg-white px-3 py-2"><UniversityLogo className="h-8 w-auto" /></span>
              <img src="/aicoe-logo-circle.png" alt="AiCoE" className="h-12 w-12 rounded-full bg-white object-cover p-0.5" />
            </div>
            <div className="mt-auto pt-16">
              <h2 className="text-3xl font-bold leading-tight">Your campus, in one place.</h2>
              <ul className="mt-5 space-y-2.5 text-sm text-white/90">
                {['Register for workshops, talks and hackathons', 'Join student clubs and follow their updates', 'Get notified about deadlines and opportunities'].map(t =>
                  <li key={t} className="flex items-start gap-2.5"><CheckCircle2 size={17} aria-hidden className="mt-0.5 shrink-0 text-emerald-300" />{t}</li>)}
              </ul>
            </div>
          </div>
        </div>

        <div className="p-6 sm:p-10">
          <div className="auth-tabs" role="tablist" aria-label="Log in or sign up">
            <Link role="tab" aria-selected={mode === 'login'} to={switchTo('login')} state={loc.state} className="auth-tab">Log in</Link>
            <Link role="tab" aria-selected={mode === 'register'} to={switchTo('register')} state={loc.state} className="auth-tab">Sign up</Link>
          </div>
          <h1 className="mt-7 text-3xl font-bold">{mode === 'login' ? 'Welcome back' : 'Create your account'}</h1>
          <p className="mt-1.5 text-sm text-ink/65">{mode === 'login' ? 'Choose how you are signing in.' : 'Choose the type of account you need.'}</p>

          <fieldset className="mt-5">
            <legend className="sr-only">I am a</legend>
            <div className="grid gap-2.5 sm:grid-cols-3">
              {AUDIENCES.map(a => {
                const Icon = a.icon
                return (
                  <label key={a.id} className="role-card" data-on={audience === a.id}>
                    <input type="radio" name="audience" className="sr-only" checked={audience === a.id} onChange={() => setAudience(a.id)} />
                    <Icon size={19} aria-hidden />
                    <span className="mt-2 block text-sm font-bold">{AUDIENCE_LABEL[a.id]}</span>
                    <span className="mt-0.5 block text-xs text-ink/60">{a.blurb}</span>
                  </label>)
              })}
            </div>
          </fieldset>

          <div className="mt-6">{content}</div>

          <p className="mt-6 text-sm text-ink/65">
            {mode === 'login'
              ? audience === 'admin' ? 'Admin accounts are issued by AiCoE.' : <>New to Campus Connect? <Link className="font-semibold text-brand hover:underline" to={switchTo('register')} state={loc.state}>Create an account</Link></>
              : <>Already have an account? <Link className="font-semibold text-brand hover:underline" to={switchTo('login')} state={loc.state}>Log in</Link></>}
          </p>
          <p className="mt-2 text-sm"><Link to="/" className="text-ink/65 hover:text-brand">← Back to the campus feed</Link></p>
        </div>
      </div>
    </div>)
}

export const Login = () => <AuthPage mode="login" />
export const Register = () => <AuthPage mode="register" />
