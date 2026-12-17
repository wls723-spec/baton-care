# Idea decision — why Baton Care

Decision date: 2026-12-17. Decided by the Pickle subagent (without asking the user, per "나한테 묻지 말고 찾는 거 싹 다 착수해").
Constraint: original (never published), finishable in 1–2 weeks, light full-stack on the **AWS Amplify Basic (free) plan**, no home-server/local-LLM, no paid AWS services.

## What we optimised for

The hackathon scores four things equally (25% each): **technical innovation & originality**, **craft & execution**, **usefulness & impact**, **creativity & storytelling**. It also judges relative to a large pool (4,000+ participants) and awards two places in each of five categories.

So the winning shape is not "another polished CRUD app". It is:
1. a **specific person with a sharp, painful moment** (for the impact story and demo video),
2. a **fresh interaction**, not just a data table (for the "haven't seen that before" criterion),
3. something that **uses Amplify Gen 3 properly** (Postgres + RLS + managed auth + Data API) without extra cost,
4. a category where the entry stands out instead of being the fifth meal planner.

## Options considered

| Candidate | Category | Why not chosen |
|---|---|---|
| Meeting-notes → decision ledger ("what did we agree?") | Workplace efficiency | Most crowded obvious idea; the example on the page is literally a meeting notes summarizer; would need an LLM API (cost/free-tier risk) to be useful. |
| Shift-swap board for small cafés/clinics | Commercial potential | Real pain, but many scheduling tools exist; hard to show a magical 30-second moment in a video. |
| One-page preorder page for home bakers | Commercial potential | Payment integration raises money/card concerns and complexity; close to the "booking site" example. |
| Toddler hand-me-down / growth tracker | Daily life enhancement | Charming but weak measurable impact; data-driven sizing feels gimmicky. |
| Public-notice → plain-language card | Social good | Needs an LLM to generalize across Korean/English notices; Bedrock costs money and model access adds friction. |
| Time-capsule letters for a child | Personal expression | Emotional and pretty, but very close to existing photo/journal products and to the author's existing published service (must be original); no clear "aha" in the build. |
| **Baton Care — the shift handoff for family caregivers** | **Social good** | **Chosen.** Specific user, concrete moment, strong emotional story, fresh handoff-centric interaction, Slim AI-free stack that fits Amplify Gen 3 free tier exactly. |

## The idea

**Baton Care** is a shared shift-handoff notebook for families who take turns caring for someone in hospital.

- **Specific user**: Jina (38) and her brother Minho alternate nights at their father's ward in Seoul. Every handover happens in a hallway in under a minute. Instructions from the night nurse, meds given, a small fever, and the question they keep forgetting to ask the doctor all live in a scroll of chat messages.
- **The moment**: 7:04 AM, 45 seconds before the bus. "Did the doctor come?"
- **The product**: create a circle for the person (name, hospital, ward) → invite family with a 6-character code → anyone logs an update in one tap (Medication / Symptom / Instruction / Question / Meal / Note) → at shift change, the **Pass the baton** card answers exactly three questions: *what's new since I left, what's still open for the doctor, and what medication happened in the last 24 hours*. Tap "I've got the baton" and the next caregiver starts caught up.
- **Category**: `#social-good` — family caregivers are an underserved health community; the app aims at measurable reductions in missed handoffs, dropped doctor questions, and repeated phone calls. The handoff screen itself gives the caregiver a 30-second completeness check.

## Why it can win

- **Technical innovation & originality (25%)** — the app is not a feed; the core computation is `buildHandoff()`: a personal "what changed since you checked in" view built from per-member `last_seen_at` stamps. The permission model is **PostgreSQL row-level security**: the browser only sends the publishable key; the database decides which circles, members and entries a signed-in caregiver may see, and a single `security definer` RPC (`join_circle`) turns an invite code into membership. Offline notes are written to an outbox with a **client-generated UUID before the request**, making retries idempotent — a hospital-basement detail that shows depth.
- **Craft & execution (25%)** — warm, calm, mobile-first design (not clinical); accessible contrast, 44px targets, plain-language error mapping, print-ready handoff sheet, PWA manifest + service worker, loading/empty/error states everywhere, 13 unit tests around the handoff logic, and a README that runs.
- **Usefulness & impact (25%)** — named user, named moment, a handoff screen a tired person can read standing up. Value is measurable: time to discover "what's new", number of open questions carried between shifts, missed status updates.
- **Creativity & storytelling (25%)** — the problem opens the video in one concrete scene; the "aha" is honest: *the hard part was not storing notes, it was deciding what the next person needs to see in thirty seconds — and that is a time-window query, not another feed.*
- **Category fit** — `#social-good` favours real, specific human impact over another productivity toy; family caregivers fit "underserved communities in health" squarely. The category tag matches the story told in the article and video.

## Scope

**Must-have for submission (MVP built):**
- Landing page + live demo circle (no sign-up required)
- Email/password auth; create circle; join with 6-char code; invite modal; owner delete / member leave
- Timeline with 6 update kinds, filters, severity, question resolve toggle, day grouping
- Pass-the-baton handoff card (new since last check-in, open questions, last-24h meds, ack, copy summary, print)
- Offline outbox + last-copy cache + PWA manifest/service worker
- Amplify Gen 3 migrations with grants + RLS + `join_circle` RPC
- Docs: research, decision, architecture, submission checklist, article draft, video script, README

**Deliberately out of scope (and stated in the article/video):**
- No medical advice, dosing calculation, reminders or alarms.
- No photo/voice upload (keeps the app on Amplify Basic only; no S3).
- No emails/SMS beyond auth (no SES).
- No real-time push; a refresh or returning to the tab loads current data.
- No payment, no analytics/tracking.
- English-only UI for the global judging panel (Korean is the obvious first localization).

## Risks and mitigations

| Risk | Mitigation |
|---|---|
| Judges think "another family group chat" | The demo and article show the one thing chat cannot do: **what's new since your last check-in** + open questions + last-24h meds in one card, with one-tap ack. |
| Sensitive health data concerns | Invite-only circles, RLS explained in README/architecture, no third-party trackers, explicit "not medical advice" copy, owner can delete the circle, no national IDs or insurance numbers solicited. |
| Free tier limits / backend paused after 7 idle days | Amplify Basic never bills; keep the app warm before judging and run `aws amplifygen3 backend resume` if paused; README documents it. |
| Solo build time | Core is a small typed React app + one SQL migration; everything else (video, article) is text and screen capture. Built MVP in one session. |
| App "published before" rule | Brand new repo, name, code and design created 2026-12-17; never deployed or posted before submission. |

## Name

**Baton Care** — the relay baton is the handoff itself: two caregivers passing something important without dropping it. The logo is two teal dots joined by a coral baton. Amplify app name: `baton-care`.
