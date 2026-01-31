/**
 * Tour Content Generator
 * Generates rich, engaging tour guide content like a professional docent
 * Content scales with allocated time for each stop
 * Adapts content based on audience type
 */

import type { Language } from "./i18n/languages";
import type { AudienceType } from "./audience/types";
import { getAudienceProfile } from "./audience/types";
import {
  getOpeningPhrase,
  getInteractiveQuestion,
  getFunFactIntro,
  getActivity,
  getAcademicTemplate,
  getTransition,
} from "./audience/content-adapter";
import {
  getObservationStarter,
  getComparisonPhrase,
  getCuriosityQuestion,
  getSensationPhrase,
  getSecretPhrase,
  getOptionalDetailOffer,
  getModernAnalogy,
  detectArtStyle,
  generateDiscoveryHook,
  generateVisualObservation,
  transformToDiscoveryMode,
} from "./discovery-mode";
import {
  detectSensitivityNeeds,
  generateCulturalContext,
  applyCulturalSensitivity,
  softenAbsoluteStatements,
  getHedgingPhrase,
} from "./cultural-sensitivity";

export interface ContentGenerationInput {
  title: string;
  artist?: string;
  year?: string;
  description: string;
  medium?: string;
  dimensions?: string;
  location?: string;
  durationMin: number;
  language: Language;
  isFirstStop: boolean;
  isLastStop: boolean;
  stopIndex: number;
  totalStops: number;
  /** Audience type for content adaptation */
  audienceType?: AudienceType;
  /** Enable discovery mode - observations over lectures */
  discoveryMode?: boolean;
  /** Cultural origin for sensitivity context */
  origin?: string;
  /** Enable cultural sensitivity processing */
  culturalSensitivity?: boolean;
}

export interface GeneratedContent {
  /** Opening hook to capture attention */
  hook: string;
  /** Historical/artistic context */
  context: string;
  /** Interesting details and observations */
  details: string;
  /** Story or anecdote */
  story: string;
  /** What to notice/look for */
  observation: string;
  /** Question prompt before moving on */
  questionPrompt: string;
  /** Optional details (dates, names) offered as follow-up */
  optionalDetails?: string;
  /** Modern analogy if available */
  analogy?: string;
  /** Cultural context acknowledgment */
  culturalContext?: string;
  /** Sensitivity level detected */
  sensitivityLevel?: "standard" | "elevated" | "high";
  /** Full combined script */
  fullScript: string;
}

// Word counts per minute of speaking (average ~150 words/min for clear speech)
const WORDS_PER_MINUTE = 130;

/**
 * Generate opening hooks that capture attention
 */
function generateHook(input: ContentGenerationInput): string {
  const { title, artist, year, language } = input;
  
  const hooksEn = [
    `Now, this is one of my favorite pieces to share with visitors.`,
    `What you're looking at here has quite a remarkable story.`,
    `This piece often stops visitors in their tracks, and I think you'll see why.`,
    `Let me tell you something fascinating about what we're seeing here.`,
    `Many people walk past this without realizing its significance.`,
    `There's more to this than meets the eye.`,
    `This is one of those pieces that reveals more the longer you look.`,
    `I always love showing this to visitors because of its hidden depths.`,
  ];
  
  const hooksEs = [
    `Ahora, esta es una de mis piezas favoritas para compartir con los visitantes.`,
    `Lo que estás viendo aquí tiene una historia bastante notable.`,
    `Esta pieza a menudo detiene a los visitantes, y creo que verás por qué.`,
    `Déjame contarte algo fascinante sobre lo que estamos viendo aquí.`,
    `Muchas personas pasan por aquí sin darse cuenta de su importancia.`,
    `Hay más aquí de lo que parece a simple vista.`,
    `Esta es una de esas piezas que revela más cuanto más la miras.`,
    `Siempre me encanta mostrar esto a los visitantes por su profundidad oculta.`,
  ];
  
  const hooksHe = [
    `עכשיו, זו אחת היצירות האהובות עליי לחלוק עם מבקרים.`,
    `מה שאתם רואים כאן יש לו סיפור מרתק למדי.`,
    `היצירה הזו עוצרת מבקרים רבים בעקבותיה, ואני חושב שתבינו למה.`,
    `תנו לי לספר לכם משהו מרתק על מה שאנחנו רואים כאן.`,
    `אנשים רבים עוברים כאן בלי להבין את המשמעות.`,
    `יש כאן הרבה יותר ממה שנראה לעין.`,
    `זו אחת מאותן יצירות שמגלות יותר ככל שמסתכלים.`,
    `אני תמיד אוהב להראות את זה למבקרים בגלל העומק הנסתר.`,
  ];
  
  const hooks = language === "he" ? hooksHe : language === "es" ? hooksEs : hooksEn;
  return hooks[Math.floor(Math.random() * hooks.length)];
}

/**
 * Generate contextual information about the artwork/piece
 */
function generateContext(input: ContentGenerationInput): string {
  const { title, artist, year, description, language } = input;
  
  // Extract key themes from description
  const themes = extractThemes(description);
  
  if (language === "he") {
    let context = "";
    if (artist && year) {
      context = `${artist} יצר את היצירה הזו בשנת ${year}, בתקופה מרתקת בתולדות האמנות.`;
    } else if (artist) {
      context = `זוהי יצירתו של ${artist}, אמן שעבודתו ממשיכה לרתק צופים עד היום.`;
    } else if (year) {
      context = `היצירה הזו מתוארכת לשנת ${year}, תקופה של שינויים גדולים ויצירתיות אמנותית.`;
    } else {
      context = `היצירה הזו מייצגת רגע משמעותי בביטוי האמנותי.`;
    }
    
    if (themes.length > 0) {
      context += ` היא חוקרת נושאים של ${themes.slice(0, 2).join(" ו")}.`;
    }
    
    return context;
  }
  
  if (language === "es") {
    let context = "";
    if (artist && year) {
      context = `${artist} creó esta obra en ${year}, durante un período fascinante en la historia del arte.`;
    } else if (artist) {
      context = `Esta es obra de ${artist}, un artista cuyo trabajo sigue cautivando a los espectadores hoy en día.`;
    } else if (year) {
      context = `Esta pieza data de ${year}, una época de gran cambio y creatividad artística.`;
    } else {
      context = `Esta pieza representa un momento significativo en la expresión artística.`;
    }
    
    if (themes.length > 0) {
      context += ` Explora temas de ${themes.slice(0, 2).join(" y ")}.`;
    }
    
    return context;
  }
  
  let context = "";
  if (artist && year) {
    context = `${artist} created this work in ${year}, during a fascinating period in art history.`;
  } else if (artist) {
    context = `This is the work of ${artist}, an artist whose work continues to captivate viewers today.`;
  } else if (year) {
    context = `This piece dates from ${year}, a time of great change and artistic creativity.`;
  } else {
    context = `This piece represents a significant moment in artistic expression.`;
  }
  
  if (themes.length > 0) {
    context += ` It explores themes of ${themes.slice(0, 2).join(" and ")}.`;
  }
  
  return context;
}

/**
 * Generate interesting details about the piece
 */
function generateDetails(input: ContentGenerationInput): string {
  const { title, artist, description, language, durationMin } = input;
  
  // More details for longer stops
  const detailLevel = durationMin >= 5 ? "extensive" : durationMin >= 3 ? "moderate" : "brief";
  
  const detailsEn = {
    brief: [
      `Notice the careful attention to composition here.`,
      `The use of color and light is particularly striking.`,
      `There's a real sense of movement and energy in this piece.`,
    ],
    moderate: [
      `If you look closely, you'll notice the incredible attention to detail. The artist spent considerable time perfecting every element you see here.`,
      `What makes this particularly interesting is the technique used. It was quite innovative for its time and influenced many artists who came after.`,
      `The composition draws your eye in a very deliberate way. Notice how your gaze naturally moves across the piece.`,
    ],
    extensive: [
      `Let me draw your attention to several fascinating details here. First, notice the way the artist handles light and shadow - there's a mastery here that only comes from years of practice. The texture is remarkable too; if you could touch it, you'd feel the layers of work that went into creating this surface. And the color palette tells its own story - these weren't random choices but carefully considered decisions that contribute to the overall emotional impact.`,
      `There's so much to unpack here. The technique alone is worth studying - you can see where the artist made bold, confident strokes and where they worked with incredible delicacy. The subject matter connects to broader themes in art history, and this piece in particular was influential in shaping how later artists approached similar subjects. Even the frame and how it's presented tells us something about how this work was valued.`,
    ],
  };
  
  const detailsEs = {
    brief: [
      `Nota la cuidadosa atención a la composición aquí.`,
      `El uso del color y la luz es particularmente impactante.`,
      `Hay un verdadero sentido de movimiento y energía en esta pieza.`,
    ],
    moderate: [
      `Si miras de cerca, notarás la increíble atención al detalle. El artista pasó un tiempo considerable perfeccionando cada elemento que ves aquí.`,
      `Lo que hace esto particularmente interesante es la técnica utilizada. Fue bastante innovadora para su época e influyó en muchos artistas que vinieron después.`,
      `La composición dirige tu mirada de manera muy deliberada. Observa cómo tu vista se mueve naturalmente a través de la pieza.`,
    ],
    extensive: [
      `Déjame llamar tu atención sobre varios detalles fascinantes aquí. Primero, nota cómo el artista maneja la luz y la sombra - hay una maestría aquí que solo viene de años de práctica. La textura es notable también; si pudieras tocarla, sentirías las capas de trabajo que fueron necesarias para crear esta superficie.`,
      `Hay mucho que analizar aquí. La técnica por sí sola vale la pena estudiar - puedes ver dónde el artista hizo trazos audaces y confiados y dónde trabajó con increíble delicadeza. El tema se conecta con temas más amplios en la historia del arte.`,
    ],
  };
  
  const detailsHe = {
    brief: [
      `שימו לב לתשומת הלב הקפדנית לקומפוזיציה כאן.`,
      `השימוש בצבע ובאור מרשים במיוחד.`,
      `יש תחושה אמיתית של תנועה ואנרגיה ביצירה הזו.`,
    ],
    moderate: [
      `אם תסתכלו מקרוב, תבחינו בתשומת הלב המדהימה לפרטים. האמן הקדיש זמן רב לשכלול כל אלמנט שאתם רואים כאן.`,
      `מה שהופך את זה למעניין במיוחד היא הטכניקה שנעשה בה שימוש. היא הייתה חדשנית למדי בזמנה והשפיעה על אמנים רבים שבאו אחריה.`,
      `הקומפוזיציה מנתבת את העין שלכם בצורה מאוד מכוונת. שימו לב איך המבט שלכם נע באופן טבעי לאורך היצירה.`,
    ],
    extensive: [
      `תנו לי להפנות את תשומת לבכם למספר פרטים מרתקים כאן. ראשית, שימו לב לאופן שבו האמן מטפל באור ובצל - יש כאן שליטה שמגיעה רק משנים של תרגול. המרקם מרשים גם הוא; אם יכולתם לגעת, הייתם מרגישים את השכבות של העבודה שנדרשה ליצירת המשטח הזה. ופלטת הצבעים מספרת סיפור משלה - אלה לא היו בחירות אקראיות אלא החלטות מחושבות בקפידה.`,
      `יש כאן הרבה מה לפרק. הטכניקה לבדה שווה לימוד - אתם יכולים לראות היכן האמן עשה משיכות נועזות ובטוחות והיכן עבד בעדינות מדהימה. הנושא מתחבר לנושאים רחבים יותר בתולדות האמנות, והיצירה הזו בפרט הייתה משפיעה בעיצוב האופן שבו אמנים מאוחרים יותר ניגשו לנושאים דומים.`,
    ],
  };
  
  const details = language === "he" ? detailsHe : language === "es" ? detailsEs : detailsEn;
  const options = details[detailLevel];
  return options[Math.floor(Math.random() * options.length)];
}

/**
 * Generate a story or anecdote about the piece
 */
function generateStory(input: ContentGenerationInput): string {
  const { title, artist, year, description, language, durationMin } = input;
  
  // Only include story for stops 3+ minutes
  if (durationMin < 3) return "";
  
  const storiesEn = [
    `There's an interesting story behind this piece. When it was first displayed, critics weren't sure what to make of it. It challenged conventions of the time and sparked considerable debate. Today, of course, we can appreciate how ahead of its time it really was.`,
    `The creation of this work wasn't straightforward. The artist faced numerous challenges and setbacks, but persevered to create what you see before you. That determination is part of what makes this piece so meaningful.`,
    `What many visitors don't know is that this piece has traveled quite a journey to be here. It has changed hands multiple times, been exhibited around the world, and each owner added to its story. Standing here today, you're part of that continuing history.`,
    `I love sharing the backstory of this work. The artist created it during a particularly transformative period in their life, and you can sense that emotional depth when you really engage with it. It's not just art - it's a window into someone's soul.`,
  ];
  
  const storiesEs = [
    `Hay una historia interesante detrás de esta pieza. Cuando se exhibió por primera vez, los críticos no sabían qué pensar. Desafió las convenciones de la época y provocó un debate considerable.`,
    `La creación de esta obra no fue sencilla. El artista enfrentó numerosos desafíos y contratiempos, pero perseveró para crear lo que ves ante ti. Esa determinación es parte de lo que hace esta pieza tan significativa.`,
    `Lo que muchos visitantes no saben es que esta pieza ha viajado bastante para estar aquí. Ha cambiado de manos múltiples veces y ha sido exhibida alrededor del mundo.`,
    `Me encanta compartir la historia de esta obra. El artista la creó durante un período particularmente transformador en su vida, y puedes sentir esa profundidad emocional cuando realmente te conectas con ella.`,
  ];
  
  const storiesHe = [
    `יש סיפור מעניין מאחורי היצירה הזו. כשהיא הוצגה לראשונה, המבקרים לא היו בטוחים מה לחשוב עליה. היא אתגרה את המוסכמות של התקופה ועוררה ויכוח ניכר. היום, כמובן, אנחנו יכולים להעריך כמה היא הייתה מקדימה את זמנה.`,
    `יצירת העבודה הזו לא הייתה פשוטה. האמן התמודד עם אתגרים ומכשולים רבים, אבל התמיד ליצור את מה שאתם רואים לפניכם. הנחישות הזו היא חלק ממה שהופך את היצירה הזו למשמעותית כל כך.`,
    `מה שמבקרים רבים לא יודעים הוא שהיצירה הזו עברה מסע ארוך כדי להגיע לכאן. היא החליפה ידיים מספר פעמים, הוצגה ברחבי העולם, וכל בעלים הוסיף לסיפור שלה. כשאתם עומדים כאן היום, אתם חלק מההיסטוריה המתמשכת הזו.`,
    `אני אוהב לחלוק את הסיפור שמאחורי העבודה הזו. האמן יצר אותה בתקופה טרנספורמטיבית במיוחד בחייו, ואתם יכולים לחוש את העומק הרגשי הזה כשאתם באמת מתחברים אליה. זו לא רק אמנות - זו חלון לנשמה של מישהו.`,
  ];
  
  const stories = language === "he" ? storiesHe : language === "es" ? storiesEs : storiesEn;
  return stories[Math.floor(Math.random() * stories.length)];
}

/**
 * Generate observation prompts - what to look for
 */
function generateObservation(input: ContentGenerationInput): string {
  const { title, description, language, durationMin } = input;
  
  if (durationMin < 2) return "";
  
  const observationsEn = [
    `Take a moment to really look. What draws your eye first? And then, where does your gaze wander? The artist designed this journey for you.`,
    `I encourage you to step a bit closer if you can. The details at close range tell a different story than what you see from here.`,
    `Notice how this piece changes depending on where you stand. Try moving slightly to either side and watch how the perspective shifts.`,
    `Look at the edges and corners - artists often hide interesting details there that most people miss.`,
    `Pay attention to how this makes you feel. Art isn't just about what you see, but what you experience emotionally.`,
  ];
  
  const observationsEs = [
    `Tómate un momento para mirar realmente. ¿Qué atrae tu mirada primero? Y luego, ¿hacia dónde vaga tu vista? El artista diseñó este viaje para ti.`,
    `Te animo a acercarte un poco más si puedes. Los detalles de cerca cuentan una historia diferente.`,
    `Nota cómo esta pieza cambia dependiendo de dónde estés. Intenta moverte ligeramente hacia cualquier lado y observa cómo cambia la perspectiva.`,
    `Mira los bordes y las esquinas - los artistas a menudo esconden detalles interesantes ahí que la mayoría de la gente no ve.`,
    `Presta atención a cómo te hace sentir esto. El arte no se trata solo de lo que ves, sino de lo que experimentas emocionalmente.`,
  ];
  
  const observationsHe = [
    `קחו רגע להסתכל באמת. מה מושך את העין שלכם קודם? ואז, לאן נודד המבט שלכם? האמן עיצב את המסע הזה עבורכם.`,
    `אני ממליץ להתקרב קצת אם אתם יכולים. הפרטים מקרוב מספרים סיפור שונה ממה שאתם רואים מכאן.`,
    `שימו לב איך היצירה הזו משתנה בהתאם למקום שבו אתם עומדים. נסו לזוז מעט לכל צד וצפו איך הפרספקטיבה משתנה.`,
    `הסתכלו על הקצוות ועל הפינות - אמנים לעתים קרובות מסתירים שם פרטים מעניינים שרוב האנשים מפספסים.`,
    `שימו לב לאיך זה גורם לכם להרגיש. אמנות היא לא רק מה שאתם רואים, אלא מה שאתם חווים רגשית.`,
  ];
  
  const observations = language === "he" ? observationsHe : language === "es" ? observationsEs : observationsEn;
  return observations[Math.floor(Math.random() * observations.length)];
}

/**
 * Generate question prompt before moving on
 */
function generateQuestionPrompt(input: ContentGenerationInput): string {
  const { language, isLastStop } = input;
  
  if (isLastStop) {
    if (language === "he") {
      return `זו התחנה האחרונה שלנו. יש לכם שאלות על משהו שראינו היום?`;
    }
    return language === "es"
      ? `Esta es nuestra última parada. ¿Tienes alguna pregunta sobre algo que hayamos visto hoy?`
      : `This is our last stop. Do you have any questions about anything we've seen today?`;
  }
  
  const promptsEn = [
    `Before we move on, do you have any questions about what we've just seen?`,
    `Take your time here. When you're ready, or if you have any questions, just let me know.`,
    `Is there anything you'd like to know more about before we continue?`,
    `Feel free to ask any questions. I'm happy to go deeper on anything that interests you.`,
    `Any thoughts or questions before we head to our next stop?`,
  ];
  
  const promptsEs = [
    `Antes de continuar, ¿tienes alguna pregunta sobre lo que acabamos de ver?`,
    `Tómate tu tiempo aquí. Cuando estés listo, o si tienes alguna pregunta, solo avísame.`,
    `¿Hay algo que te gustaría saber más antes de continuar?`,
    `No dudes en hacer preguntas. Estoy feliz de profundizar en cualquier cosa que te interese.`,
    `¿Alguna idea o pregunta antes de ir a nuestra próxima parada?`,
  ];
  
  const promptsHe = [
    `לפני שנמשיך, יש לכם שאלות על מה שראינו הרגע?`,
    `קחו את הזמן שלכם כאן. כשאתם מוכנים, או אם יש לכם שאלות, פשוט תגידו לי.`,
    `יש משהו שהייתם רוצים לדעת עליו עוד לפני שנמשיך?`,
    `אל תהססו לשאול שאלות. אני שמח להעמיק בכל דבר שמעניין אתכם.`,
    `יש מחשבות או שאלות לפני שנמשיך לתחנה הבאה שלנו?`,
  ];
  
  const prompts = language === "he" ? promptsHe : language === "es" ? promptsEs : promptsEn;
  return prompts[Math.floor(Math.random() * prompts.length)];
}

/**
 * Extract themes from description
 */
function extractThemes(description: string): string[] {
  const themeKeywords: Record<string, string[]> = {
    "nature": ["landscape", "garden", "tree", "flower", "water", "sky", "nature", "naturaleza", "jardín"],
    "portrait": ["portrait", "face", "figure", "person", "retrato", "figura", "persona"],
    "religious": ["religious", "sacred", "divine", "biblical", "religioso", "sagrado", "divino"],
    "mythology": ["myth", "god", "goddess", "legend", "mito", "dios", "diosa", "leyenda"],
    "history": ["historical", "battle", "war", "king", "queen", "histórico", "batalla", "guerra", "rey", "reina"],
    "daily life": ["domestic", "everyday", "common", "ordinary", "cotidiano", "diario", "común"],
    "emotion": ["emotion", "feeling", "passion", "love", "sorrow", "emoción", "sentimiento", "pasión", "amor"],
    "abstraction": ["abstract", "geometric", "form", "color", "abstracto", "geométrico", "forma"],
  };
  
  const lowerDesc = description.toLowerCase();
  const foundThemes: string[] = [];
  
  for (const [theme, keywords] of Object.entries(themeKeywords)) {
    if (keywords.some(k => lowerDesc.includes(k))) {
      foundThemes.push(theme);
    }
  }
  
  return foundThemes;
}

/**
 * Main function to generate rich tour content
 */
export function generateRichTourContent(input: ContentGenerationInput): GeneratedContent {
  const { durationMin, language, audienceType = "casual", discoveryMode = true } = input;
  
  // Get audience profile for content adaptation
  const profile = getAudienceProfile(audienceType);
  
  // Adjust duration based on audience pacing
  const adjustedDuration = durationMin * profile.pacing.stopTimeMultiplier;
  
  // Calculate target word count based on duration
  const targetWords = Math.floor(adjustedDuration * WORDS_PER_MINUTE * 0.8);
  
  // Generate base content sections
  let hook = generateHook(input);
  let context = generateContext(input);
  let details = generateDetails(input);
  const story = generateStory(input);
  let observation = generateObservation(input);
  let questionPrompt = generateQuestionPrompt(input);
  
  // Optional details and analogy (for discovery mode)
  let optionalDetails = "";
  let analogy: string | null = null;
  
  // DISCOVERY MODE TRANSFORMATIONS
  if (discoveryMode) {
    // Transform hook to discovery style
    hook = generateDiscoveryHook(input.title, input.description, language);
    
    // Transform context to remove dates/names and make optional
    const contextDiscovery = transformToDiscoveryMode(context, language, true);
    context = contextDiscovery.discoveryContent;
    optionalDetails = contextDiscovery.optionalDetails;
    analogy = contextDiscovery.analogy;
    
    // Replace lecture-style observation with visual discovery
    observation = generateVisualObservation(language);
    
    // Add modern analogy if detected
    const artStyle = detectArtStyle(input.description);
    if (artStyle && !analogy) {
      analogy = getModernAnalogy(artStyle, language);
    }
    
    // Replace "question prompt" with curiosity question
    questionPrompt = getCuriosityQuestion(language);
  }
  
  // CULTURAL SENSITIVITY PROCESSING
  let culturalContext = "";
  let sensitivityLevel: "standard" | "elevated" | "high" = "standard";
  const culturalSensitivity = input.culturalSensitivity !== false; // Default to true
  
  if (culturalSensitivity) {
    // Detect what cultural context is needed
    const sensitivityNeeds = detectSensitivityNeeds(
      input.title,
      input.description,
      input.origin
    );
    sensitivityLevel = sensitivityNeeds.suggestedLevel;
    
    // Generate cultural context block if needed
    const { contextBlock } = generateCulturalContext(
      input.title,
      input.description,
      input.origin,
      language
    );
    culturalContext = contextBlock;
    
    // Soften absolute statements in all content
    context = softenAbsoluteStatements(context, language);
    details = softenAbsoluteStatements(details, language);
    
    // For elevated/high sensitivity, add hedging to interpretations
    if (sensitivityLevel !== "standard") {
      const hedge = getHedgingPhrase(language);
      // Add hedge to context if it makes interpretive claims
      if (context.length > 50) {
        const sentences = context.match(/[^.!?]+[.!?]+/g) || [context];
        if (sentences.length >= 2) {
          context = `${sentences[0]} ${hedge}, ${sentences.slice(1).join(" ").toLowerCase()}`;
        }
      }
    }
  }
  
  // AUDIENCE ADAPTATIONS
  
  // For families/kids: use playful opening
  if (audienceType === "family" || audienceType === "student") {
    const audienceOpening = getOpeningPhrase(audienceType, language);
    hook = audienceOpening;
  }
  
  // For experts: add academic references
  if (audienceType === "expert" && profile.content.includeReferences) {
    const academicTemplate = getAcademicTemplate("technique", language);
    if (academicTemplate) {
      details = `${academicTemplate} ${details}`;
    }
  }
  
  // For families: add interactive question
  let interactiveQuestion = "";
  if ((audienceType === "family" || audienceType === "student") && profile.content.includeQuestions) {
    interactiveQuestion = getInteractiveQuestion("lookFor", language);
  }
  
  // For families: add hands-on activity (for longer stops)
  let activity = "";
  if (audienceType === "family" && profile.content.includeInteractive && durationMin >= 3) {
    activity = getActivity(language);
  }
  
  // For families/casual: add fun fact intro
  let funFactIntro = "";
  if (profile.content.includeFunFacts) {
    funFactIntro = getFunFactIntro(language);
  }
  
  // Get audience-appropriate transition
  questionPrompt = getTransition(audienceType, language);
  
  // Build the full script with natural pauses
  const pause = "...";
  const sections: string[] = [hook];
  
  // Always include context
  sections.push(context);
  
  // Add fun fact intro before details for casual/family
  if (funFactIntro && profile.content.includeFunFacts) {
    sections.push(funFactIntro);
  }
  
  // Add details (length varies by audience complexity)
  if (profile.content.segmentLength !== "short") {
    sections.push(details);
  } else {
    // Shorten details for short segments
    sections.push(details.split(".").slice(0, 2).join(".") + ".");
  }
  
  // Add story for longer stops (not for quick family stops)
  if (story && durationMin >= 3 && profile.content.segmentLength !== "short") {
    sections.push(story);
  }
  
  // Add interactive question for kids/families
  if (interactiveQuestion) {
    sections.push(interactiveQuestion);
  }
  
  // Add observation prompt (for most audiences)
  if (observation && durationMin >= 2) {
    sections.push(observation);
  }
  
  // Add activity for families
  if (activity) {
    sections.push(activity);
  }
  
  // Always end with transition prompt
  sections.push(questionPrompt);
  
  // Add analogy if available (in discovery mode)
  if (analogy && discoveryMode) {
    const analogyIndex = sections.indexOf(context) + 1;
    if (analogyIndex > 0) {
      sections.splice(analogyIndex, 0, analogy);
    }
  }
  
  // Add cultural context if available (after context, before details)
  if (culturalContext && culturalSensitivity) {
    const contextIndex = sections.indexOf(context);
    if (contextIndex >= 0 && contextIndex < sections.length - 1) {
      sections.splice(contextIndex + 1, 0, culturalContext);
    }
  }
  
  // Join with pauses for natural speech rhythm
  const fullScript = sections.join(` ${pause} `);
  
  // Build optional details text for those who want more
  const optionalDetailsSection = optionalDetails || "";
  
  return {
    hook,
    context,
    details,
    story,
    observation,
    questionPrompt,
    fullScript,
    optionalDetails: optionalDetailsSection,
    analogy: analogy || undefined,
    culturalContext: culturalContext || undefined,
    sensitivityLevel,
  };
}

/**
 * Calculate how much content we need for a given duration
 */
export function calculateContentNeeded(durationMin: number): {
  targetWords: number;
  sections: string[];
} {
  const targetWords = Math.floor(durationMin * WORDS_PER_MINUTE);
  
  const sections: string[] = ["hook", "context"];
  
  if (durationMin >= 2) {
    sections.push("details", "observation");
  }
  
  if (durationMin >= 3) {
    sections.push("story");
  }
  
  sections.push("questionPrompt");
  
  return { targetWords, sections };
}
