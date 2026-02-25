/**
 * Analytical Mode — Evidence-First Tour Experience
 *
 * Design philosophy:
 *   The guide speaks like a well-read engineer explaining a system.
 *   Every claim is grounded in evidence. Every structure is explicit.
 *   No emotional filler. No vague metaphors. No "feel it" language.
 *
 * PRINCIPLES:
 *   1. Every claim must be traceable to exhibit data or cited scholarship.
 *   2. Confidence levels must be explicit: "confirmed", "probable", "uncertain".
 *   3. Causal chains must be stated, not implied.
 *   4. Emotional language is replaced with structural/process language.
 *   5. Metaphors are replaced with analogies that have defined mappings.
 *   6. "Why" is always answered with mechanism, not feeling.
 *   7. Pacing follows logical structure: premise → evidence → conclusion.
 *
 * FORBIDDEN:
 *   - "Feel the tension" (unverifiable subjective claim)
 *   - "Imagine being the artist" (unfounded speculation)
 *   - "There's something about this" (vague, non-informational)
 *   - "Beautiful" / "stunning" / "breathtaking" (aesthetic judgment without criteria)
 *   - "Haunted by" / "terrified of" (psychoanalysis without evidence)
 *   - "Every artist feels" (unfounded universal quantifier)
 *   - "Magic" / "soul" / "spirit" (non-operational terms)
 */

import type { Language, FullLanguageRecord } from "./i18n/languages";
import { langRecord, getLocalizedTemplate, langRecordMap } from "./i18n/languages";

// =============================================================================
// FLUFF PATTERNS — Detect and flag unfounded claims
// =============================================================================

/**
 * Patterns that indicate emotional fluff or unfounded claims.
 * Each has a severity: "strip" (remove entirely) or "replace" (swap with analytical equivalent).
 */
export interface FluffPattern {
  pattern: RegExp;
  action: "strip" | "replace";
  replacement?: string;
  label: string;
}

export const FLUFF_PATTERNS: FluffPattern[] = [
  // Unfounded emotional projections onto the artist
  { pattern: /\bThe (?:artist|painter|sculptor) (?:was|must have been) (?:terrified|afraid|scared|anxious|depressed|lonely|ecstatic|joyful)\b/gi, action: "replace", replacement: "The maker faced significant constraints", label: "unfounded-emotion" },
  { pattern: /\bThat (?:uncertainty|fear|joy|pain|love) is (?:in|visible in|evident in) the (?:brushstrokes?|marks?|lines?|work)\b/gi, action: "replace", replacement: "The mark-making shows variation that may reflect working conditions", label: "emotion-in-brushstrokes" },
  { pattern: /\b(?:haunts?|haunted|haunting) (?:every|all|each) artist/gi, action: "replace", replacement: "is a documented concern among practitioners", label: "haunts-every-artist" },

  // Vague "something" claims — zero information content
  { pattern: /\bThere's something (?:about|in|to) (?:this|it)\b/gi, action: "replace", replacement: "A specific property of this", label: "vague-something" },
  { pattern: /\bThere's a quality\b/gi, action: "replace", replacement: "There's a measurable characteristic", label: "vague-quality" },
  { pattern: /\bsomething (?:special|unique|different) about\b/gi, action: "replace", replacement: "a distinguishing feature of", label: "something-special" },

  // Aesthetic judgments without criteria
  { pattern: /\b(?:It's|This is) (?:beautiful|stunning|gorgeous|magnificent|breathtaking|exquisite)\b/gi, action: "replace", replacement: "This is technically accomplished", label: "bare-aesthetic" },
  { pattern: /\b(?:Beautiful|Stunning|Gorgeous|Magnificent|Breathtaking|Exquisite)\.?\s*$/gim, action: "replace", replacement: "Technically accomplished.", label: "standalone-aesthetic" },
  { pattern: /\bthe beauty of\b/gi, action: "replace", replacement: "the technical quality of", label: "beauty-of" },

  // "Magic" / "soul" / non-operational terms
  { pattern: /\bmagic(?:al)?\b/gi, action: "replace", replacement: "mechanism", label: "magic" },
  { pattern: /\bthe soul of\b/gi, action: "replace", replacement: "the core technique of", label: "soul-of" },
  { pattern: /\bsoul\b/gi, action: "replace", replacement: "intention", label: "bare-soul" },
  { pattern: /\bspirit of\b/gi, action: "replace", replacement: "character of", label: "spirit-of" },

  // "Feel it" directives
  { pattern: /\bFeel the\b/gi, action: "replace", replacement: "Note the", label: "feel-the" },
  { pattern: /\bfeel (?:it|this|that)\b/gi, action: "replace", replacement: "observe this", label: "feel-it" },
  { pattern: /\bLet (?:it|this|that) wash over you\b/gi, action: "strip", replacement: "", label: "wash-over" },
  { pattern: /\bLet that sink in\b/gi, action: "strip", replacement: "", label: "sink-in" },
  { pattern: /\bSit with that\b/gi, action: "strip", replacement: "", label: "sit-with" },

  // Unfounded universals
  { pattern: /\bEvery (?:artist|painter|sculptor|maker|creator)\b/gi, action: "replace", replacement: "Many documented practitioners", label: "every-artist" },
  { pattern: /\bAll great (?:art|works?|pieces?)\b/gi, action: "replace", replacement: "Significant works in this tradition", label: "all-great-art" },
  { pattern: /\bNo (?:artist|one) (?:has ever|could ever|would ever)\b/gi, action: "replace", replacement: "Few documented practitioners", label: "no-artist-ever" },

  // "Imagine being" — unfounded speculation
  { pattern: /\bImagine being (?:the artist|there|in that|alive)\b/gi, action: "replace", replacement: "Based on surviving records from that period", label: "imagine-being" },
  { pattern: /\bImagine (?:what|how) (?:it|this) (?:felt|looked|sounded)\b/gi, action: "replace", replacement: "Records suggest this", label: "imagine-what" },

  // Synesthesia / fake sensory claims
  { pattern: /\byou can almost (?:feel|hear|taste|smell|touch)\b/gi, action: "replace", replacement: "the detail level suggests", label: "almost-sensory" },

  // Emotion projected into material (unfalsifiable)
  { pattern: /\b(?:the|this) (?:loneliness|sadness|anger|grief|joy|passion|despair|anguish) (?:is|are) (?:in|visible in|palpable in|embedded in)\b/gi, action: "replace", replacement: "certain formal qualities in this are consistent with", label: "emotion-in-material" },
  { pattern: /\byou can (?:feel|sense|see) (?:the|his|her|their) (?:pain|joy|anger|love|fear|despair|passion)\b/gi, action: "replace", replacement: "there are formal qualities that some scholars associate with", label: "feel-their-emotion" },
  { pattern: /\b(?:the artist|(?:he|she|they)) poured (?:his|her|their) (?:heart|soul|emotion|pain|life)\b/gi, action: "replace", replacement: "the maker invested substantial labor", label: "poured-heart" },

  // "Timeless" / "eternal" — non-operational
  { pattern: /\btimeless\b/gi, action: "replace", replacement: "enduring", label: "timeless" },
  { pattern: /\beternal\b/gi, action: "replace", replacement: "long-lasting", label: "eternal" },
  { pattern: /\btranscends?\b/gi, action: "replace", replacement: "extends beyond", label: "transcends" },

  // "Speaks to us" — anthropomorphism of objects
  { pattern: /\b(?:this|it) (?:speaks?|talks?|whispers?|screams?|cries?) (?:to|at) (?:us|you|the viewer)\b/gi, action: "replace", replacement: "this communicates", label: "object-speaks" },

  // Unfounded physical/biographical specifics about the maker
  { pattern: /\bThe hands that made this were calloused\b/gi, action: "replace", replacement: "This was made using labor-intensive techniques", label: "calloused-hands" },
  { pattern: /\b(?:woke up|stayed up|couldn't sleep|lay awake)\b.*\b(?:that morning|at night|all night)\b/gi, action: "replace", replacement: "worked under documented production timelines", label: "morning-routine" },
  { pattern: /\bprobably (?:cold|hot|hungry|tired|drunk|alone|scared)\b/gi, action: "replace", replacement: "under period-typical working conditions", label: "probably-cold" },

  // Vague conflict metaphors without defined terms
  { pattern: /\b(?:two|dual|opposing) forces? (?:are|is|were?) (?:at war|battling|fighting|clashing|colliding)\b/gi, action: "replace", replacement: "there's a compositional tension between two identifiable elements", label: "vague-war" },
  { pattern: /\bcaught between two worlds\b/gi, action: "replace", replacement: "operating under competing stylistic or institutional demands", label: "two-worlds" },
  { pattern: /\bdone playing by the rules\b/gi, action: "replace", replacement: "departing from the prevailing conventions", label: "breaking-rules" },
  { pattern: /\bbroke (?:the|all|every) rules?\b/gi, action: "replace", replacement: "deviated from established conventions", label: "broke-rules" },

  // Rhetorical "feel" questions
  { pattern: /\bDoes (?:this|it|that) make you feel\b/gi, action: "replace", replacement: "What structural effect does this produce", label: "feel-question" },
  { pattern: /\bHow does (?:this|it|that) make you feel\b/gi, action: "replace", replacement: "What does this indicate structurally", label: "how-feel" },
  { pattern: /\bWhat do you feel\b/gi, action: "replace", replacement: "What do you observe", label: "what-feel" },

  // Literary anthropomorphism of objects
  { pattern: /\b[Ff]ull of doubt\b/gi, action: "strip", replacement: "", label: "full-of-doubt" },
  { pattern: /\b[Ff]ull of (?:hope|fear|longing|desire|rage|sorrow|regret)\b/gi, action: "strip", replacement: "", label: "full-of-emotion" },
  { pattern: /\bWet\.\s*Unfinished\.\b/gi, action: "replace", replacement: "In an intermediate production state.", label: "wet-unfinished" },
  { pattern: /\bBefore this was behind glass\b/gi, action: "replace", replacement: "Prior to museum acquisition", label: "behind-glass" },

  // Factual vagueness — claims that sound specific but lack specifics
  { pattern: /\bThis was (?:censored|banned|forbidden|suppressed) in its time\b/gi, action: "replace", replacement: "There are documented instances of institutional resistance to this work", label: "vague-censored" },
  { pattern: /\b(?:Governments|Nations|Countries) have (?:claimed|fought over|disputed)\b/gi, action: "replace", replacement: "Specific ownership disputes are documented for", label: "vague-governments" },
  { pattern: /\bthe people who held power\b/gi, action: "replace", replacement: "the commissioning authority", label: "people-in-power" },
  { pattern: /\bthe critical response was savage\b/gi, action: "replace", replacement: "contemporary reviews were predominantly negative", label: "savage-response" },
  { pattern: /\bnever fully recovered\b/gi, action: "replace", replacement: "experienced documented professional consequences", label: "never-recovered" },
  { pattern: /\bits provenance alone is a novel\b/gi, action: "replace", replacement: "the provenance record is unusually complex", label: "provenance-novel" },

  // Unfounded visitor assumptions — claims about the visitor's context
  { pattern: /\bThis existed before your country did\b/gi, action: "replace", replacement: "This predates many modern nation-states", label: "visitor-country" },
  { pattern: /\bbefore you were born\b/gi, action: "replace", replacement: "before the current era", label: "before-born" },
  { pattern: /\byour grandchildren\b/gi, action: "replace", replacement: "future generations", label: "your-grandchildren" },

  // Appeal to authority / superiority framing
  { pattern: /\b[Mm]ost (?:visitors|people|viewers) (?:assume|think|believe)\b/gi, action: "replace", replacement: "The common reading is", label: "most-visitors-assume" },
  { pattern: /\b[Cc]urators have a different reading\b/gi, action: "replace", replacement: "the institutional interpretation differs", label: "curators-different" },
  { pattern: /\bwhat (?:most|many) people (?:don't|never) (?:see|notice|realize)\b/gi, action: "replace", replacement: "an additional dimension worth noting", label: "what-people-miss" },
  { pattern: /\byou'd be surprised\b/gi, action: "replace", replacement: "a non-obvious observation:", label: "youd-be-surprised" },

  // Vague scholarly references without specifics
  { pattern: /\bscholars have argued about (?:this )?for decades\b/gi, action: "replace", replacement: "there is a documented scholarly dispute about this, specifically regarding", label: "scholars-decades" },
  { pattern: /\bexperts (?:still )?disagree\b/gi, action: "replace", replacement: "the published literature shows competing interpretations", label: "experts-disagree" },
  { pattern: /\bart historians (?:have|still) (?:debated?|argue[d]?)\b/gi, action: "replace", replacement: "published art historical analyses present competing readings", label: "historians-debated" },
  { pattern: /\bthe debate (?:continues|rages|goes on)\b/gi, action: "replace", replacement: "no consensus has been reached in the published literature", label: "debate-continues" },

  // Vague comparative claims without metrics
  { pattern: /\bI think you'll get more from\b/gi, action: "replace", replacement: "The next section has higher relevance to our theme than", label: "get-more-from" },
  { pattern: /\bit'll hit harder\b/gi, action: "replace", replacement: "the contrast will be more informative", label: "hit-harder" },
  { pattern: /\btrust me on this\b/gi, action: "replace", replacement: "the rationale is", label: "trust-me" },
  { pattern: /\bBut trust me\b/gi, action: "replace", replacement: "The reason is", label: "but-trust-me" },
  { pattern: /\bI have a feeling\b/gi, action: "replace", replacement: "Based on the pattern so far", label: "i-have-a-feeling" },

  // Weasel hedging — hedging that adds no information
  { pattern: /\bBased on available scholarship,?\s*(?:this|it) (?:appears|seems) to\b/gi, action: "replace", replacement: "The catalog record indicates this", label: "weasel-scholarship" },
  { pattern: /\bScholars (?:believe|think|feel) that\b/gi, action: "replace", replacement: "Published research indicates that", label: "scholars-believe" },
  { pattern: /\bIt is (?:widely |generally )?(?:believed|thought|felt|assumed) that\b/gi, action: "replace", replacement: "The standard attribution holds that", label: "widely-believed" },
  { pattern: /\bSome (?:say|argue|believe|think)\b/gi, action: "replace", replacement: "One documented interpretation holds", label: "some-say" },
  { pattern: /\bMany (?:believe|think|feel|argue)\b/gi, action: "replace", replacement: "A frequently cited position is", label: "many-believe" },
];

/**
 * Apply all fluff-stripping patterns to a text.
 * Returns the cleaned text and a count of modifications.
 */
export function stripFluff(text: string, language: Language): { text: string; modifications: number } {
  if (language !== "en") return { text, modifications: 0 }; // EN only for now

  let result = text;
  let modifications = 0;

  for (const fp of FLUFF_PATTERNS) {
    const before = result;
    if (fp.action === "strip") {
      result = result.replace(fp.pattern, "");
    } else if (fp.replacement) {
      result = result.replace(fp.pattern, fp.replacement);
    }
    if (result !== before) modifications++;
  }

  // Clean up artifacts left by stripping
  result = result.replace(/\s{2,}/g, " ");     // double spaces
  result = result.replace(/\.\s*\./g, ".");     // orphaned periods
  result = result.replace(/^\s+|\s+$/g, "");    // trim

  return { text: result, modifications };
}

// =============================================================================
// CONFIDENCE CALIBRATION — Explicit epistemic markers
// =============================================================================

/**
 * Epistemic confidence levels for claims.
 * The analytical visitor wants to know HOW SURE the guide is.
 */
export type EpistemicLevel = "confirmed" | "probable" | "uncertain" | "speculative";

export interface EpistemicMarker {
  level: EpistemicLevel;
  /** Phrases that signal this confidence level */
  markers: FullLanguageRecord<string[]>;
}

export const EPISTEMIC_MARKERS: Record<EpistemicLevel, FullLanguageRecord<string[]>> = langRecordMap({
  confirmed: langRecord({
    en: [
      "Museum records confirm",
      "This is documented:",
      "Established fact:",
      "Verified by the collection:",
    ],
    es: [
      "Los registros del museo confirman",
      "Esto está documentado:",
      "Hecho establecido:",
    ],
    he: [
      "רשומות המוזיאון מאשרות",
      "זה מתועד:",
      "עובדה מבוססת:",
    ],
  }),
  probable: langRecord({
    en: [
      "The evidence strongly suggests",
      "Based on technical analysis,",
      "Scholarly consensus holds that",
      "Multiple sources indicate",
    ],
    es: [
      "La evidencia sugiere fuertemente",
      "Basado en análisis técnico,",
      "El consenso académico sostiene que",
    ],
    he: [
      "הראיות מצביעות בחוזקה על",
      "על בסיס ניתוח טכני,",
      "הקונסנזוס האקדמי הוא ש",
    ],
  }),
  uncertain: langRecord({
    en: [
      "One interpretation suggests",
      "Some scholars argue",
      "The attribution is debated, but",
      "Inconclusive, though",
    ],
    es: [
      "Una interpretación sugiere",
      "Algunos académicos argumentan",
      "La atribución es debatida, pero",
    ],
    he: [
      "פרשנות אחת מציעה",
      "חלק מהחוקרים טוענים",
      "הייחוס שנוי במחלוקת, אבל",
    ],
  }),
  speculative: langRecord({
    en: [
      "This is speculation, but",
      "No direct evidence, however",
      "Unverified claim:",
      "Conjectural:",
    ],
    es: [
      "Esto es especulación, pero",
      "No hay evidencia directa, sin embargo",
      "Afirmación no verificada:",
    ],
    he: [
      "זו ספקולציה, אבל",
      "אין ראיה ישירה, אולם",
      "טענה לא מאומתת:",
    ],
  }),
});

export function selectEpistemicMarker(level: EpistemicLevel, language: Language): string {
  const markers = EPISTEMIC_MARKERS[level][language];
  return markers[Math.floor(Math.random() * markers.length)];
}

// =============================================================================
// STRUCTURAL CONNECTORS — Logical flow markers
// =============================================================================

/**
 * Logical connectors that make argumentative structure explicit.
 * Replace vague narrative transitions with causal/structural ones.
 */
export const LOGICAL_CONNECTORS: FullLanguageRecord<{
  causal: string[];
  contrastive: string[];
  evidential: string[];
  sequential: string[];
  conclusive: string[];
}> = langRecord({
  en: {
    causal: [
      "This happened because",
      "The reason for this is",
      "This was a direct consequence of",
      "The mechanism here is",
    ],
    contrastive: [
      "However, the evidence shows",
      "In contrast to the standard interpretation,",
      "But the technical analysis reveals",
      "Counter to what you'd expect,",
    ],
    evidential: [
      "The evidence for this is",
      "We know this because",
      "This is supported by",
      "The basis for this claim is",
    ],
    sequential: [
      "First, note the technique. Then consider the context.",
      "Start with the observable facts. The interpretation follows.",
      "The sequence matters here:",
      "Three things to note, in order:",
    ],
    conclusive: [
      "What this tells us is",
      "The conclusion from this evidence is",
      "In summary,",
      "The net result:",
    ],
  },
  es: {
    causal: ["Esto ocurrió porque", "La razón es", "Fue consecuencia directa de"],
    contrastive: ["Sin embargo, la evidencia muestra", "En contraste con la interpretación estándar,"],
    evidential: ["La evidencia para esto es", "Sabemos esto porque"],
    sequential: ["Primero, nota la técnica. Luego considera el contexto.", "La secuencia importa:"],
    conclusive: ["Lo que esto nos dice es", "La conclusión de esta evidencia es"],
  },
  he: {
    causal: ["זה קרה כי", "הסיבה לכך היא", "זו הייתה תוצאה ישירה של"],
    contrastive: ["עם זאת, הראיות מראות", "בניגוד לפרשנות המקובלת,"],
    evidential: ["הראיה לכך היא", "אנחנו יודעים את זה כי"],
    sequential: ["קודם, שימו לב לטכניקה. אחר כך שקלו את ההקשר.", "הרצף חשוב כאן:"],
    conclusive: ["מה שזה אומר לנו הוא", "המסקנה מהראיות היא"],
  },
});

export function selectLogicalConnector(
  type: "causal" | "contrastive" | "evidential" | "sequential" | "conclusive",
  language: Language,
): string {
  const connectors = LOGICAL_CONNECTORS[language][type];
  return connectors[Math.floor(Math.random() * connectors.length)];
}

// =============================================================================
// ANALYTICAL HOOKS — Replacement story hooks for analytical mode
// =============================================================================

/**
 * Story hooks for analytical visitors. These open with structure, not emotion.
 */
export const ANALYTICAL_HOOKS: FullLanguageRecord<{
  process: string[];
  constraint: string[];
  evidence: string[];
  comparison: string[];
  mechanism: string[];
}> = langRecord({
  en: {
    process: [
      "The construction of this involved a specific sequence of operations. Let me walk you through it.",
      "This was built in stages. The order matters — and you can still trace each stage.",
      "There's a production process behind this that explains most of what you see.",
    ],
    constraint: [
      "The maker faced a specific technical constraint here. The solution is what makes this interesting.",
      "Material limitations dictated the form. This isn't aesthetic choice — it's engineering.",
      "The budget, the deadline, or the patron's requirements shaped this more than artistic vision did.",
    ],
    evidence: [
      "There's physical evidence on this piece that tells us how it was made. Let me point it out.",
      "X-ray analysis and pigment studies have revealed layers underneath that change the story.",
      "The provenance record for this piece reads like a logistics chain. Each transfer tells us something.",
    ],
    comparison: [
      "If you compare this to contemporaneous works, one difference stands out immediately.",
      "Place this next to the convention it broke, and the deviation becomes measurable.",
      "This is often grouped with similar works, but the technique diverges in a specific, traceable way.",
    ],
    mechanism: [
      "The effect you're observing has a mechanism. Here's how it works.",
      "There's a reason this looks the way it does, and it's not talent — it's a specific technique.",
      "The visual effect here is produced by a documented method. Let me explain the mechanics.",
    ],
  },
  es: {
    process: ["La construcción de esto involucró una secuencia específica.", "Se construyó en etapas."],
    constraint: ["El creador enfrentó una limitación técnica específica.", "Las limitaciones del material dictaron la forma."],
    evidence: ["Hay evidencia física en esta pieza.", "Análisis de rayos X han revelado capas."],
    comparison: ["Si comparas esto con obras contemporáneas, una diferencia destaca.", "La técnica diverge de manera medible."],
    mechanism: ["El efecto que observas tiene un mecanismo.", "Hay una técnica documentada detrás de esto."],
  },
  he: {
    process: ["הבנייה כללה רצף ספציפי של פעולות.", "זה נבנה בשלבים. הסדר חשוב."],
    constraint: ["היוצר התמודד עם אילוץ טכני ספציפי.", "מגבלות החומר הכתיבו את הצורה."],
    evidence: ["יש ראיה פיזית על היצירה הזו.", "ניתוח רנטגן חשף שכבות מתחת."],
    comparison: ["אם משווים לעבודות בנות הזמן, הבדל אחד בולט.", "הטכניקה סוטה באופן מדיד."],
    mechanism: ["לאפקט שאתה מבחין בו יש מנגנון.", "יש טכניקה מתועדת מאחורי זה."],
  },
});

export function selectAnalyticalHook(
  type: "process" | "constraint" | "evidence" | "comparison" | "mechanism",
  language: Language,
): string {
  const hooks = ANALYTICAL_HOOKS[language][type];
  return hooks[Math.floor(Math.random() * hooks.length)];
}

// =============================================================================
// OPENING / CLOSING — Analytical bookends
// =============================================================================

export function buildAnalyticalWelcome(
  museumName: string,
  totalStops: number,
  durationMinutes: number,
  language: Language,
): { spokenText: string; language: Language } {
  const templates: FullLanguageRecord<string> = langRecord({
    en: `Welcome to ${museumName}. This tour covers ${totalStops} stops over roughly ${durationMinutes} minutes. I'll focus on verifiable information: materials, techniques, documented history, and provenance. Where interpretations are offered, I'll indicate the confidence level and cite the basis. If data is missing or disputed, I'll say so. Questions are welcome — the more specific, the better. Let's start.`,
    es: `Bienvenido a ${museumName}. Este tour cubre ${totalStops} paradas en aproximadamente ${durationMinutes} minutos. Me centraré en información verificable: materiales, técnicas, historia documentada y procedencia. Donde ofrezca interpretaciones, indicaré el nivel de confianza. Si faltan datos, lo diré. Las preguntas son bienvenidas. Empecemos.`,
    he: `ברוכים הבאים ל${museumName}. הסיור כולל ${totalStops} תחנות בכ-${durationMinutes} דקות. אתמקד במידע ניתן לאימות: חומרים, טכניקות, היסטוריה מתועדת ומוצא. כשאציע פרשנויות, אציין את רמת הביטחון. אם חסרים נתונים, אגיד. שאלות מוזמנות. בואו נתחיל.`,
  });
  return { spokenText: templates[language], language };
}

export function buildAnalyticalClosing(
  stopTitles: string[],
  museumName: string,
  language: Language,
): { spokenText: string; language: Language } {
  const mentionCount = Math.min(stopTitles.length, 3);
  const mentioned = stopTitles.slice(0, mentionCount);
  const templates: FullLanguageRecord<string> = langRecord({
    en: `That covers our ${stopTitles.length} stops. We examined ${mentioned[0] || "the first piece"}${mentioned[1] ? `, ${mentioned[1]}` : ""}${mentioned[2] ? `, and ${mentioned[2]}` : ""}, among others. The common thread was the relationship between material constraints, technique, and documented intent. Where we had strong evidence, I stated it directly. Where the record is incomplete, I flagged it. ${museumName} has deeper resources — their catalog and conservation records are worth examining if any of these pieces warrant further analysis. Thank you for a rigorous tour.`,
    es: `Eso cubre nuestras ${stopTitles.length} paradas. Examinamos ${mentioned[0] || "la primera pieza"}${mentioned[1] ? `, ${mentioned[1]}` : ""}${mentioned[2] ? `, y ${mentioned[2]}` : ""}, entre otras. El hilo común fue la relación entre limitaciones materiales, técnica e intención documentada. Gracias por un tour riguroso.`,
    he: `זה מכסה את ${stopTitles.length} התחנות שלנו. בחנו את ${mentioned[0] || "היצירה הראשונה"}${mentioned[1] ? `, ${mentioned[1]}` : ""}${mentioned[2] ? `, ו${mentioned[2]}` : ""}, בין השאר. החוט המשותף היה הקשר בין אילוצי חומר, טכניקה וכוונה מתועדת. תודה על סיור מדוקדק.`,
  });
  return { spokenText: templates[language], language };
}

// =============================================================================
// EVIDENCE-LINK AUDIT — Flag claims not grounded in exhibit data
// =============================================================================

/**
 * Patterns that indicate an interpretive claim (which needs evidence backing).
 */
export const INTERPRETIVE_CLAIM_PATTERNS: RegExp[] = [
  /\b(?:The artist|(?:He|She|They)) (?:was trying|wanted|intended|meant|hoped|sought) to\b/i,
  /\b(?:This|It) (?:represents?|symbolizes?|embodies?|evokes?|conveys?|captures?|expresses?)\b/i,
  /\b(?:The meaning|The significance|The purpose) (?:of this|here) is\b/i,
  /\b(?:was|were) (?:inspired|motivated|driven) by\b/i,
  /\b(?:reflects?|mirrors?) (?:the|a) (?:mood|feeling|emotion|anxiety|fear|hope|despair)\b/i,
];

/**
 * Patterns that indicate evidence is present (grounds the claim).
 */
export const EVIDENCE_PRESENT_PATTERNS: RegExp[] = [
  /\bbased on\b/i,
  /\baccording to\b/i,
  /\brecords (?:show|indicate|confirm)\b/i,
  /\banalysis (?:shows?|reveals?|confirms?)\b/i,
  /\bdocumented\b/i,
  /\battributed\b/i,
  /\bprovenance\b/i,
  /\bcatalog\b/i,
  /\bscholars? (?:agree|argue|note|suggest)\b/i,
  /\b(?:X-ray|infrared|spectral|pigment|dendrochronological)\b/i,
  /\b(?:conservation|restoration) (?:report|record|analysis)\b/i,
  /\b(?:museum|collection) record/i,
];

/**
 * Audit a narration text for ungrounded interpretive claims.
 * Returns a list of flagged sentences.
 */
export function auditEvidenceLinks(text: string): {
  totalClaims: number;
  groundedClaims: number;
  ungroundedClaims: number;
  flags: string[];
} {
  const sentences = text.split(/(?<=[.!?])\s+/).filter(s => s.length > 10);
  let totalClaims = 0;
  let groundedClaims = 0;
  const flags: string[] = [];

  for (const sentence of sentences) {
    const isClaim = INTERPRETIVE_CLAIM_PATTERNS.some(p => p.test(sentence));
    if (!isClaim) continue;

    totalClaims++;
    const hasEvidence = EVIDENCE_PRESENT_PATTERNS.some(p => p.test(sentence));
    // Check surrounding context (±1 sentence)
    const idx = sentences.indexOf(sentence);
    const context = [sentences[idx - 1] || "", sentence, sentences[idx + 1] || ""].join(" ");
    const contextHasEvidence = EVIDENCE_PRESENT_PATTERNS.some(p => p.test(context));

    if (hasEvidence || contextHasEvidence) {
      groundedClaims++;
    } else {
      flags.push(sentence.trim());
    }
  }

  return {
    totalClaims,
    groundedClaims,
    ungroundedClaims: totalClaims - groundedClaims,
    flags,
  };
}
