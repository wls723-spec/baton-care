# Architecture — Baton Care

## Stack at a glance

| Layer | Choice | Why |
|---|---|---|
| Frontend | **Vite 8 + React 19 + TypeScript**, React Router 7, hand-written CSS | Static SPA on Amplify Hosting (`dist/`), fast builds, tiny dependency tree, full control of the warm design |
| Backend | **AWS Amplify Gen 3**: managed PostgreSQL 17, managed Better Auth, PostgREST-compatible Data API, row-level security | All included in the Amplify **Basic ($0/mo)** plan; schema, grants and RLS live in `migrations/` in the repo |
| Auth | Email + password (managed Better Auth) via `@aws-amplifygen3/backend-client-js` | No separate auth service to run; sessions reach Postgres and RLS reads `auth.uid()` |
| Hosting | AWS Amplify Hosting (`aws amplifygen3 deploy`) | Public URL, CDN, SPA fallback (`amplify.jsonc` → `spa_fallback`) |
| Offline | Service worker app-shell cache + client-side outbox in `localStorage` | A hospital basement has no signal; notes must not vanish |
| Tests | Vitest (13 unit tests on handoff logic, grouping, summary, invite codes) | Fast, deterministic |

No paid AWS services: **no Bedrock, SES, S3, Lambda, or external LLM API**. The app runs entirely on Amplify Basic.

    flowchart LR
      subgraph Phone["Caregiver's phone (PWA)"]
        UI["React SPA"]
        SW["Service worker\n(app-shell cache)"]
        OUT["Outbox (localStorage)\nclient UUID + entry"]
      end
      UI -->|"auth.getSession / signIn / signUp"| AUTH["Amplify managed Better Auth\n/ auth"]
      UI -->|"backend.from(...).select / insert / update / rpc"| API["Amplify Data API\n(PostgREST-compatible /rest)"]
      API --> DB[("PostgreSQL 17\ncircles · circle_members · entries\nRLS policies")]
      UI -->|"offline or fetch fails"| OUT
      OUT -->|"online: retry same UUID"| API
      SW -->|"cache-first static, network-first navigation"| UI

## Repository layout

    baton-care/
    ├── amplify.jsonc                 # Amplify Gen 3 app: name, build, output, spa_fallback, auth appName
    ├── package.json / package-lock.json
    ├── vite.config.ts                # inlines AMPLIFY_BACKEND_URL / _PUBLISHABLE_KEY from process.env
    ├── vitest.config.ts / tsconfig.json
    ├── index.html
    ├── migrations/
    │   └── 20261217023000_create_baton_care_schema.sql
    ├── public/
    │   ├── manifest.webmanifest, sw.js, icon.svg, icon-192.png, icon-512.png
    ├── src/
    │   ├── main.tsx, App.tsx, styles.css
    │   ├── components/  Logo, Icons, Modal, HandoffCard, EntryItem, QuickAddSheet, InviteModal
    │   ├── pages/       Landing, AuthPage, Home, CirclePage
    │   └── lib/
    │       ├── api.ts        RemoteCareApi (Amplify SDK) + LocalCareApi (demo/local preview)
    │       ├── backend.ts    createClient(AMPLIFY_BACKEND_URL, AMPLIFY_BACKEND_PUBLISHABLE_KEY)
    │       ├── care-context.tsx
    │       ├── handoff.ts    buildHandoff / groupByDay / formatSummary (+ tests)
    │       ├── invite.ts     readable 6-char code alphabet (+ tests)
    │       ├── sample.ts     realistic demo circle
    │       ├── outbox.ts     offline queue
    │       ├── clipboard.ts
    │       └── types.ts      rows, API interface, error mapping
    ├── docs/                         # this documentation set + screenshots
    └── README.md, LICENSE (MIT)

## Data model (PostgreSQL)

    circles
      id uuid PK (gen_random_uuid)
      name text, patient_name text, hospital text, ward text
      invite_code text UNIQUE (6 chars [A-Z0-9])
      owner_id text -> auth."user"(id)   -- default auth.uid()
      created_at timestamptz

    circle_members
      (circle_id -> circles.id ON DELETE CASCADE, user_id -> auth."user"(id)) PK
      display_name text, role ['owner','member']
      last_seen_at timestamptz           -- drives "new since your last check-in"
      joined_at timestamptz

    entries
      id uuid PK (client-generated for idempotent offline retry; default gen_random_uuid)
      circle_id -> circles.id ON DELETE CASCADE
      author_id text, author_name text
      kind ['med','meal','symptom','instruction','question','note']
      title text, detail text
      occurred_at timestamptz, severity smallint 1..3 (symptoms)
      is_resolved bool, resolved_at, resolved_by (questions)
      created_at timestamptz

Indexes: `circles(owner_id)`, `circle_members(user_id)`, `entries(circle_id, created_at desc)`, `entries(circle_id, kind)`, `entries(author_id)`.

## Row-level security — the only permission layer

The browser holds only the **publishable key** (safe to ship). Postgres decides every row through `auth.uid()`; there is no API server between the client and the database.

| Table | Operation | Policy (to `authenticated`) |
|---|---|---|
| `circles` | SELECT | `owner_id = auth.uid()` OR member of the circle |
| | INSERT | `owner_id = auth.uid()` |
| | UPDATE / DELETE | owner only (`USING` + `WITH CHECK`) |
| `circle_members` | SELECT | `private.is_circle_member(circle_id)` |
| | INSERT | self only, and only as the owner of the circle (creator adds their own row) |
| | UPDATE | own row; column grant limited to `display_name`, `last_seen_at` |
| | DELETE | own row (leave a circle) |
| `entries` | SELECT / UPDATE / DELETE | any member of the entry's circle |
| | INSERT | member of the circle AND `author_id = auth.uid()` |
| | UPDATE grant | columns limited to `is_resolved`, `resolved_at`, `resolved_by` |

Two deliberate `security definer` functions, both hardened with `set search_path = ''` and `auth.uid()` checks:

1. `private.is_circle_member(uuid)` — lives in a non-exposed schema; used only inside the `circle_members` SELECT policy to avoid a recursive policy. Revoked from `public`, `execute` only to `authenticated`.
2. `public.join_circle(p_code text, p_name text)` — the invite path. The six-character code is the capability: the function looks up the circle by code (raising `invite_not_found` otherwise), inserts the caller **only** as themselves (`auth.uid()`) with role `member`, and returns the circle id. Exposed at `/rest/rpc/join_circle`, `execute` granted only to `authenticated` (no `anon`).

`anon` has no grants on any table. No view bypasses RLS.

## Key flows

### Sign-up / sign-in
`backend.auth.signUp.email({ email, password, name })` → session (email verification is off by default in Amplify Gen 3) → `signIn.email` / `getSession`. The client maps auth error codes (`INVALID_EMAIL_OR_PASSWORD`, `USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL`, `PASSWORD_TOO_SHORT`, `over_request_rate_limit`, …) to plain sentences. `AppUser` is the SDK session user (`id`, `email`, `name`).

### Create a circle
1. Client generates a 6-char code from `ABCDEFGHJKMNPQRSTUVWXYZ23456789` (no 0/O/1/I/L) → `insert` into `circles` with `owner_id = user.id` (retries on a duplicate code).
2. Client inserts its own `circle_members` row (`role = owner`, `last_seen_at = now`).
3. Navigates to `/app/c/<id>`.

### Join with a code
`backend.rpc('join_circle', { p_code, p_name })` → DB inserts membership → returns circle id → client loads `/app/c/<id>`. RLS makes every row in that circle readable from then on.

### Pass the baton
- `HandoffCard` calls `buildHandoff(entries, me.id, myLastSeenAt)`:
  - **newEntries**: other authors' entries with `created_at > last_seen_at`, oldest → newest (capped at 4 shown + count);
  - **openQuestions**: `kind = 'question' AND NOT is_resolved`;
  - **recentMeds**: `kind = 'med'` with `occurred_at` within 24h, newest first.
- "I've got the baton" → `PATCH circle_members { last_seen_at: now }` on the caller's row; the card instantly collapses to "All caught up".
- "Copy summary" builds a plain-text sheet; "Print" uses print CSS that hides navigation and prints just the handoff + members.

### Offline-first notes
- `addEntry` on the client first creates `id = crypto.randomUUID()` and the whole entry object.
- If `navigator.onLine === false`, or the insert rejects with a network error, the entry goes into the outbox (`localStorage` `baton.outbox.v1`) and renders immediately with *"Saved on this device · will sync"*.
- On `online` and on mount, the outbox flushes sequentially: each insert reuses the same client UUID. If the server already has it, the primary-key conflict (`23505`) is treated as success (`select` by id). A server rejection (e.g. access removed) drops that item and tells the user, so it cannot block the rest.
- The last successfully loaded `CircleBundle` is cached per circle (`baton.cache.<id>`) so an offline open shows the last saved copy with an offline banner.
- `public/sw.js` precaches the app shell, serves navigations network-first with `/index.html` fallback, static assets cache-first; cross-origin API calls are never intercepted.

### Demo mode
`LocalCareApi({ demo: true })` seeds a realistic sample circle in memory (`src/lib/sample.ts`): "Appa", Seoul St. Mary's Hospital Ward 7B, two caregivers (Jina, Minho), 10 entries across two days including an open doctor question, a resolved question, a symptom with severity, meds and a nurse instruction. `/demo` renders the same `CirclePage` through the same `CareApi` interface — all buttons work locally. When no backend env vars are present (local `npm run build`), `getAppApi()` also falls back to a `LocalCareApi` so the whole flow (sign up → create → add → invite) can be tested without AWS.

## Error handling & UX details

- Every SDK call checks `{ data, error }`; `mapBackendError()` translates PostgREST/Auth codes (42501, PGRST116, PGRST205, 23505, DB_UNAVAILABLE, auth codes, `invite_not_found`, fetch failures) into human sentences; raw database messages never reach the screen.
- Loading states: "Checking sign-in…", "Opening the circle…", "Loading your circles…"; empty states for home, timeline and filter results; error card with Retry and Back.
- Toasts announce acks, copies, adds, sync and failures.
- Accessibility: labelled forms, `aria-pressed` chips/tiles, `aria-modal` dialogs with Escape + backdrop close, focus-visible rings, 44px+ tap targets, semantic headings.
- Responsive: single column under 1000px with the handoff card first; sticky quick-add FAB on phones; bottom-sheet modal on phones.
- Print stylesheet turns the handoff card into a paper sheet for the bedside table.

## Cost of running the app

**$0.00/month on the AWS Amplify Basic plan** as configured:

| Resource | Amplify Basic allowance | Expected use for this app |
|---|---|---|
| Hosting compute (builds) | 5 vCPU-hrs + 400 GB-hrs / mo | < 0.1 vCPU-hr per deploy |
| CDN | 1M requests, 100 GB transfer / mo | a few thousand requests during judging |
| Backend compute | 100 BCU-hrs / month / backend | idles at 0 after 5 minutes without traffic; wakes in seconds |
| Database storage | 1 GB / backend (2 GB-mo account cap) | kilobytes of text rows |
| Auth + Data API | included with backend | email/password sign-in, RLS-protected queries |
| Other AWS services | none used | $0 |

Basic never bills: when an allowance runs out, that resource pauses until the next month. Two operational notes:
- A backend with no traffic for **7 days** is paused on Basic; run `aws amplifygen3 backend resume` (no request can wake it). Keep this in mind if the app has been idle before judging.
- No custom domain (uses the default `*.amplify.app` URL).

## Deploying (requires the user's AWS login)

    # Prereqs: AWS CLI v2 latest (includes aws amplifygen3), AWS account, `aws login` done
    aws agent-toolkit add-skill --skill-name aws-amplify        # already run on the build machine (proof in docs/)
    aws amplifygen3 app list                                    # verifies credentials, lists apps
    aws amplifygen3 create --name baton-care                    # writes/keeps amplify.jsonc, creates the app
    aws amplifygen3 deploy                                      # applies migrations, builds & deploys to preview
    # Take the Visit: URL from the CLI output (never construct it by hand).

For production (optional; needs an explicit yes):
`aws amplifygen3 deploy -e production` after a checked preview deploy.

## Security & privacy notes

- Only the publishable key is inlined into the browser bundle; no service-role credentials anywhere in the client.
- `circle_members` and `entries` are reachable only by members of the same circle. `anon` has no grants.
- RLS is enabled and explicitly stated in the migration; grants are column-limited where writes are narrow.
- No third-party analytics, fonts are loaded from Google Fonts with system fallbacks (no cookies), no tracking pixels.
- Health data entered by users stays in their circle's rows; deleting a circle cascades to members and entries. The app states clearly it is a shared notebook, not medical advice, and never calculates doses or gives clinical guidance.
- Invite codes are 6 chars from a 32-char alphabet (≈ 1.07 billion combinations); guessing is rate-limited by the Data API and only yields membership if correct. Owners can rotate by creating a new circle if ever leaked (rotation UI is a follow-up).
