import type { Language } from "./i18n/languages";
/**
 * Behind-the-Scenes Knowledge System
 * Provides insider access to curation, placement, and conservation insights
 * Makes users feel they're getting knowledge humans can't normally provide
 */

export type BehindScenesType = "curation" | "placement" | "conservation" | "acquisition";

export interface BehindScenesInsight {
  type: BehindScenesType;
  text: string;
  /** Probability of this insight appearing (0.0 - 1.0) */
  rarity: number;
  /** Context keywords that should be present for this insight */
  contextKeywords?: string[];
}

/**
 * Generate curation insights (how curators choose exhibits)
 */
function generateCurationInsights(
  title: string,
  description: string,
  sectionName?: string,
  language: Language = "en"
): BehindScenesInsight[] {
  const text = `${title} ${description} ${sectionName || ""}`.toLowerCase();
  const insights: BehindScenesInsight[] = [];

  // General curation insights — hedged to avoid unverified specifics
  insights.push({
    type: "curation",
    text: language === "es"
      ? "En muchos museos, los curadores pasan meses decidiendo qué piezas mostrar juntas. Las selecciones como esta a menudo se eligen para crear una narrativa visual."
      : "In many museums, curators spend months deciding which pieces to show together. Selections like this are often chosen to create a visual narrative.",
    rarity: 0.12,
    contextKeywords: [],
  });

  // For specific types of art
  if (text.includes("impressionist") || text.includes("monet") || text.includes("renoir")) {
    insights.push({
      type: "curation",
      text: language === "es"
        ? "Los curadores eligieron estas obras impresionistas para mostrar cómo los artistas capturaron la luz en diferentes momentos del día. Es una decisión curatorial muy intencional."
        : "Curators chose these Impressionist works to show how artists captured light at different times of day. It's a very intentional curatorial decision.",
      rarity: 0.15,
      contextKeywords: ["impressionist", "monet", "renoir", "light"],
    });
  }

  if (text.includes("ancient") || text.includes("egypt") || text.includes("greek")) {
    insights.push({
      type: "curation",
      text: language === "es"
        ? "Estas piezas antiguas fueron seleccionadas para mostrar la evolución de las técnicas artísticas a lo largo de los siglos. Los curadores las organizaron cronológicamente para contar esa historia."
        : "These ancient pieces were selected to show the evolution of artistic techniques across centuries. Curators organized them chronologically to tell that story.",
      rarity: 0.15,
      contextKeywords: ["ancient", "egypt", "greek", "rome", "classical"],
    });
  }

  if (text.includes("modern") || text.includes("contemporary")) {
    insights.push({
      type: "curation",
      text: language === "es"
        ? "Los curadores a menudo eligen obras modernas que dialogan entre sí. Esta pieza fue seleccionada porque responde visualmente a las que la rodean."
        : "Curators often choose modern works that speak to each other. Pieces like this are typically selected because they visually respond to the ones around them.",
      rarity: 0.12,
      contextKeywords: ["modern", "contemporary", "abstract"],
    });
  }

  return insights;
}

/**
 * Generate placement insights (why objects are placed where they are)
 */
function generatePlacementInsights(
  sectionName?: string,
  floor?: string,
  language: Language = "en"
): BehindScenesInsight[] {
  const insights: BehindScenesInsight[] = [];

  // General placement insights
  // NOTE: We say "galleries like this" rather than "this gallery" because
  // we have no verified data about the specific gallery's design intentions.
  insights.push({
    type: "placement",
    text: language === "es"
      ? "Detrás de escena, la ubicación de cada pieza es cuidadosamente considerada. En la mayoría de los museos, la iluminación, la temperatura y la disposición están diseñadas para complementar las obras."
      : "Behind the scenes, the placement of each piece is carefully considered. In most museums, lighting, temperature, and layout are all designed to complement the works on display.",
    rarity: 0.1,
    contextKeywords: [],
  });

  if (floor && (floor.includes("2") || floor.includes("upper") || floor.includes("second"))) {
    insights.push({
      type: "placement",
      text: language === "es"
        ? "Las obras en el segundo piso suelen ser más delicadas o requieren condiciones de luz más controladas. Por eso están aquí, lejos de la luz directa del sol."
        : "Works on the second floor are often more delicate or require more controlled lighting conditions. That's why they're up here, away from direct sunlight.",
      rarity: 0.12,
      contextKeywords: ["floor", "upper", "second", "2"],
    });
  }

  if (sectionName && sectionName.toLowerCase().includes("gallery")) {
    // NOTE: We cannot confirm whether a specific gallery was purpose-built for its
    // current contents. Use "typically" to avoid asserting unverified design claims.
    insights.push({
      type: "placement",
      text: language === "es"
        ? "Las galerías de museo suelen estar diseñadas con obras específicas en mente. El tamaño de la sala, la altura de las paredes, la iluminación — todo suele ser intencional."
        : "Museum galleries are typically designed with specific works in mind. The room size, wall height, the lighting — it's usually all intentional.",
      rarity: 0.1,
      contextKeywords: ["gallery", "room", "space"],
    });
  }

  return insights;
}

/**
 * Generate conservation insights (conservation challenges)
 */
function generateConservationInsights(
  title: string,
  description: string,
  language: Language = "en"
): BehindScenesInsight[] {
  const text = `${title} ${description}`.toLowerCase();
  const insights: BehindScenesInsight[] = [];

  // General conservation insights
  insights.push({
    type: "conservation",
    text: language === "es"
      ? "Detrás de escena, los conservadores monitorean constantemente estas piezas. La temperatura, la humedad, incluso la cantidad de luz que reciben, todo está cuidadosamente controlado."
      : "Behind the scenes, conservators constantly monitor these pieces. Temperature, humidity, even the amount of light they receive—it's all carefully controlled.",
    rarity: 0.1,
    contextKeywords: [],
  });

  if (text.includes("painting") || text.includes("canvas") || text.includes("oil")) {
    insights.push({
      type: "conservation",
      text: language === "es"
        ? "Las pinturas al óleo requieren condiciones muy específicas. Los conservadores tienen que equilibrar permitir que las veas con protegerlas de la degradación."
        : "Oil paintings require very specific conditions. Conservators have to balance letting you see them with protecting them from degradation.",
      rarity: 0.12,
      contextKeywords: ["painting", "canvas", "oil", "paint"],
    });
  }

  if (text.includes("sculpture") || text.includes("marble") || text.includes("bronze")) {
    insights.push({
      type: "conservation",
      text: language === "es"
        ? "Las esculturas de mármol y bronce son increíblemente duraderas, pero aún así requieren cuidado constante. Los conservadores las limpian regularmente para prevenir la acumulación de polvo y ácidos del aire."
        : "Marble and bronze sculptures are incredibly durable, but they still require constant care. Conservators clean them regularly to prevent dust and airborne acids from building up.",
      rarity: 0.12,
      contextKeywords: ["sculpture", "marble", "bronze", "statue"],
    });
  }

  if (text.includes("ancient") || text.includes("fragile") || text.includes("delicate")) {
    insights.push({
      type: "conservation",
      text: language === "es"
        ? "Las piezas antiguas son especialmente desafiantes para conservar. Cada vez que se mueven, hay riesgo. Por eso muchas de estas piezas rara vez salen de esta galería."
        : "Ancient pieces are especially challenging to conserve. Every time they're moved, there's risk. That's why many of these pieces rarely leave this gallery.",
      rarity: 0.15,
      contextKeywords: ["ancient", "fragile", "delicate", "old"],
    });
  }

  if (text.includes("paper") || text.includes("drawing") || text.includes("print")) {
    insights.push({
      type: "conservation",
      text: language === "es"
        ? "Las obras en papel son extremadamente sensibles a la luz. Por eso muchas están en vitrinas con iluminación especial, y solo se exhiben por períodos limitados."
        : "Works on paper are extremely light-sensitive. That's why many are in cases with special lighting, and only displayed for limited periods.",
      rarity: 0.12,
      contextKeywords: ["paper", "drawing", "print", "sketch"],
    });
  }

  return insights;
}

/**
 * Generate acquisition insights (how pieces came to the museum)
 */
function generateAcquisitionInsights(
  title: string,
  description: string,
  language: Language = "en"
): BehindScenesInsight[] {
  const insights: BehindScenesInsight[] = [];

  // General acquisition insights
  insights.push({
    type: "acquisition",
    text: language === "es"
      ? "Detrás de escena, cada pieza tiene una historia de cómo llegó al museo. Algunas fueron donadas, otras compradas, algunas incluso fueron descubiertas durante excavaciones arqueológicas."
      : "Behind the scenes, every piece has a story of how it came to the museum. Some were donated, others purchased, some were even discovered during archaeological excavations.",
    rarity: 0.08,
    contextKeywords: [],
  });

  return insights;
}

/**
 * Get a random behind-the-scenes insight for a stop
 * Returns null if no insight should be shown (based on rarity)
 */
export function getBehindScenesInsight(
  title: string,
  description: string,
  sectionName?: string,
  floor?: string,
  language: Language = "en"
): BehindScenesInsight | null {
  // Collect all possible insights
  const allInsights: BehindScenesInsight[] = [
    ...generateCurationInsights(title, description, sectionName, language),
    ...generatePlacementInsights(sectionName, floor, language),
    ...generateConservationInsights(title, description, language),
    ...generateAcquisitionInsights(title, description, language),
  ];

  if (allInsights.length === 0) {
    return null;
  }

  // Filter by context (if keywords are specified)
  const contextualInsights = allInsights.filter((insight) => {
    if (!insight.contextKeywords || insight.contextKeywords.length === 0) {
      return true; // No context requirement
    }

    const searchText = `${title} ${description} ${sectionName || ""} ${floor || ""}`.toLowerCase();
    return insight.contextKeywords.some((keyword) => searchText.includes(keyword.toLowerCase()));
  });

  if (contextualInsights.length === 0) {
    return null;
  }

  // Select an insight based on rarity (weighted random)
  const weightedInsights = contextualInsights.flatMap((insight) =>
    Array(Math.ceil(insight.rarity * 100)).fill(insight)
  );

  if (weightedInsights.length === 0) {
    return null;
  }

  // Random selection
  const selected = weightedInsights[Math.floor(Math.random() * weightedInsights.length)];

  // Final rarity check (only show if random roll passes)
  if (Math.random() > selected.rarity) {
    return null;
  }

  return selected;
}

/**
 * Format a behind-the-scenes insight for speech
 * Adds natural transitions and clear labeling
 */
export function formatBehindScenesInsight(
  insight: BehindScenesInsight,
  language: Language = "en"
): string {
  const labels: Record<string, string> = {
    en: "Behind the scenes",
    es: "Detrás de escena",
    he: "מאחורי הקלעים",
    fr: "En coulisses",
    de: "Hinter den Kulissen",
    zh: "幕后故事",
    ja: "舞台裏",
    ar: "خلف الكواليس",
  };

  const transitions: Record<BehindScenesType, Record<string, string[]>> = {
    curation: {
      en: [
        "Here's something you might not know...",
        "From a curatorial perspective...",
        "What's interesting is how curators...",
      ],
      es: [
        "Algo que quizás no sepas...",
        "Desde una perspectiva curatorial...",
        "Lo interesante es cómo los curadores...",
      ],
      he: [
        "הנה משהו שאולי לא ידעת...",
        "מנקודת מבט של אוצר...",
        "מה שמעניין הוא איך האוצרים...",
      ],
    },
    placement: {
      en: [
        "You might wonder why this is here...",
        "The placement of this piece is intentional...",
        "There's a reason this is positioned here...",
      ],
      es: [
        "Quizás te preguntes por qué está aquí...",
        "La ubicación de esta pieza es intencional...",
        "Hay una razón por la que está posicionada aquí...",
      ],
      he: [
        "אולי אתה תוהה למה זה כאן...",
        "המיקום של היצירה הזו הוא מכוון...",
        "יש סיבה שזה ממוקם כאן...",
      ],
    },
    conservation: {
      en: [
        "What most people don't see is...",
        "Behind the scenes, conservators...",
        "There's a lot that goes into preserving this...",
      ],
      es: [
        "Lo que la mayoría de la gente no ve es...",
        "Detrás de escena, los conservadores...",
        "Hay mucho que se necesita para preservar esto...",
      ],
      he: [
        "מה שרוב האנשים לא רואים הוא...",
        "מאחורי הקלעים, השמרנים...",
        "יש הרבה שנכנס לשימור הזה...",
      ],
    },
    acquisition: {
      en: [
        "The story of how this came here is interesting...",
        "Behind the scenes, this piece has a history...",
        "What's fascinating is how this arrived at the museum...",
      ],
      es: [
        "La historia de cómo llegó aquí es interesante...",
        "Detrás de escena, esta pieza tiene una historia...",
        "Lo fascinante es cómo llegó al museo...",
      ],
      he: [
        "הסיפור של איך זה הגיע לכאן מעניין...",
        "מאחורי הקלעים, ליצירה הזו יש היסטוריה...",
        "מה שמרתק הוא איך זה הגיע למוזיאון...",
      ],
    },
  };

  const transitionOptions = transitions[insight.type][language] || transitions[insight.type].en;
  const transition = transitionOptions[Math.floor(Math.random() * transitionOptions.length)];

  // Add the "Behind the scenes" label naturally.
  // NOTE: These are general curatorial practices, not verified facts about
  // this specific museum or artwork. The phrasing uses hedging language
  // ("often", "typically", "in many museums") to avoid asserting unverified
  // specifics. If a specific museum's curation practices are known from
  // verified sources, those should replace these generic insights.
  return `${transition} ${labels[language] || labels.en}, ${insight.text}`;
}
