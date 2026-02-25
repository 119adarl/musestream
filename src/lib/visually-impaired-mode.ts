/**
 * Visually Impaired Mode — Sensory-First Tour Experience
 *
 * Design philosophy:
 *   The museum exists through sound, touch, proximity, temperature, echo,
 *   smell, and story. Vision is NOT required. The guide describes everything
 *   the visitor would need to build a mental image — not as an afterthought,
 *   but as the PRIMARY narration layer.
 *
 * PRINCIPLES:
 *   1. NEVER assume the visitor can see anything.
 *   2. EVERY visual reference must have a sensory translation.
 *   3. Spatial orientation = clock positions + body-relative directions.
 *   4. Colors described by association (warm/cool, mood, weight).
 *   5. Textures described as if the visitor could touch them.
 *   6. Scale described relative to the visitor's body.
 *   7. Composition described as a spatial story (left-to-right, near-to-far).
 *   8. Pacing SLOWER — the visitor builds the image in their mind.
 *
 * FORBIDDEN:
 *   - "Look at..."
 *   - "See how..."
 *   - "Notice the..."
 *   - "You can see..."
 *   - "Step back and look..."
 *   - Any instruction requiring sight
 *   - Color names without association (no bare "blue" — use "a deep, cool blue like cold water")
 *   - "Beautiful" / "stunning" without explaining WHY
 */

import type { Language, FullLanguageRecord } from "./i18n/languages";
import { langRecord, getLocalizedTemplate } from "./i18n/languages";

// =============================================================================
// VISUAL → SENSORY TRANSLATION
// =============================================================================

/**
 * Replace visual instruction verbs with sensory-inclusive alternatives.
 * This is the most critical pass: it removes sight-dependent language.
 */
export function translateVisualToSensory(text: string, language: Language): string {
  if (language === "he") {
    let r = text;
    r = r.replace(/\bתסתכל על\b/g, "לפניך");
    r = r.replace(/\bתסתכלו על\b/g, "לפניכם");
    r = r.replace(/\bתראה\b/g, "יש כאן");
    r = r.replace(/\bתראו\b/g, "יש כאן");
    r = r.replace(/\bשים לב ל\b/g, "דבר חשוב:");
    r = r.replace(/\bשימו לב ל\b/g, "דבר חשוב:");
    r = r.replace(/\bאם מסתכלים מקרוב\b/g, "אם מתקרבים");
    r = r.replace(/\bמרחוק\b/g, "מרחק של כמה צעדים");
    return r;
  }
  if (language === "es") {
    let r = text;
    r = r.replace(/\bMira\b/g, "Frente a ti hay");
    r = r.replace(/\bmira\b/g, "frente a ti hay");
    r = r.replace(/\bMiren\b/g, "Frente a ustedes hay");
    r = r.replace(/\bmiren\b/g, "frente a ustedes hay");
    r = r.replace(/\bObserva\b/g, "Hay aquí");
    r = r.replace(/\bobserva\b/g, "hay aquí");
    r = r.replace(/\bFíjate\b/g, "Hay un detalle:");
    r = r.replace(/\bfíjate\b/g, "hay un detalle:");
    r = r.replace(/\bSi miras de cerca\b/gi, "Si te acercas");
    r = r.replace(/\bdesde lejos\b/gi, "a unos pasos de distancia");
    return r;
  }
  // English: comprehensive visual → sensory replacement
  let r = text;

  // "Look at" → describe what's there
  r = r.replace(/\bLook at\b/g, "In front of you is");
  r = r.replace(/\blook at\b/g, "in front of you is");
  r = r.replace(/\bLook here\b/gi, "Right here,");
  r = r.replace(/\bLook up\b/gi, "Above you,");
  r = r.replace(/\bLook down\b/gi, "Below,");
  r = r.replace(/\bLook closely\b/gi, "Up close,");

  // "See how" → "Notice how" → sensory
  r = r.replace(/\bSee how\b/g, "The way");
  r = r.replace(/\bsee how\b/g, "the way");
  r = r.replace(/\bSee the\b/g, "There's a");
  r = r.replace(/\bsee the\b/g, "there's a");
  r = r.replace(/\bYou can see\b/gi, "There is");
  r = r.replace(/\bcan you see\b/gi, "there is");

  // "Notice" → inclusive version
  r = r.replace(/\bNotice how\b/g, "Here's something important:");
  r = r.replace(/\bnotice how\b/g, "here's something important:");
  r = r.replace(/\bNotice the\b/g, "There's a");
  r = r.replace(/\bnotice the\b/g, "there's a");

  // "Step back" / "lean in" → body-relative
  r = r.replace(/\bStep back\b/gi, "If you were to step back");
  r = r.replace(/\bLean in\b/gi, "Up close");
  r = r.replace(/\blean in\b/gi, "up close");

  // "Follow the line" / "let your eyes" → descriptive
  r = r.replace(/\bFollow the line\b/gi, "There's a line running");
  r = r.replace(/\bfollow the line\b/gi, "there's a line running");
  r = r.replace(/\bLet your eyes\b/gi, "Imagine tracing");
  r = r.replace(/\blet your eyes\b/gi, "imagine tracing");
  r = r.replace(/\byour eye\b/gi, "your attention");
  r = r.replace(/\byour eyes\b/gi, "your attention");
  r = r.replace(/\bSquint\b/gi, "Imagine blurring the details");

  // "Point to" / "spot" → describe
  r = r.replace(/\bPoint to\b/gi, "Think about");
  r = r.replace(/\bpoint to\b/gi, "think about");
  r = r.replace(/\bCan you spot\b/gi, "There is");
  r = r.replace(/\bcan you spot\b/gi, "there is");

  // "Check out" → inclusive
  r = r.replace(/\bCheck out\b/g, "Here's");
  r = r.replace(/\bcheck out\b/g, "here's");

  // "the viewer" / "visitors" → "you"
  r = r.replace(/\bThe viewer\b/gi, "You");
  r = r.replace(/\bvisitors often\b/gi, "people usually");

  // "You're looking at" → "This is" / "What we have here is"
  r = r.replace(/\bYou['']re looking at\b/gi, "What we have here is");
  r = r.replace(/\byou['']re looking at\b/gi, "what we have here is");

  // "As you can see" → "As I'll describe"
  r = r.replace(/\bAs you can see\b/gi, "As I'll describe");
  r = r.replace(/\bas you can see\b/gi, "as I'll describe");

  // "visible" → "present" / "there"
  r = r.replace(/\bclearly visible\b/gi, "clearly present");
  r = r.replace(/\bhardly visible\b/gi, "barely detectable");
  r = r.replace(/\bbarely visible\b/gi, "barely detectable");

  // "Watch how" → "The way"
  r = r.replace(/\bWatch how\b/g, "The way");
  r = r.replace(/\bwatch how\b/g, "the way");

  // "at first glance" → "at first"
  r = r.replace(/\bat first glance\b/gi, "at first");
  r = r.replace(/\bon closer inspection\b/gi, "on closer attention");

  // "eye-catching" / "eye-level"
  r = r.replace(/\beye-catching\b/gi, "striking");
  r = r.replace(/\beye-level\b/gi, "chest height");

  // "catches your eye" → "draws your attention"
  r = r.replace(/\bcatches your eye\b/gi, "draws your attention");
  r = r.replace(/\bcatch your eye\b/gi, "draw your attention");

  // "feast for the eyes" → "rich in detail"
  r = r.replace(/\bfeast for the eyes\b/gi, "rich in detail");

  // "shows" (when visual) → keep as-is, it's acceptable
  // "reveals" → keep, works for non-visual context

  // "Gaze" → "attention"
  r = r.replace(/\byour gaze\b/gi, "your attention");
  r = r.replace(/\bthe gaze\b/gi, "the focus");

  // "Run your eyes" → "Trace with your mind"
  r = r.replace(/\bRun your eyes\b/gi, "Trace with your mind");
  r = r.replace(/\brun your eyes\b/gi, "trace with your mind");

  // "If you look closely" → "Up close"
  r = r.replace(/\bIf you look closely\b/gi, "Up close");
  r = r.replace(/\bif you look closely\b/gi, "up close");
  r = r.replace(/\bIf you look\b/gi, "If you pay attention");
  r = r.replace(/\bif you look\b/gi, "if you pay attention");

  // "See the hand" → "Sense the hand"
  r = r.replace(/\bSee the\b/g, "Sense the");
  r = r.replace(/\bsee the\b/g, "sense the");

  // "stare" / "gaze at"
  r = r.replace(/\bstare at\b/gi, "focus on");
  r = r.replace(/\bgaze at\b/gi, "turn your attention to");
  r = r.replace(/\bgazing at\b/gi, "considering");

  // "blind spot" → OK as metaphor, but "visual" should be caught
  r = r.replace(/\bvisual\b/gi, "perceptible");
  // Undo false positive on "visual arts" / "visual artist"
  r = r.replace(/\bperceptible arts\b/gi, "visual arts");
  r = r.replace(/\bperceptible artist\b/gi, "visual artist");

  // "picture this" → "imagine this"
  r = r.replace(/\bPicture this\b/gi, "Imagine this");
  r = r.replace(/\bpicture this\b/gi, "imagine this");

  // "in plain sight" → "right here"
  r = r.replace(/\bin plain sight\b/gi, "right here");

  // "the eye" / "the naked eye"
  r = r.replace(/\bthe naked eye\b/gi, "close attention");
  r = r.replace(/\bto the eye\b/gi, "to perception");

  // "spectacle" → keep, works metaphorically
  // "perspective" → keep, conceptual

  // "peek" / "glimpse"
  r = r.replace(/\bpeek at\b/gi, "pay attention to");
  r = r.replace(/\bglimpse of\b/gi, "sense of");
  r = r.replace(/\bcatch a glimpse\b/gi, "get a sense");

  // Question forms with visual verbs
  r = r.replace(/\bWhat do you see\b/gi, "What comes to mind");
  r = r.replace(/\bwhat do you see\b/gi, "what comes to mind");
  r = r.replace(/\bWhat are you seeing\b/gi, "What are you feeling");
  r = r.replace(/\bDo you see\b/gi, "Do you sense");
  r = r.replace(/\bdo you see\b/gi, "do you sense");
  r = r.replace(/\bHave you ever seen\b/gi, "Have you ever encountered");
  r = r.replace(/\bhave you ever seen\b/gi, "have you ever encountered");

  // "at a glance" → "at first"
  r = r.replace(/\bat a glance\b/gi, "at first");

  // "blind to" → "unaware of" (avoid "blind" as negative metaphor)
  r = r.replace(/\bblind to\b/gi, "unaware of");
  r = r.replace(/\bturn a blind eye\b/gi, "ignore");

  // "viewpoint" / "vantage point"
  r = r.replace(/\bviewpoint\b/gi, "perspective");
  r = r.replace(/\bvantage point\b/gi, "position");

  return r;
}

// =============================================================================
// COLOR → ASSOCIATION MAPPING
// =============================================================================

/**
 * Enrich bare color mentions with sensory associations.
 * A blind visitor needs to know what a color FEELS like, not just its name.
 */
const COLOR_ASSOCIATIONS: Record<string, string> = {
  "red": "red — a warm, intense color, like heat or urgency",
  "blue": "blue — a cool, deep color, like water or open sky",
  "green": "green — a calm, living color, like leaves or fresh grass",
  "yellow": "yellow — a bright, warm color, like sunlight",
  "gold": "gold — a rich, warm color, like sunlight on metal",
  "orange": "orange — a warm, energetic color, between sunlight and fire",
  "purple": "purple — a deep, rich color, associated with royalty and dusk",
  "violet": "violet — a soft, cool color, at the edge of what light can show",
  "white": "white — the lightest tone, like fresh paper or snow",
  "black": "black — the darkest tone, like deep shadow or night",
  "gray": "gray — a neutral tone, like stone or overcast sky",
  "grey": "grey — a neutral tone, like stone or overcast sky",
  "brown": "brown — an earthy, warm tone, like wood or soil",
  "pink": "pink — a soft, warm tone, like skin or flower petals",
  "silver": "silver — a cool, metallic tone, like moonlight on water",
  "crimson": "crimson — a deep, dark red, like wine or blood",
  "azure": "azure — a clear, bright blue, like a perfect sky",
  "ivory": "ivory — a warm, creamy white, like old paper",
  "ochre": "ochre — a warm, earthy yellow-brown, like desert sand",
  "teal": "teal — a cool blue-green, like tropical water",
  "turquoise": "turquoise — a bright blue-green, like shallow ocean",
  "scarlet": "scarlet — a vivid, bright red, like fresh berries",
  "indigo": "indigo — a very deep blue, almost black, like late twilight",
  "amber": "amber — a warm, golden-orange, like honey",
  "burgundy": "burgundy — a deep, dark red-purple, like aged wine",
  "navy": "navy — a very dark blue, like the deep sea",
  "olive": "olive — a muted, dark green-brown, like unripe fruit",
  "cobalt": "cobalt — an intense, vivid blue, like deep clear water",
  "umber": "umber — a dark brown, like rich soil after rain",
  "sienna": "sienna — a warm reddish-brown, like clay earth",
};

/**
 * Enrich color mentions with sensory associations for blind visitors.
 * Only enriches the first mention of each color to avoid repetition.
 */
export function enrichColorsWithAssociations(text: string, language: Language): string {
  if (language !== "en") return text; // EN only for now

  let result = text;
  const enriched = new Set<string>();

  for (const [color, association] of Object.entries(COLOR_ASSOCIATIONS)) {
    if (enriched.has(color)) continue;
    const regex = new RegExp(`\\b${color}\\b`, "i");
    if (regex.test(result)) {
      // Only enrich first occurrence
      result = result.replace(regex, association);
      enriched.add(color);
    }
  }

  return result;
}

// =============================================================================
// SCALE → BODY-RELATIVE DESCRIPTIONS
// =============================================================================

/**
 * Convert dimension measurements to body-relative descriptions.
 * A blind visitor needs "about as tall as you" not "182 cm."
 */
export function describeScaleForBlindVisitor(
  widthCm?: number,
  heightCm?: number,
  language: Language = "en",
): string | undefined {
  if (!widthCm && !heightCm) return undefined;

  const w = widthCm || 0;
  const h = heightCm || 0;

  if (language !== "en") return undefined; // EN only for now

  // Determine aspect ratio for shape description
  const ratio = h > 0 && w > 0 ? h / w : 1;
  let shapeDesc = "";
  if (ratio > 1.5) shapeDesc = "tall and narrow, like a doorway";
  else if (ratio > 1.15) shapeDesc = "taller than it is wide, roughly portrait-shaped";
  else if (ratio > 0.85) shapeDesc = "roughly square";
  else if (ratio > 0.65) shapeDesc = "wider than it is tall, landscape-shaped";
  else shapeDesc = "very wide and short, like a panoramic window";

  // Miniature (< 30cm)
  if (w < 30 && h < 30) {
    return `This is small — about the size of a book you'd hold in your hands. It's ${shapeDesc}.`;
  }
  // Small (30-60cm)
  if (w < 60 && h < 60) {
    return `This is modest in size — roughly the width of your shoulders, ${shapeDesc}. Something you'd hang on a bedroom wall.`;
  }
  // Medium (60-120cm)
  if (w < 120 && h < 120) {
    return `This is a medium-sized piece, ${shapeDesc}. About the span of your outstretched arms. If you stood in front of it and reached out both hands, you'd just about frame it.`;
  }
  // Large (120-250cm)
  if (Math.max(w, h) < 250) {
    if (h > 180) {
      return `This is taller than most people, ${shapeDesc}. If you stood next to it, you'd have to reach up above your head to touch the top.`;
    }
    return `This is large, ${shapeDesc}. Wider than your arm span — the kind of piece that dominates a wall.`;
  }
  // Monumental (250cm+)
  if (w >= 250 || h >= 250) {
    return `This is enormous, ${shapeDesc}. It fills an entire wall. If you stood at the center and stretched both arms out, you wouldn't come close to the edges. It's the kind of piece that makes the room feel smaller.`;
  }

  return undefined;
}

// =============================================================================
// COMPOSITION → SPATIAL NARRATION
// =============================================================================

/**
 * Describe spatial composition for blind visitors using clock positions
 * and body-relative directions.
 */
export const COMPOSITION_DESCRIPTIONS: FullLanguageRecord<Record<string, string>> = langRecord({
  en: {
    "centered": "The main subject is directly in front of you, right at the center.",
    "left-heavy": "Most of the action is on the left side — imagine turning slightly to your left.",
    "right-heavy": "The focus is on the right side — if you shifted your body slightly right, you'd face it directly.",
    "diagonal": "The composition runs on a diagonal — from the lower left corner up to the upper right, like a staircase.",
    "horizontal": "The scene stretches wide — left to right, like looking out a window.",
    "vertical": "The composition is tall and narrow — the eye would travel up and down, like looking at a doorway.",
    "scattered": "Elements are spread across the entire surface — there's no single focal point, more like a landscape seen from above.",
    "foreground-focus": "The main action is close — right at the front, as if the subject is reaching toward you.",
    "deep-perspective": "The scene recedes into the distance — imagine a road stretching away from you, with things getting smaller.",
  },
  es: {
    "centered": "El tema principal está directamente frente a ti, justo en el centro.",
    "left-heavy": "La mayor parte de la acción está a la izquierda — imagina girar levemente.",
    "right-heavy": "El enfoque está a la derecha — si te movieras un poco, lo enfrentarías directamente.",
    "diagonal": "La composición va en diagonal — de la esquina inferior izquierda a la superior derecha.",
    "horizontal": "La escena se extiende a lo ancho — de izquierda a derecha, como mirar por una ventana.",
    "vertical": "La composición es alta y estrecha — sube y baja, como ver una puerta.",
    "scattered": "Los elementos están repartidos por toda la superficie — no hay un punto focal único.",
    "foreground-focus": "La acción principal está cerca — al frente, como si el sujeto se acercara a ti.",
    "deep-perspective": "La escena se aleja en profundidad — imagina un camino que se extiende frente a ti.",
  },
  he: {
    "centered": "הנושא המרכזי בדיוק מולך, במרכז.",
    "left-heavy": "רוב הפעולה בצד שמאל — דמיינו סיבוב קל שמאלה.",
    "right-heavy": "המיקוד בצד ימין — אם הייתם זזים ימינה, הייתם מולו.",
    "diagonal": "הקומפוזיציה באלכסון — מהפינה התחתונה השמאלית לעליונה הימנית.",
    "horizontal": "הסצנה נמתחת לרוחב — משמאל לימין, כמו להסתכל מחלון.",
    "vertical": "הקומפוזיציה גבוהה וצרה — עולה ויורדת, כמו להסתכל על דלת.",
    "scattered": "האלמנטים פזורים על כל השטח — אין נקודת מיקוד אחת.",
    "foreground-focus": "הפעולה המרכזית קרובה — בחזית, כאילו הנושא מושיט יד אליכם.",
    "deep-perspective": "הסצנה נסוגה למרחק — דמיינו כביש שנמתח מכם, דברים מתקטנים.",
  },
});

// =============================================================================
// MATERIAL → TACTILE DESCRIPTIONS
// =============================================================================

/**
 * Describe materials as if the visitor could touch them.
 * Since they can't see the surface, they need to imagine the physical sensation.
 */
export const TACTILE_MATERIAL_DESCRIPTIONS: Record<string, string> = {
  "oil on canvas": "If you could run your hand across this, you'd feel the woven texture of the canvas underneath — slightly rough, with ridges where the paint is thickest. In some places, the paint is smooth and thin. In others, it's built up in layers you could feel with your fingertips.",
  "marble": "Marble has a very specific feel — cool to the touch, smooth like glass where it's been polished, but with a weight and density that surprises you. If you pressed your palm against it, it would feel solid and cold, almost alive in its smoothness.",
  "bronze": "Bronze is heavy and smooth, cool at first but it warms quickly under your hand. Where it's patinated — weathered over time — it feels slightly rough, like very fine sandpaper. The surface has a depth to it, almost like touching stone that's been shaped by water.",
  "wood": "Wood has grain — you'd feel tiny parallel ridges running along the surface, like very fine corduroy. Where it's carved, the edges are sharper. Where it's aged, it's smoother, worn down by centuries of air and light.",
  "ceramic": "Ceramic is smooth and cool, like touching a thick dinner plate. Where it's glazed, it's glassy and slick. Where it's unglazed, it's chalky and slightly rough, like the bottom of a flowerpot.",
  "stone": "Stone is dense and cold — heavier than you'd expect. The surface ranges from smooth where it's been worked to rough and granular where it's left natural. Run your fingers across it and you'd feel the grain of the earth itself.",
  "glass": "Glass is perfectly smooth, cool, and has no texture at all — your fingers would glide across it without resistance. But it's also fragile, and that fragility is part of its meaning.",
  "textile": "Fabric has a weave you could feel — some tight and smooth like silk, some loose and rough like burlap. The threads catch light differently depending on the weave, which is why textiles seem to change color when you move around them.",
  "gold leaf": "Gold leaf is impossibly thin — thinner than paper, thinner than a human hair. If you touched it, it would crumble. But on the surface, it's perfectly smooth and warm-colored, reflecting light in a way that makes everything around it glow.",
  "paper": "Paper is thin and slightly rough to the touch — you'd feel the fibers if you rubbed it gently. Old paper has a softness to it, like fabric that's been washed many times.",
  "fresco": "Fresco is paint applied directly to wet plaster — the surface feels like a wall, slightly chalky, slightly cool. The colors are part of the wall itself, not sitting on top of it.",
  "watercolor": "Watercolor on paper is delicate — the paint sinks into the fibers, so the surface is the texture of the paper itself. Smooth, with the faintest ghost of pigment that you'd feel only with the most sensitive touch.",
  "steel": "Steel is cold, hard, and perfectly smooth where it's been polished — like touching a mirror. Where it's been welded or hammered, you'd feel seams and ridges, evidence of extreme heat and force.",
  "ivory": "Ivory is smooth and warm — warmer than stone, cooler than wood. It has a slight waxy quality, dense and substantial in the hand, with a fine grain you can just barely feel.",
  "plaster": "Plaster is chalky and slightly rough — like touching a wall. It's lighter than stone but has a similar coolness. Where it's been carved, the edges are crisp and clean.",
};

/**
 * Get a tactile description for a given medium.
 */
export function getTactileDescription(medium: string): string | undefined {
  const mediumLower = medium.toLowerCase();
  for (const [key, desc] of Object.entries(TACTILE_MATERIAL_DESCRIPTIONS)) {
    if (mediumLower.includes(key)) return desc;
  }
  // Broader matches
  if (/\boil\b/i.test(mediumLower)) return TACTILE_MATERIAL_DESCRIPTIONS["oil on canvas"];
  if (/\bmarble\b/i.test(mediumLower)) return TACTILE_MATERIAL_DESCRIPTIONS["marble"];
  if (/\bbronze\b/i.test(mediumLower)) return TACTILE_MATERIAL_DESCRIPTIONS["bronze"];
  if (/\bwood\b/i.test(mediumLower)) return TACTILE_MATERIAL_DESCRIPTIONS["wood"];
  if (/\bstone|granite|basalt|limestone\b/i.test(mediumLower)) return TACTILE_MATERIAL_DESCRIPTIONS["stone"];
  if (/\bglass\b/i.test(mediumLower)) return TACTILE_MATERIAL_DESCRIPTIONS["glass"];
  if (/\bsilk|linen|cotton|wool|tapestry\b/i.test(mediumLower)) return TACTILE_MATERIAL_DESCRIPTIONS["textile"];
  if (/\bgold\b/i.test(mediumLower)) return TACTILE_MATERIAL_DESCRIPTIONS["gold leaf"];
  if (/\bsteel|iron|metal\b/i.test(mediumLower)) return TACTILE_MATERIAL_DESCRIPTIONS["steel"];
  return undefined;
}

// =============================================================================
// SPATIAL ORIENTATION — Clock positions + body-relative
// =============================================================================

/**
 * Describe where the artwork is relative to the visitor's body.
 * Uses clock positions and cardinal body directions.
 */
export function describePosition(
  position: string | undefined,
  language: Language = "en",
): string {
  if (!position) {
    return language === "en"
      ? "The piece is directly in front of you, at about chest height on the wall."
      : language === "es"
        ? "La pieza está directamente frente a ti, a la altura del pecho en la pared."
        : "היצירה ישירות מולך, בגובה החזה על הקיר.";
  }
  // Pass through if already descriptive
  return position;
}

/**
 * Generate walking directions using body-relative language.
 * No visual landmarks — only physical directions and distances.
 */
export const SPATIAL_WALKING_CUES: FullLanguageRecord<string[]> = langRecord({
  en: [
    "We're moving forward about twenty steps. The floor is level. I'll tell you when to stop.",
    "Turn to your right and walk straight. You'll feel the floor change from carpet to hard tile — that's how you know we've entered the next gallery.",
    "We're going through a doorway — there's a slight threshold. Then straight ahead.",
    "Stay to the left side of the hallway. About fifteen steps and we'll be at the next stop.",
    "We're turning a corner. Put your right hand out and you'll feel the wall guide you around.",
    "Short walk. The room opens up here — the echo changes, you'll notice more space around you.",
    "We're heading into a smaller room now. The air will feel closer, the sound more contained.",
  ],
  es: [
    "Avanzamos unos veinte pasos. El piso es plano. Les aviso cuando parar.",
    "Giren a la derecha y caminen recto. Sentirán el piso cambiar de alfombra a baldosa — así saben que entramos a la siguiente galería.",
    "Pasamos por una puerta — hay un pequeño umbral. Luego recto.",
    "Quédense al lado izquierdo del pasillo. Unos quince pasos y llegamos.",
    "Doblamos una esquina. Pongan la mano derecha y sentirán la pared guiarlos.",
    "Caminata corta. La sala se abre aquí — el eco cambia, sentirán más espacio.",
    "Entramos a una sala más pequeña. El aire se sentirá más cercano, el sonido más contenido.",
  ],
  he: [
    "אנחנו מתקדמים בערך עשרים צעדים. הרצפה ישרה. אגיד לכם מתי לעצור.",
    "פנו ימינה והלכו ישר. תרגישו את הרצפה משתנה משטיח לאריח קשה — ככה תדעו שנכנסנו לגלריה הבאה.",
    "אנחנו עוברים דרך פתח — יש מפתן קטן. אחר כך ישר.",
    "תישארו בצד שמאל של המסדרון. בערך חמש עשרה צעדים ונגיע.",
    "אנחנו פונים בפינה. תושיטו את יד ימין ותרגישו את הקיר מנחה אתכם.",
    "הליכה קצרה. החדר נפתח כאן — ההד משתנה, תרגישו יותר מרחב סביבכם.",
    "אנחנו נכנסים לחדר קטן יותר. האוויר ירגיש יותר קרוב, הצליל יותר סגור.",
  ],
});

// =============================================================================
// ENVIRONMENT DESCRIPTIONS — Room/gallery descriptions for orientation
// =============================================================================

/**
 * Describe the environment of a gallery for spatial orientation.
 */
export const ENVIRONMENT_CUES: FullLanguageRecord<string[]> = langRecord({
  en: [
    "This room is large — the ceiling is high, and you'll notice the echo. There are works on three walls, and we're going to focus on the one directly ahead.",
    "This is a smaller, quieter gallery. The lighting is low — you might feel the temperature drop slightly. The air is still.",
    "We're in a long corridor now. Works line the walls on both sides. We're heading to the far end.",
    "This gallery has a bench in the center if you need to sit. The piece we're here for is to your left, about four steps away.",
    "We've entered a room with very high ceilings — the sound opens up. The work is large and hangs directly in front of you.",
  ],
  es: [
    "Esta sala es grande — el techo es alto y notarán el eco. Hay obras en tres paredes, nos enfocaremos en la de enfrente.",
    "Esta es una galería más pequeña y tranquila. La iluminación es baja — quizás sientan que la temperatura baja un poco.",
    "Estamos en un corredor largo. Las obras bordean ambas paredes. Vamos al fondo.",
    "Esta galería tiene un banco en el centro si necesitan sentarse. La pieza está a su izquierda, a unos cuatro pasos.",
    "Entramos a una sala con techos muy altos — el sonido se abre. La obra es grande y está directamente frente a ustedes.",
  ],
  he: [
    "החדר הזה גדול — התקרה גבוהה, ותשימו לב להד. יש יצירות על שלושה קירות, ואנחנו מתמקדים בזה שמולכם.",
    "זו גלריה קטנה ושקטה יותר. התאורה נמוכה — אולי תרגישו את הטמפרטורה יורדת קצת.",
    "אנחנו במסדרון ארוך עכשיו. יצירות לאורך שני הקירות. אנחנו הולכים לקצה הרחוק.",
    "בגלריה הזו יש ספסל במרכז אם צריכים לשבת. היצירה משמאלכם, בערך ארבעה צעדים.",
    "נכנסנו לחדר עם תקרות גבוהות מאוד — הצליל נפתח. היצירה גדולה ותלויה ישירות מולכם.",
  ],
});

// =============================================================================
// PACING MARKERS — Slower pace for mental image construction
// =============================================================================

/**
 * Pacing insertions that give the visitor time to build mental images.
 * Inserted after rich descriptions.
 */
export const PACING_PAUSES: FullLanguageRecord<string[]> = langRecord({
  en: [
    "Take a moment to picture that.",
    "Let that image settle in your mind.",
    "I'll give you a second with that.",
    "Hold that picture.",
    "Sit with that for a moment.",
  ],
  es: [
    "Tómense un momento para imaginar eso.",
    "Dejen que esa imagen se asiente.",
    "Les doy un segundo con eso.",
    "Retengan esa imagen.",
    "Quédense con eso un momento.",
  ],
  he: [
    "קחו רגע לדמיין את זה.",
    "תנו לתמונה הזו להתיישב.",
    "אני נותן לכם שנייה עם זה.",
    "תחזיקו את התמונה הזו.",
    "תישארו עם זה לרגע.",
  ],
});

/**
 * STRUCTURED PACING — Different pause types for different description phases.
 * The guide should pause between MATERIAL, COMPOSITION, and STORY sections.
 */
export const DESCRIPTION_PHASE_TRANSITIONS: FullLanguageRecord<{
  afterMaterial: string[];
  afterComposition: string[];
  afterScale: string[];
  beforeStory: string[];
}> = langRecord({
  en: {
    afterMaterial: [
      "That's the material. Now let me describe what's on it.",
      "So that's what it's made of. Here's what it shows.",
      "Now that you know what it feels like — here's what it depicts.",
    ],
    afterComposition: [
      "That's the layout. Now for the story.",
      "So that's how it's arranged. Here's why it matters.",
      "Now you have the shape of it. Let me give you the meaning.",
    ],
    afterScale: [
      "That gives you the size. Now, the content.",
      "So that's how big it is. Here's what fills that space.",
      "Now you know the scale. Let me tell you what's here.",
    ],
    beforeStory: [
      "Here's the story behind this.",
      "Now — the reason this piece exists.",
      "Let me tell you why this matters.",
    ],
  },
  es: {
    afterMaterial: [
      "Eso es el material. Ahora describo lo que hay en él.",
      "Eso es de lo que está hecho. Esto es lo que muestra.",
    ],
    afterComposition: [
      "Esa es la disposición. Ahora la historia.",
      "Así está arreglado. Ahora el significado.",
    ],
    afterScale: [
      "Eso te da el tamaño. Ahora, el contenido.",
      "Así de grande es. Déjame decirte qué llena ese espacio.",
    ],
    beforeStory: [
      "Esta es la historia detrás de esto.",
      "Ahora — la razón por la que existe esta pieza.",
    ],
  },
  he: {
    afterMaterial: [
      "זה החומר. עכשיו אני מתאר מה עליו.",
      "אז ממה זה עשוי. הנה מה שזה מראה.",
    ],
    afterComposition: [
      "זו הפריסה. עכשיו הסיפור.",
      "ככה זה מסודר. הנה למה זה חשוב.",
    ],
    afterScale: [
      "זה נותן לך את הגודל. עכשיו, התוכן.",
      "ככה זה גדול. תן לי לספר מה ממלא את המרחב.",
    ],
    beforeStory: [
      "הנה הסיפור מאחורי זה.",
      "עכשיו — הסיבה שהיצירה הזו קיימת.",
    ],
  },
});

/**
 * Select a phase transition pause.
 */
export function selectPhaseTransition(
  phase: "afterMaterial" | "afterComposition" | "afterScale" | "beforeStory",
  language: Language,
): string {
  const phrases = DESCRIPTION_PHASE_TRANSITIONS[language][phase];
  return phrases[Math.floor(Math.random() * phrases.length)];
}

// =============================================================================
// OPENING — Set expectations for a vision-independent tour
// =============================================================================

export interface VisuallyImpairedWelcome {
  spokenText: string;
  language: Language;
}

export function buildVisuallyImpairedWelcome(
  museumName: string,
  totalStops: number,
  durationMinutes: number,
  language: Language,
): VisuallyImpairedWelcome {
  const templates: FullLanguageRecord<string> = langRecord({
    en: `Welcome to ${museumName}. I'm your guide, and I'm going to describe everything for you. We have ${totalStops} stops, about ${durationMinutes} minutes. At each stop, I'll tell you exactly what's in front of you — the size, the material, the colors and what they feel like, the composition, and the story behind it. I'll always tell you where we're going before we move, and I'll describe the space when we arrive. If you have questions at any time, just ask. I'll also tell you when there's a good spot to sit. This tour is designed so you don't need to see anything to experience everything. Let's begin.`,
    es: `Bienvenido a ${museumName}. Soy tu guía y voy a describir todo para ti. Tenemos ${totalStops} paradas, unos ${durationMinutes} minutos. En cada parada te diré exactamente qué hay frente a ti — el tamaño, el material, los colores y cómo se sienten, la composición y la historia. Siempre te diré a dónde vamos antes de movernos, y describiré el espacio al llegar. Si tienes preguntas, solo pregunta. También te diré cuando haya un buen lugar para sentarse. Este tour está diseñado para que no necesites ver nada para experimentar todo. Empecemos.`,
    he: `ברוכים הבאים ל${museumName}. אני המדריך שלכם, ואני הולך לתאר הכל. יש לנו ${totalStops} תחנות, בערך ${durationMinutes} דקות. בכל תחנה אספר לכם בדיוק מה מולכם — הגודל, החומר, הצבעים ואיך הם מרגישים, הקומפוזיציה והסיפור מאחורה. תמיד אגיד לכם לאן הולכים לפני שזזים, ואתאר את המרחב כשנגיע. אם יש שאלות, פשוט תשאלו. גם אגיד כשיש מקום טוב לשבת. הסיור הזה מתוכנן כך שלא צריך לראות כלום כדי לחוות הכל. בואו נתחיל.`,
  });
  return { spokenText: templates[language], language };
}

// =============================================================================
// CLOSING — Reflective ending that doesn't reference visuals
// =============================================================================

export function buildVisuallyImpairedClosing(
  stopTitles: string[],
  museumName: string,
  language: Language,
): { spokenText: string; language: Language } {
  const mentionCount = Math.min(stopTitles.length, 3);
  const mentioned = stopTitles.slice(0, mentionCount);
  const templates: FullLanguageRecord<string> = langRecord({
    en: `That's our last stop. We've been through ${mentioned[0] || "our first piece"}${mentioned[1] ? `, ${mentioned[1]}` : ""}${mentioned[2] ? `, and ${mentioned[2]}` : ""}, among others. Each one told a story — through its material, its scale, the choices its maker made, and the world it came from. You've built those images in your mind, and they're yours now. No one else has exactly the version you have. ${museumName} has more to offer if you'd like to explore — the staff can describe any piece you stop at. Thank you for walking with me. It's been a privilege to be your eyes today.`,
    es: `Esa fue nuestra última parada. Pasamos por ${mentioned[0] || "nuestra primera pieza"}${mentioned[1] ? `, ${mentioned[1]}` : ""}${mentioned[2] ? `, y ${mentioned[2]}` : ""}, entre otras. Cada una contó una historia — a través de su material, su escala, las decisiones de su creador y el mundo del que vino. Construiste esas imágenes en tu mente, y ahora son tuyas. Nadie más tiene exactamente la versión que tú tienes. ${museumName} tiene más si quieres explorar. Gracias por caminar conmigo. Fue un privilegio ser tus ojos hoy.`,
    he: `זו הייתה התחנה האחרונה שלנו. עברנו דרך ${mentioned[0] || "היצירה הראשונה"}${mentioned[1] ? `, ${mentioned[1]}` : ""}${mentioned[2] ? `, ו${mentioned[2]}` : ""}, בין השאר. כל אחת סיפרה סיפור — דרך החומר שלה, הגודל, הבחירות של היוצר, והעולם שממנו באה. בניתם את התמונות האלה בראש, והן שלכם עכשיו. לאף אחד אחר אין בדיוק את הגרסה שלכם. ל${museumName} יש עוד מה להציע. תודה שהלכתם איתי. היה לי כבוד להיות העיניים שלכם היום.`,
  });
  return { spokenText: templates[language], language };
}

// =============================================================================
// SPATIAL PHRASE OVERRIDES — Replace sight-dependent spatial phrases
// =============================================================================

/**
 * VI-specific spatial phrases that replace the sighted ones in the scriptwriter.
 * These describe WHERE things are using body-relative language, not requiring vision.
 */
export const VI_SPATIAL_PHRASES: FullLanguageRecord<{
  standWithMe: string[];
  noticeThis: string[];
  lookHere: string[];
  comeCloser: string[];
}> = langRecord({
  en: {
    standWithMe: [
      "Stay right here with me.",
      "We're going to spend some time at this spot.",
      "Let's pause here. I'll describe everything.",
      "This is our next stop. Take a moment to orient yourself.",
    ],
    noticeThis: [
      "Here's a key detail — in the lower right section,",
      "There's something important happening at the center —",
      "The surface has a change in texture right here —",
      "In the upper portion of this piece,",
    ],
    lookHere: [
      "There's a gap between the figures that matters.",
      "Right where two colors meet, there's a boundary.",
      "The brushwork changes character at one point.",
      "The hands in this piece tell their own story.",
    ],
    comeCloser: [
      "If you could get close to this, you'd notice —",
      "Up close, the detail is remarkable —",
      "The closer you are, the more you'd feel —",
      "Right at the surface, there's —",
    ],
  },
  es: {
    standWithMe: [
      "Quédate aquí conmigo.",
      "Vamos a pasar un tiempo en este lugar.",
      "Hagamos una pausa aquí. Describiré todo.",
    ],
    noticeThis: [
      "Hay un detalle clave — en la sección inferior derecha,",
      "Algo importante pasa en el centro —",
      "La superficie cambia de textura aquí —",
    ],
    lookHere: [
      "Hay un espacio entre las figuras que importa.",
      "Justo donde se encuentran dos colores, hay un límite.",
      "El trazo del pincel cambia de carácter.",
    ],
    comeCloser: [
      "Si pudieras acercarte, notarías —",
      "De cerca, el detalle es notable —",
      "Cuanto más cerca, más sentirías —",
    ],
  },
  he: {
    standWithMe: [
      "תישארו כאן איתי.",
      "אנחנו הולכים להקדיש כאן קצת זמן.",
      "בואו נעצור כאן. אני מתאר הכל.",
    ],
    noticeThis: [
      "הנה פרט מפתח — בחלק הימני התחתון,",
      "משהו חשוב קורה במרכז —",
      "המרקם של המשטח משתנה כאן —",
    ],
    lookHere: [
      "יש פער בין הדמויות שחשוב.",
      "בדיוק היכן ששני צבעים נפגשים, יש גבול.",
      "משיכות המכחול משנות אופי בנקודה אחת.",
    ],
    comeCloser: [
      "אם הייתם מתקרבים, הייתם מבחינים —",
      "מקרוב, הפרט מרשים —",
      "ככל שקרובים יותר, ככה מרגישים יותר —",
    ],
  },
});

/**
 * Get a VI spatial phrase by category.
 */
export function getVISpatialPhrase(
  category: "standWithMe" | "noticeThis" | "lookHere" | "comeCloser",
  language: Language,
): string {
  const phrases = VI_SPATIAL_PHRASES[language][category];
  return phrases[Math.floor(Math.random() * phrases.length)];
}

// =============================================================================
// SENSORY STORY HOOKS — Replacement hooks for VI mode
// =============================================================================

/**
 * Replacement "sensory" hooks for VI mode that don't require vision.
 * These replace the sighted sensory hooks that say "squint" or "let your eyes..."
 */
export const VI_SENSORY_HOOKS: FullLanguageRecord<string[]> = langRecord({
  en: [
    "Imagine running your hands across this surface. The texture changes — from smooth to rough and back again. That shift is intentional.",
    "If you could hold this in your hands, it would be heavier than you'd expect. Dense. The material has real weight to it.",
    "The artist worked on this from bottom to top — the lower portion is detailed, precise. The upper part loosens. You can almost feel the confidence building.",
    "This piece has two personalities — one up close, one from a distance. Close up, it's chaotic. From across the room, it resolves into something ordered.",
    "Think of the temperature of the material. Metal holds cold. Wood holds warmth. This one carries the memory of the kiln — heat, transformation, then cooling.",
    "The surface of this work is not flat — there are ridges, valleys, thin spots. If you could touch it, your fingertips would read it like terrain.",
    "Close your eyes — which, for once, puts us all on even ground. Imagine the size of this. I'll describe the edges.",
    "The weight of this piece matters. It was meant to feel permanent, immovable, like something that has always been here.",
  ],
  es: [
    "Imagina pasar las manos por esta superficie. La textura cambia — de suave a áspera y de vuelta. Ese cambio es intencional.",
    "Si pudieras sostener esto, sería más pesado de lo que esperas. Denso. El material tiene peso real.",
    "El artista trabajó de abajo hacia arriba — la parte inferior es detallada, precisa. La superior se suelta.",
    "Esta pieza tiene dos personalidades — una de cerca, otra de lejos. De cerca es caótica. De lejos se resuelve en orden.",
    "Piensa en la temperatura del material. El metal retiene el frío. La madera retiene el calor.",
    "La superficie no es plana — hay crestas, valles, puntos delgados. Si pudieras tocarla, tus dedos la leerían como un terreno.",
  ],
  he: [
    "דמיינו שאתם מעבירים את הידיים על פני השטח. המרקם משתנה — מחלק לגס ובחזרה. השינוי מכוון.",
    "אם הייתם מחזיקים את זה בידיים, זה היה כבד מהצפוי. צפוף. לחומר יש משקל אמיתי.",
    "האמן עבד על זה מלמטה למעלה — החלק התחתון מפורט, מדויק. העליון מתרופף.",
    "ליצירה הזו שתי אישיויות — אחת מקרוב, אחת מרחוק. מקרוב זה כאוטי. מרחוק זה מסתדר לסדר.",
    "חשבו על הטמפרטורה של החומר. מתכת שומרת קור. עץ שומר חום.",
    "המשטח לא שטוח — יש רכסים, עמקים, נקודות דקות. אם הייתם נוגעים, האצבעות היו קוראות כמו שטח.",
  ],
});

export function selectVISensoryHook(language: Language): string {
  const hooks = VI_SENSORY_HOOKS[language];
  return hooks[Math.floor(Math.random() * hooks.length)];
}

// =============================================================================
// ARRIVAL ANNOUNCEMENTS — What the visitor needs to know when arriving at a stop
// =============================================================================

export const VI_ARRIVAL_TEMPLATES: FullLanguageRecord<string[]> = langRecord({
  en: [
    "We've arrived. The piece is directly in front of you, mounted on the wall at about eye height. Let me describe it.",
    "Here we are. This one is on a pedestal to your right, about waist height. You can walk around it if you'd like.",
    "We're at our next stop. The work is on the wall to your left, large enough to fill most of the wall space.",
    "Stop here. The piece is behind glass in a case directly ahead of you, at about chest height.",
    "We've stopped. This one is overhead — it hangs from the ceiling. I'll describe it as if you were looking straight up.",
  ],
  es: [
    "Llegamos. La pieza está directamente frente a ti, montada en la pared a la altura de los ojos. Déjame describirla.",
    "Aquí estamos. Esta está en un pedestal a tu derecha, a la altura de la cintura. Puedes caminar alrededor.",
    "Estamos en la siguiente parada. La obra está en la pared a tu izquierda, grande.",
    "Para aquí. La pieza está detrás de un vidrio en una vitrina frente a ti.",
    "Paramos. Esta está arriba — cuelga del techo. La describiré como si miraras hacia arriba.",
  ],
  he: [
    "הגענו. היצירה ישירות מולך, תלויה על הקיר בגובה העיניים. אני מתאר אותה.",
    "הנה אנחנו. זו על כן מימינך, בגובה המותניים. אפשר ללכת סביבה.",
    "אנחנו בתחנה הבאה. היצירה על הקיר משמאלך, גדולה.",
    "עצרו כאן. היצירה מאחורי זכוכית בתצוגה מולכם.",
    "עצרנו. זו למעלה — תלויה מהתקרה. אני מתאר כאילו מסתכלים ישר למעלה.",
  ],
});

export function selectVIArrival(language: Language): string {
  const t = VI_ARRIVAL_TEMPLATES[language];
  return t[Math.floor(Math.random() * t.length)];
}

// =============================================================================
// SILENCE PROMPTS — Non-visual silence moments
// =============================================================================

/**
 * Silence prompts for VI mode that don't reference looking/seeing.
 * These frame silence as a moment of presence, not observation.
 */
export const VI_SILENCE_PROMPTS: FullLanguageRecord<string[]> = langRecord({
  en: [
    "I'm going to be quiet for a moment. Just be present with this piece. Feel the space around you. I'll wait.",
    "Let's stop talking and just... be here. Listen to the room. Notice the air. I'll come back in a few seconds.",
    "Sometimes the best thing I can do is stop describing. This is one of those times. Just exist with it.",
    "No words for this one right now. Take a breath. Feel where you are. I'll be here when you're ready.",
    "I want you to just... absorb. Not through description — through presence. Take ten seconds.",
  ],
  es: [
    "Voy a guardar silencio un momento. Solo siente el espacio a tu alrededor. Espero.",
    "Dejemos de hablar y solo... estemos aquí. Escucha la sala. Vuelvo en unos segundos.",
    "A veces lo mejor que puedo hacer es dejar de describir. Este es uno de esos momentos.",
    "No hay palabras ahora. Respira. Siente dónde estás. Aquí estaré.",
  ],
  he: [
    "אני הולך לשתוק לרגע. פשוט תהיו כאן עם היצירה. תרגישו את המרחב סביבכם. אני אחכה.",
    "בואו נפסיק לדבר ופשוט... נהיה כאן. הקשיבו לחדר. אני חוזר בעוד כמה שניות.",
    "לפעמים הדבר הכי טוב שאני יכול לעשות הוא להפסיק לתאר. זה אחד מהרגעים האלה.",
    "אין מילים עכשיו. נשמו. תרגישו איפה אתם. אני כאן.",
  ],
});

export function selectVISilence(language: Language): string {
  const prompts = VI_SILENCE_PROMPTS[language];
  return prompts[Math.floor(Math.random() * prompts.length)];
}

// =============================================================================
// SELECTION HELPERS
// =============================================================================

function randomFrom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function selectSpatialWalkingCue(language: Language): string {
  return randomFrom(SPATIAL_WALKING_CUES[language]);
}

export function selectEnvironmentCue(language: Language): string {
  return randomFrom(ENVIRONMENT_CUES[language]);
}

export function selectPacingPause(language: Language): string {
  return randomFrom(PACING_PAUSES[language]);
}
