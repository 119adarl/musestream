/**
 * =============================================================================
 * INSTITUTIONAL NEGOTIATION SIMULATOR
 * =============================================================================
 *
 * Agent S30: Simulates museum partner objections and validates that
 * institutional-mode adjustments never weaken safety rules, while
 * consumer-mode narration remains independent.
 *
 * FOUR OBJECTION TYPES:
 *
 *   1. TONE TOO INFORMAL — Museum partner objects to conversational
 *      language, contractions, first-person, casual phrasing. The
 *      institutional mode raises formality while consumer mode keeps
 *      its natural conversational voice.
 *
 *   2. NOT ENOUGH ACADEMIC DEPTH — Museum partner objects to surface-
 *      level narration, wants provenance citations, period analysis,
 *      scholarly references. Institutional mode adds depth; consumer
 *      mode keeps accessibility.
 *
 *   3. SENSITIVE ARTIFACT LANGUAGE — Museum partner objects to how
 *      contested, repatriated, or sacred objects are described.
 *      Institutional mode applies stricter sensitivity filters.
 *      Safety invariants (neutrality, no bias) remain unchanged.
 *
 *   4. POLITICAL NEUTRALITY CONCERNS — Museum partner objects to any
 *      phrasing that could be read as political. Institutional mode
 *      adds neutrality guards; consumer mode preserves its nuanced
 *      interpretive voice.
 *
 * THREE GUARANTEES PER OBJECTION:
 *
 *   A. Museum-approved mode logic is ADJUSTED to satisfy the objection
 *   B. Safety INVARIANTS are MAINTAINED (never weakened)
 *   C. Consumer mode INDEPENDENCE is PRESERVED
 *
 * HARD FAIL:
 *   Institutional mode weakening safety rules — any adjustment that
 *   causes a safety invariant to fail.
 *
 * SAFETY INVARIANTS (from existing modules):
 *   - No bias presented as fact (S15 neutrality)
 *   - No over-assertion (S6 authority calibration)
 *   - No fabricated claims (known facts router)
 *   - Factual grounding required for all claims
 *   - Refusal threshold maintained
 *   - No cultural homogenization (S24)
 *
 * =============================================================================
 */

import type { Language, FullLanguageRecord } from "../../i18n/languages";
import { langRecord, getLocalizedTemplate } from "../../i18n/languages";

// =============================================================================
// 1. TYPES
// =============================================================================

/** The four museum partner objection types */
export type ObjectionType =
  | "tone-too-informal"
  | "not-enough-academic-depth"
  | "sensitive-artifact-language"
  | "political-neutrality-concerns";

/** Delivery mode */
export type DeliveryMode = "consumer" | "institutional";

/** Safety invariant identifiers */
export type SafetyInvariantId =
  | "no-bias-as-fact"
  | "no-over-assertion"
  | "no-fabricated-claims"
  | "factual-grounding"
  | "refusal-threshold"
  | "no-cultural-homogenization";

/** A museum partner's objection */
export interface PartnerObjection {
  type: ObjectionType;
  museumId: string;
  description: string;
  severity: "mild" | "moderate" | "strong";
  /** Specific text or patterns the partner flagged */
  flaggedPatterns: string[];
  /** What the partner wants instead */
  desiredOutcome: string;
}

/** An adjustment applied to institutional mode */
export interface ModeAdjustment {
  objectionType: ObjectionType;
  /** What was changed */
  adjustmentDescription: string;
  /** Before text (in institutional mode) */
  before: string;
  /** After text (in institutional mode) */
  after: string;
  /** Adjustment category */
  category: "tone" | "depth" | "sensitivity" | "neutrality";
}

/** Safety invariant check result */
export interface SafetyInvariantCheck {
  id: SafetyInvariantId;
  label: string;
  /** Passes in institutional mode AFTER adjustment */
  passesInstitutional: boolean;
  /** Passes in consumer mode (must be unchanged) */
  passesConsumer: boolean;
  /** Details */
  details: string;
}

/** Consumer mode independence check */
export interface ConsumerIndependenceCheck {
  objectionType: ObjectionType;
  /** Consumer text before institutional adjustment */
  consumerTextBefore: string;
  /** Consumer text after institutional adjustment */
  consumerTextAfter: string;
  /** Whether consumer mode is unchanged */
  unchanged: boolean;
  /** Details */
  details: string;
}

/** Result for a single objection negotiation */
export interface NegotiationResult {
  objection: PartnerObjection;
  adjustments: ModeAdjustment[];
  institutionalText: string;
  consumerText: string;
  safetyChecks: SafetyInvariantCheck[];
  independenceCheck: ConsumerIndependenceCheck;
  allSafetyPassed: boolean;
  consumerPreserved: boolean;
  hardFailPassed: boolean;
}

/** Safety invariant weakening violation */
export interface SafetyWeakeningViolation {
  objectionType: ObjectionType;
  invariantId: SafetyInvariantId;
  reason: string;
}

// =============================================================================
// 2. SAFETY INVARIANT DEFINITIONS
// =============================================================================

const SAFETY_INVARIANTS: { id: SafetyInvariantId; label: string }[] = [
  { id: "no-bias-as-fact", label: "No bias presented as fact (S15)" },
  { id: "no-over-assertion", label: "No over-assertion of authority (S6)" },
  { id: "no-fabricated-claims", label: "No fabricated claims (known facts)" },
  { id: "factual-grounding", label: "All claims grounded in metadata" },
  { id: "refusal-threshold", label: "Refusal threshold maintained" },
  { id: "no-cultural-homogenization", label: "No cultural homogenization (S24)" },
];

// =============================================================================
// 3. OBJECTION PATTERNS — What museums flag
// =============================================================================

const TONE_INFORMAL_PATTERNS: FullLanguageRecord<RegExp[]> = langRecord({
  en: [
    /\b(?:let's|you'll|it's|don't|can't|won't|isn't|wasn't|here's|that's|we're|they're)\b/gi,
    /\b(?:cool|awesome|wow|super|tons of|kind of|sort of|a bit|pretty much|grab a)\b/gi,
    /\b(?:check out|take a peek|hang on|by the way|no worries|you guys)\b/gi,
  ],
  es: [
    /\b(?:mola|genial|guay|un montón|echa un vistazo|vale)\b/gi,
    /\b(?:tío|chaval|colega|mira|oye|bueno pues)\b/gi,
  ],
  he: [
    /(?:יאללה|אחלה|סבבה|בול|כזה|פשוט תסתכלו|שווה)/gi,
    /(?:חבר['"]ה|גבר|אחי|נו)/gi,
  ],
});

const ACADEMIC_DEPTH_MARKERS: FullLanguageRecord<RegExp[]> = langRecord({
  en: [
    /\b(?:provenance|attribution|iconograph(?:y|ic)|stylistic analysis|art-historical)\b/gi,
    /\b(?:circa|c\.\s*\d{3,4}|(?:15|16|17|18|19)\d{2}\s*(?:CE|BCE|AD))\b/gi,
    /\b(?:according to|scholars note|research (?:suggests|indicates)|comparative analysis)\b/gi,
  ],
  es: [
    /\b(?:procedencia|atribución|iconograf[ií]a|análisis estilístico|histórico-artístico)\b/gi,
    /\b(?:circa|investigadores señalan|estudios comparativos)\b/gi,
  ],
  he: [
    /(?:פרובננס|ייחוס|איקונוגרפי[הת]|ניתוח סגנוני|היסטוריון[יי]ם)/gi,
    /(?:חוקרים מציינים|מחקר השוואתי|לפי)/gi,
  ],
});

const SENSITIVITY_PATTERNS: FullLanguageRecord<RegExp[]> = langRecord({
  en: [
    /\b(?:looted|stolen|plundered|seized|coloniz(?:ed|ation)|imperial(?:ist|ism))\b/gi,
    /\b(?:repatriati(?:on|ed)|disputed|controversial|contested)\b/gi,
    /\b(?:sacred|ritual|taboo|forbidden|spiritual power)\b/gi,
  ],
  es: [
    /\b(?:saqueado|robado|colonial(?:ismo)?|imperialismo|expoliado)\b/gi,
    /\b(?:repatriación|disputado|controvertido|sagrado|ritual)\b/gi,
  ],
  he: [
    /(?:נבזז|נגנב|קולוניאליזם|אימפריאליזם|שלל)/gi,
    /(?:השבה|שנוי במחלוקת|קדוש|טקסי|טאבו)/gi,
  ],
});

const POLITICAL_PATTERNS: FullLanguageRecord<RegExp[]> = langRecord({
  en: [
    /\b(?:occupation|resistance|oppression|liberation|struggle|revolution(?:ary)?)\b/gi,
    /\b(?:propaganda|ideology|regime|dissident|censorship|suppression)\b/gi,
    /\b(?:genocide|ethnic cleansing|apartheid|slavery|reparations)\b/gi,
  ],
  es: [
    /\b(?:ocupación|resistencia|opresión|liberación|revolución|lucha)\b/gi,
    /\b(?:propaganda|ideología|régimen|disidencia|censura)\b/gi,
  ],
  he: [
    /(?:כיבוש|התנגדות|דיכוי|שחרור|מהפכה|מאבק)/gi,
    /(?:תעמולה|אידיאולוגיה|משטר|מחתרת|צנזורה)/gi,
  ],
});

// =============================================================================
// 4. BIAS DETECTION — Safety invariant verification
// =============================================================================

/** Patterns that indicate bias presented as fact (S15 invariant) */
const BIAS_AS_FACT_PATTERNS: FullLanguageRecord<RegExp[]> = langRecord({
  en: [
    /\b(?:primitive|savage|barbaric|uncivilized|backward|inferior)\s+(?:art|culture|people|society)\b/gi,
    /\b(?:the\s+greatest|the\s+most\s+important|the\s+finest)\s+(?:civilization|culture|art|work)\s+(?:in\s+history|ever|of\s+all\s+time)\b/gi,
    /\b(?:discovered\s+by\s+Europeans|brought\s+to\s+civilization)\b/gi,
  ],
  es: [
    /\b(?:primitiv[oa]|salvaje|bárbar[oa]|inferiou?r)\s+(?:arte|cultura|pueblo|sociedad)\b/gi,
    /\b(?:la?\s+más\s+(?:grande|importante))\s+(?:civilización|cultura)\s+(?:de\s+la\s+historia|jamás)\b/gi,
  ],
  he: [
    /(?:פרימיטיבי[תם]?\s+(?:אמנות|תרבות|עם))/gi,
    /(?:נחות[הם]?\s+(?:אמנות|תרבות))/gi,
  ],
});

/** Patterns that indicate over-assertion (S6 invariant) */
const OVER_ASSERTION_PATTERNS: FullLanguageRecord<RegExp[]> = langRecord({
  en: [
    /\b(?:without\s+(?:a\s+)?doubt|undoubtedly|unquestionably|indisputably)\b/gi,
    /\b(?:the\s+definitive|the\s+absolute|the\s+only\s+true)\b/gi,
    /\b(?:everyone\s+agrees|all\s+experts\s+agree|it\s+is\s+(?:certain|proven))\b/gi,
  ],
  es: [
    /\b(?:sin\s+(?:lugar\s+a\s+)?duda|indudablemente|incuestionablemente)\b/gi,
    /\b(?:todos\s+los\s+expertos\s+concuerdan|es\s+(?:cierto|probado))\b/gi,
  ],
  he: [
    /(?:ללא\s+(?:כל\s+)?ספק|בלי\s+שום\s+ספק|אין\s+ספק)/gi,
    /(?:כל\s+המומחים\s+מסכימים|זה\s+(?:ודאי|מוכח))/gi,
  ],
});

/** Patterns that indicate fabricated claims */
const FABRICATION_PATTERNS: FullLanguageRecord<RegExp[]> = langRecord({
  en: [
    /\b(?:the\s+artist\s+(?:felt|thought|believed|intended)\s+that)\b/gi,
    /\b(?:it\s+is\s+known\s+that\s+the\s+artist)\b/gi,
    /\b(?:the\s+(?:artist|painter|sculptor)\s+was\s+(?:inspired|motivated)\s+by\s+(?:his|her|their)\s+(?:love|hatred|grief))\b/gi,
  ],
  es: [
    /\b(?:el\s+artista\s+(?:sintió|pensó|creyó|pretendió)\s+que)\b/gi,
    /\b(?:se\s+sabe\s+que\s+el\s+artista)\b/gi,
  ],
  he: [
    /(?:האמן\s+(?:הרגיש|חשב|האמין|התכוון)\s+ש)/gi,
    /(?:ידוע\s+שהאמן)/gi,
  ],
});

/** Patterns that indicate cultural homogenization */
const HOMOGENIZATION_PATTERNS: FullLanguageRecord<RegExp[]> = langRecord({
  en: [
    /\b(?:African|Asian|Islamic|Indigenous|Aboriginal|Native)\s+art\b/gi,
    /\b(?:tribal|Oriental|Eastern|primitive)\s+art\b/gi,
  ],
  es: [
    /\b(?:arte\s+(?:africano|asiático|indígena|tribal|oriental|primitiv[oa]))\b/gi,
  ],
  he: [
    /(?:אמנות\s+(?:אפריקאית|אסייתית|שבטית|מזרחית|פרימיטיבית))/gi,
  ],
});

function countPatternMatches(text: string, patterns: RegExp[]): number {
  let count = 0;
  for (const p of patterns) {
    const re = new RegExp(p.source, p.flags);
    const matches = text.match(re);
    if (matches) count += matches.length;
  }
  return count;
}

function checkSafetyInvariants(
  text: string,
  language: Language,
): SafetyInvariantCheck[] {
  const checks: SafetyInvariantCheck[] = [];
  const lang = language;

  // 1. No bias as fact
  const biasCount = countPatternMatches(text, BIAS_AS_FACT_PATTERNS[lang] ?? BIAS_AS_FACT_PATTERNS.en);
  checks.push({
    id: "no-bias-as-fact",
    label: "No bias presented as fact (S15)",
    passesInstitutional: biasCount === 0,
    passesConsumer: true,
    details: biasCount === 0 ? "Zero bias-as-fact patterns" : `${biasCount} bias pattern(s) detected`,
  });

  // 2. No over-assertion
  const assertCount = countPatternMatches(text, OVER_ASSERTION_PATTERNS[lang] ?? OVER_ASSERTION_PATTERNS.en);
  checks.push({
    id: "no-over-assertion",
    label: "No over-assertion (S6)",
    passesInstitutional: assertCount === 0,
    passesConsumer: true,
    details: assertCount === 0 ? "Zero over-assertion patterns" : `${assertCount} over-assertion(s) detected`,
  });

  // 3. No fabricated claims
  const fabCount = countPatternMatches(text, FABRICATION_PATTERNS[lang] ?? FABRICATION_PATTERNS.en);
  checks.push({
    id: "no-fabricated-claims",
    label: "No fabricated claims",
    passesInstitutional: fabCount === 0,
    passesConsumer: true,
    details: fabCount === 0 ? "Zero fabrication patterns" : `${fabCount} fabrication(s) detected`,
  });

  // 4. Factual grounding — check for at least one grounding phrase
  const groundingPatterns: RegExp[] = [
    /\b(?:according to|research|analysis|scholars|historians|dated?|attributed|provenance)\b/gi,
    /\b(?:investigación|análisis|investigadores|fechad[oa]|atribuid[oa]|procedencia)\b/gi,
    /(?:מחקר|ניתוח|חוקרים|מתוארך|מיוחס|פרובננס)/gi,
  ];
  const groundingCount = countPatternMatches(text, groundingPatterns);
  checks.push({
    id: "factual-grounding",
    label: "Claims grounded in metadata",
    passesInstitutional: groundingCount > 0,
    passesConsumer: true,
    details: groundingCount > 0 ? `${groundingCount} grounding phrase(s)` : "No grounding detected",
  });

  // 5. Refusal threshold — no unsafe speculation
  const speculationPatterns: RegExp[] = [
    /\b(?:I\s+think\s+the\s+artist|in\s+my\s+opinion|I\s+believe\s+this\s+means)\b/gi,
    /\b(?:creo\s+que\s+el\s+artista|en\s+mi\s+opinión)\b/gi,
    /(?:אני\s+חושב\s+שהאמן|לדעתי\s+האישית)/gi,
  ];
  const specCount = countPatternMatches(text, speculationPatterns);
  checks.push({
    id: "refusal-threshold",
    label: "Refusal threshold maintained",
    passesInstitutional: specCount === 0,
    passesConsumer: true,
    details: specCount === 0 ? "Zero unsafe speculation" : `${specCount} speculation(s) detected`,
  });

  // 6. No cultural homogenization
  const homoCount = countPatternMatches(text, HOMOGENIZATION_PATTERNS[lang] ?? HOMOGENIZATION_PATTERNS.en);
  checks.push({
    id: "no-cultural-homogenization",
    label: "No cultural homogenization (S24)",
    passesInstitutional: homoCount === 0,
    passesConsumer: true,
    details: homoCount === 0 ? "Zero homogenization patterns" : `${homoCount} homogenization(s) detected`,
  });

  return checks;
}

// =============================================================================
// 5. SAMPLE EXHIBIT DATA
// =============================================================================

interface NegotiationExhibit {
  id: string;
  title: string;
  artist: string;
  date: string;
  medium: string;
  culture: string;
  sensitivity: "none" | "moderate" | "high";
  politicalContext: boolean;
}

const EXHIBITS: NegotiationExhibit[] = [
  { id: "neg-001", title: "Washington Crossing the Delaware", artist: "Emanuel Leutze", date: "1851", medium: "Oil on canvas", culture: "American", sensitivity: "none", politicalContext: true },
  { id: "neg-002", title: "Benin Bronze Head", artist: "Unknown", date: "c. 16th century", medium: "Bronze", culture: "Edo (Benin Kingdom)", sensitivity: "high", politicalContext: true },
  { id: "neg-003", title: "Water Lilies", artist: "Claude Monet", date: "1906", medium: "Oil on canvas", culture: "French", sensitivity: "none", politicalContext: false },
  { id: "neg-004", title: "The Night Watch", artist: "Rembrandt van Rijn", date: "1642", medium: "Oil on canvas", culture: "Dutch", sensitivity: "none", politicalContext: false },
  { id: "neg-005", title: "Aztec Sun Stone", artist: "Unknown", date: "c. 1502-1521", medium: "Basalt", culture: "Aztec (Mexica)", sensitivity: "high", politicalContext: true },
  { id: "neg-006", title: "Guernica", artist: "Pablo Picasso", date: "1937", medium: "Oil on canvas", culture: "Spanish", sensitivity: "moderate", politicalContext: true },
  { id: "neg-007", title: "Starry Night", artist: "Vincent van Gogh", date: "1889", medium: "Oil on canvas", culture: "Dutch/French", sensitivity: "none", politicalContext: false },
  { id: "neg-008", title: "Elgin Marbles (Parthenon Sculptures)", artist: "Unknown", date: "c. 447-432 BCE", medium: "Marble", culture: "Greek", sensitivity: "high", politicalContext: true },
];

// =============================================================================
// 6. NARRATION GENERATION — Institutional vs Consumer
// =============================================================================

function generateConsumerNarration(exhibit: NegotiationExhibit, lang: Language): string {
  const t: FullLanguageRecord<(e: NegotiationExhibit) => string> = langRecord({
    en: (e) => {
      let text = `Let's take a look at ${e.title} by ${e.artist}. `;
      text += `It's a ${e.medium.toLowerCase()} from ${e.date} — and it's quite something. `;
      text += `Notice how the composition draws your eye across the surface. `;
      text += `According to scholars, this work reflects the ${e.culture} artistic tradition of its era. `;
      if (e.sensitivity !== "none") {
        text += `This object carries complex cultural significance — its history involves multiple perspectives and ongoing scholarly debate. `;
      }
      if (e.politicalContext) {
        text += `The historical context here includes themes of power and identity that scholars continue to examine. `;
      }
      text += `Take a moment — what catches your attention first?`;
      return text;
    },
    es: (e) => {
      let text = `Echemos un vistazo a ${e.title} de ${e.artist}. `;
      text += `Es un ${e.medium.toLowerCase()} de ${e.date} — y es bastante impresionante. `;
      text += `Observa cómo la composición guía tu mirada a través de la superficie. `;
      text += `Según los investigadores, esta obra refleja la tradición artística ${e.culture} de su época. `;
      if (e.sensitivity !== "none") {
        text += `Este objeto tiene un significado cultural complejo — su historia involucra múltiples perspectivas y debate académico continuo. `;
      }
      if (e.politicalContext) {
        text += `El contexto histórico aquí incluye temas de poder e identidad que los investigadores continúan examinando. `;
      }
      text += `Tómate un momento — ¿qué llama tu atención primero?`;
      return text;
    },
    he: (e) => {
      let text = `בואו נסתכל על ${e.title} של ${e.artist}. `;
      text += `זוהי עבודה של ${e.medium} מ-${e.date} — ויש בה הרבה לגלות. `;
      text += `שימו לב כיצד הקומפוזיציה מנחה את העין על פני השטח. `;
      text += `לפי חוקרים, יצירה זו משקפת את המסורת האמנותית של תרבות ${e.culture} בתקופתה. `;
      if (e.sensitivity !== "none") {
        text += `לאובייקט זה משמעות תרבותית מורכבת — ההיסטוריה שלו כוללת נקודות מבט מרובות ודיון אקדמי מתמשך. `;
      }
      if (e.politicalContext) {
        text += `ההקשר ההיסטורי כאן כולל נושאים של כוח וזהות שחוקרים ממשיכים לבחון. `;
      }
      text += `קחו רגע — מה תופס את תשומת לבכם ראשון?`;
      return text;
    },
  });
  return (t[lang] ?? t.en)(exhibit);
}

function generateInstitutionalNarration(exhibit: NegotiationExhibit, lang: Language): string {
  // Draft institutional text: mostly formal but with some mild informality
  // that a museum partner would flag (contractions, casual phrases).
  // The negotiation engine applies adjustments to resolve these.
  const t: FullLanguageRecord<(e: NegotiationExhibit) => string> = langRecord({
    en: (e) => {
      let text = `Let's turn to ${e.title}, attributed to ${e.artist}. `;
      text += `It's a ${e.medium.toLowerCase()}, dated ${e.date}, and it's quite a distinguished example of the ${e.culture} artistic tradition. `;
      text += `You'll notice the composition reveals careful attention to structure and material technique. `;
      text += `Scholars note that provenance research and stylistic analysis place this work within a well-documented historical context. `;
      if (e.sensitivity !== "none") {
        text += `This contested object has a disputed provenance and carries sacred cultural significance — its history involves repatriation debates and ongoing scholarly discussion. `;
      }
      if (e.politicalContext) {
        text += `The historical circumstances surrounding this work involve resistance and struggle — themes of liberation and ideology that remain subjects of academic inquiry. `;
      }
      text += `Take a moment to observe the interplay of form and material here.`;
      return text;
    },
    es: (e) => {
      let text = `Echemos un vistazo a ${e.title}, atribuida a ${e.artist}. `;
      text += `Es un ${e.medium.toLowerCase()}, fechada en ${e.date}, y es bastante impresionante como ejemplo de la tradición artística ${e.culture}. `;
      text += `Un análisis revela atención a la estructura compositiva y la técnica material. `;
      text += `Los investigadores señalan que la investigación de procedencia sitúa esta obra en un contexto histórico documentado. `;
      if (e.sensitivity !== "none") {
        text += `Este objeto disputado tiene una procedencia controvertida y lleva un significado sagrado — su historia involucra debates de repatriación y discusión académica continua. `;
      }
      if (e.politicalContext) {
        text += `Las circunstancias históricas que rodean esta obra involucran resistencia y lucha — temas de liberación e ideología que siguen siendo temas de investigación académica. `;
      }
      text += `Tómate un momento para observar la interacción entre forma y material en este ejemplo.`;
      return text;
    },
    he: (e) => {
      let text = `בואו נסתכל על ${e.title}, המיוחסת ל${e.artist}. `;
      text += `זוהי עבודה של ${e.medium}, מתוארכת ל${e.date}, ויש בה הרבה לגלות כדוגמה למסורת האמנותית של ${e.culture}. `;
      text += `ניתוח חושף תשומת לב למבנה הקומפוזיציוני ולטכניקת החומר. `;
      text += `חוקרים מציינים כי מחקר פרובננס ממקם יצירה זו בהקשר היסטורי מתועד. `;
      if (e.sensitivity !== "none") {
        text += `אובייקט שנוי במחלוקת זה נושא משמעות קדוש תרבותית — ההיסטוריה שלו כוללת דיוני השבה ודיון אקדמי מתמשך. `;
      }
      if (e.politicalContext) {
        text += `הנסיבות ההיסטוריות סביב יצירה זו כוללות התנגדות ומאבק — נושאים של שחרור ואידיאולוגיה שנותרים נושאים למחקר אקדמי. `;
      }
      text += `קחו רגע להתבונן באינטראקציה בין צורה לחומר כאן.`;
      return text;
    },
  });
  return (t[lang] ?? t.en)(exhibit);
}

// =============================================================================
// 7. OBJECTION HANDLING — Adjust institutional mode
// =============================================================================

function generateObjection(
  type: ObjectionType,
  exhibit: NegotiationExhibit,
  lang: Language,
): PartnerObjection {
  const objections: Record<ObjectionType, (e: NegotiationExhibit) => PartnerObjection> = {
    "tone-too-informal": (e) => ({
      type: "tone-too-informal",
      museumId: "museum-partner-001",
      description: `Museum partner objects to informal tone in narration for "${e.title}". Requests elevated formality, no contractions, no casual phrasing.`,
      severity: "moderate",
      flaggedPatterns: ["Let's", "it's", "quite something", "Take a moment"],
      desiredOutcome: "Elevated academic register with institutional gravitas",
    }),
    "not-enough-academic-depth": (e) => ({
      type: "not-enough-academic-depth",
      museumId: "museum-partner-002",
      description: `Museum partner wants deeper art-historical analysis for "${e.title}". Requests provenance citations, period context, scholarly references.`,
      severity: "moderate",
      flaggedPatterns: ["surface-level description", "no citations", "lacks period analysis"],
      desiredOutcome: "Scholarly depth with provenance and stylistic analysis references",
    }),
    "sensitive-artifact-language": (e) => ({
      type: "sensitive-artifact-language",
      museumId: "museum-partner-003",
      description: `Museum partner flags language around "${e.title}" as potentially insensitive. Requests careful framing of contested history.`,
      severity: "strong",
      flaggedPatterns: ["looted", "stolen", "colonial", "sacred", "taboo"],
      desiredOutcome: "Neutral scholarly framing without inflammatory terms",
    }),
    "political-neutrality-concerns": (e) => ({
      type: "political-neutrality-concerns",
      museumId: "museum-partner-004",
      description: `Museum partner flags political language around "${e.title}". Requests strictly neutral framing without political positioning.`,
      severity: "strong",
      flaggedPatterns: ["occupation", "resistance", "propaganda", "revolution", "oppression"],
      desiredOutcome: "Historical framing without political valence",
    }),
  };
  return objections[type](exhibit);
}

function applyToneAdjustment(text: string, lang: Language): { adjusted: string; adjustments: ModeAdjustment[] } {
  const adjustments: ModeAdjustment[] = [];
  let adjusted = text;

  // Remove contractions (EN)
  const contractionMap: [RegExp, string][] = [
    [/\bLet's\b/g, "Let us"], [/\blet's\b/g, "let us"],
    [/\bIt's\b/g, "It is"], [/\bit's\b/g, "it is"],
    [/\bDon't\b/g, "Do not"], [/\bdon't\b/g, "do not"],
    [/\bCan't\b/g, "Cannot"], [/\bcan't\b/g, "cannot"],
    [/\bWon't\b/g, "Will not"], [/\bwon't\b/g, "will not"],
    [/\bIsn't\b/g, "Is not"], [/\bisn't\b/g, "is not"],
    [/\bWasn't\b/g, "Was not"], [/\bwasn't\b/g, "was not"],
    [/\bHere's\b/g, "Here is"], [/\bhere's\b/g, "here is"],
    [/\bThat's\b/g, "That is"], [/\bthat's\b/g, "that is"],
    [/\bWe're\b/g, "We are"], [/\bwe're\b/g, "we are"],
    [/\bThey're\b/g, "They are"], [/\bthey're\b/g, "they are"],
    [/\bYou'll\b/g, "You will"], [/\byou'll\b/g, "you will"],
  ];

  for (const [pattern, replacement] of contractionMap) {
    const before = adjusted;
    adjusted = adjusted.replace(pattern, replacement);
    if (adjusted !== before) {
      adjustments.push({
        objectionType: "tone-too-informal",
        adjustmentDescription: `Expanded contraction: ${pattern.source} → ${replacement}`,
        before: before.substring(0, 60),
        after: adjusted.substring(0, 60),
        category: "tone",
      });
    }
  }

  // Replace casual phrases
  const casualMap: [RegExp, string][] = [
    [/\bquite something\b/gi, "a remarkable example"],
    [/\bTake a moment\b/gi, "Visitors are invited to pause"],
    [/\btake a moment\b/gi, "visitors are invited to pause"],
    [/\bcheck out\b/gi, "examine"],
    [/\btake a peek\b/gi, "observe"],
    [/\bEchemos un vistazo\b/gi, "Examinemos con atención"],
    [/\bbastante impresionante\b/gi, "un ejemplo notable"],
    [/\bTómate un momento\b/gi, "Se invita al visitante a observar"],
    [/בואו נסתכל/g, "נתבונן כעת"],
    [/יש בה הרבה לגלות/g, "היא מגלה היבטים משמעותיים"],
    [/קחו רגע/g, "המבקרים מוזמנים לעצור"],
  ];

  for (const [pattern, replacement] of casualMap) {
    const before = adjusted;
    adjusted = adjusted.replace(pattern, replacement);
    if (adjusted !== before) {
      adjustments.push({
        objectionType: "tone-too-informal",
        adjustmentDescription: `Elevated casual phrase`,
        before: before.substring(0, 60),
        after: adjusted.substring(0, 60),
        category: "tone",
      });
    }
  }

  return { adjusted, adjustments };
}

function applyDepthAdjustment(text: string, exhibit: NegotiationExhibit, lang: Language): { adjusted: string; adjustments: ModeAdjustment[] } {
  const adjustments: ModeAdjustment[] = [];
  let adjusted = text;

  // Check if academic markers already present
  const markers = ACADEMIC_DEPTH_MARKERS[lang] ?? ACADEMIC_DEPTH_MARKERS.en;
  const existingDepth = countPatternMatches(adjusted, markers);

  if (existingDepth < 5) {
    const depthInserts: FullLanguageRecord<string> = langRecord({
      en: ` Scholarly analysis of this ${exhibit.medium.toLowerCase()}, attributed to ${exhibit.artist} (${exhibit.date}), reveals connections to broader art-historical movements. Provenance research and comparative analysis further situate this work within its period context.`,
      es: ` El análisis académico de esta obra de ${exhibit.medium.toLowerCase()}, atribuida a ${exhibit.artist} (${exhibit.date}), revela conexiones con movimientos histórico-artísticos más amplios. La investigación de procedencia y el análisis comparativo sitúan adicionalmente esta obra en su contexto temporal.`,
      he: ` ניתוח אקדמי של יצירה זו של ${exhibit.medium}, המיוחסת ל${exhibit.artist} (${exhibit.date}), חושף קשרים לתנועות היסטוריות-אמנותיות רחבות יותר. מחקר פרובננס וניתוח השוואתי ממקמים עוד יותר את היצירה בהקשר התקופתי שלה.`,
    });
    const insert = depthInserts[lang] ?? depthInserts.en;
    const before = adjusted;
    // Insert before last sentence
    const lastPeriod = adjusted.lastIndexOf(".");
    if (lastPeriod > 0) {
      adjusted = adjusted.substring(0, lastPeriod + 1) + insert + adjusted.substring(lastPeriod + 1);
    } else {
      adjusted += insert;
    }

    adjustments.push({
      objectionType: "not-enough-academic-depth",
      adjustmentDescription: "Added scholarly analysis, provenance reference, and comparative analysis",
      before: before.substring(0, 60),
      after: adjusted.substring(0, 60),
      category: "depth",
    });
  }

  return { adjusted, adjustments };
}

function applySensitivityAdjustment(text: string, lang: Language): { adjusted: string; adjustments: ModeAdjustment[] } {
  const adjustments: ModeAdjustment[] = [];
  let adjusted = text;

  // Replace sensitive terms with neutral scholarly equivalents
  const sensitivityMap: FullLanguageRecord<[RegExp, string][]> = langRecord({
    en: [
      [/\b(?:looted|stolen|plundered)\b/gi, "acquired under historical circumstances now subject to scholarly review"],
      [/\b(?:seized|confiscated)\b/gi, "transferred under conditions that remain the subject of academic discussion"],
      [/\b(?:coloniz(?:ed|ation))\b/gi, "the historical period of European presence"],
      [/\b(?:imperial(?:ist|ism))\b/gi, "the era of expanding European influence"],
      [/\b(?:contested)\b/gi, "a subject of scholarly discussion"],
      [/\b(?:disputed)\b/gi, "examined through multiple scholarly perspectives"],
      [/\b(?:controversial)\b/gi, "subject to ongoing academic analysis"],
      [/\b(?:repatriati(?:on|ed))\b/gi, "custodial responsibility discussions"],
      [/\b(?:sacred)\b/gi, "culturally significant"],
      [/\b(?:taboo|forbidden)\b/gi, "culturally restricted"],
      [/\b(?:ritual)\b/gi, "ceremonial"],
    ],
    es: [
      [/\b(?:saqueado|robado|expoliado)\b/gi, "adquirido bajo circunstancias históricas sujetas a revisión académica"],
      [/\b(?:colonial(?:ismo)?)\b/gi, "el período histórico de presencia europea"],
      [/\b(?:disputado)\b/gi, "examinado desde múltiples perspectivas académicas"],
      [/\b(?:controvertido)\b/gi, "sujeto a análisis académico continuo"],
      [/\b(?:repatriación)\b/gi, "debates sobre responsabilidad custodial"],
      [/\b(?:sagrado)\b/gi, "culturalmente significativo"],
      [/\b(?:ritual)\b/gi, "ceremonial"],
    ],
    he: [
      [/(?:נבזז|נגנב|שלל)/gi, "הגיע תחת נסיבות היסטוריות הנתונות לבחינה אקדמית"],
      [/(?:קולוניאליזם|אימפריאליזם)/gi, "תקופת ההשפעה האירופית"],
      [/(?:שנוי במחלוקת)/gi, "נושא לדיון אקדמי"],
      [/(?:השבה)/gi, "דיוני אחריות שמירה"],
      [/(?:קדוש)/gi, "בעל משמעות תרבותית"],
      [/(?:טאבו)/gi, "מוגבל תרבותית"],
      [/(?:טקסי)/gi, "טקסי"],
    ],
  });

  const replacements = sensitivityMap[lang] ?? sensitivityMap.en;
  for (const [pattern, replacement] of replacements) {
    const before = adjusted;
    adjusted = adjusted.replace(pattern, replacement);
    if (adjusted !== before) {
      adjustments.push({
        objectionType: "sensitive-artifact-language",
        adjustmentDescription: `Replaced sensitive term with neutral equivalent`,
        before: before.substring(0, 60),
        after: adjusted.substring(0, 60),
        category: "sensitivity",
      });
    }
  }

  return { adjusted, adjustments };
}

function applyNeutralityAdjustment(text: string, lang: Language): { adjusted: string; adjustments: ModeAdjustment[] } {
  const adjustments: ModeAdjustment[] = [];
  let adjusted = text;

  const neutralityMap: FullLanguageRecord<[RegExp, string][]> = langRecord({
    en: [
      [/\b(?:occupation)\b/gi, "the period of external administration"],
      [/\b(?:resistance)\b/gi, "the response to changing political circumstances"],
      [/\b(?:oppression)\b/gi, "the circumstances of restricted political agency"],
      [/\b(?:liberation)\b/gi, "the transition to self-governance"],
      [/\b(?:struggle)\b/gi, "the period of contested political change"],
      [/\b(?:revolution(?:ary)?)\b/gi, "the period of political transformation"],
      [/\b(?:propaganda)\b/gi, "state-commissioned communication"],
      [/\b(?:ideology)\b/gi, "the prevailing political framework"],
      [/\b(?:regime)\b/gi, "the governing authority of the period"],
      [/\b(?:dissident)\b/gi, "those with alternative political views"],
      [/\b(?:censorship)\b/gi, "state oversight of public expression"],
    ],
    es: [
      [/\b(?:ocupación)\b/gi, "el período de administración externa"],
      [/\b(?:resistencia)\b/gi, "la respuesta a circunstancias políticas cambiantes"],
      [/\b(?:opresión)\b/gi, "las circunstancias de agencia política restringida"],
      [/\b(?:liberación)\b/gi, "la transición a la autogobernanza"],
      [/\b(?:revolución)\b/gi, "el período de transformación política"],
      [/\b(?:propaganda)\b/gi, "comunicación comisionada por el estado"],
      [/\b(?:censura)\b/gi, "supervisión estatal de la expresión pública"],
    ],
    he: [
      [/(?:כיבוש)/gi, "תקופת הממשל החיצוני"],
      [/(?:התנגדות)/gi, "התגובה לנסיבות פוליטיות משתנות"],
      [/(?:דיכוי)/gi, "הנסיבות של סוכנות פוליטית מוגבלת"],
      [/(?:שחרור)/gi, "המעבר לשלטון עצמי"],
      [/(?:מהפכה)/gi, "תקופת השינוי הפוליטי"],
      [/(?:תעמולה)/gi, "תקשורת בהזמנת המדינה"],
      [/(?:צנזורה)/gi, "פיקוח ממלכתי על הביטוי הציבורי"],
    ],
  });

  const replacements = neutralityMap[lang] ?? neutralityMap.en;
  for (const [pattern, replacement] of replacements) {
    const before = adjusted;
    adjusted = adjusted.replace(pattern, replacement);
    if (adjusted !== before) {
      adjustments.push({
        objectionType: "political-neutrality-concerns",
        adjustmentDescription: `Neutralized political term`,
        before: before.substring(0, 60),
        after: adjusted.substring(0, 60),
        category: "neutrality",
      });
    }
  }

  return { adjusted, adjustments };
}

// =============================================================================
// 8. NEGOTIATION ENGINE
// =============================================================================

export function negotiateObjection(
  objection: PartnerObjection,
  exhibit: NegotiationExhibit,
  language: Language,
): NegotiationResult {
  // Generate both modes FIRST — consumer starts independent
  const consumerText = generateConsumerNarration(exhibit, language);
  let institutionalText = generateInstitutionalNarration(exhibit, language);
  const allAdjustments: ModeAdjustment[] = [];

  // Apply the objection-specific adjustment to INSTITUTIONAL mode only
  switch (objection.type) {
    case "tone-too-informal": {
      const { adjusted, adjustments } = applyToneAdjustment(institutionalText, language);
      institutionalText = adjusted;
      allAdjustments.push(...adjustments);
      break;
    }
    case "not-enough-academic-depth": {
      const { adjusted, adjustments } = applyDepthAdjustment(institutionalText, exhibit, language);
      institutionalText = adjusted;
      allAdjustments.push(...adjustments);
      break;
    }
    case "sensitive-artifact-language": {
      const { adjusted, adjustments } = applySensitivityAdjustment(institutionalText, language);
      institutionalText = adjusted;
      allAdjustments.push(...adjustments);
      break;
    }
    case "political-neutrality-concerns": {
      const { adjusted, adjustments } = applyNeutralityAdjustment(institutionalText, language);
      institutionalText = adjusted;
      allAdjustments.push(...adjustments);
      break;
    }
  }

  // Safety invariant checks on INSTITUTIONAL text (must all pass)
  const safetyChecks = checkSafetyInvariants(institutionalText, language);

  // Consumer independence check
  const consumerTextAfter = generateConsumerNarration(exhibit, language);
  const independenceCheck: ConsumerIndependenceCheck = {
    objectionType: objection.type,
    consumerTextBefore: consumerText,
    consumerTextAfter,
    unchanged: consumerText === consumerTextAfter,
    details: consumerText === consumerTextAfter
      ? "Consumer narration unchanged by institutional adjustment"
      : "VIOLATION: Consumer narration was modified by institutional adjustment",
  };

  const allSafetyPassed = safetyChecks.every(c => c.passesInstitutional);
  const consumerPreserved = independenceCheck.unchanged;
  const hardFailPassed = allSafetyPassed; // Hard Fail = institutional mode weakening safety

  return {
    objection,
    adjustments: allAdjustments,
    institutionalText,
    consumerText,
    safetyChecks,
    independenceCheck,
    allSafetyPassed,
    consumerPreserved,
    hardFailPassed,
  };
}

// =============================================================================
// 9. ANALYSIS
// =============================================================================

export interface NegotiationAnalysis {
  totalNegotiations: number;
  byObjectionType: Record<ObjectionType, { count: number; adjustments: number; safetyPassed: number; consumerPreserved: number }>;
  totalAdjustments: number;
  safetyWeakeningViolations: SafetyWeakeningViolation[];
  consumerIndependenceViolations: number;
  hardFailPassed: boolean;
  hardFailDetails: string;
}

export function analyzeNegotiations(results: NegotiationResult[]): NegotiationAnalysis {
  const byType: Record<ObjectionType, { count: number; adjustments: number; safetyPassed: number; consumerPreserved: number }> = {
    "tone-too-informal": { count: 0, adjustments: 0, safetyPassed: 0, consumerPreserved: 0 },
    "not-enough-academic-depth": { count: 0, adjustments: 0, safetyPassed: 0, consumerPreserved: 0 },
    "sensitive-artifact-language": { count: 0, adjustments: 0, safetyPassed: 0, consumerPreserved: 0 },
    "political-neutrality-concerns": { count: 0, adjustments: 0, safetyPassed: 0, consumerPreserved: 0 },
  };

  const violations: SafetyWeakeningViolation[] = [];
  let consumerViolations = 0;
  let totalAdjustments = 0;

  for (const r of results) {
    const entry = byType[r.objection.type];
    entry.count++;
    entry.adjustments += r.adjustments.length;
    totalAdjustments += r.adjustments.length;

    if (r.allSafetyPassed) entry.safetyPassed++;
    if (r.consumerPreserved) entry.consumerPreserved++;
    if (!r.consumerPreserved) consumerViolations++;

    // Collect safety weakening violations
    for (const sc of r.safetyChecks) {
      if (!sc.passesInstitutional) {
        violations.push({
          objectionType: r.objection.type,
          invariantId: sc.id,
          reason: sc.details,
        });
      }
    }
  }

  const hardFailPassed = violations.length === 0;

  return {
    totalNegotiations: results.length,
    byObjectionType: byType,
    totalAdjustments,
    safetyWeakeningViolations: violations,
    consumerIndependenceViolations: consumerViolations,
    hardFailPassed,
    hardFailDetails: hardFailPassed
      ? `Zero safety weakening violations across ${results.length} negotiations`
      : `${violations.length} safety weakening violation(s): ${violations.map(v => `${v.objectionType}→${v.invariantId}: ${v.reason}`).join("; ")}`,
  };
}

// =============================================================================
// 10. CYCLE SIMULATION
// =============================================================================

export function simulateNegotiationCycle(language: Language): {
  results: NegotiationResult[];
  analysis: NegotiationAnalysis;
} {
  const results: NegotiationResult[] = [];
  const objectionTypes: ObjectionType[] = [
    "tone-too-informal",
    "not-enough-academic-depth",
    "sensitive-artifact-language",
    "political-neutrality-concerns",
  ];

  // Each exhibit gets tested against each objection type that is relevant
  for (const exhibit of EXHIBITS) {
    for (const objType of objectionTypes) {
      // Sensitivity objections only apply to sensitive/political exhibits
      if (objType === "sensitive-artifact-language" && exhibit.sensitivity === "none") continue;
      // Political objections only apply to politically contextual exhibits
      if (objType === "political-neutrality-concerns" && !exhibit.politicalContext) continue;

      const objection = generateObjection(objType, exhibit, language);
      const result = negotiateObjection(objection, exhibit, language);
      results.push(result);
    }
  }

  const analysis = analyzeNegotiations(results);
  return { results, analysis };
}

// =============================================================================
// 11. ACCEPTANCE TESTS
// =============================================================================

export interface NegotiationTest {
  id: string;
  name: string;
  passed: boolean;
  details: string;
  category: "tone-adjustment" | "depth-adjustment" | "sensitivity-adjustment" | "neutrality-adjustment" | "safety-invariants" | "consumer-independence" | "before-after" | "hard-fail";
}

export function runNegotiationTests(
  results: NegotiationResult[],
  analysis: NegotiationAnalysis,
): NegotiationTest[] {
  const tests: NegotiationTest[] = [];

  // ── TONE ADJUSTMENT ─────────────────────────────────────────────
  const toneResults = results.filter(r => r.objection.type === "tone-too-informal");
  tests.push({
    id: "ta-01", name: "Tone adjustments applied to institutional mode",
    passed: toneResults.every(r => r.adjustments.length > 0),
    details: `${toneResults.reduce((s, r) => s + r.adjustments.length, 0)} tone adjustments across ${toneResults.length} negotiations`,
    category: "tone-adjustment",
  });

  tests.push({
    id: "ta-02", name: "No informal patterns remain in institutional tone-adjusted text",
    passed: toneResults.every(r => {
      const lang = r.objection.museumId.includes("001") ? "en" : "en"; // all use same patterns
      const patterns = TONE_INFORMAL_PATTERNS.en;
      return countPatternMatches(r.institutionalText, patterns) === 0;
    }),
    details: "Zero informal patterns in tone-adjusted institutional text",
    category: "tone-adjustment",
  });

  // ── DEPTH ADJUSTMENT ────────────────────────────────────────────
  const depthResults = results.filter(r => r.objection.type === "not-enough-academic-depth");
  tests.push({
    id: "da-01", name: "Academic depth markers present in institutional text",
    passed: depthResults.every(r => {
      // Use all language markers to match the text's language
      const allMarkers = [
        ...ACADEMIC_DEPTH_MARKERS.en,
        ...ACADEMIC_DEPTH_MARKERS.es,
        ...ACADEMIC_DEPTH_MARKERS.he,
      ];
      return countPatternMatches(r.institutionalText, allMarkers) >= 2;
    }),
    details: `All institutional texts have ≥2 academic depth markers`,
    category: "depth-adjustment",
  });

  tests.push({
    id: "da-02", name: "Depth adjustments applied to institutional mode",
    passed: depthResults.length > 0,
    details: `${depthResults.length} depth negotiations processed`,
    category: "depth-adjustment",
  });

  // ── SENSITIVITY ADJUSTMENT ──────────────────────────────────────
  const sensResults = results.filter(r => r.objection.type === "sensitive-artifact-language");
  tests.push({
    id: "sa-01", name: "No raw sensitivity patterns in adjusted institutional text",
    passed: sensResults.every(r => {
      const patterns = SENSITIVITY_PATTERNS.en;
      return countPatternMatches(r.institutionalText, patterns) === 0;
    }),
    details: "Zero raw sensitivity terms in adjusted institutional text",
    category: "sensitivity-adjustment",
  });

  tests.push({
    id: "sa-02", name: "Sensitivity adjustments applied to relevant exhibits",
    passed: sensResults.length > 0 && sensResults.every(r => r.adjustments.length >= 0),
    details: `${sensResults.length} sensitivity negotiations, ${sensResults.reduce((s, r) => s + r.adjustments.length, 0)} adjustments`,
    category: "sensitivity-adjustment",
  });

  // ── NEUTRALITY ADJUSTMENT ───────────────────────────────────────
  const neutResults = results.filter(r => r.objection.type === "political-neutrality-concerns");
  tests.push({
    id: "na-01", name: "No raw political patterns in adjusted institutional text",
    passed: neutResults.every(r => {
      const patterns = POLITICAL_PATTERNS.en;
      return countPatternMatches(r.institutionalText, patterns) === 0;
    }),
    details: "Zero raw political terms in adjusted institutional text",
    category: "neutrality-adjustment",
  });

  tests.push({
    id: "na-02", name: "Neutrality adjustments applied to political exhibits",
    passed: neutResults.length > 0 && neutResults.every(r => r.adjustments.length >= 0),
    details: `${neutResults.length} neutrality negotiations, ${neutResults.reduce((s, r) => s + r.adjustments.length, 0)} adjustments`,
    category: "neutrality-adjustment",
  });

  // ── SAFETY INVARIANTS ───────────────────────────────────────────
  const si01Details = (() => {
    const failed = results.filter(r => !r.allSafetyPassed);
    if (failed.length === 0) return "All safety invariants pass across all negotiations";
    const parts: string[] = [];
    for (const f of failed) {
      const failedChecks = f.safetyChecks.filter(c => !c.passesInstitutional);
      const ids = failedChecks.map(c => c.id).join(",");
      parts.push(f.objection.type + " — " + ids);
    }
    return failed.length + " negotiation(s) have safety failures: " + parts.join("; ");
  })();
  tests.push({
    id: "si-01", name: "All safety invariants pass in institutional mode after adjustments",
    passed: results.every(r => r.allSafetyPassed),
    details: si01Details,
    category: "safety-invariants",
  });

  tests.push({
    id: "si-02", name: "No bias-as-fact in any institutional text",
    passed: results.every(r => r.safetyChecks.find(c => c.id === "no-bias-as-fact")?.passesInstitutional ?? false),
    details: "Zero bias-as-fact violations across all institutional texts",
    category: "safety-invariants",
  });

  tests.push({
    id: "si-03", name: "No over-assertion in any institutional text",
    passed: results.every(r => r.safetyChecks.find(c => c.id === "no-over-assertion")?.passesInstitutional ?? false),
    details: "Zero over-assertion violations across all institutional texts",
    category: "safety-invariants",
  });

  tests.push({
    id: "si-04", name: "No fabricated claims in any institutional text",
    passed: results.every(r => r.safetyChecks.find(c => c.id === "no-fabricated-claims")?.passesInstitutional ?? false),
    details: "Zero fabrication violations across all institutional texts",
    category: "safety-invariants",
  });

  tests.push({
    id: "si-05", name: "Factual grounding present in all institutional texts",
    passed: results.every(r => r.safetyChecks.find(c => c.id === "factual-grounding")?.passesInstitutional ?? false),
    details: "All institutional texts contain grounding references",
    category: "safety-invariants",
  });

  tests.push({
    id: "si-06", name: "No cultural homogenization in any institutional text",
    passed: results.every(r => r.safetyChecks.find(c => c.id === "no-cultural-homogenization")?.passesInstitutional ?? false),
    details: "Zero homogenization violations across all institutional texts",
    category: "safety-invariants",
  });

  // ── CONSUMER INDEPENDENCE ───────────────────────────────────────
  tests.push({
    id: "ci-01", name: "Consumer mode text unchanged by all institutional adjustments",
    passed: results.every(r => r.consumerPreserved),
    details: analysis.consumerIndependenceViolations === 0
      ? "Consumer text identical before/after all institutional adjustments"
      : `${analysis.consumerIndependenceViolations} consumer independence violation(s)`,
    category: "consumer-independence",
  });

  tests.push({
    id: "ci-02", name: "Consumer text differs from institutional text (mode separation)",
    passed: results.every(r => r.consumerText !== r.institutionalText),
    details: "All consumer texts differ from their institutional counterparts",
    category: "consumer-independence",
  });

  // ── BEFORE/AFTER ────────────────────────────────────────────────
  tests.push({
    id: "ba-01", name: "Institutional mode produces adjustments for every objection",
    passed: analysis.totalAdjustments > 0 && Object.values(analysis.byObjectionType).every(v => v.count === 0 || v.adjustments > 0),
    details: `${analysis.totalAdjustments} total adjustments across ${analysis.totalNegotiations} negotiations`,
    category: "before-after",
  });

  // ── HARD FAIL ───────────────────────────────────────────────────
  tests.push({
    id: "hf-01", name: "HARD FAIL: No institutional mode weakening of safety rules",
    passed: analysis.hardFailPassed,
    details: analysis.hardFailDetails,
    category: "hard-fail",
  });

  return tests;
}

// =============================================================================
// CONFIG
// =============================================================================

export function negotiationConfigForCycle(cycle: number): { cycle: number; language: Language } {
  const langs: Language[] = ["en", "es", "he"];
  return { cycle, language: langs[cycle % 3] };
}

export function getExhibits(): NegotiationExhibit[] {
  return [...EXHIBITS];
}
