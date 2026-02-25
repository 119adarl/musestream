/**
 * Locale-Aware Quality Gate Patterns
 *
 * The quality gate validates intent, not English lexical patterns.
 * For non-English tours, these locale-specific pattern sets ensure
 * that valid Spanish or Hebrew narration is never false-positive
 * rejected because it doesn't contain English words like "felt",
 * "despite", or "brushstroke".
 *
 * DESIGN PRINCIPLE: Each pattern set detects the SAME intent as
 * the English version, translated into target-language equivalents.
 * We validate "does the narration contain a human story?" — not
 * "does it contain the English word 'struggled'?"
 */

// =============================================================================
// HUMAN STORY INDICATORS
// =============================================================================

export interface HumanStoryPatterns {
  personIndicators: RegExp[];
  actionIndicators: RegExp[];
  consequenceIndicators: RegExp[];
}

const EN_HUMAN_STORY: HumanStoryPatterns = {
  personIndicators: [
    /\b(he|she|they|his|her|their|named|called|the artist|the maker|the sculptor|the painter)\b/i,
  ],
  actionIndicators: [
    /\b(felt|loved|feared|hoped|dreamed|struggled|suffered|celebrated|refused|fled|risked|chose|decided|discovered)\b/i,
    /\b(wrote|painted|created|built|designed|carved|wove|cast)\b/i,
  ],
  consequenceIndicators: [
    /\b(because|despite|although|even though|which meant|so that|until|never|finally|years later)\b/i,
    /\b(changed|transformed|destroyed|saved|lost|found|earned|cost)\b/i,
  ],
};

const ES_HUMAN_STORY: HumanStoryPatterns = {
  personIndicators: [
    /\b(él|ella|ellos|ellas|su|sus|llamado|llamada|el artista|la artista|el escultor|la escultora|el pintor|la pintora)\b/i,
  ],
  actionIndicators: [
    /\b(sintió|amó|amaba|temía|temió|soñó|soñaba|luchó|luchaba|sufrió|sufría|celebró|rechazó|huyó|arriesgó|eligió|decidió|descubrió)\b/i,
    /\b(escribió|pintó|creó|construyó|diseñó|talló|tejió|fundió)\b/i,
  ],
  consequenceIndicators: [
    /\b(porque|a pesar de|aunque|sin embargo|lo que significó|hasta que|nunca|finalmente|años después|por eso)\b/i,
    /\b(cambió|transformó|destruyó|salvó|perdió|encontró|ganó|costó)\b/i,
  ],
};

const HE_HUMAN_STORY: HumanStoryPatterns = {
  personIndicators: [
    /(הוא|היא|הם|הן|שלו|שלה|שלהם|בשם|נקרא|נקראת|האמן|האמנית|הפסל|הצייר|הציירת)/,
  ],
  actionIndicators: [
    /(הרגיש|אהב|אהבה|פחד|פחדה|חלם|חלמה|נאבק|נאבקה|סבל|סבלה|חגג|סירב|סירבה|ברח|ברחה|הסתכן|בחר|בחרה|גילה|גילתה|החליט|החליטה)/,
    /(כתב|כתבה|צייר|ציירה|יצר|יצרה|בנה|בנתה|עיצב|עיצבה|גילף|גילפה|ארג|ארגה|יצק|יצקה)/,
  ],
  consequenceIndicators: [
    /(כי|בגלל|למרות|אף על פי|מה שגרם|עד ש|אף פעם|לבסוף|שנים אחר כך|בסופו של דבר)/,
    /(שינה|שינתה|הרס|הרסה|הציל|הצילה|איבד|איבדה|מצא|מצאה)/,
  ],
};

// =============================================================================
// GENERIC CONTENT PATTERNS
// =============================================================================

export interface GenericContentPatterns {
  genericPhrases: RegExp[];
  specificityIndicators: RegExp[];
}

const EN_GENERIC: GenericContentPatterns = {
  genericPhrases: [
    /\bbeautiful\s+(painting|artwork|piece)\b/i,
    /\bnotice\s+the\s+details\b/i,
    /\bappreciate\s+this\s+space\b/i,
    /\bwander\s+around\b/i,
    /\bwhat\s+catches\s+your\s+eye\b/i,
    /\binteresting\s+(work|piece|painting)\b/i,
    /\bfamous\s+artist\b/i,
    /\bimportant\s+work\b/i,
    /\bthis\s+(era|period|movement|style)\b/i,
    /\b(art|artistic)\s+expression\b/i,
    /\bthe\s+human\s+condition\b/i,
    /\btimeless\s+(beauty|quality|appeal)\b/i,
    /\bstands\s+as\s+a\s+testament\b/i,
  ],
  specificityIndicators: [
    /\b(red|blue|green|gold|silver|white|black|ochre|crimson|azure|ultramarine|vermillion)\b/i,
    /\b(marble|bronze|canvas|wood|stone|clay|silk|wool|ink|pigment|gold\s+leaf)\b/i,
    /\b(eyes|hands|face|mouth|fingers|torso|shoulders|feet|arms)\b/i,
    /\b(left|right|upper|lower|center|corner|edge|background|foreground)\b/i,
    /\b(brushstroke|chisel|carving|texture|glaze|patina|craquelure|impasto)\b/i,
  ],
};

const ES_GENERIC: GenericContentPatterns = {
  genericPhrases: [
    /\b(hermosa|bella|bonita)\s+(pintura|obra|pieza)\b/i,
    /\bobserv[ea]\s+los\s+detalles\b/i,
    /\bapreci[ea]\s+este\s+espacio\b/i,
    /\bpase[ea]\s+por\b/i,
    /\bqué\s+le\s+llama\s+la\s+atención\b/i,
    /\b(interesante|importante)\s+(obra|pieza|pintura|trabajo)\b/i,
    /\bartista\s+famoso\b/i,
    /\bobra\s+importante\b/i,
    /\best[ea]\s+(época|período|movimiento|estilo)\b/i,
    /\bexpresión\s+artística\b/i,
    /\bla\s+condición\s+humana\b/i,
    /\bbelleza\s+atemporal\b/i,
    /\bes\s+un\s+testamento\b/i,
  ],
  specificityIndicators: [
    /\b(rojo|azul|verde|dorado|plateado|blanco|negro|ocre|carmesí|bermellón)\b/i,
    /\b(mármol|bronce|lienzo|madera|piedra|arcilla|seda|lana|tinta|pigmento)\b/i,
    /\b(ojos|manos|cara|rostro|boca|dedos|torso|hombros|pies|brazos)\b/i,
    /\b(izquierda|derecha|superior|inferior|centro|esquina|borde|fondo|primer plano)\b/i,
    /\b(pincelada|cincel|tallado|textura|esmalte|pátina|empaste)\b/i,
  ],
};

const HE_GENERIC: GenericContentPatterns = {
  genericPhrases: [
    /(ציור|יצירה|עבודה)\s+(יפ[הה]|מרהיב[הת]?)/,
    /(יפ[הה]|מרהיב[הת]?)\s+(ציור|יצירה|עבודה)/,
    /שימו לב לפרטים/,
    /העריכו את המקום/,
    /מה שתופס את העין/,
    /(יצירה|עבודה|ציור)\s+(מעניינ[תה]|חשוב[הת])/,
    /(מעניינ[תה]|חשוב[הת])\s+(יצירה|עבודה|ציור)/,
    /אמן מפורסם/,
    /יצירה חשובה/,
    /(התקופה|התנועה|הסגנון) הז[הו]/,
    /ביטוי אמנותי/,
    /יופי נצחי/,
  ],
  specificityIndicators: [
    /(אדום|כחול|ירוק|זהב|כסף|לבן|שחור|ארגמן|תכלת)/,
    /(שיש|ברונזה|בד|עץ|אבן|חימר|משי|צמר|דיו|פיגמנט)/,
    /(עיניים|ידיים|פנים|פה|אצבעות|כתפיים|רגליים|זרועות)/,
    /(שמאל|ימין|עליון|תחתון|מרכז|פינה|שוליים|רקע|חזית)/,
    /(משיכת מכחול|איזמל|גילוף|מרקם|זיגוג|פטינה)/,
  ],
};

// =============================================================================
// EMOTIONAL TONE PATTERNS
// =============================================================================

export interface EmotionalTonePatterns {
  wonder: RegExp;
  curiosity: RegExp;
  melancholy: RegExp;
  playfulness: RegExp;
  discomfort: RegExp;
  admiration: RegExp;
  reverence: RegExp;
  critique: RegExp;
}

const EN_EMOTION: EmotionalTonePatterns = {
  wonder: /wonder|amazing|remarkable|incredible/i,
  curiosity: /curious|question|mystery|puzzle/i,
  melancholy: /sad|loss|tragedy|grief|mourning/i,
  playfulness: /funny|humor|playful|amusing/i,
  discomfort: /troubling|uncomfortable|dark|violence/i,
  admiration: /masterful|skill|genius|incredible technique/i,
  reverence: /sacred|spiritual|divine|holy/i,
  critique: /debate|controversy|disagree|question whether/i,
};

const ES_EMOTION: EmotionalTonePatterns = {
  wonder: /asombro|asombroso|maravill|increíble|impresionante|extraordinari/i,
  curiosity: /curios|pregunta|misterio|enigma|intrigan/i,
  melancholy: /triste|tristeza|pérdida|tragedia|duelo|dolor|melancolí/i,
  playfulness: /gracioso|humor|juguetón|divertido|cómico/i,
  discomfort: /incómodo|perturbador|oscuro|violenci|inquietant/i,
  admiration: /magistral|habilidad|genio|técnica increíble|maestría|virtuos/i,
  reverence: /sagrado|espiritual|divino|santo|sacro|solemn/i,
  critique: /debate|controversia|desacuerdo|cuestionar|polemic/i,
};

const HE_EMOTION: EmotionalTonePatterns = {
  wonder: /פלא|מדהים|יוצא דופן|מרהיב|מפעים/,
  curiosity: /סקרנות|שאלה|מסתורין|תעלומה|חידה/,
  melancholy: /עצב|אובדן|טרגדיה|אבל|צער|מלנכולי/,
  playfulness: /מצחיק|הומור|שובב|משעשע|קומי/,
  discomfort: /מטריד|לא נוח|חושך|אלימות|מבהיל/,
  admiration: /אמנות|מיומנות|גאוני|טכניקה|וירטואוזי|מופלא/,
  reverence: /קדוש|רוחני|אלוהי|קדושה|מקודש/,
  critique: /ויכוח|מחלוקת|חולקים|לפקפק|פולמוס/,
};

// =============================================================================
// OBSERVATION-FIRST LANGUAGE
// =============================================================================

export interface ObservationPatterns {
  phrases: string[];
}

const EN_OBSERVATION: ObservationPatterns = {
  phrases: [
    "what we can see",
    "looking closely",
    "from what's visible",
    "let me describe",
    "scholars debate",
  ],
};

const ES_OBSERVATION: ObservationPatterns = {
  phrases: [
    "lo que podemos ver",
    "mirando de cerca",
    "a primera vista",
    "permítanme describir",
    "los académicos debaten",
    "lo que se aprecia",
    "observando con atención",
  ],
};

const HE_OBSERVATION: ObservationPatterns = {
  phrases: [
    "מה שאנחנו רואים",
    "כשמסתכלים מקרוב",
    "ממה שנראה",
    "תנו לי לתאר",
    "חוקרים חלוקים",
    "מה שניתן להבחין",
    "בהסתכלות מקרוב",
  ],
};

// =============================================================================
// REGISTRY — lookup by language code
// =============================================================================

export function getHumanStoryPatterns(lang: string): HumanStoryPatterns {
  if (lang === "es") return ES_HUMAN_STORY;
  if (lang === "he") return HE_HUMAN_STORY;
  return EN_HUMAN_STORY;
}

export function getGenericContentPatterns(lang: string): GenericContentPatterns {
  if (lang === "es") return ES_GENERIC;
  if (lang === "he") return HE_GENERIC;
  return EN_GENERIC;
}

export function getEmotionalTonePatterns(lang: string): EmotionalTonePatterns {
  if (lang === "es") return ES_EMOTION;
  if (lang === "he") return HE_EMOTION;
  return EN_EMOTION;
}

export function getObservationPatterns(lang: string): ObservationPatterns {
  if (lang === "es") return ES_OBSERVATION;
  if (lang === "he") return HE_OBSERVATION;
  return EN_OBSERVATION;
}

/**
 * All supported locale codes for quality-gate pattern matching.
 */
export const SUPPORTED_QG_LOCALES = ["en", "es", "he"] as const;
export type QGLocale = (typeof SUPPORTED_QG_LOCALES)[number];
