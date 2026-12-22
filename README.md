# RailPrep Nexus 🚂

**Production-quality, offline-capable PWA for RRB railway-exam preparation** — built around two *official* RRB answer-key PDFs.

| | |
|---|---|
| **Exams** | RRB Technician Grade III (**CEN 02/2025**) · RRB NTPC Undergraduate CBT-1 (**CEN 07/2025**) |
| **Question bank** | **4,100 official PYQs** (900 Technician + 3,200 NTPC) parsed directly from official answer keys, with page numbers |
| **Stack** | Next.js 15 (App Router) · React 19 · TypeScript · Tailwind CSS · better-sqlite3 · pdfjs-dist |
| **Install** | Full PWA: manifest, service worker, offline fallback, icons |

---

## 🧭 The six essential sections

Everything in RailPrep Nexus hangs off six sections. They are the primary
navigation on desktop, the first items in the mobile menu, and the six cards on
the home page.

| # | Section | Route | What it does |
|---|---|---|---|
| 1 | **Syllabus** | [`/syllabus](/syllabus) | Separate syllabus for both exams — subject → chapter → topic, expandable, **searchable**, with **mark-as-completed** and a completion progress bar. Official syllabus is distinguished from recommended practice. |
| 2 | **Exam Pattern & Marks** | [`/exam-pattern](/exam-pattern) | Verified stages, subjects, questions, marks, duration, negative marking, qualifying marks and selection process — with a visual marks-distribution bar and cited sources. |
| 3 | **Marks Calculator** | [`/calculator](/calculator) | Enter total / correct / incorrect / unattempted + marking scheme → final score, negative marks, accuracy, attempt %, correct/incorrect %. Exam presets load the verified +1 / −1/3 defaults; fully customisable; reset button. No cut-off predictions. |
| 4 | **AI Agent** | [`/ai-agent](/ai-agent) → [`/ai-tutor](/ai-tutor) | Chat study assistant for Maths, Reasoning, Science and General Awareness — step-by-step solutions, PYQ explanations, beginner/advanced modes, suggested questions. Real server-side AI proxy; honest 503 when `AI_API_KEY` is not configured. |
| 5 | **Chapter-wise Practice** | [`/practice](/practice) | The core flow: **Exam → Subject → Chapter → Start Practice**. Authentic PYQs, four options, submit, instant official solution with source page, prev/next, counter, progress bar, bookmark, skip, finish + results. **Practice Mode** (instant feedback) and **Test Mode** (answer first, results at the end) + a full **answer review** page. |
| 6 | **Leaderboard** | [`/leaderboard](/leaderboard) | Server-validated public rankings — **all-time / weekly / monthly / exam-wise / daily-challenge** filters, anonymised names, ≥10 attempts to qualify, opt-out in Settings, and a **public student profile** page per participant. |

Secondary features (progress tracker, Mistake Book, bookmarks, mock tests, search,
recently practised, notifications, planner, revision, challenge, discussions,
achievements) are all present but never in the way — see
[`/more`](/more).

---

## 🔍 Audit summary

**Method:** full read of every page, API route, library module, script and
config file; `npx tsc --noEmit`; `npm run build`; `npm test` (40 checks);
`npm run smoke` (112 end-to-end checks against a running production build);
plus 8 calculator unit tests, plus a manual end-to-end run of register → practice → mock → leaderboard →
profile. Question data was never modified.

**Preserved (verified working, unchanged)**
- The complete **4,100-question PYQ bank** with official answer keys, source PDF
  names, page numbers, test dates and extracted figures (`data/raw/` →
  `data/railprep.db`). Seed report: 900 Technician + 3,200 NTPC, 0 unclassified.
- Practice engine: chapter / topic / subject / year / session / random / weak /
  revision-due / bookmarks / mistakes / custom, instant reveal with official
  solution + source page.
- Mock exam runner: countdown timer, question palette, mark-for-review,
  clear-response, auto-submit, confirm-before-submit, −1/3 negative marking,
  result analysis, rank + percentile.
- Leitner Smart Revision, Mistake Book, bookmarks & notes, FTS5 question search.
- Auth (guest / register / login / logout, scrypt hashing, DB-backed sessions,
  guest→account progress merge), admin console (import, review queue,
  announcements, reports), discussions, achievements, study planner, daily
  challenge, onboarding, dashboard, analytics, PWA (manifest, service worker,
  offline page, icons).
- Deployment: `Dockerfile`, `docker-entrypoint.sh`, `docker-compose.yml`,
  `render.yaml`, persistent `/app/data` volume.

**Removed**
- One genuinely unused dependency: **`recharts`** (no import anywhere in `src/`
  — analytics renders its charts with plain CSS bars). Removed from
  `package.json` / `package-lock.json`.
- `tsconfig.tsbuildinfo` build artifact is now git-ignored.
- **No feature, route, page or question record was removed.** Nothing that a
  student or admin could click was deleted.

**Database & security changes**
- No schema migration was required — the existing `questions.needs_review` flag
  (already present) is now actually enforced on the read path: student-facing
  practice, search, question lists, chapter/topic/year/session metadata, mocks,
  PYQ-paper simulations, revision and daily challenges all filter
  `published = 1 AND needs_review = 0`.
- `/api/meta` now reports both `totalQuestions` (practice-ready) and
  `totalRecords` (all extracted), plus `reviewPending`, so the held set is
  visible rather than hidden.
- Admin console and review queue are unchanged and still see every record.
- Added `scripts/backup.mjs` / `npm run backup` for online SQLite snapshots.

**Question-bank integrity audit (new `scripts/audit-bank.mjs`)**
- 4,100 records, all with an official answer, 4 options, section and chapter; all
  sourced from the official answer keys (`official_key_green`).
- **No double-imports:** 0 duplicate exam + shift + section + qNo slots.
- **17 duplicate-text groups (234 records)** — these are authentic repeats of the
  same question across RRB shifts/papers, not extraction duplicates, so they are
  preserved.
- **182 records flagged `needs_review`** (129 with no extractable stem, 53 with
  image-only options). These are now held out of student practice/search/mocks
  until an admin clears them — previously they were served, including blank
  questions.

**Added / improved**
- **Six-section information architecture** — homepage hero + exam cards + six
  section cards + popular chapters + mock quick access; header exposes all six
  sections directly (desktop) and in the mobile menu; bottom nav has
  Home / Practice / Syllabus / Calculator / More.
- **Marks Calculator** (`/calculator`) — new page + preset logic.
- **Exam Pattern & Marks Distribution** (`/exam-pattern`) — new dedicated page
  (previously only summarised inside the syllabus page).
- **Syllabus page** — topic search, expandable sections, mark-as-completed with
  per-device progress, high-yield ⭐ markers, official-vs-recommended labels.
- **Practice Test Mode + answer review** — mode selector in the wizard,
  no-peek test flow, and `/practice/review` with per-question official answers
  and correct/wrong/skipped filters.
- **Leaderboard v2** — all-time/weekly/monthly/exam-wise filters, public
  student profiles (`/leaderboard/[id]` + `/api/leaderboard/[id]`), privacy
  preserved (no email or private fields ever returned).
- **AI Agent alias** (`/ai-agent`) forwarding deep links to the AI tutor.
- **PWA install prompt** (`InstallPrompt.tsx`) with dismissal memory.
- **Global search** in the header; **HomePersonal** continue-practising /
  progress / recently-practised section on the homepage.
- **Smoke suite extended** from 93 → 112 checks, plus 10 new unit tests (new pages, calculator, exam
  pattern, syllabus search, AI alias, profiles, leaderboard filters, review).
- **Visual & UX hardening pass** — a shared design-token layer (navy/sky palette,
  soft/lift/float shadows, `card`/`card-lg` radii, tight tracking) plus reusable
  primitives in `globals.css` (`card-hover`, `stat-tile`, `eyebrow`, `btn-*`,
  `badge`, `track`, `focusable`, `tnum`, `skip-link`). The six essential sections
  are the primary navigation (desktop header + mobile bottom bar); the hero now
  carries the exam-selection cards; section pages gained consistent eyebrow
  labels, sticky exam tabs and a marks-calculator score ring with a "how many
  correct to reach X" target helper; the AI page shell is server-rendered with
  the interactive tutor behind a Suspense boundary.

---

## 🌐 Live Demo

**Production: <https://railprep-nexus.up.railway.app>** — the full-stack app
(Docker on Railway with a persistent disk for the SQLite question bank).

**Deployment status (this release):** the production build, the 40-check unit
suite and the 112-check end-to-end smoke run were all verified locally against a
running `next start` instance. The live Railway URL is **not reachable from the
build sandbox** (outbound network is allow-listed to package registries and
GitHub only), so the live redeploy itself must be triggered by pushing this
branch and merging it — see **[DEPLOYMENT.md](DEPLOYMENT.md)**. Nothing in this
README claims a live deployment that was not actually exercised.

> **Why not GitHub Pages?** `priyajitpaul4-cmyk.github.io/RRB-exam` only
> serves this README: GitHub Pages is static-file hosting and cannot run the
> app's 37 API routes, database, authentication or uploads. The app is
> deployed as a container instead — full architecture, host comparison and
> click-by-click steps in **[DEPLOYMENT.md](DEPLOYMENT.md)**.
>
> _The production URL goes live with the first Railway deploy; update this
> link if you rename the service._

---

## ✨ Features

- **Auth: guest / register / login** — guests get full functionality instantly (auto-created user); registering or logging in *merges* guest progress. Passwords stored salted (scrypt), DB-backed session cookies (`rn_session`). No plaintext passwords, ever.
- **Practice modes** — chapter-wise, topic-wise, subject, year, session, random, **weak chapters**, **revision-due**, **bookmarks**, **mistakes**; per-question reveal with explanation source, live score & progress.
- **Mock test engine** — full-length / PYQ-session / section / chapter papers with a **real exam runner**: countdown timer (sticky), **question palette** (not-visited / not-answered / answered / marked-for-review / answered+marked), **save & next**, mark-for-review, clear response, **−1/3 negative marking**, confirm-before-submit, **auto-submit at zero**, pause-confirmation.
- **Results & analytics** — score, accuracy, section stats, **rank + percentile** (only shown when ≥10 participants / ≥20 attempts — honestly labelled otherwise), review every question, 7-day activity, streak, subject/chapter breakdowns, strongest & weakest chapters, mock history, comparison with previous test.
- **Smart revision (Leitner)** — spaced-repetition boxes, due-today flow, mistakes tracker with resolve, weak-topic alerts.
- **Question bank explorer** — full-text search (FTS5, porter stemming), filters (exam/chapter/year/session/section/review status), pagination, inline reveal, detail page with **bookmark / note / report-issue**.
- **Admin console** (`/admin`, admin-only) — live stats, **PDF/JSON import** with SHA-256 dedup, review queue (fix answer, edit text, publish/unpublish), learner report triage, announcements.
- **PWA** — installable, offline fallback page, cache-first static assets, **never caches `/api/*`**, app shortcuts for Daily Challenge and AI Tutor.
- **AI assistant** — server-side LLM proxy with rate limiting + retrieval over the bank. **Requires a real API key** (`AI_API_KEY` env); without it the endpoint returns an honest `503` — no fake responses, and no key is ever exposed to the client.
- **Simple primary flow** — **Home → Select Examination → Select Subject → Select Topic → Start Practice → View Solution.** The home page asks for one thing only: which exam you're preparing. Every other feature (AI Tutor, mocks, analytics, leaderboards, planner, revision, bookmarks) lives behind an optional “More” menu — nothing is deleted, nothing is forced.
- **Beginner onboarding** — optional and skippable (exam → preparation level → daily target). No forced sign-up; **guests get everything**, and registering later *merges* guest progress instead of discarding it.
- **Beginner's Guide (`/start`) & dashboard** — a plain-language path from “I have never opened an RRB paper” to a first mock: what the exam is, what each section pays, how to study in 45 minutes a day, and a dashboard that greets you by name with your exam, today's target and streak.
- **Daily Challenge** — the same 10 questions for everyone, fresh at 00:00 UTC: one official attempt, +1/−1/3 marking, streaks. Optional, never affects anything.
- **Study Planner** — a gentle daily checklist with a starter plan per preparation level (“I've never studied for RRB” → understand the pattern → PYQs), week-at-a-glance bars and yesterday's/today's completion.
- **Leaderboard (optional, privacy-friendly)** — guests never appear, names are anonymised ("Priya K."), you need ≥10 attempts to qualify, and you can hide yourself anytime in Settings. Rankings never affect your study.
- **Community discussions** — moderated doubt-solving with anonymised names; guests can read but must register to post (anti-spam), reports go to an admin queue, and you can report any post or reply.
- **Achievements** — quiet milestones (first mock, 100 correct, revision streak) computed from real activity, shown as toasts — never as guilt.
- **Guided practice wizard** — exam → subject → topic drill-down with question counts everywhere; a sticky one-thumb "Start Practice" button on mobile; official solution (with source page) revealed after every answer.
- **Six essential sections, front and centre** — Syllabus, Exam Pattern, Marks Calculator, AI Agent, Chapter-wise Practice and Leaderboard are the primary navigation and the six home-page cards, so a first-time student reaches practice in two taps.
- **Marks Calculator** (`/calculator`) — exam-specific verified defaults (+1 / −1/3), custom marking, final score / negative marks / accuracy / attempt % / correct % / incorrect %, a visual answer-breakdown bar and a reset button. Never shows invented cut-offs.
- **Exam Pattern page** (`/exam-pattern`) — stages, subject tables, marks-distribution bar, duration, negative marking, qualifying marks, selection rules and cited official sources for each exam.
- **Practice Mode *and* Test Mode** — instant feedback for learning, or a no-peek test with results at the end; every finished session gets a full **answer review** (`/practice/review`) with official answers and filters.
- **Syllabus with progress** — topic search, expandable chapter lists, mark-as-completed with a progress bar, high-yield markers and clear separation of official syllabus vs recommended practice.
- **Public leaderboard v2** — all-time / weekly / monthly / exam-wise / daily-challenge filters, anonymised names, ≥10-attempt qualification, server-validated scores, opt-out, and a **public student profile** with per-exam performance and recent activity.
- **AI Agent** (`/ai-agent` → `/ai-tutor`) — real server-side LLM proxy, beginner/advanced explanation modes, PYQ deep links, suggested prompts, daily cap, and an honest 503 when no key is configured.
- **PWA install prompt** — a dismissible “Install RailPrep Nexus” card appears where the browser supports `beforeinstallprompt`; standalone detection hides it once installed.
- **In-app notification bell** — header bell with an unread badge over the published announcements; read state is stored on the device, so guests get it too. Practice completion, achievement unlocks and saved-progress events surface as toasts.

## 🚀 Quick start & deployment

**Deploy the real app (Railway, ~5 minutes):** see
**[DEPLOYMENT.md §3a](DEPLOYMENT.md)** — push to GitHub → Railway → *Deploy
from GitHub repo* (auto-detects the `Dockerfile`) → attach a volume at
`/app/data` → set `SESSION_SECRET`, `NEXT_PUBLIC_SITE_URL`,
`RAILPREP_ADMIN_PASSWORD` (and optionally `AI_API_KEY`). The container seeds
the 4,100-question bank automatically on first boot.

**Local development:**

```bash
npm install
npm run seed        # builds data/railprep.db from data/raw (idempotent)
npm run dev         # http://localhost:3000
```

### Admin account — no default password

There is **no default admin password** (a previously documented one was
public and has been rotated — never reuse it). Create the admin explicitly:

```bash
# production / normal local setup — you choose the password:
RAILPREP_ADMIN_PASSWORD='your-strong-password' npm run seed

# local dev convenience — random password printed once to your terminal:
npm run seed -- --generate-admin
```

On a hosting dashboard (Railway/Render) set `RAILPREP_ADMIN_EMAIL` and
`RAILPREP_ADMIN_PASSWORD` as environment variables instead — the container
creates the admin on first boot. If unset, **no admin account is created**
and the admin console stays locked. Admin routes are guarded server-side
(`requireAdmin`); students never see admin operations.

> If `better-sqlite3` compiles from source and `nodejs.org` is unreachable (restricted networks), point node-gyp at the local headers: `npm_config_nodedir=/usr/local npm install`.

Production:

```bash
npm run build && npm start
```

### Tests

```bash
npm test            # node:test suite (40 checks): scoring (−1/3), syllabus integrity, answer-leak guard,
                    # bank integrity, FTS, classify, guest-merge, challenge determinism, anonymised names, starter plans
npm run smoke       # 112 end-to-end checks against a running instance (pages, PWA, bank, search,
                    # practice, mock −1/3 marking, auth, admin, imports, AI, onboarding, planner,
                    # challenge, discussions, leaderboard, achievements) — used by CI and
                    # post-deploy verification: BASE_URL=https://your-host ADMIN_PASSWORD=... npm run smoke
```

**Clean-checkout baseline** (verified 2026-12-21 on a fresh clone of this branch —
`node_modules` and the database both restored empty):

```bash
npm_config_nodedir=/usr/local npm install   # restricted network: use local node headers
RAILPREP_ADMIN_PASSWORD='…' npm run seed    # 4,100 questions (182 held for review)
npx tsc --noEmit                             # clean
npm test                                     # 40/40
npm run build                                # compiled successfully
npm run smoke                                # 112/112 (server must be running)
```

## 📥 Question bank provenance (read this)

The bank is extracted **only** from two official answer-key PDFs:

- `RRB_Technician_III_Answer_Key_English.pdf` (143 pages, 9 shifts)
- `RRB_NTPC_UG_CBT01_Answer_Key_English.pdf` (514 pages, 32 shifts)

**Nothing is fabricated.** Every question keeps its original wording, options, the **official answer (green highlight + ✓ tick cross-check)**, the source PDF name and the **page number**.

**Verified vs held for review.** Of the 4,100 extracted records, **3,918 are
verified and served in practice**; **182 are flagged `needs_review`** and held
back from student-facing practice, search, mocks and challenges until an admin
clears them in the review queue. The audit found why: 129 records have no
extractable question text (75 with no stem at all, 54 whose stem is a figure the
extractor could not read) and 53 have image-only options that cannot be
text-verified. Held records stay in the database and in the admin console — they
are never shown to students as if they were complete, authentic questions.
Re-verify at any time with `node scripts/audit-bank.mjs` (read-only integrity
report: duplicates, completeness, review flags). AI-generated content (if ever
added) is always distinguished from authentic PYQs; an official answer is never
silently replaced.

Re-extraction:

```bash
npm run extract                 # both known PDFs → data/raw/*.json + figures/
npm run extract -- --seed       # extract + re-seed in one go
npm run extract -- <pdf> <slug> <examCode> "<examName>"   # any other official key
```

The extractor (`src/lib/pdf-extract/extract.ts`, a port of `tools/extract_reference.py`) was validated against the Python reference: **question counts, answers, sessions and sections match exactly** (answerDiff = 0); remaining text diffs are only Indic-script spacing artifacts.

To re-run the Python reference tool (optional — needs `pypdf`, `pillow`, `pymupdf`):

```bash
python3 -m venv .venv && .venv/bin/pip install pypdf pillow pymupdf
.venv/bin/python tools/extract_reference.py
```

## 📸 Screenshots

RailPrep Nexus is a live web app, so the most accurate "screenshot" is the app
itself — open these URLs on a phone and on a desktop browser (the layout is
mobile-first and fully responsive). Each screen below is a real route in this
repository:

| Screen | URL | What you see |
|---|---|---|
| Home | `/` | Hero (“Prepare Smart. Practice Better.”), the two exam cards, six section cards, continue-practising / progress, popular chapters, mock quick access. |
| Syllabus | `/syllabus` | Exam tabs, topic search, expandable sections, chapter cards with a completion tick and ⭐ high-yield markers. |
| Exam Pattern | `/exam-pattern` | Stage tables, marks-distribution bar, duration / negative marking tiles, qualifying marks, selection rules, sources. |
| Marks Calculator | `/calculator` | Exam presets, answer inputs, live result cards, answer-breakdown bar, reset. |
| AI Agent | `/ai-tutor` | Chat thread, suggested prompts, beginner/advanced toggle, honest configuration notice. |
| Practice | `/practice` | Exam → subject → chapter drill-down, question count, Practice/Test mode selector, sticky start button. |
| Practice session | `/practice/session` | Question card, four options, submit, official solution with source page, progress bar, timer. |
| Answer review | `/practice/review?attemptId=…` | Every question with your answer vs the official answer, filterable. |
| Mock hub | `/mock` | Paper types, duration, instructions. |
| Mock runner | `/mock/run/[id]` | Timer, question palette, mark-for-review, submit confirmation. |
| Leaderboard | `/leaderboard` | Period + exam filters, ranked list, your rank card. |
| Student profile | `/leaderboard/[id]` | Avatar, rank, totals, per-exam bars, recent practice. |
| Dashboard | `/dashboard` | Today's target, streak, revision due, mistakes, recent tests. |
| Analytics | `/analytics` | Accuracy, subject/chapter breakdown, 7-day activity bars, mock history. |

> Theme toggle (light/dark) is in the header; the app shell and cached pages work
> offline once installed as a PWA.

---

## 🎓 How a new student uses RailPrep Nexus

1. **Open the site.** You do not need an account. Tap **Start practising**.
2. **Pick your exam** — RRB Technician Grade III or RRB NTPC Undergraduate.
3. **Pick a subject, then a chapter** (for example *Mathematics → Percentage*).
4. **Choose how many questions** (10 / 20 / 30) and the mode:
   - **Practice** — see the official answer and solution after every question.
   - **Test** — answer everything first, get your result at the end.
5. **Start.** Read the question, tap an option, then **Submit**. You immediately
   see whether it is right, the official answer, the source PDF page, and a
   button to ask the AI Agent for a step-by-step explanation.
6. **Finish** to see your score, accuracy and time, then **Review answers** to
   go through every question again.
7. **Come back** — the home page shows *Continue practising*, your progress and
   recently practised chapters.
8. **Optional, whenever you want:** take a mock test, track the syllabus, use the
   marks calculator, join the leaderboard, or set a daily target in the planner.
9. **Optional account:** registering keeps your progress across devices and lets
   you appear on the leaderboard. Guest progress merges automatically — nothing
   is lost.

**Which features need an account?** Only persistent cross-device progress and
the public leaderboard. Syllabus, exam pattern, marks calculator, AI Agent,
question bank, practice and mocks all work as a guest.

---

## 📂 Structure

```
src/
  app/                  # App Router pages: home, start (beginner guide), onboarding, practice,
                        # mock, questions, dashboard, analytics, revision, library, syllabus,
                        # planner, challenge, leaderboard, community, ai-tutor, more,
                        # announcements, settings, admin/, (auth)/, offline/
  app/api/              # 46 route handlers (auth, practice, mock, ai, admin, onboarding, planner, challenge, leaderboard, community…)
  components/           # Header, Footer, ui.tsx primitives, QuestionBody…
  lib/                  # db (schema+FTS), auth, syllabus (verified patterns),
                        # questions, attempts (scoring −1/3), ai, pdf-extract/
scripts/                # seed.mjs, extract-pdfs.mjs, classify.mjs, smoke.mjs (E2E checklist), backup.mjs (SQLite snapshots), audit-bank.mjs (integrity report), make-icons.py
tests/                  # node:test suite (npm test)
DEPLOYMENT.md           # why GitHub Pages can't host this + Railway/Render/Docker guides
tools/                  # extract_reference.py (canonical Python extractor)
data/raw/               # extracted JSON + figure PNGs (source of truth for seed)
data/railprep.db        # SQLite (generated by npm run seed)
```

## 💾 Database backups & export

SQLite is a single file, so the backup strategy is deliberately simple and
safe to run **while the app is live** (better-sqlite3's online backup API,
WAL-aware — no torn pages):

```bash
npm run backup                    # data/backups/railprep-<timestamp>.db, keeps 14
npm run backup -- --keep 30       # keep more copies
npm run backup -- --out /mnt/bk   # custom destination
```

In Docker:

```bash
docker compose exec app node scripts/backup.mjs --out /app/data/backups
docker compose cp app:/app/data/backups ./local-backups
```

`data/backups/` is git-ignored. For real redundancy, copy the backups off the
host (scp / rclone / your provider's volume snapshot) — a volume protects
against app bugs, not against a lost disk. A full export of the question bank
as JSON is always possible from `data/raw/` (the source of truth) plus
`npm run seed` on a fresh database.

## 🔒 Security notes

- **No default admin password exists.** The old public default was removed from the code and docs and has been rotated; admins bootstrap only from `RAILPREP_ADMIN_PASSWORD` (or the local-dev `--generate-admin` flag). Credentials are never printed to deployment logs.
- Admin operations (`/api/admin/*`) require the admin session — enforced in every handler, plus a server-side layout guard for `/admin` pages.
- API keys stay server-side only (`AI_API_KEY`); the browser never sees them. `.env*` files are git-ignored **and** excluded from the Docker build context.
- `SESSION_SECRET` comes from the environment; if omitted, a random secret is generated once and persisted in the database (the old hard-coded fallback secret was removed).
- Session cookies are `httpOnly`, `SameSite=Lax`, `Secure` in production; passwords are salted scrypt with timing-safe comparison.
- Uploads are hashed (SHA-256) for dedup and validated (slug regex, PDF/JSON only).
- Audit log records question edits, report triage, announcements and imports.

## 🤖 AI assistant limitation (honest status)

The `/api/ai/*` endpoints implement a real LLM proxy (provider-agnostic OpenAI-compatible call) with rate limiting and RAG over the seeded bank. **It is not operational in this deployment because no real LLM API key is configured.** The UI states this plainly instead of faking answers. To enable: set `AI_API_KEY` (and optionally `AI_BASE_URL`, `AI_MODEL`) in the server environment.

## 📊 Exam data sources

Patterns and syllabi in `src/lib/syllabus.ts` are verified against official notifications (CEN 02/2025, CEN 07/2025) with sources linked in the app (`/syllabus`). Extracted answer-key dates match the official CBT schedules. Patterns can change between cycles — the app always displays the notification year/source and never mixes CBT-1/CBT-2 patterns.

## 📜 License / content

Question content © Railway Recruitment Board (official answer keys), used for educational practice with source attribution on every question.
