# Submission checklist — Amplify Your Ideas

Deadline: **2027-01-15 23:59 PT = 2027-01-16 16:59 KST**. Ship gate is pass/fail: if any required item is missing or the app is not live at judging time, the entry does not advance.

## The 8 required items

| # | Requirement | Status (2026-12-17) | Where / next step |
|---|---|---|---|
| 1 | **Agent Toolkit proof** — Amplify skill installed in AWS Agent Toolkit and used to build the app | ⏳ To install on home PC | Run AWS CLI v2 latest install + `aws agent-toolkit add-skill --skill-name aws-amplify`; capture output in `docs/agent-toolkit-proof.txt`; mention in article; link proof from the project post |
| 2 | **Amplify deployment** — live on AWS Amplify, free tier (Basic plan) | ⏳ Blocked on user | User sign-in to builder.aws.com + AWS account (`wls723@gmail.com`) + card if required for Free Tier; `aws login` on home PC; `aws amplifygen3 create --name baton-care` → `aws amplifygen3 deploy`. Config ready: `amplify.jsonc`, `migrations/…sql`, Vite build |
| 3 | **Live app** — public URL reachable during judging | ⏳ After deploy | Take the `Visit:` URL from `aws amplifygen3 deploy` output; verify it loads, sign up, create circle, add entry, demo works, no console errors; keep it live through Feb 2027 (resume backend if paused after 7 idle days: `aws amplifygen3 backend resume`) |
| 4 | **GitHub repo** — public, code + README, OSI license | ✅ Ready to publish (not yet pushed) | Create public repo `wls723-spec/baton-care` (MIT, LICENSE present, README present). Do not publish before the user agrees — public visibility is outward-facing |
| 5 | **Demo video** — <3 min, public on YouTube/Vimeo/Facebook Video/Youku | 📝 Script drafted | Follow `docs/video-script.md`. Requirements: **verbal mention of the Competition**; **`#AWSAmplifyCompetition` at the very beginning of the video description**; no third-party trademarks or copyrighted music; show the app actually working |
| 6 | **Article** — ≥500 words on AWS Builder Center | 📝 Draft (≈900 words) | `docs/article-draft.md` covers (a)–(g): overview/problem, aha, tip/resource, what I learned/different, cost to run, category, links. Replace placeholders (live URL, repo URL, video URL) before publishing |
| 7 | **Category tag** — exactly one | ✅ Decided (`#social-good`) | On the Builder Center project post, select tag `#social-good` (Social good) |
| 8 | **Original work** — not published before | ✅ Yes | New app, repo, name, code and design created 2026-12-17 for this hackathon; never deployed or posted before |

## User actions needed (blocking)

1. **Sign in to builder.aws.com** (AWS Builder ID) in the remote browser; open the hackathon page and press **참여 (Join)**. Then create the project post.
2. **AWS account** — sign in as `wls723@gmail.com` (or the account intended for this). Confirm whether the account is on the **AWS Free Tier** / Amplify Basic ($0). AWS may ask for a **credit card** to verify the account (Free Tier does not auto-charge; Amplify Basic never bills).
3. **`aws login` on the home PC** (Hermes PC) — opens a browser to approve the CLI; then deployment commands can run without further input.
4. Final review before publishing the repo, video, article, and the project post.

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
