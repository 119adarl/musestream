/**
 * Planner Generation — Guide intuition, guide thinking, meaning layers,
 * environment awareness/adjustment, curator insights, adaptive closing
 * loops, interactive engagement prompts, and reflective check-ins.
 * Extracted from tour-planner.ts (ARCH-05).
 */

import type { Language, FullLanguageRecord } from "../i18n/languages";
import { langRecord, getLocalizedTemplate } from "../i18n/languages";
import type {
  NarrativeRole, EmotionalTone,
} from "@/types/tour";
import {
  THINKING_ALOUD_PHRASES,
  BACK_REFERENCE_PHRASES,
} from "../tour-memory";
import type {
  ExhibitData, PlannedStop, TourTheme, NarrativePhase,
  GuideIntuition, GuideThinking, MeaningLayers,
  EnvironmentSignals, EnvironmentAdjustments,
  EngagementPrompt, EngagementType, EngagementAction,
  ReflectiveCheckIn, CheckInResponseType, CheckInAdaptation,
  CuratorInsight, ClosingLoop, EngagementSignals,
} from "./planner-types";
import { plannedStopTitle } from "./planner-types";
// Type-only (erased at runtime), so no import cycle with planner-main.
import type { TourMode, TourModeConfig } from "./planner-main";

// =============================================================================
// GUIDE INTUITION GENERATION
// =============================================================================

/**
 * Linger suggestion phrases - used when the guide feels the visitor should stay longer
 */
const LINGER_SUGGESTIONS = {
  en: [
    "This one rewards a slower look.",
    "Take your time with this one.",
    "There's more here than first meets the eye.",
    "I'd spend a few extra minutes here if I were you.",
    "This is worth lingering over.",
    "Don't rush past this one.",
    "Let it sink in. There's no hurry.",
  ],
  es: [
    "Este merece una mirada más lenta.",
    "Tómate tu tiempo con este.",
    "Hay más aquí de lo que parece a primera vista.",
    "Yo pasaría unos minutos extra aquí.",
    "Vale la pena quedarse un rato.",
  ],
  he: [
    "זה שווה מבט ארוך יותר.",
    "קחו את הזמן עם זה.",
    "יש כאן יותר ממה שנראה במבט ראשון.",
    "הייתי מבלה כאן עוד כמה דקות.",
    "שווה להתעכב על זה.",
  ],
};

/**
 * Optional depth phrases - acknowledges this may not be for everyone
 */
const OPTIONAL_DEPTH_PHRASES = {
  en: [
    "If this doesn't speak to you, that's okay—let's move on.",
    "Not everyone connects with this one, and that's fine.",
    "This piece can be polarizing. Trust your gut.",
    "If you're not feeling it, we can keep going.",
    "Some people love this, some walk right by. Both are valid.",
    "I won't be offended if this isn't your thing.",
    "Art is subjective. If this isn't landing, let's find something that does.",
  ],
  es: [
    "Si esto no te habla, está bien—sigamos adelante.",
    "No todos conectan con esta pieza, y está bien.",
    "Esta obra puede ser polarizante. Confía en tu instinto.",
    "Si no lo sientes, podemos seguir.",
  ],
  he: [
    "אם זה לא מדבר אליך, זה בסדר—נמשיך הלאה.",
    "לא כולם מתחברים לזה, וזה בסדר.",
    "היצירה הזו יכולה להיות מקטבת. סמוך על התחושה שלך.",
    "אם לא מרגיש לך, נוכל להמשיך.",
  ],
};

/**
 * Skip suggestion phrases - used when the guide allows skipping
 */
/**
 * Pacing suggestions — respectful language for lighter stops.
 * INVARIANT: Never use "skip", "optional", or "you don't have to" about
 * museum-selected exhibits. Frame as pacing choices, not quality judgments.
 */
const PACING_SUGGESTIONS = {
  en: [
    "This is a quieter moment in the tour — a good chance to catch your breath.",
    "We can take this one at a lighter pace before the next highlight.",
    "Think of this as a palate cleanser — something to settle into before what's ahead.",
    "This stop is a brief pause in the arc. Let it wash over you.",
    "We're pacing ourselves here — the next section rewards fresh attention.",
  ],
  es: [
    "Este es un momento más tranquilo del tour — una buena oportunidad para respirar.",
    "Podemos tomar este a un ritmo más ligero antes del siguiente punto destacado.",
    "Piensa en esto como un respiro — algo para asentarte antes de lo que viene.",
  ],
  he: [
    "זה רגע שקט יותר בסיור — הזדמנות טובה לנשום.",
    "נוכל לקחת את זה בקצב קליל יותר לפני הדגשה הבאה.",
    "חשוב על זה כהפסקה קצרה — משהו להירגע לפני מה שלפנינו.",
  ],
};

/**
 * Hidden gem phrases - guide's excitement about underrated pieces
 */
const HIDDEN_GEM_PHRASES = {
  en: [
    "Most people walk right past this. Their loss.",
    "Here's something the crowds miss.",
    "Between you and me, this is underrated.",
    "This one doesn't get the attention it deserves.",
    "I always make sure to stop here, even when I'm alone.",
  ],
  es: [
    "La mayoría de la gente pasa de largo. Su pérdida.",
    "Aquí hay algo que las multitudes se pierden.",
    "Entre tú y yo, esto está subestimado.",
  ],
  he: [
    "רוב האנשים עוברים על זה. ההפסד שלהם.",
    "הנה משהו שהקהל מפספס.",
    "בינינו, זה לא מוערך מספיק.",
  ],
};

/**
 * Determine guide intuition for a stop based on context
 */
export function generateGuideIntuition(
  exhibit: ExhibitData,
  phase: NarrativePhase,
  stopIndex: number,
  totalStops: number,
  previousStops: PlannedStop[]
): GuideIntuition {
  // Check for repetition with previous stops
  const isRepetitive = previousStops.some(prev => {
    const sameDepartment = prev.exhibit.department === exhibit.department;
    const sameArtist = prev.exhibit.artist === exhibit.artist;
    const samePeriod = prev.exhibit.period === exhibit.period;
    return (sameDepartment && samePeriod) || sameArtist;
  });
  
  // Check if this is a highlight or essential stop
  const isHighlight = exhibit.significance && exhibit.significance.length > 100;
  const isClimaxPhase = phase === "climax";
  const isOrientationPhase = phase === "orientation";
  
  // Check if this might be a hidden gem (high quality but maybe not famous)
  const isHiddenGem = exhibit.confidence >= 0.8 && 
    exhibit.visualDetails && 
    exhibit.visualDetails.length > 150 &&
    !exhibit.significance?.toLowerCase().includes("famous");
  
  // Check if this is a good candidate for lingering
  const isLingerWorthy = 
    isClimaxPhase || 
    (exhibit.visualDetails && exhibit.visualDetails.length > 200) ||
    (exhibit.description && exhibit.description.length > 300);
  
  // Determine intuition type
  let intuitionType: GuideIntuition["intuitionType"] = "essential";
  
  if (isRepetitive) {
    intuitionType = "skippable";
  } else if (isHiddenGem && !isClimaxPhase) {
    intuitionType = "hidden-gem";
  } else if (isLingerWorthy) {
    intuitionType = "linger";
  } else if (!isOrientationPhase && !isClimaxPhase && stopIndex > 1) {
    // Middle stops that aren't special
    intuitionType = "optional";
  }
  
  // Generate specific phrases
  const lingerSuggestion = intuitionType === "linger" || intuitionType === "hidden-gem"
    ? getRandomPhrase(LINGER_SUGGESTIONS.en)
    : undefined;
  
  const optionalDepth = intuitionType === "optional"
    ? getRandomPhrase(OPTIONAL_DEPTH_PHRASES.en)
    : undefined;
  
  const skipAllowed = intuitionType === "skippable" || intuitionType === "optional";
  const skipReason = isRepetitive 
    ? "Similar to what we've already seen"
    : skipAllowed 
    ? "Not essential to the main narrative"
    : undefined;
  
  return {
    lingerSuggestion,
    optionalDepth,
    skipAllowed,
    skipReason,
    intuitionType,
  };
}

/**
 * Get a random phrase from an array
 */
export function getRandomPhrase(phrases: string[]): string {
  return phrases[Math.floor(Math.random() * phrases.length)];
}

// =============================================================================
// GUIDE THINKING GENERATION
// =============================================================================

/**
 * Generate guide thinking (awareness and intentionality) for a stop
 * 
 * This makes the guide feel like a THINKING PRESENCE, not pre-recorded.
 */
export function generateGuideThinking(
  exhibit: ExhibitData,
  phase: NarrativePhase,
  stopIndex: number,
  totalStops: number,
  previousStops: PlannedStop[],
  language: Language
): GuideThinking | undefined {
  const thinking: GuideThinking = {};
  
  // Determine if we should think aloud
  const position = stopIndex / totalStops;
  
  // Don't think aloud at first stop (orientation) or too often
  const shouldThinkAloud = stopIndex > 0 && Math.random() < 0.45;
  
  if (shouldThinkAloud) {
    // Choose type based on position in tour
    type ThinkingType = "showingNext" | "connecting" | "wondering" | "noticing" | "reflecting";
    let type: ThinkingType = "showingNext";
    
    if (position < 0.3) {
      type = "showingNext";
    } else if (position < 0.6) {
      type = Math.random() > 0.5 ? "connecting" : "wondering";
    } else if (position < 0.85) {
      type = Math.random() > 0.5 ? "connecting" : "noticing";
    } else {
      type = "reflecting";
    }
    
    const phrasesForLang = THINKING_ALOUD_PHRASES[language] || THINKING_ALOUD_PHRASES.en;
    const phrases = phrasesForLang[type];
    const phrase = getRandomPhrase(phrases);
    
    // Generate a reason based on the exhibit
    let reason: string | undefined;
    if (type === "showingNext" && exhibit.significance) {
      reason = exhibit.significance.split(".")[0];
    } else if (type === "wondering" && exhibit.description) {
      reason = "there's more here than meets the eye";
    }
    
    thinking.thinkingAloud = { type, phrase, reason };
  }
  
  // Determine if we should back-reference a past stop
  // Only if we have at least 2 previous stops
  const shouldBackReference = previousStops.length >= 2 && Math.random() < 0.35;
  
  if (shouldBackReference) {
    // Find a relevant past stop to reference
    // Prefer stops where we might have lingered (high-quality content)
    const relevantStops = previousStops.filter(prev => {
      // Look for thematic connections
      const sameArtist = prev.exhibit.artist === exhibit.artist;
      const samePeriod = prev.exhibit.period === exhibit.period;
      const sameCulture = prev.exhibit.culture === exhibit.culture;
      const sameTheme = prev.exhibit.significance && exhibit.significance &&
        (prev.exhibit.significance.includes(exhibit.title) || 
         exhibit.significance.includes(prev.exhibit.title));
      
      return sameArtist || samePeriod || sameCulture || sameTheme;
    });
    
    // Fall back to any previous stop (not immediately previous)
    const stopToReference = relevantStops.length > 0 
      ? relevantStops[Math.floor(Math.random() * relevantStops.length)]
      : previousStops.length >= 2 
        ? previousStops[Math.floor(Math.random() * (previousStops.length - 1))] // Skip most recent
        : undefined;
    
    if (stopToReference) {
      // Determine connection type
      const sameArtist = stopToReference.exhibit.artist === exhibit.artist;
      const samePeriod = stopToReference.exhibit.period === exhibit.period;
      
      type BackRefType = "remember" | "earlier" | "contrast" | "continuation";
      let backRefType: BackRefType = "remember";
      let connectionReason = "there's a thread connecting them";
      
      if (sameArtist) {
        backRefType = "continuation";
        connectionReason = `both by ${exhibit.artist}`;
      } else if (samePeriod) {
        backRefType = "earlier";
        connectionReason = "from the same era, but a different perspective";
      } else if (relevantStops.length === 0) {
        // Random connection for contrast
        backRefType = Math.random() > 0.5 ? "contrast" : "remember";
        connectionReason = backRefType === "contrast" 
          ? "they're almost opposites" 
          : "they share something deeper";
      }
      
      const backRefPhrasesForLang = BACK_REFERENCE_PHRASES[language] || BACK_REFERENCE_PHRASES.en;
      const backRefPhrases = backRefPhrasesForLang[backRefType];
      // Note: phraseTemplate is used for logging/debugging if needed
      const _phraseTemplate = getRandomPhrase(backRefPhrases);
      
      thinking.backReference = {
        type: backRefType,
        pastStopTitle: stopToReference.exhibit.title,
        pastStopIndex: stopToReference.order,
        connectionReason,
      };
    }
  }
  
  // Only return if we have at least one thinking element
  if (thinking.thinkingAloud || thinking.backReference) {
    return thinking;
  }
  
  return undefined;
}

// =============================================================================
// MEANING LAYERS GENERATION
// =============================================================================

/**
 * Gentle offer phrases for Layer 2 (deeper context)
 */
const DEEPER_LAYER_OFFER_PHRASES: FullLanguageRecord<string[]> = langRecord({
  en: [
    "If you want to go a bit deeper...",
    "For those who want more context...",
    "Here's something interesting if you have a moment...",
    "If you're curious about the history...",
    "Want to know why this exists?",
    "There's a story behind this, if you're interested...",
    "For the curious among you...",
  ],
  es: [
    "Si quieres profundizar un poco...",
    "Para los que quieren más contexto...",
    "Aquí hay algo interesante si tienes un momento...",
    "Si tienes curiosidad sobre la historia...",
  ],
  he: [
    "אם רוצים להעמיק קצת...",
    "למי שרוצה יותר הקשר...",
    "הנה משהו מעניין אם יש לך רגע...",
    "אם אתה סקרן לגבי ההיסטוריה...",
  ],
});

// =============================================================================
// OBSERVATIONAL SCAFFOLDING — Teaches the visitor HOW to look
// =============================================================================

/**
 * Material observation templates — connect medium to what the visitor can see.
 * Patterns match the lowercased medium string.
 *
 * GROUNDING RULE: All statements are general truths about the medium,
 * NOT claims about this specific artwork. Use "notice", "look at" language.
 */
const MATERIAL_OBSERVATION_TEMPLATES: { pattern: RegExp; templates: string[] }[] = [
  {
    pattern: /oil on canvas|oil paint/i,
    templates: [
      "Notice the surface — oil paint builds up in layers, and you can often see the texture where the artist pushed the brush harder. The material itself records the process.",
      "Look at how the oil catches the gallery light. The surface isn't flat — it has its own landscape of ridges and valleys. This technique of layering is what gives oil painting its depth.",
      "Oil on canvas allowed artists to rework areas over days or weeks. This technique gave painters the freedom to reconsider — look for places where the paint sits thicker; those are the parts that were revised.",
    ],
  },
  {
    pattern: /oil on.*panel|poplar panel|wood panel/i,
    templates: [
      "This is painted on wood, not canvas. Notice how smooth the surface is — wood gives oil paint a luminous, almost glowing quality.",
      "Look at the finish. Wood panels create a different surface than canvas — the paint sits on top rather than sinking in, which is why the colours can look so vivid after centuries.",
      "Painting on wood was standard before canvas became common. The hard surface let artists achieve extraordinary fine detail — look for it in the faces and hands.",
    ],
  },
  {
    pattern: /marble/i,
    templates: [
      "This is marble. Notice how the light passes slightly into the surface before bouncing back — that translucency is what gives marble its lifelike quality.",
      "Look at where the stone is polished smooth and where it's left rough. That contrast is a deliberate choice — the sculptor used texture to guide your eye.",
      "Marble holds chisel marks the way paper holds handwriting. Look at the surface closely — you're seeing the trace of the tool that made this.",
    ],
  },
  {
    pattern: /bronze/i,
    templates: [
      "This is bronze — an alloy of copper and tin. Notice the patina on the surface. That colour developed over centuries of exposure, and it's now part of the work's character.",
      "Bronze is cast, not carved. That means this form was first made in clay or wax, then transformed through fire and metal. Look at the surface for subtle seam lines from the casting process.",
      "Look at how light moves across the bronze surface. The artist shaped this knowing that reflections and shadows would change with every angle.",
    ],
  },
  {
    pattern: /sandstone|limestone|aeolian/i,
    templates: [
      "This is carved from sandstone — a softer stone that erodes over time. Notice how the edges have softened. What you see now is not exactly what was carved — time has had its hand in this too.",
      "Look at the stone surface. Sandstone has a visible grain — you can see the layers of compressed sediment. This material connects the object to geological time.",
      "The texture of sandstone carries meaning. It's warm to the eye, porous, and it absorbs light differently than polished marble.",
    ],
  },
  {
    pattern: /steel|iron|metal|armor|armour|gold|silver|leather/i,
    templates: [
      "Look at the surface of the metalwork. The technique required heating, hammering, shaping, and polishing steel — each piece fitted to the one next to it. This process could take months.",
      "Notice how the light plays across the metal surface. The etching and gilded decoration aren't just ornament — they tell you who this was made for and why the material was chosen.",
      "The material here — steel — was both functional and symbolic. The craftsmanship you see on the surface was as much about identity as protection. Every decorative detail was achieved through a demanding technique.",
    ],
  },
  {
    pattern: /woodblock|woodcut|print|lithograph|ink and colo/i,
    templates: [
      "This is a print. The technique required carving the image in reverse into a block, then inking the surface and pressing it onto paper. Every line you see was a commitment — carved, not drawn.",
      "Look at the surface closely. In a woodblock print, the ink sits on raised areas while the carved-away parts stay blank. The crispness of these lines tells you about the process and the tools.",
      "The material here is ink on paper — fragile, thin, and reproducible. Unlike a painting, this image was designed to exist in many copies. That changes its relationship to the viewer entirely.",
    ],
  },
  {
    pattern: /ceramic|pottery|clay|terracotta|porcelain/i,
    templates: [
      "This was shaped from clay and transformed by fire. Notice the surface — the glaze tells you about the temperature of the kiln and the chemistry of the materials available.",
      "Look at the form. Clay is shaped while wet and soft, then becomes permanent in the kiln. Every curve you see was held in someone's hands before it hardened.",
      "Ceramics survive when almost nothing else does. The material is fragile but enduring — which is why so much of what we know about ancient cultures comes from their pottery.",
    ],
  },
  {
    pattern: /textile|tapestry|fabric|silk|wool|weav/i,
    templates: [
      "Look at the threads. Each one was placed by hand — or guided through a loom with precise intention. The pattern builds one row at a time.",
      "Textiles are among the most labor-intensive art forms. What you see may represent months or years of continuous work. Notice the density of the weave.",
      "Fabric is fragile — it fades, frays, and decays. The fact that this survived tells you it was valued enough to be preserved through centuries of handling and storage.",
    ],
  },
  {
    pattern: /naxian|parian|stone|granite/i,
    templates: [
      "This stone was quarried from a specific place — the material itself was a choice that connected the object to a particular landscape and tradition.",
      "Look at the stone's surface. Different types of stone respond to carving tools in different ways — harder stone demands more precision and commitment with every stroke.",
      "Stone sculpture is subtractive — you can only remove material, never add it back. What you see is what survived the process of elimination.",
    ],
  },
];

const MATERIAL_OBSERVATION_FALLBACK: string[] = [
  "Look at the surface closely. The material tells its own story — how it was made, how it has aged, what it has survived.",
  "Notice the material. Every medium has its own character — its own way of holding light, showing age, and carrying the maker's decisions.",
  "The choice of material matters. It determined what the maker could do and what would survive. What you see is the result of that choice.",
];

/**
 * Generate a material observation sentence for the surface layer.
 * Connects the medium to what the visitor can observe.
 */
function generateMaterialObservation(mediumLower: string, exhibit: ExhibitData): string {
  const match = MATERIAL_OBSERVATION_TEMPLATES.find(t => t.pattern.test(mediumLower));
  const pool = match ? match.templates : MATERIAL_OBSERVATION_FALLBACK;
  // Deterministic selection based on exhibit title
  const seed = exhibit.title.split("").reduce((acc, c) => acc + c.charCodeAt(0), 0);
  return pool[Math.abs(seed) % pool.length];
}

/**
 * Observational scaffolding templates — teach the visitor WHERE to look first.
 * Keyed by visual detail content patterns.
 *
 * GROUNDING RULE: These direct the eye to observable features described in the
 * exhibit's own visual details, description, or medium. They NEVER fabricate
 * details that aren't in the source data.
 */
const SCAFFOLDING_TEMPLATES: { pattern: RegExp; templates: string[] }[] = [
  {
    pattern: /light|illuminat|glow|shadow|dark/i,
    templates: [
      "Find the brightest point first. That's where the artist wanted your eye to land.",
      "Follow the light across the surface. The way it falls isn't accidental — it's the artist's way of telling you where to look.",
      "See where the shadows fall. Light and shadow are the artist's grammar — they structure what you see before you read a single label.",
    ],
  },
  {
    pattern: /face|gaze|eye|expression|smile|portrait/i,
    templates: [
      "Look at the face first. Then step to the side and look again — does the expression change? That shift was built into the work deliberately.",
      "Notice the eyes. In portraiture, the gaze is everything — it decides whether the subject is looking at you, past you, or inward.",
      "Look at the hands before the face. Artists often put as much character in the hands as in the expression.",
    ],
  },
  {
    pattern: /colour|color|palette|hue|pigment|prussian blue|red|blue|green|gold/i,
    templates: [
      "Notice the colours first. Before you read the label, just take in the palette — it tells you something about the mood, the era, and the materials available.",
      "Look at the colour contrasts. Where two colours meet, the artist made a deliberate choice. Follow those boundaries across the surface.",
      "See the dominant colour? Now find its opposite somewhere in the composition. That tension between colours holds the whole structure together.",
    ],
  },
  {
    pattern: /composition|balance|symmetry|asymmetry|arrangi/i,
    templates: [
      "Step back far enough to take in the whole composition. Notice what's in the centre and what's pushed to the edges — that arrangement tells a story.",
      "Look at the balance. Is it symmetrical or does one side carry more visual weight? That's a compositional choice, and it changes how you read the image.",
    ],
  },
  {
    pattern: /texture|brushstroke|surface|rough|smooth|polish|impasto/i,
    templates: [
      "Look at the surface texture. From a distance, you see the image; up close, you see the hand that made it. That shift is one of the pleasures of seeing the real thing.",
      "Notice the texture — the way the surface catches light tells you about the process. Rough surfaces were often deliberate, not careless.",
    ],
  },
  {
    pattern: /scale|monumental|enormous|tiny|miniature|size|feet tall|foot/i,
    templates: [
      "Take in the scale. Stand at the distance where the whole work fills your field of vision — that's roughly where the artist expected you to be.",
      "Notice how the scale affects you physically. Something this size changes the room — it demands a different kind of attention than something you'd hold in your hands.",
    ],
  },
  {
    pattern: /drap|cloth|fabric|wing|wind|movement|motion|dynamic|frozen|flowing/i,
    templates: [
      "Look at the sense of movement. Even though this is completely still, your eye wants to follow it — that's the energy the maker built into the form.",
      "Notice how the forms suggest motion. The way fabric falls, the way a figure leans — these are the artist's way of making something still feel alive.",
    ],
  },
  {
    pattern: /carv|relief|engrav|etch|gilt|inscription|graffiti/i,
    templates: [
      "Look at the carved details. Each mark was removed from the surface with intention. In carving, there's no adding back — every cut was a commitment.",
      "Notice the incised lines. These details reward close looking — step in and trace them with your eyes, the way a finger would.",
    ],
  },
];

const SCAFFOLDING_FALLBACK: string[] = [
  "Before you read the label, just look. Let your eye settle on whatever catches it first — that's usually where the work wants you to start.",
  "Take a moment to just observe. Notice what draws your attention before anything else — the artist designed this with that first impression in mind.",
  "Look at this the way you'd look at a view from a window — take in the whole thing before focusing on details.",
];

/**
 * Generate observational scaffolding for the surface layer.
 * Teaches the visitor where to direct their attention first.
 */
function generateObservationalScaffolding(exhibit: ExhibitData): string {
  const searchable = [
    exhibit.visualDetails,
    exhibit.description,
    exhibit.medium,
  ].filter(Boolean).join(" ");

  const match = SCAFFOLDING_TEMPLATES.find(t => t.pattern.test(searchable));
  const pool = match ? match.templates : SCAFFOLDING_FALLBACK;
  // Deterministic selection based on exhibit title + "scaffold"
  const seed = (exhibit.title + "scaffold").split("").reduce((acc, c) => acc + c.charCodeAt(0), 0);
  return pool[Math.abs(seed) % pool.length];
}

// =============================================================================
// MATERIAL REASONING BRIDGES — Connect medium to purpose in the deeper layer
// =============================================================================

/**
 * Material-reasoning bridge templates.
 * These connect the choice of medium to the work's historical purpose.
 *
 * GROUNDING RULE: All statements are general truths about the medium/period,
 * NOT specific claims about this artwork. Use "at the time", "in that era" phrasing.
 */
const MATERIAL_REASONING_BRIDGE_TEMPLATES: { pattern: RegExp; templates: string[] }[] = [
  {
    pattern: /oil on canvas|oil paint/i,
    templates: [
      "The choice of oil paint was significant — it allowed for richer colour and more subtle gradation than the tempera that came before, and it meant the artist could rework passages over time.",
      "Oil paint dries slowly, which gave artists the freedom to blend, adjust, and reconsider. What you see is the result of a process that unfolded over weeks or months.",
    ],
  },
  {
    pattern: /oil on.*panel|poplar panel|wood panel/i,
    templates: [
      "Painting on wood panel was the standard in this era. The smooth, rigid surface allowed for the kind of fine detail that canvas couldn't yet match.",
      "Wood panels were expensive and carefully prepared. The choice to paint on panel tells you this was made with deliberation and investment — not improvisation.",
    ],
  },
  {
    pattern: /marble/i,
    templates: [
      "Marble was chosen for its translucency — light enters the surface slightly before reflecting back, which is why marble figures can look almost alive. No other stone does this.",
      "The choice of marble tells you about ambition. It's hard to carve, expensive to transport, and any mistake is permanent. The material itself is a statement of confidence.",
    ],
  },
  {
    pattern: /bronze/i,
    templates: [
      "Bronze was a material of power and permanence. Casting it required foundries, skilled labour, and significant resources — which is why bronze was reserved for important commissions.",
      "The use of bronze tells you something about the patron as much as the artist. This material was expensive and durable — it was meant to last.",
    ],
  },
  {
    pattern: /sandstone|limestone|aeolian/i,
    templates: [
      "Sandstone was a practical choice — it's soft enough to carve with relative ease but durable enough to survive outdoors for millennia. The material shaped what was possible.",
      "The choice of stone connects this to its landscape. Sandstone was quarried locally, which means the raw material came from the same earth as the people who shaped it.",
    ],
  },
  {
    pattern: /steel|iron|metal|gold|silver|leather/i,
    templates: [
      "The technique of working metal at this level required a chain of specialized skills — smelting, forging, hammering, etching the surface, and finishing. Each stage involved different craftspeople and different tools.",
      "The material choice — metal — was both functional and symbolic. The craftsmanship visible on the surface was a display of wealth and identity, achieved through a process that could span months of painstaking work.",
    ],
  },
  {
    pattern: /woodblock|woodcut|print|ink and colo/i,
    templates: [
      "The technique of printmaking was revolutionary — the surface of a carved block became a reusable template. This process meant images could be reproduced and distributed widely, making art accessible beyond the wealthy.",
      "The material and method matter here: every line was carved in reverse, then the surface was inked and pressed. This technique required foresight that painting didn't — there was no room for improvisation once the block was cut.",
    ],
  },
  {
    pattern: /naxian|parian|stone|granite/i,
    templates: [
      "The choice of stone — quarried from a specific island — was itself a statement. Different quarries produced different qualities of marble, and the choice affected what was possible.",
      "Stone sculpture is about commitment. Every mark is subtractive — you can only remove material, never add it back. The result is what survived the process of elimination.",
    ],
  },
  {
    pattern: /leather|textile|gold.*leather|steel.*gold/i,
    templates: [
      "The combination of materials tells you about the maker's ambition — different skills were required for metal, leather, and textile, often from different workshops.",
      "Mixing materials at this level of craftsmanship required coordination between specialists. Each material brought its own constraints and possibilities.",
    ],
  },
];

/**
 * Generate a material-reasoning bridge for the deeper layer.
 */
function generateMaterialReasoningBridge(exhibit: ExhibitData): string | undefined {
  if (!exhibit.medium) return undefined;
  const med = exhibit.medium.toLowerCase();
  const match = MATERIAL_REASONING_BRIDGE_TEMPLATES.find(t => t.pattern.test(med));
  if (!match) return undefined;
  const seed = (exhibit.title + "matbridge").split("").reduce((acc, c) => acc + c.charCodeAt(0), 0);
  return match.templates[Math.abs(seed) % match.templates.length];
}

// =============================================================================
// CONTEXT FRAMING QUESTIONS — Invite the visitor to think about WHY
// =============================================================================

/**
 * Context-framing question templates.
 * These pose questions that connect the work's context to the visitor's experience.
 *
 * GROUNDING RULE: Questions are invitations to consider, NOT assertions.
 * They must be phrased as questions or invitations ("consider", "ask yourself").
 */
const CONTEXT_FRAMING_QUESTIONS: { pattern: RegExp; questions: string[] }[] = [
  {
    pattern: /revolution|resistance|uprising|protest|political|freedom/i,
    questions: [
      "Consider what it meant to make something like this at that moment in history — was it an act of courage, propaganda, or both?",
      "Ask yourself: why was this image powerful enough to survive while so much else was forgotten?",
    ],
  },
  {
    pattern: /sacred|divine|prayer|religion|saint|madonna|christ|temple|worship/i,
    questions: [
      "Consider: when this was made, art and faith were inseparable. How does knowing that change what you see?",
      "What would it have been like to encounter this in its original setting — not a museum, but a place of worship?",
    ],
  },
  {
    pattern: /portrait|likeness|sitter|identity|self-portrait/i,
    questions: [
      "Why do people commission portraits? Think about what this person wanted the world to remember about them.",
      "Consider the gap between how this person wanted to be seen and who they actually were. That gap tells its own story.",
    ],
  },
  {
    pattern: /war|battle|soldier|conflict|military/i,
    questions: [
      "Why do we make art about conflict? Consider whether this was made to commemorate, to protest, or to process.",
      "Ask yourself: is this a celebration of power, or a record of loss? The answer may be both.",
    ],
  },
  {
    pattern: /landscape|nature|garden|sea|mountain|river/i,
    questions: [
      "Why would someone choose to capture this particular view? Consider what this landscape meant to the people who lived in it.",
      "How did the artist decide what to include and what to leave out? The editing itself carries meaning.",
    ],
  },
  {
    pattern: /daily|everyday|domestic|kitchen|market|street|still life/i,
    questions: [
      "Why elevate the ordinary to art? Consider what it means to say: this moment is worth preserving.",
      "Ask yourself what we're losing right now that someone in the future might wish had been recorded.",
    ],
  },
  {
    pattern: /technique|innovation|experiment|new|invention|pioneer/i,
    questions: [
      "Why did the artist choose this approach when easier methods existed? Consider what they were trying to achieve that conventional techniques couldn't.",
      "What problem was this technique solving? Technical innovation in art is almost always a response to a creative need.",
    ],
  },
];

const CONTEXT_FRAMING_FALLBACK: string[] = [
  "Consider why this particular object ended up in a museum — what made it worth preserving while so much else was lost?",
  "Ask yourself: what would it have been like to see this when it was new, before centuries of interpretation shaped how we read it?",
  "Why does this still hold our attention? That question is worth sitting with for a moment.",
];

/**
 * Generate a context-framing question for the deeper layer.
 */
function generateContextFramingQuestion(exhibit: ExhibitData): string {
  const searchable = [
    exhibit.description,
    exhibit.significance,
    exhibit.visualDetails,
  ].filter(Boolean).join(" ");

  const match = CONTEXT_FRAMING_QUESTIONS.find(t => t.pattern.test(searchable));
  const pool = match ? match.questions : CONTEXT_FRAMING_FALLBACK;
  const seed = (exhibit.title + "ctxq").split("").reduce((acc, c) => acc + c.charCodeAt(0), 0);
  return pool[Math.abs(seed) % pool.length];
}

/**
 * Generate meaning layers for a stop
 *
 * Layer 1 (Surface): What it is + observational scaffolding (how to look)
 * Layer 2 (Deeper): Why it exists — material reasoning + context framing
 * Layer 3 (Human): What it reveals about people — question-led engagement
 */
export function generateMeaningLayers(
  exhibit: ExhibitData,
  phase: NarrativePhase,
  vividDetail: string,
  humanConnection: string,
  language: Language,
  modeDefault?: TourModeConfig["defaultLayerRecommendation"],
): MeaningLayers {
  // ==========================================================================
  // LAYER 1: SURFACE - What it is + observational scaffolding
  // Teaches the visitor HOW to look, not just WHAT they're seeing.
  // ==========================================================================
  let surfaceText = "";

  // --- Identification sentence ---
  // Use varied openings to prevent "This is..." repetition across stops.
  // The phase and object type determine the template pool.
  // Seed from title + medium + date for maximum variety across stops
  const identSeed = (exhibit.title + (exhibit.medium || "") + (exhibit.date || ""))
    .split("").reduce((acc, c) => acc + c.charCodeAt(0), 0);
  
  if (exhibit.artist && exhibit.date) {
    const templates = [
      `This is ${exhibit.title}, created by ${exhibit.artist} around ${exhibit.date}.`,
      `${exhibit.artist} made this — ${exhibit.title} — around ${exhibit.date}.`,
      `You're looking at ${exhibit.title}. ${exhibit.artist} created it around ${exhibit.date}.`,
      `Meet ${exhibit.title}, by ${exhibit.artist}, dating to around ${exhibit.date}.`,
      `Here's ${exhibit.title}. It was made by ${exhibit.artist} around ${exhibit.date}.`,
    ];
    surfaceText = templates[Math.abs(identSeed) % templates.length];
  } else if (exhibit.artist) {
    const templates = [
      `This is ${exhibit.title} by ${exhibit.artist}.`,
      `You're looking at ${exhibit.title}, the work of ${exhibit.artist}.`,
      `Here's ${exhibit.title}. ${exhibit.artist} made this.`,
    ];
    surfaceText = templates[Math.abs(identSeed) % templates.length];
  } else if (exhibit.date) {
    // Handle "ca." dates — use the full date when the template already says "around"
    const hasCa = /^ca\./i.test(exhibit.date);
    const cleanDate = hasCa ? exhibit.date.replace(/^ca\.\s*/i, "").trim() : exhibit.date;
    const templates = [
      `This is ${exhibit.title}, dating to around ${cleanDate}.`,
      `You're looking at ${exhibit.title}, from around ${cleanDate}.`,
      `Here's ${exhibit.title}. It dates to roughly ${cleanDate}.`,
      `This is ${exhibit.title} — going back to about ${cleanDate}.`,
    ];
    surfaceText = templates[Math.abs(identSeed) % templates.length];
  } else {
    surfaceText = `This is ${exhibit.title}.`;
  }

  // --- Material sentence: connect medium to observation ---
  if (exhibit.medium && exhibit.medium.length < 50) {
    const med = exhibit.medium.toLowerCase();
    const materialObservation = generateMaterialObservation(med, exhibit);
    surfaceText += ` ${materialObservation}`;
  }

  // --- Observational scaffolding: teach the visitor where to look first ---
  const scaffolding = generateObservationalScaffolding(exhibit);
  if (scaffolding) {
    surfaceText += ` ${scaffolding}`;
  }

  const surfaceDuration = Math.round(surfaceText.split(/\s+/).length / 2.5); // ~150 wpm
  
  // ==========================================================================
  // LAYER 2: DEEPER - Why it exists + material reasoning + context framing
  // Connects form, material, and context to deepen understanding.
  // ==========================================================================
  let deeperText: string | undefined;
  let deeperDuration = 0;

  // Extract historical/cultural context from description or significance
  const contextSource = exhibit.significance || exhibit.description || "";

  if (contextSource.length > 50) {
    // Extract 1-3 sentences of context
    const sentences = contextSource.split(/[.!?]+/).filter(s => s.trim().length > 20);
    const contextSentences = sentences.slice(0, 2).map(s => s.trim());

    if (contextSentences.length > 0) {
      deeperText = contextSentences.join(". ") + ".";

      // Add cultural context if available
      if (exhibit.culture && !deeperText.toLowerCase().includes(exhibit.culture.toLowerCase())) {
        deeperText = `In ${exhibit.culture}, ` + deeperText.charAt(0).toLowerCase() + deeperText.slice(1);
      }

      // Add period context if available — vary the phrasing to avoid
      // "This was during the [period]" repeating at every stop.
      if (exhibit.period && !deeperText.toLowerCase().includes(exhibit.period.toLowerCase())) {
        const periodSeed = exhibit.title.length + (exhibit.period?.length || 0);
        const periodPhrases = [
          `This was during the ${exhibit.period}.`,
          `It comes from the ${exhibit.period}.`,
          `The ${exhibit.period} shaped everything about this.`,
          `We're in the ${exhibit.period} here.`,
          `Context matters: this is ${exhibit.period}.`,
        ];
        deeperText += ` ${periodPhrases[Math.abs(periodSeed) % periodPhrases.length]}`;
      }

      // Add material-reasoning bridge: connect medium to the work's purpose
      const materialBridge = generateMaterialReasoningBridge(exhibit);
      if (materialBridge) {
        deeperText += ` ${materialBridge}`;
      }

      // Add context-framing question: invite the visitor to consider WHY
      const contextQuestion = generateContextFramingQuestion(exhibit);
      if (contextQuestion) {
        deeperText += ` ${contextQuestion}`;
      }

      deeperDuration = Math.round(deeperText.split(/\s+/).length / 2.5);
    }
  }

  // Get offer phrase for layer 2
  const offerPhrases = DEEPER_LAYER_OFFER_PHRASES[language] || DEEPER_LAYER_OFFER_PHRASES.en;
  const offerPhrase = offerPhrases[Math.floor(Math.random() * offerPhrases.length)];

  // ==========================================================================
  // LAYER 3: HUMAN - What it reveals about people (question-led engagement)
  // Uses questions to invite the visitor into deeper thinking, not just
  // declarative statements.
  // ==========================================================================
  let humanText = humanConnection;

  // Enhance with question-led engagement framings
  const questionFramings = [
    "What does this tell us about ourselves? Consider: ",
    "Ask yourself — why does this still resonate? ",
    "Here's the question this raises: ",
    "Why does something made so long ago still feel relevant? Because ",
    "What would you have done in their place? Think about it: ",
    "Imagine being the first person to see this. What would you feel? ",
  ];

  const declarativeFramings = [
    "This tells us something about all of us: ",
    "What connects this to us today: ",
    "The human story here is: ",
  ];

  // Only add framing if humanConnection doesn't already have one
  const hasFraming = /this (tells|reveals|shows|is about)|ask yourself|imagine|consider|what would/i.test(humanConnection);
  if (!hasFraming && humanConnection.length > 20) {
    // Alternate between question-led and declarative framings
    // Use question-led more often (2:1 ratio) to boost engagement
    const titleSeed = exhibit.title.split("").reduce((acc, c) => acc + c.charCodeAt(0), 0);
    const useQuestion = (titleSeed % 3) !== 0; // ~67% question-led
    const pool = useQuestion ? questionFramings : declarativeFramings;
    const framing = pool[Math.abs(titleSeed) % pool.length];
    humanText = framing + humanConnection.charAt(0).toLowerCase() + humanConnection.slice(1);
  }

  const humanDuration = Math.round(humanText.split(/\s+/).length / 2.5);
  
  // ==========================================================================
  // DETERMINE RECOMMENDATION
  // Respect the optional modeDefault override so the planner can inject the
  // tour-mode preference without threading the config through every call.
  // ==========================================================================
  let recommendation: MeaningLayers["recommendation"] = "surface-human";
  
  // Recommend all layers for climax and if deeper content is rich
  if (phase === "climax" && deeperText && deeperText.length > 100) {
    recommendation = "all-layers";
  }
  // Recommend surface-only for orientation (keep it light)
  else if (phase === "orientation") {
    recommendation = "surface-human";
  }
  // If there's no deeper content, just surface + human
  else if (!deeperText) {
    recommendation = "surface-human";
  }
  
  // Mode-level override: the planner passes this at call-time.
  // "all-layers" mode default upgrades recommendations when deeper content
  // exists; "surface-only" mode default downgrades from all-layers.
  if (modeDefault === "all-layers" && deeperText) {
    recommendation = "all-layers";
  } else if (modeDefault === "surface-only") {
    recommendation = "surface-human"; // never skip human layer
  }
  
  return {
    surface: {
      text: surfaceText,
      durationSec: surfaceDuration,
    },
    deeper: deeperText ? {
      text: deeperText,
      durationSec: deeperDuration,
      offerPhrase,
    } : undefined,
    human: {
      text: humanText,
      durationSec: humanDuration,
    },
    defaultLayers: recommendation === "all-layers" ? [1, 2, 3] : [1, 3],
    recommendation,
  };
}

// =============================================================================
// ENVIRONMENT AWARENESS
// =============================================================================

/**
 * Environment acknowledgement phrases by condition
 */
const ENVIRONMENT_PHRASES: FullLanguageRecord<{
  crowded: string[];
  quiet: string[];
  noisy: string[];
  dim: string[];
  bright: string[];
  tired: string[];
  rushed: string[];
  lightingNote: string[];
}> = langRecord({
  en: {
    crowded: [
      "It's a bit busy here, so let's focus on one key detail.",
      "Lots of people around this one — must be worth the crowd.",
      "It's crowded, but there's a reason everyone's here.",
      "Don't worry about the crowd. Just focus on this...",
    ],
    quiet: [
      "It's nice and quiet here. Let's take our time.",
      "We have this space to ourselves for a moment.",
      "The quiet here is part of the experience.",
    ],
    noisy: [
      "It's a bit noisy, but try to tune it out...",
      "I know it's loud in here. Just focus on what I'm showing you.",
      "Let's block out the noise and look closely...",
    ],
    dim: [
      "The lighting is low here — deliberately so.",
      "They keep it dim to protect the piece. Look carefully.",
      "Your eyes will adjust. The darkness is intentional.",
    ],
    bright: [
      "The light here is beautiful on this piece.",
      "Notice how the light catches it from this angle.",
      "They've lit this one perfectly.",
    ],
    tired: [
      "Let's take a lighter stop here. You've earned it.",
      "I can tell we've been walking a while. This one's quick.",
      "Let's rest our minds for a moment before the next big one.",
      "This is a gentler stop. Take a breath.",
    ],
    rushed: [
      "We're a bit pressed for time, so I'll keep this brief.",
      "Quick stop here — but it's worth seeing.",
      "Let me give you the essentials on this one.",
    ],
    lightingNote: [
      "This piece changes depending on where you stand.",
      "Move a little to the left — the light hits it differently.",
      "The way they've lit this... watch how it shifts as you move.",
    ],
  },
  es: {
    crowded: [
      "Hay bastante gente aquí, así que enfoquémonos en un detalle clave.",
      "Mucha gente alrededor — debe valer la pena.",
    ],
    quiet: [
      "Está tranquilo aquí. Tomemos nuestro tiempo.",
      "Tenemos este espacio para nosotros por un momento.",
    ],
    noisy: [
      "Está un poco ruidoso, pero intenta ignorarlo...",
      "Sé que está ruidoso. Solo enfócate en lo que te muestro.",
    ],
    dim: [
      "La iluminación es baja aquí — a propósito.",
      "Lo mantienen oscuro para proteger la pieza.",
    ],
    bright: [
      "La luz aquí es hermosa en esta pieza.",
      "Nota cómo la luz la atrapa desde este ángulo.",
    ],
    tired: [
      "Tomemos una parada más ligera aquí. Te lo has ganado.",
      "Esta es una parada más suave. Respira.",
    ],
    rushed: [
      "Estamos un poco apurados, así que seré breve.",
      "Parada rápida aquí — pero vale la pena verla.",
    ],
    lightingNote: [
      "Esta pieza cambia según dónde te pares.",
      "Muévete un poco — la luz la golpea diferente.",
    ],
  },
  he: {
    crowded: [
      "יש פה קצת עומס, אז בואו נתמקד בפרט אחד מרכזי.",
      "הרבה אנשים סביב זה — כנראה שווה את ההמתנה.",
    ],
    quiet: [
      "שקט ונעים כאן. בואו ניקח את הזמן שלנו.",
      "יש לנו את המקום לעצמנו לרגע.",
    ],
    noisy: [
      "קצת רועש כאן, אבל נסה להתעלם...",
      "אני יודע שרועש. פשוט התמקד במה שאני מראה לך.",
    ],
    dim: [
      "התאורה נמוכה כאן — בכוונה.",
      "הם שומרים על חושך כדי להגן על היצירה.",
    ],
    bright: [
      "האור כאן יפהפה על היצירה הזו.",
      "שים לב איך האור תופס אותה מזווית זו.",
    ],
    tired: [
      "בואו ניקח תחנה קלה יותר. מגיע לך.",
      "זו תחנה עדינה יותר. קח נשימה.",
    ],
    rushed: [
      "אנחנו קצת לחוצים בזמן, אז אהיה קצר.",
      "תחנה מהירה כאן — אבל שווה לראות.",
    ],
    lightingNote: [
      "היצירה הזו משתנה בהתאם למקום שאתה עומד בו.",
      "זוז קצת — האור פוגע בה אחרת.",
    ],
  },
});

/**
 * Estimate environment signals based on stop position and time
 * Uses defaults if sensors are unavailable
 */
export function estimateEnvironment(
  stopIndex: number,
  totalStops: number,
  phase: NarrativePhase
): EnvironmentSignals {
  // Estimate fatigue based on position in tour
  let fatigueLevel: EnvironmentSignals["fatigueLevel"] = "fresh";
  const progress = stopIndex / totalStops;
  
  if (progress < 0.2) {
    fatigueLevel = "fresh";
  } else if (progress < 0.4) {
    fatigueLevel = "engaged";
  } else if (progress < 0.7) {
    fatigueLevel = "tiring";
  } else if (progress < 0.9) {
    fatigueLevel = "tired";
  } else {
    fatigueLevel = "exhausted";
  }
  
  // Default environment (can be updated by sensors later)
  return {
    crowdLevel: "moderate",  // Default assumption
    noiseLevel: "quiet",     // Museums are usually quiet
    lighting: "normal",      // Default
    fatigueLevel,
    timePressure: "normal",
    signalSource: "estimate",
  };
}

/**
 * Generate environment adjustments based on signals
 */
export function generateEnvironmentAdjustments(
  environment: EnvironmentSignals,
  phase: NarrativePhase,
  language: Language
): EnvironmentAdjustments {
  const phrases = ENVIRONMENT_PHRASES[language] || ENVIRONMENT_PHRASES.en;
  const adjustments: EnvironmentAdjustments = {
    durationMultiplier: 1.0,
    shortenNarration: false,
    skipDeeperLayer: false,
    suggestBreak: false,
  };
  
  // Crowd adjustments
  if (environment.crowdLevel === "crowded" || environment.crowdLevel === "packed") {
    adjustments.acknowledgement = getRandomPhrase(phrases.crowded);
    adjustments.focusRecommendation = "single-detail";
    adjustments.shortenNarration = true;
    adjustments.durationMultiplier = 0.8;
  } else if (environment.crowdLevel === "empty" || environment.crowdLevel === "quiet") {
    // Sometimes mention the quiet (not always)
    if (Math.random() > 0.7) {
      adjustments.acknowledgement = getRandomPhrase(phrases.quiet);
    }
    adjustments.durationMultiplier = 1.2; // More time when quiet
  }
  
  // Noise adjustments (only if not already acknowledging crowds)
  if (!adjustments.acknowledgement && environment.noiseLevel === "noisy") {
    adjustments.acknowledgement = getRandomPhrase(phrases.noisy);
    adjustments.shortenNarration = true;
  }
  
  // Lighting acknowledgement
  if (!adjustments.acknowledgement && environment.lighting === "dim") {
    adjustments.acknowledgement = getRandomPhrase(phrases.dim);
  } else if (!adjustments.acknowledgement && environment.lighting === "dramatic") {
    // Sometimes mention dramatic lighting
    if (Math.random() > 0.6) {
      adjustments.acknowledgement = getRandomPhrase(phrases.lightingNote);
    }
  }
  
  // Fatigue adjustments
  if (environment.fatigueLevel === "tired" || environment.fatigueLevel === "exhausted") {
    if (!adjustments.acknowledgement) {
      adjustments.acknowledgement = getRandomPhrase(phrases.tired);
    }
    adjustments.shortenNarration = true;
    adjustments.skipDeeperLayer = true;
    adjustments.durationMultiplier = Math.min(adjustments.durationMultiplier, 0.7);
    
    // Suggest break at exhaustion (except during climax)
    if (environment.fatigueLevel === "exhausted" && phase !== "climax") {
      adjustments.suggestBreak = true;
    }
  }
  
  // Time pressure adjustments
  if (environment.timePressure === "rushed" || environment.timePressure === "urgent") {
    if (!adjustments.acknowledgement) {
      adjustments.acknowledgement = getRandomPhrase(phrases.rushed);
    }
    adjustments.shortenNarration = true;
    adjustments.skipDeeperLayer = true;
    adjustments.durationMultiplier = environment.timePressure === "urgent" ? 0.5 : 0.7;
  }
  
  return adjustments;
}

// =============================================================================
// CURATOR INSIGHTS (INSIDER KNOWLEDGE)
// =============================================================================

/**
 * Curator insight lead-in phrases by type.
 * These signal to the visitor that they're getting privileged access.
 */
const CURATOR_INSIGHT_LEADS: FullLanguageRecord<Record<CuratorInsight["type"], string[]>> = langRecord({
  en: {
    debate: [
      "Curators still debate this...",
      "There's disagreement among scholars about...",
      "Not everyone agrees on this, but...",
      "The experts are still arguing over...",
      "Here's something the placard won't tell you...",
    ],
    display: [
      "This wasn't always displayed like this...",
      "They used to show this differently...",
      "The way this is hung has a story...",
      "This display decision was controversial...",
      "There's a reason it's positioned this way now...",
    ],
    placement: [
      "There's a reason this is placed here...",
      "This position in the gallery isn't random...",
      "Notice what they put next to it...",
      "The curators wanted you to see this after...",
      "The placement tells you something...",
    ],
    acquisition: [
      "The story of how this got here...",
      "The museum almost didn't get this...",
      "Getting this piece was complicated...",
      "There's drama behind this acquisition...",
      "This arrived here under unusual circumstances...",
    ],
    restoration: [
      "This has been restored, and not everyone was happy about it...",
      "Look closely — this was once in pieces...",
      "The restoration revealed something unexpected...",
      "We almost lost this, but...",
      "What you see now isn't what they saw 50 years ago...",
    ],
    hidden: [
      "Most visitors walk right past this detail...",
      "Here's what the crowds miss...",
      "Almost nobody notices this, but...",
      "If you look very closely, you'll see...",
      "There's a secret hidden in plain sight...",
    ],
  },
  es: {
    debate: [
      "Los curadores todavía debaten esto...",
      "No todos están de acuerdo en esto, pero...",
      "Aquí hay algo que el cartel no te dirá...",
    ],
    display: [
      "Esto no siempre se exhibió así...",
      "Solían mostrar esto de manera diferente...",
      "La forma en que está colgado tiene una historia...",
    ],
    placement: [
      "Hay una razón por la que esto está aquí...",
      "Esta posición en la galería no es aleatoria...",
      "Nota lo que pusieron al lado...",
    ],
    acquisition: [
      "La historia de cómo esto llegó aquí...",
      "El museo casi no obtiene esto...",
      "Hay drama detrás de esta adquisición...",
    ],
    restoration: [
      "Esto ha sido restaurado, y no todos estuvieron contentos...",
      "Mira de cerca — esto una vez estuvo en pedazos...",
      "La restauración reveló algo inesperado...",
    ],
    hidden: [
      "La mayoría de los visitantes pasan de largo este detalle...",
      "Aquí está lo que las multitudes se pierden...",
      "Casi nadie nota esto, pero...",
    ],
  },
  he: {
    debate: [
      "האוצרים עדיין מתווכחים על זה...",
      "לא כולם מסכימים על זה, אבל...",
      "הנה משהו שהשלט לא יגיד לך...",
    ],
    display: [
      "זה לא תמיד הוצג ככה...",
      "הם היו מראים את זה אחרת...",
      "לאופן התצוגה יש סיפור...",
    ],
    placement: [
      "יש סיבה שזה ממוקם כאן...",
      "המיקום הזה בגלריה לא מקרי...",
      "שים לב מה שמו לידו...",
    ],
    acquisition: [
      "הסיפור של איך זה הגיע לכאן...",
      "המוזיאון כמעט לא קיבל את זה...",
      "יש דרמה מאחורי הרכישה הזו...",
    ],
    restoration: [
      "זה שוחזר, ולא כולם היו מרוצים...",
      "תסתכל מקרוב — זה פעם היה בחתיכות...",
      "השחזור חשף משהו בלתי צפוי...",
    ],
    hidden: [
      "רוב המבקרים עוברים ליד הפרט הזה...",
      "הנה מה שההמונים מפספסים...",
      "כמעט אף אחד לא שם לב לזה, אבל...",
    ],
  },
});

/**
 * Interpretation labels for non-grounded insights
 */
const INTERPRETATION_LABELS: FullLanguageRecord<string[]> = langRecord({
  en: [
    "At least, that's one interpretation.",
    "Of course, we can't know for certain.",
    "This is my reading of it, anyway.",
    "Scholars have different views on this.",
  ],
  es: [
    "Al menos, esa es una interpretación.",
    "Por supuesto, no podemos saberlo con certeza.",
    "Esta es mi lectura, de todos modos.",
  ],
  he: [
    "לפחות, זו פרשנות אחת.",
    "כמובן, אנחנו לא יכולים לדעת בוודאות.",
    "זו הקריאה שלי לזה, בכל מקרה.",
  ],
});

/**
 * Determine if this stop should have a curator insight.
 * 
 * RULES:
 * - Only 1-2 insights per tour (RARE)
 * - Only on high-quality stops (climax or high confidence)
 * - Must have enough content to generate insight
 * - Random chance to prevent predictability
 */
export function shouldHaveCuratorInsight(
  stopIndex: number,
  totalStops: number,
  phase: NarrativePhase,
  exhibit: ExhibitData,
  insightsAlreadyAssigned: number,
  maxInsights: number = 2,
  chanceDelta: number = 0,
): boolean {
  // Maximum insights per tour (mode-configurable)
  if (insightsAlreadyAssigned >= maxInsights) return false;
  
  // Must be past orientation phase (not too early)
  if (phase === "orientation") return false;
  
  // Higher chance for climax stops
  const isClimax = phase === "climax";
  
  // Higher chance for high-confidence exhibits with rich content
  const hasRichContent = (exhibit.significance && exhibit.significance.length > 100) ||
                         (exhibit.description && exhibit.description.length > 200);
  
  // Base chance + mode delta
  let chance = 0.15 + chanceDelta;
  
  if (isClimax) chance += 0.25;
  if (hasRichContent) chance += 0.15;
  if (exhibit.confidence >= 0.8) chance += 0.1;
  
  // Position-based: prefer middle-to-late stops
  const position = stopIndex / totalStops;
  if (position > 0.4 && position < 0.8) chance += 0.1;
  
  return Math.random() < Math.max(0, chance);
}

/**
 * Determine insight type based on exhibit content
 */
export function determineInsightType(exhibit: ExhibitData): CuratorInsight["type"] {
  const text = [exhibit.description, exhibit.significance].filter(Boolean).join(" ").toLowerCase();
  
  // Check for content that suggests specific types
  if (text.includes("debate") || text.includes("controversy") || text.includes("disagree")) {
    return "debate";
  }
  if (text.includes("restored") || text.includes("conservation") || text.includes("damaged")) {
    return "restoration";
  }
  if (text.includes("acquired") || text.includes("donated") || text.includes("purchased")) {
    return "acquisition";
  }
  if (text.includes("display") || text.includes("exhibition") || text.includes("hung")) {
    return "display";
  }
  if (text.includes("detail") || text.includes("hidden") || text.includes("notice")) {
    return "hidden";
  }
  
  // Default to hidden (most universally applicable)
  const types: CuratorInsight["type"][] = ["hidden", "placement", "debate"];
  return types[Math.floor(Math.random() * types.length)];
}

/**
 * Generate a curator insight for a stop
 */
export function generateCuratorInsight(
  exhibit: ExhibitData,
  language: Language
): CuratorInsight | undefined {
  const insightType = determineInsightType(exhibit);
  
  // Get lead-in phrases
  const leadIns = CURATOR_INSIGHT_LEADS[language]?.[insightType] || CURATOR_INSIGHT_LEADS.en[insightType];
  const leadIn = leadIns[Math.floor(Math.random() * leadIns.length)];
  
  // Generate content based on type and exhibit
  let content = "";
  let isGrounded = false;
  let source: string | undefined;
  
  // Try to extract content from exhibit data
  const significanceText = exhibit.significance || "";
  const descriptionText = exhibit.description || "";
  
  switch (insightType) {
    case "debate":
      content = significanceText.includes("debate") || significanceText.includes("controversy")
        ? extractSentenceContaining(significanceText, ["debate", "controversy", "disagree"]) || 
          "the true meaning of this piece is still contested."
        : "there's more to this than the label suggests.";
      isGrounded = significanceText.length > 50;
      break;
      
    case "restoration":
      content = significanceText.includes("restored") || descriptionText.includes("conservation")
        ? extractSentenceContaining(significanceText + " " + descriptionText, ["restored", "conservation", "damaged"]) ||
          "this piece has been through a lot to look like this today."
        : "what you're seeing has been carefully preserved and sometimes altered.";
      isGrounded = significanceText.includes("restored") || descriptionText.includes("conservation");
      break;
      
    case "hidden":
      content = exhibit.visualDetails 
        ? `Look at ${extractFirstDetail(exhibit.visualDetails)}. Most people miss it entirely.`
        : "there's a detail here that rewards a closer look.";
      isGrounded = !!exhibit.visualDetails;
      break;
      
    case "placement":
      content = exhibit.department
        ? `The curators placed this in ${exhibit.department} for a reason. Think about what came before and after.`
        : "the position of this piece in the gallery tells a story.";
      isGrounded = false;
      break;
      
    case "acquisition":
      content = significanceText.includes("acquired") || significanceText.includes("donated")
        ? extractSentenceContaining(significanceText, ["acquired", "donated", "purchased", "gift"]) ||
          "the journey of this piece to the museum is a story in itself."
        : "getting this piece here wasn't straightforward.";
      isGrounded = significanceText.includes("acquired") || significanceText.includes("donated");
      break;
      
    case "display":
      content = "the way you see this now is a curatorial choice. It hasn't always been this way.";
      isGrounded = false;
      break;
  }
  
  // Add interpretation label if not grounded
  let interpretationLabel: string | undefined;
  if (!isGrounded) {
    const labels = INTERPRETATION_LABELS[language] || INTERPRETATION_LABELS.en;
    interpretationLabel = labels[Math.floor(Math.random() * labels.length)];
  }
  
  // Add source if grounded
  if (isGrounded && exhibit.sourceUrl) {
    source = exhibit.sourceUrl;
  }
  
  return {
    type: insightType,
    content,
    leadIn,
    isGrounded,
    source,
    interpretationLabel,
  };
}

/**
 * Extract a sentence containing any of the given keywords
 */
export function extractSentenceContaining(text: string, keywords: string[]): string | undefined {
  const sentences = text.split(/[.!?]+/).filter(s => s.trim().length > 20);
  for (const sentence of sentences) {
    const lower = sentence.toLowerCase();
    if (keywords.some(kw => lower.includes(kw))) {
      return sentence.trim();
    }
  }
  return undefined;
}

/**
 * Extract the first visual detail
 */
export function extractFirstDetail(visualDetails: string): string {
  const details = visualDetails.split(/[,;.]/).filter(d => d.trim().length > 10);
  return details[0]?.trim().toLowerCase() || "the subtle details";
}

// =============================================================================
// ADAPTIVE CLOSING LOOPS
// =============================================================================

/**
 * Closing loop templates for summarizing what's emerging
 */
const CLOSING_LOOP_TEMPLATES: FullLanguageRecord<{
  summary: string[];
  reframe: string[];
  lookAhead: string[];
}> = langRecord({
  en: {
    summary: [
      "So far, we've seen {count} pieces that all share something: {thread}.",
      "What's emerging here is a pattern: {thread}.",
      "Notice what connects these pieces: {thread}.",
      "Step back for a moment. What we're really looking at is {thread}.",
      "These aren't random stops. They all touch on {thread}.",
    ],
    reframe: [
      "But it's not just about {oldFrame}. It's really about {newFrame}.",
      "The theme I started with was {oldFrame}. Now I'm thinking it's more about {newFrame}.",
      "What started as {oldFrame} is becoming something deeper: {newFrame}.",
      "I thought I'd show you {oldFrame}. But you're showing me it's about {newFrame}.",
    ],
    lookAhead: [
      "The next piece changes everything.",
      "What's coming next will surprise you.",
      "Hold that thought. Something's coming that will connect it.",
      "We're building to something. Stay with me.",
      "The best is still ahead.",
    ],
  },
  es: {
    summary: [
      "Hasta ahora, hemos visto {count} piezas que comparten algo: {thread}.",
      "Lo que está surgiendo es un patrón: {thread}.",
      "Nota lo que conecta estas piezas: {thread}.",
    ],
    reframe: [
      "Pero no se trata solo de {oldFrame}. Realmente se trata de {newFrame}.",
      "El tema con el que empecé era {oldFrame}. Ahora pienso que es más sobre {newFrame}.",
    ],
    lookAhead: [
      "La siguiente pieza cambia todo.",
      "Lo que viene te sorprenderá.",
      "Estamos construyendo hacia algo. Quédate conmigo.",
    ],
  },
  he: {
    summary: [
      "עד כה, ראינו {count} יצירות שמשתפות משהו: {thread}.",
      "מה שמתגלה כאן הוא דפוס: {thread}.",
      "שים לב למה שמחבר את היצירות האלה: {thread}.",
    ],
    reframe: [
      "אבל זה לא רק על {oldFrame}. זה באמת על {newFrame}.",
      "הנושא שהתחלתי איתו היה {oldFrame}. עכשיו אני חושב שזה יותר על {newFrame}.",
    ],
    lookAhead: [
      "היצירה הבאה משנה הכל.",
      "מה שמגיע יפתיע אותך.",
      "אנחנו בונים למשהו. הישאר איתי.",
    ],
  },
});

/**
 * Curiosity style phrases for personalized reflections
 */
export const CURIOSITY_STYLE_PHRASES: FullLanguageRecord<Record<EngagementSignals["curiosityStyle"], string[]>> = langRecord({
  en: {
    explorer: [
      "You wanted to see everything — and you really did.",
      "Your curiosity took you everywhere today.",
      "You covered more ground than most — and noticed more too.",
    ],
    contemplative: [
      "You took your time. That's rare, and it shows.",
      "You let the pieces speak to you. Not everyone does that.",
      "You lingered where others rushed. That's how you see what matters.",
    ],
    efficient: [
      "You knew what you wanted and went for it.",
      "You were focused today. That's a skill.",
      "You didn't waste time — and you still saw what mattered.",
    ],
    questioner: [
      "You asked questions. That means you were really thinking.",
      "Your questions showed you were engaging deeply.",
      "The questions you asked — those are the right ones.",
    ],
    unknown: [
      "Everyone experiences art differently. Today was your way.",
      "Your path through this museum was uniquely yours.",
      "However you experienced this — it was the right way for you.",
    ],
  },
  es: {
    explorer: ["Querías verlo todo. Me encanta eso."],
    contemplative: ["Te tomaste tu tiempo. Eso es raro, y se nota."],
    efficient: ["Sabías lo que querías y fuiste por ello."],
    questioner: ["Hiciste preguntas. Eso significa que realmente estabas pensando."],
    unknown: ["Cada uno experimenta el arte de manera diferente."],
  },
  he: {
    explorer: ["רצית לראות הכל. אני אוהב את זה."],
    contemplative: ["לקחת את הזמן. זה נדיר, וזה ניכר."],
    efficient: ["ידעת מה אתה רוצה והלכת על זה."],
    questioner: ["שאלת שאלות. זה אומר שבאמת חשבת."],
    unknown: ["כל אחד חווה אמנות אחרת."],
  },
});

/**
 * Journey acknowledgement phrases
 */
export const JOURNEY_ACKNOWLEDGEMENT_PHRASES: FullLanguageRecord<string[]> = langRecord({
  en: [
    "Of everything we saw today, you spent the most time with {piece}. I noticed.",
    "You lingered at {piece}. There's a reason for that.",
    "Something about {piece} caught you. I could tell.",
    "The way you looked at {piece} — that was your moment today.",
  ],
  es: [
    "De todo lo que vimos hoy, pasaste más tiempo con {piece}. Lo noté.",
    "Te quedaste en {piece}. Hay una razón para eso.",
  ],
  he: [
    "מכל מה שראינו היום, בילית הכי הרבה זמן עם {piece}. שמתי לב.",
    "התעכבת ב-{piece}. יש סיבה לזה.",
  ],
});

/**
 * Determine if this stop should have a closing loop
 * (every 2-3 stops after the first couple)
 */
export function shouldHaveClosingLoop(
  stopIndex: number,
  totalStops: number,
  phase: NarrativePhase
): boolean {
  // A real guide doesn't pause every 3 stops to summarize. The tour IS
  // the summary. Only provide a single closing loop at the tour's
  // midpoint for longer tours (6+ stops). Shorter tours don't need one.
  if (totalStops < 6) return false;
  if (phase === "orientation") return false;
  if (stopIndex >= totalStops - 1) return false;
  
  // Single midpoint loop — only the stop closest to the halfway mark
  const midpoint = Math.floor(totalStops / 2);
  return stopIndex === midpoint;
}

// =============================================================================
// INTERACTIVE ENGAGEMENT — prompt selection and generation
// =============================================================================

/**
 * Templates for each engagement type, keyed by language.
 * Each entry provides the spoken prompt and a graceful decline phrase.
 */
const ENGAGEMENT_TEMPLATES: Record<
  EngagementType,
  Record<"en" | "he", { prompts: string[]; decline: string }>
> = {
  "go-deeper": {
    en: {
      prompts: [
        "Would you like to go deeper here?",
        "There's more to this story — shall I continue?",
        "Shall I tell you what lies beneath the surface?",
      ],
      decline: "No worries — let's keep moving.",
    },
    he: {
      prompts: [
        "רוצה לשמוע עוד על זה?",
        "יש עוד לסיפור הזה — להמשיך?",
      ],
      decline: "בסדר גמור — נמשיך הלאה.",
    },
  },
  "related-story": {
    en: {
      prompts: [
        "Would you like to hear a related story?",
        "This reminds me of something — want to hear it?",
        "There's a fascinating connection here — shall I share it?",
      ],
      decline: "That's alright — we have plenty ahead.",
    },
    he: {
      prompts: [
        "רוצה לשמוע סיפור קשור?",
        "יש כאן קשר מרתק — לספר?",
      ],
      decline: "בסדר — יש עוד הרבה לפנינו.",
    },
  },
  compare: langRecord({
    en: {
      prompts: [
        "Want to see how this connects to something we saw earlier?",
        "Remember what we saw a few stops back? There's a hidden link.",
        "This piece and an earlier one share a secret — curious?",
      ],
      decline: "No problem — let's continue our path.",
    },
    he: {
      prompts: [
        "רוצה לראות איך זה מתקשר למה שראינו קודם?",
        "יש קשר נסתר לתחנה קודמת — רוצה לשמוע?",
      ],
      decline: "בסדר — נמשיך במסלול.",
    },
  }),
  "personal-reflection": {
    en: {
      prompts: [
        "Take a moment — what does this remind you of?",
        "Before we move on, pause for a second. What do you feel here?",
        "What's the first memory that comes to mind when you look at this?",
      ],
      decline: "That's okay — some things need no words.",
    },
    he: {
      prompts: [
        "רגע — על מה זה מזכיר לך?",
        "מה אתה מרגיש כשאתה מסתכל על זה?",
      ],
      decline: "בסדר — לפעמים אין צורך במילים.",
    },
  },
};

/**
 * Determine whether this stop should carry an engagement prompt.
 *
 * Rules:
 *  - Never on the first stop (let the visitor settle in)
 *  - Never on the last stop (closing handles engagement)
 *  - Not back-to-back: at least 2 stops between prompts
 *  - Higher probability on rising/climax stops
 *  - Reduced frequency in quick mode
 */
export function shouldHaveEngagement(
  stopIndex: number,
  totalStops: number,
  phase: NarrativePhase,
  lastPromptIndex: number,
  tourMode: TourMode,
): boolean {
  // Never first or last
  if (stopIndex === 0 || stopIndex >= totalStops - 1) return false;

  // Enforce spacing
  const minGap = tourMode === "deep" ? 2 : 3;
  if (stopIndex - lastPromptIndex < minGap) return false;

  // Base probability varies by mode
  let chance: number;
  switch (tourMode) {
    case "quick":  chance = 0.25; break;
    case "deep":   chance = 0.50; break;
    default:       chance = 0.40; break;
  }

  // Phase bonus
  if (phase === "rising")  chance += 0.10;
  if (phase === "climax")  chance += 0.15;

  return Math.random() < chance;
}

/**
 * Pick the best engagement type for a given stop context.
 *
 * Selection priority:
 *  1. "go-deeper"   — when a deeper layer exists and isn't already auto-included
 *  2. "compare"     — when there's a plausible link to an earlier stop
 *  3. "related-story" — when exhibit has rich significance or artistBio
 *  4. "personal-reflection" — climax/reflection phases, or as fallback
 */
export function pickEngagementType(
  stop: { exhibit: ExhibitData; meaningLayers: MeaningLayers; phase: NarrativePhase },
  previousStops: PlannedStop[],
  autoIncludeDeeperLayers: boolean,
): EngagementType {
  // 1. Deeper layer available and not auto-included
  if (stop.meaningLayers.deeper && !autoIncludeDeeperLayers) {
    return "go-deeper";
  }

  // 2. Link to an earlier stop (shared artist, culture, or period)
  if (previousStops.length >= 2) {
    const current = stop.exhibit;
    const linked = previousStops.some(
      p =>
        (current.artist && p.exhibit.artist === current.artist) ||
        (current.culture && p.exhibit.culture === current.culture) ||
        (current.period && p.exhibit.period === current.period),
    );
    if (linked) return "compare";
  }

  // 3. Rich content → related story
  if (
    (stop.exhibit.significance && stop.exhibit.significance.length > 120) ||
    (stop.exhibit.artistBio && stop.exhibit.artistBio.length > 80)
  ) {
    return "related-story";
  }

  // 4. Reflective phases → personal reflection
  if (stop.phase === "climax" || stop.phase === "reflection") {
    return "personal-reflection";
  }

  // Fallback
  return "related-story";
}

/**
 * Generate a related-story snippet from exhibit data.
 * Draws on artistBio, significance, or cultural context.
 */
export function generateRelatedStory(exhibit: ExhibitData): string {
  if (exhibit.artistBio && exhibit.artistBio.length > 40) {
    return `Here's something most people don't know: ${exhibit.artistBio.split(/[.!?]/)[0]}.`;
  }
  if (exhibit.significance && exhibit.significance.length > 40) {
    const firstSentence = exhibit.significance.split(/[.!?]/)[0];
    return `There's an interesting side-note: ${firstSentence}.`;
  }
  if (exhibit.culture) {
    return `In ${exhibit.culture} tradition, works like this often carried hidden meanings that only initiates would understand.`;
  }
  return `There's a small, surprising detail here that changes how you see the whole piece.`;
}

/**
 * Find a comparable earlier stop for a "compare" prompt.
 */
export function findComparableStop(
  current: ExhibitData,
  previousStops: PlannedStop[],
): PlannedStop | undefined {
  return previousStops.find(
    p =>
      (current.artist && p.exhibit.artist === current.artist) ||
      (current.culture && p.exhibit.culture === current.culture) ||
      (current.period && p.exhibit.period === current.period),
  );
}

/**
 * Build an EngagementPrompt for a stop.
 */
export function buildEngagementPrompt(
  type: EngagementType,
  stop: { exhibit: ExhibitData; meaningLayers: MeaningLayers },
  previousStops: PlannedStop[],
  language: Language,
): EngagementPrompt {
  const lang = (language === "en" || language === "he") ? language : "en";
  const templates = ENGAGEMENT_TEMPLATES[type][lang];
  const promptText = templates.prompts[Math.floor(Math.random() * templates.prompts.length)];

  let acceptAction: EngagementAction;
  const declineAction: EngagementAction = { type: "continue", content: templates.decline };

  switch (type) {
    case "go-deeper":
      acceptAction = { type: "play-deeper-layer" };
      break;

    case "related-story":
      acceptAction = {
        type: "play-related-story",
        content: generateRelatedStory(stop.exhibit),
      };
      break;

    case "compare": {
      const comparable = findComparableStop(stop.exhibit, previousStops);
      if (comparable) {
        const sharedTrait = stop.exhibit.artist === comparable.exhibit.artist
          ? `the hand of ${stop.exhibit.artist}`
          : stop.exhibit.culture === comparable.exhibit.culture
            ? `the ${stop.exhibit.culture} tradition`
            : `the ${stop.exhibit.period} period`;
        acceptAction = {
          type: "redirect-to-stop",
          targetStopOrder: comparable.order,
          content: `Let's step back for a moment to ${comparable.exhibit.title}. Both pieces share ${sharedTrait}, but look how differently they express it.`,
        };
      } else {
        // Fallback to related story if no comparable found
        acceptAction = {
          type: "play-related-story",
          content: generateRelatedStory(stop.exhibit),
        };
      }
      break;
    }

    case "personal-reflection":
      acceptAction = { type: "continue" };
      break;
  }

  return { type, promptText, acceptAction, declineAction };
}

// =============================================================================

/**
 * Find the emerging thread from previous stops
 */
export function findEmergingThread(previousStops: PlannedStop[], theme: TourTheme): string {
  // Look for common elements
  const artists = previousStops.map(s => s.exhibit.artist).filter(Boolean);
  const periods = previousStops.map(s => s.exhibit.period).filter(Boolean);
  const cultures = previousStops.map(s => s.exhibit.culture).filter(Boolean);
  
  // Check for repeated artists
  const artistCounts = new Map<string, number>();
  artists.forEach(a => artistCounts.set(a!, (artistCounts.get(a!) || 0) + 1));
  const repeatedArtist = [...artistCounts.entries()].find(([_, count]) => count >= 2);
  
  if (repeatedArtist) {
    return `the vision of ${repeatedArtist[0]}`;
  }
  
  // Check for common periods
  const periodCounts = new Map<string, number>();
  periods.forEach(p => periodCounts.set(p!, (periodCounts.get(p!) || 0) + 1));
  const repeatedPeriod = [...periodCounts.entries()].find(([_, count]) => count >= 2);
  
  if (repeatedPeriod) {
    return `how ${repeatedPeriod[0]} shaped our world`;
  }
  
  // Check for common cultures
  const cultureCounts = new Map<string, number>();
  cultures.forEach(c => cultureCounts.set(c!, (cultureCounts.get(c!) || 0) + 1));
  const repeatedCulture = [...cultureCounts.entries()].find(([_, count]) => count >= 2);
  
  if (repeatedCulture) {
    return `the spirit of ${repeatedCulture[0]}`;
  }
  
  // Fall back to theme
  return theme.name.toLowerCase();
}

/**
 * Generate a theme reframe based on what's emerged
 */
export function generateThemeReframe(
  theme: TourTheme,
  previousStops: PlannedStop[],
  language: Language
): string {
  const templates = CLOSING_LOOP_TEMPLATES[language]?.reframe || CLOSING_LOOP_TEMPLATES.en.reframe;
  const template = templates[Math.floor(Math.random() * templates.length)];
  
  // Old frame is the original theme
  const oldFrame = theme.name.toLowerCase();
  
  // New frame is derived from what we've actually seen
  const humanConnections = previousStops.map(s => s.humanConnection).filter(Boolean);
  let newFrame = "what it means to be human";
  
  if (humanConnections.length > 0) {
    // Extract common themes from human connections
    const combined = humanConnections.join(" ").toLowerCase();
    if (combined.includes("love") || combined.includes("connection")) {
      newFrame = "connection and belonging";
    } else if (combined.includes("power") || combined.includes("control")) {
      newFrame = "the struggle for meaning";
    } else if (combined.includes("beauty") || combined.includes("see")) {
      newFrame = "how we see and are seen";
    } else if (combined.includes("time") || combined.includes("memory")) {
      newFrame = "time and memory";
    } else if (combined.includes("fear") || combined.includes("hope")) {
      newFrame = "fear and hope";
    }
  }
  
  return template.replace("{oldFrame}", oldFrame).replace("{newFrame}", newFrame);
}

/**
 * Generate a closing loop for a stop.
 *
 * If `isFirstTimer` is true, uses a concrete recap style that names
 * specific artworks instead of abstract thematic threads.
 */
export function generateClosingLoop(
  previousStops: PlannedStop[],
  theme: TourTheme,
  language: Language,
  isFirstTimer = false,
  isDateMode = false,
  isGroupMode = false,
  isVIMode = false,
  isAnalyticalMode = false,
  isDecolonialMode = false,
  isRelaxedMode = false,
  isIntellectualMode = false,
): ClosingLoop {
  const templates = CLOSING_LOOP_TEMPLATES[language] || CLOSING_LOOP_TEMPLATES.en;

  let emergingSummary: string;
  let themeReframe: string;
  let lookAhead: string | undefined;

  if (isIntellectualMode && language === "en") {
    // ── INTELLECTUAL RECAP ──────────────────────────────────────────────
    // Concept-stacking synthesis: name the threads, show how they connect
    const recentTitles = previousStops
      .slice(-3)
      .map(s => plannedStopTitle(s) || "that piece")
      .filter(Boolean);

    if (recentTitles.length >= 2) {
      emergingSummary = `Let me trace the conceptual thread we've been building. Through ${recentTitles.slice(0, -1).join(", ")} and ${recentTitles[recentTitles.length - 1]}, we've been testing the same idea from different angles.`;
    } else {
      emergingSummary = `Let me connect the conceptual threads we've been building.`;
    }

    themeReframe = `The deeper argument emerging across these stops is about ${findEmergingThread(previousStops, theme)}. That's not just a theme — it's a scholarly position, and what's remarkable is how consistently the objects themselves support it. The next piece is going to complicate that position.`;

    if (Math.random() > 0.4) {
      lookAhead = `What comes next should either confirm the framework we've been building — or force us to revise it. Either way, it's interesting.`;
    }
  } else if (isRelaxedMode) {
    // ── RELAXED RECAP ─────────────────────────────────────────────────────
    // Simple, clear, naming concrete objects by title. No abstract threads.
    const recentTitles = previousStops
      .slice(-3)
      .map(s => plannedStopTitle(s) || (language === "es" ? "esa pieza" : "that piece"))
      .filter(Boolean);

    if (language === "es") {
      if (recentTitles.length >= 2) {
        emergingSummary = `Déjame recordarte lo que hemos visto hasta ahora. Miramos ${recentTitles.slice(0, -1).join(", ")} y ${recentTitles[recentTitles.length - 1]}.`;
      } else {
        emergingSummary = `Déjame recordarte lo que hemos estado viendo.`;
      }
      themeReframe = `Lo que los conecta es ${findEmergingThread(previousStops, theme)}. Ese es el hilo. Sencillo.`;
      if (Math.random() > 0.4) {
        lookAhead = `La siguiente es preciosa. Creo que te va a gustar. Nos tomaremos nuestro tiempo con ella.`;
      }
    } else {
      if (recentTitles.length >= 2) {
        emergingSummary = `Let me just remind you what we've seen so far. We looked at ${recentTitles.slice(0, -1).join(", ")} and ${recentTitles[recentTitles.length - 1]}.`;
      } else {
        emergingSummary = `Let me remind you of what we've been looking at.`;
      }
      themeReframe = `The thing that connects them is ${findEmergingThread(previousStops, theme)}. That's the thread. Nice and simple.`;
      if (Math.random() > 0.4) {
        lookAhead = `The next one is worth spending time with. We'll take it at our own pace.`;
      }
    }
  } else if (isDecolonialMode && language === "en") {
    // ── DECOLONIAL RECAP ──────────────────────────────────────────────────
    // Frame the recap around whose stories were told and whose were missing
    const recentTitles = previousStops
      .slice(-3)
      .map(s => plannedStopTitle(s) || "that one")
      .filter(Boolean);

    if (recentTitles.length >= 2) {
      emergingSummary = `Let me pull together what we've been discussing — ${recentTitles.slice(0, -1).join(", ")} and ${recentTitles[recentTitles.length - 1]}. Each of these objects arrived here through a specific history, and we've tried to name those histories plainly.`;
    } else {
      emergingSummary = `Let me connect the threads of what we've been discussing — the objects, their origins, and the questions they raise.`;
    }

    themeReframe = `The pattern we've been tracing is about ${findEmergingThread(previousStops, theme)} — but underneath that is a deeper question: who gets to tell these stories, and what gets left out when institutions do the telling? The remaining pieces should sharpen that question.`;

    if (Math.random() > 0.5) {
      lookAhead = `The next object has a particularly revealing provenance history. Let's see what it tells us about how museums acquire things.`;
    }
  } else if (isAnalyticalMode && language === "en") {
    // ── ANALYTICAL RECAP ─────────────────────────────────────────────────
    // Evidence-based summary: what was established, what remains uncertain
    const recentTitles = previousStops
      .slice(-3)
      .map(s => plannedStopTitle(s) || "that one")
      .filter(Boolean);

    if (recentTitles.length >= 2) {
      emergingSummary = `Quick summary of what we've established so far: ${recentTitles.slice(0, -1).join(", ")} and ${recentTitles[recentTitles.length - 1]}. Each demonstrated a specific relationship between material, technique, and documented intent.`;
    } else {
      emergingSummary = `Here's what we've confirmed across the stops so far.`;
    }

    themeReframe = `The structural pattern across these pieces is ${findEmergingThread(previousStops, theme)}. That's not interpretation — it's traceable in the materials and construction methods. The remaining pieces should either reinforce or complicate that pattern.`;

    if (Math.random() > 0.5) {
      lookAhead = `The next piece presents a data point that either supports or contradicts the trend we've identified.`;
    }
  } else if (isVIMode && language === "en") {
    // ── VISUALLY IMPAIRED RECAP ────────────────────────────────────────
    // References what was described, not what was "seen"
    const recentTitles = previousStops
      .slice(-3)
      .map(s => plannedStopTitle(s) || "that one")
      .filter(Boolean);

    if (recentTitles.length >= 2) {
      emergingSummary = `Let me bring back what we've explored so far — ${recentTitles.slice(0, -1).join(", ")} and ${recentTitles[recentTitles.length - 1]}. Each one told a different kind of story through its material, its scale, and the choices behind it.`;
    } else {
      emergingSummary = `We've covered some ground. Let me connect what we've experienced so far.`;
    }

    themeReframe = `There's a thread running through everything I've described — it's about ${findEmergingThread(previousStops, theme)}. You may have felt it already. The materials, the scale, the emotions behind each piece — they're all part of the same conversation.`;

    if (Math.random() > 0.5) {
      lookAhead = `The next piece has a very different feeling. The contrast should be noticeable.`;
    }
  } else if (isGroupMode && language === "en") {
    // ── GROUP-MODE RECAP ───────────────────────────────────────────────
    // Frames the recap as a group experience, acknowledges different views.
    const recentTitles = previousStops
      .slice(-3)
      .map(s => plannedStopTitle(s) || "that one")
      .filter(Boolean);

    if (recentTitles.length >= 2) {
      emergingSummary = `Quick recap for everyone — we've been through ${recentTitles.slice(0, -1).join(", ")} and ${recentTitles[recentTitles.length - 1]}. I bet there's already a split in the group about which one was the best.`;
    } else {
      emergingSummary = `We've covered some ground. Let's see who in the group remembers what.`;
    }

    themeReframe = `There's a thread through everything we've seen — it's about ${findEmergingThread(previousStops, theme)}. Some of you probably picked up on that already. For the rest, now you'll see it everywhere.`;

    if (Math.random() > 0.5) {
      lookAhead = `The next piece often sparks different reactions in a group. Let's see what happens.`;
    }
  } else if (isDateMode && language === "en") {
    // ── DATE-MODE SHARED RECAP ─────────────────────────────────────────
    // Frames the recap as a shared experience, not an academic summary.
    const recentTitles = previousStops
      .slice(-3)
      .map(s => plannedStopTitle(s) || "that one")
      .filter(Boolean);

    if (recentTitles.length >= 2) {
      emergingSummary = `So — we've been through ${recentTitles.slice(0, -1).join(", ")} and ${recentTitles[recentTitles.length - 1]}. I wonder which one you two will still be thinking about later.`;
    } else {
      emergingSummary = `We've covered some ground together. Let's see what stays with you.`;
    }

    themeReframe = `The thread connecting what we've seen isn't complicated — it's about ${findEmergingThread(previousStops, theme)}. But how each of you reads that is probably different. And that's the interesting part.`;

    if (Math.random() > 0.5) {
      lookAhead = `The next stop is one visitors often find memorable. I'm curious what you two make of it.`;
    }
  } else if (isFirstTimer && language === "en") {
    // ── FIRST-TIMER CONCRETE RECAP ────────────────────────────────────
    // Names the last 2-3 pieces and states the connection simply.
    const recentTitles = previousStops
      .slice(-3)
      .map(s => plannedStopTitle(s) || "that last piece")
      .filter(Boolean);

    if (recentTitles.length >= 2) {
      emergingSummary = `Quick recap — we've looked at ${recentTitles.slice(0, -1).join(", ")} and ${recentTitles[recentTitles.length - 1]}. They're connected — each one is about ${findEmergingThread(previousStops, theme)}.`;
    } else {
      emergingSummary = `So far so good. What we've seen has a common thread: ${findEmergingThread(previousStops, theme)}.`;
    }

    // Plain-language reframe
    themeReframe = `You might have noticed that already, or maybe not — either way, now you know what to look for.`;

    // Simple look-ahead
    if (Math.random() > 0.4) {
      lookAhead = `The next one ties this all together.`;
    }
  } else {
    // ── Standard closing loop ─────────────────────────────────────────
    const summaryTemplate = templates.summary[Math.floor(Math.random() * templates.summary.length)];
    const emergingThread = findEmergingThread(previousStops, theme);
    emergingSummary = summaryTemplate
      .replace("{count}", previousStops.length.toString())
      .replace("{thread}", emergingThread);

    themeReframe = generateThemeReframe(theme, previousStops, language);

    if (Math.random() > 0.5) {
      lookAhead = templates.lookAhead[Math.floor(Math.random() * templates.lookAhead.length)];
    }
  }
  
  return {
    emergingSummary,
    themeReframe,
    lookAhead,
  };
}

// =============================================================================
// REFLECTIVE CHECK-IN GENERATION
// =============================================================================

/**
 * Whether a stop should have a reflective check-in.
 *
 * Rules:
 *   - Every 2-3 stops, starting after stop 1
 *   - Never on the first stop (orientation handles that)
 *   - Never on a stop that already has a closingLoop (avoid stacking)
 *   - Never on the very last stop (final reflection handles that)
 */
export function shouldHaveCheckIn(
  stopIndex: number,
  totalStops: number,
  hasClosingLoop: boolean,
): boolean {
  if (stopIndex === 0) return false;
  if (stopIndex >= totalStops - 1) return false;
  if (hasClosingLoop) return false;

  // Check-in interval: every 2 stops, offset by 1 from the closing loop
  // so they interleave.  Closing loop uses offset 2 + interval 3.
  // Check-in uses offset 1 + interval 2-3.
  const candidateInterval = 2;
  const candidateOffset = 1;
  return (stopIndex - candidateOffset) % candidateInterval === 0 && stopIndex >= candidateOffset;
}

/**
 * Check-in question templates — warm, conversational, non-judgmental.
 */
const CHECKIN_QUESTIONS: string[] = [
  "What caught your eye first? Before I said anything — what did you notice?",
  "If you had to describe this piece to someone who'd never see it, what would you say?",
  "Does this remind you of anything? Not art — something from your own life.",
  "What's the one detail here you'll remember tomorrow?",
  "If the artist were standing here, what would you ask them?",
];

/**
 * FIRST-TIMER check-in questions — simpler, less pressure, no assumed
 * visual literacy. These replace the standard questions when the visitor
 * is new to museums.
 */
const FIRST_TIMER_CHECKIN_QUESTIONS: string[] = [
  "How are you doing? Need a break, or are you ready for more?",
  "Which one so far has been your favorite? Just a gut feeling is fine.",
  "Is there anything you'd like me to explain more slowly?",
  "Do you have any questions about what we've seen so far?",
  "Anything surprising you about the museum so far?",
];

/**
 * DATE-MODE check-in questions — about the shared experience, not logistics.
 * Never asks for feedback on the tour. Asks about THEM.
 */
const DATE_CHECKIN_QUESTIONS: string[] = [
  "Quick check — which piece so far would you two disagree on the most?",
  "Has anything surprised you about what the other person noticed?",
  "If you had to pick a favorite so far — same one, or different?",
  "Is there one we saw earlier that's still on your mind?",
  "Are you two seeing things more similarly or more differently than you expected?",
];

const DATE_CHECKIN_FOLLOWUPS: string[] = [
  "No pressure. Just wondering.",
  "Sometimes the best museum conversations happen after, over coffee.",
  "Take your time. There's no script for this part.",
  "That's the kind of thing worth remembering.",
];

/**
 * GROUP-MODE check-in questions — manage energy for 4-12 people.
 * Fast, inclusive, acknowledges different engagement levels.
 */
const GROUP_CHECKIN_QUESTIONS: string[] = [
  "Quick show of hands — who wants to keep going? Who wants a breather? Majority rules.",
  "Alright, check-in time. What's been the highlight so far? Shout it out. Anyone.",
  "Is the pace working for everyone? Too fast? Too slow? Be honest — I can adjust.",
  "Anyone have a burning question they've been holding? Now's the time.",
  "For those of you who've been quiet — anything you want to go back to?",
  "Quick pulse check — energy level one to five? I'm seeing a lot of threes. Let's fix that.",
];

const GROUP_CHECKIN_FOLLOWUPS: string[] = [
  "Good. Let's keep this rolling.",
  "Noted. I'll adjust.",
  "Fair enough. The next one's going to shake things up.",
  "I hear you. Let me pick up the pace.",
  "If anyone needs water or a bathroom, say so now. No judgment.",
];

const CHECKIN_FOLLOWUPS: string[] = [
  "Take your time. There's no wrong answer.",
  "Just curious. We can keep moving whenever you're ready.",
  "It's fine if nothing comes to mind. Sometimes a piece just needs to sit with you.",
  "No pressure — I just like hearing what people notice.",
];

const FIRST_TIMER_CHECKIN_FOLLOWUPS: string[] = [
  "Seriously, no wrong answers here.",
  "You're doing great. Just take it at your own pace.",
  "If you want to skip ahead, just say so.",
  "Remember — this is supposed to be fun, not homework.",
];

/**
 * Build the adaptations map for each response type.
 */
export function buildCheckInAdaptations(): Record<CheckInResponseType, CheckInAdaptation> {
  return {
    "fits-well": {
      paceMultiplier: 1.0,
      depthLevel: "normal",
      guideAck: "Great. Let's keep going just like this.",
    },
    "surprise-me": {
      paceMultiplier: 1.05,
      depthLevel: "normal",
      guideAck: "You want surprises? I've got a few up my sleeve. Let's shake things up.",
    },
    "more-context": {
      paceMultiplier: 0.9,
      depthLevel: "deep",
      guideAck: "I'll bring more background into the story. You'll get the full picture.",
    },
    "less-detail": {
      paceMultiplier: 1.15,
      depthLevel: "surface",
      guideAck: "Understood. I'll keep it tighter from here — just the good stuff.",
    },
    "go-deeper": {
      paceMultiplier: 0.85,
      depthLevel: "deep",
      guideAck: "Let's go all in. I'll give you everything I've got on these next pieces.",
    },
    "no-response": {
      paceMultiplier: 1.0,
      depthLevel: "normal",
      guideAck: "", // silence is fine — guide just carries on
    },
  };
}

/**
 * Generate a reflective check-in for a specific stop.
 *
 * @param stopIndex — current stop index
 * @param isFirstTimer — if true, use simpler, lower-pressure questions
 * @param isDateMode — if true, use couple-focused shared experience questions
 * @param isGroupMode — if true, use group-management questions
 * @param isVIMode — if true, use sensory-oriented check-in questions
 * @param isAnalyticalMode — if true, use evidence-focused check-in questions
 * @param isDecolonialMode — if true, use power/provenance-focused check-in questions
 * @param isRelaxedMode — if true, use gentle comfort-oriented check-in questions
 * @param isIntellectualMode — if true, use concept-synthesis check-in questions
 */
export function generateReflectiveCheckIn(
  stopIndex: number,
  isFirstTimer = false,
  isDateMode = false,
  isGroupMode = false,
  isVIMode = false,
  isAnalyticalMode = false,
  isDecolonialMode = false,
  isRelaxedMode = false,
  isIntellectualMode = false,
): ReflectiveCheckIn {
  const questions = isIntellectualMode
    ? INTELLECTUAL_CHECKIN_QUESTIONS
    : isRelaxedMode
      ? RELAXED_CHECKIN_QUESTIONS
      : isDecolonialMode
        ? DECOLONIAL_CHECKIN_QUESTIONS
        : isAnalyticalMode
          ? ANALYTICAL_CHECKIN_QUESTIONS
        : isVIMode
          ? VI_CHECKIN_QUESTIONS
          : isGroupMode
            ? GROUP_CHECKIN_QUESTIONS
            : isDateMode
              ? DATE_CHECKIN_QUESTIONS
              : isFirstTimer ? FIRST_TIMER_CHECKIN_QUESTIONS : CHECKIN_QUESTIONS;
  const followUps = isIntellectualMode
    ? INTELLECTUAL_CHECKIN_FOLLOWUPS
    : isRelaxedMode
      ? RELAXED_CHECKIN_FOLLOWUPS
      : isDecolonialMode
        ? DECOLONIAL_CHECKIN_FOLLOWUPS
        : isAnalyticalMode
          ? ANALYTICAL_CHECKIN_FOLLOWUPS
        : isVIMode
          ? VI_CHECKIN_FOLLOWUPS
          : isGroupMode
            ? GROUP_CHECKIN_FOLLOWUPS
            : isDateMode
              ? DATE_CHECKIN_FOLLOWUPS
              : isFirstTimer ? FIRST_TIMER_CHECKIN_FOLLOWUPS : CHECKIN_FOLLOWUPS;

  const question = questions[stopIndex % questions.length];
  const followUp = followUps[stopIndex % followUps.length];
  const responses = buildCheckInAdaptations();

  return { question, followUp, responses, atStopIndex: stopIndex };
}

// =============================================================================
// VISUALLY IMPAIRED — Check-in questions that don't reference sight
// =============================================================================

const VI_CHECKIN_QUESTIONS: string[] = [
  "How are we doing on pace? Do you want me to slow down, or are we good?",
  "Is there anything I described that you'd like me to go back to? I can repeat or go deeper.",
  "Are the descriptions working for you? Tell me if you want more detail on textures, or more story.",
  "Do you want to sit for a moment? There's a bench nearby.",
  "We're about halfway. Want to keep this pace, or take more time at the remaining stops?",
  "I'm curious — of everything I've described so far, which piece has stuck with you most?",
  "How's the sound? If I'm going too fast or too quiet, let me know.",
];

const VI_CHECKIN_FOLLOWUPS: string[] = [
  "Got it. I'll adjust. Let me know anytime.",
  "Take your time. I'm not going anywhere.",
  "Good to know. I'll make sure the next description gives you what you need.",
  "No rush at all. Say 'continue' whenever you're ready.",
  "I'll keep that in mind for the next stops.",
  "Thanks for telling me. That helps me guide you better.",
];

// =============================================================================
// ANALYTICAL — Check-in questions focused on evidence and comprehension
// =============================================================================

const ANALYTICAL_CHECKIN_QUESTIONS: string[] = [
  "Quick check — is the level of technical detail working for you, or should I go deeper?",
  "So far, which piece had the most interesting construction process?",
  "Any claims you want me to back up with more evidence?",
  "We're at the midpoint. Want me to continue at this pace, or should I spend more time per piece?",
  "Of what we've covered, which technique or material was most unexpected?",
  "Anything I've glossed over that you'd like a more rigorous look at?",
  "Is there a specific technical question you want answered before we continue?",
];

const ANALYTICAL_CHECKIN_FOLLOWUPS: string[] = [
  "Noted. I'll calibrate accordingly.",
  "Good input. I'll adjust the depth.",
  "Fair point. Let me address that at the next stop.",
  "Understood. I'll provide more evidence where I can.",
  "I'll make the remaining stops more technically detailed.",
  "Acknowledged. Moving on with that in mind.",
];

// =============================================================================
// DECOLONIAL — Check-in questions focused on power, provenance, and perspective
// =============================================================================

const DECOLONIAL_CHECKIN_QUESTIONS: string[] = [
  "Quick check — how are you feeling about the provenance questions? Too heavy, or do you want more?",
  "Of everything we've seen so far, which object's story surprised you most — not the art, but how it got here?",
  "Are the power-dynamics discussions landing, or would you prefer more focus on the objects themselves?",
  "We're about halfway. Has anything we've discussed changed how you see what's on the walls?",
  "Is there a specific question about ownership or cultural context you want me to dig into?",
  "I'm raising a lot of uncomfortable questions. Is that useful, or should I dial it back?",
  "Of the objects we've seen, which one do you think has the most complicated relationship with this museum?",
];

const DECOLONIAL_CHECKIN_FOLLOWUPS: string[] = [
  "Good to know. I'll adjust the balance.",
  "That's fair. I'll keep the provenance context but lighten the delivery.",
  "Noted. I'll make sure the next few stops give you that.",
  "Got it. I'll go deeper on the histories of how things arrived.",
  "Understood. Let's keep going with that awareness.",
  "I appreciate you telling me. This tour works best when it's a conversation.",
];

// =============================================================================
// RELAXED — Check-in questions focused on comfort, clarity, and pacing
// =============================================================================

const RELAXED_CHECKIN_QUESTIONS: string[] = [
  "How are you doing? Would you like me to go over anything again?",
  "Is the pace alright? I'm happy to slow down or repeat things.",
  "Are you comfortable? There's a bench nearby if you'd like to sit.",
  "Everything making sense so far? Just say the word.",
  "Would you like to hear that last part again? No trouble at all.",
  "Doing okay? We can take a break whenever you like.",
  "Want me to repeat the main point of what we just saw?",
  "Take a breath. There's no rush. We go at your speed.",
  "Let me know if I'm going too fast. I can say it again.",
  "Shall I go over the key point one more time?",
  "How are your legs? Need a rest? We have plenty of time.",
  "Still with me? Just nod or say yes and we'll continue.",
];

const RELAXED_CHECKIN_FOLLOWUPS: string[] = [
  "Good to hear. Let's carry on at this pace.",
  "That's perfectly fine. I'll repeat the key idea one more time.",
  "Take your time. I'll wait right here.",
  "No problem. Let me know anytime you want me to slow down.",
  "Of course. I'll say it again, a bit differently this time.",
  "I'm glad you told me. I'll keep things simple and clear.",
  "Wonderful. Let's gently move on when you're ready.",
  "Okay. Here it is again, in different words.",
  "Good. I'll keep it even simpler from here on.",
  "Take all the time you need. I'm right here.",
];

const INTELLECTUAL_CHECKIN_QUESTIONS: string[] = [
  "We've been building a conceptual thread. Is it landing, or would you like me to draw the connections more explicitly?",
  "I've introduced several ideas. Which one is resonating most? I can develop it further.",
  "Are the cross-references useful, or would you prefer I focus on what's in front of us?",
  "We've covered a lot of ground — conceptually and physically. Shall I pull the threads together before we continue?",
  "I'm citing some specific scholarship. Is that helpful, or would you prefer I focus on the objects themselves?",
  "The concepts are getting denser. Want me to slow down and unpack the last one more carefully?",
  "We're about halfway through. Any ideas you want to push back on? I mean that genuinely.",
];

const INTELLECTUAL_CHECKIN_FOLLOWUPS: string[] = [
  "Good. Let me connect that thread to what we're about to see — it'll become clearer.",
  "I appreciate the pushback. Let me revise the argument as we continue.",
  "Fair point. I'll keep the references tight and focus on the visual evidence.",
  "Let me synthesize the last few stops before we move on, then.",
  "Noted. I'll develop that concept further at the next stop.",
  "Good question. The next piece should answer it — or at least sharpen it.",
  "That's the kind of question the tour is designed to generate. Let's see where it leads.",
];
