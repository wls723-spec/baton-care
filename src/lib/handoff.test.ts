import { describe, expect, it } from 'vitest'
import { buildHandoff, countOpenQuestions, formatSummary, groupByDay } from './handoff'
import type { EntryRow } from './types'

const now = new Date(2026, 11, 17, 9, 0, 0)
const hoursAgo = (h: number) => new Date(now.getTime() - h * 3600 * 1000).toISOString()

function entry(partial: Partial<EntryRow> & Pick<EntryRow, 'id' | 'kind' | 'title' | 'created_at'>): EntryRow {
  return {
    circle_id: 'c1',
    author_id: 'me',
    author_name: 'Jina',
    detail: null,
    occurred_at: partial.created_at,
    severity: null,
    is_resolved: false,
    resolved_at: null,
    resolved_by: null,
    ...partial,
  }
}

const entries: EntryRow[] = [
  entry({ id: 'mine-old', kind: 'note', title: 'Mine, before check-in', created_at: hoursAgo(20) }),
  entry({ id: 'other-old', kind: 'note', title: 'Other, before check-in', author_id: 'minho', author_name: 'Minho', created_at: hoursAgo(15) }),
  entry({ id: 'other-new-1', kind: 'med', title: 'BP med · 5mg', author_id: 'minho', author_name: 'Minho', created_at: hoursAgo(5), occurred_at: hoursAgo(5) }),
  entry({ id: 'other-new-2', kind: 'question', title: 'Soft food Thursday?', author_id: 'minho', author_name: 'Minho', created_at: hoursAgo(3) }),
  entry({ id: 'q-old', kind: 'question', title: 'Dizzy from new medicine?', created_at: hoursAgo(10) }),
  entry({ id: 'q-done', kind: 'question', title: 'Drain removal?', created_at: hoursAgo(30), is_resolved: true }),
  entry({ id: 'med-old', kind: 'med', title: 'Old med', created_at: hoursAgo(30), occurred_at: hoursAgo(30) }),
  entry({ id: 'med-new', kind: 'med', title: 'Evening med', created_at: hoursAgo(12), occurred_at: hoursAgo(12) }),
]

describe('buildHandoff', () => {
  const lastSeenAt = hoursAgo(14)
  const handoff = buildHandoff(entries, 'me', lastSeenAt, now)

  it('shows only other caregivers’ entries logged after my last check-in, oldest first', () => {
    expect(handoff.newEntries.map((e) => e.id)).toEqual(['other-new-1', 'other-new-2'])
  })

  it('lists every open question regardless of who asked or when', () => {
    expect(handoff.openQuestions.map((e) => e.id)).toEqual(['q-old', 'other-new-2'])
  })

  it('shows medications from the last 24 hours, newest first', () => {
    expect(handoff.recentMeds.map((e) => e.id)).toEqual(['other-new-1', 'med-new'])
  })

  it('returns empty new entries when nothing happened since last seen', () => {
    const fresh = buildHandoff(entries, 'me', now.toISOString(), now)
    expect(fresh.newEntries).toEqual([])
    expect(fresh.openQuestions).toHaveLength(2)
  })

  it('treats a missing last-seen stamp as never seen', () => {
    const all = buildHandoff(entries, 'me', null, now)
    expect(all.newEntries.map((e) => e.id)).toEqual(['other-old', 'other-new-1', 'other-new-2'])
  })
})

describe('countOpenQuestions', () => {
  it('counts unresolved questions only', () => {
    expect(countOpenQuestions(entries)).toBe(2)
    expect(countOpenQuestions([])).toBe(0)
  })
})

describe('groupByDay', () => {
  it('groups entries into Today and Yesterday, newest first', () => {
    const today = entry({ id: 't', kind: 'note', title: 'Today', created_at: new Date(2026, 11, 17, 8, 0, 0).toISOString() })
    const yesterday = entry({ id: 'y', kind: 'note', title: 'Yesterday', created_at: new Date(2026, 11, 16, 22, 0, 0).toISOString() })
    const older = entry({ id: 'o', kind: 'note', title: 'Older', created_at: new Date(2026, 11, 14, 10, 0, 0).toISOString() })
    const groups = groupByDay([older, today, yesterday], now)
    expect(groups.map((g) => g.label)).toEqual(['Today', 'Yesterday', expect.stringContaining('Dec 14')])
    expect(groups[0].entries.map((e) => e.id)).toEqual(['t'])
    expect(groups[1].entries.map((e) => e.id)).toEqual(['y'])
  })

  it('sorts entries within a day newest first', () => {
    const a = entry({ id: 'a', kind: 'note', title: 'A', created_at: new Date(2026, 11, 17, 7, 0, 0).toISOString() })
    const b = entry({ id: 'b', kind: 'note', title: 'B', created_at: new Date(2026, 11, 17, 8, 0, 0).toISOString() })
    const groups = groupByDay([a, b], now)
    expect(groups).toHaveLength(1)
    expect(groups[0].entries.map((e) => e.id)).toEqual(['b', 'a'])
  })
})

describe('formatSummary', () => {
  it('includes every handoff section and the disclaimer', () => {
    const handoff = buildHandoff(entries, 'me', hoursAgo(14), now)
    const text = formatSummary(
      { patient_name: 'Appa', hospital: "Seoul St. Mary's", ward: 'Ward 7B' },
      { name: 'Jina' },
      handoff,
      now,
    )
    expect(text).toContain('BATON CARE — Handoff for Appa (Seoul St. Mary\'s · Ward 7B)')
    expect(text).toContain('NEW SINCE YOUR LAST CHECK-IN (2)')
    expect(text).toContain('[Medication] BP med · 5mg')
    expect(text).toContain('OPEN FOR THE DOCTOR (2)')
    expect(text).toContain('- Dizzy from new medicine? (asked by Jina')
    expect(text).toContain('MEDICATION — LAST 24 HOURS (2)')
    expect(text).toContain('not medical advice')
  })

  it('says all caught up when there is nothing new', () => {
    const handoff = buildHandoff(entries, 'me', now.toISOString(), now)
    const text = formatSummary({ patient_name: 'Appa', hospital: null, ward: null }, { name: 'Jina' }, handoff, now)
    expect(text).toContain('Nothing new — you are all caught up.')
  })
})
