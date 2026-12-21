# 🚀 Deploying RailPrep Nexus

This document explains **why the GitHub Pages URL shows the README instead of
the app**, what architecture the app actually needs, and how to deploy it for
real.

---

## 1. Why `https://priyajitpaul4-cmyk.github.io/RRB-exam/` shows the README

Exact cause (verified against the live site and the GitHub API):

| Fact | Value |
|---|---|
| Pages source | `build_type: legacy`, branch **`main`**, path **`/`** |
| GitHub Actions workflow | **none** (`.github/` did not exist) |
| `index.html` / built site in repo | **none** — the Next.js app was never built into this repository |
| What the legacy builder found | only `README.md` at the repo root |

GitHub Pages was enabled in **legacy mode** (Jekyll) pointed at the root of
`main`. The repository contains **no `index.html` and no built Next.js output**
(`.next/` and `out/` are git-ignored), so the legacy builder fell back to the
only page-like file in the root — `README.md` — and published it as the site
homepage. That is why visitors see the documentation page.

**Even with a perfect static build, GitHub Pages could not run this app.**
RailPrep Nexus is a *server* application:

- 46 Next.js API route handlers (auth, practice, mock, analytics, admin…)
- `better-sqlite3` database (4,100-question bank, users, attempts, sessions)
- DB-backed session cookies, password hashing, admin guards
- PDF upload/extract endpoints, AI proxy with a server-side API key

GitHub Pages serves **static files only** — no Node.js runtime, no database, no
server routes. Forcing the app there would mean gutting every feature, which is
explicitly out of scope.

---

## 2. Chosen architecture: container on a Node host + persistent volume

```
                    ┌──────────────────────────────────────────────┐
  Browser ──HTTPS──▶│  Docker image (this repo's Dockerfile)       │
  (PWA installable) │  node:22 · next start · seed + admin bootstrap│
                    │                                              │
                    │  /app/data  ◀── persistent volume (SQLite)   │
                    │    ├ railprep.db   (bank, users, attempts)   │
                    │    └ raw/          (figures for /api/figures)│
                    └──────────────────────────────────────────────┘
```

**Why this over Vercel:** Vercel's serverless filesystem is *ephemeral* —
`/app/data/railprep.db` would be wiped on every deploy/cold start. Keeping the
existing `better-sqlite3` code intact requires a host with a **persistent
disk**, so the data migration risk is *zero*: the exact same database file
simply lives on a volume. Vercel would require migrating every query to a
remote database (Turso/Postgres) — a large, riskier refactor of 46 routes.

| Host | Persistent disk | Effort | Notes |
|---|---|---|---|
| **Railway** | ✅ volume at `/app/data` | low | Docker-native, `SESSION_SECRET` auto-generate |
| **Render** | ✅ disk (`render.yaml` included) | low | Blueprint deploy, health check `/api/meta` |
| **Fly.io** | ✅ volume at `/app/data` | low | `fly launch` + `fly volumes create` |
| **VPS + Docker** | ✅ bind mount | low | `docker compose up --build` |
| **Vercel** | ❌ | **high** | needs full DB migration to Turso/Postgres |
| **GitHub Pages** | ❌ | impossible | static files only — see §1 |

---

## 3. Deploy (pick one)

### 3a. Railway (recommended, ~5 minutes)

1. Push this repository to GitHub.
2. On [railway.app](https://railway.app) → **New Project → Deploy from GitHub
   repo** → select `RRB-exam`. Railway auto-detects the `Dockerfile`.
3. **Volumes** → Add volume → mount path `/app/data` (this is what keeps the
   question bank and user progress across deploys).
4. **Variables** → set:
   - `SESSION_SECRET` — generate: `openssl rand -hex 32`
   - `NEXT_PUBLIC_SITE_URL` — the Railway HTTPS domain
   - `RAILPREP_ADMIN_PASSWORD` — one strong password (bootstrap, then rotate)
   - `AI_API_KEY` (optional) — for the AI Tutor
5. Deploy. First boot prints `[entrypoint] First boot: installing the
   4,100-question seed database...` then starts Next.js.

### 3b. Render (blueprint included)

1. Render → **New → Blueprint** → connect the repo (it reads `render.yaml`).
2. The disk (`/app/data`), health check (`/api/meta`) and non-secret defaults
   are preconfigured. Fill the `sync: false` secrets when prompted:
   `NEXT_PUBLIC_SITE_URL`, `RAILPREP_ADMIN_PASSWORD`, `AI_API_KEY`.
3. Deploy. Note: Render disks require a paid plan (Starter+).

### 3c. Any VPS / local machine with Docker

```bash
cp .env.example .env          # fill SESSION_SECRET + RAILPREP_ADMIN_PASSWORD
docker compose up --build -d
docker compose logs -f        # watch for "[entrypoint] Starting Next.js ..."
```

Data persists in the `railprep-data` volume across `docker compose up --build`.

### 3d. Vercel (only if you accept a database migration)

Not recommended for this codebase: SQLite files do not persist on Vercel. It
requires migrating `data/railprep.db` to Turso (libSQL) or Postgres and
converting all synchronous `better-sqlite3` calls across 46 route handlers to
async. If that trade-off is wanted, treat it as a separate project.

---

## 4. Environment variables

| Variable | Required | Purpose |
|---|---|---|
| `SESSION_SECRET` | ✅ production | HMAC secret (auto-generated & persisted in DB if omitted, but set it explicitly for multi-instance) |
| `NEXT_PUBLIC_SITE_URL` | ✅ production | Public origin — PWA manifest scope, metadata, canonical URLs |
| `RAILPREP_ADMIN_EMAIL` | ⬜ | Admin email (default `admin@railprep.local`) |
| `RAILPREP_ADMIN_PASSWORD` | ⬜ once | **No default exists.** Set once on first deploy to bootstrap the admin; rotate afterwards in Settings |
| `AI_API_KEY` | ⬜ | Enables the AI Tutor (any OpenAI-compatible provider) |
| `AI_BASE_URL` / `AI_MODEL` | ⬜ | Provider endpoint & model (default `https://api.openai.com/v1`, `gpt-4o-mini`) |
| `AI_MAX_TOKENS` / `AI_DAILY_LIMIT_PER_USER` | ⬜ | Generation budget & per-user daily cap |

`.env.example` is the canonical template; `.env*` is git-ignored and excluded
from the Docker build context.

---

## 4b. Database backups & export

The SQLite file lives on the persistent volume at `/app/data/railprep.db`.
Back it up without stopping the app:

```bash
# inside the container (writes to the persistent volume)
docker compose exec app node scripts/backup.mjs --out /app/data/backups

# copy it off the host
docker compose cp app:/app/data/backups ./local-backups
```

`npm run backup` uses better-sqlite3's online backup API (safe during traffic),
writes `railprep-<timestamp>.db`, and keeps the newest 14 copies by default
(`--keep N` to change, `--out DIR` to relocate). `data/backups/` is git-ignored.
For off-host redundancy use `scp`/`rclone` or your provider's volume snapshots.

## 5. ⚠️ Security: the old default admin password is compromised

The README used to publish a default admin credential
(`admin@railprep.local` / `railprep-admin`), and that README is publicly
rendered on the GitHub Pages URL. Treat it as **public**:

- The seed script **no longer has any default password** — see
  `scripts/seed.mjs`. An admin is created only from `RAILPREP_ADMIN_PASSWORD`
  (or a one-time random password via the local-dev `--generate-admin` flag).
- The old password has been **rotated** in any existing local database.
- On your first production deploy, set a **new** `RAILPREP_ADMIN_PASSWORD`
  that was never used before, then change it again in **Settings → Change
  password** after first login.
- Admin routes remain guarded server-side (`requireAdmin` on every
  `/api/admin/*` handler plus the `/admin` layout guard).

---

## 6. AI Tutor configuration

The AI integration is a real server-side LLM proxy (RAG over the verified
bank + official syllabus, rate limiting, per-user daily cap). The API key is
**only ever read on the server** — it is never sent to the browser.

- **Without `AI_API_KEY`:** `/api/ai/chat` returns an honest `503` and the UI
  says the assistant is not configured. Nothing is faked.
- **With `AI_API_KEY`:** works immediately. Any OpenAI-compatible endpoint can
  be used via `AI_BASE_URL` (OpenAI, OpenRouter, Groq, Azure-compatible, local
  vLLM/Ollama…).

---

## 7. PWA notes

- The manifest, service worker (`/sw.js`), icons and offline fallback are
  already wired (`public/manifest.json`, `public/sw.js`, `ServiceWorker.tsx`).
- **HTTPS is required** for service workers — every host above provides it.
- Set `NEXT_PUBLIC_SITE_URL` to the final HTTPS origin so manifest/metadata
  resolve correctly; then the app is installable on Android (Chrome →
  *Add to Home screen* / install prompt).
- The in-app **install prompt** (`src/components/InstallPrompt.tsx`) listens for
  `beforeinstallprompt`, appears once after a few seconds, can be dismissed
  (remembered in `localStorage`), and hides itself when the app is already
  running standalone.
- The service worker never caches `/api/*`, so answers and auth always stay
  fresh.

---

## 8. What to do with the old GitHub Pages URL

GitHub Pages cannot host this application (§1). Once the production URL
exists, choose one:

**Option A — disable Pages (recommended):**
Settings → Pages → Branch: **None** → Save.
Or via CLI: `gh api -X DELETE repos/OWNER/RRB-exam/pages`.

**Option B — keep it as a pointer (your choice: redirect once live):**

1. Create `docs/index.html` in the repository:

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>RailPrep Nexus has moved</title>
    <meta http-equiv="refresh" content="0; url=https://railprep-nexus.up.railway.app" />
    <meta name="robots" content="noindex" />
    <link rel="canonical" href="https://railprep-nexus.up.railway.app" />
  </head>
  <body style="font-family: system-ui; background: #0b1f3a; color: #e8f1ff; display: grid; place-items: center; min-height: 100vh; margin: 0">
    <p>RailPrep Nexus is live at
      <a style="color: #7dd3fc" href="https://railprep-nexus.up.railway.app">railprep-nexus.up.railway.app</a>
      — taking you there…</p>
  </body>
</html>
```

2. Switch the Pages source from `main` root to `docs`:

```bash
gh api -X POST repos/priyajitpaul4-cmyk/RRB-exam/pages \
  -f 'source[branch]=main' -f 'source[path]=/docs'
```

Either way, keep the repository + README as the project's documentation and
source home, with the **Live Demo** link pointing at the production URL.

---

## 9. Post-deploy verification checklist

Run these against the production URL:

| # | Check | How |
|---|---|---|
| 1 | Homepage loads | `/` shows the app, not the README |
| 2 | Dashboard | `/dashboard` |
| 3 | Technician section | exam switcher → RRB Technician Grade III |
| 4 | NTPC UG section | exam switcher → RRB NTPC UG CBT-1 |
| 5 | PYQ bank loads | `/questions` shows 4,100 questions |
| 6 | Search | `/questions` search box (FTS5) |
| 7 | Explanations | open a question → answer + source PDF/page |
| 8 | Practice saves | answer in `/practice`, reload, progress persists |
| 9 | Mock timer | start a mock → countdown runs |
| 10 | Negative marking | submit wrong answers → −1/3 applied |
| 11 | Submission | submit mock → results page |
| 12 | Analytics | `/analytics` shows your real attempts |
| 13 | Student auth | register → logout → login |
| 14 | Admin auth | `/admin` with the bootstrap password |
| 15 | PDF upload | `/admin/upload` (admin only) |
| 16 | Extraction | upload an answer-key PDF → review queue |
| 17 | AI Tutor | chat responds (with `AI_API_KEY`) or honest 503 |
| 17b | AI Agent | `/ai-agent` (alias) and `/ai-tutor` load; chat honest without a key |
| 17c | Marks calculator | `/calculator` → enter answers → score, accuracy, breakdown |
| 17d | Exam pattern | `/exam-pattern` → stages, marks, negative marking, sources |
| 17e | Syllabus | `/syllabus` → search topics, expand chapters, mark completed |
| 17f | Practice Test Mode | start a test-mode set → no peek → result + `/practice/review` |
| 18 | PWA install | Chrome Android → install prompt appears |
| 19 | Mobile nav | hamburger menu works at 360px width |
| 20 | Leaderboard | `/leaderboard` period + exam filters; tap a name → public profile |
| 21 | Console | no critical errors in DevTools |
