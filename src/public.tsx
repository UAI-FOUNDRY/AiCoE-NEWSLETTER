import { useState, useEffect, FormEvent } from 'react'
import { ArrowRight, Phone, UserRound } from 'lucide-react'
import Stats from './Stats'
import { Link, useNavigate, useLocation, Navigate } from 'react-router-dom'
import { useStore } from './store'
import { CLUBS, CATEGORIES, USERS, type Ev } from './mock'
import StickyStack from './StickyStack'
import HeroPhotoStack from './HeroPhotoStack'
import HeroLogoBadge from './HeroLogoBadge'
import Socials from './Socials'
import Calendar from './Calendar'
import { EventCard, Split, Highlight, ClubIntro, btn, ghost, input, clubName, ymd, localDate } from './ui'
import RecentStack from './RecentStack'
import { useCursorReveal } from './CursorReveal'

const STATEMENT = 'Four student clubs. One newsletter. *Every* *event* reviewed before it goes public, so what you see is always *worth* *showing* *up* *for.*'
function EventModal({ e, onClose }: { e: Ev | null; onClose: () => void }) {
  useEffect(() => {
    if (!e) return
    const key = (ev: KeyboardEvent) => ev.key === 'Escape' && onClose(), prev = document.body.style.overflow
    addEventListener('keydown', key); document.body.style.overflow = 'hidden'
    return () => { removeEventListener('keydown', key); document.body.style.overflow = prev }
  }, [e, onClose])
  if (!e) return null
  const d = localDate(e.date), club = CLUBS.find(c => c.slug === e.club)
  return (<div className="modal-back" data-lenis-prevent onClick={onClose}>
    <div role="dialog" aria-modal="true" aria-label={e.title} className="modal" onClick={ev => ev.stopPropagation()}>
      {e.img && <div className="modal-img" style={{ backgroundImage: `url(${e.img})` }} aria-hidden />}
      <div className="flex items-center justify-between gap-2"><span className="chip">{e.category}</span><button autoFocus type="button" className="modal-x" onClick={onClose} aria-label="Close">×</button></div>
      <div className="ecard-date"><b>{String(d.getDate()).padStart(2, '0')}</b><span>{d.toLocaleString('en', { month: 'short' }).toUpperCase()}<br />{d.getFullYear()}</span></div>
      <h3 className="mt-5 text-4xl font-bold leading-[.95] tracking-tighter">{e.title}</h3>
      <p className="mt-2 text-sm font-medium text-ink/60">{clubName(e.club)} · {e.venue}</p>
      <p className="mt-5 text-lg leading-snug text-ink/80">{e.short}</p>
      {club && <div className="club-contact" aria-label={`${club.name} contact details`}>
        <p className="text-xs font-semibold tracking-widest text-ink/55">ORGANISED BY</p>
        <p className="mt-1 text-xl font-bold tracking-tight">{club.name}</p>
        <dl className="mt-3 space-y-2 text-sm">
          <div className="flex items-center gap-3"><UserRound size={16} aria-hidden className="shrink-0 text-ink/55" /><dt className="sr-only">President</dt><dd><span className="text-ink/55">President: </span><b>{club.president}</b></dd></div>
          <div className="flex items-center gap-3"><Phone size={16} aria-hidden className="shrink-0 text-ink/55" /><dt className="sr-only">Phone</dt><dd><span className="text-ink/55">Phone: </span><a className="font-bold tracking-normal tabular-nums underline decoration-ink/30 underline-offset-2 hover:decoration-ink" href={`tel:${club.phone.replace(/[^+\d]/g, '')}`}>{club.phone}</a></dd></div>
        </dl></div>}
      {e.regUrl && <a className={`${btn} mt-7`} href={e.regUrl} target="_blank" rel="noopener noreferrer">Register</a>}
    </div></div>)
}
export function Home() {
  const { events } = useStore(), loc = useLocation(), fromState = (loc.state as { club?: string } | null)?.club
  const today = ymd(new Date())
  const pub = events.filter(e => e.status === 'published').sort((a, b) => a.date.localeCompare(b.date))
  const upcoming = pub.filter(e => e.date >= today), recent = pub.filter(e => e.date < today).reverse()
  const [club, setClub] = useState(fromState ?? CLUBS[0].slug), [open, setOpen] = useState<Ev | null>(null)
  const [q, setQ] = useState(''), [fc, setFc] = useState(''), [cat, setCat] = useState('')
  const shown = upcoming.filter(e => (!fc || e.club === fc) && (!cat || e.category === cat) && (e.title + e.short + clubName(e.club)).toLowerCase().includes(q.toLowerCase()))
  useEffect(() => { if (fromState) setClub(fromState) }, [fromState, loc.key])
  const cur = CLUBS.find(c => c.slug === club)!, mine = [...upcoming, ...recent].filter(e => e.club === club)
  const reveal = useCursorReveal() // hovering a club tab previews that club's most recent event photo/video
  const latestOf = (slug: string) => recent.find(ev => ev.club === slug && (ev.img || ev.video))
  return (<>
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
          <HeroPhotoStack events={recent} onOpen={setOpen} />
          <Link data-magnetic to="/login" className="group flex items-center gap-3 font-medium"><span className="grid h-14 w-14 place-items-center rounded-full bg-ink text-white transition duration-300 group-hover:-rotate-45 group-hover:scale-110"><ArrowRight size={20} /></span>Submit your event</Link>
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
      <section className="py-6 text-center"><p className="mb-6 text-xs font-semibold tracking-widest text-ink/55">02 — THE IDEA</p>
        <p data-scrub data-range=".95" className="statement" style={{ '--n': STATEMENT.split(' ').length } as React.CSSProperties}><Highlight text={STATEMENT} /></p></section>
      <section id="events" className="scroll-mt-28"><h2 data-scrub className="mb-8 text-5xl font-bold leading-[.95] tracking-tighter sm:text-6xl"><Split text="Upcoming events" /></h2>
        <div className="mb-8 grid gap-3 sm:grid-cols-[1.4fr_1fr_1fr]">
          <input aria-label="Search events" className={input} placeholder="Search events" value={q} onChange={e => setQ(e.target.value)} />
          <select aria-label="Club" className={input} value={fc} onChange={e => setFc(e.target.value)}><option value="">All clubs</option>{CLUBS.map(c => <option key={c.slug} value={c.slug}>{c.name}</option>)}</select>
          <select aria-label="Category" className={input} value={cat} onChange={e => setCat(e.target.value)}><option value="">All categories</option>{CATEGORIES.map(c => <option key={c}>{c}</option>)}</select></div>
        {shown.length ? <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{shown.map(e => <EventCard key={e.id} e={e} onOpen={setOpen} />)}</div> : <p className="py-6 text-ink/60">No events match. Try clearing a filter.</p>}</section>
      <section id="calendar" className="scroll-mt-28"><h2 data-scrub className="mb-8 text-5xl font-bold leading-[.95] tracking-tighter sm:text-6xl"><Split text="Event calendar" /></h2>
        <Calendar events={pub} onOpen={setOpen} /></section>
      <section id="clubs" className="scroll-mt-28"><h2 data-scrub className="mb-8 text-5xl font-bold leading-[.95] tracking-tighter sm:text-6xl"><Split text="The four clubs" /></h2>
        <div role="tablist" aria-label="Clubs" className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {CLUBS.map((c, i) => <div key={c.slug} className={`club-card ${c.slug === club ? 'on' : ''}`}>
            <button role="tab" aria-selected={c.slug === club} onClick={() => setClub(c.slug)} className="club-tab"
              onPointerEnter={() => { const ev = latestOf(c.slug); if (ev) reveal.show({ img: ev.img, video: ev.video, label: `${c.name} · recent` }) }} onPointerLeave={reveal.hide}>
              <span className="num">{String(i + 1).padStart(2, '0')}</span><h3>{c.name}</h3><p>{c.blurb}</p>
              <span className="count">{pub.filter(e => e.club === c.slug).length === 1 ? '1 event' : `${pub.filter(e => e.club === c.slug).length} events`}</span></button>
            <Socials links={c.socials} name={c.name} className="club-socials" /></div>)}</div>
        <div role="tabpanel" key={club} className="panel-in mt-10"><ClubIntro name={cur.name} blurb={cur.blurb} />
          {mine.length ? <div className="grid gap-5 md:grid-cols-3">{mine.map(e => <EventCard key={e.id} e={e} onOpen={setOpen} />)}</div> : <p className="text-ink/60">No published events yet. Check back soon.</p>}</div></section>
    </div>
    <EventModal e={open} onClose={() => setOpen(null)} /></>)
}
export function Login() {
  const { login, user } = useStore(), nav = useNavigate(), [email, setEmail] = useState(''), [err, setErr] = useState('')
  if (user) return <Navigate to={user.role === 'club_admin' ? '/club' : '/admin'} replace />
  const go = (v: string) => { if (!login(v)) setErr('No account with that email.') }
  const submit = (ev: FormEvent) => { ev.preventDefault(); go(email) }
  return (<div className="mx-auto max-w-md px-5 py-16"><h1 className="text-4xl font-bold tracking-tight">Admin login</h1>
    <form onSubmit={submit} className="mt-6 space-y-3 rounded-2xl bg-white p-6">
      <label className="block font-mono text-sm" htmlFor="em">Email</label><input id="em" className={input} value={email} onChange={e => setEmail(e.target.value)} />
      <label className="block font-mono text-sm" htmlFor="pw">Password</label><input id="pw" type="password" className={input} placeholder="Not checked in demo mode" />
      {err && <p role="alert" className="font-mono text-sm text-red-700">{err}</p>}<button className={btn}>Log in</button></form>
    <p className="mt-6 font-mono text-xs text-ink/60">Demo mode. Pick an account:</p>
    <div className="mt-2 flex flex-wrap gap-2">{USERS.map(u => <button key={u.email} type="button" className={`${ghost} !py-1.5 !text-xs`} onClick={() => { go(u.email); nav('/') }}>{u.name}</button>)}</div></div>)
}
