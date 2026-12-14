import { useEffect, useRef, type ReactNode, type CSSProperties } from 'react'
// A physics-style cursor wrapper (same props as the 21st.dev MagneticCursor):
//  - a soft circle follows the pointer with easing and stretches along its direction of travel (velocity)
//  - elements marked data-magnetic (or matching `selector`) lean toward the pointer, and the circle grows and snaps toward them
//  - blendMode (default "exclusion") makes the circle auto-invert against whatever is under it
// Only runs for fine pointers (mouse/trackpad) and is skipped when the visitor prefers reduced motion.
interface Props { children: ReactNode; magneticFactor?: number; blendMode?: CSSProperties['mixBlendMode']; cursorSize?: number; selector?: string }
type Off = { x: number; y: number; tx: number; ty: number }
export function MagneticCursor({ children, magneticFactor = 0.5, blendMode = 'exclusion', cursorSize = 40, selector = '[data-magnetic]' }: Props) {
  const dot = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!matchMedia('(pointer: fine)').matches || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const el = dot.current!, root = document.documentElement, offs = new Map<HTMLElement, Off>()
    root.classList.add('has-mc')
    let tx = -200, ty = -200, x = -200, y = -200, px = -200, py = -200, s = 0, down = false, inside = false, hid = false, seen = false, active: HTMLElement | null = null, raf = 0, n = 0
    const pick = (t: Element | null) => {
      const a = (t?.closest(selector) as HTMLElement | null) ?? null
      if (a === active) return
      if (active) { const o = offs.get(active); if (o) { o.tx = 0; o.ty = 0 } }
      active = a; if (a && !offs.has(a)) offs.set(a, { x: 0, y: 0, tx: 0, ty: 0 })
    }
    const check = (t: Element | null) => { pick(t); hid = !!t?.closest('input,textarea,select') }
    const move = (e: PointerEvent) => { tx = e.clientX; ty = e.clientY; inside = true; if (!seen) { seen = true; x = px = tx; y = py = ty; el.style.opacity = '1' } check(e.target as Element) }
    const leave = () => { inside = false; pick(null) }
    const tick = () => {
      raf = requestAnimationFrame(tick)
      if (++n % 8 === 0 && inside) check(document.elementFromPoint(tx, ty)) // keeps hover correct while the page scrolls under a still pointer
      let gx = tx, gy = ty
      if (active) {
        const o = offs.get(active) ?? { x: 0, y: 0, tx: 0, ty: 0 }; offs.set(active, o); const r = active.getBoundingClientRect(), cx = r.left + r.width / 2 - o.x, cy = r.top + r.height / 2 - o.y
        o.tx = (tx - cx) * magneticFactor * 0.6; o.ty = (ty - cy) * magneticFactor * 0.6
        gx = tx + (cx - tx) * magneticFactor * 0.45; gy = ty + (cy - ty) * magneticFactor * 0.45
      }
      offs.forEach((o, a) => {
        o.x += (o.tx - o.x) * 0.16; o.y += (o.ty - o.y) * 0.16
        if (a !== active && Math.abs(o.x) < 0.05 && Math.abs(o.y) < 0.05 && o.tx === 0 && o.ty === 0) { a.style.translate = ''; offs.delete(a) } else a.style.translate = `${o.x.toFixed(2)}px ${o.y.toFixed(2)}px`
      })
      px = x; py = y; x += (gx - x) * 0.22; y += (gy - y) * 0.22
      const vx = x - px, vy = y - py, stretch = Math.min(Math.hypot(vx, vy) * 0.012, 0.45), ang = Math.atan2(vy, vx)
      s += ((!inside || hid ? 0 : down ? 0.75 : active ? 1.8 : 1) - s) * 0.18
      el.style.transform = `translate3d(${x - cursorSize / 2}px,${y - cursorSize / 2}px,0) rotate(${ang}rad) scale(${s * (1 + stretch)},${s * (1 - stretch * 0.6)})`
    }
    const dn = () => { down = true }, up = () => { down = false }
    addEventListener('pointermove', move, { passive: true }); addEventListener('pointerdown', dn); addEventListener('pointerup', up); root.addEventListener('mouseleave', leave)
    raf = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(raf); removeEventListener('pointermove', move); removeEventListener('pointerdown', dn); removeEventListener('pointerup', up); root.removeEventListener('mouseleave', leave)
      offs.forEach((_, a) => { a.style.translate = '' }); root.classList.remove('has-mc')
    }
  }, [magneticFactor, cursorSize, selector])
  return (<>{children}<div ref={dot} aria-hidden className="mc-dot" style={{ width: cursorSize, height: cursorSize, mixBlendMode: blendMode }} /></>)
}
