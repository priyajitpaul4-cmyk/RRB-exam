"use client";

import React, { useCallback, useEffect, useRef, useState, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Badge, Spinner } from "@/components/ui";

type Source = { kind: string; ref: string; detail?: string; pdf?: string; page?: number };
type Msg = { role: "user" | "assistant"; content: string; sources?: Source[] };

const STARTERS = [
  "Explain Percentage problems step by step with examples",
  "Give me the 10 simplest Time & Work shortcuts",
  "Why is my answer wrong: I chose C but the key says B",
  "Explain the difference between Simple and Compound Interest",
  "What's the best way to revise General Science for NTPC?",
  "Create a 7-day revision plan for a beginner",
];

function AiTutorInner() {
  const params = useSearchParams();
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [model, setModel] = useState<string>("");
  const [limit, setLimit] = useState<number>(60);
  const [mode, setMode] = useState<"beginner" | "advanced">("beginner");
  const [examCode, setExamCode] = useState<string>("RRB_NTPC_UG");
  const [questionId, setQuestionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [usage, setUsage] = useState<{ used: number; limit: number } | null>(null);
  const [conversations, setConversations] = useState<{ id: number; title: string; updated_at: string }[]>([]);
  const [convId, setConvId] = useState<number | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const sentDeepLink = useRef(false);

  useEffect(() => {
    fetch("/api/ai/chat")
      .then((r) => r.json())
      .then((d) => {
        setConfigured(Boolean(d.configured));
        if (d.model) setModel(d.model);
        if (d.limit) setLimit(d.limit);
      })
      .catch(() => setConfigured(false));
    fetch("/api/ai/conversations")
      .then((r) => r.json())
      .then((d) => setConversations(d.conversations || []))
      .catch(() => {});
    fetch("/api/profile")
      .then((r) => r.json())
      .then((d) => {
        if (d?.user?.target_exam) setExamCode(d.user.target_exam);
      })
      .catch(() => {});
  }, []);

  const send = useCallback(
    async (text: string) => {
      const message = text.trim();
      if (!message || busy) return;
      setError(null);
      setBusy(true);
      setMessages((m) => [...m, { role: "user", content: message }]);
      setInput("");
      try {
        const res = await fetch("/api/ai/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ message, conversationId: convId, questionId: questionId ?? undefined, examCode, mode }),
        });
        const d = await res.json();
        if (!res.ok) throw new Error(d.error || "The AI tutor could not respond right now.");
        if (d.conversationId) {
          setConvId(d.conversationId);
          setConversations((c) => {
            const exists = c.some((x) => x.id === d.conversationId);
            const entry = { id: d.conversationId, title: message.slice(0, 60), updated_at: new Date().toISOString() };
            return exists ? c : [entry, ...c];
          });
        }
        setMessages((m) => [...m, { role: "assistant", content: d.reply, sources: d.sources || [] }]);
        if (d.usage) setUsage(d.usage);
      } catch (e: unknown) {
        setError(e instanceof Error ? e.message : "Something went wrong");
      } finally {
        setBusy(false);
      }
    },
    [busy, convId, questionId, examCode, mode]
  );

  // Deep links: /ai-tutor?questionId=…&examCode=…&prompt=…
  useEffect(() => {
    if (sentDeepLink.current) return;
    const qp = params.get("prompt");
    const qq = params.get("questionId");
    const qe = params.get("examCode");
    if (qq) setQuestionId(qq);
    if (qe) setExamCode(qe);
    if (qp && configured) {
      sentDeepLink.current = true;
      setInput(qp);
      void send(qp);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params, configured]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages]);

  async function openConversation(id: number) {
    const res = await fetch(`/api/ai/conversations/${id}`);
    const d = await res.json();
    if (!res.ok) return;
    setConvId(id);
    setMessages(
      (d.conversation?.messages || []).map((m: { role: string; content: string; sources: string }) => ({
        role: m.role,
        content: m.content,
        sources: m.role === "assistant" ? JSON.parse(m.sources || "[]") : undefined,
      }))
    );
  }

  return (
    <div className="mx-auto max-w-5xl">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black text-navy-800 dark:text-slate-100">AI Tutor</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Step-by-step help with any question, formula or concept — answers cite real PYQs when available.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <label className="text-xs font-semibold text-slate-500 dark:text-slate-400" htmlFor="mode">Mode</label>
          <div id="mode" role="tablist" aria-label="Explanation depth" className="flex overflow-hidden rounded-lg border border-slate-200 text-xs font-bold dark:border-navy-700">
            {([
              { id: "beginner", label: "🌱 Beginner" },
              { id: "advanced", label: "🎓 Advanced" },
            ] as const).map((m) => (
              <button
                key={m.id}
                role="tab"
                aria-selected={mode === m.id}
                onClick={() => setMode(m.id)}
                className={`px-3 py-2 transition ${
                  mode === m.id ? "bg-sky-500 text-white" : "bg-white text-slate-600 hover:bg-slate-50 dark:bg-navy-900 dark:text-slate-300"
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {questionId && (
        <div className="mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-sky-200 bg-sky-50 px-4 py-2 text-xs dark:border-sky-500/30 dark:bg-sky-500/10">
          <Badge kind="neutral">Question context</Badge>
          <span className="text-slate-600 dark:text-slate-300">
            Answering about PYQ <code className="font-mono">{questionId}</code> — the tutor sees this question and its official answer.
          </span>
          <button onClick={() => setQuestionId(null)} className="ml-auto font-semibold text-rose-600 hover:underline">
            Clear context ×
          </button>
        </div>
      )}

      {configured === false && (
        <div className="card border-amber-300 bg-amber-50 p-6 dark:border-amber-500/40 dark:bg-amber-500/10">
          <h2 className="font-bold text-amber-900 dark:text-amber-300">AI Tutor is not configured on this server — honestly.</h2>
          <p className="mt-2 text-sm text-amber-900/90 dark:text-amber-200/90">
            The AI Tutor is a real LLM integration, not a scripted bot. To enable it, the deployment owner sets these environment variables:
          </p>
          <ul className="mt-2 list-inside list-disc space-y-1 font-mono text-xs text-amber-900 dark:text-amber-200">
            <li>AI_API_KEY — your key (OpenAI or any OpenAI-compatible provider)</li>
            <li>AI_BASE_URL — default https://api.openai.com/v1</li>
            <li>AI_MODEL — default gpt-4o-mini</li>
          </ul>
          <p className="mt-2 text-sm text-amber-900/90 dark:text-amber-200/90">
            Keys stay on the server — they never reach your browser. Everything else in RailPrep Nexus works right now:
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Link href="/practice" className="btn-primary text-xs">Practise PYQs</Link>
            <Link href="/mock" className="btn-secondary text-xs">Take a mock test</Link>
            <Link href="/revision" className="btn-secondary text-xs">Smart Revision</Link>
          </div>
        </div>
      )}

      {configured !== false && (
        <div className="grid gap-4 lg:grid-cols-4">
          {/* Chat panel */}
          <div className="card flex flex-col lg:col-span-3">
            <div
              ref={scrollRef}
              className="h-[52vh] min-h-[300px] flex-1 space-y-4 overflow-y-auto p-4"
              aria-live="polite"
            >
              {messages.length === 0 && (
                <div className="flex h-full flex-col items-center justify-center gap-4 text-center">
                  <div className="text-5xl">🧠</div>
                  <div>
                    <p className="font-bold text-slate-700 dark:text-slate-200">Ask me anything about your exam.</p>
                    <p className="mx-auto mt-1 max-w-sm text-xs text-slate-400">
                      {mode === "beginner"
                        ? "Beginner mode on — I'll explain every term from scratch, slowly."
                        : "Advanced mode on — formulas, shortcuts and time-saving tricks."}
                    </p>
                  </div>
                  <div className="flex max-w-md flex-wrap justify-center gap-2">
                    {STARTERS.map((s) => (
                      <button
                        key={s}
                        onClick={() => send(s)}
                        className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-[11px] text-slate-600 transition hover:border-sky-400 hover:text-sky-700 dark:border-navy-700 dark:bg-navy-900 dark:text-slate-300"
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {messages.map((m, i) => (
                <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
                  <div
                    className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                      m.role === "user"
                        ? "rounded-br-md bg-sky-600 text-white"
                        : "rounded-bl-md bg-slate-100 text-slate-800 dark:bg-navy-900 dark:text-slate-100"
                    }`}
                  >
                    <div className="whitespace-pre-wrap">{m.content}</div>
                    {m.role === "assistant" && m.sources && m.sources.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1.5 border-t border-slate-200 pt-2 dark:border-navy-800">
                        {m.sources.slice(0, 6).map((s, j) =>
                          s.kind === "pyq" ? (
                            <Link
                              key={j}
                              href={`/questions/${encodeURIComponent(s.ref)}`}
                              className="rounded-full bg-sky-100 px-2 py-0.5 text-[10px] font-semibold text-sky-800 hover:bg-sky-200 dark:bg-sky-500/15 dark:text-sky-300"
                              title={s.detail || s.ref}
                            >
                              📄 PYQ {s.ref}{s.page ? ` · p.${s.page}` : ""}
                            </Link>
                          ) : (
                            <span key={j} className="rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-navy-800 dark:text-slate-300">
                              📘 {s.ref}
                            </span>
                          )
                        )}
                      </div>
                    )}
                  </div>
                </div>
              ))}
              {busy && (
                <div className="flex justify-start">
                  <div className="flex items-center gap-2 rounded-2xl rounded-bl-md bg-slate-100 px-4 py-3 text-sm text-slate-500 dark:bg-navy-900">
                    <Spinner /> Thinking…
                  </div>
                </div>
              )}
            </div>
            {error && (
              <p className="mx-4 mb-2 rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
                {error}
              </p>
            )}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void send(input);
              }}
              className="flex items-end gap-2 border-t border-slate-100 p-3 dark:border-navy-800"
            >
              <textarea
                className="input min-h-[44px] max-h-40 flex-1 resize-y"
                rows={1}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    void send(input);
                  }
                }}
                placeholder={mode === "beginner" ? "Ask anything — no such thing as a silly doubt…" : "Ask for shortcuts, proofs, option elimination…"}
                aria-label="Your question for the AI tutor"
              />
              <button type="submit" disabled={busy || !input.trim()} className="btn-primary h-11 px-5">
                {busy ? <Spinner /> : "Ask →"}
              </button>
            </form>
            <p className="border-t border-slate-50 px-4 py-1.5 text-[10px] text-slate-400 dark:border-navy-900">
              AI explanations are study aids — never official RRB answer keys. Always verify against the key; when unsure the tutor will say so. {usage ? `· Today: ${usage.used}/${usage.limit} AI messages` : ""}
            </p>
          </div>

          {/* Sidebar: exam context + history + honesty note */}
          <aside className="space-y-3">
            <div className="card p-4">
              <label className="label" htmlFor="exam">Exam context</label>
              <select id="exam" className="input" value={examCode} onChange={(e) => setExamCode(e.target.value)}>
                <option value="RRB_NTPC_UG">RRB NTPC Undergraduate</option>
                <option value="RRB_TECHNICIAN_III">RRB Technician Grade III</option>
              </select>
              <p className="mt-1.5 text-[10px] text-slate-400">The tutor tailors answers to this exam&apos;s CBT pattern.</p>
            </div>

            <div className="card p-4">
              <p className="label mb-2">What the AI can help with</p>
              <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
                <li>✔ Explain any PYQ step by step (tap “Ask AI” on a question)</li>
                <li>✔ Why your answer was wrong</li>
                <li>✔ Maths formulas with full calculations</li>
                <li>✔ Reasoning shortcuts &amp; coding patterns</li>
                <li>✔ Science concept clarity (NCERT 6–10)</li>
                <li>✔ Generate extra practice questions (labelled AI-made, never PYQs)</li>
                <li>✔ Suggestions on what to revise next</li>
              </ul>
            </div>

            {conversations.length > 0 && (
              <div className="card p-4">
                <div className="mb-2 flex items-center justify-between">
                  <p className="label">Recent chats</p>
                  <button
                    onClick={() => {
                      setConvId(null);
                      setMessages([]);
                    }}
                    className="text-[11px] font-semibold text-sky-600 hover:underline"
                  >
                    + New chat
                  </button>
                </div>
                <ul className="max-h-44 space-y-1 overflow-y-auto">
                  {conversations.slice(0, 8).map((c) => (
                    <li key={c.id}>
                      <button
                        onClick={() => openConversation(c.id)}
                        className="w-full truncate rounded-lg px-2 py-1.5 text-left text-xs text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-navy-800"
                        title={c.title}
                      >
                        💬 {c.title}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-[11px] leading-snug text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200">
              <strong>Honesty policy:</strong> the tutor cites the official answer key when it has one, labels AI-generated practice
              questions as AI-made, says “I don&apos;t know” when the source is missing, and never impersonates RRB.
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}

export default function AiTutorPage() {
  return (
    <Suspense fallback={<div className="flex justify-center py-24 text-slate-400"><Spinner className="h-6 w-6" /></div>}>
      <AiTutorInner />
    </Suspense>
  );
}
