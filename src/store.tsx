import { createContext, useContext, useState, ReactNode } from 'react'
import { SEED, USERS, Ev, Status, User } from './mock'
export type Draft = Omit<Ev, 'id' | 'club' | 'status' | 'history' | 'feedback'>
interface Store {
  events: Ev[]; user: User | null
  login: (email: string) => boolean; logout: () => void
  save: (d: Draft, submit: boolean, id?: string) => void
  decide: (id: string, action: 'approve' | 'reject' | 'changes', note?: string) => string | null
}
const Ctx = createContext<Store>(null as unknown as Store)
export const useStore = () => useContext(Ctx)
export function StoreProvider({ children }: { children: ReactNode }) {
  const [events, setEvents] = useState<Ev[]>(SEED)
  const [user, setUser] = useState<User | null>(null)
  const login = (email: string) => { const u = USERS.find(x => x.email === email.trim().toLowerCase()); if (u) setUser(u); return !!u }
  const save: Store['save'] = (d, submit, id) => {
    const status: Status = submit ? 'pending' : 'draft'
    if (id) setEvents(es => es.map(x => x.id === id && x.club === user?.club ? { ...x, ...d, status } : x))
    else setEvents(es => [{ ...d, id: crypto.randomUUID(), club: user!.club!, status, history: [] }, ...es]) // club comes from the logged-in user, never from the form
  }
  const decide: Store['decide'] = (id, action, note = '') => {
    const ev = events.find(x => x.id === id)
    if (!ev || ev.status !== 'pending') return 'Another admin has already handled this event.'
    if (action !== 'approve' && !note.trim()) return 'Add a note so the club knows what to fix.'
    const status: Status = action === 'approve' ? 'published' : action === 'reject' ? 'rejected' : 'changes_requested'
    setEvents(es => es.map(x => x.id === id ? { ...x, status, feedback: note, history: [...x.history, { by: user!.name, action, note }] } : x))
    return null
  }
  return <Ctx.Provider value={{ events, user, login, logout: () => setUser(null), save, decide }}>{children}</Ctx.Provider>
}
