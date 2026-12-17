import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Logo } from '../components/Logo'
import { EntryItem } from '../components/EntryItem'
import { HandoffCard } from '../components/HandoffCard'
import { QuickAddSheet } from '../components/QuickAddSheet'
import { InviteModal } from '../components/InviteModal'
import {
  ArrowLeftIcon,
  ClockIcon,
  LogOutIcon,
  PlusIcon,
  ShareIcon,
  TrashIcon,
  UsersIcon,
  WifiOffIcon,
} from '../components/Icons'
import { useCare } from '../lib/care-context'
import { groupByDay } from '../lib/handoff'
import { enqueueEntry, loadOutbox, removeOutboxEntry, type PendingEntry } from '../lib/outbox'
import {
  isNetworkFailure,
  messageForError,
  type CircleBundle,
  type EntryDraft,
  type EntryKind,
  type EntryRow,
} from '../lib/types'

interface CirclePageProps {
  circleId?: string
  demo?: boolean
}

const FILTERS: { value: 'all' | EntryKind; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'med', label: 'Meds' },
  { value: 'symptom', label: 'Symptoms' },
  { value: 'instruction', label: 'Instructions' },
  { value: 'question', label: 'Questions' },
  { value: 'meal', label: 'Meals' },
  { value: 'note', label: 'Notes' },
]

function pendingToRow(p: PendingEntry): EntryRow {
  return {
    id: p.id,
    circle_id: p.circle_id,
    author_id: p.author_id,
    author_name: p.author_name,
    kind: p.kind,
    title: p.title,
    detail: p.detail ?? null,
    occurred_at: p.occurred_at ?? p.created_at,
    severity: p.kind === 'symptom' ? (p.severity ?? 1) : null,
    is_resolved: false,
    resolved_at: null,
    resolved_by: null,
    created_at: p.created_at,
  }
}

function cacheKey(id: string): string {
  return `baton.cache.${id}`
}

export function CirclePage({ circleId, demo = false }: CirclePageProps) {
  const params = useParams()
  const id = circleId ?? params.circleId ?? ''
  const navigate = useNavigate()
  const { api, user } = useCare()

  const [bundle, setBundle] = useState<CircleBundle | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [offline, setOffline] = useState(false)
  const [loadedOnce, setLoadedOnce] = useState(false)
  const [pending, setPending] = useState<PendingEntry[]>(() =>
    api.mode === 'remote' ? loadOutbox().filter((p) => p.circle_id === id) : [],
  )
  const [quickAddOpen, setQuickAddOpen] = useState(false)
  const [inviteOpen, setInviteOpen] = useState(false)
  const [filter, setFilter] = useState<'all' | EntryKind>('all')
  const [busyId, setBusyId] = useState<string | null>(null)
  const [toast, setToast] = useState<{ message: string; tone: 'ok' | 'error'; key: number } | null>(null)

  const showToast = useCallback((message: string, tone: 'ok' | 'error' = 'ok') => {
    setToast({ message, tone, key: Date.now() })
  }, [])

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(null), 4200)
    return () => window.clearTimeout(timer)
  }, [toast])

  const load = useCallback(
    async (silent = false) => {
      if (!id) return
      if (!silent) setLoading(true)
      try {
        const b = await api.getCircle(id)
        setBundle(b)
        setOffline(false)
        setError('')
        setLoadedOnce(true)
        if (api.mode === 'remote') {
          try {
            localStorage.setItem(cacheKey(id), JSON.stringify(b))
          } catch {
            /* cache is best-effort */
          }
        }
      } catch (err) {
        if (api.mode === 'remote' && isNetworkFailure(err)) {
          try {
            const cached = localStorage.getItem(cacheKey(id))
            if (cached) {
              setBundle(JSON.parse(cached) as CircleBundle)
              setOffline(true)
              setError('')
              setLoadedOnce(true)
              return
            }
          } catch {
            /* fall through to the visible error */
          }
        }
        setError(messageForError(err))
      } finally {
        if (!silent) setLoading(false)
      }
    },
    [api, id],
  )

  useEffect(() => {
    void load()
  }, [load])

  const flushOutbox = useCallback(async () => {
    if (api.mode !== 'remote') return
    const items = loadOutbox().filter((p) => p.circle_id === id)
    for (const item of items) {
      try {
        const saved = await api.addEntry(id, {
          id: item.id,
          kind: item.kind,
          title: item.title,
          detail: item.detail,
          occurred_at: item.occurred_at,
          severity: item.severity,
        })
        removeOutboxEntry(item.id)
        setPending(loadOutbox().filter((p) => p.circle_id === id))
        setBundle((b) => {
          if (!b) return b
          if (b.entries.some((e) => e.id === saved.id)) return b
          return { ...b, entries: [saved, ...b.entries] }
        })
        showToast('Notes saved offline are now synced.')
      } catch (err) {
        if (isNetworkFailure(err)) break
        // The server refused this note (for example, access was removed). Drop it so it
        // does not block the rest of the outbox, and tell the caregiver.
        removeOutboxEntry(item.id)
        setPending(loadOutbox().filter((p) => p.circle_id === id))
        showToast(messageForError(err), 'error')
      }
    }
  }, [api, id, showToast])

  useEffect(() => {
    if (!loadedOnce || api.mode !== 'remote') return
    void flushOutbox()
  }, [loadedOnce, api.mode, flushOutbox])

  useEffect(() => {
    const onOnline = () => {
      void flushOutbox()
      void load(true)
    }
    window.addEventListener('online', onOnline)
    return () => window.removeEventListener('online', onOnline)
  }, [flushOutbox, load])

  async function handleAdd(draft: EntryDraft): Promise<boolean> {
    if (!bundle || !user) return false
    const entryId = draft.id ?? crypto.randomUUID()
    const now = new Date().toISOString()
    const localPending: PendingEntry = {
      ...draft,
      id: entryId,
      circle_id: id,
      created_at: now,
      author_id: user.id,
      author_name: user.name || 'Caregiver',
    }
    const goOffline = api.mode === 'remote' && typeof navigator !== 'undefined' && navigator.onLine === false
    if (goOffline) {
      setPending(enqueueEntry(localPending))
      showToast('Saved on this device — it will sync when you are back online.')
      return true
    }
    try {
      const saved = await api.addEntry(id, { ...draft, id: entryId })
      setBundle((b) =>
        b ? { ...b, entries: [saved, ...b.entries.filter((e) => e.id !== saved.id)] } : b,
      )
      showToast('Added to the timeline.')
      return true
    } catch (err) {
      if (api.mode === 'remote' && isNetworkFailure(err)) {
        setPending(enqueueEntry(localPending))
        showToast('Saved on this device — it will sync when you are back online.')
        return true
      }
      showToast(messageForError(err), 'error')
      return false
    }
  }

  async function handleToggleResolved(entry: EntryRow) {
    setBusyId(entry.id)
    try {
      const saved = await api.resolveQuestion(entry.id, !entry.is_resolved)
      setBundle((b) => (b ? { ...b, entries: b.entries.map((e) => (e.id === saved.id ? saved : e)) } : b))
      showToast(saved.is_resolved ? 'Question marked resolved.' : 'Question reopened.')
    } catch (err) {
      showToast(messageForError(err), 'error')
    } finally {
      setBusyId(null)
    }
  }

  async function handleAck() {
    if (!user) return
    try {
      await api.ackHandoff(id)
      const stamp = new Date().toISOString()
      setBundle((b) =>
        b
          ? { ...b, members: b.members.map((m) => (m.user_id === user.id ? { ...m, last_seen_at: stamp } : m)) }
          : b,
      )
      showToast("Baton passed. You're all caught up.")
    } catch (err) {
      showToast(messageForError(err), 'error')
    }
  }

  async function handleDelete() {
    if (!bundle) return
    const ok = window.confirm(
      `Delete “${bundle.circle.name}” for everyone? Every note in this circle will be removed. This cannot be undone.`,
    )
    if (!ok) return
    try {
      await api.deleteCircle(id)
      navigate('/app')
    } catch (err) {
      showToast(messageForError(err), 'error')
    }
  }

  async function handleLeave() {
    const ok = window.confirm('Leave this care circle? You will lose access until someone invites you again.')
    if (!ok) return
    try {
      await api.leaveCircle(id)
      navigate('/app')
    } catch (err) {
      showToast(messageForError(err), 'error')
    }
  }

  const pendingRows = useMemo(() => pending.map(pendingToRow), [pending])
  const allEntries = useMemo(
    () => (bundle ? [...pendingRows, ...bundle.entries] : []),
    [bundle, pendingRows],
  )
  const visibleEntries = useMemo(
    () => (filter === 'all' ? allEntries : allEntries.filter((e) => e.kind === filter)),
    [allEntries, filter],
  )
  const groups = useMemo(() => groupByDay(visibleEntries), [visibleEntries])

  if (loading) {
    return (
      <div className="page-loading">
        <Logo to={demo ? '/demo' : '/app'} />
        <p>Opening the circle…</p>
      </div>
    )
  }

  if (error || !bundle || !user) {
    return (
      <div className="page-loading">
        <Logo to="/app" />
        <div className="error-card" role="alert">
          <h1>We couldn't open this circle</h1>
          <p>{error || 'Please sign in again and try from your circles.'}</p>
          <div className="form-actions">
            <button type="button" className="btn btn-primary" onClick={() => void load()}>
              Try again
            </button>
            {!demo && (
              <Link to="/app" className="btn btn-ghost">
                Back to my circles
              </Link>
            )}
          </div>
        </div>
      </div>
    )
  }

  const { circle, members } = bundle
  const isOwner = circle.owner_id === user.id
  const place = [circle.hospital, circle.ward].filter(Boolean).join(' · ')
  const today = new Date().toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="container app-header-inner">
          <div className="header-left">
            {demo ? (
              <>
                <Logo to="/" />
                <span className="demo-pill">Sample circle</span>
              </>
            ) : (
              <>
                <Link to="/app" className="back-link">
                  <ArrowLeftIcon size={18} /> My circles
                </Link>
                <Logo to="/app" />
              </>
            )}
          </div>
          <div className="header-user">
            {demo ? (
              <Link to="/signup" className="btn btn-primary btn-small">
                Start your own circle
              </Link>
            ) : (
              <span className="user-chip">{user.name}</span>
            )}
          </div>
        </div>
      </header>

      {demo && (
        <div className="demo-banner">
          <div className="container demo-banner-inner">
            <p>
              <strong>You're viewing a sample circle.</strong> Every button works on this device — nothing is sent to a
              server.
            </p>
            <Link to="/signup" className="demo-banner-link">
              Start a circle for your family →
            </Link>
          </div>
        </div>
      )}

      <main className="container circle-main">
        <section className="circle-hero">
          <div>
            <p className="eyebrow">{circle.name}</p>
            <h1>{circle.patient_name}</h1>
            <p className="circle-place">{place || 'No hospital added yet'}</p>
          </div>
          <div className="hero-actions">
            <span className="date-pill">
              <ClockIcon size={15} /> {today}
            </span>
            <button type="button" className="btn btn-primary" onClick={() => setInviteOpen(true)}>
              <ShareIcon size={17} /> Invite
            </button>
          </div>
        </section>

        {offline && (
          <div className="banner banner-warn" role="status">
            <WifiOffIcon size={16} />
            <span>You're offline — showing the last saved copy. New notes will sync when you're back online.</span>
          </div>
        )}
        {pending.length > 0 && (
          <div className="banner banner-info" role="status">
            <span>
              Waiting to sync: {pending.length} note{pending.length > 1 ? 's' : ''} saved on this device.
            </span>
          </div>
        )}

        <div className="circle-layout">
          <aside className="rail">
            <HandoffCard
              circle={circle}
              members={members}
              entries={bundle.entries}
              me={user}
              onAck={handleAck}
              onToast={showToast}
            />

            <section className="side-card">
              <div className="side-card-head">
                <h3>
                  <UsersIcon size={17} /> On this circle
                </h3>
                <button type="button" className="btn btn-small btn-ghost" onClick={() => setInviteOpen(true)}>
                  <ShareIcon size={15} /> Invite
                </button>
              </div>
              <ul className="member-list">
                {members.map((m) => (
                  <li key={m.user_id}>
                    <span className="member-avatar" aria-hidden="true">
                      {(m.display_name || 'C').slice(0, 1).toUpperCase()}
                    </span>
                    <div>
                      <strong>
                        {m.display_name}
                        {m.user_id === user.id ? ' (you)' : ''}
                      </strong>
                      <small>{m.role === 'owner' ? 'Started this circle' : 'Caregiver'}</small>
                    </div>
                  </li>
                ))}
              </ul>
              {members.length <= 1 && (
                <p className="side-note">It's just you so far. Invite the next person who takes a shift.</p>
              )}
            </section>

            <section className="side-card side-card-quiet">
              <p className="small-note">
                Baton Care is a shared notebook for families, not medical advice. In an emergency, call your nurse or local
                emergency number.
              </p>
              {demo ? (
                <p className="small-note">Sample data stays on this device.</p>
              ) : isOwner ? (
                <button type="button" className="text-danger" onClick={handleDelete}>
                  <TrashIcon size={14} /> Delete this circle
                </button>
              ) : (
                <button type="button" className="text-danger" onClick={handleLeave}>
                  <LogOutIcon size={14} /> Leave this circle
                </button>
              )}
            </section>
          </aside>

          <section className="timeline-col" aria-label="Timeline">
            <div className="timeline-head">
              <div>
                <h2>Timeline</h2>
                <p className="timeline-sub">
                  {allEntries.length} update{allEntries.length === 1 ? '' : 's'} from the care team
                </p>
              </div>
              <button type="button" className="btn btn-primary add-desktop" onClick={() => setQuickAddOpen(true)}>
                <PlusIcon size={18} /> Add an update
              </button>
            </div>

            <div className="filter-chips" role="group" aria-label="Filter timeline">
              {FILTERS.map((f) => (
                <button
                  key={f.value}
                  type="button"
                  className={`filter-chip${filter === f.value ? ' active' : ''}`}
                  aria-pressed={filter === f.value}
                  onClick={() => setFilter(f.value)}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {visibleEntries.length === 0 ? (
              <div className="empty-card empty-timeline">
                <h3>{filter === 'all' ? 'Nothing logged yet.' : 'Nothing in this filter yet.'}</h3>
                <p>
                  {filter === 'all'
                    ? 'Add the first update so the next person knows where things stand.'
                    : 'Try another filter, or add an update of this kind.'}
                </p>
                <button type="button" className="btn btn-primary" onClick={() => setQuickAddOpen(true)}>
                  <PlusIcon size={18} /> Add an update
                </button>
              </div>
            ) : (
              <div className="timeline">
                {groups.map((group) => (
                  <div key={group.key} className="day-group">
                    <h3 className="day-label">
                      <span>{group.label}</span>
                    </h3>
                    <div className="day-entries">
                      {group.entries.map((entry) => (
                        <EntryItem
                          key={entry.id}
                          entry={entry}
                          pending={pending.some((p) => p.id === entry.id)}
                          onToggleResolved={entry.kind === 'question' ? handleToggleResolved : undefined}
                          busy={busyId === entry.id}
                        />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </main>

      <button type="button" className="fab btn btn-primary" onClick={() => setQuickAddOpen(true)}>
        <PlusIcon size={20} /> Add an update
      </button>

      <QuickAddSheet open={quickAddOpen} onClose={() => setQuickAddOpen(false)} onSubmit={handleAdd} />
      <InviteModal open={inviteOpen} onClose={() => setInviteOpen(false)} circle={circle} onToast={showToast} />

      {toast && (
        <div key={toast.key} className={`toast toast-${toast.tone}`} role="status">
          {toast.message}
        </div>
      )}
    </div>
  )
}
