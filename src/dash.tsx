import { useState, FormEvent } from 'react'
import { Link, NavLink, Outlet, Navigate, useParams, useNavigate } from 'react-router-dom'
import { useStore, Draft } from './store'
import { CATEGORIES, Role, Status } from './mock'
import { Badge, LABEL, btn, ghost, input, clubName, fmt } from './ui'

export function Guard({ club }: { club: boolean }) {
  const { user, logout } = useStore()
  if (!user) return <Navigate to="/login" replace />
  if ((user.role === 'club_admin') !== club) return <Navigate to="/" replace />
  const links = club ? [['/club', 'Overview'], ['/club/new', 'New event']] : [['/admin', 'Review queue']]
  return (<div className="mx-auto grid max-w-6xl gap-8 px-5 py-10 md:grid-cols-[200px_1fr]">
    <aside className="space-y-1"><p className="font-bold">{user.name}</p><p className="mb-4 font-mono text-xs text-ink/60">{club ? clubName(user.club!) : user.role === 'primary_admin' ? 'Primary admin' : 'Secondary admin'}</p>
      {links.map(([to, t]) => <NavLink key={to} end to={to} className={({ isActive }) => `block rounded-lg px-3 py-2 font-mono text-sm ${isActive ? 'bg-ink text-white' : 'hover:bg-white'}`}>{t}</NavLink>)}
      <button onClick={logout} className="block px-3 py-2 font-mono text-sm text-ink/60 hover:text-ink">Log out</button></aside>
    <section><Outlet /></section></div>)
}
export function ClubHome() {
  const { events, user } = useStore(), mine = events.filter(e => e.club === user?.club), n = (s: Status) => mine.filter(e => e.status === s).length
  return (<><h1 className="text-3xl font-bold tracking-tight">Welcome, {clubName(user!.club!)}</h1>
    <div className="my-6 grid grid-cols-2 gap-3 sm:grid-cols-4">{(['published', 'pending', 'changes_requested', 'rejected'] as Status[]).map(s => <div key={s} className="rounded-xl bg-white p-4"><p className="text-3xl font-bold">{n(s)}</p><p className="font-mono text-xs text-ink/60">{LABEL[s]}</p></div>)}</div>
    <Link className={btn} to="/club/new">Create event</Link>
    <h2 className="mb-2 mt-10 text-xl font-bold">My submissions</h2>
    {mine.length ? mine.map(e => <div key={e.id} className="border-b border-ink/10 py-4"><Badge s={e.status} /> <strong className="ml-1">{e.title}</strong><p className="font-mono text-xs text-ink/60">{fmt(e.date)} · {e.venue}</p>
      {e.feedback && e.status !== 'published' && <p className="my-2 border-l-4 border-orange-400 pl-3 text-sm text-ink/70">Admin feedback: {e.feedback}</p>}
      {(e.status === 'draft' || e.status === 'changes_requested') && <Link className="font-mono text-sm text-violet underline" to={`/club/edit/${e.id}`}>Edit and submit</Link>}</div>)
      : <p className="py-6 text-ink/60">No submissions yet. Create your first event to get started.</p>}</>)
}
export function EventForm() {
  const { id } = useParams(), { events, user, save } = useStore(), nav = useNavigate(), old = events.find(e => e.id === id && e.club === user?.club)
  const [f, setF] = useState<Draft>({ title: old?.title ?? '', short: old?.short ?? '', category: old?.category ?? CATEGORIES[0], date: old?.date ?? '', venue: old?.venue ?? '', regUrl: old?.regUrl ?? '' })
  const [err, setErr] = useState<Record<string, string>>({})
  const set = (k: keyof Draft) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })
  const submit = (ev: FormEvent, send: boolean) => {
    ev.preventDefault(); const x: Record<string, string> = {}
    if (!f.title.trim()) x.title = 'Enter a title'; if (!f.short.trim()) x.short = 'Add a short description'; if (!f.venue.trim()) x.venue = 'Enter a venue'
    if (!f.date) x.date = 'Choose a date'; else if (send && new Date(f.date) < new Date(new Date().toDateString())) x.date = 'Date must be today or later'
    if (f.regUrl && !/^https?:\/\//i.test(f.regUrl)) x.regUrl = 'Link must start with http:// or https://'
    setErr(x); if (Object.keys(x).length) return
    save(f, send, id); nav('/club')
  }
  const Field = ({ k, label, type = 'text' }: { k: keyof Draft; label: string; type?: string }) => (<div><label className="font-mono text-sm" htmlFor={k}>{label}</label>
    <input id={k} type={type} className={input} value={f[k]} onChange={set(k)} aria-invalid={!!err[k]} />{err[k] && <p role="alert" className="font-mono text-xs text-red-700">{err[k]}</p>}</div>)
  return (<form className="max-w-xl space-y-4 rounded-2xl bg-white p-6" onSubmit={e => submit(e, true)} noValidate>
    <h1 className="text-2xl font-bold">{old ? 'Edit event' : 'Create event'}</h1>
    {old?.feedback && <p className="border-l-4 border-orange-400 pl-3 text-sm">Admin feedback: {old.feedback}</p>}
    <Field k="title" label="Event title" /><Field k="short" label="Short description" />
    <div><label className="font-mono text-sm" htmlFor="cat">Category</label><select id="cat" className={input} value={f.category} onChange={set('category')}>{CATEGORIES.map(c => <option key={c}>{c}</option>)}</select></div>
    <Field k="date" label="Date" type="date" /><Field k="venue" label="Venue" /><Field k="regUrl" label="Registration link (optional)" />
    <p className="font-mono text-xs text-ink/60">Club: {clubName(user!.club!)} (set from your login)</p>
    <div className="flex gap-3"><button className={btn}>Submit for approval</button><button type="button" className={ghost} onClick={e => submit(e as unknown as FormEvent, false)}>Save draft</button></div></form>)
}
export function AdminHome() {
  const { events } = useStore(), n = (s: Status) => events.filter(e => e.status === s).length, q = events.filter(e => e.status === 'pending')
  return (<><h1 className="text-3xl font-bold tracking-tight">Review queue</h1>
    <div className="my-6 grid grid-cols-2 gap-3 sm:grid-cols-4">{(['pending', 'published', 'changes_requested', 'rejected'] as Status[]).map(s => <div key={s} className="rounded-xl bg-white p-4"><p className="text-3xl font-bold">{n(s)}</p><p className="font-mono text-xs text-ink/60">{LABEL[s]}</p></div>)}</div>
    {q.length ? q.map(e => <Link key={e.id} to={`/admin/review/${e.id}`} className="mb-2 flex items-center justify-between rounded-xl bg-white p-4 hover:ring-2 hover:ring-violet"><span><strong>{e.title}</strong><span className="block font-mono text-xs text-ink/60">{clubName(e.club)} · {fmt(e.date)}</span></span><Badge s={e.status} /></Link>)
      : <p className="py-6 text-ink/60">Nothing is waiting for review.</p>}</>)
}
export function Review() {
  const { id } = useParams(), { events, decide } = useStore(), nav = useNavigate(), e = events.find(x => x.id === id), [note, setNote] = useState(''), [err, setErr] = useState('')
  if (!e) return <p>Event not found.</p>
  const act = (a: 'approve' | 'reject' | 'changes') => { const r = decide(e.id, a, note); r ? setErr(r) : nav('/admin') }
  return (<div className="max-w-2xl rounded-2xl bg-white p-6"><Badge s={e.status} /><h1 className="mt-2 text-3xl font-bold">{e.title}</h1>
    <p className="font-mono text-xs text-ink/60">{clubName(e.club)} · {fmt(e.date)} · {e.venue} · {e.category}</p><p className="my-4">{e.short}</p>
    {e.history.length > 0 && <ul className="mb-4 text-sm text-ink/70">{e.history.map((h, i) => <li key={i}>{h.by}: {h.action}{h.note ? ` (${h.note})` : ''}</li>)}</ul>}
    {e.status === 'pending' ? <><label htmlFor="n" className="font-mono text-sm">Note to the club (required to reject or request changes)</label>
      <textarea id="n" rows={3} className={input} value={note} onChange={x => setNote(x.target.value)} />{err && <p role="alert" className="font-mono text-sm text-red-700">{err}</p>}
      <div className="mt-4 flex flex-wrap gap-2"><button className={`${btn} !bg-emerald-700`} onClick={() => act('approve')}>Approve</button><button className={`${btn} !bg-red-700`} onClick={() => act('reject')}>Reject</button><button className={`${btn} !bg-orange-600`} onClick={() => act('changes')}>Request changes</button></div></>
      : <p className="font-mono text-sm text-ink/60">This event has already been decided.</p>}</div>)
}
export type { Role }
