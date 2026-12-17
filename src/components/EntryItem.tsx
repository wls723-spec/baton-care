import { CheckIcon, KindIcon } from './Icons'
import { formatTime } from '../lib/handoff'
import { KIND_LABEL, type EntryRow } from '../lib/types'

interface EntryItemProps {
  entry: EntryRow
  pending?: boolean
  onToggleResolved?: (entry: EntryRow) => void
  busy?: boolean
}

function Severity({ value }: { value: number }) {
  const labels = ['', 'Mild', 'Moderate', 'Strong']
  return (
    <span className={`severity severity-${value}`} title={`Severity: ${labels[value] ?? value}`}>
      <span className="severity-dots" aria-hidden="true">
        {[1, 2, 3].map((n) => (
          <i key={n} className={n <= value ? 'on' : ''} />
        ))}
      </span>
      <span>{labels[value] ?? `Level ${value}`}</span>
    </span>
  )
}

export function EntryItem({ entry, pending = false, onToggleResolved, busy = false }: EntryItemProps) {
  const isQuestion = entry.kind === 'question'
  return (
    <article className={`entry entry-${entry.kind}${entry.is_resolved ? ' is-resolved' : ''}${pending ? ' is-pending' : ''}`}>
      <div className="entry-icon" aria-hidden="true">
        <KindIcon kind={entry.kind} size={19} />
      </div>
      <div className="entry-main">
        <div className="entry-meta">
          <span className="entry-kind">{KIND_LABEL[entry.kind]}</span>
          <span aria-hidden="true">·</span>
          <span>{formatTime(entry.occurred_at)}</span>
          {pending && <span className="pending-tag">Saved on this device · will sync</span>}
        </div>
        <h3 className="entry-title">{entry.title}</h3>
        {entry.detail && <p className="entry-detail">{entry.detail}</p>}
        <div className="entry-foot">
          <span className="entry-author">Logged by {entry.author_name}</span>
          {entry.kind === 'symptom' && entry.severity ? <Severity value={entry.severity} /> : null}
          {isQuestion && onToggleResolved && (
            <button
              type="button"
              className={`resolve-btn${entry.is_resolved ? ' done' : ''}`}
              disabled={busy}
              onClick={() => onToggleResolved(entry)}
            >
              {entry.is_resolved ? (
                <>
                  <CheckIcon size={15} /> Resolved
                </>
              ) : (
                'Mark resolved'
              )}
            </button>
          )}
        </div>
      </div>
    </article>
  )
}
