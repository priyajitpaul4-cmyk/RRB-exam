import React from "react";

export type QOptionMap = Record<string, { text: string; figures?: string[] }>;
export type QFigures = { question?: string[]; options?: Record<string, string[]> };

export type OptionState = "correct" | "wrong" | "selected" | "muted" | undefined;

function Figure({ name, alt }: { name: string; alt: string }) {
  if (!name) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`/api/figures/${encodeURIComponent(name)}`}
      alt={alt}
      loading="lazy"
      className="mx-auto my-2 max-h-40 rounded border border-slate-200 bg-white p-1 dark:border-navy-700 dark:bg-white"
    />
  );
}

export default function QuestionBody({
  text,
  options,
  figures,
  value,
  onChange,
  optionState,
  compact,
}: {
  text: string;
  options: QOptionMap;
  figures?: QFigures | null;
  value?: string | null;
  onChange?: (letter: string) => void;
  optionState?: (letter: string) => OptionState;
  compact?: boolean;
}) {
  const letters = ["A", "B", "C", "D"].filter((l) => l in options);
  return (
    <div>
      <p className="q-text whitespace-pre-wrap">{text}</p>
      {(figures?.question || []).map((f) => (
        <Figure key={f} name={f} alt="Question figure" />
      ))}
      <div className={`mt-4 grid gap-2 ${compact ? "sm:grid-cols-2" : ""}`}>
        {letters.map((l) => {
          const st = optionState?.(l);
          const selected = value === l;
          const base =
            "flex min-h-[52px] w-full items-start gap-3 rounded-xl border px-3.5 py-2.5 text-left transition focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500";
          const skin =
            st === "correct"
              ? "border-emerald-400 bg-emerald-50 dark:border-emerald-500/50 dark:bg-emerald-500/10"
              : st === "wrong"
                ? "border-rose-400 bg-rose-50 dark:border-rose-500/50 dark:bg-rose-500/10"
                : selected
                  ? "border-sky-400 bg-sky-50 dark:border-sky-500/60 dark:bg-sky-500/10"
                  : "border-slate-200 bg-white hover:border-sky-300 hover:bg-sky-50/50 dark:border-navy-700 dark:bg-navy-900 dark:hover:border-sky-600";
          const Tag = onChange ? "button" : "div";
          return (
            <Tag
              key={l}
              type={onChange ? "button" : undefined}
              aria-pressed={onChange ? selected : undefined}
              aria-label={`Option ${l}`}
              onClick={onChange ? () => onChange(l) : undefined}
              className={`${base} ${skin} ${st === "muted" ? "opacity-50" : ""} ${
                selected ? "ring-2 ring-sky-400/50" : ""
              }`}
            >
              <span
                className={`flex h-7 w-7 flex-none select-none items-center justify-center rounded-full text-sm font-bold ${
                  st === "correct"
                    ? "bg-emerald-500 text-white"
                    : st === "wrong"
                      ? "bg-rose-500 text-white"
                      : selected
                        ? "bg-sky-500 text-white"
                        : "bg-slate-100 text-slate-600 dark:bg-navy-800 dark:text-slate-300"
                }`}
              >
                {st === "correct" ? "✓" : st === "wrong" ? "✕" : l}
              </span>
              <span className="q-option flex-1 text-slate-700 dark:text-slate-200">
                {options[l]?.text || ""}
                {(options[l]?.figures || []).map((f) => (
                  <Figure key={f} name={f} alt={`Option ${l} figure`} />
                ))}
              </span>
            </Tag>
          );
        })}
      </div>
    </div>
  );
}
