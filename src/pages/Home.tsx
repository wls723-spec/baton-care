import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Logo, RelayMark } from '../components/Logo'
import { Modal } from '../components/Modal'
import { ClockIcon, LogOutIcon, PlusIcon, ShareIcon, UsersIcon } from '../components/Icons'
import { useCare } from '../lib/care-context'
import { relativeTime } from '../lib/handoff'
import { messageForError, type CircleSummary } from '../lib/types'

function greetingFor(date: Date): string {
  const h = date.getHours()
  if (h < 12) return 'Good morning'
  if (h < 18) return 'Good afternoon'
  return 'Good evening'
}

export function Home() {
  const { api, user, signOut } = useCare()
  const navigate = useNavigate()
  const [circles, setCircles] = useState<CircleSummary[] | null>(null)
  const [loadError, setLoadError] = useState('')
  const [modal, setModal] = useState<'new' | 'join' | null>(null)

  const load = useCallback(async () => {
    setLoadError('')
    try {
      setCircles(await api.listCircles())
    } catch (err) {
      setLoadError(messageForError(err))
    }
  }, [api])

  useEffect(() => {
    void load()
  }, [load])

  async function handleSignOut() {
    await signOut()
    navigate('/', { replace: true })
  }

  if (!user) return null

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="container app-header-inner">
          <Logo to="/app" />
          <div className="header-user">
            <span className="user-chip">{user.name}</span>
            <button type="button" className="btn btn-quiet btn-small" onClick={handleSignOut}>
              <LogOutIcon size={16} /> Sign out
            </button>
          </div>
        </div>
      </header>

      <main className="container home-main">
        <section className="home-hero">
          <div>
            <p className="eyebrow">{greetingFor(new Date())}, {user.name}</p>
            <h1>Pick up where your family left off.</h1>
            <p className="home-lead">Every circle is one person you're caring for, and everyone taking a shift.</p>
          </div>
          <div className="home-actions">
            <button type="button" className="btn btn-primary" onClick={() => setModal('new')}>
              <PlusIcon size={18} /> New care circle
            </button>
            <button type="button" className="btn btn-outline" onClick={() => setModal('join')}>
              <ShareIcon size={17} /> Join with a code
            </button>
          </div>
        </section>

        {loadError && (
          <div className="banner banner-error" role="alert">
            <span>{loadError}</span>
            <button type="button" className="btn btn-ghost btn-small" onClick={() => void load()}>
              Try again
            </button>
          </div>
        )}

        {circles === null && !loadError && (
          <div className="empty-card">
            <p>Loading your circles…</p>
          </div>
        )}

        {circles !== null && circles.length === 0 && (
          <section className="empty-card empty-home">
            <div className="empty-mark">
              <RelayMark size={54} />
            </div>
            <h2>Start the first circle for someone you care for.</h2>
            <p>
              Add their name and where they are — you'll get a six-character code to share with the rest of the family.
            </p>
            <div className="home-actions centered">
              <button type="button" className="btn btn-primary btn-large" onClick={() => setModal('new')}>
                <PlusIcon size={18} /> New care circle
              </button>
              <button type="button" className="btn btn-outline btn-large" onClick={() => setModal('join')}>
                I have an invite code
              </button>
            </div>
          </section>
        )}

        {circles !== null && circles.length > 0 && (
          <section aria-label="Your care circles">
            <div className="circle-grid">
              {circles.map((c) => (
                <Link key={c.id} to={`/app/c/${c.id}`} className="circle-card">
                  <div className="circle-card-top">
                    <span className="circle-initial" aria-hidden="true">
                      {c.patient_name.slice(0, 1).toUpperCase()}
                    </span>
                    <span className={`role-tag${c.my_role === 'owner' ? ' owner' : ''}`}>
                      {c.my_role === 'owner' ? 'You started this circle' : 'Caregiver'}
                    </span>
                  </div>
                  <h2 className="circle-patient">{c.patient_name}</h2>
                  <p className="circle-name">{c.name}</p>
                  <p className="circle-place">{[c.hospital, c.ward].filter(Boolean).join(' · ') || 'No hospital added yet'}</p>
                  <div className="circle-meta">
                    <span>
                      <ClockIcon size={14} /> {relativeTime(c.last_activity ?? c.created_at)}
                    </span>
                    <span>
                      <UsersIcon size={14} /> {c.member_count}
                    </span>
                    <span className={`meta-questions${c.open_questions > 0 ? ' has-open' : ''}`}>
                      {c.open_questions > 0 ? `${c.open_questions} open question${c.open_questions > 1 ? 's' : ''}` : 'No open questions'}
                    </span>
                  </div>
                </Link>
              ))}
            </div>
            <p className="home-footnote">Baton Care is a shared notebook for families, not medical advice.</p>
          </section>
        )}
      </main>

      <NewCircleModal
        open={modal === 'new'}
        onClose={() => setModal(null)}
        onCreated={(id) => {
          setModal(null)
          navigate(`/app/c/${id}`)
        }}
      />
      <JoinCircleModal
        open={modal === 'join'}
        onClose={() => setModal(null)}
        onJoined={(id) => {
          setModal(null)
          navigate(`/app/c/${id}`)
        }}
        defaultName={user.name}
      />
    </div>
  )
}

function NewCircleModal({
  open,
  onClose,
  onCreated,
}: {
  open: boolean
  onClose: () => void
  onCreated: (circleId: string) => void
}) {
  const { api } = useCare()
  const [patient, setPatient] = useState('')
  const [name, setName] = useState('')
  const [hospital, setHospital] = useState('')
  const [ward, setWard] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!open) return
    setPatient('')
    setName('')
    setHospital('')
    setWard('')
    setError('')
    setBusy(false)
  }, [open])

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!patient.trim()) {
      setError('Tell us who you are caring for.')
      return
    }
    setBusy(true)
    setError('')
    try {
      const circle = await api.createCircle({
        patient_name: patient.trim(),
        name: name.trim() || undefined,
        hospital: hospital.trim() || undefined,
        ward: ward.trim() || undefined,
      })
      onCreated(circle.id)
    } catch (err) {
      setError(messageForError(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="New care circle" eyebrow="One person, one shared shift note">
      <form onSubmit={handleSubmit} className="stack-form">
        <label className="field">
          <span>Who are you caring for?</span>
          <input
            type="text"
            value={patient}
            maxLength={40}
            placeholder="e.g. Dad, Mom, Appa"
            onChange={(e) => setPatient(e.target.value)}
            autoFocus
          />
        </label>
        <label className="field">
          <span>Circle name (optional)</span>
          <input
            type="text"
            value={name}
            maxLength={60}
            placeholder={patient.trim() ? `${patient.trim()}'s care` : "e.g. Dad's care"}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <div className="field-row">
          <label className="field">
            <span>Hospital (optional)</span>
            <input type="text" value={hospital} maxLength={80} placeholder="e.g. Seoul St. Mary's" onChange={(e) => setHospital(e.target.value)} />
          </label>
          <label className="field">
            <span>Ward / room (optional)</span>
            <input type="text" value={ward} maxLength={60} placeholder="e.g. Ward 7B · Bed 12" onChange={(e) => setWard(e.target.value)} />
          </label>
        </div>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <div className="form-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? 'Creating…' : 'Create circle'}
          </button>
        </div>
      </form>
    </Modal>
  )
}

function JoinCircleModal({
  open,
  onClose,
  onJoined,
  defaultName,
}: {
  open: boolean
  onClose: () => void
  onJoined: (circleId: string) => void
  defaultName: string
}) {
  const { api } = useCare()
  const [code, setCode] = useState('')
  const [name, setName] = useState(defaultName)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!open) return
    setCode('')
    setName(defaultName)
    setError('')
    setBusy(false)
  }, [open, defaultName])

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (code.trim().length !== 6) {
      setError('Enter the six-character code from the other caregiver.')
      return
    }
    setBusy(true)
    setError('')
    try {
      const circle = await api.joinCircle(code, name.trim() || defaultName)
      onJoined(circle.id)
    } catch (err) {
      setError(messageForError(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Join with a code" eyebrow="Someone shared their circle with you">
      <form onSubmit={handleSubmit} className="stack-form">
        <label className="field">
          <span>Six-character invite code</span>
          <input
            className="code-input"
            type="text"
            value={code}
            maxLength={6}
            autoCapitalize="characters"
            autoComplete="off"
            spellCheck={false}
            placeholder="CARE27"
            onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
            autoFocus
          />
        </label>
        <label className="field">
          <span>Your name in this circle</span>
          <input type="text" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} />
        </label>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <div className="form-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? 'Joining…' : 'Join circle'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
