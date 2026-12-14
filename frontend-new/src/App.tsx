import { lazy, Suspense, useEffect, useState } from 'react'
import Lenis from 'lenis'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

import { Routes, Route, Link, NavLink, useLocation, Navigate, Outlet, useNavigate } from 'react-router-dom'
import { Bell, LogOut, Menu, UserRound, X } from 'lucide-react'
import { useStore } from './store'
import { portalPathForUser } from './portal-routing'
import { Home, Login, Register } from './public'
import ToTop from './ToTop'
import { Guard, PortalGuard, ClubHome, EventForm, AdminHome, Review, ClubRepresentativeAssignment } from './dash'
import GradientField from './GradientField'
import CursorRevealProvider from './CursorReveal'
import LogoIntro from './LogoIntro'
import UniversityLogo from './UniversityLogo'
gsap.registerPlugin(ScrollTrigger)

const EventsPage = lazy(() => import('./CampusPages').then(module => ({ default: module.EventsPage })))
const ClubsPage = lazy(() => import('./CampusPages').then(module => ({ default: module.ClubsPage })))
const CalendarPage = lazy(() => import('./CampusPages').then(module => ({ default: module.CalendarPage })))
const NewsletterPage = lazy(() => import('./CampusPages').then(module => ({ default: module.NewsletterPage })))
const OpportunitiesPage = lazy(() => import('./CampusPages').then(module => ({ default: module.OpportunitiesPage })))
const StudentPortal = lazy(() => import('./CampusPages').then(module => ({ default: module.StudentPortal })))
const AccountSettings = lazy(() => import('./AccountSettings').then(module => ({ default: module.AccountSettings })))

function AuthGate() {
  const { user, authReady } = useStore()
  const location = useLocation()
  if (!authReady) return <p className="px-5 py-20 text-center">Checking your session…</p>
  if (!user) {
    return (
      <Navigate
        to="/login"
        replace
        state={{
          from: {
            pathname: location.pathname,
            search: location.search,
            hash: location.hash,
          },
        }}
      />
    )
  }
  return <Outlet />
}

function SessionRedirector() {
  const { sessionExpired } = useStore()
  const location = useLocation()

  if (sessionExpired && location.pathname !== '/login') return <Navigate to="/login" replace />
  return null
}

function userRoleBadge(user: NonNullable<ReturnType<typeof useStore>['user']>): string {
  if (user.role === 'primary_admin') return 'Super Admin'
  if (user.role === 'secondary_admin') return 'Admin'
  if (user.role === 'club_admin') {
    return user.representativePosition === 'vice_president' ? 'Vice President' : 'President'
  }
  return 'Student'
}

export default function App() {
  const here = useLocation()
  useEffect(() => { // words wobble when the mouse passes over them
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const busy = new WeakSet<Element>()
    const over = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return
      const el = (e.target as Element).closest?.('.sw-word, .hl-word, .club-intro .w, .wob') as HTMLElement | null
      if (!el || busy.has(el)) return
      const d = Math.random() < 0.5 ? -1 : 1; busy.add(el)
      const a = el.animate([{ rotate: '0deg', translate: '0 0' }, { rotate: `${-6 * d}deg`, translate: '0 -5%', offset: 0.22 }, { rotate: `${4.5 * d}deg`, translate: '0 2%', offset: 0.45 },
        { rotate: `${-2.5 * d}deg`, translate: '0 -1.5%', offset: 0.68 }, { rotate: `${1 * d}deg`, translate: '0 0', offset: 0.86 }, { rotate: '0deg', translate: '0 0' }], { duration: 800, easing: 'ease-in-out' })
      a.onfinish = a.oncancel = () => busy.delete(el)
    }
    document.addEventListener('pointerover', over)
    return () => document.removeEventListener('pointerover', over)
  }, [])
  useEffect(() => { // inertial smooth scrolling, optimized for responsive 60/120fps display
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const lenis = new Lenis({
      lerp: 0.14,
      wheelMultiplier: 1.05,
      smoothWheel: true,
      syncTouch: false,
    });
    (window as unknown as { __lenis?: Lenis }).__lenis = lenis
    lenis.on('scroll', ScrollTrigger.update)
    const tick = (time: number) => lenis.raf(time * 1000)
    gsap.ticker.add(tick)
    gsap.ticker.lagSmoothing(500, 33)
    return () => {
      gsap.ticker.remove(tick)
      lenis.destroy()
      delete (window as unknown as { __lenis?: Lenis }).__lenis
    }
  }, [])
  useEffect(() => { // in-page links like /#clubs scroll to their section (also when you're already on the page)
    if (!here.hash) return
    const t = setTimeout(() => { const el = document.querySelector<HTMLElement>(here.hash), l = (window as unknown as { __lenis?: Lenis }).__lenis; if (el) { if (l) l.scrollTo(el, { offset: 0, duration: 1.5 }); else el.scrollIntoView({ behavior: 'smooth', block: 'start' }) } }, 80)
    return () => clearTimeout(t)
  }, [here.hash, here.key])
  const { user, logout, unreadNotifications } = useStore()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const [scrolled, setScrolled] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const cls = ({ isActive }: { isActive: boolean }) => `pill-link ${isActive ? 'is-active' : ''}`
  useEffect(() => setMobileMenuOpen(false), [pathname])
  useEffect(() => {
    if (!mobileMenuOpen) return
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMobileMenuOpen(false)
    }
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [mobileMenuOpen])
  useEffect(() => {
    let last = scrollY, raf = 0
    const root = document.documentElement
    const update = () => {
      raf = 0; const y = scrollY
      if (Math.abs(y - last) > 4) { root.dataset.dir = y > last ? 'down' : 'up'; last = y }
      root.style.setProperty('--sy', String(Math.round(y))); setScrolled(y > 16)
    }
    update()
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(update) }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => { window.removeEventListener('scroll', onScroll); cancelAnimationFrame(raf) }
  }, [])

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    // Scroll-scrubbed motion, now driven by GSAP ScrollTrigger instead of a hand-rolled spring loop: each item's
    // progress (0 to 1) is scrubbed to its position in the viewport and eased with a slight overshoot, so it glides
    // in - and reverses cleanly - as you scroll. The CSS itself is untouched: it still just reads --p off each
    // element (and derives per-word/per-card stagger from --i/--col via calc()), ScrollTrigger just drives that value.
    const ctx = gsap.context(() => {
      const items = gsap.utils.toArray<HTMLElement>('#main [data-scrub], #main .ecard, #main .club-card, #main .stat-col')
      items.forEach((el, i) => {
        const sib = el.parentElement ? Array.from(el.parentElement.children).indexOf(el) : i
        el.style.setProperty('--col', String(sib % 4))
        el.style.setProperty('--dx', (sib % 2 ? 32 : -32) + 'px')
        el.style.setProperty('--rot', (sib % 2 ? 2 : -2) + 'deg')
        const range = Number(el.dataset.range ?? 0.38)
        gsap.fromTo(el, { '--p': 0 }, {
          '--p': 1,
          ease: 'power2.out',
          overwrite: 'auto',
          scrollTrigger: { trigger: el, start: 'top 96%', end: `top ${(0.96 - range) * 100}%`, scrub: 0.3 },
        })
      })
      ScrollTrigger.refresh()
    }, '#main')
    return () => ctx.revert()
  }, [pathname])

  return (<GradientField className="page-bg"><CursorRevealProvider>
    <SessionRedirector />
    <LogoIntro />
    <a href="#main" className="sr-only focus:not-sr-only">Skip to content</a>
    <header className={`pill-nav ${scrolled ? 'is-scrolled' : ''}`}>
      <Link to="/" className="pill-logo" aria-label="Universal AI University and AICOE Campus Connect home">
        <UniversityLogo className="university-nav-logo" />
        <span className="brand-divider" aria-hidden="true" />
        <img src="/aicoe-logo-circle.png" alt="" className="aicoe-nav-mark" />
        <span className="aicoe-nav-name"><strong>AICOE</strong><small>Campus Connect</small></span>
      </Link>
      <nav aria-label="Main navigation" className="desktop-nav">
        <NavLink to="/" end className={cls}>Home</NavLink>
        <NavLink to="/events" className={cls}>Events</NavLink>
        <NavLink to="/clubs" className={cls}>Clubs</NavLink>
        <NavLink to="/calendar" className={cls}>Calendar</NavLink>
        <NavLink to="/opportunities" className={cls}>Opportunities</NavLink>
        <NavLink to="/newsletter" className={cls}>Newsletter</NavLink>
      </nav>
      <div className="desktop-actions">
        {user ? <>
          <div className="nav-user-chip" title={`${user.name} (${user.email})`}>
            <span className="nav-user-name">{user.name}</span>
            <span className="nav-user-role">{userRoleBadge(user)}</span>
          </div>
          <NavLink to={portalPathForUser(user) ?? '/portal-unavailable'} className={({ isActive }) => `pill-cta ${isActive ? 'is-active' : ''}`}>My Portal</NavLink>
          {user.role === 'guest' && (
            <Link to="/student#notifications" className="portal-link nav-bell" aria-label={`Notifications (${unreadNotifications} unread)`}>
              <Bell size={15} aria-hidden />
              {unreadNotifications > 0 && <span className="nav-bell-badge">{unreadNotifications}</span>}
            </Link>
          )}
          <NavLink to="/account" className={({ isActive }) => `portal-link ${isActive ? 'is-active' : ''}`}><UserRound size={15} aria-hidden />Account</NavLink>
          <button type="button" className="logout-button" onClick={() => { logout(); navigate('/login', { replace: true }) }}><LogOut size={15} aria-hidden />Log out</button>
        </> : <Link className="pill-cta" to="/login">Log in</Link>}
      </div>
      <button
        type="button"
        className="mobile-menu-toggle"
        aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
        aria-expanded={mobileMenuOpen}
        aria-controls="mobile-navigation-panel"
        onClick={() => setMobileMenuOpen(open => !open)}
      >
        {mobileMenuOpen ? <X size={21} aria-hidden /> : <Menu size={21} aria-hidden />}
      </button>
      <div id="mobile-navigation-panel" className="mobile-nav-panel" hidden={!mobileMenuOpen}>
        <nav aria-label="Mobile navigation" className="mobile-nav-links">
          <NavLink to="/" end className={cls}>Home</NavLink>
          <NavLink to="/events" className={cls}>Events</NavLink>
          <NavLink to="/clubs" className={cls}>Clubs</NavLink>
          <NavLink to="/calendar" className={cls}>Calendar</NavLink>
          <NavLink to="/opportunities" className={cls}>Opportunities</NavLink>
          <NavLink to="/newsletter" className={cls}>Newsletter</NavLink>
        </nav>
        <div className="mobile-nav-actions">
          {user ? <>
            <div className="nav-user-chip nav-user-chip--mobile" title={`${user.name} (${user.email})`}>
              <span className="nav-user-name">{user.name}</span>
              <span className="nav-user-role">{userRoleBadge(user)}</span>
            </div>
            <NavLink to={portalPathForUser(user) ?? '/portal-unavailable'} className={({ isActive }) => `pill-cta ${isActive ? 'is-active' : ''}`}>My Portal</NavLink>
            {user.role === 'guest' && (
              <Link to="/student#notifications" className="portal-link nav-bell" aria-label={`Notifications (${unreadNotifications} unread)`}>
                <Bell size={15} aria-hidden />
                {unreadNotifications > 0 && <span className="nav-bell-badge">{unreadNotifications}</span>}
              </Link>
            )}
            <NavLink to="/account" className={({ isActive }) => `portal-link ${isActive ? 'is-active' : ''}`}><UserRound size={15} aria-hidden />Account</NavLink>
            <button type="button" className="logout-button" onClick={() => { setMobileMenuOpen(false); logout(); navigate('/login', { replace: true }) }}><LogOut size={15} aria-hidden />Log out</button>
          </> : <Link className="pill-cta" to="/login">Log in</Link>}
        </div>
      </div>
    </header>
    <main id="main"><Suspense fallback={<p className="px-5 py-20 text-center">Loading page…</p>}><Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route element={<AuthGate />}>
        <Route path="/" element={<Home />} />
        <Route path="/events" element={<EventsPage />} />
        <Route path="/clubs" element={<ClubsPage />} />
        <Route path="/calendar" element={<CalendarPage />} />
        <Route path="/opportunities" element={<OpportunitiesPage />} />
        <Route path="/newsletter" element={<NewsletterPage />} />
        <Route path="/account" element={<AccountSettings />} />
        <Route path="/home" element={<Navigate to="/" replace />} />
        <Route path="/portal-unavailable" element={<div className="mx-auto max-w-2xl px-5 py-20"><h1 className="text-3xl font-bold">Portal unavailable</h1><p className="mt-3 text-ink/70">Your account does not have a supported portal assignment. Contact the campus administrator. No role or representative assignment has been changed.</p></div>} />
        <Route element={<PortalGuard role="guest" />}><Route path="/student" element={<StudentPortal />} /></Route>
        <Route element={<PortalGuard role="club_admin" position="president" />}><Route element={<Guard club position="president" />}><Route path="/president" element={<ClubHome />} /><Route path="/president/new" element={<EventForm />} /><Route path="/president/edit/:id" element={<EventForm />} /></Route></Route>
        <Route element={<PortalGuard role="club_admin" position="vice_president" />}><Route element={<Guard club position="vice_president" />}><Route path="/vice-president" element={<ClubHome />} /><Route path="/vice-president/new" element={<EventForm />} /><Route path="/vice-president/edit/:id" element={<EventForm />} /></Route></Route>
        <Route element={<PortalGuard role="primary_admin" />}><Route element={<Guard club={false} primaryOnly />}><Route path="/super-admin" element={<AdminHome />} /><Route path="/super-admin/review/:id" element={<Review />} /><Route path="/super-admin/representatives" element={<ClubRepresentativeAssignment />} /></Route></Route>
        <Route element={<PortalGuard role="secondary_admin" />}><Route element={<Guard club={false} />}><Route path="/secondary-admin" element={<AdminHome />} /><Route path="/secondary-admin/review/:id" element={<Review />} /></Route></Route>
        <Route element={<Guard club />}><Route path="/club" element={<ClubHome />} /><Route path="/club/new" element={<EventForm />} /><Route path="/club/edit/:id" element={<EventForm />} /></Route>
        <Route element={<Guard club={false} />}><Route path="/admin" element={<AdminHome />} /><Route path="/admin/review/:id" element={<Review />} /></Route>
        <Route element={<Guard club={false} primaryOnly />}><Route path="/admin/club-representatives" element={<ClubRepresentativeAssignment />} /></Route>
        <Route path="*" element={<p className="px-5 py-20 text-center">Page not found.</p>} />
      </Route>
    </Routes></Suspense></main>
    <ToTop />
    <footer className="site-footer border-t border-ink/10 px-5 py-8 text-center font-mono text-xs text-ink/60">AICOE Campus Connect · events, clubs, and campus news</footer>
  </CursorRevealProvider></GradientField>)
}
