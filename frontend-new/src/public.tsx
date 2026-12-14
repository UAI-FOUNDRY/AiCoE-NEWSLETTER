import { useState, useEffect, FormEvent } from 'react'
import { ArrowRight, Phone, UserRound } from 'lucide-react'
import Stats from './Stats'
import { Link, useNavigate, useLocation, Navigate } from 'react-router-dom'
import { useStore } from './store'
import { isLoginEmailAllowed, isUniversityEmail, registerUser } from './api'
import { CATEGORIES, type Ev } from './mock'
import HeroPhotoStack from './HeroPhotoStack'
import HeroLogoBadge from './HeroLogoBadge'
import Socials from './Socials'
import Calendar from './Calendar'
import { Badge, EventCard, Split, Highlight, ClubIntro, btn, ghost, input, clubName, ymd, localDate } from './ui'
import RecentStack from './RecentStack'
import { useCursorReveal } from './CursorReveal'
import UniversityLogo from './UniversityLogo'
import { portalPathForUser, postLoginDestination } from './portal-routing'

const STATEMENT = 'Four student clubs. One newsletter. *Every* *event* reviewed before it goes public, so what you see is always *worth* *showing* *up* *for.*'
function EventModal({ e, onClose }: { e: Ev | null; onClose: () => void }) {
  const { clubs, user, register } = useStore()
  const [registrationMessage, setRegistrationMessage] = useState('')
  const [registrationError, setRegistrationError] = useState('')
  const [registering, setRegistering] = useState(false)
  useEffect(() => {
    if (!e) return
    const key = (ev: KeyboardEvent) => ev.key === 'Escape' && onClose(), prev = document.body.style.overflow
    addEventListener('keydown', key); document.body.style.overflow = 'hidden'
    setRegistrationMessage('')
    setRegistrationError('')
    return () => { removeEventListener('keydown', key); document.body.style.overflow = prev }
  }, [e, onClose])
  if (!e) return null
  const d = localDate(e.date), club = clubs.find(c => c.slug === e.club)
  const handleRegister = async () => {
    setRegistrationError('')
    setRegistrationMessage('')
    setRegistering(true)
    try {
      const result = await register(e.id)
      setRegistrationMessage(result.alreadyRegistered ? 'You are already registered for this event.' : 'Your registration has been saved.')
    } catch (error) {
      setRegistrationError(error instanceof Error ? error.message : 'Registration failed. Please try again.')
    } finally {
      setRegistering(false)
    }
  }
  return (<div className="modal-back" data-lenis-prevent onClick={onClose}>
    <div role="dialog" aria-modal="true" aria-label={e.title} className="modal" onClick={ev => ev.stopPropagation()}>
      {e.img && <div className="modal-img" style={{ backgroundImage: `url(${e.img})` }} aria-hidden />}
      <div className="flex items-center justify-between gap-2"><span className="chip">{e.category}</span><button autoFocus type="button" className="modal-x" onClick={onClose} aria-label="Close">×</button></div>
      <div className="ecard-date"><b>{String(d.getDate()).padStart(2, '0')}</b><span>{d.toLocaleString('en', { month: 'short' }).toUpperCase()}<br />{d.getFullYear()}</span></div>
      <h3 className="mt-5 text-4xl font-bold leading-[.95] tracking-tighter">{e.title}</h3>
      <p className="mt-2 text-sm font-medium text-ink/60">{clubName(e.club)} · {e.venue}</p>
      <div className="mt-3"><Badge s={e.status} /></div>
      <p className="mt-5 text-lg leading-snug text-ink/80">{e.short}</p>
      {e.expectedParticipants != null && e.expectedParticipants > 0 && (
        <p className="mt-3 font-mono text-xs text-ink/60">
          Capacity: {e.registrationCount ?? 0} / {e.expectedParticipants} registered
        </p>
      )}
      {club && <div className="club-contact" aria-label={`${club.name} contact details`}>
        <p className="text-xs font-semibold tracking-widest text-ink/55">ORGANISED BY</p>
        <p className="mt-1 text-xl font-bold tracking-tight">{club.name}</p>
        <dl className="mt-3 space-y-2 text-sm">
          {club.president && <div className="flex items-center gap-3"><UserRound size={16} aria-hidden className="shrink-0 text-ink/55" /><dt className="sr-only">President</dt><dd><span className="text-ink/55">President: </span><b>{club.president}</b></dd></div>}
          {club.phone && <div className="flex items-center gap-3"><Phone size={16} aria-hidden className="shrink-0 text-ink/55" /><dt className="sr-only">Phone</dt><dd><span className="text-ink/55">Phone: </span><a className="font-bold tracking-normal tabular-nums underline decoration-ink/30 underline-offset-2 hover:decoration-ink" href={`tel:${club.phone.replace(/[^+\d]/g, '')}`}>{club.phone}</a></dd></div>}
        </dl></div>}
      {(() => {
        const isFull = e.expectedParticipants != null && e.expectedParticipants > 0 && (e.registrationCount ?? 0) >= e.expectedParticipants
        if (!user) return <Link className={`${btn} mt-7`} to="/login" state={{ from: '/' }}>Log in to register</Link>
        return (
          <button type="button" className={`${btn} mt-7`} disabled={registering || !!registrationMessage || isFull} onClick={handleRegister}>
            {registering ? 'Registering…' : registrationMessage ? 'Registered' : isFull ? 'Event full' : 'Register for event'}
          </button>
        )
      })()}
      {e.regUrl && <a className="mt-4 block font-mono text-xs underline" href={e.regUrl} target="_blank" rel="noopener noreferrer">Open the event organizer's registration page</a>}
      {registrationMessage && <p role="status" className="mt-3 text-sm text-emerald-800">{registrationMessage}</p>}
      {registrationError && <p role="alert" className="mt-3 text-sm text-red-700">{registrationError}</p>}
    </div></div>)
}
export function Home() {
  const { events, clubs, articles, announcements, user, dataLoading, dataError, reload } = useStore(), loc = useLocation(), fromState = (loc.state as { club?: string } | null)?.club
  const today = ymd(new Date())
  const pub = events.filter(e => e.status === 'published' && !!e.date).sort((a, b) => a.date.localeCompare(b.date))
  const upcoming = pub.filter(e => e.date >= today), recent = pub.filter(e => e.date < today).reverse()
  const [club, setClub] = useState(fromState ?? ''), [open, setOpen] = useState<Ev | null>(null)
  const [q, setQ] = useState(''), [fc, setFc] = useState(''), [cat, setCat] = useState('')
  const shown = upcoming.filter(e => (!fc || e.club === fc) && (!cat || e.category === cat) && (e.title + e.short + clubName(e.club)).toLowerCase().includes(q.toLowerCase()))
  useEffect(() => {
    if (fromState && clubs.some(item => item.slug === fromState)) setClub(fromState)
    else if (!clubs.some(item => item.slug === club) && clubs[0]) setClub(clubs[0].slug)
  }, [fromState, loc.key, clubs, club])
  const cur = clubs.find(c => c.slug === club), mine = [...upcoming, ...recent].filter(e => e.club === club)
  const portal = portalPathForUser(user)
  const campusActionLink = user?.role === 'club_admin'
    ? (portal ? `${portal}/new` : '/portal-unavailable')
    : user && user.role !== 'guest'
      ? portal ?? '/portal-unavailable'
      : user?.role === 'guest' ? '/student' : '#events'
  const campusActionLabel = user?.role === 'club_admin' ? 'Create an event' : user && user.role !== 'guest' ? 'Review events' : user?.role === 'guest' ? 'Open Student Portal' : 'Explore campus'
  const reveal = useCursorReveal() // hovering a club tab previews that club's most recent event photo/video
  const latestOf = (slug: string) => recent.find(ev => ev.club === slug && (ev.img || ev.video))
  return (<>
    {dataError && <div role="alert" className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-3 text-sm text-red-800"><span>{dataError}</span><button type="button" disabled={dataLoading} className="font-semibold underline underline-offset-2 disabled:opacity-50" onClick={() => void reload()}>{dataLoading ? 'Retrying…' : 'Retry'}</button></div>}
    <section className="mx-auto max-w-6xl px-5 pt-8 sm:pt-10">
      <div className="relative isolate flex min-h-[250px] items-end overflow-hidden rounded-3xl bg-ink shadow-xl sm:min-h-[300px] lg:min-h-[340px]" aria-labelledby="campus-hero-title">
        <img
          src="/universal-ai-university-campus.png"
          alt="Universal AI University campus surrounded by green hills"
          className="absolute inset-0 -z-10 h-full w-full object-cover object-center"
        />
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-ink/80 via-ink/45 to-ink/10" />
        <div className="max-w-2xl p-6 text-white sm:p-10 lg:p-12">
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-white/75">Universal AI University</p>
          <h1 id="campus-hero-title" className="mt-3 text-4xl font-bold leading-tight tracking-tight sm:text-5xl">Welcome to Universal AI University</h1>
          <p className="mt-4 max-w-xl text-base text-white/85 sm:text-lg">Your campus, your community, your opportunities.</p>
        </div>
      </div>
    </section>
    <section className="home-hero overflow-hidden">
      <div aria-hidden className="hero-ghost pointer-events-none absolute -bottom-[3vw] left-[12vw] select-none text-[24vw] font-bold leading-none tracking-tighter text-ink/[.05]">aicoe</div>
      <div className="mx-auto grid max-w-6xl items-center relative z-10 gap-8 px-5 pb-24 pt-16 md:grid-cols-[1.1fr_1fr]">
        <div className="text-ink flex flex-col items-start">
          {/* Logo placed on the left side right above the heading */}
          <div className="mb-4">
            <HeroLogoBadge />
          </div>
          <div className="mb-3 flex items-center gap-3">
            <span className="font-mono text-xs tracking-widest text-ink/70">ARTIFICIAL INTELLIGENCE CENTRE OF EXCELLENCE</span>
          </div>
          <h1 className="text-6xl font-black leading-[.86] tracking-tighter sm:text-8xl"><span className="block"><span className="rise wob inline-block" style={{ animationDelay: '.1s' }}>AICOE</span></span><span className="block"><span className="rise wob inline-block" style={{ animationDelay: '.25s' }}>Campus</span></span><span className="block"><span className="rise wob inline-block" style={{ animationDelay: '.4s' }}>Connect</span></span></h1>
          <p className="mt-8 max-w-md text-xl text-ink">Discover what's happening at AICOE. Events, workshops and hackathons from four student clubs.</p>
          <div className="mt-7 flex flex-wrap gap-3"><Link data-magnetic className={btn} to={{ pathname: '/', hash: '#recent' }}>Recent events</Link><Link data-magnetic className={`${ghost} text-ink`} to={{ pathname: '/', hash: '#events' }}>Upcoming</Link></div>
        </div>
        {/* Hero-right: layered recent-event photo cards */}
        <div className="hero-right flex flex-col items-center gap-6 md:items-end">
          {recent.length ? <HeroPhotoStack events={recent} onOpen={setOpen} />
            : <div className="hps-wrap hps-empty"><p className="font-mono text-xs tracking-widest text-ink/55">RECENT EVENTS</p><p className="mt-3 text-2xl font-bold">No event photos yet</p><p className="mt-2 max-w-xs text-sm text-ink/60">Published event highlights will appear here.</p></div>}
          <Link data-magnetic to={campusActionLink} className="group flex items-center gap-3 font-medium"><span className="grid h-14 w-14 place-items-center rounded-full bg-ink text-white transition duration-300 group-hover:-rotate-45 group-hover:scale-110"><ArrowRight size={20} /></span>{campusActionLabel}</Link>
        </div>
      </div></section>

    {/* ── Full-bleed Recent Events stack ── right after the hero so it's the first thing you scroll into */}
    {recent.length > 0 && (
      <section id="recent" className="rs-hero-section scroll-mt-20">
        <div className="rs-hero-header">
          <p className="font-mono text-xs tracking-widest text-ink/55">03 — RECENT EVENTS</p>
          <h2 data-scrub className="mt-3 text-5xl font-bold leading-[.95] tracking-tighter sm:text-6xl"><Split text="What just happened" /></h2>
        </div>
        <RecentStack events={recent} onOpen={setOpen} />
      </section>
    )}

    <div className="mx-auto max-w-6xl space-y-20 px-5 pb-20">
      <Stats />
      <section aria-labelledby="campus-updates-title">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="font-mono text-xs uppercase tracking-widest text-ink/55">Campus updates</p>
            <h2 id="campus-updates-title" className="mt-2 text-4xl font-bold tracking-tight sm:text-5xl">Stories and opportunities</h2>
          </div>
          <Link className="font-mono text-sm underline" to="/newsletter">View newsletter</Link>
        </div>
        <div className="grid gap-8 lg:grid-cols-2">
          <section aria-labelledby="home-announcements-title">
            <h3 id="home-announcements-title" className="mb-4 text-2xl font-bold">Announcements</h3>
            {announcements.length ? <ul className="space-y-3">{announcements.slice(0, 3).map(item => <li key={item.id} className="rounded-xl border border-ink/10 bg-white/75 p-5">
              <p className="font-mono text-xs uppercase text-ink/50">{item.category}</p>
              <h4 className="mt-2 font-semibold">{item.title}</h4>
              <p className="mt-2 text-sm leading-6 text-ink/65">{item.description}</p>
              {item.deadline && <p className="mt-3 text-xs font-semibold text-ink/60">{item.deadline}</p>}
            </li>)}</ul>
              : <p className="rounded-xl bg-white/75 p-5 text-sm text-ink/60">{dataLoading ? 'Loading announcements…' : 'No published announcements are available yet.'}</p>}
          </section>
          <section aria-labelledby="home-newsletter-title">
            <h3 id="home-newsletter-title" className="mb-4 text-2xl font-bold">Newsletter highlights</h3>
            {articles.length ? <ul className="space-y-3">{articles.slice(0, 3).map(article => <li key={article.id} className="rounded-xl border border-ink/10 bg-white/75 p-5">
              <p className="font-mono text-xs uppercase text-ink/50">{article.category} · {new Date(article.publishedAt).toLocaleDateString()}</p>
              <h4 className="mt-2 font-semibold">{article.title}</h4>
              <p className="mt-2 text-sm leading-6 text-ink/65">{article.summary}</p>
            </li>)}</ul>
              : <p className="rounded-xl bg-white/75 p-5 text-sm text-ink/60">{dataLoading ? 'Loading newsletter…' : 'No published newsletter stories are available yet.'}</p>}
          </section>
        </div>
      </section>
      <section className="py-6 text-center"><p className="mb-6 text-xs font-semibold tracking-widest text-ink/55">02 — THE IDEA</p>
        <p data-scrub data-range=".95" className="statement" style={{ '--n': STATEMENT.split(' ').length } as React.CSSProperties}><Highlight text={STATEMENT} /></p></section>
      <section id="events" className="scroll-mt-28"><h2 data-scrub className="mb-8 text-5xl font-bold leading-[.95] tracking-tighter sm:text-6xl"><Split text="Upcoming events" /></h2>
        <div className="mb-8 grid gap-3 sm:grid-cols-[1.4fr_1fr_1fr]">
          <input aria-label="Search events" className={input} placeholder="Search events" value={q} onChange={e => setQ(e.target.value)} />
          <select aria-label="Club" className={input} value={fc} onChange={e => setFc(e.target.value)}><option value="">All clubs</option>{clubs.map(c => <option key={c.slug} value={c.slug}>{c.name}</option>)}</select>
          <select aria-label="Category" className={input} value={cat} onChange={e => setCat(e.target.value)}><option value="">All categories</option>{CATEGORIES.map(c => <option key={c}>{c}</option>)}</select></div>
        {shown.length ? <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{shown.map(e => <EventCard key={e.id} e={e} onOpen={setOpen} />)}</div> : <p className="py-6 text-ink/60">{dataLoading ? 'Loading published events…' : 'No events match. Try clearing a filter.'}</p>}</section>
      <section id="calendar" className="scroll-mt-28"><h2 data-scrub className="mb-8 text-5xl font-bold leading-[.95] tracking-tighter sm:text-6xl"><Split text="Event calendar" /></h2>
        <Calendar events={pub} clubs={clubs} onOpen={setOpen} /></section>
      <section id="clubs" className="scroll-mt-28"><h2 data-scrub className="mb-8 text-5xl font-bold leading-[.95] tracking-tighter sm:text-6xl"><Split text="The four clubs" /></h2>
        <div role="tablist" aria-label="Clubs" className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {clubs.map((c, i) => <div key={c.slug} className={`club-card ${c.slug === club ? 'on' : ''}`}>
            <button role="tab" aria-selected={c.slug === club} onClick={() => setClub(c.slug)} className="club-tab"
              onPointerEnter={() => { const ev = latestOf(c.slug); if (ev) reveal.show({ img: ev.img, video: ev.video, label: `${c.name} · recent` }) }} onPointerLeave={reveal.hide}>
              <span className="num">{String(i + 1).padStart(2, '0')}</span><h3>{c.name}</h3><p>{c.blurb}</p>
              <span className="count">{pub.filter(e => e.club === c.slug).length === 1 ? '1 event' : `${pub.filter(e => e.club === c.slug).length} events`}</span></button>
            <Socials links={c.socials} name={c.name} className="club-socials" /></div>)}</div>
        {cur && <div role="tabpanel" key={club} className="panel-in mt-10"><ClubIntro name={cur.name} blurb={cur.blurb} />
          {mine.length ? <div className="grid gap-5 md:grid-cols-3">{mine.map(e => <EventCard key={e.id} e={e} onOpen={setOpen} />)}</div> : <p className="text-ink/60">No published events yet. Check back soon.</p>}</div>}</section>
    </div>
    <EventModal e={open} onClose={() => setOpen(null)} /></>)
}
export function Login() {
  const { login, user, authReady, authError } = useStore()
  const nav = useNavigate()
  const loc = useLocation()
  const from = (loc.state as { from?: { pathname?: string; search?: string; hash?: string } } | null)?.from

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [err, setErr] = useState('')
  const [loading, setLoading] = useState(false)

  if (!authReady) return <p className="px-5 py-20 text-center">Checking your session…</p>
  if (user) return <Navigate to={postLoginDestination(user, from)} replace />

  const submit = async (ev: FormEvent) => {
    ev.preventDefault()
    setErr('')
    if (!isLoginEmailAllowed(email)) {
      setErr('Please use your official Universal AI University email address.')
      return
    }
    setLoading(true)

    try {
      const authenticatedUser = await login(email.trim(), password)
      nav(postLoginDestination(authenticatedUser, from), { replace: true })
    } catch (error) {
      setErr(
        error instanceof Error
          ? error.message
          : 'Login failed. Please try again.'
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="mx-auto max-w-md px-5 py-16">
      <div className="mb-6 flex justify-center">
        <UniversityLogo className="w-64 max-w-full" />
      </div>
      <div className="mb-7 flex justify-center" aria-label="AICOE Center of Excellence">
        <HeroLogoBadge />
      </div>
      {!authReady && <p role="status" className="mb-4 font-mono text-sm">Checking your session…</p>}
      <h1 className="text-4xl font-bold tracking-tight">Campus Connect login</h1>
      <p className="mt-3 text-sm text-ink/65">Sign in with your campus account. Administrator features are available only to accounts assigned those permissions.</p>

      <form
        onSubmit={submit}
        className="mt-6 space-y-3 rounded-2xl bg-white p-6"
      >
        <label className="block font-mono text-sm" htmlFor="em">
          Email
        </label>

        <input
          id="em"
          type="email"
          className={input}
          value={email}
          onChange={e => setEmail(e.target.value)}
          placeholder="Enter your email"
          autoComplete="email"
          required
        />

        <label className="block font-mono text-sm" htmlFor="pw">
          Password
        </label>

        <input
          id="pw"
          type="password"
          className={input}
          value={password}
          onChange={e => setPassword(e.target.value)}
          placeholder="Enter your password"
          autoComplete="current-password"
          required
        />

        {err && (
          <p role="alert" className="font-mono text-sm text-red-700">
            {err}
          </p>
        )}
        {!err && authError && <p role="alert" className="font-mono text-sm text-red-700">{authError}</p>}

        <button
          type="submit"
          disabled={loading || !authReady}
          className={btn}
        >
          {loading ? 'Logging in...' : 'Log in'}
        </button>
        <p className="pt-2 text-sm text-ink/65">New to Campus Connect? <Link className="underline" to="/register">Create a Guest account</Link></p>
      </form>
    </div>
  )
}

export function Register() {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [err, setErr] = useState('')
  const [complete, setComplete] = useState(false)
  const [loading, setLoading] = useState(false)

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setErr('')
    if (!isUniversityEmail(email)) {
      setErr('Please use your official Universal AI University email address.')
      return
    }
    if (name.trim().length > 120 || password.length < 8 || password.length > 128) {
      setErr('Use a name up to 120 characters and a password of 8 to 128 characters.')
      return
    }
    setLoading(true)
    try {
      await registerUser(name.trim(), email.trim(), password)
      setComplete(true)
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Registration failed. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="mx-auto max-w-md px-5 py-16">
      <div className="mb-6 flex justify-center">
        <UniversityLogo className="w-64 max-w-full" />
      </div>
      <div className="mb-7 flex justify-center" aria-label="AICOE Center of Excellence">
        <HeroLogoBadge />
      </div>
      <h1 className="text-4xl font-bold tracking-tight">Create a Guest account</h1>
      <p className="mt-3 text-sm text-ink/65">New accounts are registered as Guests. Administrator access is assigned separately.</p>
      {complete ? (
        <div className="mt-6 space-y-4 rounded-2xl bg-white p-6">
          <p role="status">Registration successful. You can now sign in.</p>
          <Link className={btn} to="/login" state={{ email }}>Continue to login</Link>
        </div>
      ) : (
        <form onSubmit={submit} className="mt-6 space-y-3 rounded-2xl bg-white p-6">
          <label className="block font-mono text-sm" htmlFor="register-name">Full name</label>
          <input id="register-name" className={input} value={name} onChange={event => setName(event.target.value)} maxLength={120} autoComplete="name" required />
          <label className="block font-mono text-sm" htmlFor="register-email">Email</label>
          <input id="register-email" type="email" className={input} value={email} onChange={event => setEmail(event.target.value)} autoComplete="email" required />
          <label className="block font-mono text-sm" htmlFor="register-password">Password</label>
          <input id="register-password" type="password" className={input} value={password} onChange={event => setPassword(event.target.value)} minLength={8} maxLength={128} autoComplete="new-password" required />
          {err && <p role="alert" className="font-mono text-sm text-red-700">{err}</p>}
          <button type="submit" disabled={loading} className={btn}>{loading ? 'Creating account…' : 'Create account'}</button>
          <p className="pt-2 text-sm text-ink/65">Already registered? <Link className="underline" to="/login">Log in</Link></p>
        </form>
      )}
    </div>
  )
}
