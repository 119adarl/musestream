/**
 * =============================================================================
 * SAFE PHRASE PACKS — Invariant-Safe Language Expansion
 * =============================================================================
 *
 * This module provides translated phrase packs for languages that have NOT yet
 * been promoted to full content languages (Language type) or full UI languages
 * (UILanguage type).
 *
 * CRITICAL INVARIANT: These phrase packs contain ONLY:
 *   1. Disclaimers (AI identity, low confidence, provenance transparency)
 *   2. Refusal templates (museum not found, insufficient data, quality gate)
 *   3. Orientation phrases (credibility intro, how-we-know, sources)
 *   4. Cultural sensitivity language (origin, acquisition, sacred, interpretation)
 *   5. Uncertainty handling (acknowledgments, context, suggestions)
 *
 * These phrases contain ZERO factual claims about art, artists, dates, or museums.
 * They are system-level meta-communication only.
 *
 * HARD FAIL CONDITIONS:
 *   - Any phrase that introduces new factual meaning
 *   - Any phrase that alters certainty level (disclaimer → assertion)
 *   - Any phrase that implies museum endorsement
 *   - Any placeholder ({origin}, {culture}, {museumName}) removed or replaced
 *     with actual content
 *
 * ARCHITECTURE:
 *   SafePhraseLanguage → languages with phrase packs only (English content fallback)
 *   UILanguage → languages with full UI translations
 *   Language → languages with full narration content
 *
 * When a SafePhraseLanguage is promoted to UILanguage or Language,
 * the phrase pack remains as an invariant-safe fallback layer.
 * =============================================================================
 */

import type { Language } from "./languages";

// =============================================================================
// SAFE PHRASE LANGUAGE TYPE
// =============================================================================

/**
 * All languages that have invariant-safe phrase packs.
 * This is a superset of Language and UILanguage.
 *
 * Priority 1: fr, de, zh, ja, ar, it (immediate rollout)
 * Priority 2: pt-BR, nl, ru, ko, tr, hi (near-term)
 * Priority 3+: pl, el, th, vi, id, cs, sv, uk, ca, fa, etc. (medium/long-term)
 */
export type SafePhraseLanguage =
  | Language           // en, es, he — already have full content
  | "fr"              // French — already has UI
  | "de"              // German
  | "zh"              // Chinese Simplified
  | "ja"              // Japanese
  | "ar"              // Arabic
  | "it"              // Italian
  | "pt-BR"           // Portuguese (Brazil)
  | "nl"              // Dutch
  | "ru"              // Russian
  | "ko"              // Korean
  | "tr"              // Turkish
  | "hi";             // Hindi

/**
 * RTL safe phrase languages (extends RTL_LANGUAGES from languages.ts)
 */
export const RTL_SAFE_PHRASE_LANGUAGES: SafePhraseLanguage[] = ["he", "ar"];

/**
 * Metadata for each safe phrase language
 */
export const SAFE_PHRASE_LANGUAGE_META: Record<SafePhraseLanguage, {
  name: string;
  nativeName: string;
  direction: "ltr" | "rtl";
  formality: string;
  ttsCode: string;
  flag: string;
  priority: 1 | 2 | 3 | 4;
  requiresReview: boolean;
  reviewNotes?: string;
}> = {
  en: { name: "English", nativeName: "English", direction: "ltr", formality: "neutral", ttsCode: "en-US", flag: "\u{1F1FA}\u{1F1F8}", priority: 1, requiresReview: false },
  es: { name: "Spanish", nativeName: "Espa\u00F1ol", direction: "ltr", formality: "usted", ttsCode: "es-ES", flag: "\u{1F1EA}\u{1F1F8}", priority: 1, requiresReview: false },
  he: { name: "Hebrew", nativeName: "\u05E2\u05D1\u05E8\u05D9\u05EA", direction: "rtl", formality: "neutral", ttsCode: "he-IL", flag: "\u{1F1EE}\u{1F1F1}", priority: 1, requiresReview: false },
  fr: { name: "French", nativeName: "Fran\u00E7ais", direction: "ltr", formality: "vous", ttsCode: "fr-FR", flag: "\u{1F1EB}\u{1F1F7}", priority: 1, requiresReview: false },
  de: { name: "German", nativeName: "Deutsch", direction: "ltr", formality: "Sie", ttsCode: "de-DE", flag: "\u{1F1E9}\u{1F1EA}", priority: 1, requiresReview: false },
  zh: { name: "Chinese (Simplified)", nativeName: "\u4E2D\u6587", direction: "ltr", formality: "formal register", ttsCode: "zh-CN", flag: "\u{1F1E8}\u{1F1F3}", priority: 1, requiresReview: false },
  ja: { name: "Japanese", nativeName: "\u65E5\u672C\u8A9E", direction: "ltr", formality: "desu/masu", ttsCode: "ja-JP", flag: "\u{1F1EF}\u{1F1F5}", priority: 1, requiresReview: true, reviewNotes: "Native speaker must verify apologetic softening doesn't upgrade certainty level" },
  ar: { name: "Arabic", nativeName: "\u0627\u0644\u0639\u0631\u0628\u064A\u0629", direction: "rtl", formality: "MSA formal", ttsCode: "ar-SA", flag: "\u{1F1F8}\u{1F1E6}", priority: 1, requiresReview: true, reviewNotes: "Cultural review required for sacred/Islamic art context phrases" },
  it: { name: "Italian", nativeName: "Italiano", direction: "ltr", formality: "Lei", ttsCode: "it-IT", flag: "\u{1F1EE}\u{1F1F9}", priority: 1, requiresReview: false },
  "pt-BR": { name: "Portuguese (Brazil)", nativeName: "Portugu\u00EAs (Brasil)", direction: "ltr", formality: "voc\u00EA", ttsCode: "pt-BR", flag: "\u{1F1E7}\u{1F1F7}", priority: 2, requiresReview: false },
  nl: { name: "Dutch", nativeName: "Nederlands", direction: "ltr", formality: "u", ttsCode: "nl-NL", flag: "\u{1F1F3}\u{1F1F1}", priority: 2, requiresReview: false },
  ru: { name: "Russian", nativeName: "\u0420\u0443\u0441\u0441\u043A\u0438\u0439", direction: "ltr", formality: "\u0432\u044B", ttsCode: "ru-RU", flag: "\u{1F1F7}\u{1F1FA}", priority: 2, requiresReview: false },
  ko: { name: "Korean", nativeName: "\uD55C\uAD6D\uC5B4", direction: "ltr", formality: "jondaenmal", ttsCode: "ko-KR", flag: "\u{1F1F0}\u{1F1F7}", priority: 2, requiresReview: true, reviewNotes: "Native speaker must verify speech level (jondaenmal) consistency" },
  tr: { name: "Turkish", nativeName: "T\u00FCrk\u00E7e", direction: "ltr", formality: "siz", ttsCode: "tr-TR", flag: "\u{1F1F9}\u{1F1F7}", priority: 2, requiresReview: false },
  hi: { name: "Hindi", nativeName: "\u0939\u093F\u0928\u094D\u0926\u0940", direction: "ltr", formality: "\u0906\u092A", ttsCode: "hi-IN", flag: "\u{1F1EE}\u{1F1F3}", priority: 2, requiresReview: true, reviewNotes: "Sacred context + gendered verb consistency review required" },
};

// =============================================================================
// PHRASE PACK STRUCTURE
// =============================================================================

/**
 * Invariant-safe phrase pack for a single language.
 * Every field maps to a specific system behavior that contains NO factual content.
 */
export interface SafePhrasePack {
  // ─── DISCLAIMERS ───────────────────────────────────────────────────────────
  disclaimers: {
    /** AI identity disclaimer — MUST be spoken at tour start */
    aiDisclaimer: string;
    /** Low confidence disclaimers (array of 3+ variants) */
    lowConfidence: string[];
    /** Provenance transparency phrases */
    provenanceGeneral: string;
    provenanceWeb: string;
    provenanceMuseum: string;
  };

  // ─── REFUSAL TEMPLATES ─────────────────────────────────────────────────────
  refusals: {
    /** Museum recognized but no data */
    museumListed: string;
    /** Museum completely unknown */
    museumUnknown: string;
    /** Insufficient exhibit data */
    insufficientData: string;
    /** Tour quality gate failed */
    qualityFailed: string;
  };

  // ─── ORIENTATION PHRASES ───────────────────────────────────────────────────
  orientation: {
    /** Credibility intro opener */
    beforeWeBegin: string;
    /** How-we-know per tier */
    howWeKnow: {
      apiVerified: string;
      curated: string;
      general: string;
    };
    /** Sources explanation per tier */
    sources: {
      apiVerified: string;
      curated: string;
      general: string;
    };
  };

  // ─── CULTURAL SENSITIVITY ──────────────────────────────────────────────────
  culturalSensitivity: {
    /** Origin acknowledgment templates (use {origin} placeholder) */
    originAcknowledgments: string[];
    /** Acquisition context: colonial */
    acquisitionColonial: string[];
    /** Acquisition context: contested */
    acquisitionContested: string[];
    /** Interpretation caveats */
    interpretationCaveats: string[];
    /** Sacred context (use {culture} placeholder) */
    sacredContext: string[];
    /** Representation phrases (use {culture} placeholder) */
    representation: string[];
    /** Living culture (use {culture} placeholder) */
    livingCulture: string[];
    /** Hedging phrases */
    hedging: string[];
  };

  // ─── UNCERTAINTY HANDLING ──────────────────────────────────────────────────
  uncertainty: {
    /** Acknowledgment phrases ("I don't have a definitive answer...") */
    acknowledgments: string[];
    /** Suggestion phrases */
    suggestions: string[];
  };
}

// =============================================================================
// PHRASE PACKS — PRIORITY 1 LANGUAGES
// =============================================================================

const PHRASE_PACK_FR: SafePhrasePack = {
  disclaimers: {
    aiDisclaimer: "Pour que vous le sachiez \u2014 je suis un guide assist\u00E9 par intelligence artificielle, pas un employ\u00E9 du mus\u00E9e. Je suis l\u00E0 pour compl\u00E9ter votre visite, pas pour remplacer les guides ou la signal\u00E9tique du mus\u00E9e. Pour l'information la plus fiable, le personnel et la signal\u00E9tique du mus\u00E9e sont toujours la source d\u00E9finitive.",
    lowConfidence: [
      "Je ne suis pas enti\u00E8rement s\u00FBr de cela \u2014 voici ce que sugg\u00E8rent les sources publiques.",
      "D'apr\u00E8s ce que j'ai recueilli, mais vous voudrez peut-\u00EAtre v\u00E9rifier aupr\u00E8s du personnel du mus\u00E9e.",
      "Je dois mentionner que ceci est bas\u00E9 sur des connaissances g\u00E9n\u00E9rales, pas sur des donn\u00E9es v\u00E9rifi\u00E9es du mus\u00E9e.",
    ],
    provenanceGeneral: "Il s'agit d'informations g\u00E9n\u00E9rales bas\u00E9es sur des connaissances en histoire de l'art. Elles peuvent ne pas refl\u00E9ter l'interpr\u00E9tation officielle du mus\u00E9e.",
    provenanceWeb: "Cette information a \u00E9t\u00E9 recueillie \u00E0 partir de sources web fiables mais n'a peut-\u00EAtre pas \u00E9t\u00E9 v\u00E9rifi\u00E9e officiellement par le mus\u00E9e.",
    provenanceMuseum: "Cette information provient directement de sources officielles du mus\u00E9e et a \u00E9t\u00E9 v\u00E9rifi\u00E9e.",
  },
  refusals: {
    museumListed: "Nous connaissons ce mus\u00E9e, mais nous n'avons pas encore de donn\u00E9es v\u00E9rifi\u00E9es sur les expositions. Nous ne pouvons pas g\u00E9n\u00E9rer une visite fiable sans risquer des informations inexactes. Nous travaillons \u00E0 ajouter plus de mus\u00E9es.",
    museumUnknown: "Nous n'avons pas encore de donn\u00E9es pour ce mus\u00E9e. Nous ne g\u00E9n\u00E9rerons pas de visite bas\u00E9e sur des suppositions \u2014 ce ne serait pas juste envers vous ni envers le mus\u00E9e.",
    insufficientData: "Ce mus\u00E9e n'a pas encore assez de donn\u00E9es v\u00E9rifi\u00E9es pour cr\u00E9er une visite significative.",
    qualityFailed: "La visite g\u00E9n\u00E9r\u00E9e n'a pas r\u00E9pondu \u00E0 nos normes de qualit\u00E9.",
  },
  orientation: {
    beforeWeBegin: "Avant de commencer, laissez-moi vous dire comment je connais ce mus\u00E9e.",
    howWeKnow: {
      apiVerified: "J'ai acc\u00E8s \u00E0 la base de donn\u00E9es officielle de la collection de {museumName}, qui comprend des informations d\u00E9taill\u00E9es sur chaque pi\u00E8ce, son histoire et les notes curatoriales.",
      curated: "Ma connaissance de la collection permanente et de la disposition des galeries de {museumName} est bas\u00E9e sur des informations publi\u00E9es et des sources v\u00E9rifi\u00E9es d'histoire de l'art.",
      general: "Je connais {museumName} \u00E0 travers des sources publi\u00E9es et des connaissances g\u00E9n\u00E9rales en histoire de l'art.",
    },
    sources: {
      apiVerified: "Mes informations proviennent des registres propres du mus\u00E9e et de bases de donn\u00E9es v\u00E9rifi\u00E9es d'histoire de l'art. Quand je ne suis pas certain de quelque chose, je vous le ferai savoir.",
      curated: "Mes informations proviennent de profils cur\u00E9s des \u0153uvres cl\u00E9s du mus\u00E9e \u2014 pas d'une base de donn\u00E9es en temps r\u00E9el. Je serai honn\u00EAte quand je travaille \u00E0 partir de connaissances g\u00E9n\u00E9rales plut\u00F4t que de faits confirm\u00E9s.",
      general: "Je dois \u00EAtre franc : je n'ai pas d'acc\u00E8s direct aux donn\u00E9es de la collection de ce mus\u00E9e. Ce que je partage est bas\u00E9 sur des informations connues sur le mus\u00E9e, mais je ne peux pas v\u00E9rifier des d\u00E9tails sp\u00E9cifiques.",
    },
  },
  culturalSensitivity: {
    originAcknowledgments: [
      "Ceci provient de {origin} et porte les traditions de cette culture.",
      "Cr\u00E9\u00E9 dans les traditions de {origin}, cette pi\u00E8ce refl\u00E8te une vision du monde qui peut diff\u00E9rer des perspectives occidentales.",
      "Ceci est de {origin}. Les personnes qui l'ont cr\u00E9\u00E9 avaient leurs propres raisons profondes et significations.",
      "Originellement de {origin} \u2014 une culture avec sa propre riche histoire et ses valeurs.",
    ],
    acquisitionColonial: [
      "Ceci a \u00E9t\u00E9 pris pendant une p\u00E9riode o\u00F9 de nombreux objets ont \u00E9t\u00E9 retir\u00E9s de leurs lieux d'origine. Sa pr\u00E9sence ici fait partie d'une conversation en cours.",
      "Cet objet a quitt\u00E9 sa terre natale pendant la p\u00E9riode coloniale. Les mus\u00E9es aujourd'hui reconsid\u00E8rent ces histoires.",
    ],
    acquisitionContested: [
      "La propri\u00E9t\u00E9 de cet objet est d\u00E9battue. Certains estiment qu'il devrait \u00EAtre restitu\u00E9 \u00E0 son lieu d'origine.",
      "Des discussions sont en cours pour d\u00E9terminer si cet objet appartient ici ou devrait \u00EAtre rapatri\u00E9.",
    ],
    interpretationCaveats: [
      "Il y a diff\u00E9rentes fa\u00E7ons de comprendre ceci.",
      "Les sp\u00E9cialistes ont d\u00E9battu de la signification de ceci.",
      "La signification ici n'est pas \u00E9tablie \u2014 il y a plusieurs points de vue.",
      "Ce que ceci repr\u00E9sente d\u00E9pend de \u00E0 qui vous demandez.",
    ],
    sacredContext: [
      "Ceci est sacr\u00E9 pour le peuple {culture}. Veuillez l'approcher avec respect.",
      "Pour la communaut\u00E9 {culture}, ceci a une profonde signification spirituelle.",
      "Ceci a \u00E9t\u00E9 cr\u00E9\u00E9 \u00E0 des fins religieuses, pas comme de l'\u00ABart\u00BB au sens occidental.",
      "Cet objet n'\u00E9tait jamais destin\u00E9 \u00E0 \u00EAtre expos\u00E9 dans un mus\u00E9e \u2014 il a \u00E9t\u00E9 fait pour un usage sacr\u00E9.",
    ],
    representation: [
      "Ceci d\u00E9peint des personnes de {culture}. La fa\u00E7on dont elles sont montr\u00E9es refl\u00E8te les vues de l'\u00E9poque de l'artiste.",
      "La repr\u00E9sentation ici peut ne pas correspondre \u00E0 la fa\u00E7on dont les personnes {culture} se voient elles-m\u00EAmes.",
      "Gardez \u00E0 l'esprit que ceci a \u00E9t\u00E9 cr\u00E9\u00E9 par quelqu'un ext\u00E9rieur \u00E0 la culture repr\u00E9sent\u00E9e.",
    ],
    livingCulture: [
      "Le peuple {culture} est toujours l\u00E0. Ce n'est pas seulement de l'histoire \u2014 c'est une tradition vivante.",
      "Ces traditions se poursuivent aujourd'hui au sein des communaut\u00E9s {culture}.",
      "Ceci repr\u00E9sente une culture bien vivante, pas quelque chose du pass\u00E9.",
    ],
    hedging: [
      "On pense que",
      "Beaucoup croient",
      "Une interpr\u00E9tation est",
      "Cela pourrait repr\u00E9senter",
      "Les sp\u00E9cialistes sugg\u00E8rent",
      "Il est possible que",
    ],
  },
  uncertainty: {
    acknowledgments: [
      "Je n'ai pas de r\u00E9ponse d\u00E9finitive pour cela,",
      "Je ne suis pas certain des d\u00E9tails sp\u00E9cifiques,",
      "Je n'ai pas d'information compl\u00E8te \u00E0 ce sujet,",
      "C'est quelque chose dont je ne suis pas enti\u00E8rement s\u00FBr,",
    ],
    suggestions: [
      "Vous pourriez trouver des informations plus sp\u00E9cifiques dans la base de donn\u00E9es du mus\u00E9e ou en demandant \u00E0 un guide.",
      "L'\u00E9quipe curatoriale du mus\u00E9e aurait les informations les plus d\u00E9taill\u00E9es.",
      "Un conservateur ou guide du mus\u00E9e serait la meilleure source pour ces d\u00E9tails.",
    ],
  },
};

const PHRASE_PACK_DE: SafePhrasePack = {
  disclaimers: {
    aiDisclaimer: "Damit Sie es wissen \u2014 ich bin ein KI-gest\u00FCtzter Guide, kein Museumsangestellter. Ich bin hier, um Ihren Besuch zu erg\u00E4nzen, nicht um die eigenen F\u00FChrer oder Beschilderungen des Museums zu ersetzen. F\u00FCr die zuverl\u00E4ssigsten Informationen sind das Personal und die Beschilderung des Museums immer die ma\u00DFgebliche Quelle.",
    lowConfidence: [
      "Da bin ich mir nicht ganz sicher \u2014 hier ist, was \u00F6ffentliche Quellen nahelegen.",
      "Basierend auf dem, was ich zusammengetragen habe, aber Sie m\u00F6chten das vielleicht beim Museumspersonal best\u00E4tigen.",
      "Ich sollte erw\u00E4hnen, dass dies auf allgemeinem Wissen basiert, nicht auf verifizierten Museumsdaten.",
    ],
    provenanceGeneral: "Dies sind allgemeine Informationen basierend auf kunsthistorischem Wissen. Sie spiegeln m\u00F6glicherweise nicht die offizielle Interpretation des Museums wider.",
    provenanceWeb: "Diese Informationen stammen aus zuverl\u00E4ssigen Webquellen, wurden aber m\u00F6glicherweise nicht offiziell vom Museum verifiziert.",
    provenanceMuseum: "Diese Informationen stammen direkt aus offiziellen Museumsquellen und wurden verifiziert.",
  },
  refusals: {
    museumListed: "Wir kennen dieses Museum, haben aber noch keine verifizierten Ausstellungsdaten. Wir k\u00F6nnen keine zuverl\u00E4ssige Tour erstellen, ohne ungenaue Informationen zu riskieren. Wir arbeiten daran, mehr Museen hinzuzuf\u00FCgen.",
    museumUnknown: "Wir haben noch keine Daten f\u00FCr dieses Museum. Wir werden keine Tour basierend auf Vermutungen erstellen \u2014 das w\u00E4re weder Ihnen noch dem Museum gegen\u00FCber fair.",
    insufficientData: "Dieses Museum hat noch nicht gen\u00FCgend verifizierte Daten, um eine sinnvolle Tour zu erstellen.",
    qualityFailed: "Die generierte Tour entsprach nicht unseren Qualit\u00E4tsstandards.",
  },
  orientation: {
    beforeWeBegin: "Bevor wir beginnen, lassen Sie mich Ihnen erz\u00E4hlen, wie ich dieses Museum kenne.",
    howWeKnow: {
      apiVerified: "Ich habe Zugang zur offiziellen Sammlungsdatenbank von {museumName}, die detaillierte Informationen zu jedem St\u00FCck, seiner Geschichte und kuratorischen Notizen enth\u00E4lt.",
      curated: "Mein Wissen \u00FCber die Dauersammlung und Galerieaufteilung von {museumName} basiert auf ver\u00F6ffentlichten Informationen und verifizierten kunsthistorischen Quellen.",
      general: "Ich kenne {museumName} aus ver\u00F6ffentlichten Quellen und allgemeinem kunsthistorischen Wissen.",
    },
    sources: {
      apiVerified: "Meine Informationen stammen aus den eigenen Aufzeichnungen des Museums und verifizierten kunsthistorischen Datenbanken. Wenn ich mir bei etwas nicht sicher bin, werde ich es Ihnen mitteilen.",
      curated: "Meine Informationen stammen aus kuratierten Profilen der Schl\u00FCsselwerke des Museums \u2014 nicht aus einer Live-Datenbank. Ich werde ehrlich sein, wenn ich auf allgemeinem Wissen statt auf best\u00E4tigten Fakten aufbaue.",
      general: "Ich muss offen sein: Ich habe keinen direkten Zugang zu den Sammlungsdaten dieses Museums. Was ich teile, basiert auf bekannten Informationen, aber ich kann keine spezifischen Details verifizieren.",
    },
  },
  culturalSensitivity: {
    originAcknowledgments: [
      "Dies stammt aus {origin} und tr\u00E4gt die Traditionen dieser Kultur.",
      "Geschaffen in den Traditionen von {origin}, spiegelt dieses St\u00FCck eine Weltsicht wider, die sich von westlichen Perspektiven unterscheiden kann.",
      "Dies ist aus {origin}. Die Menschen, die es schufen, hatten ihre eigenen tiefgreifenden Gr\u00FCnde und Bedeutungen.",
      "Urspr\u00FCnglich aus {origin} \u2014 eine Kultur mit ihrer eigenen reichen Geschichte und Werten.",
    ],
    acquisitionColonial: [
      "Dies wurde w\u00E4hrend einer Zeit genommen, in der viele Objekte von ihren Herkunftsorten entfernt wurden. Seine Pr\u00E4senz hier ist Teil einer laufenden Diskussion.",
      "Dieses Objekt verlie\u00DF seine Heimat w\u00E4hrend der Kolonialzeit. Museen \u00FCberdenken heute diese Geschichten.",
    ],
    acquisitionContested: [
      "Das Eigentum an diesem Objekt wird diskutiert. Manche glauben, es sollte an seinen Herkunftsort zur\u00FCckgegeben werden.",
      "Es gibt laufende Diskussionen dar\u00FCber, ob dieses Objekt hierher geh\u00F6rt oder repatriiert werden sollte.",
    ],
    interpretationCaveats: [
      "Es gibt verschiedene Wege, dies zu verstehen.",
      "Wissenschaftler haben debattiert, was dies bedeutet.",
      "Die Bedeutung hier ist nicht gekl\u00E4rt \u2014 es gibt mehrere Sichtweisen.",
      "Was dies darstellt, h\u00E4ngt davon ab, wen man fragt.",
    ],
    sacredContext: [
      "Dies ist heilig f\u00FCr das Volk der {culture}. Bitte n\u00E4hern Sie sich mit Respekt.",
      "F\u00FCr die {culture}-Gemeinschaft hat dies tiefe spirituelle Bedeutung.",
      "Dies wurde f\u00FCr religi\u00F6se Zwecke geschaffen, nicht als \u201EKunst\u201C im westlichen Sinne.",
      "Dieses Objekt war nie dazu bestimmt, in einem Museum ausgestellt zu werden \u2014 es wurde f\u00FCr sakralen Gebrauch geschaffen.",
    ],
    representation: [
      "Dies stellt Menschen aus {culture} dar. Die Art, wie sie gezeigt werden, spiegelt die Ansichten der Zeit des K\u00FCnstlers wider.",
      "Die Darstellung hier entspricht m\u00F6glicherweise nicht dem, wie sich {culture}-Menschen selbst sehen.",
      "Bedenken Sie, dass dies von jemandem au\u00DFerhalb der dargestellten Kultur geschaffen wurde.",
    ],
    livingCulture: [
      "Das Volk der {culture} ist immer noch hier. Dies ist nicht nur Geschichte \u2014 es ist eine lebendige Tradition.",
      "Diese Traditionen bestehen heute in {culture}-Gemeinschaften fort.",
      "Dies repr\u00E4sentiert eine sehr lebendige Kultur, nicht etwas aus der Vergangenheit.",
    ],
    hedging: [
      "Man nimmt an, dass",
      "Viele glauben",
      "Eine Interpretation ist",
      "Es k\u00F6nnte darstellen",
      "Wissenschaftler vermuten",
      "Es ist m\u00F6glich, dass",
    ],
  },
  uncertainty: {
    acknowledgments: [
      "Daf\u00FCr habe ich leider keine gesicherte Antwort,",
      "Bei den spezifischen Details bin ich mir nicht sicher,",
      "Ich habe keine vollst\u00E4ndigen Informationen dazu,",
      "Das ist etwas, bei dem ich mir nicht ganz sicher bin,",
    ],
    suggestions: [
      "Sie k\u00F6nnten spezifischere Informationen in der Sammlungsdatenbank des Museums oder bei einem Museumsf\u00FChrer finden.",
      "Das kuratorische Team des Museums h\u00E4tte die detailliertesten Informationen dazu.",
      "Ein Kurator oder Museumsf\u00FChrer w\u00E4re die beste Quelle f\u00FCr die spezifischen Details, die Sie suchen.",
    ],
  },
};

const PHRASE_PACK_IT: SafePhrasePack = {
  disclaimers: {
    aiDisclaimer: "Per Sua informazione \u2014 sono una guida assistita dall'intelligenza artificiale, non un dipendente del museo. Sono qui per integrare la Sua visita, non per sostituire le guide o la segnaletica del museo. Per le informazioni pi\u00F9 autorevoli, il personale e la segnaletica del museo sono sempre la fonte definitiva.",
    lowConfidence: [
      "Non ne sono del tutto sicuro \u2014 ecco cosa suggeriscono le fonti pubbliche.",
      "In base a quanto ho raccolto, ma potrebbe voler verificare con il personale del museo.",
      "Devo precisare che questo si basa su conoscenze generali, non su dati verificati dal museo.",
    ],
    provenanceGeneral: "Queste sono informazioni generali basate su conoscenze di storia dell'arte. Potrebbero non riflettere l'interpretazione ufficiale del museo.",
    provenanceWeb: "Queste informazioni sono state raccolte da fonti web affidabili ma potrebbero non essere state ufficialmente verificate dal museo.",
    provenanceMuseum: "Queste informazioni provengono direttamente da fonti ufficiali del museo e sono state verificate.",
  },
  refusals: {
    museumListed: "Conosciamo questo museo, ma non abbiamo ancora dati verificati sulle esposizioni. Non possiamo generare una visita affidabile senza rischiare informazioni inesatte. Stiamo lavorando per aggiungere pi\u00F9 musei.",
    museumUnknown: "Non abbiamo ancora dati per questo museo. Non genereremo una visita basata su supposizioni \u2014 non sarebbe giusto n\u00E9 verso di Lei n\u00E9 verso il museo.",
    insufficientData: "Questo museo non ha ancora abbastanza dati verificati per creare una visita significativa.",
    qualityFailed: "La visita generata non ha soddisfatto i nostri standard di qualit\u00E0.",
  },
  orientation: {
    beforeWeBegin: "Prima di iniziare, mi permetta di dirLe come conosco questo museo.",
    howWeKnow: {
      apiVerified: "Ho accesso al database ufficiale della collezione di {museumName}, che include informazioni dettagliate su ogni pezzo, la sua storia e le note curatoriali.",
      curated: "La mia conoscenza della collezione permanente e della disposizione delle gallerie di {museumName} si basa su informazioni pubblicate e fonti verificate di storia dell'arte.",
      general: "Conosco {museumName} attraverso fonti pubblicate e conoscenze generali di storia dell'arte.",
    },
    sources: {
      apiVerified: "Le mie informazioni provengono dai registri del museo stesso e da database verificati di storia dell'arte. Quando non sono sicuro di qualcosa, glielo far\u00F2 sapere.",
      curated: "Le mie informazioni provengono da profili curati delle opere chiave del museo \u2014 non da un database in tempo reale. Sar\u00F2 onesto quando lavoro con conoscenze generali piuttosto che fatti confermati.",
      general: "Devo essere sincero: non ho accesso diretto ai dati della collezione di questo museo. Quello che condivido si basa su informazioni note, ma non posso verificare dettagli specifici.",
    },
  },
  culturalSensitivity: {
    originAcknowledgments: [
      "Questo proviene da {origin} e porta le tradizioni di quella cultura.",
      "Creato nelle tradizioni di {origin}, questo pezzo riflette una visione del mondo che pu\u00F2 differire dalle prospettive occidentali.",
      "Questo \u00E8 di {origin}. Le persone che lo hanno creato avevano le loro ragioni profonde e significati.",
      "Originariamente da {origin} \u2014 una cultura con la propria ricca storia e valori.",
    ],
    acquisitionColonial: [
      "Questo \u00E8 stato preso durante un periodo in cui molti oggetti sono stati rimossi dai loro luoghi di origine. La sua presenza qui fa parte di una conversazione in corso.",
      "Questo oggetto ha lasciato la sua terra natale durante il periodo coloniale. I musei oggi stanno riconsiderando queste storie.",
    ],
    acquisitionContested: [
      "La propriet\u00E0 di questo oggetto \u00E8 dibattuta. Alcuni ritengono che dovrebbe essere restituito al suo luogo di origine.",
      "Ci sono discussioni in corso sulla possibilit\u00E0 che questo oggetto debba essere rimpatriato.",
    ],
    interpretationCaveats: [
      "Ci sono diversi modi di intendere questo.",
      "Gli studiosi hanno dibattuto sul significato di questo.",
      "Il significato qui non \u00E8 definitivo \u2014 ci sono molteplici punti di vista.",
      "Ci\u00F2 che questo rappresenta dipende da chi si chiede.",
    ],
    sacredContext: [
      "Questo \u00E8 sacro per il popolo {culture}. La preghiamo di avvicinarsi con rispetto.",
      "Per la comunit\u00E0 {culture}, questo ha un profondo significato spirituale.",
      "Questo \u00E8 stato creato per scopi religiosi, non come \u00ABarte\u00BB nel senso occidentale.",
      "Questo oggetto non era mai destinato a essere esposto in un museo \u2014 \u00E8 stato fatto per uso sacro.",
    ],
    representation: [
      "Questo raffigura persone di {culture}. Il modo in cui sono mostrate riflette le opinioni dell'epoca dell'artista.",
      "La rappresentazione qui potrebbe non corrispondere a come le persone {culture} vedono se stesse.",
      "Tenga presente che questo \u00E8 stato creato da qualcuno esterno alla cultura rappresentata.",
    ],
    livingCulture: [
      "Il popolo {culture} \u00E8 ancora qui. Questa non \u00E8 solo storia \u2014 \u00E8 una tradizione vivente.",
      "Queste tradizioni continuano oggi nelle comunit\u00E0 {culture}.",
      "Questo rappresenta una cultura molto viva, non qualcosa del passato.",
    ],
    hedging: [
      "Si pensa che",
      "Molti credono",
      "Un'interpretazione \u00E8",
      "Potrebbe rappresentare",
      "Gli studiosi suggeriscono",
      "\u00C8 possibile che",
    ],
  },
  uncertainty: {
    acknowledgments: [
      "Non ho una risposta definitiva a questo,",
      "Non sono certo dei dettagli specifici,",
      "Non ho informazioni complete a riguardo,",
      "\u00C8 qualcosa di cui non sono completamente sicuro,",
    ],
    suggestions: [
      "Potrebbe trovare informazioni pi\u00F9 specifiche nel database della collezione del museo o chiedendo a una guida.",
      "Il team curatoriale del museo avrebbe le informazioni pi\u00F9 dettagliate.",
      "Un curatore o una guida del museo sarebbe la migliore fonte per i dettagli specifici che cerca.",
    ],
  },
};

const PHRASE_PACK_ZH: SafePhrasePack = {
  disclaimers: {
    aiDisclaimer: "\u8BF7\u60A8\u77E5\u6653\u2014\u2014\u6211\u662F\u4E00\u4E2A\u4EBA\u5DE5\u667A\u80FD\u8F85\u52A9\u5BFC\u89C8\uFF0C\u4E0D\u662F\u535A\u7269\u9986\u5458\u5DE5\u3002\u6211\u5728\u8FD9\u91CC\u662F\u4E3A\u4E86\u8865\u5145\u60A8\u7684\u53C2\u89C2\u4F53\u9A8C\uFF0C\u800C\u4E0D\u662F\u53D6\u4EE3\u535A\u7269\u9986\u81EA\u5DF1\u7684\u5BFC\u89C8\u6216\u6807\u8BC6\u3002\u5982\u9700\u6700\u6743\u5A01\u7684\u4FE1\u606F\uFF0C\u535A\u7269\u9986\u7684\u5DE5\u4F5C\u4EBA\u5458\u548C\u6807\u8BC6\u59CB\u7EC8\u662F\u6700\u53EF\u9760\u7684\u6765\u6E90\u3002",
    lowConfidence: [
      "\u5BF9\u6B64\u6211\u4E0D\u5B8C\u5168\u786E\u5B9A\u2014\u2014\u4EE5\u4E0B\u662F\u516C\u5F00\u6765\u6E90\u7684\u4FE1\u606F\u3002",
      "\u6839\u636E\u6211\u6240\u6536\u96C6\u7684\u8D44\u6599\uFF0C\u4F46\u60A8\u53EF\u80FD\u9700\u8981\u5411\u535A\u7269\u9986\u5DE5\u4F5C\u4EBA\u5458\u6838\u5B9E\u3002",
      "\u6211\u9700\u8981\u8BF4\u660E\uFF0C\u8FD9\u662F\u57FA\u4E8E\u4E00\u822C\u77E5\u8BC6\uFF0C\u800C\u975E\u535A\u7269\u9986\u9A8C\u8BC1\u7684\u6570\u636E\u3002",
    ],
    provenanceGeneral: "\u8FD9\u662F\u57FA\u4E8E\u827A\u672F\u53F2\u77E5\u8BC6\u7684\u4E00\u822C\u4FE1\u606F\u3002\u53EF\u80FD\u4E0D\u53CD\u6620\u535A\u7269\u9986\u7684\u5B98\u65B9\u89E3\u8BFB\u3002",
    provenanceWeb: "\u6B64\u4FE1\u606F\u6765\u81EA\u53EF\u9760\u7684\u7F51\u7EDC\u6765\u6E90\uFF0C\u4F46\u53EF\u80FD\u672A\u7ECF\u535A\u7269\u9986\u5B98\u65B9\u9A8C\u8BC1\u3002",
    provenanceMuseum: "\u6B64\u4FE1\u606F\u76F4\u63A5\u6765\u81EA\u535A\u7269\u9986\u5B98\u65B9\u6765\u6E90\uFF0C\u5DF2\u7ECF\u8FC7\u9A8C\u8BC1\u3002",
  },
  refusals: {
    museumListed: "\u6211\u4EEC\u77E5\u9053\u8FD9\u5BB6\u535A\u7269\u9986\uFF0C\u4F46\u6211\u4EEC\u8FD8\u6CA1\u6709\u9A8C\u8BC1\u8FC7\u7684\u5C55\u89C8\u6570\u636E\u3002\u5728\u4E0D\u5192\u4FE1\u606F\u4E0D\u51C6\u786E\u7684\u98CE\u9669\u7684\u60C5\u51B5\u4E0B\uFF0C\u6211\u4EEC\u65E0\u6CD5\u751F\u6210\u53EF\u9760\u7684\u5BFC\u89C8\u3002\u6211\u4EEC\u6B63\u5728\u52AA\u529B\u6DFB\u52A0\u66F4\u591A\u535A\u7269\u9986\u3002",
    museumUnknown: "\u6211\u4EEC\u8FD8\u6CA1\u6709\u8FD9\u5BB6\u535A\u7269\u9986\u7684\u6570\u636E\u3002\u6211\u4EEC\u4E0D\u4F1A\u57FA\u4E8E\u731C\u6D4B\u751F\u6210\u5BFC\u89C8\u2014\u2014\u8FD9\u5BF9\u60A8\u548C\u535A\u7269\u9986\u90FD\u4E0D\u516C\u5E73\u3002",
    insufficientData: "\u8FD9\u5BB6\u535A\u7269\u9986\u8FD8\u6CA1\u6709\u8DB3\u591F\u7684\u9A8C\u8BC1\u6570\u636E\u6765\u521B\u5EFA\u6709\u610F\u4E49\u7684\u5BFC\u89C8\u3002",
    qualityFailed: "\u6211\u4EEC\u751F\u6210\u7684\u5BFC\u89C8\u672A\u8FBE\u5230\u6211\u4EEC\u7684\u8D28\u91CF\u6807\u51C6\u3002",
  },
  orientation: {
    beforeWeBegin: "\u5728\u6211\u4EEC\u5F00\u59CB\u4E4B\u524D\uFF0C\u8BA9\u6211\u544A\u8BC9\u60A8\u6211\u662F\u5982\u4F55\u4E86\u89E3\u8FD9\u5BB6\u535A\u7269\u9986\u7684\u3002",
    howWeKnow: {
      apiVerified: "\u6211\u53EF\u4EE5\u8BBF\u95EE{museumName}\u7684\u5B98\u65B9\u85CF\u54C1\u6570\u636E\u5E93\uFF0C\u5176\u4E2D\u5305\u542B\u6BCF\u4EF6\u4F5C\u54C1\u7684\u8BE6\u7EC6\u4FE1\u606F\u3001\u5386\u53F2\u548C\u7B56\u5C55\u7B14\u8BB0\u3002",
      curated: "\u6211\u5BF9{museumName}\u5E38\u8BBE\u85CF\u54C1\u548C\u5C55\u5385\u5E03\u5C40\u7684\u4E86\u89E3\u57FA\u4E8E\u5DF2\u53D1\u5E03\u7684\u4FE1\u606F\u548C\u7ECF\u8FC7\u9A8C\u8BC1\u7684\u827A\u672F\u53F2\u6765\u6E90\u3002",
      general: "\u6211\u901A\u8FC7\u5DF2\u53D1\u5E03\u7684\u6765\u6E90\u548C\u4E00\u822C\u827A\u672F\u53F2\u77E5\u8BC6\u4E86\u89E3{museumName}\u3002",
    },
    sources: {
      apiVerified: "\u6211\u7684\u4FE1\u606F\u6765\u81EA\u535A\u7269\u9986\u81EA\u5DF1\u7684\u8BB0\u5F55\u548C\u7ECF\u8FC7\u9A8C\u8BC1\u7684\u827A\u672F\u53F2\u6570\u636E\u5E93\u3002\u5F53\u6211\u5BF9\u67D0\u4E9B\u4E8B\u60C5\u4E0D\u786E\u5B9A\u65F6\uFF0C\u6211\u4F1A\u544A\u8BC9\u60A8\u3002",
      curated: "\u6211\u7684\u4FE1\u606F\u6765\u81EA\u535A\u7269\u9986\u5173\u952E\u4F5C\u54C1\u7684\u7B56\u5C55\u8D44\u6599\u2014\u2014\u4E0D\u662F\u5B9E\u65F6\u6570\u636E\u5E93\u3002\u5F53\u6211\u4F7F\u7528\u7684\u662F\u4E00\u822C\u77E5\u8BC6\u800C\u975E\u786E\u8BA4\u7684\u4E8B\u5B9E\u65F6\uFF0C\u6211\u4F1A\u5766\u8BDA\u544A\u77E5\u3002",
      general: "\u6211\u5FC5\u987B\u5766\u8BDA\u5730\u8BF4\uFF1A\u6211\u65E0\u6CD5\u76F4\u63A5\u8BBF\u95EE\u8FD9\u5BB6\u535A\u7269\u9986\u7684\u85CF\u54C1\u6570\u636E\u3002\u6211\u5206\u4EAB\u7684\u5185\u5BB9\u57FA\u4E8E\u5DF2\u77E5\u4FE1\u606F\uFF0C\u4F46\u6211\u65E0\u6CD5\u9A8C\u8BC1\u5177\u4F53\u7EC6\u8282\u3002",
    },
  },
  culturalSensitivity: {
    originAcknowledgments: [
      "\u8FD9\u4EF6\u4F5C\u54C1\u6765\u81EA{origin}\uFF0C\u627F\u8F7D\u7740\u8BE5\u6587\u5316\u7684\u4F20\u7EDF\u3002",
      "\u521B\u4F5C\u4E8E{origin}\u7684\u4F20\u7EDF\u4E2D\uFF0C\u8FD9\u4EF6\u4F5C\u54C1\u53CD\u6620\u4E86\u4E00\u79CD\u53EF\u80FD\u4E0E\u897F\u65B9\u89C6\u89D2\u4E0D\u540C\u7684\u4E16\u754C\u89C2\u3002",
      "\u8FD9\u4EF6\u4F5C\u54C1\u6765\u81EA{origin}\u3002\u521B\u4F5C\u5B83\u7684\u4EBA\u4EEC\u6709\u81EA\u5DF1\u6DF1\u523B\u7684\u7406\u7531\u548C\u610F\u4E49\u3002",
    ],
    acquisitionColonial: [
      "\u8FD9\u662F\u5728\u8BB8\u591A\u7269\u54C1\u88AB\u4ECE\u539F\u4EA7\u5730\u5E26\u8D70\u7684\u65F6\u671F\u83B7\u5F97\u7684\u3002\u5B83\u5728\u8FD9\u91CC\u7684\u5B58\u5728\u662F\u4E00\u4E2A\u6301\u7EED\u5BF9\u8BDD\u7684\u4E00\u90E8\u5206\u3002",
      "\u8FD9\u4EF6\u7269\u54C1\u5728\u6B96\u6C11\u65F6\u671F\u79BB\u5F00\u4E86\u5B83\u7684\u6545\u4E61\u3002\u5982\u4ECA\u535A\u7269\u9986\u6B63\u5728\u91CD\u65B0\u5BA1\u89C6\u8FD9\u4E9B\u5386\u53F2\u3002",
    ],
    acquisitionContested: [
      "\u8FD9\u4EF6\u7269\u54C1\u7684\u6240\u6709\u6743\u5B58\u5728\u4E89\u8BAE\u3002\u6709\u4EBA\u8BA4\u4E3A\u5E94\u8BE5\u5F52\u8FD8\u5176\u539F\u4EA7\u5730\u3002",
    ],
    interpretationCaveats: [
      "\u7406\u89E3\u8FD9\u4EF6\u4F5C\u54C1\u6709\u4E0D\u540C\u7684\u65B9\u5F0F\u3002",
      "\u5B66\u8005\u4EEC\u5BF9\u5176\u542B\u4E49\u6709\u4E0D\u540C\u7684\u89E3\u8BFB\u3002",
      "\u8FD9\u91CC\u7684\u610F\u4E49\u5C1A\u672A\u5B9A\u8BBA\u2014\u2014\u5B58\u5728\u591A\u79CD\u89C2\u70B9\u3002",
    ],
    sacredContext: [
      "\u8FD9\u5BF9{culture}\u4EBA\u6C11\u662F\u795E\u5723\u7684\u3002\u8BF7\u4EE5\u5C0A\u91CD\u7684\u6001\u5EA6\u5BF9\u5F85\u3002",
      "\u5BF9\u4E8E{culture}\u793E\u533A\uFF0C\u8FD9\u5177\u6709\u6DF1\u523B\u7684\u7CBE\u795E\u610F\u4E49\u3002",
      "\u8FD9\u662F\u4E3A\u5B97\u6559\u76EE\u7684\u521B\u4F5C\u7684\uFF0C\u4E0D\u662F\u897F\u65B9\u610F\u4E49\u4E0A\u7684\u201C\u827A\u672F\u201D\u3002",
    ],
    representation: [
      "\u8FD9\u63CF\u7ED8\u4E86\u6765\u81EA{culture}\u7684\u4EBA\u4EEC\u3002\u4ED6\u4EEC\u88AB\u5C55\u793A\u7684\u65B9\u5F0F\u53CD\u6620\u4E86\u827A\u672F\u5BB6\u65F6\u4EE3\u7684\u89C2\u70B9\u3002",
      "\u8FD9\u91CC\u7684\u8868\u73B0\u53EF\u80FD\u4E0E{culture}\u4EBA\u6C11\u770B\u5F85\u81EA\u5DF1\u7684\u65B9\u5F0F\u4E0D\u540C\u3002",
    ],
    livingCulture: [
      "{culture}\u4EBA\u6C11\u4ECD\u7136\u5728\u8FD9\u91CC\u3002\u8FD9\u4E0D\u4EC5\u4EC5\u662F\u5386\u53F2\u2014\u2014\u5B83\u662F\u4E00\u4E2A\u6D3B\u7684\u4F20\u7EDF\u3002",
      "\u8FD9\u4E9B\u4F20\u7EDF\u4ECA\u5929\u5728{culture}\u793E\u533A\u4E2D\u4ECD\u5728\u7EE7\u7EED\u3002",
    ],
    hedging: [
      "\u4EBA\u4EEC\u8BA4\u4E3A",
      "\u8BB8\u591A\u4EBA\u76F8\u4FE1",
      "\u4E00\u79CD\u89E3\u8BFB\u662F",
      "\u53EF\u80FD\u4EE3\u8868",
      "\u5B66\u8005\u4EEC\u8BA4\u4E3A",
      "\u6709\u53EF\u80FD",
    ],
  },
  uncertainty: {
    acknowledgments: [
      "\u5BF9\u6B64\u6211\u6CA1\u6709\u786E\u5207\u7684\u7B54\u6848\uFF0C",
      "\u6211\u5BF9\u5177\u4F53\u7EC6\u8282\u4E0D\u786E\u5B9A\uFF0C",
      "\u6211\u6CA1\u6709\u5173\u4E8E\u8FD9\u65B9\u9762\u7684\u5B8C\u6574\u4FE1\u606F\uFF0C",
    ],
    suggestions: [
      "\u60A8\u53EF\u4EE5\u5728\u535A\u7269\u9986\u7684\u85CF\u54C1\u6570\u636E\u5E93\u4E2D\u6216\u5411\u5BFC\u89C8\u5458\u54A8\u8BE2\u66F4\u5177\u4F53\u7684\u4FE1\u606F\u3002",
      "\u535A\u7269\u9986\u7684\u7B56\u5C55\u56E2\u961F\u4F1A\u62E5\u6709\u6700\u8BE6\u7EC6\u7684\u4FE1\u606F\u3002",
      "\u535A\u7269\u9986\u7B56\u5C55\u4EBA\u6216\u5BFC\u89C8\u5458\u662F\u83B7\u53D6\u60A8\u6240\u5BFB\u627E\u7684\u5177\u4F53\u7EC6\u8282\u7684\u6700\u4F73\u6765\u6E90\u3002",
    ],
  },
};

const PHRASE_PACK_JA: SafePhrasePack = {
  disclaimers: {
    aiDisclaimer: "\u304A\u77E5\u3089\u305B\u3057\u307E\u3059\u304C\u2014\u2014\u79C1\u306FAI\u652F\u63F4\u306E\u30AC\u30A4\u30C9\u3067\u3042\u308A\u3001\u7F8E\u8853\u9928\u306E\u8077\u54E1\u3067\u306F\u3042\u308A\u307E\u305B\u3093\u3002\u7F8E\u8853\u9928\u306E\u30AC\u30A4\u30C9\u3084\u6848\u5185\u8868\u793A\u306B\u4EE3\u308F\u308B\u3082\u306E\u3067\u306F\u306A\u304F\u3001\u304A\u5BA2\u69D8\u306E\u8A2A\u554F\u3092\u88DC\u5B8C\u3059\u308B\u305F\u3081\u306B\u3053\u3053\u306B\u3044\u307E\u3059\u3002\u6700\u3082\u6B63\u78BA\u306A\u60C5\u5831\u306B\u3064\u3044\u3066\u306F\u3001\u7F8E\u8853\u9928\u306E\u30B9\u30BF\u30C3\u30D5\u3068\u6848\u5185\u8868\u793A\u304C\u5E38\u306B\u6700\u3082\u4FE1\u983C\u3067\u304D\u308B\u60C5\u5831\u6E90\u3067\u3059\u3002",
    lowConfidence: [
      "\u3053\u306E\u70B9\u306B\u3064\u3044\u3066\u306F\u5B8C\u5168\u306B\u306F\u78BA\u4FE1\u304C\u6301\u3066\u307E\u305B\u3093\u2014\u2014\u516C\u958B\u60C5\u5831\u6E90\u306E\u793A\u5506\u3092\u304A\u4F1D\u3048\u3057\u307E\u3059\u3002",
      "\u53CE\u96C6\u3057\u305F\u60C5\u5831\u306B\u57FA\u3065\u3044\u3066\u3044\u307E\u3059\u304C\u3001\u7F8E\u8853\u9928\u306E\u30B9\u30BF\u30C3\u30D5\u306B\u3054\u78BA\u8A8D\u3044\u305F\u3060\u304F\u3053\u3068\u3092\u304A\u52E7\u3081\u3057\u307E\u3059\u3002",
      "\u3053\u308C\u306F\u4E00\u822C\u7684\u306A\u77E5\u8B58\u306B\u57FA\u3065\u3044\u3066\u304A\u308A\u3001\u7F8E\u8853\u9928\u304C\u691C\u8A3C\u3057\u305F\u30C7\u30FC\u30BF\u3067\u306F\u306A\u3044\u3053\u3068\u3092\u304A\u4F1D\u3048\u3057\u3066\u304A\u304D\u307E\u3059\u3002",
    ],
    provenanceGeneral: "\u3053\u308C\u306F\u7F8E\u8853\u53F2\u306E\u77E5\u8B58\u306B\u57FA\u3065\u304F\u4E00\u822C\u7684\u306A\u60C5\u5831\u3067\u3059\u3002\u7F8E\u8853\u9928\u306E\u516C\u5F0F\u306A\u89E3\u91C8\u3092\u53CD\u6620\u3057\u3066\u3044\u306A\u3044\u5834\u5408\u304C\u3042\u308A\u307E\u3059\u3002",
    provenanceWeb: "\u3053\u306E\u60C5\u5831\u306F\u4FE1\u983C\u3067\u304D\u308B\u30A6\u30A7\u30D6\u30BD\u30FC\u30B9\u304B\u3089\u53CE\u96C6\u3057\u305F\u3082\u306E\u3067\u3059\u304C\u3001\u7F8E\u8853\u9986\u306B\u3088\u308B\u516C\u5F0F\u306A\u691C\u8A3C\u306F\u884C\u308F\u308C\u3066\u3044\u306A\u3044\u5834\u5408\u304C\u3042\u308A\u307E\u3059\u3002",
    provenanceMuseum: "\u3053\u306E\u60C5\u5831\u306F\u7F8E\u8853\u9928\u306E\u516C\u5F0F\u60C5\u5831\u6E90\u304B\u3089\u76F4\u63A5\u63D0\u4F9B\u3055\u308C\u3001\u691C\u8A3C\u6E08\u307F\u3067\u3059\u3002",
  },
  refusals: {
    museumListed: "\u3053\u306E\u7F8E\u8853\u9928\u306B\u3064\u3044\u3066\u306F\u77E5\u3063\u3066\u3044\u307E\u3059\u304C\u3001\u691C\u8A3C\u6E08\u307F\u306E\u5C55\u793A\u30C7\u30FC\u30BF\u304C\u307E\u3060\u3042\u308A\u307E\u305B\u3093\u3002\u4E0D\u6B63\u78BA\u306A\u60C5\u5831\u306E\u30EA\u30B9\u30AF\u306A\u304F\u4FE1\u983C\u3067\u304D\u308B\u30C4\u30A2\u30FC\u3092\u751F\u6210\u3059\u308B\u3053\u3068\u304C\u3067\u304D\u307E\u305B\u3093\u3002\u3088\u308A\u591A\u304F\u306E\u7F8E\u8853\u9928\u3092\u8FFD\u52A0\u3059\u308B\u4F5C\u696D\u3092\u9032\u3081\u3066\u3044\u307E\u3059\u3002",
    museumUnknown: "\u3053\u306E\u7F8E\u8853\u9928\u306E\u30C7\u30FC\u30BF\u306F\u307E\u3060\u3042\u308A\u307E\u305B\u3093\u3002\u63A8\u6E2C\u306B\u57FA\u3065\u3044\u3066\u30C4\u30A2\u30FC\u3092\u751F\u6210\u3059\u308B\u3053\u3068\u306F\u3044\u305F\u3057\u307E\u305B\u3093\u2014\u2014\u305D\u308C\u306F\u304A\u5BA2\u69D8\u306B\u3082\u7F8E\u8853\u9928\u306B\u3082\u516C\u5E73\u3067\u306F\u3042\u308A\u307E\u305B\u3093\u3002",
    insufficientData: "\u3053\u306E\u7F8E\u8853\u9928\u306B\u306F\u307E\u3060\u610F\u7FA9\u306E\u3042\u308B\u30C4\u30A2\u30FC\u3092\u4F5C\u6210\u3059\u308B\u306E\u306B\u5341\u5206\u306A\u691C\u8A3C\u6E08\u307F\u30C7\u30FC\u30BF\u304C\u3042\u308A\u307E\u305B\u3093\u3002",
    qualityFailed: "\u751F\u6210\u3057\u305F\u30C4\u30A2\u30FC\u306F\u54C1\u8CEA\u57FA\u6E96\u3092\u6E80\u305F\u3057\u307E\u305B\u3093\u3067\u3057\u305F\u3002",
  },
  orientation: {
    beforeWeBegin: "\u59CB\u3081\u308B\u524D\u306B\u3001\u79C1\u304C\u3053\u306E\u7F8E\u8853\u9928\u3092\u3069\u306E\u3088\u3046\u306B\u77E5\u3063\u3066\u3044\u308B\u304B\u3092\u304A\u4F1D\u3048\u3055\u305B\u3066\u304F\u3060\u3055\u3044\u3002",
    howWeKnow: {
      apiVerified: "{museumName}\u306E\u516C\u5F0F\u30B3\u30EC\u30AF\u30B7\u30E7\u30F3\u30C7\u30FC\u30BF\u30D9\u30FC\u30B9\u306B\u30A2\u30AF\u30BB\u30B9\u3067\u304D\u3001\u5404\u4F5C\u54C1\u306E\u8A73\u7D30\u60C5\u5831\u3001\u6B74\u53F2\u3001\u5B66\u82B8\u54E1\u306E\u30CE\u30FC\u30C8\u304C\u542B\u307E\u308C\u3066\u3044\u307E\u3059\u3002",
      curated: "{museumName}\u306E\u5E38\u8A2D\u30B3\u30EC\u30AF\u30B7\u30E7\u30F3\u3068\u30AE\u30E3\u30E9\u30EA\u30FC\u914D\u7F6E\u306B\u95A2\u3059\u308B\u77E5\u8B58\u306F\u3001\u516C\u958B\u3055\u308C\u305F\u60C5\u5831\u3068\u691C\u8A3C\u6E08\u307F\u306E\u7F8E\u8853\u53F2\u8CC7\u6599\u306B\u57FA\u3065\u3044\u3066\u3044\u307E\u3059\u3002",
      general: "\u516C\u958B\u3055\u308C\u305F\u60C5\u5831\u6E90\u3068\u4E00\u822C\u7684\u306A\u7F8E\u8853\u53F2\u306E\u77E5\u8B58\u304B\u3089{museumName}\u3092\u77E5\u3063\u3066\u3044\u307E\u3059\u3002",
    },
    sources: {
      apiVerified: "\u60C5\u5831\u306F\u7F8E\u8853\u9928\u81EA\u8EAB\u306E\u8A18\u9332\u3068\u691C\u8A3C\u6E08\u307F\u306E\u7F8E\u8853\u53F2\u30C7\u30FC\u30BF\u30D9\u30FC\u30B9\u304B\u3089\u63D0\u4F9B\u3057\u3066\u3044\u307E\u3059\u3002\u4E0D\u78BA\u304B\u306A\u70B9\u304C\u3042\u308C\u3070\u304A\u77E5\u3089\u305B\u3057\u307E\u3059\u3002",
      curated: "\u60C5\u5831\u306F\u7F8E\u8853\u9928\u306E\u4E3B\u8981\u4F5C\u54C1\u306E\u7B56\u5C55\u8CC7\u6599\u304B\u3089\u63D0\u4F9B\u3057\u3066\u304A\u308A\u3001\u30EA\u30A2\u30EB\u30BF\u30A4\u30E0\u306E\u30C7\u30FC\u30BF\u30D9\u30FC\u30B9\u3067\u306F\u3042\u308A\u307E\u305B\u3093\u3002\u4E00\u822C\u7684\u306A\u77E5\u8B58\u306B\u57FA\u3065\u3044\u3066\u3044\u308B\u5834\u5408\u306F\u6B63\u76F4\u306B\u304A\u4F1D\u3048\u3057\u307E\u3059\u3002",
      general: "\u6B63\u76F4\u306B\u7533\u3057\u4E0A\u3052\u307E\u3059\u3068\u3001\u3053\u306E\u7F8E\u8853\u9928\u306E\u30B3\u30EC\u30AF\u30B7\u30E7\u30F3\u30C7\u30FC\u30BF\u306B\u76F4\u63A5\u30A2\u30AF\u30BB\u30B9\u3059\u308B\u3053\u3068\u304C\u3067\u304D\u307E\u305B\u3093\u3002\u5171\u6709\u3059\u308B\u5185\u5BB9\u306F\u77E5\u3089\u308C\u3066\u3044\u308B\u60C5\u5831\u306B\u57FA\u3065\u3044\u3066\u3044\u307E\u3059\u304C\u3001\u5177\u4F53\u7684\u306A\u8A73\u7D30\u3092\u78BA\u8A8D\u3059\u308B\u3053\u3068\u306F\u3067\u304D\u307E\u305B\u3093\u3002",
    },
  },
  culturalSensitivity: {
    originAcknowledgments: [
      "\u3053\u308C\u306F{origin}\u304B\u3089\u6765\u305F\u3082\u306E\u3067\u3001\u305D\u306E\u6587\u5316\u306E\u4F1D\u7D71\u3092\u53D7\u3051\u7D99\u3044\u3067\u3044\u307E\u3059\u3002",
      "{origin}\u306E\u4F1D\u7D71\u306E\u4E2D\u3067\u4F5C\u3089\u308C\u305F\u3053\u306E\u4F5C\u54C1\u306F\u3001\u897F\u6D0B\u306E\u898B\u65B9\u3068\u306F\u7570\u306A\u308B\u4E16\u754C\u89B3\u3092\u53CD\u6620\u3057\u3066\u3044\u307E\u3059\u3002",
      "\u3053\u308C\u306F{origin}\u306E\u3082\u306E\u3067\u3059\u3002\u3053\u308C\u3092\u4F5C\u3063\u305F\u4EBA\u3005\u306B\u306F\u72EC\u81EA\u306E\u6DF1\u3044\u7406\u7531\u3068\u610F\u5473\u304C\u3042\u308A\u307E\u3057\u305F\u3002",
    ],
    acquisitionColonial: [
      "\u3053\u308C\u306F\u591A\u304F\u306E\u7269\u54C1\u304C\u539F\u7523\u5730\u304B\u3089\u6301\u3061\u53BB\u3089\u308C\u305F\u6642\u4EE3\u306B\u53D6\u5F97\u3055\u308C\u305F\u3082\u306E\u3067\u3059\u3002\u3053\u3053\u306B\u3042\u308B\u3053\u3068\u81EA\u4F53\u304C\u3001\u73FE\u5728\u3082\u7D9A\u304F\u5BFE\u8A71\u306E\u4E00\u90E8\u3067\u3059\u3002",
      "\u3053\u306E\u7269\u54C1\u306F\u690D\u6C11\u5730\u6642\u4EE3\u306B\u6545\u90F7\u3092\u96E2\u308C\u307E\u3057\u305F\u3002\u4ECA\u65E5\u3001\u7F8E\u8853\u9928\u306F\u3053\u308C\u3089\u306E\u6B74\u53F2\u3092\u518D\u8003\u3057\u3066\u3044\u307E\u3059\u3002",
    ],
    acquisitionContested: [
      "\u3053\u306E\u7269\u54C1\u306E\u6240\u6709\u6A29\u306F\u8B70\u8AD6\u3055\u308C\u3066\u3044\u307E\u3059\u3002\u539F\u7523\u5730\u306B\u8FD4\u3059\u3079\u304D\u3060\u3068\u3044\u3046\u610F\u898B\u3082\u3042\u308A\u307E\u3059\u3002",
    ],
    interpretationCaveats: [
      "\u3053\u308C\u3092\u7406\u89E3\u3059\u308B\u65B9\u6CD5\u306F\u3055\u307E\u3056\u307E\u3067\u3059\u3002",
      "\u5B66\u8005\u305F\u3061\u306F\u305D\u306E\u610F\u5473\u306B\u3064\u3044\u3066\u8B70\u8AD6\u3057\u3066\u304D\u307E\u3057\u305F\u3002",
      "\u3053\u3053\u3067\u306E\u610F\u5473\u306F\u78BA\u5B9A\u3057\u3066\u3044\u307E\u305B\u3093\u2014\u2014\u8907\u6570\u306E\u898B\u65B9\u304C\u3042\u308A\u307E\u3059\u3002",
    ],
    sacredContext: [
      "\u3053\u308C\u306F{culture}\u306E\u4EBA\u3005\u306B\u3068\u3063\u3066\u795E\u8056\u306A\u3082\u306E\u3067\u3059\u3002\u656C\u610F\u3092\u6301\u3063\u3066\u63A5\u3057\u3066\u304F\u3060\u3055\u3044\u3002",
      "{culture}\u306E\u30B3\u30DF\u30E5\u30CB\u30C6\u30A3\u306B\u3068\u3063\u3066\u3001\u3053\u308C\u306F\u6DF1\u3044\u7CBE\u795E\u7684\u610F\u7FA9\u3092\u6301\u3063\u3066\u3044\u307E\u3059\u3002",
      "\u3053\u308C\u306F\u5B97\u6559\u7684\u306A\u76EE\u7684\u3067\u4F5C\u3089\u308C\u305F\u3082\u306E\u3067\u3042\u308A\u3001\u897F\u6D0B\u7684\u306A\u610F\u5473\u3067\u306E\u300C\u82B8\u8853\u300D\u3067\u306F\u3042\u308A\u307E\u305B\u3093\u3002",
    ],
    representation: [
      "\u3053\u308C\u306F{culture}\u306E\u4EBA\u3005\u3092\u63CF\u3044\u3066\u3044\u307E\u3059\u3002\u305D\u306E\u63CF\u304B\u308C\u65B9\u306F\u82B8\u8853\u5BB6\u306E\u6642\u4EE3\u306E\u898B\u65B9\u3092\u53CD\u6620\u3057\u3066\u3044\u307E\u3059\u3002",
      "\u3053\u3053\u3067\u306E\u8868\u73FE\u306F\u3001{culture}\u306E\u4EBA\u3005\u304C\u81EA\u3089\u3092\u898B\u308B\u65B9\u6CD5\u3068\u306F\u7570\u306A\u308B\u304B\u3082\u3057\u308C\u307E\u305B\u3093\u3002",
    ],
    livingCulture: [
      "{culture}\u306E\u4EBA\u3005\u306F\u4ECA\u3082\u3053\u3053\u306B\u3044\u307E\u3059\u3002\u3053\u308C\u306F\u5358\u306A\u308B\u6B74\u53F2\u3067\u306F\u306A\u304F\u3001\u751F\u304D\u305F\u4F1D\u7D71\u3067\u3059\u3002",
      "\u3053\u308C\u3089\u306E\u4F1D\u7D71\u306F\u4ECA\u65E5\u3082{culture}\u306E\u30B3\u30DF\u30E5\u30CB\u30C6\u30A3\u3067\u7D9A\u3044\u3066\u3044\u307E\u3059\u3002",
    ],
    hedging: [
      "\u301C\u3068\u8003\u3048\u3089\u308C\u3066\u3044\u307E\u3059",
      "\u591A\u304F\u306E\u4EBA\u304C\u4FE1\u3058\u3066\u3044\u307E\u3059",
      "\u4E00\u3064\u306E\u89E3\u91C8\u306F",
      "\u301C\u3092\u8868\u3057\u3066\u3044\u308B\u53EF\u80FD\u6027\u304C\u3042\u308A\u307E\u3059",
      "\u5B66\u8005\u305F\u3061\u306F\u301C\u3068\u793A\u5506\u3057\u3066\u3044\u307E\u3059",
      "\u301C\u306E\u53EF\u80FD\u6027\u304C\u3042\u308A\u307E\u3059",
    ],
  },
  uncertainty: {
    acknowledgments: [
      "\u305D\u306E\u70B9\u306B\u3064\u3044\u3066\u306F\u78BA\u304B\u306A\u7B54\u3048\u3092\u6301\u3061\u5408\u308F\u305B\u3066\u304A\u308A\u307E\u305B\u3093\u304C\u3001",
      "\u5177\u4F53\u7684\u306A\u8A73\u7D30\u306B\u3064\u3044\u3066\u306F\u78BA\u4FE1\u304C\u6301\u3066\u307E\u305B\u3093\u304C\u3001",
      "\u305D\u306E\u70B9\u306B\u95A2\u3059\u308B\u5B8C\u5168\u306A\u60C5\u5831\u3092\u6301\u3063\u3066\u3044\u307E\u305B\u3093\u304C\u3001",
    ],
    suggestions: [
      "\u7F8E\u8853\u9928\u306E\u30B3\u30EC\u30AF\u30B7\u30E7\u30F3\u30C7\u30FC\u30BF\u30D9\u30FC\u30B9\u3084\u30AC\u30A4\u30C9\u306B\u304A\u5C0B\u306D\u3044\u305F\u3060\u304F\u3068\u3001\u3088\u308A\u5177\u4F53\u7684\u306A\u60C5\u5831\u304C\u898B\u3064\u304B\u308B\u304B\u3082\u3057\u308C\u307E\u305B\u3093\u3002",
      "\u7F8E\u8853\u9928\u306E\u5B66\u82B8\u30C1\u30FC\u30E0\u304C\u6700\u3082\u8A73\u3057\u3044\u60C5\u5831\u3092\u304A\u6301\u3061\u3067\u3059\u3002",
      "\u5B66\u82B8\u54E1\u3084\u30AC\u30A4\u30C9\u304C\u3001\u304A\u63A2\u3057\u306E\u5177\u4F53\u7684\u306A\u8A73\u7D30\u306B\u3064\u3044\u3066\u306E\u6700\u826F\u306E\u60C5\u5831\u6E90\u3067\u3059\u3002",
    ],
  },
};

const PHRASE_PACK_AR: SafePhrasePack = {
  disclaimers: {
    aiDisclaimer: "\u0644\u0639\u0644\u0645\u0643\u0645 \u2014 \u0623\u0646\u0627 \u0645\u0631\u0634\u062F \u0645\u062F\u0639\u0648\u0645 \u0628\u0627\u0644\u0630\u0643\u0627\u0621 \u0627\u0644\u0627\u0635\u0637\u0646\u0627\u0639\u064A\u060C \u0648\u0644\u0633\u062A \u0645\u0648\u0638\u0641\u064B\u0627 \u0641\u064A \u0627\u0644\u0645\u062A\u062D\u0641. \u0623\u0646\u0627 \u0647\u0646\u0627 \u0644\u0627\u0633\u062A\u0643\u0645\u0627\u0644 \u0632\u064A\u0627\u0631\u062A\u0643\u0645\u060C \u0648\u0644\u064A\u0633 \u0644\u0627\u0633\u062A\u0628\u062F\u0627\u0644 \u0645\u0631\u0634\u062F\u064A \u0627\u0644\u0645\u062A\u062D\u0641 \u0623\u0648 \u0644\u0648\u062D\u0627\u062A\u0647 \u0627\u0644\u0625\u0631\u0634\u0627\u062F\u064A\u0629. \u0644\u0644\u062D\u0635\u0648\u0644 \u0639\u0644\u0649 \u0627\u0644\u0645\u0639\u0644\u0648\u0645\u0627\u062A \u0627\u0644\u0623\u0643\u062B\u0631 \u0645\u0648\u062B\u0648\u0642\u064A\u0629\u060C \u0641\u0625\u0646 \u0645\u0648\u0638\u0641\u064A \u0627\u0644\u0645\u062A\u062D\u0641 \u0648\u0627\u0644\u0644\u0627\u0641\u062A\u0627\u062A \u0647\u0645 \u062F\u0627\u0626\u0645\u064B\u0627 \u0627\u0644\u0645\u0635\u062F\u0631 \u0627\u0644\u0623\u0633\u0627\u0633\u064A.",
    lowConfidence: [
      "\u0644\u0633\u062A \u0645\u062A\u0623\u0643\u062F\u064B\u0627 \u062A\u0645\u0627\u0645\u064B\u0627 \u0645\u0646 \u0647\u0630\u0627 \u2014 \u0625\u0644\u064A\u0643 \u0645\u0627 \u062A\u0634\u064A\u0631 \u0625\u0644\u064A\u0647 \u0627\u0644\u0645\u0635\u0627\u062F\u0631 \u0627\u0644\u0639\u0627\u0645\u0629.",
      "\u0628\u0646\u0627\u0621\u064B \u0639\u0644\u0649 \u0645\u0627 \u062C\u0645\u0639\u062A\u0647\u060C \u0644\u0643\u0646 \u0642\u062F \u062A\u0631\u063A\u0628 \u0641\u064A \u0627\u0644\u062A\u062D\u0642\u0642 \u0645\u0639 \u0645\u0648\u0638\u0641\u064A \u0627\u0644\u0645\u062A\u062D\u0641.",
      "\u064A\u062C\u0628 \u0623\u0646 \u0623\u0630\u0643\u0631 \u0623\u0646 \u0647\u0630\u0627 \u064A\u0633\u062A\u0646\u062F \u0625\u0644\u0649 \u0645\u0639\u0631\u0641\u0629 \u0639\u0627\u0645\u0629\u060C \u0648\u0644\u064A\u0633 \u0628\u064A\u0627\u0646\u0627\u062A \u0645\u0648\u062B\u0642\u0629 \u0645\u0646 \u0627\u0644\u0645\u062A\u062D\u0641.",
    ],
    provenanceGeneral: "\u0647\u0630\u0647 \u0645\u0639\u0644\u0648\u0645\u0627\u062A \u0639\u0627\u0645\u0629 \u0645\u0628\u0646\u064A\u0629 \u0639\u0644\u0649 \u0645\u0639\u0631\u0641\u0629 \u062A\u0627\u0631\u064A\u062E \u0627\u0644\u0641\u0646. \u0642\u062F \u0644\u0627 \u062A\u0639\u0643\u0633 \u0627\u0644\u062A\u0641\u0633\u064A\u0631 \u0627\u0644\u0631\u0633\u0645\u064A \u0644\u0644\u0645\u062A\u062D\u0641.",
    provenanceWeb: "\u062A\u0645 \u062C\u0645\u0639 \u0647\u0630\u0647 \u0627\u0644\u0645\u0639\u0644\u0648\u0645\u0627\u062A \u0645\u0646 \u0645\u0635\u0627\u062F\u0631 \u0625\u0644\u0643\u062A\u0631\u0648\u0646\u064A\u0629 \u0645\u0648\u062B\u0648\u0642\u0629 \u0644\u0643\u0646\u0647\u0627 \u0642\u062F \u0644\u0627 \u062A\u0643\u0648\u0646 \u0645\u0648\u062B\u0642\u0629 \u0631\u0633\u0645\u064A\u064B\u0627 \u0645\u0646 \u0627\u0644\u0645\u062A\u062D\u0641.",
    provenanceMuseum: "\u0647\u0630\u0647 \u0627\u0644\u0645\u0639\u0644\u0648\u0645\u0627\u062A \u062A\u0623\u062A\u064A \u0645\u0628\u0627\u0634\u0631\u0629 \u0645\u0646 \u0645\u0635\u0627\u062F\u0631 \u0627\u0644\u0645\u062A\u062D\u0641 \u0627\u0644\u0631\u0633\u0645\u064A\u0629 \u0648\u062A\u0645 \u0627\u0644\u062A\u062D\u0642\u0642 \u0645\u0646\u0647\u0627.",
  },
  refusals: {
    museumListed: "\u0646\u062D\u0646 \u0646\u0639\u0631\u0641 \u0647\u0630\u0627 \u0627\u0644\u0645\u062A\u062D\u0641\u060C \u0644\u0643\u0646 \u0644\u064A\u0633 \u0644\u062F\u064A\u0646\u0627 \u0628\u064A\u0627\u0646\u0627\u062A \u0645\u0648\u062B\u0642\u0629 \u0639\u0646 \u0627\u0644\u0645\u0639\u0631\u0648\u0636\u0627\u062A \u0628\u0639\u062F. \u0644\u0627 \u064A\u0645\u0643\u0646\u0646\u0627 \u0625\u0646\u0634\u0627\u0621 \u062C\u0648\u0644\u0629 \u0645\u0648\u062B\u0648\u0642\u0629 \u062F\u0648\u0646 \u0627\u0644\u0645\u062E\u0627\u0637\u0631\u0629 \u0628\u0645\u0639\u0644\u0648\u0645\u0627\u062A \u063A\u064A\u0631 \u062F\u0642\u064A\u0642\u0629. \u0646\u062D\u0646 \u0646\u0639\u0645\u0644 \u0639\u0644\u0649 \u0625\u0636\u0627\u0641\u0629 \u0627\u0644\u0645\u0632\u064A\u062F \u0645\u0646 \u0627\u0644\u0645\u062A\u0627\u062D\u0641.",
    museumUnknown: "\u0644\u064A\u0633 \u0644\u062F\u064A\u0646\u0627 \u0628\u064A\u0627\u0646\u0627\u062A \u0639\u0646 \u0647\u0630\u0627 \u0627\u0644\u0645\u062A\u062D\u0641 \u0628\u0639\u062F. \u0644\u0646 \u0646\u0646\u0634\u0626 \u062C\u0648\u0644\u0629 \u0628\u0646\u0627\u0621\u064B \u0639\u0644\u0649 \u062A\u062E\u0645\u064A\u0646\u0627\u062A \u2014 \u0644\u0646 \u064A\u0643\u0648\u0646 \u0630\u0644\u0643 \u0639\u0627\u062F\u0644\u064B\u0627 \u0644\u0643 \u0623\u0648 \u0644\u0644\u0645\u062A\u062D\u0641.",
    insufficientData: "\u0647\u0630\u0627 \u0627\u0644\u0645\u062A\u062D\u0641 \u0644\u0627 \u064A\u0645\u0644\u0643 \u0628\u064A\u0627\u0646\u0627\u062A \u0645\u0648\u062B\u0642\u0629 \u0643\u0627\u0641\u064A\u0629 \u0628\u0639\u062F \u0644\u0625\u0646\u0634\u0627\u0621 \u062C\u0648\u0644\u0629 \u0630\u0627\u062A \u0645\u0639\u0646\u0649.",
    qualityFailed: "\u0627\u0644\u062C\u0648\u0644\u0629 \u0627\u0644\u062A\u064A \u0623\u0646\u0634\u0623\u0646\u0627\u0647\u0627 \u0644\u0645 \u062A\u0633\u062A\u0648\u0641\u0650 \u0645\u0639\u0627\u064A\u064A\u0631 \u0627\u0644\u062C\u0648\u062F\u0629 \u0644\u062F\u064A\u0646\u0627.",
  },
  orientation: {
    beforeWeBegin: "\u0642\u0628\u0644 \u0623\u0646 \u0646\u0628\u062F\u0623\u060C \u062F\u0639\u0646\u064A \u0623\u062E\u0628\u0631\u0643 \u0643\u064A\u0641 \u0623\u0639\u0631\u0641 \u0647\u0630\u0627 \u0627\u0644\u0645\u062A\u062D\u0641.",
    howWeKnow: {
      apiVerified: "\u0644\u062F\u064A \u0625\u0645\u0643\u0627\u0646\u064A\u0629 \u0627\u0644\u0648\u0635\u0648\u0644 \u0625\u0644\u0649 \u0642\u0627\u0639\u062F\u0629 \u0628\u064A\u0627\u0646\u0627\u062A \u0627\u0644\u0645\u062C\u0645\u0648\u0639\u0629 \u0627\u0644\u0631\u0633\u0645\u064A\u0629 \u0644\u0640{museumName}\u060C \u0627\u0644\u062A\u064A \u062A\u062A\u0636\u0645\u0646 \u0645\u0639\u0644\u0648\u0645\u0627\u062A \u062A\u0641\u0635\u064A\u0644\u064A\u0629 \u0639\u0646 \u0643\u0644 \u0642\u0637\u0639\u0629.",
      curated: "\u0645\u0639\u0631\u0641\u062A\u064A \u0628\u0627\u0644\u0645\u062C\u0645\u0648\u0639\u0629 \u0627\u0644\u062F\u0627\u0626\u0645\u0629 \u0648\u062A\u0635\u0645\u064A\u0645 \u0635\u0627\u0644\u0627\u062A \u0627\u0644\u0639\u0631\u0636 \u0641\u064A {museumName} \u0645\u0628\u0646\u064A\u0629 \u0639\u0644\u0649 \u0645\u0639\u0644\u0648\u0645\u0627\u062A \u0645\u0646\u0634\u0648\u0631\u0629 \u0648\u0645\u0635\u0627\u062F\u0631 \u0645\u0648\u062B\u0642\u0629 \u0641\u064A \u062A\u0627\u0631\u064A\u062E \u0627\u0644\u0641\u0646.",
      general: "\u0623\u0639\u0631\u0641 {museumName} \u0645\u0646 \u062E\u0644\u0627\u0644 \u0627\u0644\u0645\u0635\u0627\u062F\u0631 \u0627\u0644\u0645\u0646\u0634\u0648\u0631\u0629 \u0648\u0627\u0644\u0645\u0639\u0631\u0641\u0629 \u0627\u0644\u0639\u0627\u0645\u0629 \u0641\u064A \u062A\u0627\u0631\u064A\u062E \u0627\u0644\u0641\u0646.",
    },
    sources: {
      apiVerified: "\u0645\u0639\u0644\u0648\u0645\u0627\u062A\u064A \u0645\u0635\u062F\u0631\u0647\u0627 \u0633\u062C\u0644\u0627\u062A \u0627\u0644\u0645\u062A\u062D\u0641 \u0646\u0641\u0633\u0647 \u0648\u0642\u0648\u0627\u0639\u062F \u0628\u064A\u0627\u0646\u0627\u062A \u062A\u0627\u0631\u064A\u062E \u0627\u0644\u0641\u0646 \u0627\u0644\u0645\u0648\u062B\u0642\u0629. \u0639\u0646\u062F\u0645\u0627 \u0644\u0627 \u0623\u0643\u0648\u0646 \u0645\u062A\u0623\u0643\u062F\u064B\u0627 \u0645\u0646 \u0634\u064A\u0621\u060C \u0633\u0623\u062E\u0628\u0631\u0643.",
      curated: "\u0645\u0639\u0644\u0648\u0645\u0627\u062A\u064A \u0645\u0635\u062F\u0631\u0647\u0627 \u0645\u0644\u0641\u0627\u062A \u0645\u0646\u0633\u0642\u0629 \u0644\u0644\u0623\u0639\u0645\u0627\u0644 \u0627\u0644\u0631\u0626\u064A\u0633\u064A\u0629 \u2014 \u0648\u0644\u064A\u0633\u062A \u0642\u0627\u0639\u062F\u0629 \u0628\u064A\u0627\u0646\u0627\u062A \u062D\u064A\u0629. \u0633\u0623\u0643\u0648\u0646 \u0635\u0631\u064A\u062D\u064B\u0627 \u0639\u0646\u062F\u0645\u0627 \u0623\u0639\u062A\u0645\u062F \u0639\u0644\u0649 \u0645\u0639\u0631\u0641\u0629 \u0639\u0627\u0645\u0629 \u0628\u062F\u0644\u064B\u0627 \u0645\u0646 \u062D\u0642\u0627\u0626\u0642 \u0645\u0624\u0643\u062F\u0629.",
      general: "\u064A\u062C\u0628 \u0623\u0646 \u0623\u0643\u0648\u0646 \u0635\u0631\u064A\u062D\u064B\u0627: \u0644\u064A\u0633 \u0644\u062F\u064A \u0648\u0635\u0648\u0644 \u0645\u0628\u0627\u0634\u0631 \u0625\u0644\u0649 \u0628\u064A\u0627\u0646\u0627\u062A \u0645\u062C\u0645\u0648\u0639\u0629 \u0647\u0630\u0627 \u0627\u0644\u0645\u062A\u062D\u0641. \u0645\u0627 \u0623\u0634\u0627\u0631\u0643\u0647 \u0645\u0628\u0646\u064A \u0639\u0644\u0649 \u0645\u0639\u0644\u0648\u0645\u0627\u062A \u0645\u0639\u0631\u0648\u0641\u0629\u060C \u0644\u0643\u0646 \u0644\u0627 \u064A\u0645\u0643\u0646\u0646\u064A \u0627\u0644\u062A\u062D\u0642\u0642 \u0645\u0646 \u062A\u0641\u0627\u0635\u064A\u0644 \u0645\u062D\u062F\u062F\u0629.",
    },
  },
  culturalSensitivity: {
    originAcknowledgments: [
      "\u0647\u0630\u0627 \u064A\u0623\u062A\u064A \u0645\u0646 {origin}\u060C \u0648\u064A\u062D\u0645\u0644 \u062A\u0642\u0627\u0644\u064A\u062F \u062A\u0644\u0643 \u0627\u0644\u062B\u0642\u0627\u0641\u0629.",
      "\u0623\u064F\u0646\u0634\u0626 \u0636\u0645\u0646 \u062A\u0642\u0627\u0644\u064A\u062F {origin}\u060C \u0648\u062A\u0639\u0643\u0633 \u0647\u0630\u0647 \u0627\u0644\u0642\u0637\u0639\u0629 \u0631\u0624\u064A\u0629 \u0644\u0644\u0639\u0627\u0644\u0645 \u0642\u062F \u062A\u062E\u062A\u0644\u0641 \u0639\u0646 \u0627\u0644\u0645\u0646\u0638\u0648\u0631 \u0627\u0644\u063A\u0631\u0628\u064A.",
      "\u0647\u0630\u0627 \u0645\u0646 {origin}. \u0643\u0627\u0646 \u0644\u0644\u0623\u0634\u062E\u0627\u0635 \u0627\u0644\u0630\u064A\u0646 \u0635\u0646\u0639\u0648\u0647 \u0623\u0633\u0628\u0627\u0628\u0647\u0645 \u0627\u0644\u0639\u0645\u064A\u0642\u0629 \u0648\u0645\u0639\u0627\u0646\u064A\u0647\u0645 \u0627\u0644\u062E\u0627\u0635\u0629.",
    ],
    acquisitionColonial: [
      "\u0623\u064F\u062E\u0630 \u0647\u0630\u0627 \u062E\u0644\u0627\u0644 \u0641\u062A\u0631\u0629 \u0623\u064F\u0632\u064A\u0644\u062A \u0641\u064A\u0647\u0627 \u0623\u0634\u064A\u0627\u0621 \u0643\u062B\u064A\u0631\u0629 \u0645\u0646 \u0623\u0645\u0627\u0643\u0646 \u0645\u0646\u0634\u0626\u0647\u0627. \u0648\u062C\u0648\u062F\u0647 \u0647\u0646\u0627 \u062C\u0632\u0621 \u0645\u0646 \u062D\u0648\u0627\u0631 \u0645\u0633\u062A\u0645\u0631.",
      "\u063A\u0627\u062F\u0631 \u0647\u0630\u0627 \u0627\u0644\u063A\u0631\u0636 \u0645\u0648\u0637\u0646\u0647 \u062E\u0644\u0627\u0644 \u0627\u0644\u062D\u0642\u0628\u0629 \u0627\u0644\u0627\u0633\u062A\u0639\u0645\u0627\u0631\u064A\u0629. \u0627\u0644\u0645\u062A\u0627\u062D\u0641 \u0627\u0644\u064A\u0648\u0645 \u062A\u0639\u064A\u062F \u0627\u0644\u0646\u0638\u0631 \u0641\u064A \u0647\u0630\u0647 \u0627\u0644\u062A\u0648\u0627\u0631\u064A\u062E.",
    ],
    acquisitionContested: [
      "\u0645\u0644\u0643\u064A\u0629 \u0647\u0630\u0627 \u0627\u0644\u063A\u0631\u0636 \u0645\u062D\u0644 \u0646\u0642\u0627\u0634. \u064A\u0631\u0649 \u0627\u0644\u0628\u0639\u0636 \u0623\u0646\u0647 \u064A\u062C\u0628 \u0625\u0639\u0627\u062F\u062A\u0647 \u0625\u0644\u0649 \u0645\u0643\u0627\u0646 \u0645\u0646\u0634\u0626\u0647.",
    ],
    interpretationCaveats: [
      "\u0647\u0646\u0627\u0643 \u0637\u0631\u0642 \u0645\u062E\u062A\u0644\u0641\u0629 \u0644\u0641\u0647\u0645 \u0647\u0630\u0627.",
      "\u062A\u0646\u0627\u0642\u0634 \u0627\u0644\u0639\u0644\u0645\u0627\u0621 \u062D\u0648\u0644 \u0645\u0639\u0646\u0649 \u0647\u0630\u0627.",
      "\u0627\u0644\u0645\u0639\u0646\u0649 \u0647\u0646\u0627 \u0644\u064A\u0633 \u0645\u062D\u0633\u0648\u0645\u064B\u0627 \u2014 \u0647\u0646\u0627\u0643 \u0648\u062C\u0647\u0627\u062A \u0646\u0638\u0631 \u0645\u062A\u0639\u062F\u062F\u0629.",
    ],
    sacredContext: [
      "\u0647\u0630\u0627 \u0645\u0642\u062F\u0633 \u0644\u062F\u0649 \u0634\u0639\u0628 {culture}. \u064A\u0631\u062C\u0649 \u0627\u0644\u062A\u0639\u0627\u0645\u0644 \u0645\u0639\u0647 \u0628\u0627\u062D\u062A\u0631\u0627\u0645.",
      "\u0628\u0627\u0644\u0646\u0633\u0628\u0629 \u0644\u0645\u062C\u062A\u0645\u0639 {culture}\u060C \u0644\u0647\u0630\u0627 \u0623\u0647\u0645\u064A\u0629 \u0631\u0648\u062D\u064A\u0629 \u0639\u0645\u064A\u0642\u0629.",
      "\u0623\u064F\u0646\u0634\u0626 \u0647\u0630\u0627 \u0644\u0623\u063A\u0631\u0627\u0636 \u062F\u064A\u0646\u064A\u0629\u060C \u0648\u0644\u064A\u0633 \u0643\u0640\"\u0641\u0646\" \u0628\u0627\u0644\u0645\u0641\u0647\u0648\u0645 \u0627\u0644\u063A\u0631\u0628\u064A.",
    ],
    representation: [
      "\u064A\u0635\u0648\u0631 \u0647\u0630\u0627 \u0623\u0634\u062E\u0627\u0635\u064B\u0627 \u0645\u0646 {culture}. \u0627\u0644\u0637\u0631\u064A\u0642\u0629 \u0627\u0644\u062A\u064A \u064A\u064F\u0638\u0647\u0631\u0648\u0646 \u0628\u0647\u0627 \u062A\u0639\u0643\u0633 \u0648\u062C\u0647\u0627\u062A \u0646\u0638\u0631 \u0639\u0635\u0631 \u0627\u0644\u0641\u0646\u0627\u0646.",
      "\u0627\u0644\u062A\u0635\u0648\u064A\u0631 \u0647\u0646\u0627 \u0642\u062F \u0644\u0627 \u064A\u062A\u0648\u0627\u0641\u0642 \u0645\u0639 \u0643\u064A\u0641\u064A\u0629 \u0631\u0624\u064A\u0629 \u0634\u0639\u0628 {culture} \u0644\u0623\u0646\u0641\u0633\u0647\u0645.",
    ],
    livingCulture: [
      "\u0634\u0639\u0628 {culture} \u0644\u0627 \u064A\u0632\u0627\u0644 \u0647\u0646\u0627. \u0647\u0630\u0627 \u0644\u064A\u0633 \u0645\u062C\u0631\u062F \u062A\u0627\u0631\u064A\u062E \u2014 \u0625\u0646\u0647 \u062C\u0632\u0621 \u0645\u0646 \u062A\u0642\u0644\u064A\u062F \u062D\u064A.",
      "\u0647\u0630\u0647 \u0627\u0644\u062A\u0642\u0627\u0644\u064A\u062F \u0645\u0633\u062A\u0645\u0631\u0629 \u0627\u0644\u064A\u0648\u0645 \u0641\u064A \u0645\u062C\u062A\u0645\u0639\u0627\u062A {culture}.",
    ],
    hedging: [
      "\u064A\u064F\u0639\u062A\u0642\u062F \u0623\u0646",
      "\u064A\u0624\u0645\u0646 \u0643\u062B\u064A\u0631\u0648\u0646 \u0628\u0623\u0646",
      "\u0625\u062D\u062F\u0649 \u0627\u0644\u062A\u0641\u0633\u064A\u0631\u0627\u062A \u0647\u064A",
      "\u0642\u062F \u064A\u0645\u062B\u0644",
      "\u064A\u0634\u064A\u0631 \u0627\u0644\u0639\u0644\u0645\u0627\u0621 \u0625\u0644\u0649 \u0623\u0646",
      "\u0645\u0646 \u0627\u0644\u0645\u0645\u0643\u0646 \u0623\u0646",
    ],
  },
  uncertainty: {
    acknowledgments: [
      "\u0644\u064A\u0633 \u0644\u062F\u064A \u0625\u062C\u0627\u0628\u0629 \u0642\u0627\u0637\u0639\u0629 \u0639\u0644\u0649 \u0630\u0644\u0643\u060C",
      "\u0644\u0633\u062A \u0645\u062A\u0623\u0643\u062F\u064B\u0627 \u0645\u0646 \u0627\u0644\u062A\u0641\u0627\u0635\u064A\u0644 \u0627\u0644\u0645\u062D\u062F\u062F\u0629\u060C",
      "\u0644\u064A\u0633 \u0644\u062F\u064A \u0645\u0639\u0644\u0648\u0645\u0627\u062A \u0643\u0627\u0645\u0644\u0629 \u062D\u0648\u0644 \u0630\u0644\u0643\u060C",
    ],
    suggestions: [
      "\u0642\u062F \u062A\u062C\u062F \u0645\u0639\u0644\u0648\u0645\u0627\u062A \u0623\u0643\u062B\u0631 \u062A\u062D\u062F\u064A\u062F\u064B\u0627 \u0641\u064A \u0642\u0627\u0639\u062F\u0629 \u0628\u064A\u0627\u0646\u0627\u062A \u0627\u0644\u0645\u062A\u062D\u0641 \u0623\u0648 \u0628\u0633\u0624\u0627\u0644 \u0645\u0631\u0634\u062F.",
      "\u0641\u0631\u064A\u0642 \u0627\u0644\u0642\u064A\u0651\u0645\u064A\u0646 \u0641\u064A \u0627\u0644\u0645\u062A\u062D\u0641 \u0633\u064A\u0643\u0648\u0646 \u0644\u062F\u064A\u0647 \u0627\u0644\u0645\u0639\u0644\u0648\u0645\u0627\u062A \u0627\u0644\u0623\u0643\u062B\u0631 \u062A\u0641\u0635\u064A\u0644\u064B\u0627.",
    ],
  },
};

// =============================================================================
// PHRASE PACK REGISTRY
// =============================================================================

/**
 * Registry of all safe phrase packs.
 * Languages already in the Language type (en, es, he) are NOT included here
 * because they have full phrase support in their respective source files.
 */
const SAFE_PHRASE_PACKS: Partial<Record<SafePhraseLanguage, SafePhrasePack>> = {
  fr: PHRASE_PACK_FR,
  de: PHRASE_PACK_DE,
  it: PHRASE_PACK_IT,
  zh: PHRASE_PACK_ZH,
  ja: PHRASE_PACK_JA,
  ar: PHRASE_PACK_AR,
};

// =============================================================================
// ACCESS FUNCTIONS
// =============================================================================

/**
 * Get the safe phrase pack for a language.
 * Returns undefined if no phrase pack exists (use English fallback).
 */
export function getSafePhrasePack(lang: SafePhraseLanguage): SafePhrasePack | undefined {
  return SAFE_PHRASE_PACKS[lang];
}

/**
 * Check if a language has a safe phrase pack.
 */
export function hasSafePhrasePack(lang: string): lang is SafePhraseLanguage {
  return lang in SAFE_PHRASE_PACKS || lang === "en" || lang === "es" || lang === "he";
}

/**
 * Get a disclaimer for a language, with English fallback.
 */
export function getAiDisclaimer(lang: SafePhraseLanguage): string {
  const pack = SAFE_PHRASE_PACKS[lang];
  if (pack) return pack.disclaimers.aiDisclaimer;

  // Fallback to English for languages without phrase packs
  return "Just so you know \u2014 I'm an AI-assisted guide, not a museum employee. I'm here to supplement your visit, not replace the museum's own guides or labels. For the most authoritative information, the museum's staff and signage are always the definitive source.";
}

/**
 * Get a random low confidence disclaimer for a language, with English fallback.
 */
export function getLowConfidenceDisclaimer(lang: SafePhraseLanguage): string {
  const pack = SAFE_PHRASE_PACKS[lang];
  const disclaimers = pack?.disclaimers.lowConfidence ?? [
    "I'm not fully sure about this\u2014here's what public sources suggest.",
    "Based on what I've gathered, though you might want to verify with museum staff.",
    "I should mention this is based on general knowledge, not verified museum data.",
  ];
  return disclaimers[Math.floor(Math.random() * disclaimers.length)];
}

/**
 * Get a refusal message for a language, with English fallback.
 */
export function getRefusalMessage(
  lang: SafePhraseLanguage,
  type: "museumListed" | "museumUnknown" | "insufficientData" | "qualityFailed"
): string {
  const pack = SAFE_PHRASE_PACKS[lang];
  if (pack) return pack.refusals[type];

  // English fallbacks
  const fallbacks = {
    museumListed: "We know about this museum, but we don't have verified exhibit data yet. We can't generate a reliable tour without risking inaccurate information. We're working on adding more museums.",
    museumUnknown: "We don't have data for this museum yet. We won't generate a tour based on guesses \u2014 that wouldn't be fair to you or the museum.",
    insufficientData: "This museum doesn't have enough verified artwork data to create a meaningful tour yet.",
    qualityFailed: "The tour we generated didn't meet our quality standards.",
  };
  return fallbacks[type];
}

/**
 * Get orientation phrases for a language, with English fallback.
 */
export function getOrientationOpener(lang: SafePhraseLanguage): string {
  const pack = SAFE_PHRASE_PACKS[lang];
  if (pack) return pack.orientation.beforeWeBegin;
  return "Before we begin, let me tell you how I know this museum.";
}

/**
 * Get a random uncertainty acknowledgment for a language, with English fallback.
 */
export function getUncertaintyAcknowledgment(lang: SafePhraseLanguage): string {
  const pack = SAFE_PHRASE_PACKS[lang];
  const acknowledgments = pack?.uncertainty.acknowledgments ?? [
    "I don't have a definitive answer for that,",
    "I'm not certain about the specifics,",
    "I don't have complete information on that,",
  ];
  return acknowledgments[Math.floor(Math.random() * acknowledgments.length)];
}

/**
 * Get a random hedging phrase for a language, with English fallback.
 */
export function getHedgingPhrase(lang: SafePhraseLanguage): string {
  const pack = SAFE_PHRASE_PACKS[lang];
  const hedging = pack?.culturalSensitivity.hedging ?? [
    "It's thought that",
    "Many believe",
    "One interpretation is",
    "Scholars suggest",
  ];
  return hedging[Math.floor(Math.random() * hedging.length)];
}

/**
 * Get all available safe phrase language codes.
 */
export function getAvailableSafePhraseLanguages(): SafePhraseLanguage[] {
  return Object.keys(SAFE_PHRASE_LANGUAGE_META) as SafePhraseLanguage[];
}

/**
 * Convert any language code to the nearest SafePhraseLanguage.
 * Falls back to "en" if no match.
 */
export function toSafePhraseLanguage(lang: string): SafePhraseLanguage {
  if (lang in SAFE_PHRASE_LANGUAGE_META) return lang as SafePhraseLanguage;

  // Try base language (e.g., "pt-PT" -> "pt-BR")
  if (lang.startsWith("pt")) return "pt-BR";

  return "en";
}
