import { type Ev } from './mock'
import { clubName, localDate } from './ui'
import { ArrowRight } from 'lucide-react'

// Stacked card row for the "Recent Events" section.
// Each card is position:sticky so they pile up as you scroll, and every card
// except the last one shrinks to 85 % via a scroll-driven animation when it
// leaves the viewport (CSS `view-timeline` / `animation-timeline: --card`).
// The card itself acts as the modal trigger (onOpen).

export function RecentStackCard({
  e,
  onOpen,
  isLast,
}: {
  e: Ev
  onOpen: (e: Ev) => void
  isLast: boolean
}) {
  const d = localDate(e.date)
  const day = String(d.getDate()).padStart(2, '0')
  const mon = d.toLocaleString('en', { month: 'short' }).toUpperCase()

  return (
    <article
      className={`rs-card${isLast ? ' rs-last' : ''}`}
      onClick={() => onOpen(e)}
      onKeyDown={k => {
        if (k.key === 'Enter' || k.key === ' ') { k.preventDefault(); onOpen(e) }
      }}
      tabIndex={0}
      role="button"
      aria-label={`${e.title}, view details`}
      aria-haspopup="dialog"
    >
      {/* Left — photo */}
      <figure className="rs-figure">
        {e.img ? (
          <img src={e.img} alt={e.title} loading="lazy" />
        ) : (
          <div className="rs-placeholder" aria-hidden />
        )}
      </figure>

      {/* Right — info */}
      <div className="rs-info">
        <span className="chip rs-chip">{e.category}</span>
        <p className="rs-subtitle">{clubName(e.club)}</p>

        {/* Big date */}
        <div className="rs-date-block">
          <b>{day}</b>
          <span>{mon}<br />{d.getFullYear()}</span>
        </div>

        <h3 className="rs-title">{e.title}</h3>
        <p className="rs-excerpt">{e.short}</p>

        <div className="rs-footer">
          <span className="rs-venue">{e.venue}</span>
          <span className="rs-arrow">
            <ArrowRight size={18} />
          </span>
        </div>
      </div>
    </article>
  )
}

export default function RecentStack({
  events,
  onOpen,
}: {
  events: Ev[]
  onOpen: (e: Ev) => void
}) {
  if (!events.length) return <p className="py-6 text-ink/60">Past events will show up here.</p>

  return (
    <div className="rs-list">
      {events.map((e, i) => (
        <RecentStackCard
          key={e.id}
          e={e}
          onOpen={onOpen}
          isLast={i === events.length - 1}
        />
      ))}
    </div>
  )
}
