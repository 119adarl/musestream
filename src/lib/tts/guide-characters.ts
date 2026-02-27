/**
 * =============================================================================
 * GUIDE CHARACTER VOICE SYSTEM — Expressive Voice Personas
 * =============================================================================
 *
 * Each persona is tuned for **maximum expressiveness** with ElevenLabs neural
 * voices.  Voice settings favour low stability / high style so the TTS engine
 * has room to modulate naturally across narrative phases (orientation → rising
 * → climax → reflection).
 *
 * Core Personas (REQUIRED — these names are user-facing in onboarding):
 *   1. Professional Docent  — authoritative yet warm, measured delivery
 *   2. Warm Storyteller     — dramatic, emotionally vivid, brings art to life
 *   3. Calm Reflective      — contemplative, unhurried, meditative warmth
 *   4. Energetic Guide      — upbeat, engaging, great for kids/groups
 *
 * Per-phase modulation (`getPhaseVoiceModulation`):
 *   The voice settings shift automatically depending on narrative phase so that
 *   a single tour never sounds monotone.  E.g. the Storyteller lowers stability
 *   and raises style at the "climax" phase for maximum drama.
 */

import type { VoicePersonality, VoiceGender, VoiceProfile } from "./types";
import type { Language, FullLanguageRecord } from "../i18n/languages";
import { langRecord, langRecordMap, getLocalizedTemplate } from "../i18n/languages";

// =============================================================================
// NARRATIVE PHASE MODULATION
// =============================================================================

/** Narrative phases used by the tour planner */
export type NarrativePhase = "orientation" | "rising" | "climax" | "reflection";

/**
 * Per-phase delta applied on top of a character's base voice settings.
 * Positive values increase, negative decrease.  Clamped to [0,1] at runtime.
 */
export interface PhaseVoiceDelta {
  stabilityDelta: number;
  styleDelta: number;
  rateDelta: number;       // multiplied onto base rate
  pitchDelta: string;      // e.g. "+2%"
  pauseMultiplierDelta: number;
}

/**
 * Get per-phase voice modulation for a guide character.
 *
 * This is the key expressiveness lever — it ensures the voice **changes** as
 * the narrative progresses rather than staying flat.
 */
export function getPhaseVoiceModulation(
  character: GuideCharacter,
  phase: NarrativePhase,
): PhaseVoiceDelta {
  const MODULATIONS: Record<GuideCharacter, Record<NarrativePhase, PhaseVoiceDelta>> = {
    storyteller: {
      orientation: { stabilityDelta: +0.05, styleDelta: -0.05, rateDelta: -0.03, pitchDelta: "+0%", pauseMultiplierDelta: +0.1 },
      rising:      { stabilityDelta: -0.08, styleDelta: +0.10, rateDelta: +0.02, pitchDelta: "+3%", pauseMultiplierDelta: -0.1 },
      climax:      { stabilityDelta: -0.15, styleDelta: +0.15, rateDelta: +0.04, pitchDelta: "+5%", pauseMultiplierDelta: -0.2 },
      reflection:  { stabilityDelta: +0.10, styleDelta: -0.05, rateDelta: -0.05, pitchDelta: "-2%", pauseMultiplierDelta: +0.3 },
    },
    professional: {
      orientation: { stabilityDelta: +0.03, styleDelta: +0.00, rateDelta: +0.00, pitchDelta: "+0%", pauseMultiplierDelta: 0 },
      rising:      { stabilityDelta: -0.03, styleDelta: +0.05, rateDelta: +0.01, pitchDelta: "+1%", pauseMultiplierDelta: -0.05 },
      climax:      { stabilityDelta: -0.06, styleDelta: +0.10, rateDelta: +0.02, pitchDelta: "+2%", pauseMultiplierDelta: -0.1 },
      reflection:  { stabilityDelta: +0.05, styleDelta: -0.03, rateDelta: -0.03, pitchDelta: "-1%", pauseMultiplierDelta: +0.15 },
    },
    warm: {
      orientation: { stabilityDelta: +0.02, styleDelta: +0.03, rateDelta: -0.02, pitchDelta: "+1%", pauseMultiplierDelta: +0.05 },
      rising:      { stabilityDelta: -0.05, styleDelta: +0.08, rateDelta: +0.01, pitchDelta: "+2%", pauseMultiplierDelta: -0.05 },
      climax:      { stabilityDelta: -0.10, styleDelta: +0.12, rateDelta: +0.03, pitchDelta: "+3%", pauseMultiplierDelta: -0.1 },
      reflection:  { stabilityDelta: +0.08, styleDelta: -0.04, rateDelta: -0.04, pitchDelta: "-1%", pauseMultiplierDelta: +0.2 },
    },
    enthusiastic: {
      orientation: { stabilityDelta: 0, styleDelta: +0.02, rateDelta: +0.00, pitchDelta: "+1%", pauseMultiplierDelta: 0 },
      rising:      { stabilityDelta: -0.05, styleDelta: +0.08, rateDelta: +0.03, pitchDelta: "+4%", pauseMultiplierDelta: -0.1 },
      climax:      { stabilityDelta: -0.10, styleDelta: +0.12, rateDelta: +0.05, pitchDelta: "+6%", pauseMultiplierDelta: -0.15 },
      reflection:  { stabilityDelta: +0.05, styleDelta: -0.05, rateDelta: -0.04, pitchDelta: "-2%", pauseMultiplierDelta: +0.1 },
    },
  };
  return MODULATIONS[character][phase];
}

/**
 * Apply a PhaseVoiceDelta to base voice settings, returning concrete values.
 */
export function applyPhaseModulation(
  base: GuideCharacterInfo["voiceSettings"],
  baseSSML: SSMLStyleConfig,
  delta: PhaseVoiceDelta,
): { voiceSettings: GuideCharacterInfo["voiceSettings"]; ssmlStyle: SSMLStyleConfig } {
  const clamp = (v: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
  return {
    voiceSettings: {
      stability: clamp(base.stability + delta.stabilityDelta),
      similarity_boost: base.similarity_boost,
      style: clamp(base.style + delta.styleDelta),
      use_speaker_boost: base.use_speaker_boost,
    },
    ssmlStyle: {
      ...baseSSML,
      rate: +(baseSSML.rate + delta.rateDelta).toFixed(3),
      pitch: delta.pitchDelta, // override — caller can merge if needed
      pauseMultiplier: +(baseSSML.pauseMultiplier + delta.pauseMultiplierDelta).toFixed(2),
    },
  };
}

/**
 * Guide character types available to users
 */
export type GuideCharacter = 
  | "warm"           // Warm Companion - soothing, conversational
  | "professional"   // Professional Docent - calm, authoritative
  | "storyteller"    // Storyteller - expressive, vivid
  | "enthusiastic";  // Energetic Friend - upbeat, engaging

/**
 * SSML style configuration for each personality
 */
export interface SSMLStyleConfig {
  /** Speaking rate (0.5 = slow, 1.0 = normal, 1.5 = fast) */
  rate: number;
  /** Pitch adjustment (e.g., "-5%" for lower, "+10%" for higher) */
  pitch: string;
  /** Volume level */
  volume: "soft" | "medium" | "loud";
  /** How much to emphasize artwork titles */
  emphasisLevel: "none" | "reduced" | "moderate" | "strong";
  /** Pause multiplier after sentences (1.0 = normal) */
  pauseMultiplier: number;
  /** Whether to add contemplative pauses */
  addContemplativePauses: boolean;
  /** Words per minute estimate for this style */
  wordsPerMinute: number;
}

/**
 * Guide character metadata for UI display and TTS configuration
 */
export interface GuideCharacterInfo {
  id: GuideCharacter;
  /** Display names by language */
  name: FullLanguageRecord<string>;
  /** Descriptions by language */
  description: FullLanguageRecord<string>;
  /** Short tagline for compact views */
  tagline: FullLanguageRecord<string>;
  /** Emoji representation */
  emoji: string;
  /** Voice personality category */
  voicePersonality: VoicePersonality;
  /** Preferred voice gender */
  preferredGender: VoiceGender;
  /** ElevenLabs voice settings */
  voiceSettings: {
    stability: number;       // 0-1, higher = more consistent
    similarity_boost: number; // 0-1, higher = more similar to original
    style: number;           // 0-1, higher = more expressive
    use_speaker_boost: boolean;
  };
  /** SSML style configuration */
  ssmlStyle: SSMLStyleConfig;
  /** Best for these contexts */
  bestFor: string[];
}

/**
 * Guide character definitions with EXPRESSIVE TTS settings.
 *
 * Compared to the previous "safe" configuration:
 *   • stability is LOWER → allows natural pitch/cadence variation
 *   • style is HIGHER → the ElevenLabs engine uses more expressive prosody
 *   • pause multipliers are tuned per persona so each one *feels* different
 *
 * Combined with per-phase modulation (`getPhaseVoiceModulation`), this
 * ensures no tour ever sounds monotone.
 */
export const GUIDE_CHARACTERS: Record<GuideCharacter, GuideCharacterInfo> = {
  // =========================================================================
  // CALM REFLECTIVE (Default) — contemplative, unhurried, meditative warmth
  // =========================================================================
  warm: {
    id: "warm",
    name: langRecord({
      en: "Calm Reflective",
      es: "Reflexivo Tranquilo",
      he: "רגוע והרהורי",
    }),
    tagline: langRecord({
      en: "Contemplative & unhurried",
      es: "Contemplativo y pausado",
      he: "מתבונן ולא ממהר",
    }),
    description: langRecord({
      en: "A gentle, contemplative voice that lets art breathe. Unhurried pacing, warm silences, and meditative reflections that invite you to look deeper.",
      es: "Una voz suave y contemplativa que deja respirar al arte. Ritmo pausado, silencios cálidos y reflexiones meditativas.",
      he: "קול עדין והרהורי שנותן לאמנות לנשום. קצב רגוע, שתיקות חמות והרהורים מדיטטיביים.",
    }),
    emoji: "🌙",
    voicePersonality: "calm",
    preferredGender: "female",
    voiceSettings: {
      stability: 0.52,         // Low — allow natural variation
      similarity_boost: 0.75,
      style: 0.65,             // Expressive but gentle
      use_speaker_boost: true,
    },
    ssmlStyle: {
      rate: 0.82,              // Unhurried, meditative pace
      pitch: "+1%",            // Soft, neutral
      volume: "medium",
      emphasisLevel: "moderate",
      pauseMultiplier: 1.6,    // Extra generous pauses — contemplative
      addContemplativePauses: true,
      wordsPerMinute: 115,     // Slowest — lets silence work
    },
    bestFor: ["solo visitors", "reflective experiences", "meditation-like visits"],
  },

  // =========================================================================
  // PROFESSIONAL DOCENT — authoritative yet warm, measured delivery
  // =========================================================================
  professional: {
    id: "professional",
    name: langRecord({
      en: "Professional Docent",
      es: "Docente Profesional",
      he: "מדריך מקצועי",
    }),
    tagline: langRecord({
      en: "Authoritative & insightful",
      es: "Experto y perspicaz",
      he: "סמכותי ומעמיק",
    }),
    description: langRecord({
      en: "Clear, measured delivery that conveys deep knowledge without being dry. Subtle emphasis reveals hidden connections; contemplative pauses invite you to look closer.",
      es: "Narración clara y medida que transmite conocimiento profundo sin ser aburrida.",
      he: "הקראה ברורה ומדודה שמעבירה ידע עמוק מבלי להיות יבשה.",
    }),
    emoji: "🎓",
    voicePersonality: "professional",
    preferredGender: "male",
    voiceSettings: {
      stability: 0.62,         // ↓ from 0.82 — less robotic, still composed
      similarity_boost: 0.75,
      style: 0.48,             // ↑ from 0.30 — warmer authority
      use_speaker_boost: true,
    },
    ssmlStyle: {
      rate: 0.84,              // Measured, deeply unhurried
      pitch: "-3%",            // Slightly lower for authority
      volume: "medium",
      emphasisLevel: "moderate", // ↑ from "reduced" — subtle but present
      pauseMultiplier: 1.5,    // Generous pauses for reflection
      addContemplativePauses: true,
      wordsPerMinute: 118,     // Slower, more thoughtful
    },
    bestFor: ["art history students", "serious collectors", "in-depth study"],
  },

  // =========================================================================
  // WARM STORYTELLER — dramatic, emotionally vivid, warm
  // =========================================================================
  storyteller: {
    id: "storyteller",
    name: langRecord({
      en: "Warm Storyteller",
      es: "Narrador Cálido",
      he: "מספר סיפורים חם",
    }),
    tagline: langRecord({
      en: "Dramatic & expressive",
      es: "Dramático y expresivo",
      he: "דרמטי ואקספרסיבי",
    }),
    description: langRecord({
      en: "Every artwork becomes a story. Dramatic tension, emotional peaks, whispered revelations — this voice paints pictures with words.",
      es: "Cada obra se convierte en una historia. Tensión dramática, picos emocionales, revelaciones susurradas.",
      he: "כל יצירה הופכת לסיפור. מתח דרמטי, שיאים רגשיים, גילויים לחושים.",
    }),
    emoji: "📖",
    voicePersonality: "narrator",
    preferredGender: "female",
    voiceSettings: {
      stability: 0.38,         // ↓ from 0.55 — maximum expressive range
      similarity_boost: 0.80,
      style: 0.88,             // ↑ from 0.75 — peak expressiveness
      use_speaker_boost: true,
    },
    ssmlStyle: {
      rate: 0.90,              // Drama needs room to breathe
      pitch: "0%",             // Natural, varies with emotion
      volume: "medium",
      emphasisLevel: "strong", // Strong emphasis on key moments
      pauseMultiplier: 1.35,   // Dramatic pauses between beats
      addContemplativePauses: true,
      wordsPerMinute: 132,     // Let drama build
    },
    bestFor: ["narrative lovers", "emotional experiences", "memorable visits"],
  },

  // =========================================================================
  // ENERGETIC GUIDE — upbeat, great for families
  // =========================================================================
  enthusiastic: {
    id: "enthusiastic",
    name: langRecord({
      en: "Energetic Guide",
      es: "Guía Energético",
      he: "מדריך נמרץ",
    }),
    tagline: langRecord({
      en: "Fun & engaging",
      es: "Divertido y cautivador",
      he: "כיפי ומעניין",
    }),
    description: langRecord({
      en: "Upbeat energy that makes every piece feel like a discovery. Infectious enthusiasm, playful questions, genuine excitement.",
      es: "Energía animada que hace que cada pieza se sienta como un descubrimiento.",
      he: "אנרגיה שגורמת לכל יצירה להרגיש כמו גילוי. התלהבות מדבקת ושאלות משחקיות.",
    }),
    emoji: "⚡",
    voicePersonality: "energetic",
    preferredGender: "male",
    voiceSettings: {
      stability: 0.38,         // ↓ from 0.50 — dynamic, unpredictable
      similarity_boost: 0.85,
      style: 0.90,             // ↑ from 0.80 — maximum energy
      use_speaker_boost: true,
    },
    ssmlStyle: {
      rate: 0.95,              // Energetic but not rushed
      pitch: "+5%",            // Higher, more excited
      volume: "loud",          // More projection
      emphasisLevel: "strong", // Enthusiastic emphasis
      pauseMultiplier: 1.1,    // Brief pauses — keep energy but breathe
      addContemplativePauses: false,
      wordsPerMinute: 148,     // Lively
    },
    bestFor: ["families with kids", "groups", "casual visitors"],
  },
};

/**
 * ElevenLabs voice IDs optimized for each guide character
 * These are specific voices that match each character's personality
 */
export const ENGLISH_GUIDE_VOICES: Record<GuideCharacter, {
  voiceId: string;
  voiceName: string;
  description: string;
}> = {
  professional: {
    voiceId: "pNInz6obpgDQGcFmaJgB", // Adam - calm, deep male voice
    voiceName: "Adam",
    description: "Calm, authoritative male voice perfect for educational content",
  },
  storyteller: {
    voiceId: "jBpfuIE2acCO8z3wKNLl", // Gigi - expressive female narrator
    voiceName: "Gigi",
    description: "Expressive female storyteller with dramatic range",
  },
  warm: {
    voiceId: "21m00Tcm4TlvDq8ikWAM", // Rachel - warm, soothing female voice
    voiceName: "Rachel",
    description: "Warm, friendly female voice ideal for conversational narration",
  },
  enthusiastic: {
    voiceId: "cjVigY5qzO86Huf0OWal", // Eric - energetic male voice
    voiceName: "Eric",
    description: "Energetic, engaging male voice great for dynamic content",
  },
};

/**
 * Get guide character info
 */
export function getGuideCharacter(character: GuideCharacter): GuideCharacterInfo {
  return GUIDE_CHARACTERS[character];
}

/**
 * Get all guide characters for selection UI
 */
export function getAllGuideCharacters(): GuideCharacterInfo[] {
  return Object.values(GUIDE_CHARACTERS);
}

/**
 * Get the optimal voice ID for a guide character
 */
export function getVoiceIdForCharacter(character: GuideCharacter): string {
  return ENGLISH_GUIDE_VOICES[character].voiceId;
}

/**
 * Get voice settings for a guide character
 */
export function getVoiceSettingsForCharacter(character: GuideCharacter): GuideCharacterInfo["voiceSettings"] {
  return GUIDE_CHARACTERS[character].voiceSettings;
}

/**
 * Get SSML style configuration for a guide character
 */
export function getSSMLStyleForCharacter(character: GuideCharacter): SSMLStyleConfig {
  return GUIDE_CHARACTERS[character].ssmlStyle;
}

/**
 * Get the best personality for a given context
 */
export function getRecommendedCharacter(context: {
  isFamily?: boolean;
  isGroup?: boolean;
  isFirstTime?: boolean;
  isExpert?: boolean;
  hasKids?: boolean;
}): GuideCharacter {
  if (context.hasKids || context.isFamily) {
    return "enthusiastic";
  }
  if (context.isExpert) {
    return "professional";
  }
  if (context.isFirstTime) {
    return "warm";
  }
  if (context.isGroup) {
    return "enthusiastic";
  }
  return "warm"; // Default
}

/**
 * Create a VoiceProfile for a guide character
 */
export function createVoiceProfileForCharacter(
  character: GuideCharacter,
  language: Language = "en"
): VoiceProfile {
  const charInfo = GUIDE_CHARACTERS[character];
  const voiceInfo = ENGLISH_GUIDE_VOICES[character];
  
  return {
    id: voiceInfo.voiceId,
    name: voiceInfo.voiceName,
    provider: "elevenlabs",
    language,
    gender: charInfo.preferredGender,
    personality: charInfo.voicePersonality,
    description: voiceInfo.description,
    isPremium: true,
  };
}

/**
 * Get preview sample text for a character (varies by personality).
 * These samples are designed to SHOW the persona's voice:
 *   - Professional Docent: insight + pause + reveal
 *   - Warm Storyteller: dramatic scene, emotional peaks
 *   - Calm Reflective: meditative, silence-aware, unhurried
 *   - Energetic Guide: exclamatory, questions, discovery
 */
export function getPreviewTextForCharacter(character: GuideCharacter, language: Language = "en"): string {
  const samples: Record<GuideCharacter, FullLanguageRecord<string>> = langRecordMap({
    warm: langRecord({
      en: "Take a breath... and just look. Let the silence settle. Notice how the light rests on the surface, how the colours seem to hum. There's no rush. Some things only reveal themselves when you slow down.",
      es: "Respira... y solo mira. Deja que el silencio se asiente. Nota cómo la luz descansa sobre la superficie. No hay prisa. Algunas cosas solo se revelan cuando desaceleras.",
      he: "קח נשימה... ופשוט הסתכל. תן לשקט לשקוע. שים לב איך האור נח על המשטח. אין לאן למהר. יש דברים שנחשפים רק כשמאטים.",
      fr: "Respirez... et regardez, simplement. Laissez le silence s'installer. Voyez comment la lumière repose sur la surface. Rien ne presse. Certaines choses ne se révèlent que lorsqu'on ralentit.",
      de: "Atmen Sie tief ein... und schauen Sie einfach. Lassen Sie die Stille wirken. Bemerken Sie, wie das Licht auf der Oberfläche ruht. Keine Eile. Manche Dinge zeigen sich erst, wenn man langsamer wird.",
      zh: "深呼吸... 然后静静地看。让寂静沉淀下来。注意光线如何停留在表面上，色彩似乎在低吟。不必着急。有些事物，只有当你慢下来时才会显现。",
      ja: "ゆっくり息をして... ただ見てください。静寂に身を委ねましょう。光がどのように表面に落ちているか、色がどう響き合っているか。急ぐ必要はありません。ゆっくりした時にだけ見えるものがあります。",
      ar: "خذوا نفساً عميقاً... وانظروا فقط. دعوا الصمت يستقر. لاحظوا كيف يرتاح الضوء على السطح. لا داعي للعجلة. بعض الأشياء لا تكشف عن نفسها إلا حين نُبطئ.",
    }),
    professional: langRecord({
      en: "Notice the composition here. The artist breaks every rule of the academy... deliberately. That diagonal? It pulls your eye exactly where he wants it. Masterful.",
      es: "Fíjate en la composición. El artista rompe todas las reglas de la academia... deliberadamente. Esa diagonal te lleva exactamente donde él quiere. Magistral.",
      he: "שים לב לקומפוזיציה כאן. האמן שובר כל כלל של האקדמיה... בכוונה. האלכסון הזה? הוא מושך את העין בדיוק לאן שהוא רוצה. מופתי.",
      fr: "Observez la composition ici. L'artiste enfreint toutes les règles de l'académie... délibérément. Cette diagonale ? Elle guide votre regard exactement là où il le souhaite. Magistral.",
      de: "Beachten Sie die Komposition hier. Der Künstler bricht jede Regel der Akademie... absichtlich. Diese Diagonale? Sie zieht Ihren Blick genau dorthin, wo er ihn haben will. Meisterhaft.",
      zh: "注意看这里的构图。这位艺术家打破了学院的每一条规则... 而且是故意的。那条对角线？它将你的目光引导到他想要的地方。堪称大师之作。",
      ja: "ここの構図に注目してください。この画家はアカデミーのすべてのルールを破りました... 意図的に。あの対角線？ まさに画家が望む場所へ目を導きます。見事です。",
      ar: "لاحظوا التكوين هنا. الفنان يكسر كل قواعد الأكاديمية... عمداً. ذلك الخط المائل؟ يسحب عينك تماماً إلى حيث يريد. إبداع حقيقي.",
    }),
    storyteller: langRecord({
      en: "It's 1889. The artist stands right here... heart racing, hands trembling. One brushstroke. Then another. He doesn't know it yet, but this moment... will change everything.",
      es: "Es 1889. El artista está justo aquí... corazón acelerado, manos temblando. Una pincelada. Luego otra. No lo sabe aún, pero este momento... lo cambiará todo.",
      he: "שנת 1889. האמן עומד ממש כאן... ליבו דוהר, ידיו רועדות. משיכת מכחול אחת. ואז עוד אחת. הוא עדיין לא יודע, אבל הרגע הזה... ישנה הכל.",
      fr: "Nous sommes en 1889. L'artiste se tient ici même... le cœur battant, les mains tremblantes. Un coup de pinceau. Puis un autre. Il ne le sait pas encore, mais cet instant... va tout changer.",
      de: "Wir schreiben das Jahr 1889. Der Künstler steht genau hier... das Herz rast, die Hände zittern. Ein Pinselstrich. Dann ein weiterer. Er weiß es noch nicht, aber dieser Moment... wird alles verändern.",
      zh: "那是1889年。画家就站在这里... 心跳加速，双手颤抖。一笔。再一笔。他还不知道，但这个瞬间... 将改变一切。",
      ja: "1889年のことです。画家がまさにここに立っていました... 心臓が高鳴り、手が震えています。一筆。そしてもう一筆。本人はまだ知りません、でもこの瞬間が... すべてを変えるのです。",
      ar: "إنه عام 1889. الفنان يقف هنا بالضبط... قلبه يخفق، يداه ترتجفان. ضربة فرشاة واحدة. ثم أخرى. لا يعلم بعد، لكن هذه اللحظة... ستغير كل شيء.",
    }),
    enthusiastic: langRecord({
      en: "Oh, you have to see this! Look at those colours — the artist literally invented a whole new way of seeing the world. How amazing is that? I get chills every time!",
      es: "¡Tienes que ver esto! Mira esos colores — el artista literalmente inventó una nueva forma de ver el mundo. ¿No es increíble? ¡Me emociona cada vez!",
      he: "אתה חייב לראות את זה! תסתכל על הצבעים — האמן ממש המציא דרך חדשה לראות את העולם. כמה מדהים זה? אני מתרגש כל פעם!",
      fr: "Oh, vous devez voir ça ! Regardez ces couleurs — l'artiste a littéralement inventé une nouvelle façon de voir le monde. N'est-ce pas incroyable ? J'en ai des frissons à chaque fois !",
      de: "Oh, das müssen Sie sehen! Schauen Sie sich diese Farben an — der Künstler hat buchstäblich eine völlig neue Art erfunden, die Welt zu sehen. Ist das nicht unglaublich? Ich bekomme jedes Mal Gänsehaut!",
      zh: "哦，你一定要看看这个！看这些色彩——这位艺术家简直发明了一种全新的观看世界的方式。这难道不令人惊叹吗？我每次都起鸡皮疙瘩！",
      ja: "ああ、これは絶対に見てください！この色を見てください — この画家は文字通り、世界の見方を一新したんです。すごいと思いませんか？私は毎回鳥肌が立ちます！",
      ar: "يجب أن تروا هذا! انظروا إلى هذه الألوان — الفنان اخترع حرفياً طريقة جديدة لرؤية العالم. أليس هذا مذهلاً؟ أشعر بالقشعريرة في كل مرة!",
    }),
  });

  return samples[character][language] || samples[character].en;
}

/**
 * Get voice settings for a specific character + narrative phase combination.
 * This is the primary entry point for the scriptwriter/TTS pipeline to get
 * phase-appropriate expressive settings.
 */
export function getExpressiveSettings(
  character: GuideCharacter,
  phase: NarrativePhase,
): { voiceSettings: GuideCharacterInfo["voiceSettings"]; ssmlStyle: SSMLStyleConfig } {
  const info = GUIDE_CHARACTERS[character];
  const delta = getPhaseVoiceModulation(character, phase);
  return applyPhaseModulation(info.voiceSettings, info.ssmlStyle, delta);
}

// =============================================================================
// GUIDE SIGNATURE ENDINGS
// =============================================================================
//
// Each guide personality has:
//   1. A consistent closing cadence — a rhythmic pattern for final words
//   2. A subtle recurring phrase — a personal verbal signature
//
// These must feel PERSONAL, not branded.  The visitor should feel like
// they're hearing a real person's habitual way of saying goodbye, not a
// corporate sign-off.
//
// RULES:
//   - Each guide has 3–5 cadence variations so it doesn't repeat verbatim
//   - The recurring phrase appears in every variation (the "signature")
//   - The signature is ≤ 6 words — short enough to be unconscious
//   - Delivery is slow, warm, and final
// =============================================================================

/**
 * Guide signature ending — a personal closing moment per personality.
 */
export interface GuideSignatureEnding {
  /** The full closing cadence (includes the recurring phrase) */
  cadence: string;
  /** The recurring phrase embedded in this cadence (for consistency tracking) */
  recurringPhrase: string;
}

/**
 * Per-character signature endings.  The recurring phrase is consistent
 * within a character — the cadence varies slightly for naturalness.
 */
const GUIDE_SIGNATURE_ENDINGS: Record<GuideCharacter, FullLanguageRecord<{
  recurringPhrase: string;
  cadences: string[];
}>> = langRecordMap({
  warm: langRecord({
    en: {
      recurringPhrase: "until the next quiet moment",
      cadences: [
        "So, until the next quiet moment… take care of yourself.",
        "Until the next quiet moment, walk slowly.",
        "I'll be here, until the next quiet moment you need.",
        "Go gently. Until the next quiet moment.",
      ],
    },
    es: {
      recurringPhrase: "hasta el próximo momento de calma",
      cadences: [
        "Hasta el próximo momento de calma… cuídate.",
        "Hasta el próximo momento de calma, camina despacio.",
        "Estaré aquí, hasta el próximo momento de calma que necesites.",
      ],
    },
    he: {
      recurringPhrase: "עד הרגע השקט הבא",
      cadences: [
        "אז, עד הרגע השקט הבא… תשמור על עצמך.",
        "עד הרגע השקט הבא, לך לאט.",
        "אני אהיה כאן, עד הרגע השקט הבא שתצטרך.",
      ],
    },
  }),

  professional: langRecord({
    en: {
      recurringPhrase: "the looking never ends",
      cadences: [
        "Remember — the looking never ends. There's always more to see.",
        "The looking never ends. Come back when you're ready.",
        "As always, the looking never ends. Safe travels.",
        "Keep looking. The looking never ends.",
      ],
    },
    es: {
      recurringPhrase: "mirar nunca termina",
      cadences: [
        "Recuerda — mirar nunca termina. Siempre hay más que ver.",
        "Mirar nunca termina. Vuelve cuando estés listo.",
        "Como siempre, mirar nunca termina. Buen viaje.",
      ],
    },
    he: {
      recurringPhrase: "ההסתכלות לא נגמרת לעולם",
      cadences: [
        "זכור — ההסתכלות לא נגמרת לעולם. תמיד יש עוד מה לראות.",
        "ההסתכלות לא נגמרת לעולם. תחזור כשתהיה מוכן.",
        "כמו תמיד, ההסתכלות לא נגמרת לעולם. נסיעה בטוחה.",
      ],
    },
  }),

  storyteller: langRecord({
    en: {
      recurringPhrase: "every story leaves a door open",
      cadences: [
        "And remember — every story leaves a door open. Walk through it whenever you're ready.",
        "Every story leaves a door open. This one's yours now.",
        "That's the thing about stories — every story leaves a door open. I hope you'll step through again.",
        "Every story leaves a door open. See you on the other side.",
      ],
    },
    es: {
      recurringPhrase: "cada historia deja una puerta abierta",
      cadences: [
        "Y recuerda — cada historia deja una puerta abierta. Cruza cuando estés listo.",
        "Cada historia deja una puerta abierta. Esta ahora es tuya.",
        "Eso tienen las historias — cada historia deja una puerta abierta. Espero que pases de nuevo.",
      ],
    },
    he: {
      recurringPhrase: "כל סיפור משאיר דלת פתוחה",
      cadences: [
        "ותזכור — כל סיפור משאיר דלת פתוחה. תעבור דרכה כשתהיה מוכן.",
        "כל סיפור משאיר דלת פתוחה. זה שלך עכשיו.",
        "ככה זה עם סיפורים — כל סיפור משאיר דלת פתוחה. אני מקווה שתחזור.",
      ],
    },
  }),

  enthusiastic: langRecord({
    en: {
      recurringPhrase: "stay curious out there",
      cadences: [
        "Alright — stay curious out there. The world's full of things worth seeing.",
        "You did great today. Stay curious out there.",
        "That was awesome. Stay curious out there — and come back soon!",
        "Stay curious out there. I mean it.",
      ],
    },
    es: {
      recurringPhrase: "sigue siendo curioso",
      cadences: [
        "Muy bien — sigue siendo curioso. El mundo está lleno de cosas que vale la pena ver.",
        "Lo hiciste genial hoy. Sigue siendo curioso.",
        "Eso fue increíble. Sigue siendo curioso — ¡y vuelve pronto!",
      ],
    },
    he: {
      recurringPhrase: "תישאר סקרן שם בחוץ",
      cadences: [
        "יאללה — תישאר סקרן שם בחוץ. העולם מלא בדברים ששווה לראות.",
        "היית מעולה היום. תישאר סקרן שם בחוץ.",
        "זה היה מדהים. תישאר סקרן שם בחוץ — ותחזור בקרוב!",
      ],
    },
  }),
});

/**
 * Get a signature ending for a guide character.
 * Returns a random cadence variation that includes the recurring phrase.
 */
export function getGuideSignatureEnding(
  character: GuideCharacter,
  language: Language = "en",
): GuideSignatureEnding {
  const data = GUIDE_SIGNATURE_ENDINGS[character]?.[language]
    || GUIDE_SIGNATURE_ENDINGS[character]?.en
    || GUIDE_SIGNATURE_ENDINGS.warm.en;

  const cadence = data.cadences[Math.floor(Math.random() * data.cadences.length)];
  return {
    cadence,
    recurringPhrase: data.recurringPhrase,
  };
}
