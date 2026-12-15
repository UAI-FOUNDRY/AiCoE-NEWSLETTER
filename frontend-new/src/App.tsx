import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import Lenis from 'lenis'
import { MotionConfig } from 'framer-motion'
import { Routes, Route, Link, NavLink, useLocation, Navigate, Outlet, useNavigate } from 'react-router-dom'
import { Bell, ChevronDown, LayoutDashboard, LogOut, Menu, Settings, X } from 'lucide-react'
import { useStore } from './store'
import { portalPathForUser } from './portal-routing'
import { Home, Login, Register } from './public'
import ToTop from './ToTop'
import { Guard, PortalGuard, ClubHome, EventForm, AdminHome, Review, ClubRepresentativeAssignment } from './dash'
import LogoIntro from './LogoIntro'
import UniversityLogo from './UniversityLogo'

const EventsPage = lazy(() => import('./CampusPages').then(module => ({ default: module.EventsPage })))
const ClubsPage = lazy(() => import('./CampusPages').then(module => ({ default: module.ClubsPage })))
const CalendarPage = lazy(() => import('./CampusPages').then(module => ({ default: module.CalendarPage })))
const NewsletterPage = lazy(() => import('./CampusPages').then(module => ({ default: module.NewsletterPage })))
const NewsletterArticlePage = lazy(() => import('./CampusPages').then(module => ({ default: module.NewsletterArticlePage })))
const OpportunitiesPage = lazy(() => import('./CampusPages').then(module => ({ default: module.OpportunitiesPage })))
const StudentPortal = lazy(() => import('./CampusPages').then(module => ({ default: module.StudentPortal })))
const AccountSettings = lazy(() => import('./AccountSettings').then(module => ({ default: module.AccountSettings })))

const NAV = [
  { to: '/', label: 'Home', end: true },
  { to: '/events', label: 'Events' },
  { to: '/clubs', label: 'Clubs' },
  { to: '/calendar', label: 'Calendar' },
  { to: '/opportunities', label: 'Opportunities' },
  { to: '/newsletter', label: 'Newsletter' },
]

// Only pages that belong to a signed-in person sit behind this gate. Everything in the public feed stays open.
function AuthGate() {
  const { user, authReady } = useStore()
  const location = useLocation()
  if (!authReady) return <p className="px-5 py-20 text-center">Checking your session…</p>
  if (!user) return <Navigate to="/login" replace state={{ from: { pathname: location.pathname, search: location.search, hash: location.hash } }} />
  return <Outlet />
}

function userRoleBadge(user: NonNullable<ReturnType<typeof useStore>['user']>): string {
  if (user.role === 'primary_admin') return 'Super Admin'
  if (user.role === 'secondary_admin') return 'Admin'
  if (user.role === 'club_admin') return user.representativePosition === 'vice_president' ? 'Vice President' : 'President'
  return 'Student'
}

const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map(p => p[0]).join('').toUpperCase() || '?'

function AccountMenu({ onLogout }: { onLogout: () => void }) {
  const { user } = useStore()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const { pathname } = useLocation()
  useEffect(() => setOpen(false), [pathname])
  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false) }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('mousedown', onDown); document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey) }
  }, [open])
  if (!user) return null
  const portal = portalPathForUser(user) ?? '/portal-unavailable'
  return (
    <div className="relative" ref={ref}>
      <button type="button" className="account-trigger" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(v => !v)}>
        <span className="avatar" aria-hidden>{initials(user.name)}</span>
        <span className="hidden text-left leading-tight xl:block"><span className="block max-w-[9rem] truncate text-sm font-semibold">{user.name}</span><span className="block text-[11px] text-ink/60">{userRoleBadge(user)}</span></span>
        <ChevronDown size={15} aria-hidden className="text-ink/60" />
      </button>
      {open && (
        <div role="menu" className="account-menu">
          <div className="border-b border-ink/10 px-3 pb-3 pt-1">
            <p className="truncate font-semibold">{user.name}</p>
            <p className="truncate text-xs text-ink/60">{user.email}</p>
            <span className="mt-2 inline-block rounded-full bg-brand/10 px-2 py-0.5 text-[11px] font-semibold text-brand">{userRoleBadge(user)}</span>
          </div>
          <Link role="menuitem" to={portal} className="menu-item"><LayoutDashboard size={16} aria-hidden />My portal</Link>
          <Link role="menuitem" to="/account" className="menu-item"><Settings size={16} aria-hidden />Account settings</Link>
          <button role="menuitem" type="button" className="menu-item text-red-700 hover:!bg-red-50" onClick={onLogout}><LogOut size={16} aria-hidden />Log out</button>
        </div>
      )}
    </div>)
}

function Footer() {
  const { user } = useStore()
  return (
    <footer className="site-footer">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-12 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <div className="flex items-center gap-3">
            <UniversityLogo className="h-9 w-auto min-w-0 max-w-[170px]" />
            <img src="/aicoe-logo-circle.png" alt="" className="h-10 w-10 shrink-0 rounded-full" />
          </div>
          <p className="mt-4 max-w-sm text-sm text-ink/65">AiCoE Campus Connect brings together events, clubs, announcements and opportunities from the Ai Centre of Excellence at Universal Ai University.</p>
        </div>
        <nav aria-label="Explore">
          <p className="footer-head">Explore</p>
          <ul className="footer-links">{NAV.slice(1).map(n => <li key={n.to}><Link to={n.to}>{n.label}</Link></li>)}</ul>
        </nav>
        <nav aria-label="Accounts">
          <p className="footer-head">Accounts</p>
          <ul className="footer-links">
            {user ? <><li><Link to={portalPathForUser(user) ?? '/portal-unavailable'}>My portal</Link></li><li><Link to="/account">Account settings</Link></li></>
              : <>
                <li><Link to="/register">Student sign up</Link></li>
                <li><Link to="/login">Student log in</Link></li>
                <li><Link to="/login?role=club">Club representative log in</Link></li>
                <li><Link to="/login?role=admin">Admin log in</Link></li>
              </>}
          </ul>
        </nav>
      </div>
      <div className="border-t border-ink/10">
        <p className="mx-auto max-w-6xl px-5 py-5 text-xs text-ink/60">© {new Date().getFullYear()} Ai Centre of Excellence, Universal Ai University</p>
      </div>
    </footer>)
}

export default function App() {
  const { pathname, hash, key } = useLocation()
  const { user, logout, unreadNotifications } = useStore()
  const navigate = useNavigate()
  const [scrolled, setScrolled] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  // The logo intro plays once per browser session, and never for people who prefer reduced motion.
  const [showIntro] = useState(() => {
    try {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || sessionStorage.getItem('aicoe_intro_seen')) return false
      sessionStorage.setItem('aicoe_intro_seen', '1')
    } catch { /* storage unavailable: just play it */ }
    return true
  })

  useEffect(() => { // inertial smooth scrolling
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const lenis = new Lenis({ lerp: 0.14, wheelMultiplier: 1.05, smoothWheel: true, syncTouch: false });
    (window as unknown as { __lenis?: Lenis }).__lenis = lenis
    let raf = requestAnimationFrame(function tick(t) { lenis.raf(t); raf = requestAnimationFrame(tick) })
    return () => { cancelAnimationFrame(raf); lenis.destroy(); delete (window as unknown as { __lenis?: Lenis }).__lenis }
  }, [])
  useEffect(() => { // new page: start at the top, or at the #section the link points to
    const t = setTimeout(() => {
      const l = (window as unknown as { __lenis?: Lenis }).__lenis
      const el = hash ? document.querySelector<HTMLElement>(hash) : null
      if (el) { if (l) l.scrollTo(el, { offset: -100 }); else el.scrollIntoView({ block: 'start' }) }
      else if (l) l.scrollTo(0, { immediate: true }); else window.scrollTo(0, 0)
    }, 60)
    return () => clearTimeout(t)
  }, [pathname, hash, key])
  useEffect(() => setMobileMenuOpen(false), [pathname])
  useEffect(() => {
    if (!mobileMenuOpen) return
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') setMobileMenuOpen(false) }
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [mobileMenuOpen])
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8)
    onScroll(); window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const doLogout = () => { setMobileMenuOpen(false); navigate('/', { replace: true }); setTimeout(logout, 0) }
  const cls = ({ isActive }: { isActive: boolean }) => `pill-link ${isActive ? 'is-active' : ''}`
  const portal = user ? portalPathForUser(user) ?? '/portal-unavailable' : null
  const bell = user?.role === 'guest' && (
    <Link to="/student#notifications" className="icon-button" aria-label={`Notifications (${unreadNotifications} unread)`}>
      <Bell size={18} aria-hidden />
      {unreadNotifications > 0 && <span className="nav-bell-badge">{unreadNotifications}</span>}
    </Link>)

  return (<MotionConfig reducedMotion="user"><div className="page-bg">
    {showIntro && <LogoIntro />}
    <a href="#main" className="skip-link">Skip to content</a>
    <header className={`pill-nav ${scrolled ? 'is-scrolled' : ''}`}>
      <Link to="/" className="pill-logo" aria-label="AiCoE Campus Connect home">
        <UniversityLogo className="university-nav-logo" />
        <span className="brand-divider" aria-hidden="true" />
        <img src="/aicoe-logo-circle.png" alt="" className="aicoe-nav-mark" />
        <span className="aicoe-nav-name"><strong>AiCoE</strong><small>Campus Connect</small></span>
      </Link>
      <nav aria-label="Main navigation" className="desktop-nav">
        {NAV.map(n => <NavLink key={n.to} to={n.to} end={n.end} className={cls}>{n.label}</NavLink>)}
      </nav>
      <div className="desktop-actions">
        {user ? <>
          {bell}
          <NavLink to={portal!} className="pill-cta">My portal</NavLink>
          <AccountMenu onLogout={doLogout} />
        </> : <>
          <Link className="nav-ghost" to="/login">Log in</Link>
          <Link className="pill-cta" to="/register">Sign up</Link>
        </>}
      </div>
      <div className="mobile-actions">
        {bell}
        <button type="button" className="mobile-menu-toggle" aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'} aria-expanded={mobileMenuOpen} aria-controls="mobile-navigation-panel" onClick={() => setMobileMenuOpen(open => !open)}>
          {mobileMenuOpen ? <X size={21} aria-hidden /> : <Menu size={21} aria-hidden />}
        </button>
      </div>
      <div id="mobile-navigation-panel" className="mobile-nav-panel" hidden={!mobileMenuOpen}>
        <nav aria-label="Mobile navigation" className="mobile-nav-links">
          {NAV.map(n => <NavLink key={n.to} to={n.to} end={n.end} className={cls}>{n.label}</NavLink>)}
        </nav>
        <div className="mobile-nav-actions">
          {user ? <>
            <div className="flex w-full items-center gap-3 px-1 pb-1">
              <span className="avatar" aria-hidden>{initials(user.name)}</span>
              <span className="min-w-0 leading-tight"><span className="block truncate font-semibold">{user.name}</span><span className="block text-xs text-ink/60">{userRoleBadge(user)}</span></span>
            </div>
            <Link to={portal!} className="pill-cta flex-1">My portal</Link>
            <Link to="/account" className="nav-ghost flex-1">Account</Link>
            <button type="button" className="nav-ghost w-full text-red-700" onClick={doLogout}><LogOut size={16} aria-hidden />Log out</button>
          </> : <>
            <Link className="nav-ghost flex-1" to="/login">Log in</Link>
            <Link className="pill-cta flex-1" to="/register">Sign up</Link>
          </>}
        </div>
      </div>
    </header>
    <main id="main"><Suspense fallback={<p className="px-5 py-20 text-center text-ink/60">Loading…</p>}><Routes>
      {/* Public: anyone can browse the feed and campus pages */}
      <Route path="/" element={<Home />} />
      <Route path="/home" element={<Navigate to="/" replace />} />
      <Route path="/events" element={<EventsPage />} />
      <Route path="/clubs" element={<ClubsPage />} />
      <Route path="/calendar" element={<CalendarPage />} />
      <Route path="/opportunities" element={<OpportunitiesPage />} />
      <Route path="/newsletter" element={<NewsletterPage />} />
      <Route path="/newsletter/:id" element={<NewsletterArticlePage />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      {/* Signed-in only */}
      <Route element={<AuthGate />}>
        <Route path="/account" element={<AccountSettings />} />
        <Route path="/portal-unavailable" element={<div className="mx-auto max-w-2xl px-5 py-20"><h1 className="text-3xl font-bold">Portal unavailable</h1><p className="mt-3 text-ink/70">Your account does not have a portal assigned yet. Contact the AiCoE office. Nothing about your account has been changed.</p></div>} />
        <Route element={<PortalGuard role="guest" />}><Route path="/student" element={<StudentPortal />} /></Route>
        <Route element={<PortalGuard role="club_admin" position="president" />}><Route element={<Guard club position="president" />}><Route path="/president" element={<ClubHome />} /><Route path="/president/new" element={<EventForm />} /><Route path="/president/edit/:id" element={<EventForm />} /></Route></Route>
        <Route element={<PortalGuard role="club_admin" position="vice_president" />}><Route element={<Guard club position="vice_president" />}><Route path="/vice-president" element={<ClubHome />} /><Route path="/vice-president/new" element={<EventForm />} /><Route path="/vice-president/edit/:id" element={<EventForm />} /></Route></Route>
        <Route element={<PortalGuard role="primary_admin" />}><Route element={<Guard club={false} primaryOnly />}><Route path="/super-admin" element={<AdminHome />} /><Route path="/super-admin/review/:id" element={<Review />} /><Route path="/super-admin/representatives" element={<ClubRepresentativeAssignment />} /></Route></Route>
        <Route element={<PortalGuard role="secondary_admin" />}><Route element={<Guard club={false} />}><Route path="/secondary-admin" element={<AdminHome />} /><Route path="/secondary-admin/review/:id" element={<Review />} /></Route></Route>
        <Route element={<Guard club />}><Route path="/club" element={<ClubHome />} /><Route path="/club/new" element={<EventForm />} /><Route path="/club/edit/:id" element={<EventForm />} /></Route>
        <Route element={<Guard club={false} />}><Route path="/admin" element={<AdminHome />} /><Route path="/admin/review/:id" element={<Review />} /></Route>
        <Route element={<Guard club={false} primaryOnly />}><Route path="/admin/club-representatives" element={<ClubRepresentativeAssignment />} /></Route>
      </Route>
      <Route path="*" element={<div className="mx-auto max-w-2xl px-5 py-24 text-center"><h1 className="text-3xl font-bold">Page not found</h1><p className="mt-3 text-ink/65">The page you are looking for does not exist.</p><Link to="/" className="mt-6 inline-block font-semibold text-brand hover:underline">Back to the campus feed</Link></div>} />
    </Routes></Suspense></main>
    <ToTop />
    <Footer />
  </div></MotionConfig>)
}
