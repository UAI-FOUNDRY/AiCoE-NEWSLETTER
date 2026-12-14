import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import type { Announcement, AppNotification, Article, Opportunity } from './api'
import {
  ApiError,
  getAnnouncements,
  getArticles,
  getClubs,
  getCurrentUser,
  getEvents,
  getNotifications,
  getOpportunities,
  getSavedEventIds,
  manageEventLifecycle as manageEventLifecycleApi,
  markAllNotificationsRead as markAllNotificationsReadApi,
  markNotificationRead as markNotificationReadApi,
  joinClub as joinClubApi,
  leaveClub as leaveClubApi,
  loginUser,
  registerForEvent as registerForEventApi,
  removeSavedEventBookmark,
  reviewEvent,
  saveEvent,
  saveEventBookmark,
  TOKEN_KEY,
  toStoreUser,
} from './api'
import type { Club, Ev, Status, User } from './mock'

export type Draft = Omit<Ev, 'id' | 'club' | 'status' | 'history' | 'feedback'> & { isHistorical?: boolean }

/** The three sign-in audiences shown on the login page. */
export type LoginAudience = 'student' | 'club' | 'admin'
export const AUDIENCE_LABEL: Record<LoginAudience, string> = { student: 'Student', club: 'Club Representative', admin: 'Admin' }
export function audienceForUser(user: User): LoginAudience {
  if (user.role === 'club_admin') return 'club'
  if (user.role === 'primary_admin' || user.role === 'secondary_admin') return 'admin'
  return 'student'
}

interface Store {
  events: Ev[]
  clubs: Club[]
  articles: Article[]
  announcements: Announcement[]
  opportunities: Opportunity[]
  savedEventIds: string[]
  notifications: AppNotification[]
  unreadNotifications: number
  user: User | null
  authReady: boolean
  sessionExpired: boolean
  authError: string
  dataLoading: boolean
  dataError: string
  login: (email: string, password: string, audience?: LoginAudience) => Promise<User>
  logout: () => void
  save: (draft: Draft, submit: boolean, id?: string) => Promise<void>
  decide: (id: string, action: 'approve' | 'reject' | 'changes', note?: string) => Promise<string | null>
  manageEventLifecycle: (id: string, action: 'unpublish' | 'republish' | 'delete') => Promise<string | null>
  join: (clubId: number) => Promise<{ status?: string }>
  leave: (clubId: number) => Promise<void>
  register: (eventId: string) => Promise<{ alreadyRegistered: boolean }>
  toggleSaveEvent: (eventId: string) => Promise<boolean>
  markNotificationRead: (id: string, isRead?: boolean) => Promise<void>
  markAllNotificationsRead: () => Promise<void>
  refreshNotifications: () => Promise<void>
  refreshOpportunities: () => Promise<void>
  reload: () => Promise<void>
}

const Context = createContext<Store | null>(null)

export function useStore() {
  const store = useContext(Context)
  if (!store) throw new Error('useStore must be used within StoreProvider.')
  return store
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [events, setEvents] = useState<Ev[]>([])
  const [clubs, setClubs] = useState<Club[]>([])
  const [articles, setArticles] = useState<Article[]>([])
  const [announcements, setAnnouncements] = useState<Announcement[]>([])
  const [opportunities, setOpportunities] = useState<Opportunity[]>([])
  const [savedEventIds, setSavedEventIds] = useState<string[]>([])
  const [notifications, setNotifications] = useState<AppNotification[]>([])
  const [user, setUser] = useState<User | null>(null)
  const [authReady, setAuthReady] = useState(false)
  const [sessionExpired, setSessionExpired] = useState(false)
  const [authError, setAuthError] = useState('')
  const [dataLoading, setDataLoading] = useState(true)
  const [dataError, setDataError] = useState('')

  useEffect(() => {
    const expireSession = () => {
      localStorage.removeItem(TOKEN_KEY)
      localStorage.removeItem('aicoe_user')
      setUser(null)
      setAuthError('Your session expired. Please log in again.')
      setAuthReady(true)
      setSessionExpired(true)
    }
    window.addEventListener('aicoe:session-expired', expireSession)
    return () => window.removeEventListener('aicoe:session-expired', expireSession)
  }, [])

  const refreshNotifications = useCallback(async () => {
    if (!localStorage.getItem(TOKEN_KEY)) {
      setNotifications([])
      return
    }
    try {
      const result = await getNotifications()
      setNotifications(result.notifications)
    } catch {
      // ignore transient notification load failures
    }
  }, [])

  const refreshOpportunities = useCallback(async () => {
    try {
      const result = await getOpportunities()
      setOpportunities(result.opportunities)
    } catch {
      // handled on reload
    }
  }, [])

  const reload = useCallback(async () => {
    setDataLoading(true)
    const token = localStorage.getItem(TOKEN_KEY)
    const [eventResult, clubResult, articleResult, announcementResult, oppResult, savedResult, notifResult] = await Promise.allSettled([
      getEvents(),
      getClubs(),
      getArticles(),
      getAnnouncements(),
      getOpportunities(),
      token ? getSavedEventIds() : Promise.resolve({ savedEventIds: [] as string[] }),
      token ? getNotifications() : Promise.resolve({ unreadCount: 0, notifications: [] as AppNotification[] }),
    ])
    const errors: string[] = []
    if (eventResult.status === 'fulfilled') setEvents(eventResult.value.events)
    else {
      setEvents([])
      errors.push(`Events: ${eventResult.reason instanceof Error ? eventResult.reason.message : 'Could not load events.'}`)
    }
    if (clubResult.status === 'fulfilled') setClubs(clubResult.value.clubs)
    else {
      setClubs([])
      errors.push(`Clubs: ${clubResult.reason instanceof Error ? clubResult.reason.message : 'Could not load clubs.'}`)
    }
    if (articleResult.status === 'fulfilled') setArticles(articleResult.value.articles)
    else {
      setArticles([])
      errors.push(`Newsletter: ${articleResult.reason instanceof Error ? articleResult.reason.message : 'Could not load articles.'}`)
    }
    if (announcementResult.status === 'fulfilled') setAnnouncements(announcementResult.value.announcements)
    else {
      setAnnouncements([])
      errors.push(`Announcements: ${announcementResult.reason instanceof Error ? announcementResult.reason.message : 'Could not load announcements.'}`)
    }
    if (oppResult.status === 'fulfilled') setOpportunities(oppResult.value.opportunities)
    else setOpportunities([])
    if (savedResult.status === 'fulfilled') setSavedEventIds(savedResult.value.savedEventIds)
    else setSavedEventIds([])
    if (notifResult.status === 'fulfilled') setNotifications(notifResult.value.notifications)
    else setNotifications([])
    if (errors.length) console.error('Campus data failed to load:', errors.join(' '))
    setDataError(errors.join(' '))
    setDataLoading(false)
  }, [])

  useEffect(() => {
    let active = true
    const initialize = async () => {
      const token = localStorage.getItem(TOKEN_KEY)
      if (token) {
        try {
          const result = await getCurrentUser(token)
          if (active) setUser(toStoreUser(result.user))
        } catch (error) {
          if (error instanceof ApiError && error.status === 401) {
            localStorage.removeItem(TOKEN_KEY)
            localStorage.removeItem('aicoe_user')
          } else if (active) {
            setAuthError(error instanceof Error ? error.message : 'Could not verify your session.')
          }
        }
      }
      if (active) setAuthReady(true)
      if (active) await reload()
    }
    void initialize()
    return () => {
      active = false
    }
  }, [reload])

  const login = async (email: string, password: string, audience?: LoginAudience): Promise<User> => {
    const result = await loginUser(email, password)
    const mappedUser = toStoreUser(result.user)
    // The role tab is a check, not a permission: the account's real role always comes from the server.
    const actual = audienceForUser(mappedUser)
    if (audience && actual !== audience) {
      throw new Error(`This is a ${AUDIENCE_LABEL[actual]} account. Choose the "${AUDIENCE_LABEL[actual]}" tab to sign in.`)
    }
    localStorage.setItem(TOKEN_KEY, result.token)
    localStorage.removeItem('aicoe_user')
    setAuthError('')
    setSessionExpired(false)
    setUser(mappedUser)
    setAuthReady(true)
    void reload()
    return mappedUser
  }

  const logout = () => {
    localStorage.removeItem(TOKEN_KEY)
    localStorage.removeItem('aicoe_user')
    setUser(null)
    setSavedEventIds([])
    setNotifications([])
    setAuthError('')
    setSessionExpired(false)
    void reload()
  }

  const save: Store['save'] = async (draft, submit, id) => {
    if (!user || user.role !== 'club_admin' || !user.clubId || !user.representativePosition) {
      throw new Error('Only a designated Club President or Vice President can manage club events.')
    }
    const result = await saveEvent(draft, submit ? 'pending' : 'draft', id)
    setEvents(current => {
      const exists = current.some(event => event.id === result.event.id)
      return exists
        ? current.map(event => (event.id === result.event.id ? result.event : event))
        : [result.event, ...current]
    })
  }

  const decide: Store['decide'] = async (id, action, note = '') => {
    if (!user || user.role !== 'primary_admin') {
      return 'Only the COE Super Admin can approve or reject event submissions.'
    }
    try {
      const result = await reviewEvent(id, action, note)
      setEvents(current => current.map(event => (event.id === id ? result.event : event)))
      return null
    } catch (error) {
      return error instanceof Error ? error.message : 'The event decision could not be saved.'
    }
  }

  const manageEventLifecycle: Store['manageEventLifecycle'] = async (id, action) => {
    if (!user || user.role !== 'primary_admin') {
      return 'Only the COE Super Admin can manage event publication or deletion.'
    }
    try {
      const result = await manageEventLifecycleApi(id, action)
      setEvents(current => current.map(event => event.id === id ? result.event : event))
      return null
    } catch (error) {
      return error instanceof Error ? error.message : 'The event lifecycle action could not be saved.'
    }
  }

  const join = async (clubId: number) => {
    if (!user) throw new Error('Log in to join a club.')
    const res = await joinClubApi(clubId)
    const result = await getClubs()
    setClubs(result.clubs)
    return { status: res.status }
  }

  const leave = async (clubId: number) => {
    if (!user) throw new Error('Log in to leave a club.')
    await leaveClubApi(clubId)
    const result = await getClubs()
    setClubs(result.clubs)
  }

  const toggleSaveEvent = async (eventId: string) => {
    if (!user) throw new Error('Log in to save events.')
    const isSaved = savedEventIds.includes(eventId)
    if (isSaved) {
      await removeSavedEventBookmark(eventId)
      setSavedEventIds(current => current.filter(id => id !== eventId))
      return false
    }
    await saveEventBookmark(eventId)
    setSavedEventIds(current => (current.includes(eventId) ? current : [eventId, ...current]))
    return true
  }

  const markNotificationRead = async (id: string, isRead = true) => {
    await markNotificationReadApi(id, isRead)
    setNotifications(current => current.map(n => (n.id === id ? { ...n, isRead } : n)))
  }

  const markAllNotificationsRead = async () => {
    await markAllNotificationsReadApi()
    setNotifications(current => current.map(n => ({ ...n, isRead: true })))
  }

  const register = async (eventId: string) => {
    if (!user) throw new Error('Log in to register for an event.')
    const result = await registerForEventApi(eventId)
    if (!result.alreadyRegistered) {
      setEvents(current =>
        current.map(event =>
          event.id === eventId
            ? { ...event, registrationCount: (event.registrationCount ?? 0) + 1 }
            : event,
        ),
      )
    }
    return { alreadyRegistered: result.alreadyRegistered }
  }

  const unreadNotifications = notifications.filter(n => !n.isRead).length

  const value: Store = {
    events,
    clubs,
    articles,
    announcements,
    opportunities,
    savedEventIds,
    notifications,
    unreadNotifications,
    user,
    authReady,
    sessionExpired,
    authError,
    dataLoading,
    dataError,
    login,
    logout,
    save,
    decide,
    manageEventLifecycle,
    join,
    leave,
    register,
    toggleSaveEvent,
    markNotificationRead,
    markAllNotificationsRead,
    refreshNotifications,
    refreshOpportunities,
    reload,
  }

  return <Context.Provider value={value}>{children}</Context.Provider>
}

export type { Status }
