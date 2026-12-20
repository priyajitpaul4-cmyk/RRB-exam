/**
 * Plain-language "how to approach" guides shown on question pages.
 * These are general, well-established strategies and formulas — not
 * fabricated answers and not official RRB material. Students should always
 * verify with the official answer key.
 */
export type ApproachGuide = {
  title: string;
  points: string[];
  formulas?: { name: string; formula: string }[];
};

export const APPROACH: Record<string, ApproachGuide> = {
  mathematics: {
    title: "How to approach Mathematics questions",
    points: [
      "Read the question twice: underline what is asked (value? percentage? ratio?) and note every given number.",
      "Convert everything to one unit (fractions or decimals) before calculating — most errors come from mixed units.",
      "Prefer fractions to decimals for speed; memorise the common percentage ⇄ fraction table (1/2=50%, 1/3≈33.3%, 1/4=25%, 1/5=20%, 1/8=12.5%, 1/9≈11.1%, 1/11≈9.09%).",
      "Eliminate options by estimation first; if two options are close, do the exact calculation.",
      "Check whether −1/3 negative marking makes the question too risky to guess — a 50/50 blind guess loses marks on average.",
    ],
    formulas: [
      { name: "Percentage", formula: "X% of Y = (X × Y) / 100;  change% = (difference / original) × 100" },
      { name: "Successive percentage", formula: "a% then b% → net = a + b + ab/100" },
      { name: "Profit %", formula: "Profit% = (SP − CP)/CP × 100;  SP = CP × (100+P)/100" },
      { name: "Discount", formula: "SP = MP × (100 − D)/100; successive discounts a%, b% → single discount = a+b−ab/100" },
      { name: "Simple Interest", formula: "SI = PRT/100;  Amount = P + SI" },
      { name: "Compound Interest", formula: "A = P(1 + R/100)ⁿ;  CI = A − P" },
      { name: "Time & Work", formula: "If A finishes in n days, 1 day's work = 1/n; combined rates add" },
      { name: "Time, Speed, Distance", formula: "Speed = Distance/Time;  km/h → m/s: × 5/18" },
      { name: "Trains", formula: "Time to cross a pole = length/speed; crossing a platform = (L_train + L_platform)/speed" },
      { name: "Averages", formula: "Average = Sum of values / Number of values" },
      { name: "Ratio", formula: "If a:b = c:d then ad = bc (componendo-dividendo for chains)" },
      { name: "HCF/LCM", formula: "HCF × LCM = product of the two numbers" },
    ],
  },
  reasoning: {
    title: "How to approach Reasoning questions",
    points: [
      "Identify the question type first (series? coding? syllogism? blood relations?) — each type has a fixed playbook.",
      "Series: write the differences between consecutive terms; check ×2/÷2 patterns, squares/cubes, alternating sequences.",
      "Coding–decoding: map a few letters position by position (A=1 … Z=26) and test the pattern on the whole word before answering.",
      "Syllogism: draw quick Venn circles — 'all' = subset, 'some' = overlap; only the option true in every drawing is correct.",
      "Blood relations: convert to a family-tree diagram using standard gender letters; read 'my father's brother's son' as brother/cousin per gender.",
      "Direction sense: draw North/South/East/West arrows and track displacements; shadow questions depend on the sun position (morning/evening).",
    ],
    formulas: [
      { name: "Alphabet positions", formula: "A=1, B=2 … Z=26 (and reverse: Z=1 … A=26). Mirror letter of nth = 27 − n" },
      { name: "Odd-one-out", formula: "Find the attribute shared by 3 of the 4 options (meaning, position, shape, number property)" },
      { name: "Seating", formula: "Fix one person as a reference; place others relative to them; verify circular order anti-clockwise" },
      { name: "Clock angles", formula: "Angle between hands = |30H − 5.5M| minutes" },
    ],
  },
  science: {
    title: "How to approach General Science questions",
    points: [
      "Class-10 NCERT is the reference — if a concept appears unfamiliar, picture the textbook chapter heading it came from.",
      "Physics: units, formulas, 'which quantity is measured by…' and safety devices (fuse, earthing) are favourite RRB themes.",
      "Chemistry: learn pH scale anchors (acid < 7, neutral = 7, base > 7), common salts, alloys and their compositions.",
      "Biology: human body systems (digestive, circulatory, respiratory, nervous), diseases ↔ pathogens ↔ vectors.",
      "When two options look right, prefer the more precise/scientific term over the colloquial one.",
    ],
    formulas: [
      { name: "Ohm's law", formula: "V = IR; power P = VI = I²R" },
      { name: "Speed of light", formula: "≈ 3 × 10⁸ m/s in vacuum; sound ≈ 343 m/s in air" },
      { name: "pH scale", formula: "0–6 acids · 7 neutral · 8–14 bases; each step = 10× concentration change" },
      { name: "Photosynthesis", formula: "6CO₂ + 6H₂O → C₆H₁₂O₆ + 6O₂ (in chlorophyll, sunlight)" },
    ],
  },
  awareness: {
    title: "How to approach General Awareness questions",
    points: [
      "Split your preparation: static GK (history, geography, polity, railways) + current affairs (last 12–18 months).",
      "For current affairs: national sports honours, railway news, budgets, government schemes — these repeat across shifts.",
      "Eliminate by category: if the question is about a launch/award/scheme, the answer is usually from recent years; ancient-history facts are exact, never approximate.",
      "When unsure between two options, choose the one tied to India/railways — RRB papers are deliberately India-centric.",
      "Don't guess blindly: with −1/3 marking, an unattempted question is better than a coin-flip guess.",
    ],
  },
  general: {
    title: "How to approach this question",
    points: [
      "Read the full question and all four options before selecting anything.",
      "Eliminate the obviously wrong options first — most 4-option questions reduce to 2 real contenders.",
      "Watch for absolute words like 'always', 'never', 'only' — they make a statement false more often than not.",
      "If two answers both seem right, pick the one that directly answers what is asked.",
      "Remember: unattempted scores 0, a wrong answer scores −1/3 — a wild guess costs more than it returns.",
    ],
  },
};

export function approachFor(subjectKey: string | null | undefined): ApproachGuide {
  return APPROACH[subjectKey ?? "general"] ?? APPROACH.general;
}
