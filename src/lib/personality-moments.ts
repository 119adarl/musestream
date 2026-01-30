/**
 * Personality moments system
 * Adds human touches: anecdotes, humor, and honest uncertainty
 * These moments are rare and contextual, not gimmicky
 */

export type PersonalityMomentType = "anecdote" | "humor" | "uncertainty";

export interface PersonalityMoment {
  type: PersonalityMomentType;
  text: string;
  /** Probability of this moment appearing (0.0 - 1.0) */
  rarity: number;
  /** Context keywords that should be present for this moment */
  contextKeywords?: string[];
}

/**
 * Generate contextual anecdotes based on artwork/exhibit
 */
function generateAnecdotes(
  title: string,
  description: string,
  artist?: string,
  language: "en" | "es" | "he" = "en"
): PersonalityMoment[] {
  const text = `${title} ${description} ${artist || ""}`.toLowerCase();
  const moments: PersonalityMoment[] = [];

  // Artwork-specific anecdotes
  if (text.includes("monet") || text.includes("water lilies")) {
    moments.push({
      type: "anecdote",
      text: language === "es"
        ? "Por cierto, Monet pintó más de 250 obras de nenúfares. Pasó los últimos 30 años de su vida casi obsesionado con capturar la luz en su estanque."
        : "Fun fact: Monet painted over 250 works of water lilies. He spent the last 30 years of his life almost obsessively capturing the light on his pond.",
      rarity: 0.15,
      contextKeywords: ["monet", "water", "lilies", "impressionist"],
    });
  }

  if (text.includes("van gogh") || text.includes("starry night")) {
    moments.push({
      type: "anecdote",
      text: language === "es"
        ? "Van Gogh escribió a su hermano Theo que las estrellas le parecían 'demasiado grandes'. Creía que había fallado en capturar su verdadera escala."
        : "Van Gogh wrote to his brother Theo that the stars looked 'too large' to him. He felt he'd failed to capture their true scale.",
      rarity: 0.15,
      contextKeywords: ["van gogh", "starry", "night", "stars"],
    });
  }

  if (text.includes("picasso") || text.includes("cubism")) {
    moments.push({
      type: "anecdote",
      text: language === "es"
        ? "Picasso una vez dijo: 'Cuando era niño, mi madre me dijo: Si te haces soldado, serás general. Si te haces monje, serás Papa. En lugar de eso, me hice pintor y terminé siendo Picasso.'"
        : "Picasso once said: 'When I was a child, my mother said to me: If you become a soldier, you'll be a general. If you become a monk, you'll be the Pope. Instead, I became a painter and ended up being Picasso.'",
      rarity: 0.12,
      contextKeywords: ["picasso", "cubism", "modern"],
    });
  }

  if (text.includes("ancient") || text.includes("egypt")) {
    moments.push({
      type: "anecdote",
      text: language === "es"
        ? "Muchas de estas piezas egipcias fueron descubiertas por accidente. Un campesino encontró la Piedra de Rosetta mientras cavaba los cimientos de su casa."
        : "Many of these Egyptian pieces were discovered by accident. A farmer found the Rosetta Stone while digging the foundations of his house.",
      rarity: 0.18,
      contextKeywords: ["ancient", "egypt", "egyptian", "pharaoh"],
    });
  }

  if (text.includes("sculpture") || text.includes("marble")) {
    moments.push({
      type: "anecdote",
      text: language === "es"
        ? "Los escultores antiguos a veces dejaban 'puntos de referencia' en el mármol para guiar su trabajo. Puedes verlos si miras de cerca."
        : "Ancient sculptors sometimes left 'reference points' in the marble to guide their work. You can see them if you look closely.",
      rarity: 0.2,
      contextKeywords: ["sculpture", "marble", "statue", "carved"],
    });
  }

  return moments;
}

/**
 * Generate tasteful, contextual humor
 */
function generateHumor(
  title: string,
  description: string,
  sectionName?: string,
  language: "en" | "es" | "he" = "en"
): PersonalityMoment[] {
  const text = `${title} ${description} ${sectionName || ""}`.toLowerCase();
  const moments: PersonalityMoment[] = [];

  // Light, contextual humor
  if (text.includes("portrait") && text.includes("serious")) {
    moments.push({
      type: "humor",
      text: language === "es"
        ? "Parece que nadie sonreía en los retratos de esa época. Probablemente porque tenías que quedarte quieto durante horas."
        : "Nobody seems to smile in portraits from that era. Probably because you had to sit still for hours.",
      rarity: 0.1,
      contextKeywords: ["portrait", "serious", "formal"],
    });
  }

  if (text.includes("still life") || text.includes("fruit")) {
    moments.push({
      type: "humor",
      text: language === "es"
        ? "Los bodegones siempre me hacen pensar en lo rápido que se echaría a perder esa fruta en la vida real."
        : "Still lifes always make me think about how quickly that fruit would spoil in real life.",
      rarity: 0.12,
      contextKeywords: ["still life", "fruit", "flowers", "bowl"],
    });
  }

  if (text.includes("abstract") && text.includes("modern")) {
    moments.push({
      type: "humor",
      text: language === "es"
        ? "El arte abstracto es como esos tests de Rorschach. Todos vemos algo diferente, y probablemente todos tenemos razón."
        : "Abstract art is like those Rorschach tests. We all see something different, and we're probably all right.",
      rarity: 0.08,
      contextKeywords: ["abstract", "modern", "contemporary"],
    });
  }

  if (text.includes("restoration") || text.includes("conservation")) {
    moments.push({
      type: "humor",
      text: language === "es"
        ? "Los conservadores tienen el trabajo más paciente del mundo. Literalmente pasan años limpiando una pintura, pincelada por pincelada."
        : "Conservators have the most patient job in the world. They literally spend years cleaning a painting, brushstroke by brushstroke.",
      rarity: 0.15,
      contextKeywords: ["restoration", "conservation", "cleaned", "restored"],
    });
  }

  return moments;
}

/**
 * Generate moments of honest uncertainty
 */
function generateUncertainty(
  description: string,
  provenanceInfo?: { confidence: number },
  language: "en" | "es" | "he" = "en"
): PersonalityMoment[] {
  const moments: PersonalityMoment[] = [];

  // Only show uncertainty if confidence is actually low
  if (provenanceInfo && provenanceInfo.confidence < 0.6) {
    moments.push({
      type: "uncertainty",
      text: language === "es"
        ? "Debo ser honesto contigo: no estoy completamente seguro de todos los detalles aquí. La información disponible es limitada."
        : "I should be honest with you: I'm not completely certain about all the details here. The available information is limited.",
      rarity: 0.3, // Higher probability when confidence is low
      contextKeywords: [],
    });
  }

  // General uncertainty moments (rare)
  if (!description || description.length < 50) {
    moments.push({
      type: "uncertainty",
      text: language === "es"
        ? "Hay mucho que no sabemos sobre esta pieza. A veces el misterio es parte de su encanto."
        : "There's a lot we don't know about this piece. Sometimes the mystery is part of its charm.",
      rarity: 0.15,
      contextKeywords: [],
    });
  }

  return moments;
}

/**
 * Get a random personality moment for a stop
 * Returns null if no moment should be shown (based on rarity)
 */
export function getPersonalityMoment(
  title: string,
  description: string,
  sectionName?: string,
  artist?: string,
  provenanceInfo?: { confidence: number },
  language: "en" | "es" | "he" = "en"
): PersonalityMoment | null {
  // Collect all possible moments
  const allMoments: PersonalityMoment[] = [
    ...generateAnecdotes(title, description, artist, language),
    ...generateHumor(title, description, sectionName, language),
    ...generateUncertainty(description, provenanceInfo, language),
  ];

  if (allMoments.length === 0) {
    return null;
  }

  // Filter by context (if keywords are specified)
  const contextualMoments = allMoments.filter((moment) => {
    if (!moment.contextKeywords || moment.contextKeywords.length === 0) {
      return true; // No context requirement
    }

    const searchText = `${title} ${description} ${sectionName || ""} ${artist || ""}`.toLowerCase();
    return moment.contextKeywords.some((keyword) => searchText.includes(keyword.toLowerCase()));
  });

  if (contextualMoments.length === 0) {
    return null;
  }

  // Select a moment based on rarity (weighted random)
  const weightedMoments = contextualMoments.flatMap((moment) =>
    Array(Math.ceil(moment.rarity * 100)).fill(moment)
  );

  if (weightedMoments.length === 0) {
    return null;
  }

  // Random selection
  const selected = weightedMoments[Math.floor(Math.random() * weightedMoments.length)];

  // Final rarity check (only show if random roll passes)
  if (Math.random() > selected.rarity) {
    return null;
  }

  return selected;
}

/**
 * Format a personality moment for speech
 * Adds natural transitions
 */
export function formatPersonalityMoment(
  moment: PersonalityMoment,
  language: "en" | "es" | "he" = "en"
): string {
  const transitions: Record<PersonalityMomentType, Record<"en" | "es" | "he", string[]>> = {
    anecdote: {
      en: ["Here's something interesting...", "Fun fact...", "You know what's fascinating?"],
      es: ["Algo interesante...", "Dato curioso...", "¿Sabes qué es fascinante?"],
      he: ["הנה משהו מעניין...", "עובדה מעניינת...", "אתה יודע מה מרתק?"],
    },
    humor: {
      en: ["You know what's funny?", "This always makes me smile...", "Here's a thought..."],
      es: ["¿Sabes qué es gracioso?", "Esto siempre me hace sonreír...", "Aquí hay un pensamiento..."],
      he: ["אתה יודע מה מצחיק?", "זה תמיד גורם לי לחייך...", "הנה מחשבה..."],
    },
    uncertainty: {
      en: ["I should be honest...", "Here's the thing...", "I want to be transparent with you..."],
      es: ["Debo ser honesto...", "La cosa es...", "Quiero ser transparente contigo..."],
      he: ["אני צריך להיות כנה...", "הדבר הוא...", "אני רוצה להיות שקוף איתך..."],
    },
  };

  const transitionOptions = transitions[moment.type][language];
  const transition = transitionOptions[Math.floor(Math.random() * transitionOptions.length)];

  return `${transition} ${moment.text}`;
}
