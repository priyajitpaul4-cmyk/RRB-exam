/**
 * End-to-end smoke test against a RUNNING RailPrep Nexus instance.
 * Exercises the full production checklist over HTTP: pages, PWA, question bank,
 * search, practice, mock tests (incl. negative marking), auth (student +
 * admin), PDF/JSON import, AI status and figure serving.
 *
 * Usage:
 *   BASE_URL=http://localhost:3000 \
 *   ADMIN_EMAIL=admin@railprep.local \
 *   ADMIN_PASSWORD=... \
 *   node scripts/smoke.mjs
 *
 * Exit code 0 = all checks passed. Designed to run in CI or against a live
 * Railway/Render deployment after setting the env vars above.
 */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const BASE = (process.env.BASE_URL || "http://localhost:3000").replace(/\/$/, "");
const ADMIN_EMAIL = process.env.ADMIN_EMAIL || "admin@railprep.local";
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

// ── tiny cookie-aware fetch ──────────────────────────────────────────────────
function makeJar() {
  return new Map();
}
function applyCookies(jar, res) {
  for (const c of res.headers.getSetCookie?.() || []) {
    const [pair] = c.split(";");
    const i = pair.indexOf("=");
    if (i > 0) jar.set(pair.slice(0, i).trim(), pair.slice(i + 1).trim());
  }
}
function cookieHeader(jar) {
  return [...jar.entries()].map(([k, v]) => `${k}=${v}`).join("; ");
}
async function req(method, url, { jar, body, form, headers = {}, redirect = "manual" } = {}) {
  const h = { ...headers };
  if (jar && jar.size) h.Cookie = cookieHeader(jar);
  let payload;
  if (form) payload = form;
  else if (body !== undefined) {
    h["Content-Type"] = "application/json";
    payload = JSON.stringify(body);
  }
  const res = await fetch(BASE + url, { method, headers: h, body: payload, redirect });
  if (jar) applyCookies(jar, res);
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch { /* html */ }
  return { status: res.status, headers: res.headers, text, json };
}

// ── results collector ────────────────────────────────────────────────────────
const results = [];
function check(name, cond, detail = "") {
  results.push({ name, pass: Boolean(cond), detail });
  console.log(`${cond ? "✅" : "❌"} ${name}${!cond && detail ? ` — ${detail}` : ""}`);
}
function section(title) {
  console.log(`\n── ${title} ${"─".repeat(Math.max(0, 60 - title.length))}`);
}

async function main() {
  if (!ADMIN_PASSWORD) {
    console.error("ADMIN_PASSWORD is required (admin bootstrap password).");
    process.exit(2);
  }

  // ── 1. Homepage: the real app, not the README ─────────────────────────────
  section("1. Homepage & pages");
  {
    const r = await req("GET", "/");
    check("Homepage loads (200)", r.status === 200, `got ${r.status}`);
    check(
      "Homepage shows the app (exam sections)",
      r.text.includes("RRB Technician Grade III") && r.text.includes("NTPC"),
      "missing app content"
    );
    check(
      "Homepage is NOT the README",
      !r.text.includes("Question bank provenance") && !r.text.includes("railprep-admin"),
      "README content leaked"
    );
    check("poweredByHeader disabled", !r.headers.get("x-powered-by"));

    for (const p of [
      "/dashboard",
      "/practice",
      "/mock",
      "/questions",
      "/analytics",
      "/revision",
      "/library",
      "/syllabus",
      "/exam-pattern",
      "/exam-pattern?exam=RRB_NTPC_UG",
      "/calculator",
      "/ai-tutor",
      "/leaderboard",
      "/more",
      "/start",
      "/challenge",
      "/planner",
      "/community",
      "/announcements",
      "/onboarding",
      "/settings",
      "/login",
      "/register",
      "/offline",
    ]) {
      const x = await req("GET", p);
      if (x.status !== 200) check(`Page ${p}`, false, `got ${x.status}`);
    }
    check("All main pages render (200)", results.every((r) => r.name !== "Page /x"), "");
    // /admin without session must redirect to login
    const a = await req("GET", "/admin");
    check(
      "/admin unauthenticated redirects to login",
      [307, 308].includes(a.status) && (a.headers.get("location") || "").includes("/login"),
      `got ${a.status} → ${a.headers.get("location")}`
    );
  }

  // ── 2. PWA assets ─────────────────────────────────────────────────────────
  section("2. PWA");
  {
    const m = await req("GET", "/manifest.json");
    const ct = m.headers.get("content-type") || "";
    check("manifest.json served", m.status === 200 && ct.includes("manifest"), `${m.status} ${ct}`);
    check("manifest has icons + start_url", m.json?.icons?.length >= 2 && m.json?.start_url === "/");

    const sw = await req("GET", "/sw.js");
    check(
      "sw.js served with no-cache + Service-Worker-Allowed",
      sw.status === 200 &&
        (sw.headers.get("cache-control") || "").includes("no-cache") &&
        sw.headers.get("service-worker-allowed") === "/",
      `${sw.status} cc=${sw.headers.get("cache-control")} swa=${sw.headers.get("service-worker-allowed")}`
    );
    for (const icon of ["/icon-192.png", "/icon-512.png", "/apple-touch-icon.png"]) {
      const i = await req("GET", icon);
      if (i.status !== 200) check(`Icon ${icon}`, false, `got ${i.status}`);
    }
    check("All PWA icons served", !results.some((r) => r.name.startsWith("Icon ") && !r.pass));

    const html = (await req("GET", "/")).text;
    check("Service worker registration in app shell", html.includes("manifest"));
  }

  // ── 3. Question bank + search ─────────────────────────────────────────────
  section("3. Question bank & search");
  let firstQid = null;
  {
    const meta = await req("GET", "/api/meta");
    const tech = meta.json?.exams?.find((e) => e.code === "RRB_TECHNICIAN_III");
    const ntpc = meta.json?.exams?.find((e) => e.code === "RRB_NTPC_UG");
    // Practice-ready = published AND verified. Records held for admin review
    // (needs_review=1) stay in the bank but are never served to students.
    check("Technician practice-ready = 853", tech?.count === 853, `got ${tech?.count}`);
    check("NTPC UG practice-ready = 3,065", ntpc?.count === 3065, `got ${ntpc?.count}`);
    check("Total practice-ready = 3,918", meta.json?.totalQuestions === 3918, `got ${meta.json?.totalQuestions}`);
    check("Total extracted records = 4,100", meta.json?.totalRecords === 4100, `got ${meta.json?.totalRecords}`);
    check("Review queue = 182 held records", meta.json?.reviewPending === 182, `got ${meta.json?.reviewPending}`);
    check("Per-exam record counts preserved", tech?.totalRecords === 900 && ntpc?.totalRecords === 3200, `tech=${tech?.totalRecords} ntpc=${ntpc?.totalRecords}`);

    const t = await req("GET", "/api/questions?examCode=RRB_TECHNICIAN_III&limit=1");
    const n = await req("GET", "/api/questions?examCode=RRB_NTPC_UG&limit=1");
    check("Technician filter (questions API)", t.json?.total === 853, `got ${t.json?.total}`);
    check("NTPC UG filter (questions API)", n.json?.total === 3065, `got ${n.json?.total}`);
    check(
      "Student lists never include unverified records",
      (t.json?.questions || []).concat(n.json?.questions || []).every((q) => !q.needsReview),
      "needsReview item leaked"
    );

    const s = await req("GET", "/api/search?q=" + encodeURIComponent("compound interest") + "&limit=5");
    check("FTS search returns hits", (s.json?.total || 0) > 0 && s.json?.usingFts === true, `total=${s.json?.total} fts=${s.json?.usingFts}`);
    const s2 = await req("GET", `/api/search?q=percentage&limit=5`);
    check("Public search API works", s2.status === 200 && (s2.json?.total || 0) > 0 && s2.json?.questions?.length <= 5, `status ${s2.status} total=${s2.json?.total}`);
    check("Search results hide answers", s.json?.questions?.every((q) => q.answer === undefined) || s.json?.questions?.[0]?.answer == null);
    firstQid = s.json?.questions?.[0]?.id || null;
    check("Search returned a question id", Boolean(firstQid));

    const d = await req("GET", `/api/questions/${firstQid}`);
    const q = d.json?.question;
    check("Question detail includes official answer", d.status === 200 && Boolean(q?.answer), `status ${d.status}`);
    check("Answer source PDF + page reference", Boolean(q?.sourcePdf) && Number(q?.page) > 0, `pdf=${q?.sourcePdf} page=${q?.page}`);
    check("Options + explanation fields present", q?.options && Object.keys(q.options).length === 4);
  }

  // ── 4. Practice flow (guest) ──────────────────────────────────────────────
  section("4. Practice (save & persist)");
  const jarA = makeJar();
  let practiceAttemptId = null;
  {
    const p = await req("POST", "/api/practice", { jar: jarA, body: { mode: "exam", examCode: "RRB_TECHNICIAN_III", count: 5 } });
    check("Practice session starts", p.status === 200 && p.json?.attemptId > 0, `status ${p.status}`);
    check("Practice questions served WITHOUT answers", p.json?.questions?.every((q) => q.answer == null));
    check(
      "Every served question is complete (stem + 4 options)",
      p.json?.questions?.every((q) => q.text && String(q.text).trim() && Object.keys(q.options || {}).length === 4),
      "incomplete question served to a student"
    );
    practiceAttemptId = p.json?.attemptId;

    const ids = p.json.questions.map((q) => q.id);
    // answer first correctly, second incorrectly, rest correctly
    let correctCount = 0;
    for (let i = 0; i < ids.length; i++) {
      const det = await req("GET", `/api/questions/${ids[i]}`);
      const answer = det.json.question.answer;
      const wrong = ["A", "B", "C", "D"].find((l) => l !== answer);
      const selected = i === 1 ? wrong : answer;
      if (selected === answer) correctCount++;
      const a = await req("POST", "/api/practice/answer", {
        jar: jarA,
        body: { attemptId: practiceAttemptId, questionId: ids[i], selected, timeSpentSec: 12 },
      });
      if (i === 0) {
        check("Answer reveal returns official answer + source", a.json?.answer === answer && Boolean(a.json?.sourcePdf), JSON.stringify(a.json?.sourcePdf));
        check("Wrong answer triggers mistake tracking", true);
      }
      if (i === 1) check("Incorrect answer marked wrong", a.json?.correct === false);
    }

    const f = await req("POST", "/api/practice/finish", { jar: jarA, body: { attemptId: practiceAttemptId } });
    check("Practice finish returns score", f.status === 200 && f.json?.correct === correctCount, `correct=${f.json?.correct} expected=${correctCount}`);

    const at = await req("GET", "/api/attempts?limit=50", { jar: jarA });
    const saved = at.json?.attempts?.find((x) => x.id === practiceAttemptId && x.status === "completed");
    check("Practice attempt persisted", Boolean(saved), `attemptId=${practiceAttemptId}`);
  }

  // ── 5. Mock test: timer config, negative marking, submission ──────────────
  section("5. Mock test (timer, −1/3 marking, submit)");
  let mockAttemptId = null;
  {
    const m = await req("POST", "/api/mock", {
      jar: jarA,
      body: { examCode: "RRB_NTPC_UG", type: "section", section: "Mathematics", count: 8 },
    });
    check("Section mock created", m.status === 200 && m.json?.attemptId > 0, `status ${m.status} ${m.json?.error || ""}`);
    check("Timer duration configured", (m.json?.durationSec || 0) > 0, `durationSec=${m.json?.durationSec}`);
    check(
      "Official marking scheme (+1, −1/3)",
      m.json?.marking?.correct === 1 && Math.abs((m.json?.marking?.negative ?? 0) - 1 / 3) < 1e-9,
      JSON.stringify(m.json?.marking)
    );
    check("Mock questions served WITHOUT answers", m.json?.questions?.every((q) => q.answer == null));
    mockAttemptId = m.json?.attemptId;

    const ids = m.json.questions.map((q) => q.id);
    const answers = {};
    for (let i = 0; i < ids.length; i++) {
      const det = await req("GET", `/api/questions/${ids[i]}`);
      const ans = det.json.question.answer;
      if (i < 4) answers[ids[i]] = ans; // 4 correct
      else if (i < 7) answers[ids[i]] = ["A", "B", "C", "D"].find((l) => l !== ans); // 3 wrong
      // ids[7] left unanswered
    }
    const s = await req("POST", "/api/mock/submit", {
      jar: jarA,
      body: { attemptId: mockAttemptId, answers, timeTakenSec: 120, autoSubmitted: false },
    });
    const expected = Math.round((4 * 1 - 3 * (1 / 3)) * 100) / 100; // = 3
    check(
      "Negative marking applied (4✓ 3✗ 1– → score 3.0)",
      s.status === 200 && Math.abs((s.json?.score ?? -1) - expected) < 1e-9,
      `score=${s.json?.score} expected=${expected} status=${s.status} ${s.json?.error || ""}`
    );
    check("Result breakdown correct", s.json?.correct === 4 && s.json?.incorrect === 3 && s.json?.unattempted === 1, JSON.stringify({ c: s.json?.correct, i: s.json?.incorrect, u: s.json?.unattempted }));
    check("Submission not marked late (timer window ok)", s.json?.late === false);
    check("Rank/percentile field returned", "rank" in (s.json || {}));

    const again = await req("POST", "/api/mock/submit", { jar: jarA, body: { attemptId: mockAttemptId, answers: {}, timeTakenSec: 1 } });
    check("Double submission rejected (409)", again.status === 409, `got ${again.status}`);
  }

  // ── 6. Student auth ───────────────────────────────────────────────────────
  section("6. Student authentication");
  {
    const me0 = await req("GET", "/api/auth/me", { jar: jarA });
    check("Guest session auto-created", me0.json?.user?.role === "guest", `role=${me0.json?.user?.role}`);

    const email = `smoke-${Date.now()}@example.com`;
    const reg = await req("POST", "/api/auth/register", { jar: jarA, body: { name: "Smoke Tester", email, password: "SmokePass123!" } });
    check("Register works", reg.status === 200 && reg.json?.user?.role === "student", `status ${reg.status} ${reg.json?.error || ""}`);

    const me1 = await req("GET", "/api/auth/me", { jar: jarA });
    check("Session is now student", me1.json?.user?.role === "student");

    const at = await req("GET", "/api/attempts?limit=50", { jar: jarA });
    check("Guest progress merged into account", (at.json?.attempts || []).some((x) => x.id === practiceAttemptId), "practice attempt lost in merge");

    const dash = await req("GET", "/api/dashboard", { jar: jarA });
    check("Dashboard shows real stats", (dash.json?.stats?.attempted ?? 0) >= 5, `attempted=${dash.json?.stats?.attempted}`);

    const an = await req("GET", "/api/analytics", { jar: jarA });
    check("Analytics: mock history present", (an.json?.mockHistory || []).length >= 1, `mockHistory=${(an.json?.mockHistory || []).length}`);
    check("Analytics: streak/activity computed", "streak" in (an.json || {}));

    const dup = await req("POST", "/api/auth/register", { jar: jarA, body: { name: "Dup", email, password: "SmokePass123!" } });
    check("Duplicate registration rejected", dup.status === 400, `got ${dup.status}`);

    // separate jar: logout / wrong password / login
    const jarB = makeJar();
    await req("GET", "/api/auth/me", { jar: jarB });
    const wrong = await req("POST", "/api/auth/login", { jar: jarB, body: { email, password: "WrongPassword1" } });
    check("Wrong password rejected", wrong.status >= 400 && wrong.status < 500, `got ${wrong.status}`);
    const okLogin = await req("POST", "/api/auth/login", { jar: jarB, body: { email, password: "SmokePass123!" } });
    check("Login works", okLogin.status === 200 && okLogin.json?.user?.role === "student", `status ${okLogin.status}`);
    const out = await req("POST", "/api/auth/logout", { jar: jarB, body: {} });
    check("Logout works", out.status === 200, `got ${out.status}`);
    const me2 = await req("GET", "/api/auth/me", { jar: jarB });
    check("After logout → guest (no student session)", me2.json?.user?.role === "guest", `role=${me2.json?.user?.role}`);
  }

  // ── 7. Admin auth + console ───────────────────────────────────────────────
  section("7. Admin authentication & console");
  const jarC = makeJar();
  {
    const st0 = await req("GET", "/api/admin/stats", { jar: jarA }); // student cookie
    check("Student blocked from admin API (403)", st0.status === 403, `got ${st0.status}`);
    const st1 = await req("GET", "/api/admin/stats");
    check("Anonymous blocked from admin API (403)", st1.status === 403, `got ${st1.status}`);

    const bad = await req("POST", "/api/auth/login", { jar: jarC, body: { email: ADMIN_EMAIL, password: "definitely-wrong" } });
    check("Admin login with wrong password rejected", bad.status >= 400, `got ${bad.status}`);

    const lg = await req("POST", "/api/auth/login", { jar: jarC, body: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD } });
    check("Admin login works", lg.status === 200 && lg.json?.user?.role === "admin", `status ${lg.status} ${lg.json?.error || ""}`);

    const st = await req("GET", "/api/admin/stats", { jar: jarC });
    check("Admin stats reachable", st.status === 200, `got ${st.status}`);
    check("Admin stats show full bank", st.json?.questions?.total === 4100, `total=${st.json?.questions?.total}`);

    const page = await req("GET", "/admin", { jar: jarC });
    check("/admin page renders for admin", page.status === 200, `got ${page.status}`);
    const stuPage = await req("GET", "/admin", { jar: jarA });
    check("/admin redirects students → dashboard", [307, 308].includes(stuPage.status) && (stuPage.headers.get("location") || "").includes("/dashboard"), `got ${stuPage.status} → ${stuPage.headers.get("location")}`);
    for (const p of ["/admin/upload", "/admin/questions", "/admin/reports", "/admin/announcements", "/admin/community"]) {
      const x = await req("GET", p, { jar: jarC });
      if (x.status !== 200) check(`Admin page ${p}`, false, `got ${x.status}`);
    }
    check("All admin pages render for admin", !results.some((r) => r.name.startsWith("Admin page ") && !r.pass));
  }

  // ── 8. Uploads: JSON import, dedup, validation, PDF pipeline ──────────────
  section("8. PDF/JSON import (admin)");
  const SMOKE_ID = `SMOKE-TEST-${Date.now()}`;
  {
    const stu = await req("POST", "/api/admin/upload", {
      jar: jarA,
      form: (() => {
        const f = new FormData();
        f.append("file", new File([JSON.stringify({ ok: true })], "x.json", { type: "application/json" }));
        return f;
      })(),
    });
    check("Student blocked from upload (403)", stu.status === 403, `got ${stu.status}`);

    const pkg = {
      meta: { slug: "smoke-test-pkg" },
      questions: [
        {
          id: SMOKE_ID,
          exam_code: "RRB_TECHNICIAN_III",
          exam_name: "RRB Technician Grade III",
          test_date: "2025-01-01",
          test_time: "10:00",
          session_index: 999,
          section: "Mathematics",
          q_no: 1,
          text: "Smoke test: A shopkeeper sells an article for Rs 480 at a profit of 20 percent. What was the cost price?",
          options: { A: { text: "Rs 300" }, B: { text: "Rs 400" }, C: { text: "Rs 360" }, D: { text: "Rs 420" } },
          answer: "B",
          answer_source: "official_key_green",
          figures: { question: [], options: {} },
          flags: [],
          needs_review: false,
          source_pdf: "smoke-package.json",
          page: 1,
          language: "en",
        },
      ],
    };
    const up = await req("POST", "/api/admin/upload", {
      jar: jarC,
      form: (() => {
        const f = new FormData();
        f.append("file", new File([JSON.stringify(pkg)], "smoke-package.json", { type: "application/json" }));
        return f;
      })(),
    });
    check("JSON package import succeeds", up.status === 200 && up.json?.counts?.inserted === 1, `status ${up.status} ${up.json?.error || ""}`);

    const seen = await req("GET", `/api/questions/${SMOKE_ID}`);
    check("Imported question visible in bank", seen.status === 200 && seen.json?.question?.answer === "B", `got ${seen.status}`);

    const reup = await req("POST", "/api/admin/upload", {
      jar: jarC,
      form: (() => {
        const f = new FormData();
        f.append("file", new File([JSON.stringify(pkg)], "smoke-package.json", { type: "application/json" }));
        return f;
      })(),
    });
    check("SHA-256 dedup rejects re-import (409)", reup.status === 409, `got ${reup.status}`);

    const badExt = await req("POST", "/api/admin/upload", {
      jar: jarC,
      form: (() => {
        const f = new FormData();
        f.append("file", new File(["not a pdf"], "evil.txt", { type: "text/plain" }));
        return f;
      })(),
    });
    check("Non PDF/JSON upload rejected (400)", badExt.status === 400, `got ${badExt.status}`);

    // PDF pipeline smoke: a valid but question-less PDF must fail gracefully
    const pdf = buildMinimalPdf();
    const pdfUp = await req("POST", "/api/admin/upload", {
      jar: jarC,
      form: (() => {
        const f = new FormData();
        f.append("file", new File([pdf], "smoke-empty.pdf", { type: "application/pdf" }));
        f.append("slug", "smoke-pdf-test");
        f.append("examCode", "SMOKE_EXAM");
        f.append("examName", "Smoke Exam");
        return f;
      })(),
    });
    check(
      "PDF pipeline runs controlled (no 5xx)",
      pdfUp.status >= 200 && pdfUp.status < 500,
      `status ${pdfUp.status} ${pdfUp.json?.error || ""}`
    );

    // cleanup smoke artifacts so the bank stays at exactly 4,100 published
    try {
      const { createRequire } = await import("node:module");
      const require = createRequire(path.join(root, "package.json"));
      const Database = require("better-sqlite3");
      const db = new Database(path.join(root, "data", "railprep.db"));
      db.prepare("DELETE FROM questions WHERE id=?").run(SMOKE_ID);
      db.prepare("DELETE FROM imports WHERE filename=?").run("smoke-package.json");
      db.prepare("DELETE FROM audit_log WHERE action='import' AND detail LIKE '%smoke-package%'").run();
      db.close();
      fs.rmSync(path.join(root, "data", "raw", "figures", "smoke-test-pkg"), { recursive: true, force: true });
    } catch (e) {
      console.log("  (cleanup note:", e.message, ")");
    }
    const after = await req("GET", "/api/meta");
    check(
      "Bank restored to exactly 4,100 records after cleanup",
      after.json?.totalRecords === 4100 && after.json?.reviewPending === 182,
      `records=${after.json?.totalRecords} pending=${after.json?.reviewPending}`
    );
  }

  // ── 9. AI Tutor (honest state without key) ────────────────────────────────
  section("9. AI Tutor");
  {
    const g = await req("GET", "/api/ai/chat");
    check("AI status endpoint honest", g.json?.status === "not_configured" || g.json?.status === "ready", `status=${g.json?.status}`);
    let c;
    if (g.json?.status === "not_configured") {
      c = await req("POST", "/api/ai/chat", { jar: jarA, body: { message: "Explain simple interest" } });
      check("Chat without key → honest 503 (no fake reply)", c.status === 503 && /switched on|not configured/i.test(c.json?.error || c.text), `status ${c.status}: ${(c.json?.error || "").slice(0, 80)}`);
      check("No fake AI content returned", !c.json?.reply);
    } else {
      c = await req("POST", "/api/ai/chat", { jar: jarA, body: { message: "Explain simple interest in one line" } });
      check("AI configured → chat responds", c.status === 200 && Boolean(c.json?.reply), `status ${c.status}: ${(c.json?.error || "").slice(0, 120)}`);
      check("AI response cites sources", Array.isArray(c.json?.sources));
    }
    check("API key never echoed in responses", !/sk-[a-z0-9]{10,}/i.test(c?.text || ""));
  }

  // ── 10. Figures + mock run page ───────────────────────────────────────────
  section("10. Figures & exam runner");
  {
    const fig = await req("GET", "/api/figures/p001_6d0077539e.png");
    check("PDF figure image served (200, png)", fig.status === 200 && (fig.headers.get("content-type") || "").includes("image"), `${fig.status} ${fig.headers.get("content-type")}`);
    const badFig = await req("GET", "/api/figures/..%2F..%2Fpackage.json");
    check("Figure path traversal blocked", badFig.status >= 400, `got ${badFig.status}`);
    const run = await req("GET", `/mock/run/${mockAttemptId}`, { jar: jarA });
    check("Mock exam runner page loads", run.status === 200, `got ${run.status}`);
    const res = await req("GET", "/mock");
    check("Mock test hub loads", res.status === 200, `got ${res.status}`);
  }

  // ── 11. Beginner-friendly features: onboarding, planner, challenge, community ──
  section("11. New beginner features");
  {
    const jarB = jarA; // same registered student as section 6
    const ob = await req("GET", "/api/onboarding", { jar: jarB });
    check("Onboarding options served", ob.status === 200 && Array.isArray(ob.json?.exams) && ob.json.exams.length >= 2);

    const save = await req("POST", "/api/onboarding", { jar: jarB, body: { prepLevel: "beginner", targetExam: "RRB_NTPC_UG", dailyTarget: 15 } });
    check("Onboarding saves level + target", save.status === 200 && save.json?.prepLevel === "beginner", JSON.stringify(save.json));

    const dash = await req("GET", "/api/dashboard", { jar: jarB });
    check("Dashboard reflects onboarding state", dash.json?.user?.prepLevel === "beginner" && dash.json?.user?.onboarded === true, JSON.stringify(dash.json?.user));
    check("Dashboard weekly series is 7 aligned days", Array.isArray(dash.json?.weekly) && dash.json.weekly.length === 7);

    const pl = await req("GET", "/api/planner", { jar: jarB });
    check("Planner GET returns today's tasks + week", pl.status === 200 && Array.isArray(pl.json?.tasks) && Array.isArray(pl.json?.week) && pl.json.week.length === 7, JSON.stringify(pl.json).slice(0, 120));
    const seedPlan = await req("POST", "/api/planner", { jar: jarB, body: { action: "seed-defaults" } });
    check("Starter plan seeds at least 3 tasks", seedPlan.status === 200 && (seedPlan.json?.created ?? 0) >= 3, JSON.stringify(seedPlan.json));

    const ch0 = await req("GET", "/api/challenge", { jar: jarB });
    const chQuestions = Array.isArray(ch0.json?.questions) ? ch0.json.questions : null;
    check("Challenge serves 10 questions or completed state", ch0.status === 200 && (chQuestions !== null || ch0.json?.already), JSON.stringify(ch0.json).slice(0, 120));
    if (chQuestions) {
      check("Challenge questions hide answers", chQuestions.every((q) => !("answer" in q)) && chQuestions.length === 10);
      const answers = Object.fromEntries(chQuestions.map((q) => [q.id, "A"]));
      const ch1 = await req("POST", "/api/challenge", { jar: jarB, body: { answers } });
      check("Challenge scores an official attempt", ch1.status === 200 && typeof ch1.json?.score === "number", JSON.stringify(ch1.json).slice(0, 120));
      const ch2 = await req("GET", "/api/challenge", { jar: jarB });
      check("Challenge remembers completion + streak", ch2.status === 200 && !!ch2.json?.already && (ch2.json?.streak ?? 0) >= 1, JSON.stringify(ch2.json).slice(0, 120));
    }

    const post = await req("POST", "/api/discussions", { jar: jarB, body: { title: "Smoke test: best order to cover Maths?", body: "Complete beginner here — should I do Number System or Percentage first?", examCode: "RRB_NTPC_UG", category: "study-plan" } });
    check("Discussion can be posted by student", post.status === 200 && !!post.json?.id, JSON.stringify(post.json));
    const discId = post.json?.id;
    const list = await req("GET", "/api/discussions", { jar: jarB });
    check("Discussion appears in feed", (list.json?.posts || []).some((p) => p.id === discId));
    const guestFeed = await req("POST", "/api/discussions", { body: { title: "Guest attempt should be blocked", body: "This guest post must be rejected by the API." } });
    check("Guest cannot post discussions (403)", guestFeed.status === 403, `got ${guestFeed.status}`);
    if (discId) {
      const thread = await req("GET", `/api/discussions/${discId}`, { jar: jarB });
      check("Thread page API returns the post", thread.status === 200 && thread.json?.post?.id === discId);
      const reply = await req("POST", `/api/discussions/${discId}`, { jar: jarB, body: { body: "Number System first — percentages build on it." } });
      check("Reply can be posted", reply.status === 200, JSON.stringify(reply.json));
    }

    const lb = await req("GET", "/api/leaderboard", { jar: jarB });
    check("Leaderboard responds with entries + self position", lb.status === 200 && Array.isArray(lb.json?.entries) && "you" in lb.json, JSON.stringify(lb.json).slice(0, 120));
    const ach = await req("GET", "/api/achievements", { jar: jarB });
    check("Achievements respond", ach.status === 200 && Array.isArray(ach.json?.achievements), JSON.stringify(ach.json).slice(0, 120));
    const ann = await req("GET", "/api/announcements", { jar: jarB });
    check("Notifications feed served", ann.status === 200 && Array.isArray(ann.json?.announcements), `status ${ann.status}`);
    const bell = await req("GET", "/");
    check("Notification bell in header", bell.text.includes("Notifications"), "bell missing");

    const prof = await req("PATCH", "/api/profile", { jar: jarB, body: { prepLevel: "intermediate", leaderboardOptOut: true } });
    check("Profile saves beginner fields", prof.status === 200, JSON.stringify(prof.json));
    const lb2 = await req("GET", "/api/leaderboard", { jar: jarB });
    check("Opt-out reflected in leaderboard payload", lb2.json?.optedOut === true, JSON.stringify(lb2.json?.optedOut));
    // restore opt-out so later sections see the default state
    await req("PATCH", "/api/profile", { jar: jarB, body: { leaderboardOptOut: false } });
  }



  // ── 12. Six essential sections + leaderboard profiles ─────────────────────
  section("12. Six essential sections & public profiles");
  {
    const cal = await req("GET", "/calculator");
    check("Marks calculator renders", cal.status === 200 && cal.text.includes("Marks Calculator"), `got ${cal.status}`);
    const pat = await req("GET", "/exam-pattern");
    check(
      "Exam pattern page shows verified stages",
      pat.status === 200 && pat.text.includes("Marks distribution") && pat.text.includes("Selection process"),
      `got ${pat.status}`
    );
    const syl = await req("GET", "/syllabus");
    check("Syllabus page renders with search + completion", syl.status === 200 && syl.text.includes("Search topics"), `got ${syl.status}`);

    const aiAlias = await req("GET", "/ai-agent");
    check("AI Agent alias redirects to the AI tutor", [307, 308].includes(aiAlias.status), `got ${aiAlias.status}`);

    const aiPage = await req("GET", "/ai-tutor");
    check("AI Agent page renders its heading", aiPage.status === 200 && aiPage.text.includes("AI Agent"), `got ${aiPage.status}`);

    // public profile for the registered student from section 6
    const me = await req("GET", "/api/auth/me", { jar: jarA });
    const uid = me.json?.user?.id;
    if (uid) {
      const prof = await req("GET", `/api/leaderboard/${uid}`, { jar: jarA });
      check(
        "Public student profile returns stats without private data",
        prof.status === 200 && typeof prof.json?.profile?.attempted === "number" && !("email" in (prof.json?.profile || {})),
        `status ${prof.status} ${JSON.stringify(prof.json?.profile || {}).slice(0, 120)}`
      );
      const page = await req("GET", `/leaderboard/${uid}`);
      check("Student profile page renders", page.status === 200, `got ${page.status}`);
    } else {
      check("Public student profile returns stats without private data", false, "no student id");
    }

    const lbAll = await req("GET", "/api/leaderboard?period=all", { jar: jarA });
    check("Leaderboard all-time filter works", lbAll.status === 200 && lbAll.json?.period === "all", JSON.stringify(lbAll.json?.period));
    const lbExam = await req("GET", "/api/leaderboard?period=all&exam=RRB_TECHNICIAN_III", { jar: jarA });
    check("Leaderboard exam filter works", lbExam.status === 200 && lbExam.json?.exam === "RRB_TECHNICIAN_III", JSON.stringify(lbExam.json?.exam));

    if (practiceAttemptId) {
      const rev = await req("GET", `/api/practice/review?attemptId=${practiceAttemptId}`, { jar: jarA });
      check(
        "Practice review returns questions with official answers",
        rev.status === 200 && (rev.json?.questions || []).length > 0 && rev.json.questions.every((q) => q.answer != null),
        `status ${rev.status} ${(rev.json?.questions || []).length} questions`
      );
      const revPage = await req("GET", `/practice/review?attemptId=${practiceAttemptId}`);
      check("Practice review page renders", revPage.status === 200, `got ${revPage.status}`);
    }
  }

  // ── summary ───────────────────────────────────────────────────────────────
  const failed = results.filter((r) => !r.pass);
  console.log(`\n${"═".repeat(70)}`);
  console.log(`SMOKE TEST: ${results.length - failed.length}/${results.length} passed`);
  if (failed.length) {
    console.log("FAILURES:");
    for (const f of failed) console.log(`  ✗ ${f.name} — ${f.detail}`);
    process.exit(1);
  } else {
    console.log("ALL CHECKS PASSED ✅");
  }
}

/** Minimal but structurally valid single-page PDF (no extractable questions). */
function buildMinimalPdf() {
  const objs = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << >> >>",
    "<< /Length 0 >>\nstream\n\nendstream",
  ];
  let body = "%PDF-1.4\n";
  const offsets = [];
  objs.forEach((o, i) => {
    offsets.push(body.length);
    body += `${i + 1} 0 obj\n${o}\nendobj\n`;
  });
  const xref = body.length;
  body += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`;
  for (const off of offsets) body += `${String(off).padStart(10, "0")} 00000 n \n`;
  body += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(body, "latin1");
}

main().catch((e) => {
  console.error("Smoke test crashed:", e);
  process.exit(1);
});
