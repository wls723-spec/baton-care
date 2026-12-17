import type { EntryDraft } from './types'

/**
 * Offline outbox: hospital basements have poor signal, and a caregiver's note
 * must never vanish because the request failed. Entries get a client-side UUID
 * up front, so flushing the same entry twice is safe (idempotent insert).
 */
export interface PendingEntry extends EntryDraft {
  id: string
  circle_id: string
  created_at: string
  author_id: string
  author_name: string
}

const OUTBOX_KEY = 'baton.outbox.v1'

export function loadOutbox(): PendingEntry[] {
  try {
    const raw = localStorage.getItem(OUTBOX_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as PendingEntry[]
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export function saveOutbox(items: PendingEntry[]): void {
  try {
    if (items.length === 0) localStorage.removeItem(OUTBOX_KEY)
    else localStorage.setItem(OUTBOX_KEY, JSON.stringify(items))
  } catch {
    /* storage unavailable — the in-memory list still works for this session */
  }
}

export function enqueueEntry(item: PendingEntry): PendingEntry[] {
  const next = [...loadOutbox().filter((p) => p.id !== item.id), item]
  saveOutbox(next)
  return next
}

export function removeOutboxEntry(id: string): PendingEntry[] {
  const next = loadOutbox().filter((p) => p.id !== id)
  saveOutbox(next)
  return next
}
