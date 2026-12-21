import { redirect } from "next/navigation";

export const metadata = {
  title: "AI Agent",
  description: "AI study assistant for RRB Technician Grade III and NTPC UG — step-by-step explanations, PYQ solutions and beginner-friendly doubts.",
};

/**
 * The AI Agent section lives at /ai-tutor (which carries deep links from every
 * question, e.g. /ai-tutor?questionId=…). This route is a friendly alias that
 * forwards the full query string so both URLs work.
 */
export default async function AiAgentAlias({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(sp)) {
    if (typeof v === "string") qs.set(k, v);
    else if (Array.isArray(v)) v.forEach((x) => qs.append(k, x));
  }
  const q = qs.toString();
  redirect(q ? `/ai-tutor?${q}` : "/ai-tutor");
}
