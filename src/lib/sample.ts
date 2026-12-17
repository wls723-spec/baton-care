import type { AppUser, CircleRow, EntryRow, MemberRow } from './types'

/**
 * A realistic, fully populated sample circle for the "See a live demo" path.
 * Nothing here touches the backend — judges can try every screen without an account.
 */
export const DEMO_CIRCLE_ID = '9b7c1a52-2f0e-4c6c-9a11-7d3e5b1c8a01'
export const DEMO_USER_ID = 'u-jina'

export interface SampleData {
  user: AppUser
  circle: CircleRow
  members: MemberRow[]
  entries: EntryRow[]
}

export function buildSampleData(now: Date = new Date()): SampleData {
  const hoursAgo = (h: number) => new Date(now.getTime() - h * 60 * 60 * 1000).toISOString()
  const minsAgo = (m: number) => new Date(now.getTime() - m * 60 * 1000).toISOString()

  const circle: CircleRow = {
    id: DEMO_CIRCLE_ID,
    name: "Appa's care",
    patient_name: 'Appa',
    hospital: "Seoul St. Mary's Hospital",
    ward: 'Ward 7B · Bed 12',
    invite_code: 'CARE27',
    owner_id: DEMO_USER_ID,
    created_at: hoursAgo(76),
  }

  const members: MemberRow[] = [
    {
      circle_id: DEMO_CIRCLE_ID,
      user_id: DEMO_USER_ID,
      display_name: 'Jina',
      role: 'owner',
      last_seen_at: hoursAgo(14),
      joined_at: hoursAgo(76),
    },
    {
      circle_id: DEMO_CIRCLE_ID,
      user_id: 'u-minho',
      display_name: 'Minho',
      role: 'member',
      last_seen_at: hoursAgo(2),
      joined_at: hoursAgo(70),
    },
  ]

  const entry = (
    partial: Partial<EntryRow> & Pick<EntryRow, 'id' | 'author_id' | 'author_name' | 'kind' | 'title' | 'occurred_at' | 'created_at'>,
  ): EntryRow => ({
    circle_id: DEMO_CIRCLE_ID,
    detail: null,
    severity: null,
    is_resolved: false,
    resolved_at: null,
    resolved_by: null,
    ...partial,
  })

  const entries: EntryRow[] = [
    entry({
      id: 'e-01',
      author_id: 'u-minho',
      author_name: 'Minho',
      kind: 'med',
      title: 'Blood pressure medicine · 5 mg',
      detail: 'Given with a little water at 7:00 AM. Next dose is around 1:00 PM.',
      occurred_at: hoursAgo(1),
      created_at: minsAgo(58),
    }),
    entry({
      id: 'e-02',
      author_id: 'u-minho',
      author_name: 'Minho',
      kind: 'note',
      title: 'Slept through most of the night',
      detail: 'Only woke up once around 2 AM. He said the room was a bit warm.',
      occurred_at: hoursAgo(2),
      created_at: hoursAgo(2),
    }),
    entry({
      id: 'e-03',
      author_id: 'u-minho',
      author_name: 'Minho',
      kind: 'meal',
      title: 'Breakfast — ate about half',
      detail: 'Rice porridge and soft tofu. Drank most of the water.',
      occurred_at: hoursAgo(3),
      created_at: hoursAgo(3),
    }),
    entry({
      id: 'e-04',
      author_id: 'u-minho',
      author_name: 'Minho',
      kind: 'question',
      title: 'Can he start soft food on Thursday?',
      detail: 'The resident will round after lunch — ask before we order anything.',
      occurred_at: hoursAgo(5),
      created_at: hoursAgo(5),
    }),
    entry({
      id: 'e-05',
      author_id: DEMO_USER_ID,
      author_name: 'Jina',
      kind: 'instruction',
      title: 'Keep the head of the bed at 30° after meals',
      detail: 'Nurse Park asked us to keep it up for 30 minutes after eating to help with reflux.',
      occurred_at: hoursAgo(9),
      created_at: hoursAgo(9),
    }),
    entry({
      id: 'e-06',
      author_id: DEMO_USER_ID,
      author_name: 'Jina',
      kind: 'symptom',
      title: 'Mild fever — 37.8 °C',
      detail: 'Gave a lukewarm sponge wipe. Nurse said to tell them if it passes 38.0 °C.',
      severity: 2,
      occurred_at: hoursAgo(10),
      created_at: hoursAgo(10),
    }),
    entry({
      id: 'e-07',
      author_id: DEMO_USER_ID,
      author_name: 'Jina',
      kind: 'med',
      title: 'Blood pressure medicine · 5 mg',
      detail: 'Given at 7:00 PM with dinner.',
      occurred_at: hoursAgo(12),
      created_at: hoursAgo(12),
    }),
    entry({
      id: 'e-08',
      author_id: DEMO_USER_ID,
      author_name: 'Jina',
      kind: 'question',
      title: 'Is the dizziness from the new medicine?',
      detail: 'He felt dizzy standing up after lunch. Ask the doctor at the next round.',
      occurred_at: hoursAgo(13),
      created_at: hoursAgo(13),
    }),
    entry({
      id: 'e-09',
      author_id: DEMO_USER_ID,
      author_name: 'Jina',
      kind: 'question',
      title: 'When can the drain be removed?',
      detail: 'Nurse said the doctor will check it Wednesday morning.',
      occurred_at: hoursAgo(26),
      created_at: hoursAgo(26),
      is_resolved: true,
      resolved_at: hoursAgo(20),
      resolved_by: 'u-minho',
    }),
    entry({
      id: 'e-10',
      author_id: DEMO_USER_ID,
      author_name: 'Jina',
      kind: 'note',
      title: 'First night in Ward 7B — settled in',
      detail: 'Parking voucher from the ward desk works for visitors until 10 PM.',
      occurred_at: hoursAgo(28),
      created_at: hoursAgo(28),
    }),
  ]

  return {
    user: { id: DEMO_USER_ID, email: 'jina@example.com', name: 'Jina' },
    circle,
    members,
    entries,
  }
}
