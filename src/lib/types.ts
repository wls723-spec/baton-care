export type EntryKind = 'med' | 'meal' | 'symptom' | 'instruction' | 'question' | 'note'

export const ENTRY_KINDS: EntryKind[] = [
  'med',
  'meal',
  'symptom',
  'instruction',
  'question',
  'note',
]

export const KIND_LABEL: Record<EntryKind, string> = {
  med: 'Medication',
  meal: 'Meal',
  symptom: 'Symptom',
  instruction: 'Instruction',
  question: 'Question',
  note: 'Note',
}

export const KIND_SHORT: Record<EntryKind, string> = {
  med: 'Med',
  meal: 'Meal',
  symptom: 'Symptom',
  instruction: 'Instruction',
  question: 'Question',
  note: 'Note',
}

export interface AppUser {
  id: string
  email: string
  name: string
}

/** Matches public.circles in migrations/0001_init.sql */
export interface CircleRow {
  id: string
  name: string
  patient_name: string
  hospital: string | null
  ward: string | null
  invite_code: string
  owner_id: string
  created_at: string
}

/** Matches public.circle_members */
export interface MemberRow {
  circle_id: string
  user_id: string
  display_name: string
  role: 'owner' | 'member'
  last_seen_at: string
  joined_at: string
}

/** Matches public.entries */
export interface EntryRow {
  id: string
  circle_id: string
  author_id: string
  author_name: string
  kind: EntryKind
  title: string
  detail: string | null
  occurred_at: string
  severity: number | null
  is_resolved: boolean
  resolved_at: string | null
  resolved_by: string | null
  created_at: string
}

export interface CircleSummary extends CircleRow {
  my_role: 'owner' | 'member'
  last_seen_at: string
  open_questions: number
  last_activity: string | null
  member_count: number
}

export interface CircleBundle {
  circle: CircleRow
  members: MemberRow[]
  entries: EntryRow[]
}

export interface CircleInput {
  name?: string
  patient_name: string
  hospital?: string
  ward?: string
}

export interface EntryDraft {
  /** Client-generated UUID makes offline retries idempotent. */
  id?: string
  kind: EntryKind
  title: string
  detail?: string | null
  occurred_at?: string
  severity?: number | null
}

export interface CareApi {
  readonly mode: 'remote' | 'local' | 'demo'
  getSession(): Promise<AppUser | null>
  signUp(email: string, password: string, name: string): Promise<AppUser>
  signIn(email: string, password: string): Promise<AppUser>
  signOut(): Promise<void>
  listCircles(): Promise<CircleSummary[]>
  getCircle(id: string): Promise<CircleBundle>
  createCircle(input: CircleInput): Promise<CircleRow>
  joinCircle(code: string, name: string): Promise<CircleRow>
  addEntry(circleId: string, draft: EntryDraft): Promise<EntryRow>
  resolveQuestion(entryId: string, resolved: boolean): Promise<EntryRow>
  ackHandoff(circleId: string): Promise<void>
  deleteCircle(circleId: string): Promise<void>
  leaveCircle(circleId: string): Promise<void>
}

export class ApiError extends Error {
  code: string
  constructor(code: string, message: string) {
    super(message)
    this.name = 'ApiError'
    this.code = code
  }
}

export function isNetworkFailure(err: unknown): boolean {
  if (err instanceof ApiError) return err.code === 'NETWORK'
  if (err instanceof TypeError) return true
  const msg = err instanceof Error ? err.message : String(err ?? '')
  return /failed to fetch|networkerror|load failed|network request failed|fetch failed|offline/i.test(msg)
}

export function messageForError(err: unknown): string {
  if (err instanceof ApiError) return err.message
  if (isNetworkFailure(err)) {
    return "We couldn't reach the care server. Check your connection and try again."
  }
  const msg = err instanceof Error ? err.message : ''
  return msg || 'Something went wrong. Please try again.'
}
