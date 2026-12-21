/**
 * Marks calculation for the RRB marking scheme (+1 per correct, −1/3 per wrong).
 * Pure functions so the UI and the tests share exactly one implementation.
 */

export interface CalcInput {
  total: number;
  correct: number;
  incorrect: number;
  unattempted: number;
  marksCorrect: number;
  marksNegative: number;
}

export interface CalcResult {
  attempted: number;
  unattempted: number;
  totalMarks: number;
  negativeMarks: number;
  finalScore: number;
  accuracy: number;
  attemptPct: number;
  correctPct: number;
  incorrectPct: number;
  unattemptedPct: number;
  errors: string[];
}

export const RRB_MARKING = { correct: 1, negative: 1 / 3 } as const;

export const EXAM_PRESETS: { code: string; label: string; total: number; durationMin: number; negativeMark: string }[] = [
  { code: "RRB_TECHNICIAN_III", label: "RRB Technician Grade III (CBT)", total: 100, durationMin: 90, negativeMark: "1/3" },
  { code: "RRB_NTPC_UG_CBT1", label: "RRB NTPC UG — CBT-1", total: 100, durationMin: 90, negativeMark: "1/3" },
  { code: "RRB_NTPC_UG_CBT2", label: "RRB NTPC UG — CBT-2", total: 120, durationMin: 90, negativeMark: "1/3" },
];

function round(n: number, dp = 2): number {
  const f = 10 ** dp;
  return Math.round(n * f) / f;
}

export function computeMarks(input: CalcInput): CalcResult {
  const total = Math.max(0, Math.round(input.total) || 0);
  const correct = Math.max(0, Math.round(input.correct) || 0);
  const incorrect = Math.max(0, Math.round(input.incorrect) || 0);
  const marksCorrect = Number(input.marksCorrect) || 0;
  const marksNegative = Math.max(0, Number(input.marksNegative) || 0);

  const attempted = correct + incorrect;
  const unattempted = Math.max(0, total - attempted);

  const totalMarks = correct * marksCorrect;
  const negativeMarks = incorrect * marksNegative;
  const finalScore = totalMarks - negativeMarks;

  const errors: string[] = [];
  if (total <= 0) errors.push("Total questions must be greater than 0.");
  if (attempted > total) errors.push(`Correct + Incorrect (${attempted}) cannot exceed Total questions (${total}).`);
  if (marksCorrect <= 0) errors.push("Marks for each correct answer must be greater than 0.");
  if (input.marksNegative < 0) errors.push("Negative marks cannot be negative.");

  return {
    attempted,
    unattempted,
    totalMarks: round(totalMarks),
    negativeMarks: round(negativeMarks),
    finalScore: round(finalScore),
    accuracy: attempted > 0 ? round((correct / attempted) * 100, 1) : 0,
    attemptPct: total > 0 ? round((attempted / total) * 100, 1) : 0,
    correctPct: total > 0 ? round((correct / total) * 100, 1) : 0,
    incorrectPct: total > 0 ? round((incorrect / total) * 100, 1) : 0,
    unattemptedPct: total > 0 ? round((unattempted / total) * 100, 1) : 0,
    errors,
  };
}
