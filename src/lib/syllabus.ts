/**
 * Official exam patterns & complete syllabi for RailPrep Nexus.
 *
 * Sources are cited on every block. Patterns were cross-checked against:
 *  - RRB Technician Grade III: CEN 02/2025 (single-stage CBT) and the
 *    distribution empirically confirmed by the uploaded official answer keys
 *    (9 shifts, 100 questions each: 25/25/40/10).
 *  - RRB NTPC Undergraduate: CEN 07/2025 (CBT-1 held 7–9 May & 13–20 June
 *    2026 — exactly the dates present in the uploaded answer keys) and
 *    CEN 07/2026 for the next cycle.
 */

export type Topic = { name: string; topics: string[] };
export type SyllabusSection = {
  key: string;
  title: string;
  chapters: Topic[];
  guidance: string;
};
export type ExamPatternStage = {
  key: string;
  title: string;
  durationMin: number;
  questions: number;
  marks: number;
  negativeMark: number;
  sections: { name: string; questions: number; marks: number }[];
  notes: string[];
};
export type ExamInfo = {
  code: string;
  name: string;
  shortName: string;
  tagline: string;
  notification: string;
  stages: ExamPatternStage[];
  qualifying: { category: string; pct: number }[];
  syllabus: SyllabusSection[];
  sources: { label: string; url: string }[];
  empirical: string;
  statusNote: string;
};

export const EXAMS: Record<string, ExamInfo> = {
  RRB_TECHNICIAN_III: {
    code: "RRB_TECHNICIAN_III",
    name: "RRB Technician Grade III",
    shortName: "Technician Grade III",
    tagline: "Pay Level-2 technical posts · CEN 02/2025 · Single-stage CBT",
    notification: "CEN 02/2025 (released June–July 2025)",
    stages: [
      {
        key: "cbt",
        title: "Computer Based Test (CBT) — single stage",
        durationMin: 90,
        questions: 100,
        marks: 100,
        negativeMark: 1 / 3,
        sections: [
          { name: "Mathematics", questions: 25, marks: 25 },
          { name: "General Intelligence and Reasoning", questions: 25, marks: 25 },
          { name: "General Science", questions: 40, marks: 40 },
          { name: "General Awareness", questions: 10, marks: 10 },
        ],
        notes: [
          "Objective type, multiple choice; one mark per correct answer.",
          "Negative marking of 1/3 mark for every wrong answer; unattempted questions cost nothing.",
          "Marks are normalised across shifts held on different dates.",
          "Qualifying percentages: UR/EWS 40%, OBC(NCL) 30%, SC 30%, ST 25% (2% relaxation for PwBD where applicable).",
          "Section-wise distribution is indicative and may vary slightly in the actual paper.",
          "CBT marks are used for shortlisting to Document Verification, followed by Medical Examination.",
        ],
      },
    ],
    qualifying: [
      { category: "UR / EWS", pct: 40 },
      { category: "OBC (Non-Creamy Layer)", pct: 30 },
      { category: "SC", pct: 30 },
      { category: "ST", pct: 25 },
    ],
    syllabus: [
      {
        key: "mathematics",
        title: "Mathematics",
        guidance:
          "25 questions · 25 marks. Arithmetic dominates — master percentage, profit & loss, time & work and interest first, then move to algebra/geometry/mensuration. Aim for 20+ seconds per question through shortcut methods.",
        chapters: [
          {
            name: "Number System & Simplification",
            topics: ["Number system", "BODMAS", "Decimals", "Fractions", "LCM & HCF", "Square root", "Simplification"],
          },
          {
            name: "Ratio & Proportion",
            topics: ["Ratio", "Proportion", "Componendo & dividendo", "Partnership"],
          },
          { name: "Percentage", topics: ["Percentage conversion", "Successive percentage", "Population problems"] },
          {
            name: "Profit, Loss & Discount",
            topics: ["Cost price / selling price", "Discount", "Marked price", "Successive discounts"],
          },
          {
            name: "Interest",
            topics: ["Simple interest", "Compound interest", "Installments", "Depreciation & appreciation"],
          },
          {
            name: "Time & Work, Pipes & Cisterns",
            topics: ["Work efficiency", "Wages", "Pipes & cisterns", "Chain rule"],
          },
          {
            name: "Time, Speed & Distance",
            topics: ["Average speed", "Trains & platforms", "Boats & streams", "Relative speed", "Circular motion"],
          },
          { name: "Algebra", topics: ["Polynomials", "Identities", "Linear equations", "Rational expressions"] },
          { name: "Geometry", topics: ["Lines & angles", "Triangles", "Circles", "Quadrilaterals", "Coordinate basics"] },
          {
            name: "Trigonometry",
            topics: ["Trigonometric ratios", "Identities", "Heights & distances"],
          },
          {
            name: "Mensuration",
            topics: ["2D: triangle, rectangle, circle, trapezium", "3D: cube, cuboid, cylinder, cone, sphere", "Volume, surface area, capacity"],
          },
          { name: "Elementary Statistics", topics: ["Mean", "Median", "Mode", "Data interpretation basics"] },
          { name: "Age Calculations", topics: ["Present age", "Future/past age ratios"] },
          { name: "Calendar & Clock", topics: ["Odd days", "Calendar puzzles", "Clock angles"] },
        ],
      },
      {
        key: "reasoning",
        title: "General Intelligence and Reasoning",
        guidance:
          "25 questions · 25 marks. Non-verbal and verbal reasoning both appear. Practice series, coding-decoding and syllogism daily — they are the highest-yield topics in RRB papers.",
        chapters: [
          { name: "Analogies", topics: ["Word analogies", "Number analogies", "Figure analogies"] },
          {
            name: "Series",
            topics: ["Alphabet series", "Number series", "Missing term", "Mixed series"],
          },
          { name: "Coding–Decoding", topics: ["Letter coding", "Number coding", "Matrix coding", "Direction coding"] },
          { name: "Mathematical Operations", topics: ["Operator substitution", "Balancing equations", "Puzzle arithmetic"] },
          { name: "Blood Relations", topics: ["Family trees", "Coded relations"] },
          { name: "Syllogism", topics: ["Venn-based syllogism", "Possibility cases"] },
          { name: "Order & Ranking / Jumbling", topics: ["Ranking", "Sequencing", "Arrangement puzzles"] },
          { name: "Venn Diagrams", topics: ["Logical Venn", "Diagrammatic Venn"] },
          {
            name: "Data Interpretation & Sufficiency",
            topics: ["Tables", "Bar & line graphs", "Data sufficiency"],
          },
          {
            name: "Conclusions & Decision Making",
            topics: ["Statement–conclusion", "Statement–assumption", "Course of action", "Inference"],
          },
          { name: "Similarities & Differences", topics: ["Odd one out", "Classification"] },
          { name: "Analytical Reasoning", topics: ["Seating arrangements", "Puzzles", "Scheduling"] },
          { name: "Classification", topics: ["Odd one out (words/numbers/figures)"] },
          { name: "Directions", topics: ["Distance & direction sense", "Shadow-based questions"] },
          { name: "Statement – Arguments & Assumptions", topics: ["Strong/weak arguments", "Implicit assumptions"] },
          { name: "Non-verbal Reasoning", topics: ["Figure series", "Mirror & water images", "Paper folding", "Dice"] },
        ],
      },
      {
        key: "general_science",
        title: "General Science",
        guidance:
          "40 questions · 40 marks — the single biggest section. Syllabus is Class-10 standard Physics, Chemistry and Life Sciences. NCERT Class 6–10 science is the core resource; focus on conceptual clarity over facts.",
        chapters: [
          {
            name: "Physics",
            topics: [
              "Units & measurements", "Motion & laws of motion", "Force & gravitation", "Work, power & energy",
              "Heat & temperature", "Light & sound", "Electricity & circuits", "Magnetism",
              "Modern physics basics", "Simple machines & levers",
            ],
          },
          {
            name: "Chemistry",
            topics: [
              "Matter & its properties", "Atomic structure", "Periodic classification", "Acids, bases & salts",
              "Metals & non-metals", "Carbon compounds", "Chemical reactions", "Everyday chemistry",
            ],
          },
          {
            name: "Life Sciences",
            topics: [
              "Cell & tissues", "Nutrition & digestion", "Respiration & circulation", "Excretion",
              "Nervous system", "Reproduction", "Heredity & evolution", "Plants & photosynthesis",
              "Diseases & hygiene", "Environment & ecosystems",
            ],
          },
        ],
      },
      {
        key: "general_awareness",
        title: "General Awareness",
        guidance:
          "10 questions · 10 marks. Mix of current affairs and static GK. Keep a dated current-affairs notebook and revise railways-related news, sports honours and government schemes weekly.",
        chapters: [
          { name: "Current Events", topics: ["National & international current affairs", "Science & technology news", "Railway news"] },
          { name: "History & Freedom Struggle", topics: ["Ancient & medieval India", "Modern India", "Freedom movement"] },
          { name: "Geography", topics: ["Indian geography", "World geography", "Physical features & climate"] },
          { name: "Polity & Governance", topics: ["Constitution", "Political system", "Governance & schemes"] },
          { name: "Economy", topics: ["Indian economy", "Budget & banking basics", "Public sector"] },
          { name: "Science & Technology", topics: ["Space & nuclear programmes", "Inventions & discoveries"] },
          { name: "Sports", topics: ["Major tournaments", "Awards & honours", "Personalities"] },
          { name: "Art, Culture & Literature", topics: ["Dance & music", "Festivals", "Indian literature"] },
          { name: "Places & Monuments", topics: ["Heritage sites", "National parks & sanctuaries"] },
          { name: "Environment", topics: ["Ecology basics", "Conservation", "Environmental issues"] },
          { name: "Transport & Railways", topics: ["Indian Railways", "Transport systems", "Abbreviations"] },
        ],
      },
    ],
    sources: [
      { label: "RRB Technician CEN 02/2025 syllabus & pattern (official notification extract)", url: "https://cdn.rojgarresult.com/wp-content/uploads/2025/06/28003235/RRB_Technician_Grade_III_Syllabus_2025.pdf" },
      { label: "RRB official portal — rrbapply.gov.in", url: "https://www.rrbapply.gov.in" },
      { label: "Official answer keys (uploaded) — 9 English shifts, 06/09/10 March 2026", url: "" },
    ],
    empirical:
      "Verified against the uploaded official answer keys: 9 shifts × 100 questions = 900 questions, distributed exactly 25 Mathematics / 25 Reasoning / 40 General Science / 10 General Awareness per shift.",
    statusNote:
      "The CBT for CEN 02/2025 was conducted in March 2026. Always confirm the latest schedule on the official RRB portal before applying.",
  },
  RRB_NTPC_UG: {
    code: "RRB_NTPC_UG",
    name: "RRB NTPC Undergraduate",
    shortName: "NTPC Undergraduate",
    tagline: "10+2-level posts · CEN 07/2025 cycle · CBT-1 + CBT-2",
    notification: "CEN 07/2025 (CBT-1 held May–June 2026); next cycle CEN 07/2026 announced October 2026",
    stages: [
      {
        key: "cbt1",
        title: "CBT-1 (screening stage)",
        durationMin: 90,
        questions: 100,
        marks: 100,
        negativeMark: 1 / 3,
        sections: [
          { name: "General Awareness", questions: 40, marks: 40 },
          { name: "Mathematics", questions: 30, marks: 30 },
          { name: "General Intelligence and Reasoning", questions: 30, marks: 30 },
        ],
        notes: [
          "Common screening test for all posts in the notification; normalised score shortlists candidates for CBT-2 (generally ~15× vacancies, community-wise).",
          "+1 per correct answer, −1/3 per wrong answer, nothing for unattempted.",
          "No sectional timing — one 90-minute clock for the whole paper (120 minutes for scribe-eligible PwBD candidates).",
          "Section-wise split is indicative and may vary in the actual paper.",
          "CBT-1 marks are not carried into the final merit.",
        ],
      },
      {
        key: "cbt2",
        title: "CBT-2 (merit stage)",
        durationMin: 90,
        questions: 120,
        marks: 120,
        negativeMark: 1 / 3,
        sections: [
          { name: "General Awareness", questions: 50, marks: 50 },
          { name: "Mathematics", questions: 35, marks: 35 },
          { name: "General Intelligence and Reasoning", questions: 35, marks: 35 },
        ],
        notes: [
          "Same syllabus as CBT-1 at greater depth; 20 extra questions in the same 90 minutes.",
          "Normalised CBT-2 marks build the merit list for Document Verification (1:1 of vacancies).",
          "+1 per correct answer, −1/3 per wrong answer.",
        ],
      },
    ],
    qualifying: [
      { category: "UR / EWS", pct: 40 },
      { category: "OBC (Non-Creamy Layer) / SC", pct: 30 },
      { category: "ST", pct: 25 },
    ],
    syllabus: [
      {
        key: "mathematics",
        title: "Mathematics",
        guidance:
          "30 questions in CBT-1, 35 in CBT-2 · 90 minutes total paper. Arithmetic + algebra carry the bulk. Build speed with sectional practice: target 25–28 attempts at ~85% accuracy in CBT-1.",
        chapters: [
          {
            name: "Number System & Simplification",
            topics: ["Number system", "Decimals", "Fractions", "LCM & HCF", "BODMAS", "Simplification"],
          },
          { name: "Ratio & Proportion", topics: ["Ratio", "Proportion", "Partnership"] },
          { name: "Percentage", topics: ["Percentage", "Successive change", "Comparison of values"] },
          {
            name: "Profit, Loss & Discount",
            topics: ["Cost & selling price", "Discount", "Successive discounts", "Marked price"],
          },
          { name: "Interest", topics: ["Simple interest", "Compound interest", "Instalments"] },
          {
            name: "Time & Work, Pipes & Cisterns",
            topics: ["Efficiency", "Combined work", "Pipes & cisterns"],
          },
          {
            name: "Time, Speed & Distance",
            topics: ["Average speed", "Trains", "Boats & streams", "Race problems"],
          },
          { name: "Elementary Algebra", topics: ["Polynomials", "Identities", "Linear equations"] },
          { name: "Geometry & Trigonometry", topics: ["Triangles & circles", "Trigonometric ratios", "Heights & distances"] },
          {
            name: "Mensuration",
            topics: ["2D mensuration", "3D mensuration", "Volume & surface area"],
          },
          { name: "Elementary Statistics", topics: ["Mean, median, mode", "Data interpretation"] },
          { name: "Age & Calendar problems", topics: ["Age problems", "Calendar & clocks"] },
        ],
      },
      {
        key: "reasoning",
        title: "General Intelligence and Reasoning",
        guidance:
          "30 questions (CBT-1), 35 (CBT-2). Puzzles and seating arrangements dominate NTPC — invest in them, but never skip series, coding and syllogism, which are quick marks.",
        chapters: [
          { name: "Analogies", topics: ["Verbal analogies", "Number & figure analogies"] },
          { name: "Series", topics: ["Alphabet series", "Number series", "Mixed series"] },
          { name: "Coding–Decoding", topics: ["Letter & number coding", "Conditional coding"] },
          { name: "Mathematical Operations", topics: ["Operator puzzles", "Equation balancing"] },
          { name: "Relationships (Blood Relations)", topics: ["Coded family relations"] },
          { name: "Syllogism", topics: ["Venn syllogism", "Possibility"] },
          { name: "Jumbling & Ordering", topics: ["Sequencing", "Ranking & order"] },
          { name: "Venn Diagrams", topics: ["Logical Venn"] },
          { name: "Puzzles", topics: ["Seating arrangements", "Scheduling", "Floor & box puzzles"] },
          { name: "Data Sufficiency", topics: ["Data sufficiency statements"] },
          {
            name: "Statement–Conclusion & Courses of Action",
            topics: ["Statement–conclusion", "Course of action", "Decision making"],
          },
          { name: "Analytical Reasoning", topics: ["Direction sense", "Assumptions & inference"] },
          { name: "Maps & Graphs", topics: ["Route maps", "Interpretation of graphs"] },
          { name: "Classification & Odd One Out", topics: ["Word/number/figure classification"] },
          { name: "Non-verbal Reasoning", topics: ["Figure series", "Mirror & water images", "Dice & folding"] },
        ],
      },
      {
        key: "general_awareness",
        title: "General Awareness (incl. General Science)",
        guidance:
          "40 questions in CBT-1, 50 in CBT-2 — the biggest section. The CEN covers current events, static GK AND General Science / Life Science up to Class-10 CBSE. Read a daily news digest and revise NCERT science notes weekly.",
        chapters: [
          {
            name: "Current Events",
            topics: ["National & international events", "Sports current affairs", "Awards & honours", "Government announcements"],
          },
          {
            name: "General Science",
            topics: ["Physics basics", "Chemistry basics", "Life science up to 10th CBSE", "Everyday science"],
          },
          { name: "History & Freedom Struggle", topics: ["Indian history", "Freedom movement"] },
          { name: "Geography", topics: ["Indian & world geography", "Physical, social & economic geography"] },
          { name: "Polity & Governance", topics: ["Constitution", "Political system", "Governance"] },
          { name: "Economy", topics: ["Indian economy", "Banking basics", "Government programmes"] },
          { name: "Science & Technology", topics: ["Space & nuclear programmes", "UN & world organisations"] },
          { name: "Sports & Games", topics: ["Tournaments", "Players & records"] },
          { name: "Art, Culture & Literature", topics: ["Indian culture", "Literature", "Festivals"] },
          { name: "Places & Monuments", topics: ["Monuments", "Heritage"] },
          { name: "Environment", topics: ["Environmental issues", "Flora & fauna"] },
          { name: "Computers & Abbreviations", topics: ["Computer basics", "Common abbreviations", "Transport systems"] },
          { name: "Personalities", topics: ["Famous personalities of India & the world"] },
        ],
      },
    ],
    sources: [
      { label: "RRB NTPC UG CEN 07/2025 — CBT-1 dates 7–9 May & 13–20 June 2026 (matches uploaded answer keys)", url: "https://www.rrbapply.gov.in" },
      { label: "RRB NTPC UG syllabus & pattern summary (Dec 2026)", url: "https://testbook.com/rrb-ntpc-ug/syllabus-and-exam-pattern" },
      { label: "Official answer keys (uploaded) — 32 English papers, May–June 2026", url: "" },
    ],
    empirical:
      "Verified against the uploaded official answer keys: 32 papers × 100 questions = 3,200 questions, distributed exactly 40 General Awareness / 30 Mathematics / 30 Reasoning per paper (CBT-1 pattern).",
    statusNote:
      "CBT-1 of the CEN 07/2025 cycle was held in May–June 2026 with CBT-2 in September 2026. A new notification (CEN 07/2026) was announced in October 2026 — verify details on the official RRB portal.",
  },
};

export const EXAM_LIST = Object.values(EXAMS);

/** Subject (section) display keys used by the question bank. */
export const SECTION_KEYS = [
  "Mathematics",
  "General Intelligence and Reasoning",
  "General Science",
  "General Awareness",
] as const;

export function subjectKey(section: string | null | undefined): string {
  if (!section) return "general";
  const s = section.toLowerCase();
  if (s.includes("math")) return "mathematics";
  if (s.includes("reasoning") || s.includes("intelligence")) return "reasoning";
  if (s.includes("science")) return "science";
  if (s.includes("awareness")) return "awareness";
  return "general";
}
