import { useEffect, useRef, useState } from 'react'
import { CATEGORIES } from './mock'
import { useStore } from './store'
import { Split } from './ui'
// Counts up once when scrolled into view (skips the animation for reduced-motion users).
function CountUp({ to }: { to: number }) {
  const ref = useRef<HTMLSpanElement>(null), [n, setN] = useState(0)
  useEffect(() => {
    const el = ref.current!, still = matchMedia('(prefers-reduced-motion: reduce)').matches
    if (still) { setN(to); return }
    let raf = 0
    const io = new IntersectionObserver(([en]) => {
      if (!en.isIntersecting) return; io.disconnect()
      const t0 = performance.now(), go = (t: number) => { const k = Math.min(1, (t - t0) / 1400); setN(Math.round(to * (1 - Math.pow(1 - k, 4)))); if (k < 1) raf = requestAnimationFrame(go) }
      raf = requestAnimationFrame(go)
    }, { threshold: 0.4 })
    io.observe(el); return () => { io.disconnect(); cancelAnimationFrame(raf) }
  }, [to])
  return <span ref={ref}>{n}</span>
}
export default function Stats() {
  const { events, clubs } = useStore(), live = events.filter(e => e.status === 'published').length, review = events.filter(e => e.status === 'pending').length
  const cols = [
    { n: clubs.length, t: 'Student clubs', s: 'one shared newsletter', h: 'FOR STUDENTS', p: 'Browse every event from all four clubs in one place, with no login needed.' },
    { n: live, t: 'Events live', s: 'approved and public right now', h: 'FOR CLUBS', p: 'Create an event, submit it, and track its status and feedback from your dashboard.' },
    { n: review, t: 'In review', s: 'waiting for an admin decision', h: 'REVIEW', p: 'Two admins share one queue. Approve, reject or request changes, with a note.' },
    { n: CATEGORIES.length, t: 'Ways to publish', s: 'workshops, talks, hackathons and more', h: 'PUBLISHING', p: 'Only approved events appear on the homepage, events page and club pages.' }]
  return (
    <section>
      <div className="flex justify-between font-mono text-xs text-ink/60"><span>01 — By the numbers</span><span>Snapshot — {new Date().toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</span></div>
      <h2 data-scrub className="mt-6 max-w-3xl text-5xl font-bold leading-[.95] tracking-tighter sm:text-7xl"><Split text={"What we built\nthis year."} /></h2>
      <div className="mt-12 grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
        {cols.map(c => (
          <div key={c.h} className="stat-col border-t-2 border-ink pt-4">
            <p className="text-[clamp(4.5rem,9vw,8rem)] font-bold leading-[.95] tracking-tighter"><CountUp to={c.n} /></p>
            <p className="mt-4 font-semibold">{c.t}</p><p className="font-mono text-xs text-ink/55">{c.s}</p>
            <p className="mt-8 font-mono text-[11px] font-semibold tracking-wider">{c.h}</p><p className="mt-1 text-sm text-ink/65">{c.p}</p>
          </div>))}
      </div></section>)
}
