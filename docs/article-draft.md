# Baton Care: the shift handoff for family caregivers

**Category: Social good — `#social-good`**
**Links: [Live app](<LIVE_URL>) · [GitHub repo](<REPO_URL>) · [Demo video](https://youtu.be/NVb4N6vDrdc)**

It is 7:04 AM in a hospital hallway. You have forty-five seconds before the bus leaves, and your brother, just off the night shift, asks: *"Did the doctor come?"* You both open KakaoTalk and scroll back through three days of messages, photos of whiteboards, and half-remembered instructions from a nurse. Nobody remembers exactly what was said at 2 AM.

That moment is where my hackathon project starts. **Baton Care** is a shared shift-handoff notebook for families who take turns caring for someone in hospital. Instead of another chat thread, each family gets a care circle: they add the person's name, hospital and ward, share a six-character invite code, and log what happened in one tap — medication, meal, symptom, instruction, question, or a plain note. At shift change, the next caregiver opens one card, **"Pass the baton,"** and sees exactly three things: what changed since they last checked in, which questions are still open for the doctor, and what medication was logged in the last twenty-four hours. They tap **"I've got the baton"** and their shift starts caught up.

## Why it matters

In Korea — and nearly everywhere — inpatient care is shared by adult children, spouses and relatives who are not nurses. The handoff between them is verbal, hurried and invisible. Instructions get repeated or dropped, questions meant for the morning round evaporate by the afternoon, and the same update is typed into the family chat three times. These are not exotic failures; they are the ordinary cost of caring in shifts.

Baton Care is built for one specific person: a daughter who works days while her brother takes nights. The product is deliberately small so it can be used one-handed in a hallway. It does not give medical advice, calculate doses, or ask anyone to type long paragraphs. It asks each caregiver for one quick update and gives the next caregiver a thirty-second summary.

## The build, and the aha moment

The app is a Vite + React + TypeScript single-page app hosted on **AWS Amplify Gen 3**, with its backend on the same Amplify Basic plan: managed PostgreSQL 17, managed Better Auth email/password sign-in, and the PostgREST-compatible Data API. I installed the Amplify skill in the AWS Agent Toolkit (`aws agent-toolkit add-skill --skill-name aws-amplify`) and followed its guidance for `amplify.jsonc`, SQL migrations, row-level security and build configuration.

My first assumption was that Baton Care was a notes app. It isn't. **The hard part was not storing updates — it was deciding what the next person needs to see in thirty seconds.** A reverse-chronological feed buries a nurse's instruction from last night under nine "ok" replies. So the core of the product is a time-window function, `buildHandoff(entries, me, lastSeenAt)`: it compares each entry's timestamp to the caregiver's own `last_seen_at` membership stamp, surfaces other people's new entries since that moment, keeps unresolved doctor questions pinned regardless of age, and shows medications from the last 24 hours. Tapping the baton updates one timestamp. That's the whole handoff.

The second aha was about trust. Because this is health information, I did not want an API server whose permissions I had to re-check in every endpoint. In Amplify Gen 3 the browser sends only a publishable key; the database decides every row through row-level security. `entries` are visible only to members of the same circle; `circles` are editable only by their owner; `join_circle` is a single `security definer` function that turns a six-character invite code into membership for the caller and nobody else. A small helper, `private.is_circle_member()`, lives in a non-exposed schema to avoid a recursive policy. Permissions became data, not UI.

The third lesson came from hospital basements, where signal drops. A note that vanishes when a request fails is worse than no app. Baton Care creates the entry's UUID on the phone **before** sending it. If the request fails, the entry goes into a local outbox and appears immediately with "Saved on this device · will sync." When the browser is back online it retries the same UUID, so the insert is idempotent — a primary-key conflict simply means the earlier attempt already landed. The last loaded circle is cached too, so the timeline still opens offline.

## Tips for other builders

- **Read the installed Amplify skill before writing SQL.** Its migration checklist is excellent: one policy per operation, `(select auth.uid())` in policies, UPDATE also needs a SELECT policy, column-level grants for narrow updates, and never fix access with `USING (true)`.
- **Grant, then policy, then test as a real user** through the Data API — a publishable key without a session should see nothing; a member of circle A should get an empty list for circle B.
- **Use the publishable key in the browser only** and inline `AMPLIFY_BACKEND_URL` / `AMPLIFY_BACKEND_PUBLISHABLE_KEY` through Vite's `define` block. Set `"spa_fallback": "/index.html"` in `amplify.jsonc` so deep links like `/app/c/<id>` survive a refresh.
- **Build the demo mode.** A seeded `LocalCareApi` behind the same interface as the real API let me finish and test every screen — including a live, no-sign-up sample circle for judges — before AWS credentials were even connected.

## What I learned and what I would do differently

I learned that tiny product decisions carry a lot of engineering weight: a single `last_seen_at` column is the difference between "another feed" and a handoff that answers a tired person's real question. I also learned that plain-language error handling is part of care: mapping PostgREST and auth codes to sentences like "That invite code wasn't found. Check the six characters and try again" matters more here than anywhere else I've built.

What I would do differently: write the two-user RLS check script before building the UI, so the access rules are proven on day one; design the invite RPC before the client code; and leave room for Korean localization from the start instead of English-only copy. Next I would add push notifications for open questions, a QR code beside the bed, and code rotation for a circle whose invite leaked.

## What it costs to run

**$0 per month.** Baton Care runs entirely on the AWS Amplify **Basic (free) plan**: hosting compute (5 vCPU-hours, 400 GB-hours memory, 1 million CDN requests and 100 GB transfer per month), one backend with 100 BCU-hours of compute, up to 1 GB of PostgreSQL storage, managed sign-in and the Data API are all included. The app uses no other AWS services — no Bedrock, no SES, no S3, no Lambda — and no LLM API. On Basic, hitting an allowance pauses that resource until the next month rather than billing. The backend sleeps after five minutes without traffic and wakes in seconds; if it has had no traffic for seven days it is paused and can be resumed with one CLI command (`aws amplifygen3 backend resume`).

## Try it

- Live app: `<LIVE_URL>`
- Code (MIT): `<REPO_URL>`
- Demo video: `https://youtu.be/NVb4N6vDrdc`

Baton Care is a shared notebook for families, not medical advice. It exists for the 7:04 AM hallway question — so the next person on shift already has the answer.
