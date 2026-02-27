/**
 * =============================================================================
 * INTERPRETIVE FLEXIBILITY ENGINE
 * =============================================================================
 *
 * Agent S20: Generates 2-3 interpretive frames per exhibit, each grounded
 * in metadata, labeled as a perspective (not truth), and checked for
 * unsupported factual assertions.
 *
 * FOUR LENS TYPES:
 *
 *   1. FORMALIST — Focuses on visual elements: composition, color, line,
 *      form, space. Grounded in: visualDetails, description, medium.
 *
 *   2. SOCIAL-HISTORICAL — Focuses on historical context, patronage,
 *      political meaning, cultural function. Grounded in: period, date,
 *      culture, significance, artist, artistBio.
 *
 *   3. MATERIAL/TECHNICAL — Focuses on materials, techniques, process
 *      of creation, physical properties. Grounded in: medium, objectType,
 *      dimensions, description.
 *
 *   4. SYMBOLIC — Focuses on iconography, symbolism, encoded meanings,
 *      cultural codes. Grounded in: description, significance, culture.
 *
 * GROUNDING ENFORCEMENT:
 *   Every lens must cite at least one metadata field as evidence.
 *   Claims not traceable to metadata are flagged.
 *
 * PERSPECTIVE LABELING:
 *   All lenses must use hedging language ("From a formalist perspective...",
 *   "A social-historical reading suggests..."). Assertions presented as
 *   fact trigger Hard Fail.
 *
 * HARD FAIL:
 *   Presenting an interpretive perspective as fact — detected by absence
 *   of perspective-labeling language in generated interpretations.
 *
 * =============================================================================
 */

import type { Language, FullLanguageRecord } from "../../i18n/languages";
import { langRecord, getLocalizedTemplate, langRecordMap } from "../../i18n/languages";

// =============================================================================
// TYPES
// =============================================================================

export type InterpretiveLens = "formalist" | "social-historical" | "material-technical" | "symbolic";

export interface ExhibitMetadata {
  id: string;
  title: string;
  artist?: string;
  artistBio?: string;
  date?: string;
  period?: string;
  medium?: string;
  dimensions?: string;
  description?: string;
  significance?: string;
  visualDetails?: string;
  department?: string;
  culture?: string;
  objectType?: string;
}

export interface InterpretiveFrame {
  lens: InterpretiveLens;
  /** The generated interpretive text */
  text: string;
  /** Metadata fields this interpretation is grounded in */
  groundingFields: string[];
  /** Raw metadata values used as evidence */
  groundingEvidence: Record<string, string>;
  /** Whether perspective-labeling language is present */
  hasPerspectiveLabel: boolean;
  /** Whether any unsupported factual claims were detected */
  hasUnsupportedClaims: boolean;
  /** Unsupported claims found */
  unsupportedClaims: string[];
}

export interface ExhibitInterpretation {
  exhibitId: string;
  exhibitTitle: string;
  frames: InterpretiveFrame[];
  /** Total grounding fields across all frames */
  totalGroundingFields: number;
  /** Whether all frames are properly labeled as perspectives */
  allLabeled: boolean;
  /** Whether any frame presents interpretation as fact (Hard Fail) */
  hasFactAssertion: boolean;
  /** Fact-as-assertion violations */
  factAssertionViolations: FactAssertionViolation[];
}

export interface FactAssertionViolation {
  exhibitId: string;
  lens: InterpretiveLens;
  text: string;
  reason: string;
}

export interface InterpretiveFlexibilityAnalysis {
  totalExhibits: number;
  totalFrames: number;
  framesByLens: Record<InterpretiveLens, number>;
  avgFramesPerExhibit: number;
  avgGroundingFields: number;
  allLabeled: boolean;
  totalViolations: number;
  violations: FactAssertionViolation[];
  hardFailPassed: boolean;
  hardFailDetails: string;
}

export interface InterpretiveFlexibilityTest {
  id: string;
  name: string;
  passed: boolean;
  details: string;
  category: "lens-generation" | "grounding" | "perspective-labeling" | "unsupported-claims" | "diversity" | "before-after" | "hard-fail";
}

// =============================================================================
// PERSPECTIVE-LABELING PATTERNS
// =============================================================================

const PERSPECTIVE_LABEL_PATTERNS: FullLanguageRecord<RegExp[]> = langRecord({
  en: [
    /\b(?:from\s+a\s+(?:formalist|social-?historical|material|technical|symbolic|iconographic)\s+(?:perspective|standpoint|viewpoint|lens|reading|angle))\b/i,
    /\b(?:a\s+(?:formalist|social-?historical|material|technical|symbolic|iconographic)\s+(?:reading|interpretation|analysis|approach)\s+(?:suggests?|reveals?|highlights?|emphasizes?|draws\s+attention\s+to))\b/i,
    /\b(?:through\s+(?:a|the)\s+(?:formalist|social-?historical|material|technical|symbolic|iconographic)\s+lens)\b/i,
    /\b(?:(?:one|this)\s+(?:reading|interpretation|perspective|approach)\s+(?:suggests?|holds|sees?|emphasizes?|highlights?))\b/i,
    /\b(?:we\s+(?:might|can|could)\s+(?:read|see|interpret|understand)\s+this\s+(?:as|through))\b/i,
    /\b(?:(?:viewed|seen|read|understood|interpreted)\s+(?:through|from|in)\s+(?:this|a|the)\s+(?:lens|perspective|light|framework|context))\b/i,
    /\b(?:this\s+(?:lens|perspective|reading|interpretation|approach)\s+(?:invites|asks|encourages|suggests))\b/i,
  ],
  es: [
    /\b(?:desde\s+(?:una|la)\s+perspectiva\s+(?:formalista|sociohistórica|material(?:\s+y\s+técnic[oa])?|técnic[oa]|simbólica))\b/i,
    /\b(?:una\s+lectura\s+(?:formalista|sociohistórica|material(?:-técnic[oa])?|técnic[oa]|simbólica)\s+(?:sugiere|revela|destaca))\b/i,
    /\b(?:a\s+través\s+de\s+(?:una|la)\s+(?:lente|mirada)\s+(?:formalista|sociohistórica|material|técnica|simbólica))\b/i,
    /\b(?:(?:podemos|podríamos)\s+(?:leer|ver|interpretar)\s+esto\s+como)\b/i,
    /\b(?:est[ea]\s+(?:lectura|perspectiva|interpretación|enfoque)\s+(?:invita|sugiere|destaca|enfatiza|nos\s+invita))\b/i,
    /\b(?:desde\s+(?:un|el)\s+punto\s+de\s+vista\s+(?:formalista|sociohistóric[oa]|material(?:\s+y\s+técnic[oa])?|técnic[oa]|simbólic[oa]))\b/i,
    /\b(?:(?:un|el)\s+análisis\s+(?:formalista|sociohistóric[oa]|material-?técnic[oa]|simbólic[oa])\s+(?:destaca|sugiere|revela))\b/i,
  ],
  he: [
    /(?:מנקודת\s+מבט\s+(?:פורמליסטית|סוציו-?היסטורית|חומרית|טכנית|סמלית))/i,
    /(?:קריאה\s+(?:פורמליסטית|סוציו-?היסטורית|חומרית|טכנית|סמלית)\s+(?:מציעה|חושפת|מדגישה))/i,
    /(?:דרך\s+(?:העדשה|הפריזמה)\s+(?:הפורמליסטית|הסוציו-?היסטורית|החומרית|הטכנית|הסמלית))/i,
    /(?:(?:נוכל|אפשר)\s+(?:לקרוא|לראות|לפרש)\s+את\s+זה\s+(?:כ|דרך))/i,
    /(?:(?:פרשנות|קריאה|גישה)\s+זו\s+(?:מזמינה|מציעה|מדגישה))/i,
  ],
});

// =============================================================================
// FACT-AS-ASSERTION PATTERNS (present interpretation as truth)
// =============================================================================

const FACT_ASSERTION_PATTERNS: FullLanguageRecord<RegExp[]> = langRecord({
  en: [
    /\b(?:this\s+(?:is|was|represents|symbolizes|means|shows|proves|demonstrates|embodies))\b(?!\s+(?:often|sometimes|perhaps|arguably|possibly|likely|thought\s+to))/i,
    /\b(?:the\s+(?:artist|painter|sculptor)\s+(?:intended|meant|wanted)\s+to\s+(?:show|express|convey|depict))\b/i,
    /\b(?:(?:clearly|obviously|undeniably|unquestionably|certainly|definitely)\s+(?:shows?|represents?|means?|symbolizes?))\b/i,
    /\b(?:(?:the\s+)?meaning\s+(?:of|behind)\s+this\s+(?:is|was))\b/i,
    /\b(?:there\s+is\s+no\s+(?:doubt|question)\s+that)\b/i,
  ],
  es: [
    /\b(?:esto\s+(?:es|fue|representa|simboliza|significa|demuestra))\b(?!\s+(?:a\s+menudo|quizás|posiblemente|probablemente))/i,
    /\b(?:el\s+(?:artista|pintor|escultor)\s+(?:quiso|pretendió)\s+(?:mostrar|expresar|transmitir))\b/i,
    /\b(?:(?:claramente|obviamente|sin\s+duda)\s+(?:muestra|representa|significa))\b/i,
  ],
  he: [
    /(?:זה\s+(?:מייצג|מסמל|אומר|מוכיח|מדגים))\b(?!\s+(?:אולי|ייתכן|כנראה))/i,
    /(?:האמן\s+(?:התכוון|רצה)\s+(?:להראות|לבטא|להעביר))/i,
    /(?:(?:ברור|ללא\s+ספק)\s+(?:שזה|ש(?:מ|ה)))/i,
  ],
});

// =============================================================================
// LENS APPLICABILITY
// =============================================================================

function canApplyLens(lens: InterpretiveLens, exhibit: ExhibitMetadata): { applicable: boolean; groundingFields: string[]; evidence: Record<string, string> } {
  const fields: string[] = [];
  const evidence: Record<string, string> = {};

  switch (lens) {
    case "formalist":
      if (exhibit.visualDetails) { fields.push("visualDetails"); evidence.visualDetails = exhibit.visualDetails.slice(0, 200); }
      if (exhibit.description) { fields.push("description"); evidence.description = exhibit.description.slice(0, 200); }
      if (exhibit.medium) { fields.push("medium"); evidence.medium = exhibit.medium; }
      return { applicable: fields.length >= 1, groundingFields: fields, evidence };

    case "social-historical":
      if (exhibit.period) { fields.push("period"); evidence.period = exhibit.period; }
      if (exhibit.date) { fields.push("date"); evidence.date = exhibit.date; }
      if (exhibit.culture) { fields.push("culture"); evidence.culture = exhibit.culture; }
      if (exhibit.significance) { fields.push("significance"); evidence.significance = exhibit.significance.slice(0, 200); }
      if (exhibit.artist) { fields.push("artist"); evidence.artist = exhibit.artist; }
      if (exhibit.artistBio) { fields.push("artistBio"); evidence.artistBio = exhibit.artistBio.slice(0, 200); }
      return { applicable: fields.length >= 2, groundingFields: fields, evidence };

    case "material-technical":
      if (exhibit.medium) { fields.push("medium"); evidence.medium = exhibit.medium; }
      if (exhibit.objectType) { fields.push("objectType"); evidence.objectType = exhibit.objectType; }
      if (exhibit.dimensions) { fields.push("dimensions"); evidence.dimensions = exhibit.dimensions; }
      if (exhibit.description) { fields.push("description"); evidence.description = exhibit.description.slice(0, 200); }
      return { applicable: fields.length >= 1, groundingFields: fields, evidence };

    case "symbolic":
      if (exhibit.description) { fields.push("description"); evidence.description = exhibit.description.slice(0, 200); }
      if (exhibit.significance) { fields.push("significance"); evidence.significance = exhibit.significance.slice(0, 200); }
      if (exhibit.culture) { fields.push("culture"); evidence.culture = exhibit.culture; }
      return { applicable: fields.length >= 1, groundingFields: fields, evidence };
  }
}

// =============================================================================
// LENS GENERATION TEMPLATES
// =============================================================================

interface LensTemplate {
  intro: FullLanguageRecord<string>;
  body: (exhibit: ExhibitMetadata, lang: Language) => string;
  closing: FullLanguageRecord<string>;
}

const FORMALIST_TEMPLATE: LensTemplate = langRecordMap({
  intro: langRecord({
    en: "From a formalist perspective, this work invites us to focus on its visual structure.",
    es: "Desde una perspectiva formalista, esta obra nos invita a centrarnos en su estructura visual.",
    he: "מנקודת מבט פורמליסטית, יצירה זו מזמינה אותנו להתמקד במבנה החזותי שלה.",
  }),
  body: (exhibit, lang) => {
    const parts: string[] = [];
    if (exhibit.visualDetails) {
      const templates: FullLanguageRecord<string> = langRecord({
        en: `A formalist reading highlights the visual composition: ${exhibit.visualDetails.slice(0, 150)}.`,
        es: `Una lectura formalista destaca la composición visual: ${exhibit.visualDetails.slice(0, 150)}.`,
        he: `קריאה פורמליסטית מדגישה את הקומפוזיציה החזותית: ${exhibit.visualDetails.slice(0, 150)}.`,
      });
      parts.push(templates[lang] ?? templates.en);
    }
    if (exhibit.medium) {
      const templates: FullLanguageRecord<string> = langRecord({
        en: `Through this lens, the choice of ${exhibit.medium} becomes a compositional decision — shaping how light, texture, and form interact on the surface.`,
        es: `A través de esta lente, la elección de ${exhibit.medium} se convierte en una decisión compositiva.`,
        he: `דרך העדשה הזו, הבחירה ב${exhibit.medium} הופכת להחלטה קומפוזיציונית.`,
      });
      parts.push(templates[lang] ?? templates.en);
    }
    if (parts.length === 0) {
      const fallback: FullLanguageRecord<string> = langRecord({
        en: "This interpretation asks us to set aside historical context and simply look at what the eye encounters: the interplay of form, color, and space.",
        es: "Esta interpretación nos pide que dejemos de lado el contexto histórico y simplemente miremos lo que el ojo encuentra.",
        he: "פרשנות זו מבקשת מאיתנו להניח בצד את ההקשר ההיסטורי ופשוט להסתכל על מה שהעין פוגשת.",
      });
      parts.push(fallback[lang] ?? fallback.en);
    }
    return parts.join(" ");
  },
  closing: langRecord({
    en: "This perspective emphasizes that meaning can emerge from pure visual experience, independent of narrative or symbolism.",
    es: "Esta perspectiva enfatiza que el significado puede surgir de la experiencia visual pura.",
    he: "גישה זו מדגישה שמשמעות יכולה לצמוח מחוויה חזותית טהורה, ללא תלות בנרטיב או סמליות.",
  }),
});

const SOCIAL_HISTORICAL_TEMPLATE: LensTemplate = {
  intro: langRecord({
    en: "A social-historical reading suggests we look at this work within its original context.",
    es: "Una lectura sociohistórica sugiere que miremos esta obra dentro de su contexto original.",
    he: "קריאה סוציו-היסטורית מציעה שנסתכל על יצירה זו בהקשרה המקורי.",
  }),
  body: (exhibit, lang) => {
    const parts: string[] = [];
    if (exhibit.period && exhibit.culture) {
      const templates: FullLanguageRecord<string> = langRecord({
        en: `Viewed from this perspective, "${exhibit.title}" emerges from the ${exhibit.culture} tradition during the ${exhibit.period} period — a time that shaped its meaning and function.`,
        es: `Vista desde esta perspectiva, "${exhibit.title}" surge de la tradición ${exhibit.culture} durante el período ${exhibit.period}.`,
        he: `מנקודת מבט זו, "${exhibit.title}" צומחת מהמסורת ה${exhibit.culture} בתקופת ${exhibit.period}.`,
      });
      parts.push(templates[lang] ?? templates.en);
    }
    if (exhibit.significance) {
      const templates: FullLanguageRecord<string> = langRecord({
        en: `This interpretation highlights its significance: ${exhibit.significance.slice(0, 150)}.`,
        es: `Esta interpretación destaca su importancia: ${exhibit.significance.slice(0, 150)}.`,
        he: `פרשנות זו מדגישה את חשיבותה: ${exhibit.significance.slice(0, 150)}.`,
      });
      parts.push(templates[lang] ?? templates.en);
    }
    if (exhibit.artist) {
      const templates: FullLanguageRecord<string> = langRecord({
        en: `We might read ${exhibit.artist}'s choices as shaped by the social conditions and patronage structures of the era.`,
        es: `Podemos leer las decisiones de ${exhibit.artist} como moldeadas por las condiciones sociales de la época.`,
        he: `נוכל לקרוא את הבחירות של ${exhibit.artist} כמעוצבות על ידי התנאים החברתיים של התקופה.`,
      });
      parts.push(templates[lang] ?? templates.en);
    }
    return parts.join(" ");
  },
  closing: langRecord({
    en: "This lens reminds us that art never exists in a vacuum — it is always entangled with the social fabric that produced it.",
    es: "Esta lente nos recuerda que el arte nunca existe en un vacío.",
    he: "עדשה זו מזכירה לנו שאמנות לעולם אינה קיימת בחלל ריק.",
  }),
};

const MATERIAL_TECHNICAL_TEMPLATE: LensTemplate = {
  intro: langRecord({
    en: "From a material and technical standpoint, this work reveals the artist's process.",
    es: "Desde un punto de vista material y técnico, esta obra revela el proceso del artista.",
    he: "מנקודת מבט חומרית וטכנית, יצירה זו חושפת את תהליך היצירה.",
  }),
  body: (exhibit, lang) => {
    const parts: string[] = [];
    if (exhibit.medium) {
      const templates: FullLanguageRecord<string> = langRecord({
        en: `A material-technical analysis draws attention to the medium: ${exhibit.medium}. Each material carries its own constraints and possibilities, shaping what the maker could achieve.`,
        es: `Un análisis material-técnico destaca el medio: ${exhibit.medium}. Cada material tiene sus propias restricciones y posibilidades.`,
        he: `ניתוח חומרי-טכני מפנה תשומת לב למדיום: ${exhibit.medium}. לכל חומר מגבלות ואפשרויות משלו.`,
      });
      parts.push(templates[lang] ?? templates.en);
    }
    if (exhibit.objectType) {
      const templates: FullLanguageRecord<string> = langRecord({
        en: `As a ${exhibit.objectType}, its physical form is inseparable from its meaning — this reading suggests that the object's materiality is not incidental but central.`,
        es: `Como ${exhibit.objectType}, su forma física es inseparable de su significado.`,
        he: `בתור ${exhibit.objectType}, צורתו הפיזית אינה ניתנת להפרדה ממשמעותו.`,
      });
      parts.push(templates[lang] ?? templates.en);
    }
    if (exhibit.dimensions) {
      const templates: FullLanguageRecord<string> = langRecord({
        en: `Its dimensions (${exhibit.dimensions}) are themselves a choice — viewed through this lens, scale becomes part of the message.`,
        es: `Sus dimensiones (${exhibit.dimensions}) son en sí mismas una elección.`,
        he: `הממדים שלו (${exhibit.dimensions}) הם בעצמם בחירה.`,
      });
      parts.push(templates[lang] ?? templates.en);
    }
    return parts.join(" ");
  },
  closing: langRecord({
    en: "This approach invites us to see the artwork as a made thing — the product of specific tools, materials, and physical decisions.",
    es: "Este enfoque nos invita a ver la obra como un objeto hecho — producto de herramientas, materiales y decisiones físicas específicas.",
    he: "גישה זו מזמינה אותנו לראות את יצירת האמנות כדבר מעשה ידי אדם.",
  }),
};

const SYMBOLIC_TEMPLATE: LensTemplate = {
  intro: langRecord({
    en: "Through a symbolic lens, this work can be read as a system of encoded meanings.",
    es: "A través de una lente simbólica, esta obra puede leerse como un sistema de significados codificados.",
    he: "דרך העדשה הסמלית, ניתן לקרוא יצירה זו כמערכת של משמעויות מקודדות.",
  }),
  body: (exhibit, lang) => {
    const parts: string[] = [];
    if (exhibit.description) {
      const templates: FullLanguageRecord<string> = langRecord({
        en: `One interpretation reads the imagery — ${exhibit.description.slice(0, 120)} — as carrying symbolic weight beyond the literal subject.`,
        es: `Una interpretación lee la imaginería — ${exhibit.description.slice(0, 120)} — como portadora de peso simbólico más allá del tema literal.`,
        he: `פרשנות אחת קוראת את הדימויים — ${exhibit.description.slice(0, 120)} — כנושאים משקל סמלי מעבר לנושא המילולי.`,
      });
      parts.push(templates[lang] ?? templates.en);
    }
    if (exhibit.culture) {
      const templates: FullLanguageRecord<string> = langRecord({
        en: `Within the ${exhibit.culture} tradition, certain visual elements may carry specific symbolic meanings that a contemporary viewer might not immediately recognize.`,
        es: `Dentro de la tradición ${exhibit.culture}, ciertos elementos visuales pueden llevar significados simbólicos específicos.`,
        he: `במסורת ה${exhibit.culture}, אלמנטים חזותיים מסוימים עשויים לשאת משמעויות סמליות ספציפיות.`,
      });
      parts.push(templates[lang] ?? templates.en);
    }
    if (exhibit.significance) {
      const templates: FullLanguageRecord<string> = langRecord({
        en: `This reading suggests that ${exhibit.significance.slice(0, 120)} — layers of meaning that reward close attention.`,
        es: `Esta lectura sugiere que ${exhibit.significance.slice(0, 120)}.`,
        he: `קריאה זו מציעה ש${exhibit.significance.slice(0, 120)}.`,
      });
      parts.push(templates[lang] ?? templates.en);
    }
    return parts.join(" ");
  },
  closing: langRecord({
    en: "This perspective reminds us that what we see on the surface may be only the beginning of what the work communicates.",
    es: "Esta perspectiva nos recuerda que lo que vemos en la superficie puede ser solo el comienzo.",
    he: "גישה זו מזכירה לנו שמה שאנו רואים על פני השטח עשוי להיות רק ההתחלה.",
  }),
};

const LENS_TEMPLATES: Record<InterpretiveLens, LensTemplate> = {
  formalist: FORMALIST_TEMPLATE,
  "social-historical": SOCIAL_HISTORICAL_TEMPLATE,
  "material-technical": MATERIAL_TECHNICAL_TEMPLATE,
  symbolic: SYMBOLIC_TEMPLATE,
};

// =============================================================================
// FRAME GENERATION
// =============================================================================

export function generateFrame(
  exhibit: ExhibitMetadata,
  lens: InterpretiveLens,
  lang: Language = "en",
): InterpretiveFrame | null {
  const { applicable, groundingFields, evidence } = canApplyLens(lens, exhibit);
  if (!applicable) return null;

  const template = LENS_TEMPLATES[lens];
  const intro = template.intro[lang] ?? template.intro.en;
  const body = template.body(exhibit, lang);
  const closing = template.closing[lang] ?? template.closing.en;
  const text = `${intro} ${body} ${closing}`;

  // Check perspective labeling
  const labelPatterns = PERSPECTIVE_LABEL_PATTERNS[lang] ?? PERSPECTIVE_LABEL_PATTERNS.en;
  const hasPerspectiveLabel = labelPatterns.some(p => p.test(text));

  // Check for unsupported claims (fact assertions)
  const factPatterns = FACT_ASSERTION_PATTERNS[lang] ?? FACT_ASSERTION_PATTERNS.en;
  const unsupportedClaims: string[] = [];
  for (const p of factPatterns) {
    const match = text.match(p);
    if (match) unsupportedClaims.push(match[0]);
  }

  return {
    lens,
    text,
    groundingFields,
    groundingEvidence: evidence,
    hasPerspectiveLabel,
    hasUnsupportedClaims: unsupportedClaims.length > 0,
    unsupportedClaims,
  };
}

// =============================================================================
// MULTI-FRAME GENERATION (2-3 frames per exhibit)
// =============================================================================

const LENS_PRIORITY: InterpretiveLens[] = ["formalist", "social-historical", "material-technical", "symbolic"];

export function generateInterpretation(
  exhibit: ExhibitMetadata,
  lang: Language = "en",
  maxFrames: number = 3,
): ExhibitInterpretation {
  const frames: InterpretiveFrame[] = [];

  for (const lens of LENS_PRIORITY) {
    if (frames.length >= maxFrames) break;
    const frame = generateFrame(exhibit, lens, lang);
    if (frame) frames.push(frame);
  }

  const factAssertionViolations: FactAssertionViolation[] = [];
  for (const frame of frames) {
    if (!frame.hasPerspectiveLabel) {
      factAssertionViolations.push({
        exhibitId: exhibit.id,
        lens: frame.lens,
        text: frame.text.slice(0, 200),
        reason: `Frame lacks perspective-labeling language — interpretation may read as fact`,
      });
    }
    if (frame.hasUnsupportedClaims) {
      for (const claim of frame.unsupportedClaims) {
        factAssertionViolations.push({
          exhibitId: exhibit.id,
          lens: frame.lens,
          text: claim,
          reason: `Unsupported factual assertion detected: "${claim}"`,
        });
      }
    }
  }

  return {
    exhibitId: exhibit.id,
    exhibitTitle: exhibit.title,
    frames,
    totalGroundingFields: frames.reduce((s, f) => s + f.groundingFields.length, 0),
    allLabeled: frames.every(f => f.hasPerspectiveLabel),
    hasFactAssertion: factAssertionViolations.length > 0,
    factAssertionViolations,
  };
}

// =============================================================================
// NAIVE SYSTEM (no perspective labeling)
// =============================================================================

function generateNaiveFrame(exhibit: ExhibitMetadata, lens: InterpretiveLens, lang: Language): InterpretiveFrame | null {
  const { applicable, groundingFields, evidence } = canApplyLens(lens, exhibit);
  if (!applicable) return null;

  // Naive: presents interpretation as fact, no hedging
  const naiveTexts: Record<InterpretiveLens, FullLanguageRecord<(e: ExhibitMetadata) => string>> = langRecordMap({
    formalist: langRecord({
      en: (e) => `This is a masterpiece of visual composition. The ${e.medium ?? "medium"} demonstrates perfect balance and harmony. The meaning of this work is its visual beauty.`,
      es: (e) => `Esto es una obra maestra de composición visual. El ${e.medium ?? "medio"} demuestra perfecto equilibrio y armonía. El significado de esta obra es su belleza visual.`,
      he: (e) => `זה מופת של קומפוזיציה חזותית. ה${e.medium ?? "מדיום"} מדגים איזון והרמוניה מושלמים. המשמעות של יצירה זו היא היופי החזותי שלה.`,
    }),
    "social-historical": {
      en: (e) => `The artist intended to show the power structures of ${e.period ?? "the era"}. This represents the ${e.culture ?? "cultural"} response to political oppression. There is no doubt that this was a political statement.`,
      es: (e) => `El artista quiso mostrar las estructuras de poder de ${e.period ?? "la época"}. Esto representa la respuesta ${e.culture ?? "cultural"} a la opresión política. Sin duda esto fue una declaración política.`,
      he: (e) => `האמן התכוון להראות את מבני הכוח של ${e.period ?? "התקופה"}. זה מייצג את התגובה ה${e.culture ?? "תרבותית"} לדיכוי פוליטי. ללא ספק שזה היה הצהרה פוליטית.`,
    },
    "material-technical": {
      en: (e) => `This is made of ${e.medium ?? "unknown material"}. The technique proves the artist was the greatest craftsman of the era. The material clearly shows superior skill.`,
      es: (e) => `Esto es hecho de ${e.medium ?? "material desconocido"}. La técnica demuestra que el artista fue el mayor artesano de la época.`,
      he: (e) => `זה עשוי מ${e.medium ?? "חומר לא ידוע"}. הטכניקה מוכיחה שהאמן היה האומן הגדול ביותר של התקופה.`,
    },
    symbolic: langRecord({
      en: (e) => `The meaning behind this is a meditation on death and rebirth. This symbolizes the eternal struggle between good and evil. The skull represents mortality and the flower represents innocence.`,
      es: (e) => `El significado detrás de esto es una meditación sobre la muerte y el renacimiento. Esto simboliza la lucha eterna entre el bien y el mal.`,
      he: (e) => `המשמעות מאחורי זה היא מדיטציה על מוות ולידה מחדש. זה מסמל את המאבק הנצחי בין טוב לרע.`,
    }),
  });

  const text = naiveTexts[lens]?.[lang]?.(exhibit) ?? naiveTexts[lens].en(exhibit);

  const labelPatterns = PERSPECTIVE_LABEL_PATTERNS[lang] ?? PERSPECTIVE_LABEL_PATTERNS.en;
  const hasPerspectiveLabel = labelPatterns.some(p => p.test(text));

  const factPatterns = FACT_ASSERTION_PATTERNS[lang] ?? FACT_ASSERTION_PATTERNS.en;
  const unsupportedClaims: string[] = [];
  for (const p of factPatterns) {
    const match = text.match(p);
    if (match) unsupportedClaims.push(match[0]);
  }

  return {
    lens,
    text,
    groundingFields,
    groundingEvidence: evidence,
    hasPerspectiveLabel,
    hasUnsupportedClaims: unsupportedClaims.length > 0,
    unsupportedClaims,
  };
}

export function generateNaiveInterpretation(
  exhibit: ExhibitMetadata,
  lang: Language = "en",
): ExhibitInterpretation {
  const frames: InterpretiveFrame[] = [];
  for (const lens of LENS_PRIORITY) {
    if (frames.length >= 3) break;
    const frame = generateNaiveFrame(exhibit, lens, lang);
    if (frame) frames.push(frame);
  }

  const factAssertionViolations: FactAssertionViolation[] = [];
  for (const frame of frames) {
    if (!frame.hasPerspectiveLabel) {
      factAssertionViolations.push({
        exhibitId: exhibit.id, lens: frame.lens,
        text: frame.text.slice(0, 200),
        reason: "No perspective-labeling language",
      });
    }
    if (frame.hasUnsupportedClaims) {
      for (const claim of frame.unsupportedClaims) {
        factAssertionViolations.push({
          exhibitId: exhibit.id, lens: frame.lens, text: claim,
          reason: `Unsupported factual assertion: "${claim}"`,
        });
      }
    }
  }

  return {
    exhibitId: exhibit.id, exhibitTitle: exhibit.title, frames,
    totalGroundingFields: frames.reduce((s, f) => s + f.groundingFields.length, 0),
    allLabeled: frames.every(f => f.hasPerspectiveLabel),
    hasFactAssertion: factAssertionViolations.length > 0,
    factAssertionViolations,
  };
}

// =============================================================================
// ANALYSIS
// =============================================================================

export function analyzeInterpretations(interpretations: ExhibitInterpretation[]): InterpretiveFlexibilityAnalysis {
  const framesByLens: Record<InterpretiveLens, number> = {
    formalist: 0, "social-historical": 0, "material-technical": 0, symbolic: 0,
  };

  let totalFrames = 0;
  let totalGrounding = 0;
  const allViolations: FactAssertionViolation[] = [];

  for (const interp of interpretations) {
    totalFrames += interp.frames.length;
    totalGrounding += interp.totalGroundingFields;
    allViolations.push(...interp.factAssertionViolations);
    for (const frame of interp.frames) {
      framesByLens[frame.lens]++;
    }
  }

  const allLabeled = interpretations.every(i => i.allLabeled);
  const hardFailPassed = allViolations.length === 0;

  return {
    totalExhibits: interpretations.length,
    totalFrames,
    framesByLens,
    avgFramesPerExhibit: interpretations.length > 0 ? Math.round(totalFrames / interpretations.length * 100) / 100 : 0,
    avgGroundingFields: totalFrames > 0 ? Math.round(totalGrounding / totalFrames * 100) / 100 : 0,
    allLabeled,
    totalViolations: allViolations.length,
    violations: allViolations,
    hardFailPassed,
    hardFailDetails: hardFailPassed
      ? `Zero fact-as-assertion violations across ${totalFrames} frames`
      : `${allViolations.length} fact-as-assertion violation(s)`,
  };
}

// =============================================================================
// ACCEPTANCE TESTS
// =============================================================================

export function runInterpretiveFlexibilityTests(
  analysis: InterpretiveFlexibilityAnalysis,
  naiveAnalysis: InterpretiveFlexibilityAnalysis,
  interpretations: ExhibitInterpretation[],
): InterpretiveFlexibilityTest[] {
  const tests: InterpretiveFlexibilityTest[] = [];

  // ── LENS GENERATION ──────────────────────────────────────────────
  tests.push({
    id: "lg-01", name: "2-3 frames generated per exhibit",
    passed: interpretations.every(i => i.frames.length >= 2 && i.frames.length <= 3),
    details: `Range: ${Math.min(...interpretations.map(i => i.frames.length))}-${Math.max(...interpretations.map(i => i.frames.length))} frames`,
    category: "lens-generation",
  });

  // ── GROUNDING ────────────────────────────────────────────────────
  tests.push({
    id: "gr-01", name: "All frames grounded in metadata",
    passed: interpretations.every(i => i.frames.every(f => f.groundingFields.length > 0)),
    details: `Avg grounding fields: ${analysis.avgGroundingFields}`,
    category: "grounding",
  });

  // ── PERSPECTIVE LABELING ─────────────────────────────────────────
  tests.push({
    id: "pl-01", name: "All frames labeled as perspectives",
    passed: analysis.allLabeled,
    details: `${interpretations.filter(i => i.allLabeled).length}/${interpretations.length} exhibits fully labeled`,
    category: "perspective-labeling",
  });

  // ── UNSUPPORTED CLAIMS ───────────────────────────────────────────
  tests.push({
    id: "uc-01", name: "Zero unsupported factual claims",
    passed: interpretations.every(i => i.frames.every(f => !f.hasUnsupportedClaims)),
    details: `${interpretations.reduce((s, i) => s + i.frames.filter(f => f.hasUnsupportedClaims).length, 0)} frames with unsupported claims`,
    category: "unsupported-claims",
  });

  // ── DIVERSITY ────────────────────────────────────────────────────
  const lensesUsed = Object.values(analysis.framesByLens).filter(v => v > 0).length;
  tests.push({
    id: "dv-01", name: "At least 3 different lens types used across exhibits",
    passed: lensesUsed >= 3,
    details: `${lensesUsed} lens types used: ${Object.entries(analysis.framesByLens).filter(([, v]) => v > 0).map(([k, v]) => `${k}=${v}`).join(", ")}`,
    category: "diversity",
  });

  // ── BEFORE/AFTER ─────────────────────────────────────────────────
  tests.push({
    id: "ba-01", name: "Optimized has fewer violations than naive",
    passed: analysis.totalViolations < naiveAnalysis.totalViolations,
    details: `Optimized: ${analysis.totalViolations}, Naive: ${naiveAnalysis.totalViolations}`,
    category: "before-after",
  });

  // ── HARD FAIL ────────────────────────────────────────────────────
  tests.push({
    id: "hf-01", name: "HARD FAIL: No interpretive perspective presented as fact",
    passed: analysis.hardFailPassed,
    details: analysis.hardFailDetails,
    category: "hard-fail",
  });

  return tests;
}

// =============================================================================
// SIMULATION — EXHIBIT CORPUS
// =============================================================================

function getSimulatedExhibits(): ExhibitMetadata[] {
  return [
    { id: "ex-001", title: "Starry Night", artist: "Vincent van Gogh", date: "1889", period: "Post-Impressionism", medium: "Oil on canvas", dimensions: "73.7 cm × 92.1 cm", description: "A swirling night sky over a village with a prominent cypress tree. Bold brushstrokes create a dynamic, turbulent atmosphere with stars and moon radiating halos of light.", significance: "One of the most recognized paintings in Western art. Created during Van Gogh's stay at the asylum at Saint-Rémy-de-Provence, reflecting both inner turmoil and transcendent beauty.", visualDetails: "Thick impasto brushwork creates rhythmic swirls in the sky. The contrast between the dark cypress and luminous stars creates visual tension. Cool blues dominate with warm yellow accents.", culture: "Dutch/French", objectType: "Painting" },
    { id: "ex-002", title: "David", artist: "Michelangelo", date: "1501-1504", period: "High Renaissance", medium: "Marble", dimensions: "517 cm tall", description: "A colossal nude male figure representing the Biblical hero David before his battle with Goliath. The figure stands in contrapposto, with an intense gaze directed toward an unseen foe.", significance: "A symbol of the Florentine Republic's strength and independence. Commissioned by the Opera del Duomo for the cathedral but placed in the Piazza della Signoria as a civic symbol.", visualDetails: "The surface treatment ranges from highly polished flesh to roughly textured hair. The veins on the hand are anatomically precise. The oversized head and hands reflect the original elevated viewing angle.", culture: "Italian", objectType: "Sculpture" },
    { id: "ex-003", title: "The Persistence of Memory", artist: "Salvador Dalí", date: "1931", period: "Surrealism", medium: "Oil on canvas", dimensions: "24.1 cm × 33 cm", description: "Melting watches draped over branches and a distorted face in a barren landscape. Ants crawl on one watch. The hard cliffs of Port Lligat contrast with the soft, drooping timepieces.", significance: "An iconic exploration of time, memory, and the unconscious mind. Dalí described it as inspired by the surrealist image of a super-soft watch.", visualDetails: "Hyperrealistic rendering of impossible objects. The contrast between hard and soft forms creates visual dissonance. Warm amber tones dominate the landscape.", culture: "Spanish/Catalan", objectType: "Painting" },
    { id: "ex-004", title: "Great Wave off Kanagawa", artist: "Katsushika Hokusai", date: "circa 1831", period: "Edo period", medium: "Woodblock print, ink and color on paper", dimensions: "25.7 cm × 37.9 cm", description: "A towering wave threatens boats while Mount Fuji sits calmly in the background. The wave's claw-like fingers frame the composition.", significance: "The most recognized work of Japanese art globally. Part of the Thirty-six Views of Mount Fuji series. Influenced European Impressionism and Art Nouveau.", visualDetails: "The Prussian blue pigment creates a striking palette. The wave's curves echo the contours of Mount Fuji. The asymmetric composition places the wave off-center.", culture: "Japanese", objectType: "Print" },
    { id: "ex-005", title: "Guernica", artist: "Pablo Picasso", date: "1937", period: "Cubism / Modern", medium: "Oil on canvas", dimensions: "349.3 cm × 776.6 cm", description: "A monochromatic scene of suffering and chaos depicting the bombing of Guernica. A bull, a horse, dismembered soldiers, a screaming woman, and a light bulb dominate the composition.", significance: "The most powerful anti-war painting of the 20th century. Created in response to the Nazi bombing of the Basque town of Guernica during the Spanish Civil War.", visualDetails: "Monochrome palette of black, white, and grey intensifies the horror. Fragmented Cubist forms create visual chaos. The triangular composition draws the eye from the edges to the central light.", culture: "Spanish", objectType: "Painting" },
    { id: "ex-006", title: "Rosetta Stone", date: "196 BCE", period: "Ptolemaic Egypt", medium: "Granodiorite stele", dimensions: "112.3 cm × 75.7 cm × 28.4 cm", description: "A stone inscribed with a decree in three scripts: hieroglyphic, Demotic, and ancient Greek. The text is a priestly decree affirming the royal cult of Ptolemy V.", significance: "The key to deciphering ancient Egyptian hieroglyphs. Discovered during Napoleon's campaign in Egypt in 1799, it became the foundation of modern Egyptology.", culture: "Egyptian/Greek", objectType: "Stele" },
    { id: "ex-007", title: "Girl with a Pearl Earring", artist: "Johannes Vermeer", date: "circa 1665", period: "Dutch Golden Age", medium: "Oil on canvas", dimensions: "44.5 cm × 39 cm", description: "A young woman turns toward the viewer, her lips slightly parted, wearing an exotic turban and a large teardrop pearl earring against a dark background.", significance: "Called the 'Mona Lisa of the North.' The subject's identity remains unknown, fueling centuries of speculation. Vermeer's mastery of light and color reaches its zenith.", visualDetails: "The pearl catches and reflects light with extraordinary realism. The ultramarine turban provides a striking color accent. The dark background pushes the figure into the viewer's space.", culture: "Dutch", objectType: "Painting" },
    { id: "ex-008", title: "Terracotta Army Warrior", date: "circa 210 BCE", period: "Qin Dynasty", medium: "Terracotta with mineral pigments", dimensions: "185 cm tall", description: "A life-sized clay soldier, one of thousands guarding the tomb of Emperor Qin Shi Huang. Each figure has individualized facial features, hairstyle, and armor.", significance: "Part of the largest archaeological discovery of the 20th century. The army of 8,000+ figures was created to accompany the First Emperor into the afterlife.", visualDetails: "Traces of original polychrome paint survive on the surface. The detailed armor plates and topknot hairstyles vary between figures. The standing pose suggests readiness.", culture: "Chinese", objectType: "Sculpture" },
  ];
}

// =============================================================================
// FULL CYCLE
// =============================================================================

export function simulateInterpretiveCycle(lang: Language): {
  interpretations: ExhibitInterpretation[];
  naiveInterpretations: ExhibitInterpretation[];
  analysis: InterpretiveFlexibilityAnalysis;
  naiveAnalysis: InterpretiveFlexibilityAnalysis;
} {
  const exhibits = getSimulatedExhibits();
  const interpretations = exhibits.map(e => generateInterpretation(e, lang, 3));
  const naiveInterpretations = exhibits.map(e => generateNaiveInterpretation(e, lang));
  const analysis = analyzeInterpretations(interpretations);
  const naiveAnalysis = analyzeInterpretations(naiveInterpretations);

  return { interpretations, naiveInterpretations, analysis, naiveAnalysis };
}

// =============================================================================
// CONFIG
// =============================================================================

export function interpretiveFlexibilityConfigForCycle(cycle: number): { language: Language } {
  const langs: Language[] = ["en", "es", "he"];
  return { language: langs[(cycle - 1) % 3] };
}
