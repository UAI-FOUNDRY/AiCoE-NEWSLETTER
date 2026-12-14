import { useLocation } from 'react-router-dom'
import type { Ev, Status } from './mock'

const CLUB_LABELS: Record<string, string> = {
  'ai-connectx': 'AI ConnectX',
  'ai-foundry': 'AI Foundry',
  'ai-builders': 'AI Builders',
  'ai-pulse': 'AI.Pulse',
}
export const clubName = (s: string) => CLUB_LABELS[s] ?? s.replace(/-/g, ' ')

// Local-date helpers (event dates are plain YYYY-MM-DD strings, so avoid UTC shifts).
export const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
export const localDate = (s: string) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d) }

// One date style across the whole site: "19 Dec 2026" and "19 Dec 2026, 5:30 pm".
const LOCALE = 'en-IN'
const asDate = (value: string | Date) => value instanceof Date ? value : /^\d{4}-\d{2}-\d{2}$/.test(value) ? localDate(value) : new Date(value)
export const fmt = (value?: string | Date | null) => {
  if (!value) return 'Date not provided'
  const d = asDate(value)
  return Number.isNaN(d.getTime()) ? String(value) : d.toLocaleDateString(LOCALE, { day: 'numeric', month: 'short', year: 'numeric' })
}
export const fmtDateTime = (value?: string | Date | null) => {
  if (!value) return ''
  const d = asDate(value)
  return Number.isNaN(d.getTime()) ? String(value) : d.toLocaleString(LOCALE, { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' })
}
export const timeAgo = (value?: string | null) => {
  if (!value) return ''
  const d = asDate(value), days = Math.floor((Date.now() - d.getTime()) / 86_400_000)
  if (Number.isNaN(days)) return ''
  if (days <= 0) return 'Today'
  if (days === 1) return 'Yesterday'
  if (days < 7) return `${days} days ago`
  return fmt(d)
}
export const isPastEvent = (e: Pick<Ev, 'date'>) => !!e.date && e.date < ymd(new Date())
export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

export const LABEL: Record<Status, string> = { draft: 'Draft', pending: 'Pending', changes_requested: 'Changes requested', rejected: 'Rejected', published: 'Published', unpublished: 'Unpublished', deleted: 'Deleted' }
const tone: Record<Status, string> = { draft: 'bg-slate-200 text-slate-800', pending: 'bg-amber-100 text-amber-900', changes_requested: 'bg-orange-100 text-orange-900', rejected: 'bg-red-100 text-red-900', published: 'bg-emerald-100 text-emerald-900', unpublished: 'bg-brand/10 text-brand', deleted: 'bg-slate-300 text-slate-700' }
export const Badge = ({ s }: { s: Status }) => <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${tone[s]}`}>{LABEL[s]}</span>

export const btn = 'inline-flex items-center justify-center gap-1.5 rounded-lg bg-brand px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-50'
export const ghost = 'inline-flex items-center justify-center gap-1.5 rounded-lg border border-ink/15 bg-white px-4 py-2.5 text-sm font-semibold text-ink hover:border-brand/40 hover:text-brand disabled:cursor-not-allowed disabled:opacity-50'
export const input = 'w-full rounded-lg border border-ink/15 bg-white px-3 py-2.5 text-[0.95rem] placeholder:text-ink/45 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20'

// A link to the login page that brings the visitor back to where they were after signing in.
export function useLoginLink(mode: 'login' | 'register' = 'login') {
  const { pathname, search, hash } = useLocation()
  return { to: mode === 'login' ? '/login' : '/register', state: { from: { pathname, search, hash } } }
}

// A past event shown over its photo. The photo is a background layer; the dark gradient keeps the text readable.
export function RecentCard({ e, onOpen }: { e: Ev; onOpen: (e: Ev) => void }) {
  return (
    <button type="button" onClick={() => onOpen(e)} className="rcard" aria-label={`${e.title}, view details`} aria-haspopup="dialog">
      <span className="rcard-bg" style={e.img ? { backgroundImage: `url(${e.img})` } : undefined} />
      <span className="rcard-shade" />
      <span className="rcard-body">
        <span className="flex items-center justify-between gap-2"><span className="chip">{e.category}</span><span className="text-xs font-semibold">{fmt(e.date)}</span></span>
        <span className="mt-auto block text-left"><span className="block text-xl font-bold leading-tight">{e.title}</span><span className="mt-1 block text-sm opacity-85">{clubName(e.club)} · {e.venue}</span></span>
      </span>
    </button>)
}
