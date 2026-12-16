/**
 * Rule-based chapter/topic classifier for extracted RRB questions.
 * Chapter names align with the syllabus chapters in src/lib/syllabus.ts.
 * Classification is heuristic — every question keeps topic_source='auto' so the
 * admin can correct it later; nothing here invents answers or content.
 */

const RULES = {
  Mathematics: [
    // ordered: first match wins
    { ch: "Interest", tp: "Compound interest", re: /compound interest|\bCI\b|thrice of itself after/i },
    { ch: "Interest", tp: "Simple interest", re: /simple interest|\bSI\b|per annum (simple )?interest|interest on a sum/i },
    { ch: "Profit, Loss & Discount", tp: "Profit & loss", re: /\bprofit\b|\bloss\b|cost price|selling price|\bCP\b|\bSP\b|marked price|discount|gain \(in|successive discount/i },
    { ch: "Percentage", tp: "Percentage change", re: /depreciat|appreciat|percentage change|increased by \d+%|reduced by \d+%|percent of/i },
    { ch: "Percentage", tp: "Percentage", re: /\d+%|percent/i },
    { ch: "Time & Work, Pipes & Cisterns", tp: "Pipes & cisterns", re: /pipe|cistern|tank (is )?(filled|empty)|empty (a )?tank/i },
    { ch: "Time & Work, Pipes & Cisterns", tp: "Time & work", re: /\bwork\b|workers?|days? (to|will|can|does|did)|efficienc|wages|finish(es|ed)? (the|a) (work|job)|alone (finish|complete)/i },
    { ch: "Time, Speed & Distance", tp: "Trains & platforms", re: /train|platform|express|locomotive/i },
    { ch: "Time, Speed & Distance", tp: "Boats & streams", re: /boat|stream|upstream|downstream/i },
    { ch: "Time, Speed & Distance", tp: "Speed, time & distance", re: /\bspeed\b|km\/h|km per hour|metres? per second|running at|average speed|cover(s|ed)? \d+/i },
    { ch: "Number System & Simplification", tp: "LCM & HCF", re: /\bLCM\b|\bHCF\b|greatest common|least common|continued proportion|mean proportional|third proportional/i },
    { ch: "Number System & Simplification", tp: "Simplification", re: /simplif|expand|evaluate|BODMAS/i },
    { ch: "Number System & Simplification", tp: "Number system", re: /divisible|remainder|unit digit|square root|cube root|reciprocal|fraction|decimal|natural number|prime (number|factor)|\bHCF\b/i },
    { ch: "Ratio & Proportion", tp: "Ratio & proportion", re: /\bratio\b|proportion|shares? (in|of)|partnership|divided (in|among|in the ratio)/i },
    { ch: "Age Calculations", tp: "Age problems", re: /\bage\b|years old|present age|after \d+ years/i },
    { ch: "Calendar & Clock", tp: "Clocks", re: /\bclock\b|hour hand|minute hand|angle between the hands/i },
    { ch: "Calendar & Clock", tp: "Calendars", re: /calendar|day of the week|today|leap year|odd days/i },
    { ch: "Algebra", tp: "Algebraic identities", re: /\(.*\)\s*\^?2|identity|polynomial|factori[sz]|x\s*[+\-]\s*y|if x|value of x|equation/i },
    { ch: "Mensuration", tp: "3D mensuration", re: /cylinder|cone|sphere|hemisphere|cuboid|cube (of|with|has)|volume|surface area|lateral surface|total surface/i },
    { ch: "Mensuration", tp: "2D mensuration", re: /\barea\b|perimeter|trapezium|parallelogram|rhombus|rectangle|square (of|with|is|has)|circle.*area|cm2|m2/i },
    { ch: "Geometry", tp: "Geometry", re: /triangle|circle|radius|diameter|chord|tangent|angle|quadrilateral|polygon|vertex|hypotenuse/i },
    { ch: "Trigonometry", tp: "Trigonometry", re: /trigonomet|\bsin\b|\bcos\b|\btan\b|heights? & distances?|angle of elevation/i },
    { ch: "Elementary Statistics", tp: "Statistics", re: /\bmean\b|\bmedian\b|\bmode\b|average of (the )?(given )?data|data set|observation/i },
  ],
  "General Intelligence and Reasoning": [
    { ch: "Coding–Decoding", tp: "Coding–decoding", re: /code language|coded|coding|decoded|in a certain code|language of codes/i },
    { ch: "Series", tp: "Series", re: /series|next term|missing term|following pattern|comes next|terminology/i },
    { ch: "Analogies", tp: "Analogies", re: /analogy|is to .* as|similar relationship|pair which follows the same pattern/i },
    { ch: "Syllogism", tp: "Syllogism", re: /syllogism|conclusions? (are|is)|statements? (are|is) (given|true)|possibility/i },
    { ch: "Conclusions & Decision Making", tp: "Statement–conclusion", re: /statement.*conclusion|assumption|course of action|argument/i },
    { ch: "Blood Relations", tp: "Blood relations", re: /pointing to|is the (son|daughter|father|mother|brother|sister) of|family tree|coded relation/i },
    { ch: "Directions", tp: "Direction sense", re: /\bnorth\b|\bsouth\b|\beast\b|\bwest\b|facing (north|south|east|west)|turned (left|right)|direction/i },
    { ch: "Analytical Reasoning", tp: "Seating arrangement", re: /sits? (next to|between|opposite|facing)|seating|arranged in a (row|circle|line)|facing each other/i },
    { ch: "Puzzles", tp: "Puzzles", re: /puzzle|floor|box(es)? (kept|stacked)|schedule|calendar puzzle/i },
    { ch: "Order & Ranking / Jumbling", tp: "Ranking & order", re: /rank|position|taller|shorter|heavier|lighter|arranged in (increasing|decreasing|ascending|descending)/i },
    { ch: "Classification", tp: "Odd one out", re: /odd (one|man) out|different from the others|classify|does not belong/i },
    { ch: "Venn Diagrams", tp: "Venn diagrams", re: /venn/i },
    { ch: "Non-verbal Reasoning", tp: "Non-verbal", re: /mirror image|water image|paper (folding|cutting)|dice|embedded figure|figure series/i },
    { ch: "Mathematical Operations", tp: "Mathematical operations", re: /stands for|replace(s|d)? the (signs?|symbols?)|if \+ means|operator/i },
    { ch: "Data Interpretation & Sufficiency", tp: "Data interpretation", re: /data (given|sufficiency)|table (shows|below)|graph|chart/i },
  ],
  "General Science": [
    { ch: "Physics", tp: "Electricity & circuits", re: /circuit|current|volt|resistan|ohm|electric|battery|wire/i },
    { ch: "Physics", tp: "Light & sound", re: /\blight\b|mirror|lens|reflect|refract|sound|echo|frequency|wavelength|hearing/i },
    { ch: "Physics", tp: "Heat & thermodynamics", re: /heat|temperature|thermo|calorie|fusion|boiling|conduction|insulator/i },
    { ch: "Physics", tp: "Motion & mechanics", re: /velocity|acceleration|momentum|friction|newton|force|gravity|gravitation|weight|mass/i },
    { ch: "Physics", tp: "Work & energy", re: /work done|kinetic|potential energy|power.*watt|joule|energy (is|of)/i },
    { ch: "Physics", tp: "Magnetism", re: /magnet|pole.*magnetic|compass/i },
    { ch: "Physics", tp: "Units & measurements", re: /unit of|SI unit|measured|measurement|dimension/i },
    { ch: "Physics", tp: "Physics fundamentals", re: /physics|lever|simple machine|pressure|density|buoyan|inertia/i },
    { ch: "Chemistry", tp: "Acids, bases & salts", re: /acid|base\b|alkali|salt|pH|neutrali/i },
    { ch: "Chemistry", tp: "Atomic structure", re: /atom|electron|proton|neutron|nucleus|element|periodic/i },
    { ch: "Chemistry", tp: "Metals & non-metals", re: /metal|ore|alloy|rust|corros|non-metal/i },
    { ch: "Chemistry", tp: "Chemical reactions", re: /reaction|combust|oxid|hydrate|gas (is )?(evolved|released)|precipitate/i },
    { ch: "Chemistry", tp: "Everyday chemistry", re: /chemical|compound|molecule|solution|distill|fuel|plastic/i },
    { ch: "Life Sciences", tp: "Cell & tissues", re: /cell (is|of|wall)|tissue|organelle|microscope/i },
    { ch: "Life Sciences", tp: "Human body systems", re: /\bblood\b|heart|lung|kidney|liver|digest|respirat|nervous|skeleton|bone|muscle|hormone|excret/i },
    { ch: "Life Sciences", tp: "Nutrition & diseases", re: /vitamin|nutrition|disease|deficiency|malaria|infection|bacteria|virus|hygiene|pathogen/i },
    { ch: "Life Sciences", tp: "Plants & photosynthesis", re: /plant|leaf|photosynth|root|stem|flower|seed|chlorophyll|tree/i },
    { ch: "Life Sciences", tp: "Heredity & evolution", re: /gene|heredity|evolution|DNA|chromosome|genetic/i },
    { ch: "Life Sciences", tp: "Life science fundamentals", re: /organism|ecosystem|food chain|species|reproduct|life process/i },
  ],
  "General Awareness": [
    { ch: "Polity & Governance", tp: "Constitution & polity", re: /constitution|article \d|president|parliament|prime minister|lok sabha|rajya sabha|amendment|supreme court|governor|election commission/i },
    { ch: "Economy", tp: "Indian economy", re: /\bGDP\b|inflation|RBI|reserve bank|budget|fiscal|monetary|banking|currency|tax|GST|economy/i },
    { ch: "Geography", tp: "Indian geography", re: /\briver\b|mountain|state of india|capital of|located in|delta|plateau|bordering|longest (river|state)/i },
    { ch: "Geography", tp: "World geography", re: /continent|ocean|country|desert|island|volcano/i },
    { ch: "Sports & Games", tp: "Sports", re: /\bcup\b|tournament|championship|world cup|olympic|medal|captain|scored|won the|match|player|ICC|FIFA|final/i },
    { ch: "History & Freedom Struggle", tp: "History", re: /independence|freedom (struggle|movement)|mahatma|gandhi|revolution|battle (of|war)|mughal|emperor|king (of|during)|struggle|1947|1857|satyagraha|congress session/i },
    { ch: "Art, Culture & Literature", tp: "Art & culture", re: /\bdance\b|festival|painting|literature|music|poet|author|novel|temple.*architecture|classical|folk/i },
    { ch: "Science & Technology", tp: "Science & technology", re: /\bISRO\b|\bNASA\b|satellite|rocket|space (mission|agency)|nuclear|vaccine|scientist|discover|invention|laser|computer (virus|memory)|artificial intelligence/i },
    { ch: "Environment", tp: "Environment", re: /national park|sanctuary|tiger reserve|species|endangered|extinct|forest|conservation|pollution|climate change|ozone/i },
    { ch: "Places & Monuments", tp: "Monuments & places", re: /monument|fort|tomb|heritage|situated|built by|UNESCO/i },
    { ch: "Transport & Railways", tp: "Railways & transport", re: /railway|train|locomotive|metro|highway|airport|port\b/i },
    { ch: "Current Events", tp: "Awards & honours", re: /awarded|padma|noble|bharat ratna|honou?red|winner of the/i },
    { ch: "Current Events", tp: "Current affairs", re: /\b20(2[4-9])\b|recently|launched|appointed|elected|summit|treaty|agreement/i },
  ],
};

const GENERAL_TOPIC = {
  Mathematics: { ch: "Number System & Simplification", tp: "Arithmetic practice" },
  "General Intelligence and Reasoning": { ch: "Analytical Reasoning", tp: "Reasoning practice" },
  "General Science": { ch: "Physics", tp: "Science practice" },
  "General Awareness": { ch: "Current Events", tp: "Mixed GK" },
};

export function classify(section, text) {
  const rules = RULES[section];
  const t = (text || "").slice(0, 1500);
  if (rules) {
    for (const r of rules) {
      if (r.re.test(t)) return { chapter: r.ch, topic: r.tp, source: "auto" };
    }
  }
  const g = GENERAL_TOPIC[section] || { ch: "General", tp: "General practice" };
  return { chapter: g.ch, topic: g.tp, source: "auto" };
}

export function estimateDifficulty(text, options) {
  const t = (text || "").trim();
  const optLen = Object.values(options || {}).reduce((n, o) => n + ((o && o.text) || "").length, 0);
  const score = t.length + optLen * 0.5;
  const hasMulti = /which of the following|consider the following|statements/i.test(t);
  if (score < 130 && !hasMulti) return "easy";
  if (score > 330 || (hasMulti && score > 240)) return "difficult";
  return "moderate";
}
