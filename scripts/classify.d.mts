export function classify(
  section: string | null | undefined,
  text: string
): { chapter: string | null; topic: string | null; source: string };
export function estimateDifficulty(
  text: string,
  options: Record<string, { text?: string } | null> | null | undefined
): "easy" | "moderate" | "difficult";
