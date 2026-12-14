import { useEffect, useRef, useState } from 'react'
import Lenis from 'lenis'
import { ArrowUp } from 'lucide-react'
// Floating back-to-top button: fades and springs in once you've scrolled, shows page progress as a ring, and glides to the top.
export default function ToTop() {
  const [show, setShow] = useState(false), ring = useRef<SVGCircleElement>(null)
  useEffect(() => {
    const on = () => {
      const max = Math.max(1, document.documentElement.scrollHeight - innerHeight)
      setShow(scrollY > 500); ring.current?.style.setProperty('stroke-dashoffset', String(138.2 * (1 - Math.min(1, scrollY / max))))
    }
    on(); addEventListener('scroll', on, { passive: true }); addEventListener('resize', on)
    return () => { removeEventListener('scroll', on); removeEventListener('resize', on) }
  }, [])
  const go = () => {
    const l = (window as unknown as { __lenis?: Lenis }).__lenis
    if (l) l.scrollTo(0, { duration: 1.7, easing: t => 1 - Math.pow(1 - t, 4) }); else scrollTo({ top: 0, behavior: 'smooth' })
  }
  return (
    <button type="button" aria-label="Back to top" data-magnetic tabIndex={show ? 0 : -1} className={`to-top ${show ? 'on' : ''}`} onClick={go}>
      <svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="22" className="ring-bg" /><circle ref={ring} cx="24" cy="24" r="22" className="ring" /></svg>
      <ArrowUp size={20} aria-hidden="true" />
    </button>)
}
