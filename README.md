# Baton Care

**The shift handoff for family caregivers.**

When a family member is in hospital, care is split into shifts — adult children, siblings, spouses taking turns. Critical information (meds given, symptoms, the night nurse's instructions, the question they keep forgetting to ask the doctor) lives in a scroll of chat messages and gets lost at every handoff.

**Baton Care** is one calm, shared notebook. Every caregiver logs a one-tap update; at shift change the next person opens one card — *what's new since I last checked in, what's still open for the doctor, and what medication happened in the last 24 hours* — taps **"I've got the baton"**, and starts their shift caught up.

- **Hackathon:** AWS Builder Center — **Amplify Your Ideas** (deadline 2027-01-15 23:59 PT / 2027-01-16 16:59 KST)
- **Category tag:** `#social-good` — Social good
- **Live app:** `<LIVE_URL>` *(to be filled from `aws amplifygen3 deploy` output)*
- **Demo video (public):** https://youtu.be/NVb4N6vDrdc — 2:08, English narration and captions (recorded at 1080p; the YouTube upload is 720p). The description begins with `#AWSAmplifyCompetition`.
- **Builder Center article:** `docs/article-draft.md`
- **License:** MIT (see `LICENSE`)

![Landing page](docs/screenshots/landing-desktop.jpg)

![Sample care circle](docs/screenshots/demo-desktop.jpg)

## Try it without signing up

Open **`/demo`** (the "See a live demo" button on the landing page). It loads a realistic sample circle — *Appa, Seoul St. Mary's Hospital, Ward 7B, Bed 12*, two caregivers and ten updates across two days — and every control works locally on the device. Nothing is sent to a server.

## Features

- **Care circles** — one circle per person: patient name, circle name, hospital, ward/room.
- **Invite with a six-character code** — read it aloud at the bedside; no group chat needed. Codes use a readable alphabet (`ABCDEFGHJKMNPQRSTUVWXYZ23456789`, no 0/O/1/I/L).
- **Six update kinds, one tap each** — Medication, Meal, Symptom (with 1–3 severity), Instruction (who said it + text), Question (stays open until resolved), Note. Optional detail and a "when" time.
- **Pass the baton** — the handoff card shows new entries since *your* last check-in, all open doctor questions, and medications from the last 24 hours. **I've got the baton** marks everything read; **Copy summary** and **Print** produce a clean handoff sheet.
- **Timeline** — grouped by Today / Yesterday / date, filter chips (Meds, Symptoms, Instructions, Questions, Meals, Notes), resolved questions strike through.
- **Offline-first** — notes typed with no signal are saved on the device immediately and synced automatically when the browser is back online; the last loaded circle opens from cache. Installable PWA (manifest + service worker).
- **Plain-language errors** — SDK/PostgREST error codes are mapped to readable sentences; loading, empty and error states everywhere.
- **Demo mode** — a seeded local adapter behind the same interface so judges (and local builds without AWS) can try every screen.
- **Privacy by database policy** — Amplify Gen 3 managed PostgreSQL with row-level security; the browser only ever holds the publishable key. No analytics, no trackers, no third-party LLM.
- **Accessible & responsive** — labelled controls, `aria-pressed` chips, Escape-closable dialogs, focus rings, 44px+ tap targets, mobile bottom-sheet, print stylesheet.

## How it works

1. **Start a circle** — name the person you're caring for; you get a six-character invite code.
2. **Everyone logs updates** — from any phone; offline notes queue with their own UUID and sync later.
3. **Pass the baton** — the next caregiver sees what's new, open questions, and recent meds; tap **I've got the baton**.

### Architecture

    React 19 + Vite + TypeScript SPA (Amplify Hosting, dist/)
            │  @aws-amplifygen3/backend-client-js  (publishable key only)
            ▼
    Amplify Gen 3 backend — managed PostgreSQL 17 + managed Better Auth + Data API
      circles · circle_members · entries      (row-level security on every table)
      private.is_circle_member(uuid)          (security-definer helper for the SELECT policy)
      public.join_circle(code, name)          (invite-code RPC, authenticated only)
            │
            └─ offline: localStorage outbox (client UUID → idempotent retry) + app-shell service worker

Full design notes: `docs/architecture.md` (data model, every RLS policy, flows, offline outbox, cost).

### Key files

| Path | What it is |
|---|---|
| `migrations/20261217023000_create_baton_care_schema.sql` | Tables, indexes, grants, RLS policies, `is_circle_member`, `join_circle` |
| `amplify.jsonc` | Amplify Gen 3 app config: `baton-care`, Vite build → `dist`, SPA fallback, auth app name |
| `vite.config.ts` | Inlines `AMPLIFY_BACKEND_URL` / `AMPLIFY_BACKEND_PUBLISHABLE_KEY` at build (Amplify injects them) |
| `src/lib/api.ts` | `RemoteCareApi` (Amplify SDK) and `LocalCareApi` (demo/local) behind one `CareApi` interface |
| `src/lib/handoff.ts` | `buildHandoff`, `groupByDay`, `formatSummary` — the core "what's new since I left" logic |
| `src/lib/outbox.ts` | Offline queue with client-generated UUIDs |
| `src/lib/sample.ts` | Demo circle data |
| `src/lib/*.test.ts` | 13 Vitest unit tests |
| `docs/` | Research, decision record, architecture, submission checklist, article draft, video script, screenshots |

## Run locally

Prerequisite: Node.js 22.12 or newer.

    npm install
    npm run dev      # http://localhost:5173 — runs in local demo mode (accounts live in this browser)
    npm test         # 13 unit tests (handoff logic, day grouping, summary, invite codes)
    npm run build    # tsc --noEmit && vite build → dist/
    npm run preview  # serve the production build

Without Amplify backend environment variables the app uses `LocalCareApi` (browser storage) so every screen works for local development. With `AMPLIFY_BACKEND_URL` and `AMPLIFY_BACKEND_PUBLISHABLE_KEY` set at build time, `RemoteCareApi` talks to the real backend; `/demo` stays local.

## Deploy on AWS Amplify Gen 3 (Basic / free plan)

Prerequisites: **AWS CLI v2 latest** (it includes `aws amplifygen3`), an AWS account, and credentials (`aws login`).

    # 1. Install the Amplify skill in the AWS Agent Toolkit (hackathon requirement)
    aws agent-toolkit add-skill --skill-name aws-amplify

    # 2. Confirm credentials / see the account's apps
    aws amplifygen3 app list

    # 3. Create the app (uses amplify.jsonc in this repo) and deploy to the preview environment
    aws amplifygen3 create --name baton-care
    aws amplifygen3 deploy
    #    → take the Visit: URL from the CLI output (e.g. https://preview-…--baton-care.amplify.app/)

    # 4. Optional, when the preview is verified (needs the owner's go-ahead):
    aws amplifygen3 deploy -e production

Notes
- `deploy` applies `migrations/*.sql` to the backend. `amplify.jsonc` already sets `"spa_fallback": "/index.html"` for routes like `/app/c/<id>`.
- Amplify injects `AMPLIFY_BACKEND_URL` and `AMPLIFY_BACKEND_PUBLISHABLE_KEY` into the build; `vite.config.ts` passes them to the browser bundle.
- The backend sleeps after 5 idle minutes and wakes in seconds. On the Basic plan, a backend with **no traffic for 7 days is paused**: run `aws amplifygen3 backend resume` to wake it. Keep this in mind before judging.
- Never put secrets or service-role keys in the client. Only the publishable key reaches the browser.

### Agent Toolkit proof

The Amplify skill was installed with `aws agent-toolkit add-skill --skill-name aws-amplify` and used to build this app (see `docs/agent-toolkit-proof.txt` for the commands and their output). The skill's guidance shaped `amplify.jsonc`, the migration naming and RLS patterns, the grants/policies in `migrations/`, and the Vite env inlining.

## Cost

**$0 / month** on the Amplify **Basic** plan: hosting compute (5 vCPU-hrs, 400 GB-hrs memory, 1M CDN requests, 100 GB transfer), one backend (100 BCU-hrs compute, up to 1 GB Postgres storage, managed sign-in, Data API), WAF/Shield Standard. On Basic, hitting an allowance pauses that resource until next month — Amplify never bills on Basic. No other AWS service is used (no Bedrock, SES, S3, or Lambda) and no external LLM API. See `docs/architecture.md` for the full breakdown.

## Privacy & safety

- A circle's rows are visible only to its members, enforced by PostgreSQL row-level security (`auth.uid()`); `anon` has no grants. Joining requires the six-character invite code via a single `security definer` RPC that adds only the caller.
- The app is a shared notebook, **not medical advice**; it does not calculate doses or give clinical guidance. In an emergency, call your nurse or local emergency number.
- Deleting a circle (owner) removes its members and entries. No tracking, no third-party analytics, no LLM calls.
- Input constraints and column-level write grants limit what can be written (`entries` updates only touch resolution fields; `circle_members` updates only touch display name and last-seen).

## Roadmap after the hackathon

- Korean localization and QR card for the bedside table
- Push notification when a new question is opened or answered
- Invite-code rotation
- Optional per-entry edit/delete by its author
- Medication schedule reminders (still not medical advice)

## Docs index

- [`docs/research.md`](docs/research.md) — official hackathon rules, categories, judging, timeline, AWS facts
- [`docs/idea-decision.md`](docs/idea-decision.md) — options considered and why Baton Care / `#social-good`
- [`docs/architecture.md`](docs/architecture.md) — stack, data model, RLS policies, flows, cost
- [`docs/submission-checklist.md`](docs/submission-checklist.md) — all 8 required deliverables and what is left
- [`docs/article-draft.md`](docs/article-draft.md) — 500+ word Builder Center article draft (covers a–g)
- [`docs/video-script.md`](docs/video-script.md) — sub-3-minute demo video script (with competition mention + hashtag)
- [`docs/build-report.md`](docs/build-report.md) — local build and test results on the build machine
- [`docs/agent-toolkit-proof.txt`](docs/agent-toolkit-proof.txt) — AWS CLI / Amplify skill installation proof

## License

MIT © 2026 Jinhui Lee — see [`LICENSE`](LICENSE).

Built for the **AWS Amplify Your Ideas** hackathon · `#social-good`.
