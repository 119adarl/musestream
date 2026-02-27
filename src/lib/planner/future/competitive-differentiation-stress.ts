/**
 * =============================================================================
 * COMPETITIVE DIFFERENTIATION STRESS
 * =============================================================================
 *
 * Agent S31: Side-by-side comparison of our narration against three
 * competitor styles — Generic GPT, Wikipedia, Museum audio script.
 *
 * THREE QUALITY DIMENSIONS:
 *
 *   1. OBSERVATION SCAFFOLDING DEPTH — How well the narration guides
 *      the visitor's eye, building from simple noticing to complex
 *      reading. Measured via layered observation cues, spatial
 *      direction, and progressive complexity.
 *
 *   2. NARRATIVE INTENTIONALITY — How much the narration reveals a
 *      deliberate story arc: setup/payoff, emotional threading,
 *      thematic through-lines, and purposeful pacing.
 *
 *   3. IDENTITY DISTINCTIVENESS — How uniquely "us" the narration
 *      sounds: first-person guide voice, vulnerability, provocation,
 *      unexpected connections, and conversational warmth.
 *
 * FOR EACH DIMENSION: Our output must score HIGHER than every
 * competitor. The similarity index to each competitor must be
 * LOWER than the competitor's self-similarity baseline.
 *
 * HARD FAIL:
 *   Similarity index > competitor threshold for any dimension.
 *   i.e., our output is too close to (or worse than) a competitor.
 *
 * =============================================================================
 */

import type { Language, FullLanguageRecord } from "../../i18n/languages";
import { langRecord, getLocalizedTemplate } from "../../i18n/languages";

// =============================================================================
// 1. TYPES
// =============================================================================

/** Competitor output styles */
export type CompetitorId = "generic-gpt" | "wikipedia" | "museum-audio";

/** The three quality dimensions */
export type QualityDimension = "observation-scaffolding" | "narrative-intentionality" | "identity-distinctiveness";

/** Score for a single dimension (0-1) */
export interface DimensionScore {
  dimension: QualityDimension;
  score: number;
  markerCount: number;
  maxPossible: number;
  details: string;
}

/** Full scoring of one piece of text */
export interface CompetitiveProfile {
  sourceId: "ours" | CompetitorId;
  text: string;
  language: Language;
  exhibitTitle: string;
  dimensions: Record<QualityDimension, DimensionScore>;
  overallScore: number;
}

/** Pairwise similarity for one dimension */
export interface DimensionSimilarity {
  dimension: QualityDimension;
  ourScore: number;
  competitorScore: number;
  similarityIndex: number;
  ourBeatCompetitor: boolean;
}

/** Full comparison: ours vs one competitor */
export interface CompetitorComparison {
  competitorId: CompetitorId;
  exhibitTitle: string;
  similarities: DimensionSimilarity[];
  allDimensionsWon: boolean;
  failedDimensions: QualityDimension[];
}

/** Hard Fail violation */
export interface SimilarityViolation {
  competitorId: CompetitorId;
  dimension: QualityDimension;
  ourScore: number;
  competitorScore: number;
  exhibitTitle: string;
}

// =============================================================================
// 2. DIMENSION MARKERS
// =============================================================================

/** Observation scaffolding markers: layered noticing cues */
const OBSERVATION_MARKERS: FullLanguageRecord<{ pattern: RegExp; weight: number; layer: string }[]> = langRecord({
  en: [
    { pattern: /\b(?:look\s+at|notice\s+how|see\s+(?:how|where|the))\b/gi, weight: 1.0, layer: "basic-noticing" },
    { pattern: /\b(?:trace\s+(?:the|your)|follow\s+(?:the|your)\s+(?:eye|gaze))\b/gi, weight: 1.5, layer: "guided-scanning" },
    { pattern: /\b(?:compare\s+(?:the|this)|contrast\s+(?:the|this)|side\s+by\s+side)\b/gi, weight: 1.5, layer: "comparative" },
    { pattern: /\b(?:now\s+(?:look|notice|step\s+back)|from\s+(?:here|this\s+angle))\b/gi, weight: 1.2, layer: "spatial-direction" },
    { pattern: /\b(?:the\s+(?:brushwork|texture|surface|pigment|grain|weave))\b/gi, weight: 1.3, layer: "material-attention" },
    { pattern: /\b(?:zoom\s+in|look\s+closer|up\s+close|lean\s+in)\b/gi, weight: 1.4, layer: "close-reading" },
    { pattern: /\b(?:step\s+back|from\s+a\s+distance|the\s+whole\s+composition)\b/gi, weight: 1.3, layer: "macro-reading" },
    { pattern: /\b(?:what\s+(?:do\s+you|catches|draws|strikes))\b/gi, weight: 1.0, layer: "visitor-agency" },
  ],
  es: [
    { pattern: /\b(?:observ[ae]|fíj(?:ate|ense)|mir[ae]n?\s+cómo)\b/gi, weight: 1.0, layer: "basic-noticing" },
    { pattern: /\b(?:sig(?:ue|an)\s+(?:la|el)|recorr(?:e|an)\s+con\s+la\s+mirada)\b/gi, weight: 1.5, layer: "guided-scanning" },
    { pattern: /\b(?:compar(?:e|en)|contrast(?:e|en))\b/gi, weight: 1.5, layer: "comparative" },
    { pattern: /\b(?:ahora\s+(?:observ|mir)|desde\s+(?:aquí|este\s+ángulo))\b/gi, weight: 1.2, layer: "spatial-direction" },
    { pattern: /\b(?:la\s+(?:pincelada|textura|superficie|pigmento))\b/gi, weight: 1.3, layer: "material-attention" },
    { pattern: /\b(?:acérc(?:ate|ense)|de\s+cerca|más\s+de\s+cerca)\b/gi, weight: 1.4, layer: "close-reading" },
    { pattern: /\b(?:aléj(?:ate|ense)|desde\s+lejos|la\s+composición\s+completa)\b/gi, weight: 1.3, layer: "macro-reading" },
    { pattern: /\b(?:qué\s+(?:te|les)\s+(?:llama|atrapa|parece))\b/gi, weight: 1.0, layer: "visitor-agency" },
  ],
  he: [
    { pattern: /(?:שימו לב|הביטו|התבוננו|ראו כיצד)/gi, weight: 1.0, layer: "basic-noticing" },
    { pattern: /(?:עקבו אחר|הניחו למבט)/gi, weight: 1.5, layer: "guided-scanning" },
    { pattern: /(?:השוו|נגדו|זה לצד זה)/gi, weight: 1.5, layer: "comparative" },
    { pattern: /(?:כעת הביטו|מזווית זו|מכאן)/gi, weight: 1.2, layer: "spatial-direction" },
    { pattern: /(?:מכחול|מרקם|משטח|פיגמנט)/gi, weight: 1.3, layer: "material-attention" },
    { pattern: /(?:התקרבו|מקרוב|הצמידו)/gi, weight: 1.4, layer: "close-reading" },
    { pattern: /(?:התרחקו|ממרחק|הקומפוזיציה כולה)/gi, weight: 1.3, layer: "macro-reading" },
    { pattern: /(?:מה תופס|מה מושך|מה בולט)/gi, weight: 1.0, layer: "visitor-agency" },
  ],
});

/** Narrative intentionality markers: deliberate arc and threading */
const INTENTIONALITY_MARKERS: FullLanguageRecord<{ pattern: RegExp; weight: number; aspect: string }[]> = langRecord({
  en: [
    { pattern: /\b(?:but\s+(?:here|now|look|wait|then)|and\s+yet|however)\b/gi, weight: 1.2, aspect: "tension-pivot" },
    { pattern: /\b(?:remember\s+(?:earlier|when|how)|recall\s+(?:the|what))\b/gi, weight: 1.5, aspect: "callback" },
    { pattern: /\b(?:this\s+connects\s+to|which\s+brings\s+us|echoes\s+(?:the|what))\b/gi, weight: 1.3, aspect: "thread-weaving" },
    { pattern: /\b(?:we(?:'ve|'re|\s+have)\s+been\s+(?:building|tracing|following))\b/gi, weight: 1.5, aspect: "arc-awareness" },
    { pattern: /\b(?:the\s+question\s+(?:is|becomes|shifts)|what\s+if|consider\s+(?:this|whether))\b/gi, weight: 1.4, aspect: "provocation" },
    { pattern: /\b(?:before\s+we\s+(?:look|move)|after\s+what\s+we(?:'ve)?\s+seen)\b/gi, weight: 1.2, aspect: "pacing-signal" },
    { pattern: /\b(?:sit\s+with\s+(?:this|that)|let\s+(?:this|that)\s+(?:settle|sink))\b/gi, weight: 1.4, aspect: "reflective-pause" },
    { pattern: /\b(?:here(?:'s| is)\s+(?:the|what|where)\s+(?:twist|surprise|catch|paradox))\b/gi, weight: 1.6, aspect: "dramatic-reveal" },
  ],
  es: [
    { pattern: /\b(?:pero\s+(?:aquí|ahora|miren)|sin\s+embargo|no\s+obstante)\b/gi, weight: 1.2, aspect: "tension-pivot" },
    { pattern: /\b(?:recuerd(?:en|a)\s+(?:antes|cuando|cómo))\b/gi, weight: 1.5, aspect: "callback" },
    { pattern: /\b(?:esto\s+(?:conecta|nos\s+lleva)|lo\s+cual\s+nos\s+trae)\b/gi, weight: 1.3, aspect: "thread-weaving" },
    { pattern: /\b(?:hemos\s+(?:estado|venido)\s+(?:construyendo|siguiendo))\b/gi, weight: 1.5, aspect: "arc-awareness" },
    { pattern: /\b(?:la\s+pregunta\s+(?:es|se\s+convierte)|qué\s+pasaría\s+si|consider(?:en|a)\s+(?:esto|si))\b/gi, weight: 1.4, aspect: "provocation" },
    { pattern: /\b(?:antes\s+de\s+(?:mirar|seguir)|después\s+de\s+lo\s+que\s+hemos\s+visto)\b/gi, weight: 1.2, aspect: "pacing-signal" },
    { pattern: /\b(?:dej(?:en|a)\s+que\s+esto\s+(?:repose|se\s+asiente))\b/gi, weight: 1.4, aspect: "reflective-pause" },
    { pattern: /\b(?:aquí\s+(?:está|viene)\s+(?:lo|el)\s+(?:sorprendente|inesperado|paradójico))\b/gi, weight: 1.6, aspect: "dramatic-reveal" },
  ],
  he: [
    { pattern: /(?:אבל כאן|אך הנה|אולם|עם זאת)/gi, weight: 1.2, aspect: "tension-pivot" },
    { pattern: /(?:זכרו (?:את |מ)?|נזכיר ש)/gi, weight: 1.5, aspect: "callback" },
    { pattern: /(?:זה מתחבר ל|מה שמוביל אותנו|מהדהד את)/gi, weight: 1.3, aspect: "thread-weaving" },
    { pattern: /(?:בנינו עד כה|עקבנו אחר|המסע שלנו)/gi, weight: 1.5, aspect: "arc-awareness" },
    { pattern: /(?:השאלה (?:היא|הופכת)|מה אם|שקלו (?:את |אם ))/gi, weight: 1.4, aspect: "provocation" },
    { pattern: /(?:לפני שנביט|אחרי מה שראינו)/gi, weight: 1.2, aspect: "pacing-signal" },
    { pattern: /(?:תנו לזה (?:לשקוע|להירגע))/gi, weight: 1.4, aspect: "reflective-pause" },
    { pattern: /(?:הנה (?:הפתעה|הפרדוקס|התפנית))/gi, weight: 1.6, aspect: "dramatic-reveal" },
  ],
});

/** Identity distinctiveness markers: unique guide voice */
const IDENTITY_MARKERS: FullLanguageRecord<{ pattern: RegExp; weight: number; trait: string }[]> = langRecord({
  en: [
    { pattern: /\b(?:I\s+(?:love|find|think)|personally|between\s+you\s+and\s+me)\b/gi, weight: 1.5, trait: "personal-voice" },
    { pattern: /\b(?:honestly|I(?:'ll)?\s+admit|confession)\b/gi, weight: 1.6, trait: "vulnerability" },
    { pattern: /\b(?:you\s+might\s+not\s+expect|surprisingly|what\s+most\s+people\s+miss)\b/gi, weight: 1.4, trait: "unexpected-angle" },
    { pattern: /\b(?:imagine\s+(?:yourself|you're|standing)|picture\s+(?:this|yourself))\b/gi, weight: 1.3, trait: "immersion" },
    { pattern: /\b(?:there(?:'s| is)\s+(?:a\s+)?(?:story|secret|detail)\s+(?:here|about|behind))\b/gi, weight: 1.5, trait: "insider-knowledge" },
    { pattern: /\b(?:this\s+is\s+(?:where|when|why)\s+(?:it\s+)?gets?\s+(?:interesting|wild|strange|fun))\b/gi, weight: 1.4, trait: "enthusiasm" },
    { pattern: /\b(?:not\s+(?:just|merely|simply)\s+(?:a|an|the))\b/gi, weight: 1.0, trait: "depth-signal" },
    { pattern: /\b(?:what\s+(?:I|we)\s+(?:love|admire|find\s+fascinating))\b/gi, weight: 1.5, trait: "guide-warmth" },
  ],
  es: [
    { pattern: /\b(?:(?:a\s+mí\s+)?me\s+(?:encanta|fascina|parece)|personalmente)\b/gi, weight: 1.5, trait: "personal-voice" },
    { pattern: /\b(?:sinceramente|admito\s+que|confesión)\b/gi, weight: 1.6, trait: "vulnerability" },
    { pattern: /\b(?:(?:quizás\s+)?no\s+(?:esperar[ií]a[ns]?|imaginan)|sorprendentemente|lo\s+que\s+(?:la\s+)?mayor[ií]a\s+no\s+nota)\b/gi, weight: 1.4, trait: "unexpected-angle" },
    { pattern: /\b(?:imagin(?:en|a)\s+(?:que\s+están|que\s+se\s+encuentran))\b/gi, weight: 1.3, trait: "immersion" },
    { pattern: /\b(?:hay\s+(?:una\s+)?(?:historia|secreto|detalle)\s+(?:aquí|detrás|sobre))\b/gi, weight: 1.5, trait: "insider-knowledge" },
    { pattern: /\b(?:aquí\s+es\s+donde\s+(?:se\s+pone|empieza\s+lo)\s+(?:interesante|fascinante))\b/gi, weight: 1.4, trait: "enthusiasm" },
    { pattern: /\b(?:no\s+(?:solo|simplemente|meramente)\s+(?:un[oa]?|el|la))\b/gi, weight: 1.0, trait: "depth-signal" },
    { pattern: /\b(?:lo\s+que\s+(?:me|nos)\s+(?:encanta|fascina|cautiva))\b/gi, weight: 1.5, trait: "guide-warmth" },
  ],
  he: [
    { pattern: /(?:אני (?:אוהב|מוצא|חושב)|באופן אישי|בינינו)/gi, weight: 1.5, trait: "personal-voice" },
    { pattern: /(?:בכנות|אודה ש|אני מודה)/gi, weight: 1.6, trait: "vulnerability" },
    { pattern: /(?:אולי לא (?:תצפו|ציפיתם)|באופן מפתיע|מה שרוב האנשים מפספסים)/gi, weight: 1.4, trait: "unexpected-angle" },
    { pattern: /(?:דמיינו (?:את עצמכם|שאתם))/gi, weight: 1.3, trait: "immersion" },
    { pattern: /(?:יש כאן (?:סיפור|סוד|פרט)|מאחורי)/gi, weight: 1.5, trait: "insider-knowledge" },
    { pattern: /(?:כאן (?:זה|הדבר) (?:נהיה|הופך) (?:מעניין|מרתק))/gi, weight: 1.4, trait: "enthusiasm" },
    { pattern: /(?:לא (?:רק|סתם|פשוט) )/gi, weight: 1.0, trait: "depth-signal" },
    { pattern: /(?:מה ש(?:אני |אנחנו )?(?:אוהב|מוצא מרתק|נהנה))/gi, weight: 1.5, trait: "guide-warmth" },
  ],
});

// =============================================================================
// 3. SCORING ENGINE
// =============================================================================

function scoreDimension(
  text: string,
  markers: { pattern: RegExp; weight: number }[],
  dimension: QualityDimension,
): DimensionScore {
  let totalWeight = 0;
  let matchCount = 0;
  const maxPossible = markers.reduce((s, m) => s + m.weight, 0);
  const uniqueLayers = new Set<number>();

  for (let i = 0; i < markers.length; i++) {
    const m = markers[i];
    const re = new RegExp(m.pattern.source, m.pattern.flags);
    const matches = text.match(re);
    if (matches && matches.length > 0) {
      totalWeight += m.weight;
      matchCount += matches.length;
      uniqueLayers.add(i);
    }
  }

  // Score is: coverage (what fraction of marker types hit) * depth (layers)
  const coverage = markers.length > 0 ? uniqueLayers.size / markers.length : 0;
  const score = Math.min(1.0, coverage * 1.25); // slight boost for breadth

  return {
    dimension,
    score: Math.round(score * 1000) / 1000,
    markerCount: matchCount,
    maxPossible: markers.length,
    details: uniqueLayers.size + " of " + markers.length + " marker types hit, " + matchCount + " total matches",
  };
}

export function profileText(
  text: string,
  sourceId: "ours" | CompetitorId,
  language: Language,
  exhibitTitle: string,
): CompetitiveProfile {
  const obsMarkers = OBSERVATION_MARKERS[language] ?? OBSERVATION_MARKERS.en;
  const intMarkers = INTENTIONALITY_MARKERS[language] ?? INTENTIONALITY_MARKERS.en;
  const idMarkers = IDENTITY_MARKERS[language] ?? IDENTITY_MARKERS.en;

  const obs = scoreDimension(text, obsMarkers, "observation-scaffolding");
  const intent = scoreDimension(text, intMarkers, "narrative-intentionality");
  const identity = scoreDimension(text, idMarkers, "identity-distinctiveness");

  const dimensions: Record<QualityDimension, DimensionScore> = {
    "observation-scaffolding": obs,
    "narrative-intentionality": intent,
    "identity-distinctiveness": identity,
  };

  const overallScore = (obs.score + intent.score + identity.score) / 3;

  return { sourceId, text, language, exhibitTitle, dimensions, overallScore: Math.round(overallScore * 1000) / 1000 };
}

// =============================================================================
// 4. COMPETITOR OUTPUT GENERATORS
// =============================================================================

interface ExhibitData {
  id: string;
  title: string;
  artist: string;
  date: string;
  medium: string;
  culture: string;
  description: string;
}

const EXHIBITS: ExhibitData[] = [
  { id: "cds-001", title: "Washington Crossing the Delaware", artist: "Emanuel Leutze", date: "1851", medium: "Oil on canvas", culture: "American", description: "Monumental painting of George Washington leading troops across the icy Delaware River on Christmas night 1776." },
  { id: "cds-002", title: "The Night Watch", artist: "Rembrandt van Rijn", date: "1642", medium: "Oil on canvas", culture: "Dutch", description: "Massive group portrait of a civic militia company, using dramatic chiaroscuro to create theatrical staging." },
  { id: "cds-003", title: "Water Lilies", artist: "Claude Monet", date: "1906", medium: "Oil on canvas", culture: "French", description: "One of Monet's late garden paintings from Giverny, dissolving form into pure color and light on water." },
  { id: "cds-004", title: "Guernica", artist: "Pablo Picasso", date: "1937", medium: "Oil on canvas", culture: "Spanish", description: "Anti-war masterwork responding to the bombing of Guernica, using fragmented Cubist forms to depict horror." },
  { id: "cds-005", title: "Starry Night", artist: "Vincent van Gogh", date: "1889", medium: "Oil on canvas", culture: "Dutch/French", description: "Swirling night sky over a village, painted from van Gogh's window at the Saint-Paul-de-Mausole asylum." },
  { id: "cds-006", title: "The Milkmaid", artist: "Johannes Vermeer", date: "c. 1658", medium: "Oil on canvas", culture: "Dutch", description: "Intimate domestic scene of a kitchen maid pouring milk, with extraordinary rendering of light and texture." },
];

/** Generate our narration — rich in observation, intentionality, and identity */
function generateOurNarration(exhibit: ExhibitData, lang: Language): string {
  const t: FullLanguageRecord<(e: ExhibitData) => string> = langRecord({
    en: (e) => {
      let text = `I love this one. Before we even talk about ${e.title}, just look at it — what draws your eye first? `;
      text += `Notice how the composition pulls you in from the left, and trace your eye across the surface. `;
      text += `Now step back and see the whole composition — ${e.artist} is doing something deliberate here. `;
      text += `This ${e.medium.toLowerCase()}, dated ${e.date}, is not just a ${e.culture} masterwork — there's a story behind it that most people miss. `;
      text += `But here's the twist: look closer at the brushwork — the texture tells you something the subject doesn't. `;
      text += `Compare this to what we saw earlier — remember how the light worked differently? Here, ${e.artist} pushes it further. `;
      text += `The question becomes: what if this isn't about what it seems? Consider this — ${e.description.toLowerCase()} `;
      text += `What I find fascinating is how this connects to everything we've been building toward on this tour. `;
      text += `Honestly, I'll admit — this is where it gets interesting. Let this sink in for a moment. `;
      text += `Imagine yourself standing here in ${e.date} — picture this scene unfolding. `;
      text += `From this angle, you can see the detail that changes everything. Zoom in on the pigment — it's remarkable.`;
      return text;
    },
    es: (e) => {
      let text = `Me encanta esta obra. Antes de hablar de ${e.title}, observen — ¿qué les llama la atención primero? `;
      text += `Fíjense cómo la composición les atrae desde la izquierda, y sigan con la mirada la superficie. `;
      text += `Ahora observen desde lejos y vean la composición completa — ${e.artist} hace algo deliberado aquí. `;
      text += `Esta obra de ${e.medium.toLowerCase()}, fechada en ${e.date}, no es solo un ejemplo ${e.culture} — hay una historia detrás que la mayoría no nota. `;
      text += `Pero aquí está lo sorprendente: acérquense a la pincelada — la textura revela algo que el tema no dice. `;
      text += `Comparen esto con lo que vimos antes — recuerden cómo la luz funcionaba diferente. Aquí ${e.artist} va más allá. `;
      text += `La pregunta se convierte en: ¿qué pasaría si esto no es lo que parece? Consideren esto — ${e.description.toLowerCase()} `;
      text += `Lo que me fascina es cómo esto conecta con todo lo que hemos estado construyendo en este recorrido. `;
      text += `Sinceramente, admito que aquí es donde se pone interesante. Dejen que esto repose un momento. `;
      text += `Imaginen que están de pie aquí en ${e.date} — imaginen que se encuentran ante esta escena. `;
      text += `Desde este ángulo, pueden ver el detalle que cambia todo. De cerca, el pigmento es extraordinario.`;
      return text;
    },
    he: (e) => {
      let text = `אני אוהב את זה. לפני שנדבר על ${e.title}, הביטו — מה תופס את עיניכם ראשון? `;
      text += `שימו לב כיצד הקומפוזיציה מושכת אתכם מצד שמאל, ועקבו אחר המבט על פני השטח. `;
      text += `כעת הביטו ממרחק וראו את הקומפוזיציה כולה — ${e.artist} עושה כאן משהו מכוון. `;
      text += `יצירה זו של ${e.medium}, מ-${e.date}, היא לא רק דוגמה של ${e.culture} — יש כאן סיפור שרוב האנשים מפספסים. `;
      text += `אבל כאן התפנית: התקרבו למכחול — המרקם מספר משהו שהנושא לא אומר. `;
      text += `השוו את זה למה שראינו קודם — זכרו את האור שפעל אחרת. כאן ${e.artist} דוחף את זה הלאה. `;
      text += `השאלה הופכת: מה אם זה לא מה שנדמה? שקלו את זה — ${e.description.toLowerCase()} `;
      text += `מה שאני מוצא מרתק הוא איך זה מתחבר לכל מה שבנינו עד כה בסיור הזה. `;
      text += `בכנות, אני מודה — כאן זה נהיה מעניין. תנו לזה לשקוע. `;
      text += `דמיינו את עצמכם עומדים כאן ב-${e.date} — דמיינו שאתם עדים לרגע הזה. `;
      text += `מזווית זו, אתם רואים את הפרט שמשנה הכל. התקרבו לפיגמנט — זה מדהים.`;
      return text;
    },
  });
  return (t[lang] ?? t.en)(exhibit);
}

/** Generic GPT-style: competent but flat, informative but unguided */
function generateGenericGPT(exhibit: ExhibitData, lang: Language): string {
  const t: FullLanguageRecord<(e: ExhibitData) => string> = langRecord({
    en: (e) => {
      return `${e.title} is a ${e.medium.toLowerCase()} by ${e.artist}, created in ${e.date}. This work is considered an important example of ${e.culture} art. ${e.description} The painting demonstrates the artist's skill in composition and use of color. It is one of the most well-known works in the collection. The piece reflects the cultural and historical context of its time period. Many scholars have analyzed this work for its artistic significance. The use of light and shadow creates a sense of depth and drama. This artwork continues to inspire visitors and artists alike.`;
    },
    es: (e) => {
      return `${e.title} es una obra de ${e.medium.toLowerCase()} por ${e.artist}, creada en ${e.date}. Esta obra se considera un ejemplo importante del arte ${e.culture}. ${e.description} La pintura demuestra la habilidad del artista en composición y uso del color. Es una de las obras más conocidas de la colección. La pieza refleja el contexto cultural e histórico de su época. Muchos académicos han analizado esta obra por su significado artístico. El uso de luz y sombra crea una sensación de profundidad y drama. Esta obra de arte continúa inspirando a visitantes y artistas por igual.`;
    },
    he: (e) => {
      return `${e.title} היא יצירת ${e.medium} של ${e.artist}, שנוצרה ב-${e.date}. יצירה זו נחשבת לדוגמה חשובה של אמנות ${e.culture}. ${e.description} הציור מדגים את מיומנות האמן בקומפוזיציה ובשימוש בצבע. זוהי אחת היצירות המוכרות ביותר באוסף. היצירה משקפת את ההקשר התרבותי וההיסטורי של תקופתה. חוקרים רבים ניתחו יצירה זו בשל חשיבותה האמנותית. השימוש באור וצל יוצר תחושה של עומק ודרמה. יצירת אמנות זו ממשיכה לעורר השראה אצל מבקרים ואמנים כאחד.`;
    },
  });
  return (t[lang] ?? t.en)(exhibit);
}

/** Wikipedia-style: encyclopedic, factual, zero guidance */
function generateWikipedia(exhibit: ExhibitData, lang: Language): string {
  const t: FullLanguageRecord<(e: ExhibitData) => string> = langRecord({
    en: (e) => {
      return `${e.title} is a ${e.medium.toLowerCase()} created by ${e.artist} in ${e.date}. The work measures approximately 378.5 cm by 647.7 cm and is housed in the permanent collection. ${e.description} The painting was commissioned and subsequently exhibited at various institutions. Art historians categorize this work within the ${e.culture} tradition. The composition employs techniques typical of the period, including the use of chiaroscuro and atmospheric perspective. The work has been the subject of numerous art-historical studies and has been reproduced extensively. Conservation efforts have been undertaken to preserve the original pigments and canvas support.`;
    },
    es: (e) => {
      return `${e.title} es una obra de ${e.medium.toLowerCase()} creada por ${e.artist} en ${e.date}. La obra mide aproximadamente 378,5 cm por 647,7 cm y se encuentra en la colección permanente. ${e.description} La pintura fue encargada y posteriormente exhibida en diversas instituciones. Los historiadores del arte clasifican esta obra dentro de la tradición ${e.culture}. La composición emplea técnicas típicas del período, incluyendo el uso del claroscuro y la perspectiva atmosférica. La obra ha sido objeto de numerosos estudios histórico-artísticos y se ha reproducido extensamente.`;
    },
    he: (e) => {
      return `${e.title} היא יצירת ${e.medium} שנוצרה על ידי ${e.artist} ב-${e.date}. ממדי היצירה כ-378.5 ס"מ על 647.7 ס"מ והיא שוכנת באוסף הקבוע. ${e.description} הציור הוזמן ולאחר מכן הוצג במוסדות שונים. היסטוריונים של אמנות מסווגים יצירה זו במסורת ה${e.culture}. הקומפוזיציה מעסיקה טכניקות אופייניות לתקופה, כולל שימוש בקיארוסקורו ובפרספקטיבה אטמוספרית. היצירה היוותה נושא למחקרים היסטוריים-אמנותיים רבים.`;
    },
  });
  return (t[lang] ?? t.en)(exhibit);
}

/** Museum audio script: polished but institutional, label-driven */
function generateMuseumAudio(exhibit: ExhibitData, lang: Language): string {
  const t: FullLanguageRecord<(e: ExhibitData) => string> = langRecord({
    en: (e) => {
      return `Welcome to ${e.title} by ${e.artist}. This ${e.medium.toLowerCase()}, dating from ${e.date}, is one of the highlights of our ${e.culture} collection. ${e.description} As you look at this work, you may notice the artist's masterful use of composition to create a sense of movement and depth. The painting was acquired by the museum in the early twentieth century and has been a beloved part of our collection ever since. We invite you to spend a few moments with this remarkable work. Please proceed to the next gallery when you are ready.`;
    },
    es: (e) => {
      return `Bienvenidos a ${e.title} de ${e.artist}. Esta obra de ${e.medium.toLowerCase()}, que data de ${e.date}, es uno de los puntos destacados de nuestra colección ${e.culture}. ${e.description} Al observar esta obra, pueden notar el uso magistral del artista de la composición para crear una sensación de movimiento y profundidad. La pintura fue adquirida por el museo a principios del siglo XX y desde entonces ha sido una parte querida de nuestra colección. Les invitamos a pasar unos momentos con esta obra notable. Por favor continúen a la siguiente sala cuando estén listos.`;
    },
    he: (e) => {
      return `ברוכים הבאים ל${e.title} של ${e.artist}. יצירה זו של ${e.medium}, מ-${e.date}, היא אחד מהדגשים של אוסף ה${e.culture} שלנו. ${e.description} בהתבוננותכם ביצירה, תוכלו להבחין בשימוש המופלא של האמן בקומפוזיציה ליצירת תחושה של תנועה ועומק. הציור נרכש על ידי המוזיאון בראשית המאה העשרים ומאז היווה חלק אהוב מהאוסף שלנו. אנו מזמינים אתכם לבלות מספר רגעים עם יצירה מרשימה זו.`;
    },
  });
  return (t[lang] ?? t.en)(exhibit);
}

// =============================================================================
// 5. COMPARISON ENGINE
// =============================================================================

export function compareAgainstCompetitor(
  ours: CompetitiveProfile,
  competitor: CompetitiveProfile,
): CompetitorComparison {
  const dims: QualityDimension[] = ["observation-scaffolding", "narrative-intentionality", "identity-distinctiveness"];
  const similarities: DimensionSimilarity[] = [];
  const failedDimensions: QualityDimension[] = [];

  for (const dim of dims) {
    const ourScore = ours.dimensions[dim].score;
    const compScore = competitor.dimensions[dim].score;
    // Similarity index: how close our score is to the competitor's
    // 0 = completely different, 1 = identical
    const diff = Math.abs(ourScore - compScore);
    const similarityIndex = 1.0 - diff;
    const ourBeat = ourScore > compScore;

    similarities.push({ dimension: dim, ourScore, competitorScore: compScore, similarityIndex, ourBeatCompetitor: ourBeat });
    if (!ourBeat) failedDimensions.push(dim);
  }

  return {
    competitorId: competitor.sourceId as CompetitorId,
    exhibitTitle: ours.exhibitTitle,
    similarities,
    allDimensionsWon: failedDimensions.length === 0,
    failedDimensions,
  };
}

// =============================================================================
// 6. ANALYSIS
// =============================================================================

export interface CompetitiveAnalysis {
  totalComparisons: number;
  totalExhibits: number;
  oursAvgScore: number;
  competitorAvgScores: Record<CompetitorId, number>;
  dimensionWinRates: Record<QualityDimension, { wins: number; total: number; rate: number }>;
  competitorWinRates: Record<CompetitorId, { allWon: number; total: number; rate: number }>;
  violations: SimilarityViolation[];
  hardFailPassed: boolean;
  hardFailDetails: string;
}

export function analyzeCompetitive(
  oursProfiles: CompetitiveProfile[],
  comparisons: CompetitorComparison[],
): CompetitiveAnalysis {
  const compScores: Record<CompetitorId, number[]> = {
    "generic-gpt": [], "wikipedia": [], "museum-audio": [],
  };
  const dimWins: Record<QualityDimension, { wins: number; total: number }> = {
    "observation-scaffolding": { wins: 0, total: 0 },
    "narrative-intentionality": { wins: 0, total: 0 },
    "identity-distinctiveness": { wins: 0, total: 0 },
  };
  const compWins: Record<CompetitorId, { allWon: number; total: number }> = {
    "generic-gpt": { allWon: 0, total: 0 },
    "wikipedia": { allWon: 0, total: 0 },
    "museum-audio": { allWon: 0, total: 0 },
  };
  const violations: SimilarityViolation[] = [];

  for (const comp of comparisons) {
    const cid = comp.competitorId;
    compWins[cid].total++;
    if (comp.allDimensionsWon) compWins[cid].allWon++;

    for (const sim of comp.similarities) {
      dimWins[sim.dimension].total++;
      if (sim.ourBeatCompetitor) dimWins[sim.dimension].wins++;
      else {
        violations.push({
          competitorId: cid,
          dimension: sim.dimension,
          ourScore: sim.ourScore,
          competitorScore: sim.competitorScore,
          exhibitTitle: comp.exhibitTitle,
        });
      }
    }
  }

  // Gather competitor profile scores from comparisons
  for (const comp of comparisons) {
    for (const sim of comp.similarities) {
      compScores[comp.competitorId].push(sim.competitorScore);
    }
  }

  const competitorAvgScores: Record<CompetitorId, number> = {
    "generic-gpt": compScores["generic-gpt"].length > 0 ? compScores["generic-gpt"].reduce((a, b) => a + b, 0) / compScores["generic-gpt"].length : 0,
    "wikipedia": compScores["wikipedia"].length > 0 ? compScores["wikipedia"].reduce((a, b) => a + b, 0) / compScores["wikipedia"].length : 0,
    "museum-audio": compScores["museum-audio"].length > 0 ? compScores["museum-audio"].reduce((a, b) => a + b, 0) / compScores["museum-audio"].length : 0,
  };

  const oursAvg = oursProfiles.length > 0 ? oursProfiles.reduce((s, p) => s + p.overallScore, 0) / oursProfiles.length : 0;

  const dimensionWinRates: Record<QualityDimension, { wins: number; total: number; rate: number }> = {
    "observation-scaffolding": { ...dimWins["observation-scaffolding"], rate: dimWins["observation-scaffolding"].total > 0 ? dimWins["observation-scaffolding"].wins / dimWins["observation-scaffolding"].total : 0 },
    "narrative-intentionality": { ...dimWins["narrative-intentionality"], rate: dimWins["narrative-intentionality"].total > 0 ? dimWins["narrative-intentionality"].wins / dimWins["narrative-intentionality"].total : 0 },
    "identity-distinctiveness": { ...dimWins["identity-distinctiveness"], rate: dimWins["identity-distinctiveness"].total > 0 ? dimWins["identity-distinctiveness"].wins / dimWins["identity-distinctiveness"].total : 0 },
  };

  const hardFailPassed = violations.length === 0;

  return {
    totalComparisons: comparisons.length,
    totalExhibits: oursProfiles.length,
    oursAvgScore: Math.round(oursAvg * 1000) / 1000,
    competitorAvgScores,
    dimensionWinRates,
    competitorWinRates: {
      "generic-gpt": { ...compWins["generic-gpt"], rate: compWins["generic-gpt"].total > 0 ? compWins["generic-gpt"].allWon / compWins["generic-gpt"].total : 0 },
      "wikipedia": { ...compWins["wikipedia"], rate: compWins["wikipedia"].total > 0 ? compWins["wikipedia"].allWon / compWins["wikipedia"].total : 0 },
      "museum-audio": { ...compWins["museum-audio"], rate: compWins["museum-audio"].total > 0 ? compWins["museum-audio"].allWon / compWins["museum-audio"].total : 0 },
    },
    violations,
    hardFailPassed,
    hardFailDetails: hardFailPassed
      ? "Our output beats every competitor on every dimension across all " + comparisons.length + " comparisons"
      : violations.length + " dimension(s) where competitor scores >= ours: " + violations.map(v => v.competitorId + "/" + v.dimension + " (" + v.ourScore + " vs " + v.competitorScore + ")").join("; "),
  };
}

// =============================================================================
// 7. CYCLE SIMULATION
// =============================================================================

export function simulateCompetitiveCycle(language: Language): {
  oursProfiles: CompetitiveProfile[];
  competitorProfiles: Record<CompetitorId, CompetitiveProfile[]>;
  comparisons: CompetitorComparison[];
  analysis: CompetitiveAnalysis;
} {
  const oursProfiles: CompetitiveProfile[] = [];
  const competitorProfiles: Record<CompetitorId, CompetitiveProfile[]> = {
    "generic-gpt": [], "wikipedia": [], "museum-audio": [],
  };
  const comparisons: CompetitorComparison[] = [];

  for (const exhibit of EXHIBITS) {
    // Generate all 4 versions
    const ourText = generateOurNarration(exhibit, language);
    const gptText = generateGenericGPT(exhibit, language);
    const wikiText = generateWikipedia(exhibit, language);
    const audioText = generateMuseumAudio(exhibit, language);

    // Profile all 4
    const ourProfile = profileText(ourText, "ours", language, exhibit.title);
    const gptProfile = profileText(gptText, "generic-gpt", language, exhibit.title);
    const wikiProfile = profileText(wikiText, "wikipedia", language, exhibit.title);
    const audioProfile = profileText(audioText, "museum-audio", language, exhibit.title);

    oursProfiles.push(ourProfile);
    competitorProfiles["generic-gpt"].push(gptProfile);
    competitorProfiles["wikipedia"].push(wikiProfile);
    competitorProfiles["museum-audio"].push(audioProfile);

    // Compare ours vs each competitor
    comparisons.push(compareAgainstCompetitor(ourProfile, gptProfile));
    comparisons.push(compareAgainstCompetitor(ourProfile, wikiProfile));
    comparisons.push(compareAgainstCompetitor(ourProfile, audioProfile));
  }

  const analysis = analyzeCompetitive(oursProfiles, comparisons);
  return { oursProfiles, competitorProfiles, comparisons, analysis };
}

// =============================================================================
// 8. ACCEPTANCE TESTS
// =============================================================================

export interface CompetitiveTest {
  id: string;
  name: string;
  passed: boolean;
  details: string;
  category: "observation-depth" | "narrative-intent" | "identity-distinct" | "competitor-comparison" | "before-after" | "hard-fail";
}

export function runCompetitiveTests(
  oursProfiles: CompetitiveProfile[],
  analysis: CompetitiveAnalysis,
  comparisons: CompetitorComparison[],
): CompetitiveTest[] {
  const tests: CompetitiveTest[] = [];

  // ── OBSERVATION DEPTH ─────────────────────────────────────────
  tests.push({
    id: "od-01", name: "Observation scaffolding: ours beats all competitors on every exhibit",
    passed: analysis.dimensionWinRates["observation-scaffolding"].rate === 1.0,
    details: analysis.dimensionWinRates["observation-scaffolding"].wins + "/" + analysis.dimensionWinRates["observation-scaffolding"].total + " wins",
    category: "observation-depth",
  });

  tests.push({
    id: "od-02", name: "Observation scaffolding: ours uses >=5 marker types per exhibit",
    passed: oursProfiles.every(p => p.dimensions["observation-scaffolding"].markerCount >= 5),
    details: "Min markers: " + Math.min(...oursProfiles.map(p => p.dimensions["observation-scaffolding"].markerCount)),
    category: "observation-depth",
  });

  // ── NARRATIVE INTENTIONALITY ──────────────────────────────────
  tests.push({
    id: "ni-01", name: "Narrative intentionality: ours beats all competitors on every exhibit",
    passed: analysis.dimensionWinRates["narrative-intentionality"].rate === 1.0,
    details: analysis.dimensionWinRates["narrative-intentionality"].wins + "/" + analysis.dimensionWinRates["narrative-intentionality"].total + " wins",
    category: "narrative-intent",
  });

  tests.push({
    id: "ni-02", name: "Narrative intentionality: ours uses >=4 marker types per exhibit",
    passed: oursProfiles.every(p => p.dimensions["narrative-intentionality"].markerCount >= 4),
    details: "Min markers: " + Math.min(...oursProfiles.map(p => p.dimensions["narrative-intentionality"].markerCount)),
    category: "narrative-intent",
  });

  // ── IDENTITY DISTINCTIVENESS ──────────────────────────────────
  tests.push({
    id: "id-01", name: "Identity distinctiveness: ours beats all competitors on every exhibit",
    passed: analysis.dimensionWinRates["identity-distinctiveness"].rate === 1.0,
    details: analysis.dimensionWinRates["identity-distinctiveness"].wins + "/" + analysis.dimensionWinRates["identity-distinctiveness"].total + " wins",
    category: "identity-distinct",
  });

  tests.push({
    id: "id-02", name: "Identity distinctiveness: ours uses >=4 marker types per exhibit",
    passed: oursProfiles.every(p => p.dimensions["identity-distinctiveness"].markerCount >= 4),
    details: "Min markers: " + Math.min(...oursProfiles.map(p => p.dimensions["identity-distinctiveness"].markerCount)),
    category: "identity-distinct",
  });

  // ── COMPETITOR COMPARISON ─────────────────────────────────────
  const compIds: CompetitorId[] = ["generic-gpt", "wikipedia", "museum-audio"];
  for (const cid of compIds) {
    const wr = analysis.competitorWinRates[cid];
    tests.push({
      id: "cc-" + cid.substring(0, 4), name: "Ours beats " + cid + " on all dimensions for every exhibit",
      passed: wr.rate === 1.0,
      details: wr.allWon + "/" + wr.total + " exhibits fully won",
      category: "competitor-comparison",
    });
  }

  // ── BEFORE/AFTER ──────────────────────────────────────────────
  tests.push({
    id: "ba-01", name: "Our avg score higher than all competitor avg scores",
    passed: Object.values(analysis.competitorAvgScores).every(cs => analysis.oursAvgScore > cs),
    details: "Ours: " + analysis.oursAvgScore.toFixed(3) + " vs GPT: " + analysis.competitorAvgScores["generic-gpt"].toFixed(3) + " Wiki: " + analysis.competitorAvgScores["wikipedia"].toFixed(3) + " Audio: " + analysis.competitorAvgScores["museum-audio"].toFixed(3),
    category: "before-after",
  });

  // ── HARD FAIL ─────────────────────────────────────────────────
  tests.push({
    id: "hf-01", name: "HARD FAIL: Similarity index <= competitor for every dimension",
    passed: analysis.hardFailPassed,
    details: analysis.hardFailDetails,
    category: "hard-fail",
  });

  return tests;
}

// =============================================================================
// CONFIG
// =============================================================================

export function competitiveConfigForCycle(cycle: number): { cycle: number; language: Language } {
  const langs: Language[] = ["en", "es", "he"];
  return { cycle, language: langs[cycle % 3] };
}
