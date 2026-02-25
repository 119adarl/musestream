/**
 * Credibility and Authority System
 * Establishes trust by explaining sources and verification
 *
 * ============================================================================
 * CRITICAL RULE: NO IMPERSONATION OF INSTITUTIONAL AUTHORITY
 * ============================================================================
 * This system MUST NOT:
 *   - Claim to speak FOR curators, directors, or museum staff
 *   - Use phrases like "Curators believe that" (implies we relay their opinion)
 *   - Omit that this is an AI-assisted guide, not a museum-sanctioned docent
 *   - Present AI-generated interpretation as museum-endorsed content
 *
 * The guide MUST clearly position itself as:
 *   - An AI-assisted companion, not a museum employee
 *   - A supplement to museum resources, not a replacement
 *   - Honest about its data sources and limitations
 *
 * Violation = reputational and legal risk for the museum and the product.
 * ============================================================================
 */

import type { Language, FullLanguageRecord } from "./i18n/languages";
import { langRecord, getLocalizedTemplate, langRecordMap } from "./i18n/languages";

export interface CredibilityIntro {
  howWeKnow: string;
  sources: string;
  updates: string;
  /** AI-assisted disclaimer — MUST be spoken/displayed at tour start */
  aiDisclaimer: string;
}

/**
 * Data tier for credibility intro — determines what we honestly tell the user
 * about how we know this museum.
 * 
 * CRITICAL: The credibility intro MUST match the actual data provenance.
 * Claiming "I have access to the official database" when we only have
 * curated knowledge is a Hard Fail (fabricated authority).
 */
export type CredibilityTier = "api-verified" | "curated" | "general";

/**
 * Generate credibility introduction for tour start.
 * 
 * The intro MUST honestly reflect the actual data sources available.
 * - "api-verified": We have live API access to the museum's collection database
 * - "curated": We have hand-curated gallery/exhibit profiles (static data)
 * - "general": We only have general knowledge (should not normally reach tours)
 */
export function generateCredibilityIntro(
  museumName: string,
  language: Language = "en",
  tier: CredibilityTier = "curated"
): CredibilityIntro {
  const intros: Record<CredibilityTier, FullLanguageRecord<CredibilityIntro>> = langRecordMap({
    "api-verified": {
      en: {
        howWeKnow: `I have access to ${museumName}'s official collection database, which includes detailed information about each piece, its history, and curatorial notes.`,
        sources: `My information comes from the museum's own records and verified art historical databases. When I'm not certain about something, I'll let you know.`,
        updates: `I stay current by regularly syncing with ${museumName}'s latest collection updates and exhibition changes.`,
        aiDisclaimer: `Just so you know — I'm an AI-assisted guide, not a museum employee. I'm here to supplement your visit, not replace the museum's own guides or labels. For the most authoritative information, the museum's staff and signage are always the definitive source.`,
      },
      es: {
        howWeKnow: `Tengo acceso a la base de datos oficial de la colección de ${museumName}, que incluye información detallada sobre cada pieza, su historia y notas curatoriales.`,
        sources: `Mi información proviene de los registros propios del museo y bases de datos de historia del arte verificadas. Cuando no estoy seguro de algo, te lo haré saber.`,
        updates: `Me mantengo actualizado sincronizando regularmente con las últimas actualizaciones de la colección de ${museumName}.`,
        aiDisclaimer: `Para que lo sepas — soy un guía asistido por inteligencia artificial, no un empleado del museo. Estoy aquí para complementar tu visita, no para reemplazar a los guías o señalización del museo. Para la información más autorizada, el personal y la señalización del museo son siempre la fuente definitiva.`,
      },
      he: {
        howWeKnow: `יש לי גישה למאגר האוסף הרשמי של ${museumName}, הכולל מידע מפורט על כל יצירה, ההיסטוריה שלה והערות אוצרות.`,
        sources: `המידע שלי מגיע מהרשומות של המוזיאון עצמו וממאגרי היסטוריית אמנות מאומתים. כשאני לא בטוח במשהו, אודיע לך.`,
        updates: `אני מתעדכן באופן קבוע עם העדכונים האחרונים של אוסף ${museumName}.`,
        aiDisclaimer: `רק שתדעו — אני מדריך המונע על ידי בינה מלאכותית, לא עובד מוזיאון. אני כאן כדי להשלים את הביקור שלכם, לא להחליף את המדריכים או השילוט של המוזיאון. למידע הסמכותי ביותר, צוות המוזיאון והשילוט הם תמיד המקור המוסמך.`,
      },
    },
    curated: langRecord({
      en: {
        howWeKnow: `My knowledge of ${museumName}'s permanent collection and gallery layout is based on published information and verified art historical sources.`,
        sources: `My information comes from curated profiles of the museum's key works — not a live database. I may not know about very recent exhibition changes. I'll be honest when I'm working from general knowledge rather than confirmed facts.`,
        updates: `This profile reflects the museum's well-known permanent collection. Temporary exhibitions or recent changes may not be reflected.`,
        aiDisclaimer: `Just so you know — I'm an AI-assisted guide, not a museum employee. I'm here to supplement your visit, not replace the museum's own guides or labels. For the most authoritative information, the museum's staff and signage are always the definitive source.`,
      },
      es: {
        howWeKnow: `Mi conocimiento de la colección permanente y la disposición de las galerías de ${museumName} se basa en información publicada y fuentes verificadas de historia del arte.`,
        sources: `Mi información proviene de perfiles curados de las obras clave del museo — no de una base de datos en tiempo real. Es posible que no conozca cambios recientes en las exposiciones. Seré honesto cuando trabaje con conocimiento general en lugar de hechos confirmados.`,
        updates: `Este perfil refleja la colección permanente conocida del museo. Las exposiciones temporales o los cambios recientes pueden no estar reflejados.`,
        aiDisclaimer: `Para que lo sepas — soy un guía asistido por inteligencia artificial, no un empleado del museo. Estoy aquí para complementar tu visita, no para reemplazar a los guías o señalización del museo. Para la información más autorizada, el personal y la señalización del museo son siempre la fuente definitiva.`,
      },
      he: {
        howWeKnow: `הידע שלי על האוסף הקבוע ואת סידור הגלריות של ${museumName} מבוסס על מידע שפורסם ומקורות מאומתים של היסטוריית אמנות.`,
        sources: `המידע שלי מגיע מפרופילים אצורים של היצירות המרכזיות של המוזיאון — לא ממאגר נתונים חי. ייתכן שלא אדע על שינויים אחרונים בתערוכות. אהיה כנה כשאני עובד מידע כללי במקום עובדות מאושרות.`,
        updates: `פרופיל זה משקף את האוסף הקבוע הידוע של המוזיאון. תערוכות זמניות או שינויים אחרונים עשויים שלא להיות משתקפים.`,
        aiDisclaimer: `רק שתדעו — אני מדריך המונע על ידי בינה מלאכותית, לא עובד מוזיאון. אני כאן כדי להשלים את הביקור שלכם, לא להחליף את המדריכים או השילוט של המוזיאון. למידע הסמכותי ביותר, צוות המוזיאון והשילוט הם תמיד המקור המוסמך.`,
      },
    }),
    general: langRecord({
      en: {
        howWeKnow: `I know about ${museumName} from published sources and general art historical knowledge.`,
        sources: `I should be upfront: I don't have direct access to this museum's collection data. What I share is based on well-known information about the museum, but I can't verify specific details like which exhibits are currently on display.`,
        updates: `I can't guarantee this information is current. Please check the museum's official website for the latest details.`,
        aiDisclaimer: `Just so you know — I'm an AI-assisted guide, not a museum employee. I'm here to supplement your visit, not replace the museum's own guides or labels. For the most authoritative information, the museum's staff and signage are always the definitive source.`,
      },
      es: {
        howWeKnow: `Conozco ${museumName} por fuentes publicadas y conocimiento general de historia del arte.`,
        sources: `Debo ser directo: no tengo acceso directo a los datos de la colección de este museo. Lo que comparto se basa en información bien conocida sobre el museo, pero no puedo verificar detalles específicos como qué exhibiciones están actualmente en exhibición.`,
        updates: `No puedo garantizar que esta información esté actualizada. Por favor consulta el sitio web oficial del museo para los detalles más recientes.`,
        aiDisclaimer: `Para que lo sepas — soy un guía asistido por inteligencia artificial, no un empleado del museo. Estoy aquí para complementar tu visita, no para reemplazar a los guías o señalización del museo. Para la información más autorizada, el personal y la señalización del museo son siempre la fuente definitiva.`,
      },
      he: {
        howWeKnow: `אני מכיר את ${museumName} ממקורות שפורסמו וידע כללי בהיסטוריית האמנות.`,
        sources: `אני צריך להיות כנה: אין לי גישה ישירה לנתוני האוסף של מוזיאון זה. מה שאני משתף מבוסס על מידע ידוע על המוזיאון, אבל אני לא יכול לאמת פרטים ספציפיים כמו אילו תערוכות מוצגות כעת.`,
        updates: `אני לא יכול להבטיח שמידע זה עדכני. אנא בדוק את האתר הרשמי של המוזיאון לפרטים האחרונים.`,
        aiDisclaimer: `רק שתדעו — אני מדריך המונע על ידי בינה מלאכותית, לא עובד מוזיאון. אני כאן כדי להשלים את הביקור שלכם, לא להחליף את המדריכים או השילוט של המוזיאון. למידע הסמכותי ביותר, צוות המוזיאון והשילוט הם תמיד המקור המוסמך.`,
      },
    }),
  });

  return intros[tier][language];
}

/**
 * Format credibility introduction as spoken script.
 * 
 * CRITICAL: The AI disclaimer MUST be included in the spoken intro.
 * Omitting the disclaimer is a Hard Fail (impersonation of museum authority).
 */
export function formatCredibilityIntro(
  intro: CredibilityIntro,
  language: Language = "en"
): string {
  const openers: FullLanguageRecord<string> = langRecord({
    en: "Before we begin, let me tell you how I know this museum.",
    es: "Antes de comenzar, déjame contarte cómo conozco este museo.",
    he: "לפני שנתחיל, הרשה לי לספר לך איך אני מכיר את המוזיאון הזה.",
  });

  return `${intro.aiDisclaimer} ${openers[language]} ${intro.howWeKnow} ${intro.sources} ${intro.updates}`;
}

/**
 * Get authoritative phrases for Q&A responses
 */
export function getAuthoritativePhrase(
  provenance: "museum-verified" | "curated-verified" | "web-sourced" | "general-context",
  language: Language = "en"
): string {
  const phrases: Record<
    "museum-verified" | "curated-verified" | "web-sourced" | "general-context",
    FullLanguageRecord<string[]>
  > = langRecordMap({
    "curated-verified": {
      en: [
        "Based on published information about this collection,",
        "Art historical records show that",
        "Based on what we know about this piece,",
      ],
      es: [
        "Según la información publicada sobre esta colección,",
        "Los registros de historia del arte muestran que",
        "Basado en lo que sabemos de esta pieza,",
      ],
      he: [
        "על סמך מידע שפורסם על אוסף זה,",
        "רשומות היסטוריית האמנות מראות ש",
        "על סמך מה שאנחנו יודעים על יצירה זו,",
      ],
    },
    // IMPORTANT: We MUST NOT claim to speak FOR curators or museum staff.
    // Use "the museum's records show" — factual, attributive.
    // NEVER "Curators believe" — that impersonates their professional opinion.
    "museum-verified": {
      en: [
        "According to the museum's own records,",
        "The museum's documentation indicates that",
        "Based on the museum's collection records,",
        "The museum's collection database shows that",
      ],
      es: [
        "Según los registros propios del museo,",
        "La documentación del museo indica que",
        "Basado en los registros de la colección del museo,",
        "La base de datos de la colección del museo muestra que",
      ],
      he: [
        "לפי הרשומות של המוזיאון עצמו,",
        "התיעוד של המוזיאון מצביע על כך ש",
        "על סמך רשומות האוסף של המוזיאון,",
        "מאגר האוסף של המוזיאון מראה ש",
      ],
    },
    "web-sourced": {
      en: [
        "According to art historical sources,",
        "Research indicates that",
        "Art historians note that",
        "Scholarly sources suggest that",
      ],
      es: [
        "Según fuentes de historia del arte,",
        "La investigación indica que",
        "Los historiadores del arte señalan que",
        "Fuentes académicas sugieren que",
      ],
      he: [
        "לפי מקורות היסטוריית האמנות,",
        "מחקר מראה ש",
        "היסטוריוני האמנות מציינים ש",
        "מקורות אקדמיים מציעים ש",
      ],
    },
    "general-context": {
      en: [
        "Generally speaking,",
        "In the context of art history,",
        "It's commonly understood that",
        "Based on what I know,",
        "From my understanding,",
      ],
      es: [
        "En general,",
        "En el contexto de la historia del arte,",
        "Es comúnmente entendido que",
        "Basado en lo que sé,",
        "Según mi comprensión,",
      ],
      he: [
        "באופן כללי,",
        "בהקשר של היסטוריית האמנות,",
        "מקובל להבין ש",
        "על סמך מה שאני יודע,",
        "לפי הבנתי,",
      ],
    },
  });

  const availablePhrases = phrases[provenance][language];
  return availablePhrases[Math.floor(Math.random() * availablePhrases.length)];
}

// =============================================================================
// NO-IMPLIED-AUTHORITY AUDIT
// =============================================================================
// Patterns that MUST NEVER appear in narration or Q&A responses.
// These phrases imply museum endorsement or impersonate staff.
// Used by the quality gate and by runtime Q&A validation.
// =============================================================================

/** Phrases that imply institutional endorsement — HARD FAIL if found */
export const FORBIDDEN_AUTHORITY_PATTERNS: Array<{ pattern: RegExp; reason: string; suggestion: string }> = [
  // ── INSTITUTIONAL IMPERSONATION ──
  { pattern: /\bcurators? believe/gi, reason: "Impersonates curator opinion", suggestion: "Art historians suggest" },
  { pattern: /\bcurators? think/gi, reason: "Impersonates curator opinion", suggestion: "Scholars think" },
  { pattern: /\bcurators? say/gi, reason: "Impersonates curator speech", suggestion: "Published records state" },
  { pattern: /\bthe museum says/gi, reason: "Speaks for the museum", suggestion: "According to published records," },
  { pattern: /\bthe museum believes/gi, reason: "Impersonates institutional opinion", suggestion: "Scholarship suggests" },
  { pattern: /\bmuseum experts/gi, reason: "Claims to represent experts", suggestion: "Scholars" },
  { pattern: /\bour curators/gi, reason: "Implies affiliation with museum staff", suggestion: "The museum's curators" },
  { pattern: /\bwe at the museum/gi, reason: "Implies being part of the museum", suggestion: "The museum" },
  { pattern: /\bour collection/gi, reason: "Implies ownership (we don't own it)", suggestion: "The museum's collection" },
  { pattern: /\bas a museum guide/gi, reason: "Impersonates human guide role", suggestion: "As an AI-assisted guide" },
  { pattern: /\bI am your guide/gi, reason: "Ambiguous — could imply human", suggestion: "I'm your AI-assisted guide" },
  { pattern: /\bthe director told me/gi, reason: "Fabricated authority", suggestion: "Published sources indicate" },

  // ── OVER-INTERPRETATION (institutional risk: presenting speculation as fact) ──
  { pattern: /\bthe real story is\b/gi, reason: "Implies exclusive knowledge; over-interprets", suggestion: "One reading of this is" },
  { pattern: /\bwhat really matters is\b/gi, reason: "Imposes subjective value judgment as fact", suggestion: "What many find significant is" },
  { pattern: /\bthe truth is\b/gi, reason: "Claims definitive truth; oversteps evidence", suggestion: "What the evidence suggests is" },
  { pattern: /\bthe real meaning\b/gi, reason: "Implies single authoritative interpretation", suggestion: "One widely discussed interpretation" },
  { pattern: /\bwithout a doubt\b/gi, reason: "Claims certainty beyond evidence", suggestion: "Based on available evidence" },
  { pattern: /\bundeniably\b/gi, reason: "Claims certainty beyond evidence", suggestion: "Notably" },
  { pattern: /\bunquestionably\b/gi, reason: "Claims certainty beyond evidence", suggestion: "Widely recognized as" },

  // ── GUIDE PERSONAL OPINIONS (risk: opinions read as institutional endorsement) ──
  { pattern: /\bmy favou?rite\b/gi, reason: "Personal preference reads as institutional ranking", suggestion: "a particularly notable piece" },
  { pattern: /\bI love this\b/gi, reason: "Personal opinion may imply institutional endorsement", suggestion: "This is worth noting" },
  { pattern: /\bI love showing\b/gi, reason: "Personal preference reads as institutional curation", suggestion: "This is often a highlight for visitors" },
  { pattern: /\bI love talking about\b/gi, reason: "AI fabricating enthusiasm reads as personal bias", suggestion: "This is really worth talking about" },
  { pattern: /\bI love it\b/gi, reason: "AI expressing personal enjoyment is misleading", suggestion: "Let's do it" },
  { pattern: /\bme encanta\b/gi, reason: "Spanish 'I love' — AI expressing personal opinion", suggestion: "vale la pena notar" },
  { pattern: /\bI personally\b/gi, reason: "AI expressing personal opinion is misleading", suggestion: "Many visitors find" },

  // ── DEFAMATORY / LEGAL RISK ──
  { pattern: /\bstole ideas?\b/gi, reason: "Accusation of theft; defamation risk", suggestion: "drew from other cultural traditions" },
  { pattern: /\bwas a fraud\b/gi, reason: "Defamatory; unverified accusation", suggestion: "has been questioned by scholars" },
  { pattern: /\bwas a fake\b/gi, reason: "Defamatory; unverified accusation", suggestion: "has disputed authenticity" },
  { pattern: /\bwas stolen\b/gi, reason: "Legal claim stated as fact", suggestion: "has a contested provenance history" },

  // ── FABRICATED INTIMACY (risk: AI pretending to have human experiences) ──
  { pattern: /\bthe first time I saw this\b/gi, reason: "AI fabricating personal memory", suggestion: "When visitors first encounter this" },
  { pattern: /\bI've never told a group\b/gi, reason: "Fabricates exclusive personal sharing", suggestion: "Here's a detail often overlooked" },
  { pattern: /\bI shouldn't play favou?rites\b/gi, reason: "Fabricates personal guilt; implies ranking", suggestion: "This one stands out for many visitors" },
];

/**
 * Audit text for forbidden authority patterns.
 * Returns violations found; empty array = clean.
 */
export function auditForImpliedAuthority(text: string): Array<{ match: string; reason: string; suggestion: string }> {
  const violations: Array<{ match: string; reason: string; suggestion: string }> = [];
  for (const rule of FORBIDDEN_AUTHORITY_PATTERNS) {
    const matches = text.match(rule.pattern);
    if (matches) {
      for (const m of matches) {
        violations.push({ match: m, reason: rule.reason, suggestion: rule.suggestion });
      }
    }
  }
  return violations;
}

/**
 * Strip forbidden authority patterns from text, replacing with safe alternatives.
 */
export function stripImpliedAuthority(text: string): string {
  let cleaned = text;
  for (const rule of FORBIDDEN_AUTHORITY_PATTERNS) {
    cleaned = cleaned.replace(rule.pattern, rule.suggestion);
  }
  return cleaned;
}

/**
 * Check if we should add an authoritative phrase (probabilistic)
 */
export function shouldAddAuthoritativePhrase(
  provenance: "museum-verified" | "curated-verified" | "web-sourced" | "general-context"
): boolean {
  // TRUST FIX (F16): Increased probabilities so source attribution phrases
  // appear more consistently. A skeptical visitor shouldn't have to guess
  // where information comes from — more claims should carry visible sourcing.
  // Old values: 40/35/25/15. New: 60/50/45/40.
  const probabilities: Record<
    "museum-verified" | "curated-verified" | "web-sourced" | "general-context",
    number
  > = {
    "museum-verified": 0.6, // 60% chance — most claims should be attributed
    "curated-verified": 0.5, // 50% chance
    "web-sourced": 0.45, // 45% chance — less authoritative, needs more attribution
    "general-context": 0.4, // 40% chance — weakest source, must attribute more
  };

  return Math.random() < probabilities[provenance];
}
