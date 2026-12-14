import { ArrowRight } from 'lucide-react'
import type { CSSProperties } from 'react'
import type { Ev, Status } from './mock'
import { useCursorReveal } from './CursorReveal'
const CLUB_LABELS: Record<string, string> = {
  'ai-connectx': 'AI ConnectX',
  'ai-foundry': 'AI Foundry',
  'ai-builders': 'AI Builders',
  'ai-pulse': 'AI.Pulse',
}
export const clubName = (s: string) => CLUB_LABELS[s] ?? s.replace(/-/g, ' ')
export const fmt = (d: string) => d ? localDate(d).toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' }) : 'Date not provided'
export const LABEL: Record<Status, string> = { draft: 'Draft', pending: 'Pending', changes_requested: 'Changes requested', rejected: 'Rejected', published: 'Published', unpublished: 'Unpublished', deleted: 'Deleted' }
const tone: Record<Status, string> = { draft: 'bg-slate-200 text-slate-800', pending: 'bg-amber-100 text-amber-900', changes_requested: 'bg-orange-100 text-orange-900', rejected: 'bg-red-100 text-red-900', published: 'bg-emerald-100 text-emerald-900', unpublished: 'bg-violet/10 text-violet', deleted: 'bg-slate-300 text-slate-700' }
export const Badge = ({ s }: { s: Status }) => <span className={`font-mono text-xs px-2.5 py-1 rounded-full ${tone[s]}`}>{LABEL[s]}</span>
export const btn = 'inline-flex items-center justify-center rounded-full bg-ink px-5 py-2.5 font-mono text-sm text-white hover:bg-violet disabled:opacity-50'
export const ghost = 'inline-flex items-center justify-center rounded-full border border-current px-5 py-2.5 font-mono text-sm hover:bg-ink hover:text-white'
export const input = 'w-full rounded-lg border border-ink/20 bg-white px-3 py-2'
export function EventCard({ e, onOpen }: { e: Ev; onOpen: (e: Ev) => void }) {
  const d = localDate(e.date), day = String(d.getDate()).padStart(2, '0'), mon = d.toLocaleString('en', { month: 'short' }).toUpperCase()
  const reveal = useCursorReveal(), has = e.img || e.video
  return (
    <div role="button" tabIndex={0} onClick={() => onOpen(e)} onKeyDown={k => { if (k.key === 'Enter' || k.key === ' ') { k.preventDefault(); onOpen(e) } }}
      onPointerEnter={has ? () => reveal.show({ img: e.img, video: e.video, label: `${clubName(e.club)} · ${e.venue}` }) : undefined} onPointerLeave={has ? reveal.hide : undefined}
      className="ecard" aria-label={`${e.title}, view details`} aria-haspopup="dialog">
      <div className="flex items-center justify-between gap-2"><span className="chip">{e.category}</span><span className="text-xs font-medium text-ink/55">{clubName(e.club)}</span></div>
      <div className="ecard-date"><b>{day}</b><span>{mon}<br />{d.getFullYear()}</span></div>
      <h3>{e.title}</h3><p>{e.short}</p>
      <div className="ecard-foot"><span>{e.venue}</span><span className="arrow"><ArrowRight size={18} /></span></div>
    </div>)
}
// Local-date helpers (event dates are plain YYYY-MM-DD strings, so avoid UTC shifts).
export const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
export const localDate = (s: string) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d) }
// A past event shown over its photo. The photo is a background layer; the dark gradient keeps the text readable.
export function RecentCard({ e, onOpen }: { e: Ev; onOpen: (e: Ev) => void }) {
  const d = localDate(e.date), reveal = useCursorReveal()
  // Hovering a recent event floats a cursor-tracked preview of it (video if the event has one, else its photo).
  const enter = () => reveal.show({ img: e.img, video: e.video, label: `${clubName(e.club)} · ${e.venue}` })
  return (
    <div role="button" tabIndex={0} onClick={() => onOpen(e)} onKeyDown={k => { if (k.key === 'Enter' || k.key === ' ') { k.preventDefault(); onOpen(e) } }}
      onPointerEnter={enter} onPointerLeave={reveal.hide} className="rcard" aria-label={`${e.title}, view details`} aria-haspopup="dialog">
      <div className="rcard-bg" style={e.img ? { backgroundImage: `url(${e.img})` } : undefined} />
      <div className="rcard-shade" />
      <div className="rcard-body">
        <div className="flex items-center justify-between gap-2"><span className="chip">{e.category}</span><span className="text-xs font-semibold tracking-wider">{d.getDate()} {d.toLocaleString('en', { month: 'short' }).toUpperCase()} {d.getFullYear()}</span></div>
        <div className="mt-auto"><h3>{e.title}</h3><p>{clubName(e.club)} · {e.venue}</p></div>
      </div>
    </div>)
}
// Splits a heading into words so each one can slide in on its own as you scroll. Use "\n" for a line break.
export function Split({ text }: { text: string }) {
  let i = 0
  return <span aria-label={text.replace('\n', ' ')}>{text.split('\n').map((line, l) => <span key={l}>{l > 0 && <br />}
    {line.split(' ').map(w => <span key={i} aria-hidden className="sw-mask"><span className="sw-word" style={{ '--i': i++ } as CSSProperties}>{w}</span></span>)}</span>)}</span>
}
// Statement text that fills in word by word as you scroll. Wrap a word in *asterisks* to give it a highlighter mark.
export function Highlight({ text }: { text: string }) {
  return <span aria-label={text.replace(/\*/g, '')}>{text.split(' ').map((t, i) => {
    const m = t.startsWith('*')
    return <span key={i} aria-hidden className={`hl-word ${m ? 'mark' : ''}`} style={{ '--i': i } as CSSProperties}>{m ? t.replace(/\*/g, '') : t}</span>
  })}</span>
}
// Big centred intro for the selected club. Words rise in one by one and the club name gets a highlighter sweep (replays on every switch).
export function ClubIntro({ name, blurb }: { name: string; blurb: string }) {
  const n = name.split(' ').length
  return <p className="club-intro" aria-label={`${name}. ${blurb}`}>{`${name}. ${blurb}`.split(' ').map((w, i) =>
    <span key={i} aria-hidden className={`w ${i < n ? 'mark' : ''}`} style={{ '--i': i } as CSSProperties}>{w}</span>)}</p>
}
const pins = '   +@   +@   +@   +@   +@   +@   '
const body = Array.from({ length: 11 }, (_, y) => y === 0 || y === 10 ? '@'.repeat(32) : y === 5 ? '@' + '#'.repeat(11) + '  A  I  ' + '#'.repeat(12) + '@' : '@' + '#'.repeat(30) + '@')
export const Chip = () => <pre aria-hidden style={{ fontFamily: "ui-monospace,Menlo,Consolas,monospace" }} className="select-none text-[9px] leading-[10px] text-violet sm:text-[11px] sm:leading-[12px]">{[pins, ...body, pins].join('\n')}</pre>
