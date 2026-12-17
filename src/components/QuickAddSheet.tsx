import { useEffect, useState, type FormEvent } from 'react'
import { Modal } from './Modal'
import { KindIcon } from './Icons'
import { ENTRY_KINDS, KIND_LABEL, type EntryDraft, type EntryKind } from '../lib/types'

interface QuickAddSheetProps {
  open: boolean
  onClose: () => void
  onSubmit: (draft: EntryDraft) => Promise<boolean>
}

const TITLE_LABEL: Record<EntryKind, string> = {
  med: 'Medicine & dose',
  meal: 'How much did they eat?',
  symptom: 'What did you notice?',
  instruction: 'What were you told?',
  question: 'What should we ask the doctor?',
  note: 'A short note',
}

const TITLE_PLACEHOLDER: Record<EntryKind, string> = {
  med: 'e.g. Blood pressure medicine · 5 mg',
  meal: 'e.g. Breakfast — ate about half',
  symptom: 'e.g. Mild fever — 37.8 °C',
  instruction: 'e.g. Keep the head of the bed at 30°',
  question: 'e.g. Can he start soft food on Thursday?',
  note: 'e.g. Slept through most of the night',
}

const KIND_HINT: Record<EntryKind, string> = {
  med: 'Name, dose, given',
  meal: 'Intake and fluids',
  symptom: 'What you saw',
  instruction: 'Nurse or doctor said',
  question: 'For the next round',
  note: 'Anything else',
}

function toLocalInput(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export function QuickAddSheet({ open, onClose, onSubmit }: QuickAddSheetProps) {
  const [kind, setKind] = useState<EntryKind>('note')
  const [title, setTitle] = useState('')
  const [detail, setDetail] = useState('')
  const [when, setWhen] = useState(() => toLocalInput(new Date()))
  const [severity, setSeverity] = useState(2)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!open) return
    setKind('note')
    setTitle('')
    setDetail('')
    setWhen(toLocalInput(new Date()))
    setSeverity(2)
    setError('')
    setBusy(false)
  }, [open])

  function pickKind(next: EntryKind) {
    setKind(next)
    setTitle('')
    setDetail('')
    setError('')
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!title.trim()) {
      setError('Add a short title so the next person can scan it.')
      return
    }
    setBusy(true)
    setError('')
    const whenDate = new Date(when)
    const occurred_at = Number.isNaN(whenDate.getTime()) ? new Date().toISOString() : whenDate.toISOString()
    const ok = await onSubmit({
      kind,
      title: title.trim(),
      detail: detail.trim() || null,
      occurred_at,
      severity: kind === 'symptom' ? severity : null,
    })
    setBusy(false)
    if (ok) onClose()
  }

  return (
    <Modal open={open} onClose={onClose} title="Add an update" eyebrow="One tap for the next shift">
      <form onSubmit={handleSubmit} className="quick-add">
        <div className="kind-grid" role="group" aria-label="What kind of update?">
          {ENTRY_KINDS.map((k) => (
            <button
              key={k}
              type="button"
              className={`kind-tile kind-tile-${k}${kind === k ? ' selected' : ''}`}
              aria-pressed={kind === k}
              onClick={() => pickKind(k)}
            >
              <span className="kind-tile-icon">
                <KindIcon kind={k} size={20} />
              </span>
              <span className="kind-tile-text">
                <strong>{KIND_LABEL[k]}</strong>
                <small>{KIND_HINT[k]}</small>
              </span>
            </button>
          ))}
        </div>

        <label className="field">
          <span>{TITLE_LABEL[kind]}</span>
          <input
            type="text"
            value={title}
            maxLength={120}
            placeholder={TITLE_PLACEHOLDER[kind]}
            onChange={(e) => setTitle(e.target.value)}
            autoFocus
          />
        </label>

        <label className="field">
          <span>Details (optional)</span>
          <textarea
            rows={3}
            value={detail}
            maxLength={600}
            placeholder="Anything the next person should know…"
            onChange={(e) => setDetail(e.target.value)}
          />
        </label>

        {kind === 'symptom' && (
          <fieldset className="field severity-field">
            <legend>How strong was it?</legend>
            <div className="severity-options">
              {[1, 2, 3].map((n) => (
                <button
                  key={n}
                  type="button"
                  className={`severity-pill${severity === n ? ' selected' : ''}`}
                  aria-pressed={severity === n}
                  onClick={() => setSeverity(n)}
                >
                  {n === 1 ? 'Mild' : n === 2 ? 'Moderate' : 'Strong'}
                </button>
              ))}
            </div>
          </fieldset>
        )}

        <label className="field">
          <span>When</span>
          <input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} />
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
            {busy ? 'Adding…' : 'Add to timeline'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
