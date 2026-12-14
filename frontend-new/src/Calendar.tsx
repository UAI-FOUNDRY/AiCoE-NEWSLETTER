import { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { Club, Ev } from './mock'
import { Badge, clubName, localDate, ymd } from './ui'

// One colour per club so the calendar can be read at a glance.
const TONE: Record<string, string> = { 'ai-connectx': '#f9c4de', 'ai-foundry': '#c4f3dc', 'ai-builders': '#c6e4ff', 'ai-pulse': '#ffe9a8' }
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

export default function Calendar({ events, clubs, onOpen }: { events: Ev[]; clubs: Club[]; onOpen: (e: Ev) => void }) {
  const now = new Date(), today = ymd(now)
  const [cur, setCur] = useState(new Date(now.getFullYear(), now.getMonth(), 1)), [sel, setSel] = useState<string | null>(null)
  const byDay = useMemo(() => { const m: Record<string, Ev[]> = {}; events.forEach(e => (m[e.date] ??= []).push(e)); return m }, [events])
  const y = cur.getFullYear(), mo = cur.getMonth(), lead = cur.getDay(), total = new Date(y, mo + 1, 0).getDate()
  const cells = Array.from({ length: Math.ceil((lead + total) / 7) * 7 }, (_, i) => { const n = i - lead + 1; return n >= 1 && n <= total ? ymd(new Date(y, mo, n)) : null })
  const monthKey = `${y}-${String(mo + 1).padStart(2, '0')}`
  const list = sel ? byDay[sel] ?? [] : events.filter(e => e.date.startsWith(monthKey)).sort((a, b) => a.date.localeCompare(b.date))
  const move = (n: number) => { setCur(new Date(y, mo + n, 1)); setSel(null) }
  const title = cur.toLocaleString('en', { month: 'long', year: 'numeric' })
  return (
    <div className="cal grid gap-6 lg:grid-cols-[1.7fr_1fr]">
      <div className="cal-card">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h3 className="cal-title" aria-live="polite">{title}</h3>
          <div className="flex items-center gap-2">
            <button type="button" className="cal-nav cal-today" onClick={() => { setCur(new Date(now.getFullYear(), now.getMonth(), 1)); setSel(today) }}>Today</button>
            <button type="button" className="cal-nav" aria-label="Previous month" onClick={() => move(-1)}><ChevronLeft size={18} /></button>
            <button type="button" className="cal-nav" aria-label="Next month" onClick={() => move(1)}><ChevronRight size={18} /></button>
          </div>
        </div>
        <div className="cal-grid" role="grid" aria-label={title}>
          {DAYS.map(d => <div key={d} className="cal-head" role="columnheader">{d}</div>)}
          {cells.map((k, i) => {
            if (!k) return <div key={i} className="cal-cell cal-empty" />
            const evs = byDay[k] ?? [], n = Number(k.slice(8))
            return (
              <div key={k} role="gridcell" className={`cal-cell ${k === today ? 'is-today' : ''} ${k === sel ? 'is-sel' : ''}`}>
                <button type="button" className="cal-day" aria-pressed={k === sel} aria-label={`${localDate(k).toDateString()}, ${evs.length} event${evs.length === 1 ? '' : 's'}`} onClick={() => setSel(k)}>{n}</button>
                <div className="cal-evs">
                  {evs.slice(0, 2).map(e => <button key={e.id} type="button" className="cal-ev" style={{ background: TONE[e.club] ?? '#e5e7eb' }} title={e.title} onClick={() => onOpen(e)}>{e.title}</button>)}
                  {evs.length > 2 && <button type="button" className="cal-more" onClick={() => setSel(k)}>+{evs.length - 2} more</button>}
                </div>
                {evs.length > 0 && <span className="cal-dots" aria-hidden>{evs.slice(0, 3).map(e => <i key={e.id} style={{ background: TONE[e.club] ?? '#9ca3af' }} />)}</span>}
              </div>)
          })}
        </div>
        <ul className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-xs font-medium text-ink/70" aria-label="Colour key">
          {clubs.map(c => <li key={c.slug} className="flex items-center gap-2"><i className="h-3 w-3 rounded-full" style={{ background: TONE[c.slug] ?? '#9ca3af' }} />{c.name}</li>)}
        </ul>
      </div>
      <aside className="cal-card cal-agenda" aria-label="Events list">
        <p className="mb-1 text-xs font-semibold tracking-widest text-ink/55">{sel ? localDate(sel).toLocaleDateString('en', { weekday: 'long', day: 'numeric', month: 'long' }).toUpperCase() : `ALL EVENTS IN ${cur.toLocaleString('en', { month: 'long' }).toUpperCase()}`}</p>
        {list.length ? <ul className="mt-3 space-y-2">{list.map(e => {
          const d = localDate(e.date)
          return <li key={e.id}>
            <article className="rounded-xl border border-ink/10 bg-white/70 p-3">
              <div className="flex items-start gap-3">
                <span className="agenda-date shrink-0" style={{ background: TONE[e.club] ?? '#e5e7eb' }}><b>{d.getDate()}</b>{d.toLocaleString('en', { month: 'short' })}</span>
                <div className="min-w-0 flex-1">
                  <h4 className="font-semibold">{e.title}</h4>
                  <p className="mt-1 text-xs text-ink/60">{d.toLocaleDateString('en', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p>
                  <p className="mt-1 text-xs text-ink/60">{clubName(e.club)} · {e.venue}</p>
                  <p className="mt-2 text-sm leading-6 text-ink/75">{e.short}</p>
                  <div className="mt-2"><Badge s={e.status} /></div>
                  {e.img && <img src={e.img} alt="" loading="lazy" className="mt-3 max-h-40 w-full rounded-lg object-cover" />}
                  <button type="button" className="mt-3 text-sm font-semibold underline underline-offset-2" onClick={() => onOpen(e)}>View event details</button>
                </div>
              </div>
            </article>
          </li>
        })}</ul> : <p className="mt-4 text-sm text-ink/60">{sel ? 'No events scheduled for this date.' : 'No events this month.'}</p>}
      </aside>
    </div>)
}
