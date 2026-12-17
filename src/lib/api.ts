import { backend, hasBackend } from './backend'
import { buildSampleData, DEMO_CIRCLE_ID, DEMO_USER_ID } from './sample'
import { generateInviteCode, normalizeInviteCode } from './invite'
import {
  ApiError,
  type AppUser,
  type CareApi,
  type CircleBundle,
  type CircleInput,
  type CircleRow,
  type CircleSummary,
  type EntryDraft,
  type EntryRow,
  type MemberRow,
} from './types'

const NETWORK_MSG = "We couldn't reach the care server. Check your connection and try again."

const AUTH_MESSAGES: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: "That email and password don't match. Try again.",
  INVALID_CREDENTIALS: "That email and password don't match. Try again.",
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: 'An account already exists for that email. Try signing in instead.',
  USER_ALREADY_EXISTS: 'An account already exists for that email. Try signing in instead.',
  PASSWORD_TOO_SHORT: 'Use a password with at least 8 characters.',
  PASSWORD_TOO_LONG: 'That password is too long. Try something shorter.',
  INVALID_EMAIL: 'Enter a valid email address.',
  EMAIL_NOT_VERIFIED: 'Check your email and verify the address first.',
  INVALID_ORIGIN: "This site isn't allowed to sign in yet.",
  over_request_rate_limit: 'Too many attempts. Wait a minute and try again.',
  DATABASE_UNAVAILABLE: 'The care server is waking up. Try again in a moment.',
  UNAUTHORIZED: 'Please sign in again.',
  SESSION_NOT_FOUND: 'Please sign in again.',
}

function isAuthLike(err: { name?: string; status?: number }): boolean {
  return err.name === 'AuthError' || typeof err.status === 'number'
}

/** Turn SDK/PostgREST errors into sentences a tired caregiver can read. */
export function mapBackendError(error: unknown): ApiError {
  if (error instanceof ApiError) return error
  const e = (error ?? {}) as { name?: string; message?: string; code?: string; status?: number }
  const raw = e.message ?? ''
  const code = e.code ?? ''
  if (/failed to fetch|networkerror|load failed|network request failed|fetch failed/i.test(raw) || e.name === 'TypeError') {
    return new ApiError('NETWORK', NETWORK_MSG)
  }
  if (e.name === 'AuthRetryableFetchError') return new ApiError('NETWORK', NETWORK_MSG)
  if (isAuthLike(e)) {
    if (code && AUTH_MESSAGES[code]) return new ApiError(code, AUTH_MESSAGES[code])
    if (e.status === 429) return new ApiError('RATE_LIMIT', AUTH_MESSAGES.over_request_rate_limit)
    return new ApiError(code || 'AUTH', 'We could not sign you in. Check your details and try again.')
  }
  if (code === '42501' || /permission denied|row-level security/i.test(raw)) {
    return new ApiError('FORBIDDEN', "You don't have access to that in this care circle.")
  }
  if (code === 'PGRST116' || /0 rows|multiple \(2\) rows/i.test(raw)) {
    return new ApiError('NOT_FOUND', 'That care circle was not found, or you are not a member.')
  }
  if (code === 'PGRST205' || /could not find the table/i.test(raw)) {
    return new ApiError('NOT_READY', 'The care server is still getting set up. Try again shortly.')
  }
  if (code === 'DB_UNAVAILABLE' || /database is restarting/i.test(raw)) {
    return new ApiError('DB_UNAVAILABLE', 'The care server is waking up. Try again in a moment.')
  }
  if (code === 'WRITE_CONFLICT' || code === '23505' || /duplicate key/i.test(raw)) {
    return new ApiError('CONFLICT', 'That change was already saved.')
  }
  if (/invite_not_found/i.test(raw) || code === 'P0001') {
    return new ApiError('INVITE_NOT_FOUND', "That invite code wasn't found. Check the six characters and try again.")
  }
  if (/Invalid login credentials|invalid email or password/i.test(raw)) {
    return new ApiError('AUTH', AUTH_MESSAGES.INVALID_EMAIL_OR_PASSWORD)
  }
  return new ApiError(code || 'UNKNOWN', 'Something went wrong on the care server. Please try again.')
}

function uniqueViolation(error: unknown): boolean {
  const e = (error ?? {}) as { code?: string; message?: string }
  return e.code === '23505' || e.code === 'WRITE_CONFLICT' || /duplicate key/i.test(e.message ?? '')
}

function requireData<T>(res: { data: T | null; error: unknown }, what: string): T {
  if (res.error) throw mapBackendError(res.error)
  if (res.data === null || res.data === undefined) throw new ApiError('EMPTY', `We could not load ${what}. Try again.`)
  return res.data
}

function userFromSession(session: { user?: { id?: string; email?: string; name?: string | null } } | null | undefined): AppUser | null {
  const u = session?.user
  if (!u?.id) return null
  const email = u.email ?? ''
  return { id: u.id, email, name: (u.name && u.name.trim()) || email.split('@')[0] || 'Caregiver' }
}

function sortEntriesDesc(entries: EntryRow[]): EntryRow[] {
  return [...entries].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
}

function summarise(
  circles: CircleRow[],
  members: MemberRow[],
  entries: Pick<EntryRow, 'circle_id' | 'kind' | 'is_resolved' | 'created_at'>[],
  meId: string,
): CircleSummary[] {
  return circles
    .filter((c) => c.owner_id === meId || members.some((m) => m.circle_id === c.id && m.user_id === meId))
    .map((c) => {
      const mine = members.find((m) => m.circle_id === c.id && m.user_id === meId)
      const cEntries = entries.filter((e) => e.circle_id === c.id)
      const lastActivityMs = cEntries.reduce((max, e) => {
        const t = new Date(e.created_at).getTime()
        return t > max ? t : max
      }, 0)
      return {
        ...c,
        my_role: mine?.role ?? (c.owner_id === meId ? 'owner' : 'member'),
        last_seen_at: mine?.last_seen_at ?? c.created_at,
        open_questions: cEntries.filter((e) => e.kind === 'question' && !e.is_resolved).length,
        last_activity: lastActivityMs ? new Date(lastActivityMs).toISOString() : null,
        member_count: members.filter((m) => m.circle_id === c.id).length,
      }
    })
    .sort((a, b) => {
      const at = new Date(a.last_activity ?? a.created_at).getTime()
      const bt = new Date(b.last_activity ?? b.created_at).getTime()
      return bt - at
    })
}

/* ------------------------------------------------------------------ */
/* Remote adapter — AWS Amplify Gen 3 (Postgres + managed Better Auth) */
/* ------------------------------------------------------------------ */

export class RemoteCareApi implements CareApi {
  readonly mode = 'remote' as const

  async getSession(): Promise<AppUser | null> {
    try {
      const { data, error } = await backend().auth.getSession()
      if (error) return null
      return userFromSession(data?.session ?? null)
    } catch {
      return null
    }
  }

  private async requireUser(): Promise<AppUser> {
    const user = await this.getSession()
    if (!user) throw new ApiError('UNAUTHENTICATED', 'Your session has ended. Please sign in again.')
    return user
  }

  async signUp(email: string, password: string, name: string): Promise<AppUser> {
    const cleanEmail = email.trim().toLowerCase()
    try {
      const { error } = await backend().auth.signUp.email({ email: cleanEmail, password, name: name.trim() })
      if (error) throw mapBackendError(error)
    } catch (err) {
      throw mapBackendError(err)
    }
    const user = await this.getSession()
    if (!user) throw new ApiError('AUTH', "Your account was created, but we couldn't sign you in. Try signing in.")
    return user
  }

  async signIn(email: string, password: string): Promise<AppUser> {
    try {
      const { error } = await backend().auth.signIn.email({ email: email.trim().toLowerCase(), password })
      if (error) throw mapBackendError(error)
    } catch (err) {
      throw mapBackendError(err)
    }
    const user = await this.getSession()
    if (!user) throw new ApiError('AUTH', "We couldn't start your session. Please try again.")
    return user
  }

  async signOut(): Promise<void> {
    try {
      await backend().auth.signOut()
    } catch {
      /* clearing the local session is what matters */
    }
  }

  async listCircles(): Promise<CircleSummary[]> {
    const me = await this.requireUser()
    const b = backend()
    try {
      const [circlesRes, membersRes, entriesRes] = await Promise.all([
        b.from('circles').select('*').order('created_at', { ascending: false }),
        b.from('circle_members').select('*'),
        b.from('entries').select('id, circle_id, kind, is_resolved, created_at'),
      ])
      const circles = requireData(circlesRes, 'your care circles') as unknown as CircleRow[]
      const members = (membersRes.error ? [] : (membersRes.data ?? [])) as unknown as MemberRow[]
      const entries = (entriesRes.error ? [] : (entriesRes.data ?? [])) as unknown as Pick<
        EntryRow,
        'circle_id' | 'kind' | 'is_resolved' | 'created_at'
      >[]
      return summarise(circles, members, entries, me.id)
    } catch (err) {
      throw mapBackendError(err)
    }
  }

  async getCircle(id: string): Promise<CircleBundle> {
    await this.requireUser()
    const b = backend()
    try {
      const [circleRes, membersRes, entriesRes] = await Promise.all([
        b.from('circles').select('*').eq('id', id).single(),
        b.from('circle_members').select('*').eq('circle_id', id).order('joined_at', { ascending: true }),
        b.from('entries').select('*').eq('circle_id', id).order('created_at', { ascending: false }),
      ])
      return {
        circle: requireData(circleRes, 'this care circle') as unknown as CircleRow,
        members: (membersRes.error ? [] : (membersRes.data ?? [])) as unknown as MemberRow[],
        entries: sortEntriesDesc((entriesRes.error ? [] : (entriesRes.data ?? [])) as unknown as EntryRow[]),
      }
    } catch (err) {
      throw mapBackendError(err)
    }
  }

  async createCircle(input: CircleInput): Promise<CircleRow> {
    const me = await this.requireUser()
    const b = backend()
    let circle: CircleRow | null = null
    for (let attempt = 0; attempt < 4 && !circle; attempt++) {
      const invite_code = generateInviteCode()
      const name = input.name?.trim() || `${input.patient_name.trim()}'s care`
      const res = await b
        .from('circles')
        .insert({
          name,
          patient_name: input.patient_name.trim(),
          hospital: input.hospital?.trim() || null,
          ward: input.ward?.trim() || null,
          invite_code,
          owner_id: me.id,
        })
        .select()
        .single()
      if (!res.error) {
        circle = res.data as unknown as CircleRow
        break
      }
      if (uniqueViolation(res.error) && attempt < 3) continue
      throw mapBackendError(res.error)
    }
    if (!circle) throw new ApiError('UNKNOWN', 'We could not create a circle. Please try again.')

    const memberRes = await b
      .from('circle_members')
      .insert({
        circle_id: circle.id,
        user_id: me.id,
        display_name: me.name || 'Caregiver',
        role: 'owner',
        last_seen_at: new Date().toISOString(),
      })
      .select()
      .single()
    if (memberRes.error) throw mapBackendError(memberRes.error)
    return circle
  }

  async joinCircle(code: string, name: string): Promise<CircleRow> {
    const me = await this.requireUser()
    const b = backend()
    const res = await b.rpc('join_circle', {
      p_code: normalizeInviteCode(code),
      p_name: name.trim() || me.name || 'Caregiver',
    })
    if (res.error) throw mapBackendError(res.error)
    const raw = res.data as unknown
    let id = ''
    if (typeof raw === 'string') id = raw
    else if (Array.isArray(raw) && raw.length > 0) {
      const first = raw[0] as unknown
      id = typeof first === 'string' ? first : typeof (first as { join_circle?: string })?.join_circle === 'string' ? (first as { join_circle: string }).join_circle : ''
    } else if (raw && typeof raw === 'object' && typeof (raw as { join_circle?: string }).join_circle === 'string') {
      id = (raw as { join_circle: string }).join_circle
    }
    if (!id) throw new ApiError('INVITE_NOT_FOUND', "That invite code wasn't found. Check the six characters and try again.")
    const bundle = await this.getCircle(id)
    return bundle.circle
  }

  async addEntry(circleId: string, draft: EntryDraft): Promise<EntryRow> {
    const me = await this.requireUser()
    const b = backend()
    const row = {
      id: draft.id ?? crypto.randomUUID(),
      circle_id: circleId,
      author_id: me.id,
      author_name: me.name || 'Caregiver',
      kind: draft.kind,
      title: draft.title.trim(),
      detail: draft.detail?.trim() || null,
      occurred_at: draft.occurred_at ?? new Date().toISOString(),
      severity: draft.kind === 'symptom' ? (draft.severity ?? 1) : null,
    }
    const res = await b.from('entries').insert(row).select().single()
    if (res.error) {
      // Idempotent retry: an earlier attempt may have landed even if its response was lost.
      if (uniqueViolation(res.error)) {
        const existing = await b.from('entries').select('*').eq('id', row.id).maybeSingle()
        if (!existing.error && existing.data) return existing.data as unknown as EntryRow
      }
      throw mapBackendError(res.error)
    }
    return res.data as unknown as EntryRow
  }

  async resolveQuestion(entryId: string, resolved: boolean): Promise<EntryRow> {
    const me = await this.requireUser()
    const res = await backend()
      .from('entries')
      .update({
        is_resolved: resolved,
        resolved_at: resolved ? new Date().toISOString() : null,
        resolved_by: resolved ? me.id : null,
      })
      .eq('id', entryId)
      .select()
      .single()
    if (res.error) throw mapBackendError(res.error)
    return res.data as unknown as EntryRow
  }

  async ackHandoff(circleId: string): Promise<void> {
    const me = await this.requireUser()
    const res = await backend()
      .from('circle_members')
      .update({ last_seen_at: new Date().toISOString() })
      .eq('circle_id', circleId)
      .eq('user_id', me.id)
      .select('circle_id')
    if (res.error) throw mapBackendError(res.error)
  }

  async deleteCircle(circleId: string): Promise<void> {
    const res = await backend().from('circles').delete().eq('id', circleId).select('id')
    if (res.error) throw mapBackendError(res.error)
  }

  async leaveCircle(circleId: string): Promise<void> {
    const me = await this.requireUser()
    const res = await backend()
      .from('circle_members')
      .delete()
      .eq('circle_id', circleId)
      .eq('user_id', me.id)
      .select('circle_id')
    if (res.error) throw mapBackendError(res.error)
  }
}

/* ------------------------------------------------------------------ */
/* Local adapter — used when no backend env vars exist, and for demo  */
/* ------------------------------------------------------------------ */

interface LocalUserRecord {
  id: string
  email: string
  name: string
  password: string
}

interface LocalState {
  users: Record<string, LocalUserRecord>
  currentUserId: string | null
  circles: CircleRow[]
  members: MemberRow[]
  entries: EntryRow[]
}

const LOCAL_KEY = 'baton.local.v1'

function emptyState(): LocalState {
  return { users: {}, currentUserId: null, circles: [], members: [], entries: [] }
}

function readLocal(key: string): LocalState {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return emptyState()
    const parsed = JSON.parse(raw) as Partial<LocalState>
    return {
      users: parsed.users ?? {},
      currentUserId: parsed.currentUserId ?? null,
      circles: parsed.circles ?? [],
      members: parsed.members ?? [],
      entries: parsed.entries ?? [],
    }
  } catch {
    return emptyState()
  }
}

export class LocalCareApi implements CareApi {
  readonly mode: 'local' | 'demo'
  private state: LocalState
  private readonly persist: boolean
  private readonly demoUser: AppUser | null

  constructor(options: { demo?: boolean; now?: Date } = {}) {
    this.mode = options.demo ? 'demo' : 'local'
    this.persist = !options.demo
    if (options.demo) {
      const sample = buildSampleData(options.now ?? new Date())
      this.state = {
        users: {
          [sample.user.id]: {
            id: sample.user.id,
            email: sample.user.email,
            name: sample.user.name,
            password: 'demo-password',
          },
        },
        currentUserId: DEMO_USER_ID,
        circles: [sample.circle],
        members: sample.members,
        entries: sample.entries,
      }
      this.demoUser = sample.user
    } else {
      this.state = readLocal(LOCAL_KEY)
      this.demoUser = null
    }
  }

  private save(): void {
    if (!this.persist) return
    try {
      localStorage.setItem(LOCAL_KEY, JSON.stringify(this.state))
    } catch {
      /* storage full or blocked: the session still works in memory */
    }
  }

  private userObject(rec: LocalUserRecord): AppUser {
    return { id: rec.id, email: rec.email, name: rec.name }
  }

  private requireUser(): AppUser {
    if (this.mode === 'demo' && this.demoUser) return this.demoUser
    const rec = this.state.currentUserId ? this.state.users[this.state.currentUserId] : null
    if (!rec) throw new ApiError('UNAUTHENTICATED', 'Please sign in to continue.')
    return this.userObject(rec)
  }

  async getSession(): Promise<AppUser | null> {
    if (this.mode === 'demo' && this.demoUser) return this.demoUser
    const rec = this.state.currentUserId ? this.state.users[this.state.currentUserId] : null
    return rec ? this.userObject(rec) : null
  }

  async signUp(email: string, password: string, name: string): Promise<AppUser> {
    if (this.mode === 'demo') throw new ApiError('DEMO', 'Sign-up is disabled in the demo.')
    const clean = email.trim().toLowerCase()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) throw new ApiError('INVALID_EMAIL', 'Enter a valid email address.')
    if (password.length < 8) throw new ApiError('PASSWORD_TOO_SHORT', 'Use a password with at least 8 characters.')
    if (Object.values(this.state.users).some((u) => u.email === clean)) {
      throw new ApiError('USER_EXISTS', 'An account already exists for that email. Try signing in instead.')
    }
    const id = `u-${crypto.randomUUID()}`
    const rec: LocalUserRecord = { id, email: clean, name: name.trim() || clean.split('@')[0], password }
    this.state.users[id] = rec
    this.state.currentUserId = id
    this.save()
    return this.userObject(rec)
  }

  async signIn(email: string, password: string): Promise<AppUser> {
    if (this.mode === 'demo') throw new ApiError('DEMO', 'Sign-in is disabled in the demo.')
    const clean = email.trim().toLowerCase()
    const rec = Object.values(this.state.users).find((u) => u.email === clean)
    if (!rec || rec.password !== password) {
      throw new ApiError('AUTH', "That email and password don't match. Try again.")
    }
    this.state.currentUserId = rec.id
    this.save()
    return this.userObject(rec)
  }

  async signOut(): Promise<void> {
    if (this.mode === 'demo') return
    this.state.currentUserId = null
    this.save()
  }

  async listCircles(): Promise<CircleSummary[]> {
    const me = this.requireUser()
    return summarise(this.state.circles, this.state.members, this.state.entries, me.id)
  }

  async getCircle(id: string): Promise<CircleBundle> {
    const me = this.requireUser()
    const circle = this.state.circles.find((c) => c.id === id)
    const mine = this.state.members.find((m) => m.circle_id === id && m.user_id === me.id)
    if (!circle || (!mine && circle.owner_id !== me.id)) {
      throw new ApiError('NOT_FOUND', 'That care circle was not found, or you are not a member.')
    }
    return {
      circle,
      members: this.state.members
        .filter((m) => m.circle_id === id)
        .sort((a, b) => new Date(a.joined_at).getTime() - new Date(b.joined_at).getTime()),
      entries: sortEntriesDesc(this.state.entries.filter((e) => e.circle_id === id)),
    }
  }

  async createCircle(input: CircleInput): Promise<CircleRow> {
    const me = this.requireUser()
    const now = new Date().toISOString()
    let invite_code = generateInviteCode()
    while (this.state.circles.some((c) => c.invite_code === invite_code)) invite_code = generateInviteCode()
    const circle: CircleRow = {
      id: crypto.randomUUID(),
      name: input.name?.trim() || `${input.patient_name.trim()}'s care`,
      patient_name: input.patient_name.trim(),
      hospital: input.hospital?.trim() || null,
      ward: input.ward?.trim() || null,
      invite_code,
      owner_id: me.id,
      created_at: now,
    }
    this.state.circles.push(circle)
    this.state.members.push({
      circle_id: circle.id,
      user_id: me.id,
      display_name: me.name || 'Caregiver',
      role: 'owner',
      last_seen_at: now,
      joined_at: now,
    })
    this.save()
    return circle
  }

  async joinCircle(code: string, name: string): Promise<CircleRow> {
    const me = this.requireUser()
    const clean = normalizeInviteCode(code)
    const circle = this.state.circles.find((c) => c.invite_code === clean)
    if (!circle) throw new ApiError('INVITE_NOT_FOUND', "That invite code wasn't found. Check the six characters and try again.")
    if (!this.state.members.some((m) => m.circle_id === circle.id && m.user_id === me.id)) {
      this.state.members.push({
        circle_id: circle.id,
        user_id: me.id,
        display_name: name.trim() || me.name || 'Caregiver',
        role: 'member',
        last_seen_at: new Date(0).toISOString(),
        joined_at: new Date().toISOString(),
      })
      this.save()
    }
    return circle
  }

  async addEntry(circleId: string, draft: EntryDraft): Promise<EntryRow> {
    const me = this.requireUser()
    const mine = this.state.members.find((m) => m.circle_id === circleId && m.user_id === me.id)
    if (!mine) throw new ApiError('FORBIDDEN', "You don't have access to that in this care circle.")
    const now = new Date().toISOString()
    const existing = draft.id ? this.state.entries.find((e) => e.id === draft.id) : undefined
    if (existing) return existing
    const row: EntryRow = {
      id: draft.id ?? crypto.randomUUID(),
      circle_id: circleId,
      author_id: me.id,
      author_name: me.name || 'Caregiver',
      kind: draft.kind,
      title: draft.title.trim(),
      detail: draft.detail?.trim() || null,
      occurred_at: draft.occurred_at ?? now,
      severity: draft.kind === 'symptom' ? (draft.severity ?? 1) : null,
      is_resolved: false,
      resolved_at: null,
      resolved_by: null,
      created_at: now,
    }
    this.state.entries.push(row)
    this.save()
    return row
  }

  async resolveQuestion(entryId: string, resolved: boolean): Promise<EntryRow> {
    const me = this.requireUser()
    const entry = this.state.entries.find((e) => e.id === entryId)
    if (!entry) throw new ApiError('NOT_FOUND', 'That entry was not found.')
    entry.is_resolved = resolved
    entry.resolved_at = resolved ? new Date().toISOString() : null
    entry.resolved_by = resolved ? me.id : null
    this.save()
    return entry
  }

  async ackHandoff(circleId: string): Promise<void> {
    const me = this.requireUser()
    const mine = this.state.members.find((m) => m.circle_id === circleId && m.user_id === me.id)
    if (mine) {
      mine.last_seen_at = new Date().toISOString()
      this.save()
    }
  }

  async deleteCircle(circleId: string): Promise<void> {
    const me = this.requireUser()
    const circle = this.state.circles.find((c) => c.id === circleId)
    if (!circle) return
    if (circle.owner_id !== me.id) throw new ApiError('FORBIDDEN', 'Only the circle owner can delete this care circle.')
    this.state.circles = this.state.circles.filter((c) => c.id !== circleId)
    this.state.members = this.state.members.filter((m) => m.circle_id !== circleId)
    this.state.entries = this.state.entries.filter((e) => e.circle_id !== circleId)
    this.save()
  }

  async leaveCircle(circleId: string): Promise<void> {
    const me = this.requireUser()
    this.state.members = this.state.members.filter((m) => !(m.circle_id === circleId && m.user_id === me.id))
    this.save()
  }
}

/* ------------------------------------------------------------------ */

let appApi: CareApi | null = null
let demoApi: CareApi | null = null

/** App-wide API: remote when Amplify injected backend env vars, local demo otherwise. */
export function getAppApi(): CareApi {
  if (!appApi) appApi = hasBackend() ? new RemoteCareApi() : new LocalCareApi()
  return appApi
}

export function getDemoApi(): CareApi {
  if (!demoApi) demoApi = new LocalCareApi({ demo: true })
  return demoApi
}
