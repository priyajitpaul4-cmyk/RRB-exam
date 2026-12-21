"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { computeMarks } from "@/lib/calculator";

type ExamKey = "RRB_TECHNICIAN_III" | "RRB_NTPC_UG_CBT1" | "RRB_NTPC_UG_CBT2" | "custom";

const EXAM_PRESETS: Record<Exclude<ExamKey, "custom">, { label: string; total: number; correct: number; negative: number; note: string }> = {
  RRB_TECHNICIAN_III: { label: "RRB Technician Grade III (CBT)", total: 100, correct: 1, negative: 1 / 3, note: "100 questions · 90 min · +1 / −1/3" },
  RRB_NTPC_UG_CBT1: { label: "RRB NTPC UG — CBT-1", total: 100, correct: 1, negative: 1 / 3, note: "100 questions · 90 min · +1 / −1/3" },
  RRB_NTPC_UG_CBT2: { label: "RRB NTPC UG — CBT-2", total: 120, correct: 1, negative: 1 / 3, note: "120 questions · 90 min · +1 / −1/3" },
};

function fmt(n: number) {
  return Math.round(n * 100) / 100;
}

/** Score ring: final score as a share of the maximum attainable. */
function ScoreRing({ score, max }: { score: number; max: number }) {
  const pct = max > 0 ? Math.max(0, Math.min(100, (score / max) * 100)) : 0;
  const r = 34;
  const c = 2 * Math.PI * r;
  const off = c - (pct / 100) * c;
  return (
    <svg width="84" height="84" viewBox="0 0 84 84" className="flex-none" role="img" aria-label={`Score ${fmt(score)}`}>
      <circle cx="42" cy="42" r={r} fill="none" strokeWidth="8" className="stroke-sky-100 dark:stroke-navy-800" />
      <circle
        cx="42"
        cy="42"
        r={r}
        fill="none"
        strokeWidth="8"
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={off}
        className="stroke-sky-500 transition-all duration-500"
        transform="rotate(-90 42 42)"
      />
      <text x="42" y="47" textAnchor="middle" className="tnum fill-sky-700 text-[15px] font-black dark:fill-sky-300">
        {Math.round(pct)}%
      </text>
    </svg>
  );
}



export default function CalculatorPage() {
  const [exam, setExam] = useState<ExamKey>("RRB_TECHNICIAN_III");
  const [total, setTotal] = useState(100);
  const [correct, setCorrect] = useState(0);
  const [incorrect, setIncorrect] = useState(0);
  const [unattempted, setUnattempted] = useState(100);
  const [marksCorrect, setMarksCorrect] = useState(1);
  const [marksNegative, setMarksNegative] = useState(1 / 3);
  const [target, setTarget] = useState("");

  function applyPreset(key: ExamKey) {
    setExam(key);
    if (key !== "custom") {
      const p = EXAM_PRESETS[key];
      setTotal(p.total);
      setMarksCorrect(p.correct);
      setMarksNegative(p.negative);
      // keep attempted split proportionally if already entered, else reset unattempted
      setUnattempted((prev) => Math.max(0, p.total - correct - incorrect));
    }
  }

  function reset() {
    setCorrect(0);
    setIncorrect(0);
    setUnattempted(total);
  }

  // Keep the four counts mutually consistent: editing any one of
  // total / unattempted re-derives the other from correct + incorrect.
  function changeTotal(v: number) {
    const t = Math.max(0, Math.round(v) || 0);
    setTotal(t);
    setUnattempted(Math.max(0, t - correct - incorrect));
  }
  function changeUnattempted(v: number) {
    const u = Math.max(0, Math.round(v) || 0);
    setUnattempted(u);
    setTotal(correct + incorrect + u);
  }
  function changeCorrect(v: number) {
    const c = Math.max(0, Math.round(v) || 0);
    setCorrect(c);
    setUnattempted(Math.max(0, total - c - incorrect));
  }
  function changeIncorrect(v: number) {
    const i = Math.max(0, Math.round(v) || 0);
    setIncorrect(i);
    setUnattempted(Math.max(0, total - correct - i));
  }

  const calc = useMemo(
    () => computeMarks({ total, correct, incorrect, unattempted, marksCorrect, marksNegative }),
    [total, correct, incorrect, unattempted, marksCorrect, marksNegative]
  );
  const validation = calc.errors;
  const attempted = calc.attempted;
  const derivedUnattempted = calc.unattempted;
  const effectiveUnattempted = derivedUnattempted;
  const { totalMarks, negativeMarks, finalScore, accuracy, attemptPct, correctPct, incorrectPct, unattemptedPct } = calc;

  const hasResult = attempted > 0 && validation.length === 0;

  // "How many correct to reach X marks" — keeps the wrong-answer count fixed.
  const targetHint = useMemo(() => {
    const t = Number(target);
    if (!Number.isFinite(t) || t <= 0 || marksCorrect <= 0) return null;
    const needed = Math.ceil((t + incorrect * marksNegative) / marksCorrect - 1e-9);
    const maxCorrect = Math.max(0, total - incorrect);
    const reachable = needed <= maxCorrect;
    return { target: t, correct: Math.max(0, needed), incorrect, reachable };
  }, [target, incorrect, marksNegative, marksCorrect, total]);

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <p className="eyebrow">Section 03</p>
        <h1 className="mt-1 text-2xl font-black tracking-tight text-navy-800 dark:text-slate-100">Marks Calculator</h1>
        <p className="mt-1 max-w-2xl text-sm text-slate-500 dark:text-slate-400">
          Enter your answers and see your score instantly. Defaults follow the verified RRB marking scheme (+1 / −1/3) —
          customise if needed.
        </p>
      </div>

      {/* Exam presets */}
      <div className="card p-5">
        <p className="label">Select examination (loads verified defaults)</p>
        <div className="mt-2 grid gap-2 sm:grid-cols-3">
          {(Object.entries(EXAM_PRESETS) as [Exclude<ExamKey, "custom">, (typeof EXAM_PRESETS)[Exclude<ExamKey, "custom">]][]).map(([key, p]) => (
            <button
              key={key}
              onClick={() => applyPreset(key)}
              aria-pressed={exam === key}
              className={`rounded-xl border p-3 text-left transition ${
                exam === key
                  ? "border-sky-500 bg-sky-50 ring-2 ring-sky-400/40 dark:bg-sky-500/10"
                  : "border-slate-200 bg-white hover:border-sky-300 dark:border-navy-700 dark:bg-navy-900"
              }`}
            >
              <span className="block text-sm font-bold text-slate-800 dark:text-slate-100">{exam === key ? "✓ " : ""}{p.label}</span>
              <span className="mt-0.5 block text-[11px] text-slate-400">{p.note}</span>
            </button>
          ))}
        </div>
        <button
          onClick={() => applyPreset("custom")}
          aria-pressed={exam === "custom"}
          className={`mt-2 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
            exam === "custom" ? "bg-navy-800 text-white dark:bg-sky-500" : "bg-slate-100 text-slate-600 dark:bg-navy-900 dark:text-slate-300"
          }`}
        >
          Custom marking scheme
        </button>
        <p className="mt-3 text-[11px] leading-relaxed text-slate-400">
          Both RRB Technician Grade III and RRB NTPC UG use <b>+1 mark per correct answer</b> and <b>−1/3 mark per wrong answer</b>; unattempted questions score 0.
          Scores are normalised across shifts. This calculator does not predict cut-offs.
        </p>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        {/* Inputs */}
        <div className="card space-y-4 p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-slate-800 dark:text-slate-100">Your answers</h2>
            <button onClick={reset} className="btn-secondary text-xs">↺ Reset</button>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label" htmlFor="total">Total questions</label>
              <input id="total" type="number" min={1} max={500} className="input" value={total} onChange={(e) => changeTotal(Number(e.target.value))} />
            </div>
            <div>
              <label className="label" htmlFor="unattempted">Unattempted</label>
              <input id="unattempted" type="number" min={0} max={500} className="input" value={effectiveUnattempted} onChange={(e) => changeUnattempted(Number(e.target.value))} />
              <p className="mt-1 text-[11px] text-slate-400">Editing this adjusts the total</p>
            </div>
            <div>
              <label className="label" htmlFor="correct">Correct answers</label>
              <input id="correct" type="number" min={0} max={500} className="input" value={correct} onChange={(e) => changeCorrect(Number(e.target.value))} />
            </div>
            <div>
              <label className="label" htmlFor="incorrect">Incorrect answers</label>
              <input id="incorrect" type="number" min={0} max={500} className="input" value={incorrect} onChange={(e) => changeIncorrect(Number(e.target.value))} />
            </div>
            <div>
              <label className="label" htmlFor="marksCorrect">Marks per correct</label>
              <input id="marksCorrect" type="number" min={0.1} step={0.1} className="input" value={marksCorrect} onChange={(e) => setMarksCorrect(Number(e.target.value))} />
            </div>
            <div>
              <label className="label" htmlFor="marksNegative">Negative per wrong</label>
              <input id="marksNegative" type="number" min={0} step={0.01} className="input" value={marksNegative} onChange={(e) => setMarksNegative(Number(e.target.value))} />
              <p className="mt-1 text-[11px] text-slate-400">RRB default: 0.33 (1/3)</p>
            </div>
          </div>

          {validation.length > 0 && (
            <div className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">
              <ul className="list-inside list-disc space-y-0.5">
                {validation.map((v, i) => <li key={i}>{v}</li>)}
              </ul>
            </div>
          )}

          <div className="rounded-xl bg-slate-50 p-3 text-xs leading-relaxed text-slate-500 dark:bg-navy-900 dark:text-slate-400">
            <b className="text-slate-700 dark:text-slate-200">How it works:</b> Final score = (Correct × Marks per correct) − (Incorrect × Negative marks).
            Unattempted questions add nothing and cost nothing. Accuracy = Correct ÷ Attempted.
          </div>
        </div>

        {/* Results */}
        <div className="space-y-4">
          <div className="card p-5">
            <h2 className="font-bold text-slate-800 dark:text-slate-100">Your result</h2>
            {!hasResult ? (
              <p className="mt-3 text-sm text-slate-400">
                {validation.length > 0 ? "Fix the highlighted inputs above to see your score." : "Enter at least one attempted question to see your score."}
              </p>
            ) : (
              <>
                {/* Score hero */}
                <div className="mt-4 flex items-center gap-5 rounded-2xl bg-gradient-to-br from-sky-50 to-white p-5 dark:from-sky-500/10 dark:to-surface-dark">
                  <ScoreRing score={finalScore} max={Math.max(0, total * marksCorrect)} />
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold uppercase tracking-widest text-sky-600 dark:text-sky-400">
                      Final score
                    </p>
                    <p className="tnum mt-1 text-4xl font-black tracking-tight text-navy-800 dark:text-slate-100">
                      {fmt(finalScore)}
                    </p>
                    <p className="tnum mt-1 text-xs text-slate-500 dark:text-slate-400">
                      {fmt(totalMarks)} earned · −{fmt(negativeMarks)} negative · {attempted}/{total} attempted
                    </p>
                  </div>
                </div>

                <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div className="stat-tile">
                    <div className="tnum text-xl font-black text-emerald-600 dark:text-emerald-400">{fmt(accuracy)}%</div>
                    <div className="mt-0.5 text-[11px] text-slate-400">Accuracy</div>
                  </div>
                  <div className="stat-tile">
                    <div className="tnum text-xl font-black text-navy-700 dark:text-sky-300">{fmt(attemptPct)}%</div>
                    <div className="mt-0.5 text-[11px] text-slate-400">Attempt %</div>
                  </div>
                  <div className="stat-tile">
                    <div className="tnum text-xl font-black text-navy-700 dark:text-sky-300">{fmt(correctPct)}%</div>
                    <div className="mt-0.5 text-[11px] text-slate-400">Correct %</div>
                  </div>
                  <div className="stat-tile">
                    <div className="tnum text-xl font-black text-rose-600 dark:text-rose-400">{fmt(incorrectPct)}%</div>
                    <div className="mt-0.5 text-[11px] text-slate-400">Incorrect %</div>
                  </div>
                </div>

                {/* Visual breakdown */}
                <div className="mt-5">
                  <p className="label">Answer breakdown</p>
                  <div className="mt-2 flex h-4 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-navy-800" role="img" aria-label={`Correct ${fmt(correctPct)}%, incorrect ${fmt(incorrectPct)}%, unattempted ${fmt(unattemptedPct)}%`}>
                    <div className="bg-emerald-500" style={{ width: `${correctPct}%` }} />
                    <div className="bg-rose-500" style={{ width: `${incorrectPct}%` }} />
                    <div className="bg-slate-300 dark:bg-navy-700" style={{ width: `${unattemptedPct}%` }} />
                  </div>
                  <div className="mt-2 flex flex-wrap gap-3 text-[11px] text-slate-500 dark:text-slate-400">
                    <span><span className="mr-1 inline-block h-2 w-2 rounded-full bg-emerald-500" />Correct {correct} ({fmt(correctPct)}%)</span>
                    <span><span className="mr-1 inline-block h-2 w-2 rounded-full bg-rose-500" />Incorrect {incorrect} ({fmt(incorrectPct)}%)</span>
                    <span><span className="mr-1 inline-block h-2 w-2 rounded-full bg-slate-300 dark:bg-navy-700" />Unattempted {derivedUnattempted} ({fmt(unattemptedPct)}%)</span>
                  </div>
                </div>

                <div className="mt-4 grid gap-2 text-xs text-slate-500 dark:text-slate-400 sm:grid-cols-3">
                  <div className="rounded-lg bg-slate-50 p-2.5 dark:bg-navy-900">Correct %: <b className="text-slate-700 dark:text-slate-200">{fmt(correctPct)}%</b></div>
                  <div className="rounded-lg bg-slate-50 p-2.5 dark:bg-navy-900">Incorrect %: <b className="text-slate-700 dark:text-slate-200">{fmt(incorrectPct)}%</b></div>
                  <div className="rounded-lg bg-slate-50 p-2.5 dark:bg-navy-900">Unattempted %: <b className="text-slate-700 dark:text-slate-200">{fmt(unattemptedPct)}%</b></div>
                </div>
              </>
            )}
          </div>

          <div className="card p-5">
            <label className="label" htmlFor="target-marks">Target helper — how many correct to reach a score?</label>
            <div className="flex flex-wrap items-center gap-2">
              <input
                id="target-marks"
                type="number"
                min={0}
                step={0.5}
                className="input !w-36"
                placeholder="e.g. 80"
                value={target}
                onChange={(e) => setTarget(e.target.value)}
              />
              <span className="text-sm text-slate-500 dark:text-slate-400">
                {targetHint
                  ? targetHint.reachable
                    ? `You need at least ${targetHint.correct} correct (with ${targetHint.incorrect} wrong) to reach ${fmt(targetHint.target)} marks.`
                    : `${fmt(targetHint.target)} marks is not reachable with ${total - incorrect} available correct slots — lower the target or reduce wrong answers.`
                  : "Enter a target score and we will tell you the minimum correct answers."}
              </span>
            </div>

            <h3 className="mt-5 font-bold text-slate-800 dark:text-slate-100">What this means</h3>
            <ul className="mt-2 list-inside list-disc space-y-1 text-sm text-slate-500 dark:text-slate-400">
              <li>With −1/3 marking, guessing randomly between 4 options loses marks on average — skip what you don&apos;t know.</li>
              <li>Accuracy matters more than attempts: 70 correct + 10 wrong beats 80 correct + 40 wrong.</li>
              <li>Use the <Link href="/exam-pattern" className="font-semibold text-sky-600 hover:underline">exam pattern</Link> to see how many marks each subject carries.</li>
              <li>Want to test yourself? <Link href="/practice" className="font-semibold text-sky-600 hover:underline">Practise real PYQs</Link> or take a <Link href="/mock" className="font-semibold text-sky-600 hover:underline">mock test</Link>.</li>
            </ul>
            <p className="mt-3 text-[11px] text-slate-400">This calculator uses only the marking scheme above. It does not estimate cut-offs or selection chances.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
