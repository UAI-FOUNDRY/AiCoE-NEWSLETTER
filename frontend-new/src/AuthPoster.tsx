import { useEffect, useState } from 'react'
import { TOKEN_KEY } from './api'

const API_ORIGIN = import.meta.env.VITE_API_URL || 'http://localhost:5000'

interface AuthPosterProps {
  posterUrl?: string
  alt: string
  className?: string
}

export function AuthPoster({ posterUrl, alt, className = '' }: AuthPosterProps) {
  const [src, setSrc] = useState<string>('')
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    if (!posterUrl) {
      setSrc('')
      setFailed(false)
      return
    }

    let cancelled = false
    let objectUrl = ''
    const controller = new AbortController()
    const token = localStorage.getItem(TOKEN_KEY)

    setFailed(false)
    fetch(`${API_ORIGIN}${posterUrl}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      signal: controller.signal,
    })
      .then(async response => {
        if (!response.ok) throw new Error('Poster unavailable')
        return response.blob()
      })
      .then(blob => {
        if (cancelled) return
        objectUrl = URL.createObjectURL(blob)
        setSrc(objectUrl)
      })
      .catch(error => {
        if (!cancelled && error?.name !== 'AbortError') {
          setFailed(true)
          setSrc('')
        }
      })

    return () => {
      cancelled = true
      controller.abort()
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [posterUrl])

  if (!posterUrl) return null
  if (failed) {
    return (
      <div className={`flex items-center justify-center rounded-xl border border-ink/10 bg-slate-50 px-4 py-6 text-xs font-mono text-ink/60 ${className}`}>
        Poster preview unavailable
      </div>
    )
  }
  if (!src) {
    return (
      <div className={`flex items-center justify-center rounded-xl border border-ink/10 bg-slate-50 px-4 py-6 text-xs font-mono text-ink/60 ${className}`}>
        Loading poster…
      </div>
    )
  }
  return <img src={src} alt={alt} className={className} />
}
