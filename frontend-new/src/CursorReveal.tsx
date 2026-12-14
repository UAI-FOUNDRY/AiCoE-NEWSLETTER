import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
// A small floating preview that follows the cursor (inertial, like a loupe) and shows the image or video
// for whatever the pointer is currently over - a recent-event card, a club tab, a nav link. Call `show()`
// on pointer-enter and `hide()` on pointer-leave; anything inside <CursorRevealProvider> can use the hook.
// Skipped entirely on touch devices and for prefers-reduced-motion, where hover previews don't make sense.
export type RevealItem = { img?: string; video?: string; label: string } | null
interface Ctx { show: (item: RevealItem) => void; hide: () => void; move: (e: { clientX: number; clientY: number }) => void }
const RevealCtx = createContext<Ctx>({ show: () => {}, hide: () => {}, move: () => {} })
export const useCursorReveal = () => useContext(RevealCtx)

export default function CursorRevealProvider({ children }: { children: ReactNode }) {
  const [item, setItem] = useState<RevealItem>(null)
  const boxRef = useRef<HTMLDivElement>(null)
  const enabled = useRef(typeof matchMedia !== 'undefined' && matchMedia('(pointer: fine)').matches && !matchMedia('(prefers-reduced-motion: reduce)').matches)
  const pos = useRef({ x: innerWidth ? innerWidth / 2 : 0, y: innerHeight ? innerHeight / 2 : 0, tx: 0, ty: 0 })

  useEffect(() => {
    if (!enabled.current) return
    let raf = 0
    const tick = () => {
      raf = requestAnimationFrame(tick)
      const p = pos.current
      p.x += (p.tx - p.x) * 0.18; p.y += (p.ty - p.y) * 0.18
      const el = boxRef.current
      if (el) el.style.transform = `translate3d(${p.x + 26}px,${p.y - 128}px,0)`
    }
    const move = (e: PointerEvent) => { pos.current.tx = e.clientX; pos.current.ty = e.clientY }
    addEventListener('pointermove', move, { passive: true })
    raf = requestAnimationFrame(tick)
    return () => { removeEventListener('pointermove', move); cancelAnimationFrame(raf) }
  }, [])

  const api: Ctx = {
    show: next => { if (enabled.current) setItem(next) },
    hide: () => setItem(null),
    move: e => { pos.current.tx = e.clientX; pos.current.ty = e.clientY },
  }

  return (<RevealCtx.Provider value={api}>
    {children}
    {enabled.current && <div ref={boxRef} aria-hidden className={`cursor-reveal ${item ? 'is-on' : ''}`}>
      {item && (item.video
        ? <video key={item.video} className="cursor-reveal-media" src={item.video} autoPlay muted loop playsInline />
        : item.img && <img key={item.img} className="cursor-reveal-media" src={item.img} alt="" />)}
      {item && <span className="cursor-reveal-label">{item.label}</span>}
    </div>}
  </RevealCtx.Provider>)
}
