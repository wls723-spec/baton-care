# Submission checklist — Amplify Your Ideas

Deadline: **2027-01-15 23:59 PT = 2027-01-16 16:59 KST**. Ship gate is pass/fail: if any required item is missing or the app is not live at judging time, the entry does not advance.

## The 8 required items

| # | Requirement | Status (2026-12-17) | Where / next step |
|---|---|---|---|
| 1 | **Agent Toolkit proof** — Amplify skill installed in AWS Agent Toolkit and used to build the app | ✅ Done | `aws agent-toolkit add-skill --skill-name aws-amplify` output captured in `docs/agent-toolkit-proof.txt`; skill guidance applied to `amplify.jsonc`, migrations/RLS and the Vite env inlining; linked from the README |
| 2 | **Amplify deployment** — live on AWS Amplify, free tier (Basic plan) | ⏳ Needs AWS sign-in | `aws login`, then `aws amplifygen3 create --name baton-care` → `aws amplifygen3 deploy`. Config ready and verified locally: `amplify.jsonc`, `migrations/…sql`, Vite build |
| 3 | **Live app** — public URL reachable during judging | ⏳ After deploy | Take the `Visit:` URL from `aws amplifygen3 deploy` output; verify it loads, sign up, create circle, add entry, demo works, no console errors; keep it live through Feb 2027 (resume backend if paused after 7 idle days: `aws amplifygen3 backend resume`) |
| 4 | **GitHub repo** — public, code + README, OSI license | ✅ Published | https://github.com/wls723-spec/baton-care — MIT `LICENSE`, README with architecture, Amplify Gen 3, RLS and the offline outbox |
| 5 | **Demo video** — <3 min, public on YouTube/Vimeo/Facebook Video/Youku | ✅ Public: https://youtu.be/NVb4N6vDrdc (2:08, 720p upload of the 1080p master) | Follow `docs/video-script.md`. Requirements: **verbal mention of the Competition**; **`#AWSAmplifyCompetition` at the very beginning of the video description**; no third-party trademarks or copyrighted music; show the app actually working |
| 6 | **Article** — ≥500 words on AWS Builder Center | 📝 Draft (≈900 words) | `docs/article-draft.md` covers (a)–(g): overview/problem, aha, tip/resource, what I learned/different, cost to run, category, links. Replace placeholders (live URL, repo URL, video URL) before publishing |
| 7 | **Category tag** — exactly one | ✅ Decided (`#social-good`) | On the Builder Center project post, select tag `#social-good` (Social good) |
| 8 | **Original work** — not published before | ✅ Yes | New app, repo, name, code and design created 2026-12-17 for this hackathon; never deployed or posted before |

## Steps that need the AWS account owner

1. **AWS sign-in** — `aws login` (browser approval) so the CLI can create the app.
2. **Deploy** — `aws amplifygen3 create --name baton-care` then `aws amplifygen3 deploy`; publish the `Visit:` URL in the README, article and video description.
3. **Builder Center post** — create the project post for the joined hackathon, paste the links, and select `#social-good`.

## After deployment — smoke test on the public URL

- [ ] `/` landing renders; "See a live demo" opens `/demo` with sample entries; ack button changes to "All caught up".
- [ ] Sign up (email + password ≥ 8 chars) → lands on `/app`.
- [ ] New care circle → dashboard loads; invite code shown in Invite modal.
- [ ] Add each of the 6 update kinds; question shows on handoff "Still open for the doctor"; resolve toggles it.
- [ ] Second account joins with invite code → sees same circle and entries; first account sees joiner in members; a third account cannot see the circle.
- [ ] Print preview shows the handoff sheet; Copy summary copies text.
- [ ] Offline: toggle offline in devtools → add note → "Saved on this device"; go online → syncs and "Waiting to sync" clears.
- [ ] PWA: manifest loads, service worker active in production.
- [ ] No console errors.

## Video description template

    #AWSAmplifyCompetition

    Baton Care — the shift handoff for family caregivers. Built for the AWS Amplify Your Ideas competition.
    Live app: <LIVE_URL>
    Code: <REPO_URL>
    Category: #social-good

    (Then 2–3 lines about what the video shows.)

## Builder Center project post fields (as they appear)

- Title: **Baton Care — the shift handoff for family caregivers**
- Short description: *One calm notebook for families sharing hospital care: meds, symptoms, instructions and doctor questions, handed over cleanly at every shift.*
- Category tag: `#social-good`
- Links: live app, GitHub repo, demo video, article
- Proof of Agent Toolkit Amplify skill: link to `docs/agent-toolkit-proof.txt` in the repo + article mention
- Tags/keywords: AWS Amplify, Amplify Gen 3, PostgreSQL, RLS, PWA, caregivers, health
