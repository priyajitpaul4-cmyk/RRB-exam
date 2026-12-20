import { getDb } from "./db";
import { EXAMS } from "./syllabus";
import { searchQuestions, getQuestion } from "./questions";

/**
 * AI study assistant — server-side LLM integration with retrieval-augmented
 * generation over the verified question bank and official syllabus data.
 *
 * The provider is OpenAI-compatible and fully configurable through environment
 * variables, so the model vendor can be swapped without code changes:
 *
 *   AI_API_KEY   – required; the assistant reports "not configured" without it
 *   AI_BASE_URL  – default https://api.openai.com/v1
 *   AI_MODEL     – default gpt-4o-mini
 *   AI_MAX_TOKENS, AI_DAILY_LIMIT_PER_USER
 *
 * API keys never leave the server.
 */

export type AiSource = {
  kind: "pyq" | "syllabus" | "answer_key";
  ref: string;
  detail?: string;
  pdf?: string;
  page?: number;
};

export type ChatMessage = { role: "user" | "assistant"; content: string };

export function aiConfigured(): boolean {
  return Boolean(process.env.AI_API_KEY);
}

export function aiModel(): string {
  return process.env.AI_MODEL || "gpt-4o-mini";
}

export function baseUrl(): string {
  return (process.env.AI_BASE_URL || "https://api.openai.com/v1").replace(/\/$/, "");
}

export function dailyLimit(): number {
  return Number(process.env.AI_DAILY_LIMIT_PER_USER || 60);
}

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

export function checkRateLimit(userId: number): { ok: boolean; used: number; limit: number } {
  const db = getDb();
  const row = db
    .prepare("SELECT calls FROM ai_usage WHERE user_id=? AND date=?")
    .get(userId, today()) as { calls: number } | undefined;
  const used = row?.calls ?? 0;
  const limit = dailyLimit();
  return { ok: used < limit, used, limit };
}

function recordUsage(userId: number, promptTokens: number, completionTokens: number) {
  const db = getDb();
  db.prepare(
    `INSERT INTO ai_usage (user_id, date, calls, prompt_tokens, completion_tokens)
     VALUES (?, ?, 1, ?, ?)
     ON CONFLICT(user_id, date) DO UPDATE SET calls=calls+1,
       prompt_tokens=prompt_tokens+excluded.prompt_tokens,
       completion_tokens=completion_tokens+excluded.completion_tokens`
  ).run(userId, today(), promptTokens, completionTokens);
}

/** Retrieval: pull relevant verified PYQs + syllabus context for the prompt. */
export function retrieve(
  message: string,
  opts: { questionId?: string; examCode?: string; limit?: number }
): { context: string; sources: AiSource[] } {
  const sources: AiSource[] = [];
  const parts: string[] = [];

  if (opts.questionId) {
    const q = getQuestion(opts.questionId, true);
    if (q) {
      const optText = Object.entries(q.options)
        .map(([k, v]) => `${k}. ${v.text}${v.figures?.length ? " [contains a figure from the original PDF]" : ""}`)
        .join("\n");
      parts.push(
        `VERIFIED PYQ (official answer key):\nID: ${q.id}\nExam: ${q.examName} · Section: ${q.section} · Test date: ${q.testDate}\nQuestion: ${q.text || "(question is an image in the original PDF — see figure)"}\nOptions:\n${optText}\nOfficial correct answer: ${q.answer} (source: ${q.answerSource}, ${q.sourcePdf}, page ${q.page})`
      );
      sources.push({
        kind: "pyq",
        ref: q.id,
        detail: `${q.examName} · ${q.section} · ${q.testDate || ""}`,
        pdf: q.sourcePdf || undefined,
        page: q.page ?? undefined,
      });
    }
  }

  // keyword search over the verified bank (skip if we already pinned a question)
  if (!opts.questionId || message.length > 60) {
    const { rows } = searchQuestions(
      message,
      opts.examCode ? { examCode: opts.examCode, publishedOnly: true } : { publishedOnly: true },
      { limit: 4 }
    );
    for (const r of rows) {
      const q = getQuestion(r.id, true);
      if (!q) continue;
      if (opts.questionId && q.id === opts.questionId) continue;
      parts.push(
        `VERIFIED PYQ:\nID: ${q.id} (${q.examName}, ${q.section}, ${q.testDate})\nQ: ${q.text || "[image question]"}\nOptions: ${Object.entries(q.options)
          .map(([k, v]) => `${k}. ${v.text}`)
          .join(" | ")}\nAnswer: ${q.answer} (${q.sourcePdf} p.${q.page})`
      );
      sources.push({
        kind: "pyq",
        ref: q.id,
        detail: `${q.section} · ${q.testDate || ""}`,
        pdf: q.sourcePdf || undefined,
        page: q.page ?? undefined,
      });
    }
  }

  // syllabus / pattern context
  const examCodes = opts.examCode ? [opts.examCode] : Object.keys(EXAMS);
  const mention = /pattern|syllabus|marks|section|duration|negative|marking|exam|cbt/i.test(message);
  if (mention || parts.length === 0) {
    for (const code of examCodes.slice(0, 2)) {
      const e = EXAMS[code];
      if (!e) continue;
      parts.push(
        `OFFICIAL EXAM INFO — ${e.name} (${e.notification}):\n` +
          e.stages
            .map(
              (s) =>
                `${s.title}: ${s.questions} questions, ${s.marks} marks, ${s.durationMin} min, negative ${s.negativeMark}. Sections: ${s.sections
                  .map((x) => `${x.name} ${x.questions}Q/${x.marks}m`)
                  .join(", ")}.`
            )
            .join("\n")
      );
      sources.push({ kind: "syllabus", ref: code, detail: e.notification });
    }
  }

  return { context: parts.join("\n\n---\n\n"), sources };
}

export function systemPrompt(mode: "beginner" | "advanced" = "beginner"): string {
  return [
    "You are RailPrep Nexus AI, a study assistant for Indian Railway competitive exams (RRB Technician Grade III and RRB NTPC Undergraduate).",
    "Rules:",
    "1. When VERIFIED PYQ context is provided, treat the official answer from the answer key as authoritative. Explain WHY it is correct step by step, then briefly why other options are wrong.",
    "2. Clearly separate: (a) facts drawn from provided verified sources — cite the question ID and PDF page; (b) your own generated explanations or practice questions — label them 'AI-generated (not an official PYQ)'.",
    "3. Never present AI-generated questions as previous-year questions.",
    "4. For mathematics show every calculation step. For reasoning explain the logic. For science explain the concept. For general awareness give context and note if a fact is time-sensitive.",
    "5. If the provided context does not contain the answer, say so honestly instead of guessing. You may still answer from general knowledge, but mark it 'from general knowledge — verify'.",
    "6. Be concise, encouraging and exam-focused. Use simple English suitable for a candidate preparing in self-study.",
    mode === "advanced"
      ? "7. ADVANCED MODE: assume the student knows basic formulas. Include speed techniques, option-elimination heuristics, expected time per question and cross-topic shortcuts where they exist."
      : "7. BEGINNER MODE: assume zero prior preparation. Define every term, give the simplest method first (not the fastest), and state the exam-weight of the topic. Avoid jargon; if you must use a term, explain it in one line.",
  ].join("\n");
}

export class AiError extends Error {
  status: number;
  constructor(message: string, status = 503) {
    super(message);
    this.status = status;
  }
}

export async function chatComplete(
  userId: number,
  messages: ChatMessage[],
  opts: { questionId?: string; examCode?: string; mode?: "beginner" | "advanced" } = {}
): Promise<{ reply: string; sources: AiSource[]; usage: { prompt: number; completion: number } }> {
  if (!aiConfigured()) {
    throw new AiError(
      "The AI assistant is not configured on this server yet. Set AI_API_KEY (and optionally AI_BASE_URL / AI_MODEL) to enable it. All other features work without it.",
      503
    );
  }
  const limit = checkRateLimit(userId);
  if (!limit.ok) {
    throw new AiError(
      `Daily AI limit reached (${limit.used}/${limit.limit}). It resets at midnight UTC.`,
      429
    );
  }

  const lastUser = [...messages].reverse().find((m) => m.role === "user");
  const { context, sources } = retrieve(lastUser?.content || "", opts);

  const system = systemPrompt(opts.mode) + (context ? `\n\nContext:\n${context}` : "\n\nNo additional context was retrieved for this question — answer from general knowledge and say so.");

  const res = await fetch(`${baseUrl()}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${process.env.AI_API_KEY}`,
    },
    body: JSON.stringify({
      model: aiModel(),
      messages: [{ role: "system", content: system }, ...messages.slice(-10)],
      max_tokens: Number(process.env.AI_MAX_TOKENS || 900),
      temperature: 0.3,
    }),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    const retriable = res.status === 429 || res.status >= 500;
    throw new AiError(
      `The AI provider returned an error (${res.status}). ${retriable ? "Please retry shortly." : body.slice(0, 200)}`,
      retriable ? 503 : 502
    );
  }

  const data = (await res.json()) as {
    choices?: { message?: { content?: string } }[];
    usage?: { prompt_tokens?: number; completion_tokens?: number };
  };
  const reply = data.choices?.[0]?.message?.content?.trim() || "(no response)";
  const usage = {
    prompt: data.usage?.prompt_tokens || 0,
    completion: data.usage?.completion_tokens || 0,
  };
  recordUsage(userId, usage.prompt, usage.completion);
  return { reply, sources, usage };
}

export function saveConversation(
  userId: number,
  conversationId: number | null,
  userMessage: string,
  reply: string,
  sources: AiSource[]
): number {
  const db = getDb();
  let convId = conversationId;
  if (!convId) {
    const info = db
      .prepare("INSERT INTO ai_conversations (user_id, title) VALUES (?, ?)")
      .run(userId, userMessage.slice(0, 60));
    convId = Number(info.lastInsertRowid);
  } else {
    const owns = db
      .prepare("SELECT 1 FROM ai_conversations WHERE id=? AND user_id=?")
      .get(convId, userId);
    if (!owns) throw new AiError("Conversation not found", 404);
  }
  const ins = db.prepare(
    "INSERT INTO ai_messages (conversation_id, role, content, sources) VALUES (?, ?, ?, ?)"
  );
  ins.run(convId, "user", userMessage, "[]");
  ins.run(convId, "assistant", reply, JSON.stringify(sources));
  db.prepare("UPDATE ai_conversations SET updated_at=datetime('now') WHERE id=?").run(convId);
  return convId;
}

export function listConversations(userId: number) {
  const db = getDb();
  return db
    .prepare(
      "SELECT id, title, updated_at FROM ai_conversations WHERE user_id=? ORDER BY updated_at DESC LIMIT 30"
    )
    .all(userId) as { id: number; title: string; updated_at: string }[];
}

export function getConversation(userId: number, id: number) {
  const db = getDb();
  const conv = db
    .prepare("SELECT id, title FROM ai_conversations WHERE id=? AND user_id=?")
    .get(id, userId) as { id: number; title: string } | undefined;
  if (!conv) return null;
  const messages = db
    .prepare(
      "SELECT role, content, sources FROM ai_messages WHERE conversation_id=? ORDER BY id"
    )
    .all(id) as { role: string; content: string; sources: string }[];
  return { ...conv, messages };
}
