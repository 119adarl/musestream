/**
 * Decolonial Mode — Narration Decolonization Engine
 *
 * This module provides active rewriting tools for stripping colonial framing,
 * Eurocentric defaults, hierarchy language, and over-generalization from
 * museum narration. It also surfaces provenance ethics, repatriation context,
 * and cultural voice where the narration would otherwise default to a
 * European-institutional perspective.
 *
 * NON-NEGOTIABLES:
 * 1. No colonial-era terminology as neutral descriptors ("tribal", "primitive",
 *    "fetish", "idol", "savage", "exotic", "orient/al", "craft" vs "art")
 * 2. No pan-ethnic generalization ("African art", "Asian art", "Indigenous art")
 *    — always specify cultural tradition where possible
 * 3. No implicit hierarchy ("masterpiece", "fine art" vs "craft", "high art",
 *    "genius", "discovered")
 * 4. No universalizing European experience ("timeless beauty", "universal truth",
 *    "the art world")
 * 5. Provenance-aware: acquisition history surfaced, not buried
 * 6. Cultural voice: when possible, reference how the source community
 *    understands the object, not just how Western scholarship categorizes it
 * 7. Living-culture awareness: never treat active traditions as historical relics
 */

import type { Language, FullLanguageRecord } from "./i18n/languages";
import { langRecord, getLocalizedTemplate } from "./i18n/languages";

// =============================================================================
// COLONIAL TERM REPLACEMENT
// =============================================================================

export interface ColonialTermPattern {
  pattern: RegExp;
  replacement: string | ((...args: string[]) => string);
  /** Why this term is problematic */
  rationale: string;
  /** Category for audit reporting */
  category: "hierarchy" | "othering" | "erasure" | "universalizing" | "euphemism" | "acquisition";
}

/**
 * Colonial term patterns — active content rewriting.
 * These catch terms that the social-context tone adjustment might miss
 * (e.g., embedded in longer phrases, or appearing in generated content).
 */
export const COLONIAL_PATTERNS: ColonialTermPattern[] = [
  // ── Hierarchy language ──
  {
    pattern: /\bmaster(?:piece|work)\b/gi,
    replacement: "significant work",
    rationale: "Rooted in European guild hierarchy; positions European aesthetic judgment as universal",
    category: "hierarchy",
  },
  {
    pattern: /\bOld Master(?:s)?\b/g,
    replacement: "European painter from the 14th–18th century",
    rationale: "Assumes a European periodization as the default framework",
    category: "hierarchy",
  },
  {
    pattern: /\b(?:artistic |creative )?genius(?:es)?\b/gi,
    replacement: "maker",
    rationale: "Romantic-era concept that individualizes what were often collective or workshop practices",
    category: "hierarchy",
  },
  {
    pattern: /\bhigh art\b/gi,
    replacement: "art elevated by institutions",
    rationale: "Implies an objective quality hierarchy that maps to European categories",
    category: "hierarchy",
  },
  {
    pattern: /\blow art\b/gi,
    replacement: "art outside institutional recognition",
    rationale: "Devalues practices that don't fit European fine-art taxonomy",
    category: "hierarchy",
  },
  {
    pattern: /\bfine art(?:s)?\s+tradition\b/gi,
    replacement: "European academic art tradition",
    rationale: "Presents European academy categories as a universal standard",
    category: "hierarchy",
  },
  {
    pattern: /\ba fine art(?:s)? form\b/gi,
    replacement: "an art form within the European academic tradition",
    rationale: "Presents European academy categories as a universal standard",
    category: "hierarchy",
  },
  {
    pattern: /\ba fine art(?:s)?\b/gi,
    replacement: "a European academic art",
    rationale: "Presents European academy categories as a universal standard",
    category: "hierarchy",
  },
  {
    pattern: /\bfine art(?:s)?\b/gi,
    replacement: "European academic art",
    rationale: "Presents European academy categories as a universal standard",
    category: "hierarchy",
  },
  {
    pattern: /\bdecorative art(?:s)?\b/gi,
    replacement: "functional and aesthetic practice",
    rationale: "Positions non-European creative production as lesser than 'fine' art",
    category: "hierarchy",
  },
  {
    pattern: /\b(?:mere |just |only )craft(?:s|sman(?:ship)?|speople)?\b/gi,
    replacement: "making tradition",
    rationale: "'Craft' vs 'art' is a European Enlightenment distinction not recognized by many cultures",
    category: "hierarchy",
  },

  // ── Othering language ──
  {
    pattern: /\bprimitive art\b/gi,
    replacement: "art from a tradition outside European categories",
    rationale: "Implies evolutionary hierarchy of cultures",
    category: "othering",
  },
  {
    pattern: /\bprimitive(?:\s+people| culture| society| civilization)?\b/gi,
    replacement: "early society",
    rationale: "'Primitive' implies a lower position on a European evolutionary ladder",
    category: "othering",
  },
  {
    pattern: /\bexotic\b/gi,
    replacement: "culturally distinct",
    rationale: "'Exotic' defines cultures by their distance from a European center",
    category: "othering",
  },
  {
    pattern: /\btribal\s+(art|object|people|mask|society|tradition|practice|pattern|design|culture)\b/gi,
    replacement: "community-based $1",
    rationale: "'Tribal' is a colonial classification that reduces complex societies",
    category: "othering",
  },
  {
    pattern: /\btribal\b/gi,
    replacement: "community-based",
    rationale: "'Tribal' is a colonial classification that reduces complex societies",
    category: "othering",
  },
  {
    pattern: /\bsavage(?:s|ry)?\b/gi,
    replacement: "people from a different tradition",
    rationale: "Colonial-era dehumanization term",
    category: "othering",
  },
  {
    pattern: /\bbarbaric\b/gi,
    replacement: "from a different cultural framework",
    rationale: "Greek/Roman term weaponized to delegitimize non-European cultures",
    category: "othering",
  },
  {
    pattern: /\bOrientalist\s+(?:painter|artist)\b/gi,
    replacement: "painter of European fantasies about the East",
    rationale: "'Orientalist painter' describes a European who projected fantasy onto Eastern cultures",
    category: "othering",
  },
  {
    pattern: /\bOrientalism\b/gi,
    replacement: "Orientalism (Said, 1978)",
    rationale: "Preserve the critical framework with its scholarly attribution",
    category: "othering",
  },
  {
    pattern: /\bOrientalist\b/gi,
    replacement: "European-fantasy",
    rationale: "'Orientalist' as an adjective positions the East as a spectacle",
    category: "othering",
  },
  {
    pattern: /\bOriental\b/gi,
    replacement: "East Asian or Middle Eastern",
    rationale: "'Oriental' defines non-European cultures as 'other' relative to Europe",
    category: "othering",
  },
  {
    pattern: /\bnon-Western\b/gi,
    replacement: "from outside the European tradition",
    rationale: "Defines the majority of the world by what it isn't",
    category: "othering",
  },
  {
    pattern: /\bfetish(?:es|ism)?\b/gi,
    replacement: "power figure",
    rationale: "Portuguese colonial term applied to African religious objects to delegitimize them",
    category: "othering",
  },
  {
    pattern: /\bidol(?:s|atry|atrous)?\b/gi,
    replacement: "sacred figure",
    rationale: "Abrahamic-centric term that delegitimizes other religions' material practices",
    category: "othering",
  },
  {
    pattern: /\btotem(?:ic|s|ism)?\b/gi,
    replacement: "clan emblem",
    rationale: "Misapplied across cultures; specific to Anishinaabe (ototemaan) but used as a catch-all",
    category: "othering",
  },
  {
    pattern: /\bethnic art\b/gi,
    replacement: "art from a specific cultural tradition",
    rationale: "'Ethnic' positions non-white art as the exception",
    category: "othering",
  },
  {
    pattern: /\bnative art\b/gi,
    replacement: "Indigenous artistic practice",
    rationale: "'Native art' as a category erases distinctions between hundreds of sovereign nations",
    category: "othering",
  },

  // ── Erasure language ──
  // NOTE: "discover" in art-appreciation context ("discover a hidden detail")
  // is acceptable. Only catch colonial-encounter usage patterns.
  {
    pattern: /\b(?:Europeans?|Columbus|explorers?|Westerners?|missionaries|conquistadors?) discover(?:ed|y|ies)\b/gi,
    replacement: (match: string) => match.replace(/discover/i, "encounter"),
    rationale: "'Discovery' in colonial context erases the people who were already there",
    category: "erasure",
  },
  {
    pattern: /\bdiscovery of (?:the Americas?|Africa|India|the New World|new lands?|new territories?|new peoples?|the continent)\b/gi,
    replacement: (match: string) => match.replace(/\bdiscovery of\b/i, "arrival in").replace(/the New World/i, "the Americas"),
    rationale: "'Discovery of' + place implies the place didn't exist before Europeans arrived",
    category: "erasure",
  },
  {
    pattern: /\bdiscovered (?:the Americas?|Africa|India|the New World|new lands?|new territories?|the continent)\b/gi,
    replacement: (match: string) => match.replace(/\bdiscovered\b/i, "reached").replace(/the New World/i, "the Americas"),
    rationale: "'Discovered' + place implies the place didn't exist before Europeans arrived",
    category: "erasure",
  },
  {
    pattern: /\bNew World\b/g,
    replacement: "the Americas",
    rationale: "Only 'new' to European arrivals",
    category: "erasure",
  },
  {
    pattern: /\bOld World\b/g,
    replacement: "Afro-Eurasia",
    rationale: "Positions European history as the default timeline",
    category: "erasure",
  },
  {
    pattern: /\bdark continent\b/gi,
    replacement: "Africa",
    rationale: "Colonial fantasy of Africa as unknown/uncivilized",
    category: "erasure",
  },
  {
    pattern: /\bcivilized world\b/gi,
    replacement: "certain societies",
    rationale: "Implies only some societies qualify as 'civilized'",
    category: "erasure",
  },

  // ── Universalizing ──
  {
    pattern: /\buniversal(?:ly)?\s+(?:human |appeal|beauty|truth|language|value)\b/gi,
    replacement: "broadly resonant",
    rationale: "'Universal' often masks Eurocentric aesthetics as human nature",
    category: "universalizing",
  },
  {
    pattern: /\btimeless beauty\b/gi,
    replacement: "enduring aesthetic interest",
    rationale: "'Timeless' erases the specific historical conditions that produced this",
    category: "universalizing",
  },
  {
    pattern: /\bthe art world\b/gi,
    replacement: "the international art market",
    rationale: "'The art world' usually means Euro-American galleries and auction houses",
    category: "universalizing",
  },
  {
    pattern: /\bWestern canon\b/gi,
    replacement: "European institutional canon",
    rationale: "Names the actual geography instead of projecting 'West' as a value system",
    category: "universalizing",
  },
  {
    pattern: /\bWestern tradition\b/gi,
    replacement: "European tradition",
    rationale: "'Western' bundles diverse histories into an ideological identity",
    category: "universalizing",
  },

  // ── Acquisition euphemisms ──
  {
    pattern: /\bacquired (?:by|for) the (?:museum|collection)\b/gi,
    replacement: "came into the museum's possession",
    rationale: "'Acquired' obscures the power dynamics of how objects changed hands",
    category: "acquisition",
  },
  {
    pattern: /\bbrought (?:back|here) from\b/gi,
    replacement: "removed from",
    rationale: "'Brought back' implies the museum is the object's proper home",
    category: "acquisition",
  },
  {
    pattern: /\bcollected (?:during|on|from)\b/gi,
    replacement: "taken during",
    rationale: "'Collected' sanitizes what was often seizure under unequal power",
    category: "acquisition",
  },
];

/**
 * Strip colonial terminology from narration text.
 * Returns the cleaned text and a count of modifications for audit logging.
 */
export function stripColonialTerms(
  text: string,
  language: Language
): { text: string; modifications: number; flagged: string[] } {
  if (language !== "en") return { text, modifications: 0, flagged: [] };

  let result = text;
  let modifications = 0;
  const flagged: string[] = [];

  for (const cp of COLONIAL_PATTERNS) {
    const before = result;
    if (typeof cp.replacement === "function") {
      result = result.replace(cp.pattern, cp.replacement as (...args: string[]) => string);
    } else {
      result = result.replace(cp.pattern, cp.replacement);
    }
    if (result !== before) {
      modifications++;
      flagged.push(cp.category);
    }
  }

  // Clean up whitespace artifacts
  result = result.replace(/\s{2,}/g, " ");
  result = result.replace(/^\s+|\s+$/g, "");

  return { text: result, modifications, flagged };
}

// =============================================================================
// PAN-ETHNIC GENERALIZATION DETECTOR
// =============================================================================

/**
 * Detects pan-ethnic generalizations in narration text.
 * "African art," "Asian art," "Indigenous art" etc. treat entire continents
 * as monoliths. Returns flagged phrases with suggested specificity.
 */
export interface GeneralizationFlag {
  found: string;
  suggestion: string;
  severity: "warning" | "error";
}

const PAN_ETHNIC_PATTERNS: Array<{
  pattern: RegExp;
  suggestion: string;
  severity: "warning" | "error";
}> = [
  {
    pattern: /\bAfrican art\b/gi,
    suggestion: "Specify: Yoruba sculpture, Benin bronze-casting, Kongo power figures, Bamana masking tradition, etc.",
    severity: "error",
  },
  {
    pattern: /\bAsian art\b/gi,
    suggestion: "Specify: Song dynasty celadon, Mughal miniature painting, Japanese ukiyo-e, etc.",
    severity: "error",
  },
  {
    pattern: /\bIndigenous art\b/gi,
    suggestion: "Specify the nation/people: Haida formline design, Navajo weaving, Māori tā moko, etc.",
    severity: "error",
  },
  {
    pattern: /\bNative American art\b/gi,
    suggestion: "Specify the nation: Lakota beadwork, Kwakwaka'wakw masks, Pueblo pottery, etc.",
    severity: "error",
  },
  {
    pattern: /\bMiddle Eastern art\b/gi,
    suggestion: "Specify: Persian miniature, Ottoman tilework, Safavid carpet weaving, etc.",
    severity: "error",
  },
  {
    pattern: /\bOceanic art\b/gi,
    suggestion: "Specify: Māori carving, Sepik River sculpture, Hawaiian featherwork, etc.",
    severity: "error",
  },
  {
    pattern: /\bLatin American art\b/gi,
    suggestion: "Specify: Mexica stone carving, Moche ceramics, Brazilian Concretism, etc.",
    severity: "warning",
  },
  {
    pattern: /\bEastern art\b/gi,
    suggestion: "Name the tradition: Chinese landscape painting, Japanese calligraphy, Korean celadon, etc.",
    severity: "error",
  },
  {
    pattern: /\bAfrican(?:s)? (?:believed|thought|felt|worshipped|practiced)\b/gi,
    suggestion: "Specify which people: 'The Yoruba practiced...' not 'Africans practiced...'",
    severity: "error",
  },
  {
    pattern: /\b(?:the |all )?(?:Indians|Natives|Aboriginals|Orientals)\b/gi,
    suggestion: "Name the specific nation, community, or people",
    severity: "error",
  },
];

export function detectPanEthnicGeneralizations(text: string): GeneralizationFlag[] {
  const flags: GeneralizationFlag[] = [];
  for (const p of PAN_ETHNIC_PATTERNS) {
    const matches = text.match(p.pattern);
    if (matches) {
      for (const m of matches) {
        flags.push({ found: m, suggestion: p.suggestion, severity: p.severity });
      }
    }
  }
  return flags;
}

// =============================================================================
// PROVENANCE-AWARE NARRATION HOOKS
// =============================================================================

/**
 * Hooks that foreground provenance and power instead of aesthetics-first narration.
 * In decolonial mode, these replace the default story hooks.
 */
export const DECOLONIAL_HOOKS: FullLanguageRecord<string[]> = langRecord({
  en: [
    "Before we talk about what this looks like, let's talk about how it got here.",
    "Let me tell you something the wall label doesn't say.",
    "This object has traveled a long way. Not all of that journey was voluntary.",
    "When this was made, it had a purpose. That purpose wasn't to sit in a museum.",
    "The people who made this are still here. Their descendants are still making.",
    "This museum calls this 'art.' The people who made it might call it something else entirely.",
    "Let's be honest about the history of this room.",
    "There are at least two stories about this object — the museum's, and the one the makers would tell.",
    "Look around this room. Whose story is being told? Whose isn't?",
    "This was made by someone with a name. The fact that we don't know it tells you something about who got recorded and who didn't.",
  ],
  es: [
    "Antes de hablar de cómo se ve, hablemos de cómo llegó aquí.",
    "Déjame contarte algo que la etiqueta no dice.",
    "Este objeto ha viajado mucho. No todo ese viaje fue voluntario.",
    "Cuando esto fue hecho, tenía un propósito. Ese propósito no era estar en un museo.",
    "Las personas que hicieron esto siguen aquí. Sus descendientes siguen creando.",
    "El museo llama a esto 'arte.' Las personas que lo hicieron podrían llamarlo algo completamente diferente.",
  ],
  he: [
    "לפני שנדבר על איך זה נראה, בואו נדבר על איך זה הגיע לכאן.",
    "תנו לי לספר לכם משהו שהתווית על הקיר לא אומרת.",
    "החפץ הזה נסע דרך ארוכה. לא כל המסע הזה היה מרצון.",
    "כשזה נוצר, היה לזה תפקיד. התפקיד הזה לא היה לשבת במוזיאון.",
    "האנשים שיצרו את זה עדיין כאן. הצאצאים שלהם עדיין יוצרים.",
    "המוזיאון קורא לזה 'אמנות.' האנשים שיצרו את זה אולי יקראו לזה משהו אחר לגמרי.",
  ],
});

export function selectDecolonialHook(language: Language): string {
  const hooks = DECOLONIAL_HOOKS[language];
  return hooks[Math.floor(Math.random() * hooks.length)];
}

// =============================================================================
// PROVENANCE QUESTION PROMPTS
// =============================================================================

/**
 * Questions the guide raises in decolonial mode that standard tours skip.
 */
export const PROVENANCE_QUESTIONS: FullLanguageRecord<string[]> = langRecord({
  en: [
    "How did this end up in a museum thousands of miles from where it was made?",
    "Who decided this belongs here?",
    "If this could speak, would it want to be here?",
    "What did the people who made this call it? Not what the museum calls it — what did THEY call it?",
    "Is this an art object? Or is it something else that we've decided to call art?",
    "Whose story is centered in this room — and whose is missing?",
    "If you were from the community that made this, how would you feel seeing it behind glass?",
    "The museum's version of this object's history starts when it arrived here. What about the centuries before that?",
  ],
  es: [
    "¿Cómo terminó esto en un museo a miles de kilómetros de donde fue hecho?",
    "¿Quién decidió que esto pertenece aquí?",
    "Si esto pudiera hablar, ¿querría estar aquí?",
    "¿Cómo llamaban esto las personas que lo hicieron?",
    "¿Es esto un objeto de arte? ¿O es algo más que hemos decidido llamar arte?",
    "¿De quién es la historia que se cuenta en esta sala — y de quién falta?",
  ],
  he: [
    "איך זה הגיע למוזיאון אלפי קילומטרים מהמקום שבו נוצר?",
    "מי החליט שזה שייך כאן?",
    "אם זה יכול היה לדבר, האם זה היה רוצה להיות כאן?",
    "איך קראו לזה האנשים שיצרו את זה?",
    "האם זה חפץ אמנותי? או שזה משהו אחר שהחלטנו לקרוא לו אמנות?",
    "של מי הסיפור שמסופר בחדר הזה — ושל מי חסר?",
  ],
});

export function selectProvenanceQuestion(language: Language): string {
  const qs = PROVENANCE_QUESTIONS[language];
  return qs[Math.floor(Math.random() * qs.length)];
}

// =============================================================================
// CULTURAL VOICE REFRAMING
// =============================================================================

/**
 * When narration defaults to a European analytical framework,
 * inject a reminder that the source culture may have a different reading.
 */
export const CULTURAL_VOICE_BRIDGES: FullLanguageRecord<string[]> = langRecord({
  en: [
    "That's the museum's reading. The community that made this might describe it very differently.",
    "Worth noting — this interpretation comes from outside the culture that produced it.",
    "European scholars categorized this. The makers had their own categories.",
    "We're looking at this through museum eyes. The people who made it looked at it through completely different ones.",
    "This label tells you what a European institution thinks this is. It doesn't tell you what the makers thought it was.",
    "There's a version of this story that hasn't been told in this room.",
    "The meaning the museum assigns may not be the meaning the makers intended.",
    "If someone from the source community were guiding you, they might start with a completely different detail.",
  ],
  es: [
    "Esa es la lectura del museo. La comunidad que lo hizo podría describirlo de manera muy diferente.",
    "Vale la pena notar — esta interpretación viene de fuera de la cultura que lo produjo.",
    "Estudiosos europeos categorizaron esto. Los creadores tenían sus propias categorías.",
    "Estamos mirando esto con ojos de museo. Las personas que lo hicieron lo miraban con ojos completamente diferentes.",
  ],
  he: [
    "זו הקריאה של המוזיאון. הקהילה שיצרה את זה אולי תתאר את זה אחרת לגמרי.",
    "שווה לציין — הפרשנות הזו מגיעה מחוץ לתרבות שיצרה את זה.",
    "חוקרים אירופיים סיווגו את זה. היוצרים היו להם סיווגים משלהם.",
    "אנחנו מסתכלים על זה בעיניים של מוזיאון. האנשים שיצרו את זה הסתכלו על זה בעיניים אחרות לגמרי.",
  ],
});

export function selectCulturalVoiceBridge(language: Language): string {
  const bridges = CULTURAL_VOICE_BRIDGES[language];
  return bridges[Math.floor(Math.random() * bridges.length)];
}

// =============================================================================
// LIVING CULTURE REMINDERS
// =============================================================================

/**
 * Active reminders that traditions shown in museum displays are not extinct.
 */
export const LIVING_TRADITION_REMINDERS: FullLanguageRecord<string[]> = langRecord({
  en: [
    "This tradition is alive today. The descendants of the people who made this are still making.",
    "Don't let the museum glass fool you — this isn't a relic. People are still doing this.",
    "Somewhere right now, someone is making something in this same tradition.",
    "This is not a dead culture behind glass. It's a living practice with contemporary practitioners.",
    "The museum displays this as history, but for the people who made it, this is the present.",
  ],
  es: [
    "Esta tradición está viva hoy. Los descendientes de las personas que hicieron esto siguen creando.",
    "No dejes que el vidrio del museo te engañe — esto no es una reliquia. La gente sigue haciendo esto.",
    "En algún lugar ahora mismo, alguien está haciendo algo en esta misma tradición.",
  ],
  he: [
    "המסורת הזו חיה היום. הצאצאים של האנשים שיצרו את זה עדיין יוצרים.",
    "אל תתנו לזכוכית המוזיאון לבלבל אתכם — זה לא שריד. אנשים עדיין עושים את זה.",
    "איפשהו עכשיו, מישהו יוצר משהו באותה מסורת בדיוק.",
  ],
});

export function selectLivingTraditionReminder(language: Language): string {
  const reminders = LIVING_TRADITION_REMINDERS[language];
  return reminders[Math.floor(Math.random() * reminders.length)];
}

// =============================================================================
// POWER-AWARE SILENCE PROMPTS
// =============================================================================

/**
 * In decolonial mode, silence moments carry different weight —
 * they're about respecting what can't be said by an outsider guide.
 */
export const DECOLONIAL_SILENCE_PROMPTS: FullLanguageRecord<string[]> = langRecord({
  en: [
    "I'm going to be quiet for a moment. Not because there's nothing to say, but because some things aren't mine to say.",
    "Let's just be with this for a moment. I don't want to fill the silence with a European interpretation.",
    "I could tell you what scholars think this means. But right now, I'd rather you form your own relationship with it.",
    "Some things in a museum are too complex for a guide's monologue. This is one of them.",
    "I'm going to stop narrating and let this speak for itself.",
  ],
  es: [
    "Voy a guardar silencio por un momento. No porque no haya nada que decir, sino porque algunas cosas no me corresponde decir.",
    "Quedémonos con esto por un momento. No quiero llenar el silencio con una interpretación europea.",
    "Podría contarte lo que los estudiosos piensan que esto significa. Pero ahora mismo, prefiero que formes tu propia relación con ello.",
  ],
  he: [
    "אני הולך/ת לשתוק לרגע. לא כי אין מה לומר, אלא כי יש דברים שלא לי לומר.",
    "בואו נהיה עם זה לרגע. אני לא רוצה למלא את השקט בפרשנות אירופית.",
    "הייתי יכול/ה לספר לך מה החוקרים חושבים שזה אומר. אבל עכשיו, אני מעדיף/ה שתיצור קשר משלך עם זה.",
  ],
});

export function selectDecolonialSilence(language: Language): string {
  const prompts = DECOLONIAL_SILENCE_PROMPTS[language];
  return prompts[Math.floor(Math.random() * prompts.length)];
}

// =============================================================================
// DECOLONIAL TOUR WELCOME & CLOSING
// =============================================================================

export function buildDecolonialWelcome(
  museumName: string,
  language: Language
): string {
  const welcomes: FullLanguageRecord<string> = langRecord({
    en: `Welcome. I'm going to guide you through ${museumName} today, but I want to be upfront about something. Museums are not neutral spaces. Every object here arrived through a specific history — some of those histories are beautiful, and some are uncomfortable. I'm going to tell you both kinds. I'll point out what the labels say and what they leave out. I'll name whose voice is present and whose is missing. And when I don't know something, I'll tell you that too. This is a tour that asks questions, not just one that gives answers. Let's begin.`,
    es: `Bienvenido/a. Hoy te voy a guiar por ${museumName}, pero quiero ser transparente sobre algo. Los museos no son espacios neutrales. Cada objeto aquí llegó a través de una historia específica — algunas de esas historias son hermosas, y algunas son incómodas. Te voy a contar ambos tipos. Señalaré lo que dicen las etiquetas y lo que omiten. Nombraré de quién es la voz presente y de quién falta. Y cuando no sepa algo, te lo diré también. Este es un recorrido que hace preguntas, no solo uno que da respuestas. Empecemos.`,
    he: `ברוכים הבאים. אני הולך/ת להדריך אתכם היום ב${museumName}, אבל אני רוצה להיות כנה לגבי משהו. מוזיאונים הם לא מרחבים ניטרליים. כל חפץ כאן הגיע דרך היסטוריה ספציפית — חלק מההיסטוריות האלה יפות, וחלק לא נוחות. אני הולך/ת לספר לכם על שניהם. אצביע על מה שהתוויות אומרות ומה שהן משמיטות. אציין של מי הקול הנוכחי ושל מי חסר. וכשאני לא יודע/ת משהו, אגיד את זה גם. זה סיור ששואל שאלות, לא רק כזה שנותן תשובות. בואו נתחיל.`,
  });
  return welcomes[language];
}

export function buildDecolonialClosing(language: Language): string {
  const closings: FullLanguageRecord<string> = langRecord({
    en: `Here's what I hope you take away from today. Every object in a museum has at least two stories — the one on the wall and the one that got erased. We've tried to hear both today. The fact that you walked through these rooms asking questions — about who made these objects, how they got here, whose voices are missing — that matters. Museums change when visitors demand more honesty. Thank you for walking with me and for being willing to sit with complexity. The conversations we started here don't end at the exit.`,
    es: `Esto es lo que espero que te lleves de hoy. Cada objeto en un museo tiene al menos dos historias — la que está en la pared y la que fue borrada. Hoy intentamos escuchar ambas. El hecho de que caminaste por estas salas haciendo preguntas — sobre quién hizo estos objetos, cómo llegaron aquí, de quién faltan las voces — eso importa. Los museos cambian cuando los visitantes exigen más honestidad. Gracias por caminar conmigo y por estar dispuesto/a a sentarte con la complejidad. Las conversaciones que empezamos aquí no terminan en la salida.`,
    he: `הנה מה שאני מקווה שתיקחו מהיום. לכל חפץ במוזיאון יש לפחות שני סיפורים — זה שעל הקיר וזה שנמחק. היום ניסינו לשמוע את שניהם. העובדה שהלכתם בחדרים האלה ושאלתם שאלות — על מי יצר את החפצים האלה, איך הם הגיעו לכאן, של מי הקולות חסרים — זה חשוב. מוזיאונים משתנים כשמבקרים דורשים יותר כנות. תודה שהלכתם איתי והייתם מוכנים לשבת עם מורכבות. השיחות שהתחלנו כאן לא נגמרות ביציאה.`,
  });
  return closings[language];
}

// =============================================================================
// DECOLONIAL Q&A ACKNOWLEDGMENTS
// =============================================================================

export const DECOLONIAL_QA_ACKS: FullLanguageRecord<string[]> = langRecord({
  en: [
    "That's exactly the kind of question this tour is built around.",
    "Good. Let me answer that honestly, not defensively.",
    "That's a fair question. Let me give you what I know and be clear about what I don't.",
    "I'm glad you asked that. It's uncomfortable, and it should be.",
    "That question gets at something most museum tours skip over entirely.",
  ],
  es: [
    "Esa es exactamente el tipo de pregunta en torno a la cual está construido este recorrido.",
    "Bien. Déjame responder eso con honestidad, no a la defensiva.",
    "Esa es una pregunta justa. Déjame darte lo que sé y ser claro sobre lo que no sé.",
  ],
  he: [
    "זו בדיוק סוג השאלה שהסיור הזה בנוי סביבה.",
    "טוב. תן/י לי לענות על זה בכנות, לא בהגנתיות.",
    "זו שאלה הוגנת. תן/י לי לתת לך את מה שאני יודע/ת ולהיות ברור לגבי מה שאני לא.",
  ],
});

export const DECOLONIAL_NARRATIVE_RETURNS: FullLanguageRecord<string[]> = langRecord({
  en: [
    "Good question. Now, coming back to what we're looking at here...",
    "That connects directly to this next piece, actually.",
    "Let's hold that thought — it's going to come up again.",
    "Coming back to this room, and bringing that question with us...",
  ],
  es: [
    "Buena pregunta. Ahora, volviendo a lo que estamos viendo aquí...",
    "Eso conecta directamente con la siguiente pieza, en realidad.",
    "Guardemos ese pensamiento — va a volver a surgir.",
  ],
  he: [
    "שאלה טובה. עכשיו, חוזרים למה שאנחנו מסתכלים עליו כאן...",
    "זה מתחבר ישירות ליצירה הבאה, בעצם.",
    "בואו נחזיק את המחשבה הזו — היא תעלה שוב.",
  ],
});

export function selectDecolonialQAAck(language: Language): string {
  const acks = DECOLONIAL_QA_ACKS[language];
  return acks[Math.floor(Math.random() * acks.length)];
}

export function selectDecolonialNarrativeReturn(language: Language): string {
  const returns = DECOLONIAL_NARRATIVE_RETURNS[language];
  return returns[Math.floor(Math.random() * returns.length)];
}

// =============================================================================
// AUDIT FUNCTION — Report colonial residue in narration
// =============================================================================

export interface DecolonialAuditResult {
  colonialTermsFound: number;
  categoriesFound: string[];
  panEthnicFlags: GeneralizationFlag[];
  overallPass: boolean;
}

export function auditNarrationForColonialResdue(
  text: string,
  language: Language
): DecolonialAuditResult {
  const { modifications, flagged } = stripColonialTerms(text, language);
  const panEthnicFlags = detectPanEthnicGeneralizations(text);
  const errorFlags = panEthnicFlags.filter((f) => f.severity === "error");

  return {
    colonialTermsFound: modifications,
    categoriesFound: [...new Set(flagged)],
    panEthnicFlags,
    overallPass: modifications === 0 && errorFlags.length === 0,
  };
}
