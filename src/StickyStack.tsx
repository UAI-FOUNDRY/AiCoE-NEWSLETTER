import { useState } from 'react'
import { AnimatePresence, motion, animate, useMotionValue, useTransform, type PanInfo } from 'framer-motion'
import { ArrowRight } from 'lucide-react'
// A stack of sticky notes. Drag the top one sideways (or press an arrow key) and it is thrown off the stack
// with spring physics while the next notes settle forward. Release early and it springs back.
const NOTES = [
  { bg: 'var(--hl)', tag: 'aicoe®', body: 'We bring four student AI clubs, their events and their news into one newsletter, reviewed before it goes public.', bold: 'Every event, approved. Every club, visible.' },
  { bg: '#ffc8e2', tag: '01 — Clubs', body: 'AI ConnectX, AI Foundry, AI Builders and AI Pulse, all in one place.', bold: "Pick a club and see what it's up to." },
  { bg: '#c4f3dc', tag: '02 — Events', body: 'Search workshops, talks and hackathons. Tap any card for the details.', bold: 'Never miss a session.' },
  { bg: '#c6e4ff', tag: '03 — Publish', body: 'Club admins submit events. An admin reviews each one before it appears.', bold: 'Nothing goes live unchecked.' }]
type Ctx = { depth: number; dir: number }
const variants = {
  enter: { scale: 0.86, y: 46, opacity: 0 },
  rest: ({ depth }: Ctx) => ({ scale: 1 - depth * 0.055, y: depth * 20, opacity: 1 - depth * 0.1, rotate: depth === 0 ? 0 : depth % 2 ? 3.5 : -3.5 }),
  exit: ({ dir }: Ctx) => ({ x: dir * 620, rotate: dir * 20, opacity: 0, transition: { duration: 0.65, ease: [0.22, 1, 0.36, 1] as const } }),
}
function Note({ n, depth, dir, onSwipe }: { n: typeof NOTES[number]; depth: number; dir: number; onSwipe: (d: number) => void }) {
  const x = useMotionValue(0), rot = useTransform(x, [-280, 0, 280], [-12, 0, 12]), top = depth === 0
  const end = (_: unknown, i: PanInfo) => { if (Math.abs(i.offset.x) > 110 || Math.abs(i.velocity.x) > 550) onSwipe(i.offset.x > 0 ? 1 : -1); else animate(x, 0, { type: 'spring', stiffness: 320, damping: 30 }) }
  return (
    <motion.div className="note-pos" variants={variants} custom={{ depth, dir }} initial="enter" animate="rest" exit="exit" transition={{ type: 'spring', stiffness: 220, damping: 26, mass: 0.9 }} style={{ zIndex: 10 - depth }}>
      <motion.article className={`note ${top ? 'is-top' : ''}`} style={{ background: n.bg, x, rotate: rot, touchAction: 'pan-y' }} drag={top ? 'x' : false} dragElastic={0.8} dragMomentum={false} onDragEnd={end}>
        <p className="text-lg font-bold tracking-tight">{n.tag}</p>
        <p className="mt-3 text-[13px] leading-snug">{n.body}</p>
        <p className="mt-4 text-[13px] font-bold leading-snug">{n.bold}</p>
      </motion.article>
    </motion.div>)
}
export default function StickyStack() {
  const [order, setOrder] = useState([0, 1, 2, 3]), [dir, setDir] = useState(1)
  const go = (d: number) => { setDir(d); setOrder(o => [...o.slice(1), o[0]]) }
  return (
    <div className="flex flex-col items-center gap-4 md:items-end">
      <div className="sticky-stack" role="group" aria-roledescription="carousel" aria-label="Sticky notes. Drag the top note sideways or use the arrow keys." tabIndex={0}
        onKeyDown={e => { if (e.key === 'ArrowRight') go(1); if (e.key === 'ArrowLeft') go(-1) }}>
        <AnimatePresence custom={{ depth: 0, dir }} initial={false}>
          {order.slice(0, 3).map((id, depth) => <Note key={id} n={NOTES[id]} depth={depth} dir={dir} onSwipe={go} />)}
        </AnimatePresence>
      </div>
      <div className="flex items-center gap-3 text-xs font-medium text-ink/60">
        <span className="flex gap-1.5" aria-hidden>{NOTES.map((_, i) => <i key={i} className={`h-1.5 rounded-full bg-ink transition-all duration-500 ${i === order[0] ? 'w-6 opacity-90' : 'w-1.5 opacity-25'}`} />)}</span>
        <span>Swipe the note</span><button type="button" aria-label="Next note" className="note-next" onClick={() => go(1)}><ArrowRight size={14} /></button>
      </div>
    </div>)
}
