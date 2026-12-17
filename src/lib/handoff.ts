import { KIND_LABEL, type EntryRow } from './types'

const DAY_MS = 24 * 60 * 60 * 1000

export interface Handoff {
  newEntries: EntryRow[]
  openQuestions: EntryRow[]
  recentMeds: EntryRow[]
}

function time(value: string): number {
  const t = new Date(value).getTime()
  return Number.isNaN(t) ? 0 : t
}

/**
 * The heart of Baton Care: what does the next caregiver need to know?
 * - newEntries: entries other members logged since I last checked in
 * - openQuestions: every unanswered question for the doctor
 * - recentMeds: medication entries logged in the last 24 hours
 */
export function buildHandoff(
  entries: EntryRow[],
  meId: string,
  lastSeenAt: string | null | undefined,
  now: Date = new Date(),
): Handoff {
  const seen = lastSeenAt ? time(lastSeenAt) : 0

  const newEntries = entries
    .filter((e) => e.author_id !== meId && time(e.created_at) > seen)
    .sort((a, b) => time(a.created_at) - time(b.created_at))

  const openQuestions = entries
    .filter((e) => e.kind === 'question' && !e.is_resolved)
    .sort((a, b) => time(a.created_at) - time(b.created_at))

  const since = now.getTime() - DAY_MS
  const recentMeds = entries
    .filter((e) => e.kind === 'med' && time(e.occurred_at) >= since)
    .sort((a, b) => time(b.occurred_at) - time(a.occurred_at))

  return { newEntries, openQuestions, recentMeds }
}

export function countOpenQuestions(entries: EntryRow[]): number {
  return entries.filter((e) => e.kind === 'question' && !e.is_resolved).length
}

function startOfLocalDay(d: Date): number {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
}

export function dayLabel(iso: string, now: Date = new Date()): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return 'Earlier'
  const diffDays = Math.round((startOfLocalDay(now) - startOfLocalDay(d)) / DAY_MS)
  if (diffDays === 0) return 'Today'
  if (diffDays === 1) return 'Yesterday'
  return d.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })
}

export interface DayGroup {
  key: string
  label: string
  entries: EntryRow[]
}

/** Groups timeline entries (already newest-first) by local calendar day. */
export function groupByDay(entries: EntryRow[], now: Date = new Date()): DayGroup[] {
  const sorted = [...entries].sort((a, b) => time(b.created_at) - time(a.created_at))
  const groups: DayGroup[] = []
  for (const entry of sorted) {
    const d = new Date(entry.created_at)
    const key = Number.isNaN(d.getTime())
      ? 'unknown'
      : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    const last = groups[groups.length - 1]
    if (last && last.key === key) last.entries.push(entry)
    else groups.push({ key, label: dayLabel(entry.created_at, now), entries: [entry] })
  }
  return groups
}

export function formatTime(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
}

export function formatWhen(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

export function relativeTime(iso: string | null | undefined, now: Date = new Date()): string {
  if (!iso) return 'no updates yet'
  const diff = now.getTime() - time(iso)
  if (diff < 60 * 1000) return 'just now'
  const mins = Math.floor(diff / 60000)
  if (mins < 60) return `${mins}m ago`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  if (days < 7) return `${days}d ago`
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

export function entryLine(entry: EntryRow): string {
  const who = entry.author_name || 'Caregiver'
  const when = formatWhen(entry.occurred_at)
  const detail = entry.detail?.trim() ? ` — ${entry.detail.trim()}` : ''
  return `- [${KIND_LABEL[entry.kind]}] ${entry.title}${detail} (${who}, ${when})`
}

/** Plain-text handoff sheet for clipboard or printing. */
export function formatSummary(
  circle: { patient_name: string; hospital: string | null; ward: string | null },
  me: { name: string },
  handoff: Handoff,
  now: Date = new Date(),
): string {
  const place = [circle.hospital, circle.ward].filter(Boolean).join(' · ')
  const lines: string[] = []
  lines.push(`BATON CARE — Handoff for ${circle.patient_name}${place ? ` (${place})` : ''}`)
  lines.push(`Prepared for ${me.name} · ${now.toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}`)
  lines.push('')
  lines.push(`NEW SINCE YOUR LAST CHECK-IN (${handoff.newEntries.length})`)
  if (handoff.newEntries.length === 0) lines.push('- Nothing new — you are all caught up.')
  else handoff.newEntries.forEach((e) => lines.push(entryLine(e)))
  lines.push('')
  lines.push(`OPEN FOR THE DOCTOR (${handoff.openQuestions.length})`)
  if (handoff.openQuestions.length === 0) lines.push('- No open questions.')
  else handoff.openQuestions.forEach((e) => lines.push(`- ${e.title} (asked by ${e.author_name || 'Caregiver'}, ${formatWhen(e.created_at)})`))
  lines.push('')
  lines.push(`MEDICATION — LAST 24 HOURS (${handoff.recentMeds.length})`)
  if (handoff.recentMeds.length === 0) lines.push('- None logged.')
  else handoff.recentMeds.forEach((e) => lines.push(`- ${formatTime(e.occurred_at)} · ${e.title}${e.detail ? ` — ${e.detail}` : ''} (${e.author_name || 'Caregiver'})`))
  lines.push('')
  lines.push('Baton Care is a shared notebook for families, not medical advice.')
  return lines.join('\n')
}
