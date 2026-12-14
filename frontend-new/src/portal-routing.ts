import type { User } from './mock'

export type PortalPath = '/student' | '/president' | '/vice-president' | '/super-admin' | '/secondary-admin' | null

export function portalPathForUser(user: User | null | undefined): PortalPath {
  if (!user) return null
  if (user.role === 'guest') return '/student'
  if (user.role === 'primary_admin') return '/super-admin'
  if (user.role === 'secondary_admin') return '/secondary-admin'
  if (user.role === 'club_admin' && user.clubId) {
    if (user.representativePosition === 'president') return '/president'
    if (user.representativePosition === 'vice_president') return '/vice-president'
  }
  return null
}

const PUBLIC_DEEP_LINKS = new Set(['/events', '/clubs', '/calendar', '/newsletter', '/opportunities', '/account'])

function authorizedDeepLink(pathname: string, user: User): boolean {
  if (PUBLIC_DEEP_LINKS.has(pathname)) return true
  const portal = portalPathForUser(user)
  if (!portal) return false
  if (pathname === portal || pathname.startsWith(`${portal}/`)) return true
  if (user.role === 'club_admin' && (pathname === '/club' || pathname.startsWith('/club/'))) return true
  if (user.role === 'primary_admin') return pathname === '/admin' || pathname.startsWith('/admin/')
  if (user.role === 'secondary_admin') return pathname === '/admin' || pathname === '/admin/review' || pathname.startsWith('/admin/review/')
  return false
}

export function postLoginDestination(user: User, from?: { pathname?: string; search?: string; hash?: string } | null): string {
  // Students land back on the public feed; club representatives and admins go to their workspace.
  const fallback = user.role === 'guest' ? '/' : portalPathForUser(user) ?? '/'
  const pathname = from?.pathname
  if (!pathname || pathname === '/login' || pathname === '/register' || pathname.startsWith('//') || pathname.includes('\\')) return fallback
  if (pathname === '/') return '/'
  if (!authorizedDeepLink(pathname, user)) return fallback
  return `${pathname}${from?.search ?? ''}${from?.hash ?? ''}`
}
