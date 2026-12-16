# RailPrep Nexus 🚂

**Production-quality, offline-capable PWA for RRB railway-exam preparation** — built around two *official* RRB answer-key PDFs.

| | |
|---|---|
| **Exams** | RRB Technician Grade III (**CEN 02/2025**) · RRB NTPC Undergraduate CBT-1 (**CEN 07/2025**) |
| **Question bank** | **4,100 official PYQs** (900 Technician + 3,200 NTPC) parsed directly from official answer keys, with page numbers |
| **Stack** | Next.js 15 (App Router) · React 19 · TypeScript · Tailwind CSS · better-sqlite3 · pdfjs-dist |
| **Install** | Full PWA: manifest, service worker, offline fallback, icons |

---

## ✨ Features

- **Auth: guest / register / login** — guests get full functionality instantly (auto-created user); registering or logging in *merges* guest progress. Passwords stored salted (scrypt), DB-backed session cookies (`rn_session`). No plaintext passwords, ever.
- **Practice modes** — chapter-wise, topic-wise, subject, year, session, random, **weak chapters**, **revision-due**, **bookmarks**, **mistakes**; per-question reveal with explanation source, live score & progress.
- **Mock test engine** — full-length / PYQ-session / section / chapter papers with a **real exam runner**: countdown timer (sticky), **question palette** (not-visited / not-answered / answered / marked-for-review / answered+marked), **save & next**, mark-for-review, clear response, **−1/3 negative marking**, confirm-before-submit, **auto-submit at zero**, pause-confirmation.
- **Results & analytics** — score, accuracy, section stats, **rank + percentile** (only shown when ≥10 participants / ≥20 attempts — honestly labelled otherwise), review every question, 7-day activity, streak, subject/chapter breakdowns, strongest & weakest chapters, mock history, comparison with previous test.
- **Smart revision (Leitner)** — spaced-repetition boxes, due-today flow, mistakes tracker with resolve, weak-topic alerts.
- **Question bank explorer** — full-text search (FTS5, porter stemming), filters (exam/chapter/year/session/section/review status), pagination, inline reveal, detail page with **bookmark / note / report-issue**.
- **Admin console** (`/admin`, admin-only) — live stats, **PDF/JSON import** with SHA-256 dedup, review queue (fix answer, edit text, publish/unpublish), learner report triage, announcements.
- **PWA** — installable, offline fallback page, cache-first static assets, **never caches `/api/*`**.
- **AI assistant** — server-side LLM proxy with rate limiting + retrieval over the bank. **Requires a real API key** (`AI_API_KEY` env); without it the endpoint returns an honest `503` — no fake responses, and no key is ever exposed to the client.

## 🚀 Quick start

```bash
npm install
npm run seed        # builds data/railprep.db from data/raw (idempotent)
npm run dev         # http://localhost:3000
```

> If `better-sqlite3` compiles from source and `nodejs.org` is unreachable (restricted networks), point node-gyp at the local headers: `npm_config_nodedir=/usr/local npm install`.

Production:

```bash
npm run build && npm start
```

### Default admin

```
email:    admin@railprep.local
password: railprep-admin
```

> ⚠️ **Change this password immediately** in production (Settings → Change password). Admin routes are guarded server-side (`requireAdmin`) — students never see admin operations.

### Tests

```bash
npm test            # node:test suite: scoring (−1/3), syllabus integrity, answer-leak guard, bank integrity, FTS, classify
```

## 📥 Question bank provenance (read this)

The bank is extracted **only** from two official answer-key PDFs:

- `RRB_Technician_III_Answer_Key_English.pdf` (143 pages, 9 shifts)
- `RRB_NTPC_UG_CBT01_Answer_Key_English.pdf` (514 pages, 32 shifts)

**Nothing is fabricated.** Every question keeps its original wording, options, the **official answer (green highlight + ✓ tick cross-check)**, the source PDF name and the **page number**. 182 questions are flagged `needs_review` for human verification — visible in the admin queue. AI-generated content (if ever added) is always distinguished from authentic PYQs; an official answer is never silently replaced.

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

## 📂 Structure

```
src/
  app/                  # App Router pages: home, practice, mock, questions,
                        # dashboard, analytics, revision, library, syllabus,
                        # announcements, settings, admin/, (auth)/, offline/
  app/api/              # 37 route handlers (auth, practice, mock, ai, admin…)
  components/           # Header, Footer, ui.tsx primitives, QuestionBody…
  lib/                  # db (schema+FTS), auth, syllabus (verified patterns),
                        # questions, attempts (scoring −1/3), ai, pdf-extract/
scripts/                # seed.mjs, extract-pdfs.mjs, classify.mjs, make-icons.py
tests/                  # node:test suite (npm test)
tools/                  # extract_reference.py (canonical Python extractor)
data/raw/               # extracted JSON + figure PNGs (source of truth for seed)
data/railprep.db        # SQLite (generated by npm run seed)
```

## 🔒 Security notes

- Admin operations (`/api/admin/*`) require the admin session — enforced in every handler, plus a server-side layout guard for `/admin` pages.
- API keys stay server-side only (`AI_API_KEY`); the browser never sees them.
- Uploads are hashed (SHA-256) for dedup and validated (slug regex, PDF/JSON only).
- Audit log records question edits, report triage, announcements and imports.

## 🤖 AI assistant limitation (honest status)

The `/api/ai/*` endpoints implement a real LLM proxy (provider-agnostic OpenAI-compatible call) with rate limiting and RAG over the seeded bank. **It is not operational in this deployment because no real LLM API key is configured.** The UI states this plainly instead of faking answers. To enable: set `AI_API_KEY` (and optionally `AI_BASE_URL`, `AI_MODEL`) in the server environment.

## 📊 Exam data sources

Patterns and syllabi in `src/lib/syllabus.ts` are verified against official notifications (CEN 02/2025, CEN 07/2025) with sources linked in the app (`/syllabus`). Extracted answer-key dates match the official CBT schedules. Patterns can change between cycles — the app always displays the notification year/source and never mixes CBT-1/CBT-2 patterns.

## 📜 License / content

Question content © Railway Recruitment Board (official answer keys), used for educational practice with source attribution on every question.
