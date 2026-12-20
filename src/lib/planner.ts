import { EXAMS } from "./syllabus";

/** Suggested starter plans per preparation level — used by "Give me a starter plan". */
export function suggestedPlan(level: string | null, targetExam: string | null): { title: string; subject: string | null }[] {
  const exam = targetExam && EXAMS[targetExam] ? EXAMS[targetExam].shortName : null;
  if (level === "intermediate") {
    return [
      { title: "40 PYQs in your target exam — mixed practice", subject: null },
      { title: "One 25-question sectional mock (weakest subject)", subject: null },
      { title: "Clear every question due in Smart Revision", subject: null },
      { title: "Review your Mistake Book and mark 5 as resolved", subject: null },
    ];
  }
  if (level === "advanced") {
    return [
      { title: "One full-length mock in official pattern (90 min)", subject: null },
      { title: "Analyse yesterday's mock — every wrong answer", subject: null },
      { title: "30 PYQs from your weakest chapter", subject: null },
      { title: "Complete the Daily Challenge (10 questions)", subject: null },
      { title: "Write tomorrow's task list before sleeping", subject: null },
    ];
  }
  // beginner (and default)
  return [
    { title: exam ? `Read the ${exam} exam pattern on the Exams & Syllabus page` : "Read the exam pattern on the Exams & Syllabus page", subject: null },
    { title: "Pick ONE subject and read its syllabus chapters", subject: null },
    { title: "Solve 10 PYQs of that subject in Practice PYQs", subject: null },
    { title: "Note down the 3 hardest questions to revise tomorrow", subject: null },
  ];
}

