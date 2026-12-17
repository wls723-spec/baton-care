# Demo video script — Baton Care (target 2:30, hard limit < 3:00)

Recording checklist
- **Say the competition name out loud** in the video (see 0:20 line). This is a rules requirement.
- Put **#AWSAmplifyCompetition on the first line of the video description**.
- Use only original screen recording / own voice or royalty-free audio. No third-party logos, trademarks, or copyrighted music.
- Upload publicly (YouTube unlisted is not enough — set Public) and keep the URL.
- Suggested aspect: 16:9 (1920×1080) or 9:16 if you also want to reuse on Shorts. Show mobile + desktop.

Live app to record: `<LIVE_URL>` (or `/demo` for the sample circle)

---

| Time | Picture (screen) | Voice-over / on-screen text |
|---|---|---|
| 0:00–0:15 | Dark screen → text: "7:04 AM. Hospital hallway." Then a phone chat filled with messages scrolling fast (use the sample circle instead if you prefer). | "It's 7:04 AM. You've got forty-five seconds before the bus. Your brother asks: *Did the doctor come?* …and you're scrolling back through three days of messages to find out." |
| 0:15–0:30 | Cut to Baton Care logo + landing hero. | "Hi, I'm Jinhui. I built **Baton Care** for the **AWS Amplify Your Ideas competition** — a shared shift handoff for families who take turns caring for someone in hospital." (verbal mention of the competition) |
| 0:30–0:55 | Landing page → click **See a live demo** → sample circle "Appa, Seoul St. Mary's, Ward 7B". Scroll to the teal **Pass the baton** card. | "This is a sample circle. The handoff card answers three questions in thirty seconds: what's new since I last checked in — breakfast, a note about sleep, an open question; what's still open for the doctor; and medication in the last 24 hours." |
| 0:55–1:15 | Click **I've got the baton** → badge changes from "4 new" to "All caught up". Click **Copy summary** → paste appears in a note or show toast. | "One tap — I've got the baton — and my shift starts caught up. Copy summary gives me a plain-text handoff I can paste anywhere, or I can print it for the bedside table." |
| 1:15–1:45 | Scroll timeline → filter chips (Questions). Click **Mark resolved** on a question → it strikes through and disappears from "Still open for the doctor". Then **Add an update** → pick **Symptom** → title "Mild fever — 37.9 °C", severity Moderate, Add to timeline → appears in Today. | "Everyone logs one-tap updates: meds, meals, symptoms, instructions, notes, questions. Any question stays pinned on the handoff card until someone marks it resolved." |
| 1:45–2:05 | Open **Invite** → six-character code (CARE27) → copy. Show second account joining with a code → both names under "On this circle". Optional: show another account gets a 404/empty state for a circle it isn't in. | "Share a six-character code. Everyone with the code joins after signing in — and the database's row-level security makes sure nobody outside the circle can read a single note." |
| 2:05–2:25 | Toggle DevTools offline → add a note → shows "Saved on this device · will sync" and the "Waiting to sync" banner → go online → banner clears, toast "Notes saved offline are now synced." Then quick cut to the migration SQL / Amplify dashboard / GitHub README architecture section. | "Hospital basements have no signal. Notes are saved on the device first, with an ID created on the phone, and sync later without duplicates. Under the hood it's Amplify Gen 3 — React, Postgres with row-level security, managed auth — built with the Amplify skill in the AWS Agent Toolkit. And it runs on the Amplify Basic plan for **zero dollars a month**." |
| 2:25–2:45 | Cut back to logo + URL + "Category: Social good · #social-good". | "Baton Care is a shared notebook for families, not medical advice. It's live at [short URL], open source on GitHub, and it's my entry in the Social good category. Because at shift change, nobody should have to scroll to find out what happened." |

Total: ~2:45 including pauses — keep under 3:00.

Video description (paste, keeping `#AWSAmplifyCompetition` first):

    #AWSAmplifyCompetition
    Baton Care — the shift handoff for family caregivers.
    Built for the AWS Amplify Your Ideas competition · Category: Social good (#social-good)
    Live app: <LIVE_URL>
    Code (MIT): <REPO_URL>
