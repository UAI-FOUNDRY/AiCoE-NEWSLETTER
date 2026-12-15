import { useCallback, useEffect, useState, type ChangeEvent, type FormEvent } from 'react'
import { Link, NavLink, Outlet, Navigate, useParams, useNavigate, useLocation } from 'react-router-dom'
import {
  ImageOff,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Clock,
  Download,
  Eye,
  FileText,
  History,
  LayoutDashboard,
  LogOut,
  PlusCircle,
  Settings,
  ShieldAlert,
  Users,
  XCircle,
} from 'lucide-react'
import { useStore, Draft } from './store'
import { CATEGORIES, Ev, Role, Status } from './mock'
import { Badge, LABEL, btn, ghost, input, clubName, fmt, fmtDateTime } from './ui'
import { assignClubRepresentatives, deleteClubNewsletter, getAdminFeedback, getAdminStats, getClubMemberships, getClubNewsletters, getClubRepresentativeOptions, getEventRegistrations, publishAnnouncement, publishClubNewsletter, reviewClubMembership, reviewFeedback, saveClubNewsletter } from './api'
import type { AdminStats, ManagedArticle, ClubMembershipHistoryItem, ClubMembershipRecord, ClubRepresentativeOptions, EventRegistration, NewsletterCoverUpload, NewsletterInput, StudentFeedbackItem } from './api'
import { portalPathForUser } from './portal-routing'
import { AuthPoster } from './AuthPoster'
import { registrationsToCsv } from './registration-csv'
import NewsletterContent from './NewsletterContent'

export function PortalGuard({ role, position }: { role: 'guest' | 'club_admin' | 'primary_admin' | 'secondary_admin'; position?: 'president' | 'vice_president' }) {
  const { user, authReady } = useStore()
  const location = useLocation()
  if (!authReady) return <p className="mx-auto max-w-6xl px-5 py-20 text-center">Checking your session…</p>
  if (!user) return <Navigate to="/login" replace state={{ from: { pathname: location.pathname, search: location.search, hash: location.hash } }} />
  const destination = portalPathForUser(user)
  if (!destination) return <Navigate to="/portal-unavailable" replace />
  if (user.role !== role || (role === 'club_admin' && user.representativePosition !== position)) return <Navigate to={destination} replace />
  return <Outlet />
}

export function Guard({ club, primaryOnly = false, position }: { club: boolean; primaryOnly?: boolean; position?: 'president' | 'vice_president' }) {
  const { user, logout, authReady } = useStore()
  const navigate = useNavigate()
  const location = useLocation()
  if (!authReady) return <p className="mx-auto max-w-6xl px-5 py-20 text-center">Checking your session…</p>
  if (!user) return <Navigate to="/login" replace state={{ from: { pathname: location.pathname, search: location.search, hash: location.hash } }} />
  const portal = portalPathForUser(user)
  if (primaryOnly && user.role !== 'primary_admin') return <Navigate to={portal ?? '/portal-unavailable'} replace />
  if (club ? user.role !== 'club_admin' || !user.clubId || !user.representativePosition || (position && user.representativePosition !== position) : user.role === 'club_admin' || user.role === 'guest') return <Navigate to={portal ?? '/portal-unavailable'} replace />

  const links = club
    ? [
        { to: portal ?? '/portal-unavailable', label: 'Dashboard', icon: LayoutDashboard },
        { to: `${portal ?? '/portal-unavailable'}/new`, label: 'Submit Event', icon: PlusCircle },
        { to: '/account', label: 'Account Settings', icon: Settings },
      ]
    : [
        { to: user.role === 'primary_admin' ? '/super-admin' : '/secondary-admin', label: 'Admin Dashboard', icon: LayoutDashboard },
        ...(user.role === 'primary_admin' ? [{ to: '/super-admin/representatives', label: 'Club Representatives', icon: Users }] : []),
        { to: '/account', label: 'Account Settings', icon: Settings },
      ]

  const roleSubtitle = club
    ? `${user.representativePosition === 'president' ? 'Club President' : 'Club Vice President'} · ${clubName(user.club!)}`
    : user.role === 'primary_admin'
      ? 'COE Super Admin'
      : 'Secondary Admin'

  return (
    <div className="mx-auto grid max-w-7xl grid-cols-1 gap-5 px-5 py-6 md:grid-cols-[248px_minmax(0,1fr)] md:gap-7 md:py-10">
      <aside className="h-fit min-w-0 rounded-2xl border border-ink/10 bg-white p-2 shadow-sm md:sticky md:top-28 md:p-5">
        <div className="hidden border-b border-ink/10 pb-4 md:block">
          <p className="font-mono text-[11px] uppercase tracking-widest text-ink/60">Signed in</p>
          <p className="mt-1 text-base font-bold text-ink">{user.name}</p>
          <p className="mt-0.5 text-xs font-medium text-brand">{roleSubtitle}</p>
          <p className="mt-1 truncate font-mono text-[11px] text-ink/60">{user.email}</p>
        </div>
        <nav aria-label="Portal navigation" className="flex gap-1 overflow-x-auto md:mt-4 md:block md:space-y-1">
          {links.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              end
              to={to}
              className={({ isActive }) =>
                `flex shrink-0 items-center gap-2.5 whitespace-nowrap rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                  isActive ? 'bg-brand text-white shadow-sm' : 'text-ink/75 hover:bg-slate-100 hover:text-ink'
                }`
              }
            >
              <Icon size={16} aria-hidden />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>
        <button
          type="button"
          onClick={() => { navigate('/', { replace: true }); setTimeout(logout, 0) }}
          className="mt-4 hidden w-full md:flex items-center gap-2.5 rounded-xl border border-ink/10 px-3.5 py-2.5 text-sm font-medium text-ink/70 hover:border-red-200 hover:bg-red-50 hover:text-red-700"
        >
          <LogOut size={16} aria-hidden />
          <span>Log out</span>
        </button>
      </aside>
      <section className="min-w-0">
        <Outlet />
      </section>
    </div>
  )
}

function StatCard({ label, value, tone = 'default' }: { label: string; value: number | string; tone?: 'default' | 'amber' | 'emerald' | 'red' }) {
  const dot = { amber: 'bg-amber-400', emerald: 'bg-emerald-500', red: 'bg-red-500', default: 'bg-brand/35' }[tone]
  return (
    <div className="rounded-2xl border border-ink/10 bg-white p-4 shadow-sm">
      <p className="flex items-center gap-2 text-xs font-medium text-ink/65"><span className={`h-2 w-2 shrink-0 rounded-full ${dot}`} aria-hidden />{label}</p>
      <p className="mt-2 text-3xl font-bold tracking-tight text-ink">{value}</p>
    </div>
  )
}

function EventRegistrationPanel({ eventId }: { eventId: string }) {
  const { user } = useStore()
  const [registrations, setRegistrations] = useState<EventRegistration[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const canView = user?.role === 'primary_admin' || (
    user?.role === 'club_admin' && !!user.clubId && !!user.representativePosition
  )

  useEffect(() => {
    let active = true
    if (!canView) {
      setLoading(false)
      return () => { active = false }
    }
    setLoading(true)
    setError('')
    void getEventRegistrations(eventId)
      .then(result => { if (active) setRegistrations(result.registrations) })
      .catch(reason => { if (active) setError(reason instanceof Error ? reason.message : 'Could not load student registrations.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [eventId, canView])

  if (!canView) return null

  const exportCsv = () => {
    const blob = new Blob([`\uFEFF${registrationsToCsv(registrations)}`], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = `event-${eventId}-registrations.csv`
    document.body.appendChild(anchor)
    anchor.click()
    anchor.remove()
    URL.revokeObjectURL(url)
  }

  return (
    <section className="rounded-xl border border-ink/10 bg-white p-4" aria-label="Event registrations">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-bold">Registered students <span className="font-mono text-sm font-normal text-ink/60">({loading ? '…' : registrations.length})</span></h3>
          <p className="mt-1 text-xs text-ink/60">Students who registered for this event.</p>
        </div>
        <button type="button" className={ghost} disabled={loading || !!error} onClick={exportCsv}>
          <Download size={15} className="mr-1.5" aria-hidden />Export CSV
        </button>
      </div>
      {error ? <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>
        : loading ? <p className="mt-3 text-sm text-ink/60">Loading registrations…</p>
          : registrations.length === 0 ? <p className="mt-3 text-sm text-ink/60">No students have registered for this event.</p>
            : <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[560px] text-left text-sm">
                <thead><tr className="border-b border-ink/10 font-mono text-xs uppercase text-ink/60"><th className="py-2 pr-4">Student</th><th className="py-2 pr-4">Email</th><th className="py-2">Registered</th></tr></thead>
                <tbody className="divide-y divide-ink/10">{registrations.map(registration => (
                  <tr key={registration.registrationId}>
                    <td className="py-2.5 pr-4">{registration.studentName}</td>
                    <td className="py-2.5 pr-4">{registration.studentEmail}</td>
                    <td className="py-2.5">{fmtDateTime(registration.registeredAt)}</td>
                  </tr>
                ))}</tbody>
              </table>
            </div>}
    </section>
  )
}

export function ClubHome() {
  const { events, user, dataLoading, dataError, reload } = useStore()
  const location = useLocation()
  const notice = (location.state as { notice?: string } | null)?.notice
  const [filter, setFilter] = useState<'all' | Status>('all')
  const [expandedId, setExpandedId] = useState<string | null>(null)

  const mine = events.filter(e => e.club === user?.club)
  const count = (s: Status) => mine.filter(e => e.status === s).length
  const visible = filter === 'all' ? mine : mine.filter(e => e.status === filter)
  const positionTitle = user?.representativePosition === 'president' ? 'Club President' : 'Club Vice President'
  const portal = portalPathForUser(user)

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-ink/10 bg-white p-6 shadow-sm">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-brand">Club dashboard</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight">{clubName(user!.club!)}</h1>
          <p className="mt-1.5 text-sm text-ink/70">Welcome back, {user!.name.split(' ')[0]}. You are signed in as <strong className="font-semibold text-ink">{positionTitle}</strong>. Submit events and track their review here.</p>
        </div>
        <Link className={btn} to={`${portal}/new`}>
          <PlusCircle size={16} className="mr-2" aria-hidden />
          Submit new event
        </Link>
      </div>

      {notice && (
        <div role="status" className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <CheckCircle2 size={18} aria-hidden />
          <span>{notice}</span>
        </div>
      )}
      {dataError && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {dataError}
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
        <StatCard label="Submitted" value={mine.length} />
        <StatCard label="Pending" value={count('pending')} tone="amber" />
        <StatCard label="Published" value={count('published')} tone="emerald" />
        <StatCard label="Rejected" value={count('rejected')} tone="red" />
        <StatCard label="Changes requested" value={count('changes_requested')} tone="amber" />
        <StatCard label="Unpublished" value={count('unpublished')} />
      </div>

      <div className="rounded-2xl border border-ink/10 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ink/10 pb-4">
          <div>
            <h2 className="text-xl font-bold tracking-tight">Club submissions</h2>
            <p className="mt-1 text-xs text-ink/60">Only your assigned club&apos;s submissions are shown here. Super Admin approval is required before publication.</p>
          </div>
          <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Filter submissions by status">
            {(['all', 'pending', 'published', 'unpublished', 'rejected', 'changes_requested', 'draft'] as const).map(tab => (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={filter === tab}
                onClick={() => setFilter(tab)}
                className={`rounded-full px-3 py-1.5 font-mono text-xs transition ${
                  filter === tab ? 'bg-brand text-white' : 'bg-slate-100 text-ink/70 hover:bg-slate-200'
                }`}
              >
                {tab === 'all' ? `All (${mine.length})` : `${LABEL[tab]} (${count(tab)})`}
              </button>
            ))}
          </div>
        </div>

        {dataLoading && !mine.length ? (
          <p className="py-8 text-center text-sm text-ink/60">Loading club submissions…</p>
        ) : visible.length ? (
          <div className="mt-4 space-y-4">
            {visible.map(e => {
              const isExpanded = expandedId === e.id
              return (
                <article key={e.id} className="rounded-xl border border-ink/10 bg-slate-50/50 p-4 transition hover:border-ink/20">
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div className="flex flex-1 gap-4">
                      {e.posterUrl && (
                        <AuthPoster
                          posterUrl={e.posterUrl}
                          alt={`${e.title} poster`}
                          className="h-24 w-24 shrink-0 rounded-xl border border-ink/10 bg-white object-cover"
                        />
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge s={e.status} />
                          <span className="font-mono text-xs text-ink/60">{e.category}</span>
                        </div>
                        <h3 className="mt-2 text-lg font-bold text-ink">{e.title}</h3>
                        <p className="mt-1 font-mono text-xs text-ink/60">
                          {fmt(e.date)} · {e.time || 'Time not set'} · {e.venue} · {e.expectedParticipants ?? '—'} expected
                          {typeof e.registrationCount === 'number' ? ` · ${e.registrationCount} registered` : ''}
                        </p>
                        <p className={`mt-2 text-sm leading-6 text-ink/75 ${isExpanded ? 'whitespace-pre-wrap' : 'line-clamp-2'}`}>
                          {e.short}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setExpandedId(isExpanded ? null : e.id)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-ink/20 px-3.5 py-1.5 text-xs font-semibold text-ink hover:bg-white"
                      >
                        <Eye size={14} aria-hidden />
                        {isExpanded ? 'Hide details' : 'View details'}
                      </button>
                      {(e.status === 'draft' || e.status === 'changes_requested' || e.status === 'rejected') && (
                        <Link
                          className="inline-flex items-center rounded-lg bg-brand px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-brand-dark"
                          to={`${portal}/edit/${e.id}`}
                        >
                          Edit &amp; resubmit
                        </Link>
                      )}
                    </div>
                  </div>

                  {e.feedback && e.status !== 'published' && (
                    <div className="mt-3 rounded-lg border-l-4 border-red-400 bg-red-50/70 px-3.5 py-2.5 text-sm text-red-900">
                      <span className="font-semibold">
                        {e.status === 'rejected' ? 'Rejection reason: ' : 'Admin feedback: '}
                      </span>
                      {e.feedback}
                    </div>
                  )}

                  {isExpanded && (
                    <div className="mt-4 space-y-3 border-t border-ink/10 pt-4 text-sm">
                      {e.posterUrl && (
                        <div>
                          <p className="mb-2 font-mono text-xs uppercase tracking-wider text-ink/60">Uploaded poster</p>
                          <AuthPoster
                            posterUrl={e.posterUrl}
                            alt={`${e.title} full poster`}
                            className="max-h-72 rounded-xl border border-ink/10 bg-white object-contain"
                          />
                        </div>
                      )}
                      {e.history.length > 0 && (
                        <div>
                          <p className="mb-1.5 font-mono text-xs uppercase tracking-wider text-ink/60">Review history</p>
                          <ul className="space-y-1 text-xs text-ink/70">
                            {e.history.map((h, i) => (
                              <li key={i}>
                                <strong>{h.by}</strong>: {h.action}
                                {h.note ? ` — ${h.note}` : ''}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                      <EventRegistrationPanel eventId={e.id} />
                    </div>
                  )}
                </article>
              )
            })}
          </div>
        ) : (
          <p className="py-8 text-center text-sm text-ink/60">No submissions match this filter. Create an event to submit for review.</p>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <ClubMembershipsPanel clubId={user?.clubId ?? null} />
        <ClubAnnouncementForm onPublished={reload} />
      </div>
      <ClubNewslettersPanel />
    </div>
  )
}

function ClubNewslettersPanel() {
  const [articles, setArticles] = useState<ManagedArticle[]>([])
  const [form, setForm] = useState<NewsletterInput>({ title: '', summary: '', content: '', category: 'Club News', featured: false })
  const [editing, setEditing] = useState<string | undefined>()
  const [preview, setPreview] = useState(false)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [coverImage, setCoverImage] = useState<NewsletterCoverUpload | null>(null)
  const [existingCoverUrl, setExistingCoverUrl] = useState<string | null>(null)
  const [coverRemoved, setCoverRemoved] = useState(false)
  const load = useCallback(async () => {
    setLoading(true)
    try { setArticles((await getClubNewsletters()).articles) }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not load club newsletters.') }
    finally { setLoading(false) }
  }, [])
  useEffect(() => { void load() }, [load])
  const reset = () => { setForm({ title: '', summary: '', content: '', category: 'Club News', featured: false }); setEditing(undefined); setCoverImage(null); setExistingCoverUrl(null); setCoverRemoved(false) }
  const selectCover = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return
    if (!['image/png', 'image/jpeg'].includes(file.type) || file.size > 5 * 1024 * 1024) {
      setError('Choose a PNG, JPG, or JPEG cover no larger than 5 MB.')
      event.target.value = ''
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCoverImage({ data: reader.result, mimeType: file.type as NewsletterCoverUpload['mimeType'] })
        setCoverRemoved(false)
        setError('')
      }
    }
    reader.readAsDataURL(file)
  }
  const save = async (publish: boolean) => {
    if (!form.title.trim() || !form.content.trim()) { setError('Enter a title and newsletter content.'); return }
    setSaving(true); setError(''); setNotice('')
    try {
      await saveClubNewsletter(form, editing, publish, coverImage ?? (coverRemoved ? null : undefined))
      const wasPublished = articles.some(article => article.id === editing && article.publishedAt)
      reset(); await load(); setNotice(publish ? 'Newsletter published immediately.' : wasPublished ? 'Newsletter changes saved.' : 'Draft saved.')
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not save newsletter.') }
    finally { setSaving(false) }
  }
  const edit = (article: ManagedArticle) => { setEditing(article.id); setForm({ title: article.title, summary: article.summary, content: article.content, category: article.category, featured: article.featured }); setCoverImage(null); setExistingCoverUrl(article.coverImageUrl ?? null); setCoverRemoved(false); setError('') }
  const remove = async (id: string) => {
    if (!window.confirm('Delete this club newsletter? This cannot be undone.')) return
    try { await deleteClubNewsletter(id); await load(); setNotice('Newsletter deleted.'); if (editing === id) reset() }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not delete newsletter.') }
  }
  const publishDraft = async (id: string) => {
    try { await publishClubNewsletter(id); await load(); setNotice('Newsletter published immediately.') }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not publish newsletter.') }
  }
  return <section className="rounded-2xl border border-ink/10 bg-white p-6 shadow-sm">
    <div className="border-b border-ink/10 pb-4"><h2 className="text-xl font-bold tracking-tight">Newsletter Management</h2><p className="mt-1 text-xs text-ink/60">Create, preview, edit, publish, or delete stories for your club. Published stories go live immediately without admin approval.</p></div>
    {notice && <p role="status" className="mt-3 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}{error && <p role="alert" className="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
    <form className="mt-4 grid gap-3" onSubmit={e => { e.preventDefault(); void save(true) }}>
      <div className="grid gap-3 sm:grid-cols-2"><label className="text-xs">Title<input className={input} maxLength={200} value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} /></label><label className="text-xs">Category<input className={input} maxLength={80} value={form.category} onChange={e => setForm({ ...form, category: e.target.value })} /></label></div>
      <label className="text-xs">Summary (optional)<textarea className={input} rows={2} maxLength={1000} value={form.summary} onChange={e => setForm({ ...form, summary: e.target.value })} /></label>
      <div><label className="text-xs" htmlFor="newsletter-cover">Cover image (PNG, JPG, JPEG · max 5 MB)</label><input id="newsletter-cover" type="file" accept=".png,.jpg,.jpeg,image/png,image/jpeg" className={input} onChange={selectCover} /><p className="mt-1 text-xs text-ink/55">Optional. Newsletter body supports Markdown headings (#), paragraphs, lists, emphasis and links.</p>{(coverImage?.data || (existingCoverUrl && !coverRemoved)) && <img className="mt-3 aspect-video max-h-64 rounded-xl object-cover" src={coverImage?.data ?? `${import.meta.env.VITE_API_URL || 'http://localhost:5000'}${existingCoverUrl}`} alt="Newsletter cover preview" />}{(coverImage || existingCoverUrl) && !coverRemoved && <button type="button" className="mt-2 text-xs underline" onClick={() => { setCoverImage(null); setExistingCoverUrl(null); setCoverRemoved(true) }}>Remove cover image</button>}</div>
      <label className="text-xs">Newsletter content<textarea className={input} rows={8} maxLength={50000} value={form.content} onChange={e => setForm({ ...form, content: e.target.value })} placeholder={'# Story heading\n\nWrite paragraphs here.\n\n- Add list items\n\n[Read more](https://example.com)'} /></label>
      <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={form.featured} onChange={e => setForm({ ...form, featured: e.target.checked })} />Feature this story</label>
      <div className="flex flex-wrap gap-2"><button type="button" className={ghost} onClick={() => setPreview(true)}>Preview</button><button type="button" className={ghost} disabled={saving} onClick={() => void save(false)}>{editing ? 'Save changes' : 'Save draft'}</button><button type="submit" className={btn} disabled={saving}>{saving ? 'Saving…' : 'Publish now'}</button>{editing && <button type="button" className={ghost} onClick={reset}>Cancel edit</button>}</div>
    </form>
    <div className="mt-6 space-y-3"><h3 className="font-mono text-xs uppercase tracking-wider text-ink/55">Your club newsletters</h3>{loading ? <p className="text-sm text-ink/60">Loading…</p> : articles.length ? articles.map(article => <article key={article.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-ink/10 p-4"><div><p className="font-semibold">{article.title}</p><p className="text-xs text-ink/60">{article.publishedAt ? `Published ${new Date(article.publishedAt).toLocaleDateString()}` : 'Draft'} · {article.category}</p></div><div className="flex gap-2"><button type="button" className={ghost} onClick={() => edit(article)}>Edit</button>{!article.publishedAt && <button type="button" className={ghost} onClick={() => void publishDraft(article.id)}>Publish</button>}<button type="button" className="rounded-full border border-red-200 px-3 py-1.5 text-xs text-red-700" onClick={() => void remove(article.id)}>Delete</button></div></article>) : <p className="text-sm text-ink/60">No club newsletters yet.</p>}</div>
    {preview && <div className="fixed inset-0 z-[70] grid place-items-center bg-ink/60 p-4" role="dialog" aria-modal="true" aria-label="Newsletter preview"><article className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-mist p-5 sm:p-7"><button className="float-right underline" type="button" onClick={() => setPreview(false)}>Close preview</button>{(coverImage?.data || (existingCoverUrl && !coverRemoved)) && <img className="mt-10 aspect-video w-full rounded-xl object-cover" src={coverImage?.data ?? `${import.meta.env.VITE_API_URL || 'http://localhost:5000'}${existingCoverUrl}`} alt="Newsletter cover preview" />}<p className="mt-4 font-mono text-xs uppercase text-ink/50">{form.category || 'Club News'} · Preview</p><h2 className="mt-3 text-3xl font-bold">{form.title || 'Untitled newsletter'}</h2><p className="mt-3 text-ink/70">{form.summary}</p><NewsletterContent className="mt-6 leading-7" content={form.content || 'Your newsletter content will appear here.'} /></article></div>}
  </section>
}

type EventFieldKey = 'title' | 'date' | 'time' | 'venue' | 'regUrl' | 'img' | 'video'

function EventField({
  k,
  label,
  type = 'text',
  value,
  error,
  onChange,
}: {
  k: EventFieldKey
  label: string
  type?: string
  value: string
  error?: string
  onChange: (event: ChangeEvent<HTMLInputElement>) => void
}) {
  return (
    <div>
      <label className="mb-1.5 block text-sm font-semibold text-ink/85" htmlFor={k}>{label}</label>
      <input id={k} type={type} className={input} value={value} onChange={onChange} aria-invalid={!!error} />
      {error && <p role="alert" className="mt-1 font-mono text-xs text-red-700">{error}</p>}
    </div>
  )
}

// Vercel caps request bodies at 4.5 MB; a 3 MB image is about 4 MB once encoded for upload.
const MAX_POSTER_MB = 3

export function EventForm() {
  const { id } = useParams(), { events, user, save, dataLoading } = useStore(), nav = useNavigate(), old = events.find(e => e.id === id && e.club === user?.club)
  const portal = portalPathForUser(user)
  const fromEvent = (o?: Ev): Draft => ({ title: o?.title ?? '', short: o?.short ?? '', category: o?.category ?? CATEGORIES[0], date: o?.date ?? '', time: o?.time ?? '', expectedParticipants: o?.expectedParticipants ?? null, venue: o?.venue ?? '', regUrl: o?.regUrl ?? '', img: o?.img ?? '', video: o?.video ?? '', isHistorical: o ? (!o.date || o.date < new Date().toISOString().slice(0, 10)) : false })
  const [f, setF] = useState<Draft>(() => fromEvent(old))
  const [loadedId, setLoadedId] = useState(old?.id)
  // When the page is opened directly (e.g. after a refresh), events arrive after the first render: fill the form once they do.
  if (old && loadedId !== old.id) { setLoadedId(old.id); setF(fromEvent(old)) }
  const [poster, setPoster] = useState<{ data: string; mimeType: string; name?: string } | undefined>()
  const [err, setErr] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)
  const set = (k: keyof Draft) => (e: { target: { value: string } }) =>
    setF(current => ({ ...current, [k]: k === 'expectedParticipants' ? (e.target.value ? Number(e.target.value) : null) : e.target.value }))

  const selectPoster = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return
    if (!['image/png', 'image/jpeg'].includes(file.type) || file.size > MAX_POSTER_MB * 1024 * 1024) {
      setErr(current => ({ ...current, poster: `Choose a PNG, JPG, or JPEG poster no larger than ${MAX_POSTER_MB} MB.` }))
      event.target.value = ''
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPoster({ data: reader.result, mimeType: file.type, name: file.name })
        setErr(current => ({ ...current, poster: '' }))
      }
    }
    reader.readAsDataURL(file)
  }

  if (id && !old && dataLoading) return <p className="rounded-2xl border border-ink/10 bg-white p-6 text-sm text-ink/60">Loading event…</p>
  if (id && !old) return <p>Event not found in your assigned club. <Link className="underline" to={portal ?? '/portal-unavailable'}>Return to your submissions</Link></p>
  if (old && !['draft', 'changes_requested', 'rejected'].includes(old.status)) return <p>This event is no longer editable. <Link className="underline" to={portal ?? '/portal-unavailable'}>Return to your submissions</Link></p>

  const submit = async (send: boolean) => {
    const x: Record<string, string> = {}
    if (!f.title.trim()) x.title = 'Enter an event title'
    if (!f.short.trim()) x.short = 'Add a full event description'
    if (!f.venue.trim()) x.venue = 'Enter a venue'
    const today = new Date().toISOString().slice(0, 10)
    if (!f.isHistorical && !f.date) x.date = 'Choose a date for an upcoming event'
    if (f.isHistorical && f.date && f.date >= today) x.date = 'Historical event date must be before today'
    if (!f.isHistorical && f.date && f.date < today) x.date = 'Choose historical event mode for a past date'
    if (!f.isHistorical && !f.time) x.time = 'Choose an event time for an upcoming event'
    if (send && (f.expectedParticipants == null || !Number.isInteger(f.expectedParticipants) || f.expectedParticipants < 0 || f.expectedParticipants > 100000)) x.expectedParticipants = 'Enter a whole number from 0 to 100,000'
    if (send && !poster && !old?.posterUrl) x.poster = `Add a PNG, JPG, or JPEG event poster (max ${MAX_POSTER_MB} MB)`
    if (f.regUrl && !/^https?:\/\//i.test(f.regUrl)) x.regUrl = 'Link must start with http:// or https://'
    if (f.img && !/^https?:\/\//i.test(f.img)) x.img = 'Image link must start with http:// or https://'
    if (f.video && !/^https?:\/\//i.test(f.video)) x.video = 'Video link must start with http:// or https://'
    setErr(x)
    if (Object.keys(x).length) return

    setSaving(true)
    try {
      await save({ ...f, ...(poster ? { poster: { data: poster.data, mimeType: poster.mimeType } } : {}) }, send, id)
      nav(portal ?? '/portal-unavailable', {
        state: {
          notice: send
            ? `"${f.title.trim()}" submitted for COE Super Admin approval.`
            : `"${f.title.trim()}" saved as a draft.`,
        },
      })
    } catch (error) {
      setErr({ form: error instanceof Error ? error.message : 'Could not save the event.' })
    } finally {
      setSaving(false)
    }
  }

  const submitEvent = (event: FormEvent<HTMLFormElement>) => { event.preventDefault(); void submit(true) }

  return (
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_300px]">
    <form className="space-y-5 rounded-2xl border border-ink/10 bg-white p-6 shadow-sm sm:p-8" onSubmit={submitEvent} noValidate>
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-brand">{clubName(user!.club!)}</p>
        <h1 className="mt-1 text-2xl font-bold">{old ? 'Edit event submission' : 'Submit event for approval'}</h1>
        <p className="mt-1 text-sm text-ink/65">
          Fill in the details below. Every submission is reviewed by the COE Super Admin before it appears on the site.
        </p>
      </div>

      {old?.feedback && (
        <div className="rounded-lg border-l-4 border-orange-400 bg-orange-50 px-3.5 py-2.5 text-sm text-orange-950">
          <strong>Admin feedback:</strong> {old.feedback}
        </div>
      )}

      <h2 className="form-section">Basics</h2>
      <EventField k="title" label="Event title" value={f.title} error={err.title} onChange={set('title')} />

      <div>
        <label className="mb-1.5 block text-sm font-semibold text-ink/85" htmlFor="short">Full event description</label>
        <textarea
          id="short"
          rows={4}
          className={input}
          value={f.short}
          onChange={set('short')}
          placeholder="Describe the agenda, speakers, learning outcomes, and target audience."
          aria-invalid={!!err.short}
        />
        {err.short && <p role="alert" className="mt-1 font-mono text-xs text-red-700">{err.short}</p>}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="mb-1.5 block text-sm font-semibold text-ink/85" htmlFor="cat">Category</label>
          <select id="cat" className={input} value={f.category} onChange={set('category')}>
            {CATEGORIES.map(c => <option key={c}>{c}</option>)}
          </select>
        </div>
        <div>
          <label className="mb-1.5 block text-sm font-semibold text-ink/85" htmlFor="participants">Expected participants</label>
          <input id="participants" type="number" min="0" max="100000" className={input} value={f.expectedParticipants ?? ''} onChange={set('expectedParticipants')} />
          {err.expectedParticipants && <p role="alert" className="mt-1 font-mono text-xs text-red-700">{err.expectedParticipants}</p>}
        </div>
      </div>

      <h2 className="form-section">Date and venue</h2>
      <label className="flex items-center gap-2 text-sm text-ink/80">
        <input
          type="checkbox"
          checked={!!f.isHistorical}
          onChange={e => setF({ ...f, isHistorical: e.target.checked, date: e.target.checked && f.date >= new Date().toISOString().slice(0, 10) ? '' : f.date })}
        />
        This is a historical event (date and time optional)
      </label>

      <div className="grid gap-4 sm:grid-cols-2">
        <EventField k="date" label={f.isHistorical ? 'Event date (optional)' : 'Event date'} type="date" value={f.date} error={err.date} onChange={set('date')} />
        <EventField k="time" label={f.isHistorical ? 'Start time (optional)' : 'Start time'} type="time" value={f.time} error={err.time} onChange={set('time')} />
      </div>

      <EventField k="venue" label="Venue" value={f.venue} error={err.venue} onChange={set('venue')} />

      <h2 className="form-section">Poster and links</h2>
      <div>
        <label className="mb-1.5 block text-sm font-semibold text-ink/85" htmlFor="poster">Event poster (PNG, JPG, JPEG · max {MAX_POSTER_MB} MB)</label>
        <input id="poster" type="file" accept=".png,.jpg,.jpeg,image/png,image/jpeg" className={`${input} cursor-pointer file:mr-3 file:cursor-pointer file:rounded-md file:border-0 file:bg-brand/10 file:px-3 file:py-1.5 file:text-sm file:font-semibold file:text-brand hover:file:bg-brand/15`} onChange={selectPoster} />
        {err.poster && <p role="alert" className="mt-1 font-mono text-xs text-red-700">{err.poster}</p>}
        {poster && (
          <div className="mt-3">
            <p className="mb-1 font-mono text-xs text-emerald-800">Selected poster: {poster.name}</p>
            <img src={poster.data} alt="Selected poster preview" className="max-h-56 rounded-xl border border-ink/10 object-contain" />
          </div>
        )}
        {old?.posterUrl && !poster && (
          <div className="mt-3">
            <p className="mb-1 font-mono text-xs text-ink/60">Stored poster (retained unless replaced):</p>
            <AuthPoster posterUrl={old.posterUrl} alt={`${old.title} stored poster`} className="max-h-56 rounded-xl border border-ink/10 object-contain" />
          </div>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <EventField k="regUrl" label="Registration link (optional)" value={f.regUrl} error={err.regUrl} onChange={set('regUrl')} />
        <EventField k="img" label="External image URL (optional)" value={f.img ?? ''} error={err.img} onChange={set('img')} />
      </div>
      <EventField k="video" label="Event video URL (optional)" value={f.video ?? ''} error={err.video} onChange={set('video')} />

      <p className="border-t border-ink/10 pt-4 text-xs text-ink/60">This event will be published under <strong>{clubName(user!.club!)}</strong>, the club linked to your account.</p>
      {err.form && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">{err.form}</p>}

      <div className="flex flex-wrap gap-3">
        <button className={btn} disabled={saving}>{saving ? 'Submitting…' : 'Submit for approval'}</button>
        <button type="button" className={ghost} disabled={saving} onClick={() => void submit(false)}>Save draft</button>
        <Link className="inline-flex items-center px-2 text-sm font-semibold text-ink/65 hover:text-brand" to={portal ?? '/portal-unavailable'}>Cancel</Link>
      </div>
    </form>
    <aside className="space-y-4 xl:sticky xl:top-28">
      <section className="rounded-2xl border border-ink/10 bg-white p-5 shadow-sm">
        <h2 className="text-base font-bold">Before you submit</h2>
        <ul className="mt-3 space-y-2.5 text-sm text-ink/75">
          {['A clear title and a full description: agenda, speakers and who it is for', 'Date, start time and venue', 'Expected participants. Registrations close when this number is reached', `A poster as PNG or JPG, up to ${MAX_POSTER_MB} MB`].map(t =>
            <li key={t} className="flex gap-2.5"><CheckCircle2 size={16} aria-hidden className="mt-0.5 shrink-0 text-emerald-600" />{t}</li>)}
        </ul>
      </section>
      <section className="rounded-2xl border border-ink/10 bg-white p-5 shadow-sm">
        <h2 className="text-base font-bold">What happens next</h2>
        <ol className="mt-3 space-y-2 text-sm text-ink/75">
          <li><strong className="text-ink">1.</strong> The COE Super Admin reviews your event.</li>
          <li><strong className="text-ink">2.</strong> Once approved, it is published on the campus feed.</li>
          <li><strong className="text-ink">3.</strong> If changes are requested, you will see the note on your dashboard and can edit and resubmit.</li>
        </ol>
        <p className="mt-3 text-xs text-ink/60">Not ready yet? Save a draft and finish it later.</p>
      </section>
    </aside>
    </div>
  )
}

export function AdminHome() {
  const { events, user, dataLoading, dataError, manageEventLifecycle } = useStore()
  const location = useLocation()
  const notice = (location.state as { notice?: string } | null)?.notice
  const base = user?.role === 'primary_admin' ? '/super-admin' : '/secondary-admin'

  const [stats, setStats] = useState<AdminStats | null>(null)
  const [statsLoading, setStatsLoading] = useState(true)
  const [statsError, setStatsError] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | Status>('pending')
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedEvent, setSelectedEvent] = useState<Ev | null>(null)
  const [actionNotice, setActionNotice] = useState('')
  const [actionError, setActionError] = useState('')

  useEffect(() => {
    let active = true
    setStatsLoading(true)
    setStatsError('')
    getAdminStats()
      .then(result => {
        if (active) setStats(result.stats)
      })
      .catch(error => {
        if (active) setStatsError(error instanceof Error ? error.message : 'Could not load database statistics.')
      })
      .finally(() => {
        if (active) setStatsLoading(false)
      })
    return () => {
      active = false
    }
  }, [events])

  const countByStatus = (status: Status) => events.filter(e => e.status === status).length
  const activeEvents = events.filter(e => e.status !== 'deleted')
  const totalEvents = activeEvents.length
  const pendingEvents = countByStatus('pending')
  const publishedEvents = countByStatus('published')
  const rejectedEvents = countByStatus('rejected')
  const totalRegistrations = stats?.totalRegistrations ?? events.reduce((sum, e) => sum + (e.registrationCount ?? 0), 0)
  const adminTabs: Array<'all' | Status> = ['pending', 'all', 'published', 'unpublished', 'rejected', 'changes_requested', 'draft']
  if (user?.role === 'primary_admin') adminTabs.push('deleted')
  const normalizedQuery = searchQuery.trim().toLowerCase()
  const visibleEvents = (statusFilter === 'all' ? activeEvents : events.filter(e => e.status === statusFilter))
    .filter(e => !normalizedQuery || `${e.title} ${e.short} ${e.category} ${e.venue} ${clubName(e.club)}`.toLowerCase().includes(normalizedQuery))
    .slice()
    .sort((a, b) => Number(b.id) - Number(a.id))

  const clubAnalytics = ['ai-foundry', 'ai-builders', 'ai-pulse', 'ai-connectx'].map(slug => {
    const clubEvents = activeEvents.filter(e => e.club === slug)
    return {
      slug,
      name: clubName(slug),
      eventCount: clubEvents.length,
      publishedCount: clubEvents.filter(e => e.status === 'published').length,
      registrations: clubEvents.reduce((sum, e) => sum + (e.registrationCount ?? 0), 0),
    }
  })

  const recentActivity = events
    .flatMap(e => e.history.map(h => ({ ...h, eventId: e.id, eventTitle: e.title, club: e.club })))
    .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))
    .slice(0, 5)

  const runLifecycle = async (event: Ev, action: 'unpublish' | 'republish' | 'delete') => {
    if (action === 'delete' && !window.confirm(`Soft-delete “${event.title}”? It will disappear from public listings. Its event record, registrations, and review history will be preserved.`)) return
    setActionError('')
    setActionNotice('')
    const error = await manageEventLifecycle(event.id, action)
    if (error) {
      setActionError(error)
      return
    }
    const labels = {
      unpublish: `“${event.title}” is now unpublished. Its registrations were preserved.`,
      republish: `“${event.title}” is published again.`,
      delete: `“${event.title}” was soft-deleted; registrations and review history were preserved.`,
    }
    setActionNotice(labels[action])
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-ink/10 bg-white p-6 shadow-sm">
        <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-brand">
          {user?.role === 'primary_admin' ? 'Super Admin dashboard' : 'Admin dashboard'}
        </p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight">Campus Operations &amp; Event Review</h1>
        <p className="mt-2 text-sm text-ink/65">
          {user?.role === 'primary_admin'
            ? 'Review club event submissions, inspect posters and full descriptions, and approve or reject events.'
            : 'Monitor campus event submissions and statistics. Only the COE Super Admin can approve or reject events.'}
        </p>
        </div>
        {user?.role === 'primary_admin' && pendingEvents > 0 && (
          <button type="button" className={btn} onClick={() => document.getElementById('admin-submissions')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}>
            <ClipboardList size={16} aria-hidden />Review {pendingEvents} pending
          </button>
        )}
      </div>

      {(notice || actionNotice) && (
        <div role="status" className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <CheckCircle2 size={18} aria-hidden />
          <span>{actionNotice || notice}</span>
        </div>
      )}
      {(statsError || dataError || actionError) && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {actionError || statsError || dataError}
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard label="Total users" value={statsLoading && !stats ? '…' : (stats?.totalUsers ?? '—')} />
        <StatCard label="Total clubs" value={statsLoading && !stats ? '…' : (stats?.totalClubs ?? '—')} />
        <StatCard label="Active events" value={totalEvents} />
        <StatCard label="Registrations" value={totalRegistrations} />
        <StatCard label="Pending" value={pendingEvents} tone="amber" />
        <StatCard label="Published" value={publishedEvents} tone="emerald" />
        <StatCard label="Rejected" value={rejectedEvents} tone="red" />
        {user?.role === 'primary_admin' && <StatCard label="Deleted" value={countByStatus('deleted')} />}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-2xl border border-ink/10 bg-white p-5 shadow-sm" aria-label="Club event analytics">
          <h2 className="text-base font-bold tracking-tight">Club analytics</h2>
          <p className="mt-0.5 text-xs text-ink/60">Active submissions and registrations by club.</p>
          <div className="mt-3 grid grid-cols-2 gap-2.5">
            {clubAnalytics.map(club => (
              <div key={club.slug} className="rounded-xl border border-ink/10 bg-slate-50/70 p-3">
                <p className="font-semibold text-ink">{club.name}</p>
                <p className="mt-1 font-mono text-xs text-ink/65">
                  {club.eventCount} events · {club.publishedCount} published · {club.registrations} reg
                </p>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-ink/10 bg-white p-5 shadow-sm" aria-label="Recent admin activity">
          <h2 className="text-base font-bold tracking-tight">Recent review activity</h2>
          <p className="mt-0.5 text-xs text-ink/60">Latest moderation and lifecycle actions.</p>
          {recentActivity.length ? (
            <ul className="mt-3 space-y-2 text-xs">
              {recentActivity.map((item, idx) => (
                <li key={`${item.eventId}-${idx}`} className="flex items-start justify-between gap-2 rounded-lg bg-slate-50/80 px-3 py-2">
                  <span>
                    <strong>{item.by}</strong> {item.action} <strong>{item.eventTitle}</strong>
                    {item.note ? ` — "${item.note}"` : ''}
                  </span>
                  {item.createdAt && <span className="shrink-0 font-mono text-[11px] text-ink/60">{fmt(item.createdAt)}</span>}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 text-xs text-ink/60">No review or lifecycle actions recorded yet.</p>
          )}
        </section>
      </div>

      <div id="admin-submissions" className="scroll-mt-28 rounded-2xl border border-ink/10 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ink/10 pb-4">
          <div>
            <h2 className="text-xl font-bold tracking-tight">Recent submissions</h2>
            <p className="mt-1 text-xs text-ink/60">Every event submitted by club representatives.</p>
          </div>
          <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Filter admin event submissions">
            {adminTabs.map(tab => (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={statusFilter === tab}
                onClick={() => setStatusFilter(tab)}
                className={`rounded-full px-3 py-1.5 font-mono text-xs transition ${
                  statusFilter === tab ? 'bg-brand text-white' : 'bg-slate-100 text-ink/70 hover:bg-slate-200'
                }`}
              >
                {tab === 'all' ? `All (${activeEvents.length})` : `${LABEL[tab]} (${countByStatus(tab)})`}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4">
          <input
            type="search"
            aria-label="Search admin submissions"
            value={searchQuery}
            onChange={event => setSearchQuery(event.target.value)}
            placeholder="Search events by title, club, category, or venue…"
            className={`${input} max-w-md`}
          />
        </div>

        {dataLoading && !events.length ? (
          <p className="py-10 text-center text-sm text-ink/60">Loading submissions…</p>
        ) : visibleEvents.length ? (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[680px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-ink/10 font-mono text-xs uppercase tracking-wider text-ink/60">
                  <th className="py-3 pr-4">Poster</th>
                  <th className="py-3 pr-4">Event &amp; Club</th>
                  <th className="py-3 pr-4">Schedule &amp; Venue</th>
                  <th className="py-3 pr-4">Status</th>
                  <th className="py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink/10">
                {visibleEvents.map(e => (
                  <tr key={e.id} className="align-top hover:bg-slate-50/70">
                    <td className="py-3.5 pr-4">
                      {e.posterUrl ? (
                        <AuthPoster
                          posterUrl={e.posterUrl}
                          alt={`${e.title} poster`}
                          className="h-16 w-16 rounded-lg border border-ink/10 bg-white object-cover"
                        />
                      ) : (
                        <div className="grid h-16 w-16 place-items-center rounded-lg border border-dashed border-ink/15 bg-slate-50 text-ink/35" title="No poster uploaded">
                          <ImageOff size={18} aria-label="No poster" />
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 pr-4">
                      <p className="font-bold text-ink">{e.title}</p>
                      <p className="mt-0.5 font-mono text-xs text-ink/60">
                        {clubName(e.club)} · {e.category}
                      </p>
                      <p className="mt-1 line-clamp-2 max-w-md text-xs text-ink/70">{e.short}</p>
                      {e.feedback && e.status !== 'published' && (
                        <p className="mt-1.5 text-xs text-red-700">Note: {e.feedback}</p>
                      )}
                    </td>
                    <td className="py-3.5 pr-4 font-mono text-xs text-ink/70">
                      <p>{fmt(e.date)}</p>
                      <p className="mt-0.5">{e.time || 'Time not set'}</p>
                      <p className="mt-0.5">{e.venue}</p>
                      <p className="mt-0.5">{e.expectedParticipants ?? '—'} expected · {e.registrationCount ?? 0} registered</p>
                    </td>
                    <td className="py-3.5 pr-4">
                      <Badge s={e.status} />
                    </td>
                    <td className="py-3.5 text-right">
                      <div className="inline-flex flex-wrap justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setSelectedEvent(e)}
                          className="inline-flex items-center gap-1 rounded-lg border border-ink/20 px-3 py-1.5 text-xs font-semibold text-ink hover:bg-slate-100"
                        >
                          <Eye size={13} aria-hidden />
                          Details
                        </button>
                        {user?.role === 'primary_admin' && e.status === 'pending' && <Link
                          to={`${base}/review/${e.id}`}
                          className="inline-flex items-center gap-1 rounded-lg bg-brand px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-dark"
                        ><ClipboardList size={13} aria-hidden />Review</Link>}
                        {user?.role === 'primary_admin' && e.status === 'published' && <button type="button" onClick={() => void runLifecycle(e, 'unpublish')} className="rounded-lg border border-brand/30 px-3 py-1.5 text-xs font-semibold text-brand hover:bg-brand/5">Unpublish</button>}
                        {user?.role === 'primary_admin' && e.status === 'unpublished' && <button type="button" onClick={() => void runLifecycle(e, 'republish')} className="rounded-lg border border-emerald-300 px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-50">Republish</button>}
                        {user?.role === 'primary_admin' && e.status !== 'deleted' && <button type="button" onClick={() => void runLifecycle(e, 'delete')} className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50">Delete</button>}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="py-10 text-center text-sm text-ink/60">No events found in this status filter.</p>
        )}
      </div>

      {selectedEvent && (
        <div
          className="fixed inset-0 z-[60] grid place-items-center overflow-y-auto bg-ink/60 p-4"
          onMouseDown={event => {
            if (event.target === event.currentTarget) setSelectedEvent(null)
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="admin-event-detail-title"
            className="my-auto w-full max-w-2xl rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <Badge s={selectedEvent.status} />
                <h2 id="admin-event-detail-title" className="mt-2 text-2xl font-bold">{selectedEvent.title}</h2>
                <p className="mt-1 font-mono text-xs text-ink/60">
                  {clubName(selectedEvent.club)} · {selectedEvent.category} · {fmt(selectedEvent.date)} · {selectedEvent.time || 'Time not set'}
                </p>
              </div>
              <button type="button" className="rounded-full px-3 py-1 hover:bg-slate-100" onClick={() => setSelectedEvent(null)} aria-label="Close details">
                ×
              </button>
            </div>
            {selectedEvent.posterUrl && (
              <AuthPoster
                posterUrl={selectedEvent.posterUrl}
                alt={`${selectedEvent.title} poster`}
                className="mt-4 max-h-80 w-full rounded-xl border border-ink/10 bg-slate-50 object-contain"
              />
            )}
            <div className="mt-4 space-y-2 text-sm">
              <p className="whitespace-pre-wrap leading-6 text-ink/85">{selectedEvent.short}</p>
              <p className="font-mono text-xs text-ink/65">
                Venue: {selectedEvent.venue} · Expected participants: {selectedEvent.expectedParticipants ?? 'Not specified'}
              </p>
              {selectedEvent.feedback && (
                <p className="rounded-lg border-l-4 border-orange-400 bg-orange-50 px-3 py-2 text-xs text-orange-950">
                  Admin note: {selectedEvent.feedback}
                </p>
              )}
              {selectedEvent.history.length > 0 && (
                <div className="pt-2">
                  <p className="font-mono text-xs uppercase tracking-wider text-ink/60">Submission &amp; review history</p>
                  <ul className="mt-1 space-y-1 text-xs text-ink/70">
                    {selectedEvent.history.map((h, i) => (
                      <li key={i}>
                        <strong>{h.by}</strong>: {h.action}
                        {h.note ? ` — ${h.note}` : ''}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <EventRegistrationPanel eventId={selectedEvent.id} />
            </div>
            <div className="mt-6 flex flex-wrap justify-end gap-2">
              <button type="button" className={ghost} onClick={() => setSelectedEvent(null)}>Close</button>
              {user?.role === 'primary_admin' && selectedEvent.status === 'pending' && <Link className={btn} to={`${base}/review/${selectedEvent.id}`}>Open review page</Link>}
            </div>
          </section>
        </div>
      )}
      <AdminFeedbackPanel canReview={user?.role === 'primary_admin'} />
    </div>
  )
}

function eligibleRepresentativeRole(role: string) {
  return ['guest', 'club_admin'].includes(role.trim().toLowerCase().replace(/[\s-]+/g, '_'))
}

export function ClubRepresentativeAssignment() {
  const [options, setOptions] = useState<ClubRepresentativeOptions>({ users: [], clubs: [] })
  const [selectedClubId, setSelectedClubId] = useState<number | ''>('')
  const [presidentUserId, setPresidentUserId] = useState<number | ''>('')
  const [vicePresidentUserId, setVicePresidentUserId] = useState<number | ''>('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const loadOptions = async () => {
    setLoading(true)
    setError('')
    try {
      setOptions(await getClubRepresentativeOptions())
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Could not load users and clubs.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { void loadOptions() }, [])

  const selectedClub = options.clubs.find(club => club.clubId === selectedClubId)
  const president = options.users.find(user => user.userId === presidentUserId)
  const vicePresident = options.users.find(user => user.userId === vicePresidentUserId)
  const eligibleForClub = (userId: number | '', role: string) => {
    if (!userId || !selectedClubId || !eligibleRepresentativeRole(role)) return false
    const user = options.users.find(candidate => candidate.userId === userId)
    return Boolean(user && user.memberships.length <= 1 && user.memberships.every(membership => membership.clubId === selectedClubId))
  }
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')
    setSuccess('')
    if (!selectedClubId || !president || !vicePresident) {
      setError('Select a club, a President, and a Vice President.')
      return
    }
    if (president.userId === vicePresident.userId) {
      setError('The President and Vice President must be different users.')
      return
    }
    if (!eligibleForClub(president.userId, president.role) || !eligibleForClub(vicePresident.userId, vicePresident.role)) {
      setError('Each representative must be an eligible Guest or Club Representative with no membership outside this club.')
      return
    }
    setSaving(true)
    try {
      const result = await assignClubRepresentatives(selectedClubId, president.userId, vicePresident.userId)
      setSuccess(result.message)
      await loadOptions()
    } catch (assignmentError) {
      setError(assignmentError instanceof Error ? assignmentError.message : 'The representative pair could not be saved.')
    } finally {
      setSaving(false)
    }
  }
  const userOption = (user: ClubRepresentativeOptions['users'][number]) => {
    const canAssign = eligibleForClub(user.userId, user.role)
    return <option key={user.userId} value={user.userId} disabled={!canAssign}>{user.fullName} — {user.email} ({user.role}){canAssign ? '' : ' — ineligible'}</option>
  }

  return (
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
    <div className="rounded-2xl border border-ink/10 bg-white p-6 shadow-sm sm:p-8">
      <p className="text-xs font-semibold uppercase tracking-wider text-brand">Club representatives</p>
      <h1 className="mt-1 text-2xl font-bold">Assign a President and Vice President</h1>
      <p className="mt-2 text-sm text-ink/65">Pick a club, then two different people for its President and Vice President. Both are saved together. People who already belong to a different club cannot be chosen.</p>
      {loading ? <p className="py-6 text-sm text-ink/60">Loading users and clubs…</p> : (
        <form className="mt-6 space-y-4" onSubmit={submit}>
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-ink/85" htmlFor="representative-club">Club</label>
            <select id="representative-club" className={input} value={selectedClubId} onChange={event => { setSelectedClubId(event.target.value ? Number(event.target.value) : ''); setError(''); setSuccess('') }}>
              <option value="">Select a club</option>
              {options.clubs.map(club => <option key={club.clubId} value={club.clubId}>{club.clubName}</option>)}
            </select>
          </div>
          {selectedClub && <p className="rounded-lg bg-slate-50 p-3 text-sm">Currently: President — {selectedClub.representatives.find(rep => rep.position === 'president')?.fullName || 'Unassigned'}; Vice President — {selectedClub.representatives.find(rep => rep.position === 'vice_president')?.fullName || 'Unassigned'}</p>}
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-ink/85" htmlFor="representative-president">President</label>
            <select id="representative-president" className={input} value={presidentUserId} onChange={event => { setPresidentUserId(event.target.value ? Number(event.target.value) : ''); setError(''); setSuccess('') }}>
              <option value="">Select a President</option>
              {options.users.map(userOption)}
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-ink/85" htmlFor="representative-vice-president">Vice President</label>
            <select id="representative-vice-president" className={input} value={vicePresidentUserId} onChange={event => { setVicePresidentUserId(event.target.value ? Number(event.target.value) : ''); setError(''); setSuccess('') }}>
              <option value="">Select a Vice President</option>
              {options.users.map(userOption)}
            </select>
          </div>
          {(president || vicePresident) && (
            <div className="rounded-lg bg-slate-50 p-3 text-sm">
              {president && <p>President: <strong>{president.fullName}</strong> — current role {president.role}</p>}
              {vicePresident && <p>Vice President: <strong>{vicePresident.fullName}</strong> — current role {vicePresident.role}</p>}
            </div>
          )}
          {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
          {success && <p role="status" className="text-sm text-emerald-800">{success}</p>}
          <button className={btn} disabled={saving || !selectedClubId || !president || !vicePresident || president.userId === vicePresident.userId}>
            {saving ? 'Saving…' : 'Assign both representatives'}
          </button>
        </form>
      )}
    </div>
    <aside className="rounded-2xl border border-ink/10 bg-white p-5 shadow-sm xl:sticky xl:top-28">
      <h2 className="text-base font-bold">Current representatives</h2>
      {loading ? <p className="mt-3 text-sm text-ink/60">Loading…</p> : (
        <ul className="mt-3 divide-y divide-ink/10">
          {options.clubs.map(club => {
            const rep = (pos: 'president' | 'vice_president') => club.representatives.find(r => r.position === pos)?.fullName
            return (
              <li key={club.clubId} className="py-3">
                <p className="font-semibold">{club.clubName}</p>
                <p className="mt-1 text-xs text-ink/65">President: {rep('president') ?? <span className="text-amber-700">Not assigned</span>}</p>
                <p className="text-xs text-ink/65">Vice President: {rep('vice_president') ?? <span className="text-amber-700">Not assigned</span>}</p>
              </li>)
          })}
        </ul>)}
    </aside>
    </div>
  )
}

export function Review() {
  const { id } = useParams(), { events, decide, user } = useStore(), nav = useNavigate(), e = events.find(x => x.id === id), [note, setNote] = useState(''), [err, setErr] = useState(''), [saving, setSaving] = useState(false)
  const base = user?.role === 'primary_admin' ? '/super-admin' : '/secondary-admin'

  if (!e) return <p className="rounded-2xl border border-ink/10 bg-white p-6">Event not found. <Link className="underline" to={base}>Return to Admin Dashboard</Link></p>

  const act = async (a: 'approve' | 'reject' | 'changes') => {
    setErr('')
    if (a !== 'approve' && !note.trim()) {
      setErr('Provide a reason or review note before rejecting or requesting changes.')
      return
    }
    setSaving(true)
    const result = await decide(e.id, a, note)
    setSaving(false)
    if (result) {
      setErr(result)
      return
    }
    const labels = {
      approve: `"${e.title}" approved and published.`,
      reject: `"${e.title}" rejected with review note.`,
      changes: `Requested changes for "${e.title}".`,
    }
    nav(base, { state: { notice: labels[a] } })
  }

  return (
    <div className="max-w-3xl space-y-6 rounded-2xl border border-ink/10 bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Badge s={e.status} />
          <h1 className="mt-2 text-3xl font-bold tracking-tight">{e.title}</h1>
          <p className="mt-1 font-mono text-xs text-ink/60">
            {clubName(e.club)} · {e.category} · {fmt(e.date)} · {e.time || 'Time not set'} · {e.venue}
          </p>
        </div>
        <Link className={ghost} to={base}>Back to dashboard</Link>
      </div>

      {e.posterUrl && (
        <div>
          <p className="mb-2 font-mono text-xs uppercase tracking-wider text-ink/60">Submitted event poster</p>
          <AuthPoster
            posterUrl={e.posterUrl}
            alt={`${e.title} poster`}
            className="max-h-96 w-full rounded-xl border border-ink/10 bg-slate-50 object-contain"
          />
        </div>
      )}

      <div className="space-y-3 rounded-xl bg-slate-50 p-4">
        <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-ink/60">
          <FileText size={14} aria-hidden />
          <span>Full event description</span>
        </div>
        <p className="whitespace-pre-wrap text-sm leading-6 text-ink/85">{e.short}</p>
        <div className="flex flex-wrap gap-4 pt-2 font-mono text-xs text-ink/65">
          <span className="inline-flex items-center gap-1"><CalendarClock size={14} aria-hidden />{fmt(e.date)} · {e.time || 'Time not set'}</span>
          <span className="inline-flex items-center gap-1"><Clock size={14} aria-hidden />Expected participants: {e.expectedParticipants ?? 'Not specified'}</span>
        </div>
        {e.regUrl && (
          <p className="text-xs">
            Registration link:{' '}
            <a className="underline" href={e.regUrl} target="_blank" rel="noopener noreferrer">{e.regUrl}</a>
          </p>
        )}
      </div>

      {e.feedback && (
        <div className="rounded-lg border-l-4 border-orange-400 bg-orange-50 px-4 py-3 text-sm text-orange-950">
          <strong>Current review note:</strong> {e.feedback}
        </div>
      )}

      {e.history.length > 0 && (
        <div>
          <div className="mb-2 flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-ink/60">
            <History size={14} aria-hidden />
            <span>Submission &amp; review history</span>
          </div>
          <ul className="space-y-1.5 rounded-xl border border-ink/10 p-3 text-xs text-ink/75">
            {e.history.map((h, i) => (
              <li key={i}>
                <strong>{h.by}</strong>: {h.action}
                {h.note ? ` — ${h.note}` : ''}
                {h.createdAt ? ` (${fmtDateTime(h.createdAt)})` : ''}
              </li>
            ))}
          </ul>
        </div>
      )}

      {e.status === 'pending' && user?.role === 'primary_admin' ? (
        <div className="space-y-3 border-t border-ink/10 pt-5">
          <label htmlFor="n" className="block text-sm font-semibold text-ink/85">Review note</label>
          <p className="!mt-1 text-xs text-ink/60">Optional when approving. Required to reject or request changes, and shown to the club representatives.</p>
          <textarea
            id="n"
            rows={3}
            className={input}
            value={note}
            onChange={x => setNote(x.target.value)}
            placeholder="Add approval notes or a clear rejection/revision reason for the club representatives."
          />
          {err && <p role="alert" className="text-sm text-red-700">{err}</p>}
          {!note.trim() && !err && <p className="text-xs text-ink/60">Write a note above to enable Reject and Request changes.</p>}
          <div className="flex flex-wrap gap-2.5 pt-1">
            <button type="button" disabled={saving} className={`${btn} !bg-emerald-700 hover:!bg-emerald-800`} onClick={() => void act('approve')}>
              <CheckCircle2 size={16} className="mr-1.5" aria-hidden />
              {saving ? 'Saving…' : 'Approve & Publish'}
            </button>
            <button type="button" disabled={saving || !note.trim()} className={`${btn} !bg-red-700 hover:!bg-red-800`} onClick={() => void act('reject')}>
              <XCircle size={16} className="mr-1.5" aria-hidden />
              Reject
            </button>
            <button type="button" disabled={saving || !note.trim()} className={`${btn} !bg-orange-600 hover:!bg-orange-700`} onClick={() => void act('changes')}>
              <ShieldAlert size={16} className="mr-1.5" aria-hidden />
              Request changes
            </button>
          </div>
        </div>
      ) : e.status === 'pending' ? (
        <p className="font-mono text-sm text-ink/60">Only the COE Super Admin can approve, reject or request changes.</p>
      ) : (
        <p className="text-sm text-ink/60">This event has already been decided: <strong>{LABEL[e.status]}</strong>.</p>
      )}
    </div>
  )
}

function ClubMembershipsPanel({ clubId }: { clubId: number | null }) {
  const [memberships, setMemberships] = useState<ClubMembershipRecord[]>([])
  const [history, setHistory] = useState<ClubMembershipHistoryItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [noteById, setNoteById] = useState<Record<number, string>>({})
  const [busyId, setBusyId] = useState<number | null>(null)
  const [notice, setNotice] = useState('')

  const load = useCallback(async () => {
    if (!clubId) {
      setLoading(false)
      return
    }
    setLoading(true)
    setError('')
    try {
      const data = await getClubMemberships(clubId)
      setMemberships(data.memberships)
      setHistory(data.history)
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Could not load club memberships.')
    } finally {
      setLoading(false)
    }
  }, [clubId])

  useEffect(() => {
    void load()
  }, [load])

  const decide = async (membershipId: number, action: 'approve' | 'reject') => {
    if (!clubId) return
    setBusyId(membershipId)
    setError('')
    setNotice('')
    try {
      const res = await reviewClubMembership(clubId, membershipId, action, noteById[membershipId] || undefined)
      setNotice(`Membership request ${res.status}.`)
      await load()
    } catch (reviewError) {
      setError(reviewError instanceof Error ? reviewError.message : 'Could not update membership request.')
    } finally {
      setBusyId(null)
    }
  }

  const pending = memberships.filter(m => m.status === 'pending')
  const reviewed = memberships.filter(m => m.status !== 'pending')

  return (
    <section className="rounded-2xl border border-ink/10 bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-ink/10 pb-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight">Club membership requests</h2>
          <p className="mt-1 text-xs text-ink/60">Review student applications and manage member status for your club.</p>
        </div>
        <span className="rounded-full bg-amber-100 px-2.5 py-1 font-mono text-xs font-medium text-amber-800">
          {pending.length} pending
        </span>
      </div>

      {notice && <p role="status" className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">{notice}</p>}
      {error && <p role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">{error}</p>}

      {loading ? (
        <p className="py-6 text-sm text-ink/60">Loading membership requests…</p>
      ) : (
        <div className="mt-4 space-y-4">
          {pending.length === 0 ? (
            <p className="rounded-xl bg-slate-50 px-4 py-3 text-sm text-ink/60">No pending membership applications right now.</p>
          ) : (
            <div className="space-y-3">
              {pending.map(m => (
                <div key={m.membershipId} className="rounded-xl border border-amber-200 bg-amber-50/40 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-ink">{m.fullName}</p>
                      <p className="font-mono text-xs text-ink/65">{m.email} · Applied {fmt(m.joinedAt)}</p>
                    </div>
                    <span className="rounded-full bg-amber-100 px-2.5 py-0.5 font-mono text-xs text-amber-800">Pending</span>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      className={`${input} !py-1.5 text-xs flex-1 min-w-[160px]`}
                      placeholder="Optional note for student…"
                      value={noteById[m.membershipId] ?? ''}
                      onChange={e => setNoteById(prev => ({ ...prev, [m.membershipId]: e.target.value }))}
                    />
                    <button
                      type="button"
                      disabled={busyId === m.membershipId}
                      onClick={() => void decide(m.membershipId, 'approve')}
                      className="rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      disabled={busyId === m.membershipId}
                      onClick={() => void decide(m.membershipId, 'reject')}
                      className="rounded-lg bg-red-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-800 disabled:opacity-50"
                    >
                      Reject
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {reviewed.length > 0 && (
            <div>
              <p className="mb-2 font-mono text-xs uppercase tracking-wider text-ink/60">Members &amp; past decisions ({reviewed.length})</p>
              <ul className="max-h-52 space-y-1.5 overflow-y-auto pr-1 text-xs">
                {reviewed.map(m => (
                  <li key={m.membershipId} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-ink/10 px-3 py-2">
                    <div>
                      <span className="font-medium text-ink">{m.fullName}</span>
                      <span className="ml-2 text-ink/60">{m.email}</span>
                    </div>
                    <span className={`rounded-full px-2 py-0.5 font-mono text-[11px] ${m.status === 'approved' ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-700'}`}>
                      {m.status}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {history.length > 0 && (
            <div>
              <p className="mb-2 font-mono text-xs uppercase tracking-wider text-ink/60">Membership history</p>
              <ul className="max-h-40 space-y-1 overflow-y-auto pr-1 text-xs text-ink/70">
                {history.slice(0, 10).map(item => (
                  <li key={item.historyId}>
                    <strong>{item.studentName}</strong>: {item.action}
                    {item.actorName ? ` by ${item.actorName}` : ''}
                    {item.note ? ` — ${item.note}` : ''}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </section>
  )
}

function ClubAnnouncementForm({ onPublished }: { onPublished: () => Promise<void> }) {
  const [category, setCategory] = useState('General')
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [deadline, setDeadline] = useState('')
  const [isImportant, setIsImportant] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')
    setSuccess('')
    if (title.trim().length < 3 || description.trim().length < 5) {
      setError('Enter a title (at least 3 characters) and announcement details.')
      return
    }
    setSaving(true)
    try {
      await publishAnnouncement({
        category,
        title: title.trim(),
        description: description.trim(),
        deadline: deadline || undefined,
        isImportant,
      })
      setTitle('')
      setDescription('')
      setDeadline('')
      setIsImportant(false)
      setSuccess('Announcement published and club members notified.')
      await onPublished()
    } catch (publishError) {
      setError(publishError instanceof Error ? publishError.message : 'Could not publish announcement.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="rounded-2xl border border-ink/10 bg-white p-6 shadow-sm">
      <div className="border-b border-ink/10 pb-4">
        <h2 className="text-xl font-bold tracking-tight">Publish club announcement</h2>
        <p className="mt-1 text-xs text-ink/60">Share updates, deadlines, and important notices with your club members.</p>
      </div>
      <form onSubmit={e => void submit(e)} className="mt-4 space-y-3">
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="ann-cat" className="mb-1 block font-mono text-xs text-ink/70">Category</label>
            <select id="ann-cat" className={input} value={category} onChange={e => setCategory(e.target.value)}>
              <option value="General">General</option>
              <option value="Meeting">Meeting</option>
              <option value="Workshop">Workshop</option>
              <option value="Recruitment">Recruitment</option>
              <option value="Important">Important</option>
            </select>
          </div>
          <div>
            <label htmlFor="ann-deadline" className="mb-1 block font-mono text-xs text-ink/70">Relevant date (optional)</label>
            <input id="ann-deadline" type="date" className={input} value={deadline} onChange={e => setDeadline(e.target.value)} />
          </div>
        </div>
        <div>
          <label htmlFor="ann-title" className="mb-1 block font-mono text-xs text-ink/70">Title</label>
          <input id="ann-title" className={input} value={title} onChange={e => setTitle(e.target.value)} placeholder="Weekly AI Builders sync & project kickoff" />
        </div>
        <div>
          <label htmlFor="ann-desc" className="mb-1 block font-mono text-xs text-ink/70">Announcement details</label>
          <textarea id="ann-desc" rows={3} className={input} value={description} onChange={e => setDescription(e.target.value)} placeholder="Write the full notice for club members…" />
        </div>
        <label className="flex items-center gap-2 text-xs text-ink/80">
          <input type="checkbox" checked={isImportant} onChange={e => setIsImportant(e.target.checked)} />
          Mark as important notice
        </label>
        {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">{error}</p>}
        {success && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">{success}</p>}
        <button type="submit" disabled={saving} className={btn}>
          {saving ? 'Publishing…' : 'Publish announcement'}
        </button>
      </form>
    </section>
  )
}

function AdminFeedbackPanel({ canReview }: { canReview: boolean }) {
  const [items, setItems] = useState<StudentFeedbackItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [noteById, setNoteById] = useState<Record<string, string>>({})
  const [busyId, setBusyId] = useState<string | null>(null)

  const load = async () => {
    setLoading(true)
    setError('')
    try {
      const data = await getAdminFeedback()
      setItems(data.feedback)
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Could not load student feedback.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [])

  const markReviewed = async (feedbackId: string) => {
    setBusyId(feedbackId)
    setError('')
    try {
      await reviewFeedback(feedbackId, noteById[feedbackId] || undefined)
      await load()
    } catch (reviewError) {
      setError(reviewError instanceof Error ? reviewError.message : 'Could not mark feedback reviewed.')
    } finally {
      setBusyId(null)
    }
  }

  const openCount = items.filter(f => f.status === 'open').length

  return (
    <section className="rounded-2xl border border-ink/10 bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-ink/10 pb-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight">Student feedback &amp; suggestions</h2>
          <p className="mt-1 text-xs text-ink/60">Review campus suggestions submitted by students from the Student Portal.</p>
        </div>
        <span className="rounded-full bg-slate-100 px-3 py-1 font-mono text-xs text-ink/75">
          {openCount} open · {items.length} total
        </span>
      </div>

      {error && <p role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">{error}</p>}

      {loading ? (
        <p className="py-6 text-sm text-ink/60">Loading student feedback…</p>
      ) : items.length === 0 ? (
        <p className="py-6 text-sm text-ink/60">No student feedback submitted yet.</p>
      ) : (
        <div className="mt-4 space-y-3">
          {items.map(item => (
            <div key={item.id} className="rounded-xl border border-ink/10 p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <span className="rounded-full bg-brand/10 px-2.5 py-0.5 font-mono text-[11px] text-brand">{item.category}</span>
                  <h3 className="mt-1.5 font-semibold text-ink">{item.subject}</h3>
                  <p className="font-mono text-xs text-ink/60">
                    {item.studentName || 'Student'} ({item.studentEmail || 'N/A'}) · {fmtDateTime(item.createdAt)}
                  </p>
                </div>
                <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${item.status === 'reviewed' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                  {item.status}
                </span>
              </div>
              <p className="mt-2 whitespace-pre-wrap text-sm text-ink/80">{item.message}</p>
              {item.adminNote && (
                <p className="mt-2 rounded-lg bg-slate-50 px-3 py-2 text-xs text-ink/75">
                  <strong>Admin note:</strong> {item.adminNote}
                </p>
              )}
              {item.status === 'open' && canReview && (
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    className={`${input} !py-1.5 text-xs flex-1 min-w-[200px]`}
                    placeholder="Optional response note for student…"
                    value={noteById[item.id] ?? ''}
                    onChange={e => setNoteById(prev => ({ ...prev, [item.id]: e.target.value }))}
                  />
                  <button
                    type="button"
                    disabled={busyId === item.id}
                    onClick={() => void markReviewed(item.id)}
                    className="rounded-lg bg-brand px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand disabled:opacity-50"
                  >
                    {busyId === item.id ? 'Saving…' : 'Mark reviewed'}
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  )
}

export type { Role }
