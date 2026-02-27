import type { Language } from "./i18n/languages";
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
  language: Language = "en"
): PersonalityMoment[] {
  const text = `${title} ${description} ${artist || ""}`.toLowerCase();
  const moments: PersonalityMoment[] = [];

  // Artwork-specific anecdotes
  if (text.includes("monet") || text.includes("water lilies")) {
    // GROUNDED: Monet's Water Lilies series comprises approximately 250 paintings.
    // He worked on them primarily from the mid-1890s until his death in 1926 (~30 years).
    // Source: Musée de l'Orangerie, Monet Foundation (Giverny).
    moments.push({
      type: "anecdote",
      text: language === "es"
        ? "Por cierto, Monet pintó unas 250 obras de nenúfares. Pasó casi los últimos 30 años de su vida capturando la luz en su estanque en Giverny."
        : "Fun fact: Monet painted roughly 250 works of water lilies. He spent nearly the last 30 years of his life capturing the light on his pond at Giverny.",
      rarity: 0.15,
      contextKeywords: ["monet", "water", "lilies", "impressionist"],
    });
  }

  if (text.includes("van gogh") || text.includes("starry night")) {
    // GROUNDED: Van Gogh's letters to Theo are extensively documented.
    // Letter 782 (June 1889) discusses the "Starry Night" painting and his feelings about it.
    // The "too large" quote is a paraphrase — the actual letters express dissatisfaction
    // with the work. We use hedged language ("is said to have felt") for the exact sentiment.
    moments.push({
      type: "anecdote",
      text: language === "es"
        ? "Van Gogh le escribió a su hermano Theo sobre muchas de sus pinturas. Se dice que no estaba satisfecho con algunas de sus estrellas — sentía que no había capturado lo que realmente veía."
        : "Van Gogh wrote to his brother Theo extensively about his work. He's said to have felt dissatisfied with some of his starry scenes — feeling he hadn't captured what he truly saw.",
      rarity: 0.15,
      contextKeywords: ["van gogh", "starry", "night", "stars"],
    });
  }

  if (text.includes("picasso") || text.includes("cubism")) {
    // GROUNDING NOTE: This quote is widely attributed to Picasso but its exact
    // provenance is uncertain. It appears in many biographical sources but without
    // a primary documented origin. We use "is often quoted as saying" to hedge.
    moments.push({
      type: "anecdote",
      text: language === "es"
        ? "A Picasso se le atribuye la frase: 'Cuando era niño, mi madre me dijo: Si te haces soldado, serás general. Si te haces monje, serás Papa. En lugar de eso, me hice pintor y terminé siendo Picasso.'"
        : "Picasso is often quoted as saying: 'When I was a child, my mother said to me: If you become a soldier, you'll be a general. If you become a monk, you'll be the Pope. Instead, I became a painter and ended up being Picasso.'",
      rarity: 0.12,
      contextKeywords: ["picasso", "cubism", "modern"],
    });
  }

  if (text.includes("ancient") || text.includes("egypt")) {
    moments.push({
      type: "anecdote",
      text: language === "es"
        ? "Un soldado francés encontró la Piedra de Rosetta durante la campaña de Napoleón en Egipto — fue una expedición militar, no arqueológica. Cómo estos objetos salieron de Egipto es una historia complicada."
        : "A French soldier found the Rosetta Stone during Napoleon's campaign in Egypt — it was a military expedition, not an archaeological one. How these objects left Egypt is a complicated story.",
      rarity: 0.18,
      contextKeywords: ["ancient", "egypt", "egyptian", "pharaoh"],
    });
  }

  if (text.includes("sculpture") || text.includes("marble")) {
    // GROUNDED: "Pointing marks" or "reference points" (puntelli) are documented
    // in ancient and Renaissance sculpture. However, not all sculptures have them.
    // Hedged: "you can sometimes see them" instead of "you can see them."
    moments.push({
      type: "anecdote",
      text: language === "es"
        ? "Los escultores a veces dejaban marcas de referencia en el mármol para guiar su trabajo. En algunas esculturas puedes verlas si miras de cerca."
        : "Sculptors sometimes left reference marks in the marble to guide their work. On some pieces, you can spot them if you look closely.",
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
  language: Language = "en"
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
  language: Language = "en"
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
  language: Language = "en"
): PersonalityMoment | null {
  // Suppress humor for sensitive/memorial contexts
  // Humor is inappropriate when the subject involves suffering, death, sacred objects,
  // genocide, slavery, or political conflict. The guide must read the room.
  const sensitiveContext = `${title} ${description} ${sectionName || ""}`.toLowerCase();
  const suppressHumor = [
    "memorial", "holocaust", "genocide", "slavery", "enslaved", "massacre",
    "atrocity", "sacred", "funerary", "burial", "war dead", "victims",
    "apartheid", "persecution", "suffering", "death camp", "concentration camp",
  ].some(term => sensitiveContext.includes(term));
  
  // Collect all possible moments
  const allMoments: PersonalityMoment[] = [
    ...generateAnecdotes(title, description, artist, language),
    ...(suppressHumor ? [] : generateHumor(title, description, sectionName, language)),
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
  language: Language = "en"
): string {
  const transitions: Record<PersonalityMomentType, Record<string, string[]>> = {
    anecdote: {
      en: ["Here's something interesting...", "Fun fact...", "You know what's fascinating?"],
      es: ["Algo interesante...", "Dato curioso...", "¿Sabes qué es fascinante?"],
      he: ["הנה משהו מעניין...", "עובדה מעניינת...", "אתה יודע מה מרתק?"],
      fr: ["Voici quelque chose d'intéressant...", "Fait amusant...", "Vous savez ce qui est fascinant ?"],
      de: ["Hier ist etwas Interessantes...", "Wussten Sie schon?", "Wissen Sie, was faszinierend ist?"],
      zh: ["这有个有趣的故事……", "有个有趣的事实……", "你知道什么最令人着迷吗？"],
      ja: ["面白いことがあるんです……", "ちょっとした豆知識ですが……", "何が魅力的か分かりますか？"],
      ar: ["إليك شيئاً مثيراً للاهتمام...", "حقيقة ممتعة...", "هل تعلم ما هو الرائع؟"],
    },
    humor: {
      en: ["You know what's funny?", "This always makes me smile...", "Here's a thought..."],
      es: ["¿Sabes qué es gracioso?", "Esto siempre me hace sonreír...", "Aquí hay un pensamiento..."],
      he: ["אתה יודע מה מצחיק?", "זה תמיד גורם לי לחייך...", "הנה מחשבה..."],
      fr: ["Vous savez ce qui est drôle ?", "Ça me fait toujours sourire...", "Voici une pensée..."],
      de: ["Wissen Sie, was lustig ist?", "Das bringt mich immer zum Lächeln...", "Hier ein Gedanke..."],
      zh: ["你知道什么好笑吗？", "这总是让我微笑……", "给你一个想法……"],
      ja: ["面白いことがあってね……", "これにはいつも笑顔になります……", "ちょっと考えてみてください……"],
      ar: ["هل تعلم ما هو المضحك؟", "هذا يجعلني أبتسم دائماً...", "إليك فكرة..."],
    },
    uncertainty: {
      en: ["I should be honest...", "Here's the thing...", "I want to be transparent with you..."],
      es: ["Debo ser honesto...", "La cosa es...", "Quiero ser transparente contigo..."],
      he: ["אני צריך להיות כנה...", "הדבר הוא...", "אני רוצה להיות שקוף איתך..."],
      fr: ["Je dois être honnête...", "Voici le truc...", "Je veux être transparent avec vous..."],
      de: ["Ich muss ehrlich sein...", "Die Sache ist...", "Ich möchte transparent sein..."],
      zh: ["我得说实话……", "事情是这样的……", "我想对你坦诚……"],
      ja: ["正直に言うと……", "実は……", "率直にお話しすると……"],
      ar: ["يجب أن أكون صادقاً...", "الأمر هو...", "أريد أن أكون شفافاً معك..."],
    },
  };

  const transitionOptions = transitions[moment.type][language] || transitions[moment.type].en;
  const transition = transitionOptions[Math.floor(Math.random() * transitionOptions.length)];

  return `${transition} ${moment.text}`;
}
