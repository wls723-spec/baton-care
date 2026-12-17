# Baton Care — Local Setup & Build Verification Report

- **Date/Time:** 2026-12-17T11:33:30+09:00 (`2026-12-17T02:33:30Z`)
- **Workspace:** `/home/jini/workspace/aws-amplify-ideas`

## 1. Environment & Tool Versions

| Item | Value |
| --- | --- |
| OS / Kernel | Linux `6.8.0-155-generic` (Ubuntu 24) |
| Architecture | `x86_64` |
| Node.js | `v26.12.1` |
| npm | `11.20.0` |
| AWS CLI v2 | `aws-cli/2.44.2 Python/3.14.10 Linux/6.8.0-155-generic exe/x86_64.ubuntu.24` (`/home/jini/.local/bin/aws`, installed under `~/.local/aws-cli` without `sudo`) |
| `unzip` | Not installed (extracted AWS CLI zip via `python3` `zipfile` preserving modes & symlinks) |
| `docker` | Not installed (not needed for build/cloud deploy) |

## 2. AWS Agent Toolkit & Skill Cross-Check

- **Command:** `aws agent-toolkit add-skill --skill-name aws-amplify`
- **Output:** `Installed aws-amplify (v3) to Codex — ~/.agents/skills/.`
- **Skill path:** `/home/jini/.agents/skills/aws-amplify/SKILL.md` (`version: v3`)
- **Proof file:** `docs/agent-toolkit-proof.txt` (includes `aws agent-toolkit list-installed-skills`; note that `list-skills` is `list-installed-skills` in AWS CLI v2.44.2).

### Cross-Check vs `aws-amplify` v3 Skill (No Blocking Issues)

- **`amplify.jsonc`:** Matches Gen 3 schema (`name: "baton-care"`, `deploy.install`, `deploy.build`, `deploy.output_directory: "dist"`, top-level `"spa_fallback": "/index.html"`). Valid JSONC with no trailing commas. `backend.auth` sets `appName: "Baton Care"` and explicitly keeps `"emailAndPassword": { "enabled": true }` (required since a custom `backend.auth` block replaces defaults whole). `trustedOrigins` is properly omitted because Amplify auto-trusts its own hosted URLs.
- **`vite.config.ts`:** Inlines `import.meta.env.AMPLIFY_BACKEND_URL` and `import.meta.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY` via `define` using `JSON.stringify(process.env... ?? '')`, and does not pin `server.port` — matches `references/backend-page-with-login.md`.
- **`migrations/20261217023000_create_baton_care_schema.sql`:**
  - Filename matches `<14-digit UTC timestamp>_<description>.sql`.
  - All app tables live in `public`, use `uuid primary key default gen_random_uuid()`, use `text` owner/user columns with `default auth.uid()` and indexes, explicitly `enable row level security`, define per-operation policies (`to authenticated`, `(select auth.uid())`, `UPDATE` with both `USING` and `WITH CHECK`), grant `authenticated` (with column-level `update` grants on `circle_members` and `entries`), and revoke `anon`.
  - Non-recursive membership lookup `private.is_circle_member(uuid)` lives in `private` schema with `security definer` and `set search_path = ''`, matching `references/backend-auth-policies.md`.
  - **Minor non-blocking observations (no changes made):**
    1. `public.join_circle(text, text)` revokes from `public` (`revoke all ... from public`) and checks `auth.uid() is null` before running; `backend-auth-policies.md` also commonly lists `from public, anon` explicitly, which is redundant when `anon` has no separate grant and not a blocker.
    2. `public.entries.author_id` does not declare a foreign key to `auth."user"(id)` (unlike `circles.owner_id` and `circle_members.user_id`), which is optional per skill docs and preserves entries if desired.

## 3. Dependency Install, Tests & Production Build

### `npm ci`
- **Result:** PASS (`added 109 packages, and audited 110 packages in 5s`, `found 0 vulnerabilities`).

### `npm test` (`vitest run`)
- **Result:** PASS
  - `src/lib/invite.test.ts`: 3 tests passed (38ms)
  - `src/lib/handoff.test.ts`: 10 tests passed (37ms)
  - **Summary:** `Test Files 2 passed (2)`, `Tests 13 passed (13)`, `Duration 326ms`.

### `npm run build` (`tsc --noEmit && vite build`)
- **Result:** PASS (`vite v8.4.4`, `341 modules transformed`, `built in 440ms`, 0 TypeScript/Vite warnings or errors).

#### `dist/` File List & Sizes

| File | Size (bytes) | Vite Output / Gzip |
| --- | ---: | --- |
| `dist/index.html` | 1,220 | 1.22 kB (gzip 0.59 kB) |
| `dist/assets/index-BJ8np71d.css` | 32,021 | 32.02 kB (gzip 7.21 kB) |
| `dist/assets/index-DC0DHbur.js` | 452,482 | 452.48 kB (gzip 140.21 kB) |
| `dist/assets/client-CQbozfzA.js` | 22,353 | 22.35 kB (gzip 7.84 kB) |
| `dist/assets/index.browser-gHqcvCD4.js` | 21,908 | 21.90 kB (gzip 8.12 kB) |
| `dist/assets/index.browser-DE5_1FtM.js` | 15,162 | 15.16 kB (gzip 5.51 kB) |
| `dist/assets/dist-es-O5fpGoD-.js` | 10,672 | 10.67 kB (gzip 4.25 kB) |
| `dist/assets/module-CuuCl1VU.js` | 5,349 | 5.34 kB (gzip 2.44 kB) |
| `dist/assets/transport-C-58RMbM.js` | 2,521 | 2.52 kB (gzip 1.19 kB) |
| `dist/assets/writeKey-5cUeF4ih.js` | 980 | 0.98 kB (gzip 0.58 kB) |
| `dist/icon-192.png` | 1,454 | static PWA icon |
| `dist/icon-512.png` | 4,267 | static PWA icon |
| `dist/icon.svg` | 306 | static favicon |
| `dist/manifest.webmanifest` | 856 | PWA manifest |
| `dist/sw.js` | 2,158 | service worker |

## 4. Static Build Smoke Check

- Started `npx vite preview --port 4173 --strictPort --host 127.0.0.1` temporarily:
  - `HEAD /` → `HTTP/1.1 200 OK` (`Content-Type: text/html`)
  - `GET / | head -5` → confirmed `<!doctype html>` + `<html lang="en">` + viewport meta
  - `HEAD /manifest.webmanifest` → `HTTP/1.1 200 OK` (`Content-Length: 856`)
  - `HEAD /sw.js` → `HTTP/1.1 200 OK` (`Content-Length: 2158`)
- Stopped preview server immediately and verified port `4173` is closed (no background server left running).

## 5. Warnings & Notes

- No build, TypeScript, or test warnings.
- `aws login`, `aws configure`, cloud deploy, Docker, and GitHub push were intentionally not executed.
- `aws agent-toolkit list-skills` is named `aws agent-toolkit list-installed-skills` in AWS CLI `2.44.2`.

## 6. Next Commands (Run by User After Browser Login)

Ensure `~/.local/bin` is on `PATH` (already in `~/.bashrc`), then run from `/home/jini/workspace/aws-amplify-ideas`:

```bash
aws login
aws amplifygen3 app list
aws amplifygen3 create --name baton-care
aws amplifygen3 deploy
```

*(Note: `aws amplifygen3 deploy` deploys to `preview` by default and provisions the Postgres backend + applies `migrations/`; the first backend deploy waits `Queued` while the database is created. Run `aws amplifygen3 deploy -e production` only after verifying `preview`.)*
