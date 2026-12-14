// Three recent-event photo cards layered and slightly rotated in the hero-right.
// Pure CSS — no JS animation — so it loads instantly and works everywhere.
// Clicking any card calls onOpen with that event.
import { type Ev } from './mock'
import { clubName, localDate } from './ui'

const ROTATIONS = ['-rotate-[4deg]', 'rotate-[1.5deg]', 'rotate-[6deg]']
const OFFSETS   = ['translate-x-8 -translate-y-4', '', '-translate-x-6 translate-y-3']
const Z         = ['z-10', 'z-20', 'z-30']

export default function HeroPhotoStack({
  events,
  onOpen,
}: {
  events: Ev[]
  onOpen: (e: Ev) => void
}) {
  const cards = events.slice(0, 3)
  if (!cards.length) return null

  return (
    <div className="hps-wrap" aria-label="Recent event highlights">
      {cards.map((e, i) => {
        const d = localDate(e.date)
        const top = i === cards.length - 1          // topmost / front card
        return (
          <button
            key={e.id}
            type="button"
            className={`hps-card ${ROTATIONS[i]} ${OFFSETS[i]} ${Z[i]} ${top ? 'hps-top' : ''}`}
            onClick={() => onOpen(e)}
            aria-label={`${e.title} – click to view details`}
          >
            {/* Photo */}
            <div
              className="hps-img"
              style={e.img ? { backgroundImage: `url(${e.img})` } : undefined}
              aria-hidden
            />
            {/* Gradient overlay */}
            <div className="hps-shade" aria-hidden />
            {/* Label */}
            <div className="hps-label">
              <span className="hps-cat">{e.category}</span>
              <p className="hps-title">{e.title}</p>
              <p className="hps-sub">
                {d.getDate()} {d.toLocaleString('en', { month: 'short' }).toUpperCase()} · {clubName(e.club)}
              </p>
            </div>
          </button>
        )
      })}
    </div>
  )
}
