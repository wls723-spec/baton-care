import { useMemo, useState } from 'react'
import { CheckIcon, ClockIcon, CopyIcon, KindIcon, PrintIcon } from './Icons'
import { buildHandoff, formatSummary, formatTime } from '../lib/handoff'
import { copyText } from '../lib/clipboard'
import type { AppUser, CircleRow, EntryRow, MemberRow } from '../lib/types'

interface HandoffCardProps {
  circle: CircleRow
  members: MemberRow[]
  entries: EntryRow[]
  me: AppUser
  onAck: () => Promise<void>
  onToast: (message: string, tone?: 'ok' | 'error') => void
}

export function HandoffCard({ circle, members, entries, me, onAck, onToast }: HandoffCardProps) {
  const mine = members.find((m) => m.user_id === me.id)
  const lastSeenAt = mine?.last_seen_at ?? circle.created_at
  const handoff = useMemo(() => buildHandoff(entries, me.id, lastSeenAt), [entries, me.id, lastSeenAt])
  const [acking, setAcking] = useState(false)
  const newCount = handoff.newEntries.length

  async function handleAck() {
    setAcking(true)
    try {
      await onAck()
    } finally {
      setAcking(false)
    }
  }

  async function handleCopy() {
    const ok = await copyText(formatSummary(circle, me, handoff))
    onToast(ok ? 'Handoff summary copied. Paste it wherever your family talks.' : "Couldn't copy automatically. Try Print instead.", ok ? 'ok' : 'error')
  }

  return (
    <section className="handoff-card" aria-label="Shift handoff">
      <div className="handoff-top">
        <div>
          <p className="eyebrow eyebrow-light">For the next shift</p>
          <h2>Pass the baton</h2>
        </div>
        <span className={`handoff-badge${newCount > 0 ? ' has-new' : ''}`}>
          {newCount > 0 ? `${newCount} new` : 'All caught up'}
        </span>
      </div>

      <div className="handoff-body">
        <div className="handoff-section">
          <h3>New since your last check-in</h3>
          {handoff.newEntries.length === 0 ? (
            <p className="handoff-empty">
              <CheckIcon size={16} /> Nothing new from the other caregivers.
            </p>
          ) : (
            <ul className="handoff-list">
              {handoff.newEntries.slice(0, 4).map((e) => (
                <li key={e.id}>
                  <span className={`mini-kind mini-${e.kind}`} aria-hidden="true">
                    <KindIcon kind={e.kind} size={14} />
                  </span>
                  <div>
                    <p className="handoff-item-title">{e.title}</p>
                    <p className="handoff-item-meta">
                      {formatTime(e.occurred_at)} · {e.author_name}
                    </p>
                  </div>
                </li>
              ))}
              {handoff.newEntries.length > 4 && (
                <li className="handoff-more">+{handoff.newEntries.length - 4} more in the timeline</li>
              )}
            </ul>
          )}
        </div>

        <div className="handoff-section">
          <h3>Still open for the doctor</h3>
          {handoff.openQuestions.length === 0 ? (
            <p className="handoff-empty">No open questions. Add one any time.</p>
          ) : (
            <ul className="handoff-list handoff-questions">
              {handoff.openQuestions.slice(0, 3).map((q) => (
                <li key={q.id}>
                  <span className="mini-kind mini-question" aria-hidden="true">
                    <KindIcon kind="question" size={14} />
                  </span>
                  <div>
                    <p className="handoff-item-title">{q.title}</p>
                    <p className="handoff-item-meta">Asked by {q.author_name}</p>
                  </div>
                </li>
              ))}
              {handoff.openQuestions.length > 3 && (
                <li className="handoff-more">+{handoff.openQuestions.length - 3} more questions</li>
              )}
            </ul>
          )}
        </div>

        <div className="handoff-section">
          <h3>
            <ClockIcon size={14} /> Medication · last 24 hours
          </h3>
          {handoff.recentMeds.length === 0 ? (
            <p className="handoff-empty">No medication logged in the last 24 hours.</p>
          ) : (
            <ul className="handoff-list handoff-meds">
              {handoff.recentMeds.slice(0, 3).map((m) => (
                <li key={m.id}>
                  <span className="med-time">{formatTime(m.occurred_at)}</span>
                  <div>
                    <p className="handoff-item-title">{m.title}</p>
                    {m.detail && <p className="handoff-item-meta">{m.detail}</p>}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="handoff-actions">
        <button type="button" className="btn btn-primary btn-block" onClick={handleAck} disabled={acking}>
          {acking ? 'Saving…' : "I've got the baton"}
        </button>
        <div className="handoff-secondary">
          <button type="button" className="btn btn-ghost" onClick={handleCopy}>
            <CopyIcon size={16} /> Copy summary
          </button>
          <button type="button" className="btn btn-ghost" onClick={() => window.print()}>
            <PrintIcon size={16} /> Print
          </button>
        </div>
      </div>
      <p className="handoff-hint">Tapping “I've got the baton” marks these notes as read for your shift.</p>
    </section>
  )
}
