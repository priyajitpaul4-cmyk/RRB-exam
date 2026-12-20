/**
 * Privacy-friendly display names for public leaderboards.
 * "Priya Kumari" → "Priya K." — never exposes full names or emails.
 */
export function anonymizeName(name: string | null | undefined, fallback = "Aspirant"): string {
  const raw = (name || "").trim();
  if (!raw) return fallback;
  const parts = raw.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 30);
  const first = parts[0].slice(0, 30);
  const lastInitial = parts[parts.length - 1][0]?.toUpperCase() ?? "";
  return lastInitial ? `${first} ${lastInitial}.` : first;
}
