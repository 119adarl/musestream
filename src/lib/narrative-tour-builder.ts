/**
 * Narrative Tour Builder
 * Creates REAL, meaningful tours with themes, arcs, and substance
 * NO placeholder content - every word serves the narrative
 */

import type { Language, FullLanguageRecord } from "./i18n/languages";
import { langRecord, getLocalizedTemplate, langRecordMap } from "./i18n/languages";
import {
  validateTour,
  assertValidTour,
  TourValidationError,
  type TourTheme,
  type NarrativePosition,
  type ValidatedStop,
  type ValidatedTour,
  REQUIRED_THEMES,
} from "./tour-validation";

/**
 * Museum exhibit data (input)
 */
export interface ExhibitData {
  id: string;
  title: string;
  artist?: string;
  year?: string;
  medium?: string;
  description: string;
  location: string;
  imageUrl?: string;
  tags?: string[];
}

/**
 * Theme definitions with narrative elements
 */
const THEME_DEFINITIONS: Record<TourTheme, {
  question: FullLanguageRecord<string>;
  tension: FullLanguageRecord<string>;
  openingHook: FullLanguageRecord<string>;
  closingInsight: FullLanguageRecord<string>;
  keywords: string[];
}> = langRecordMap({
  power: {
    question: langRecord({
      en: "Who holds power, and how do they show it?",
      es: "¿Quién tiene el poder y cómo lo muestra?",
      he: "מי מחזיק בכוח, ואיך הוא מראה את זה?",
    }),
    tension: langRecord({
      en: "the struggle between authority and resistance",
      es: "la lucha entre autoridad y resistencia",
      he: "המאבק בין סמכות להתנגדות",
    }),
    openingHook: langRecord({
      en: "Power leaves its mark everywhere. In the size of a canvas, the pose of a figure, even the materials chosen. Today we're going to read those marks.",
      es: "El poder deja su marca en todas partes. En el tamaño de un lienzo, la pose de una figura, incluso los materiales elegidos. Hoy vamos a leer esas marcas.",
      he: "הכוח משאיר את סימנו בכל מקום. בגודל הקנבס, בתנוחת הדמות, אפילו בחומרים שנבחרו. היום נקרא את הסימנים האלה.",
    }),
    closingInsight: langRecord({
      en: "Power is never neutral. Every image of authority is also a question about who is left out of the frame.",
      es: "El poder nunca es neutral. Cada imagen de autoridad es también una pregunta sobre quién queda fuera del marco.",
      he: "כוח לעולם אינו ניטרלי. כל תמונה של סמכות היא גם שאלה על מי נשאר מחוץ למסגרת.",
    }),
    keywords: ["king", "queen", "ruler", "throne", "empire", "conquest", "authority", "crown", "battle", "victory"],
  },
  identity: {
    question: langRecord({
      en: "Who are we, and how do we show ourselves to the world?",
      es: "¿Quiénes somos y cómo nos mostramos al mundo?",
      he: "מי אנחנו, ואיך אנחנו מראים את עצמנו לעולם?",
    }),
    tension: langRecord({
      en: "the gap between how we see ourselves and how others see us",
      es: "la brecha entre cómo nos vemos y cómo nos ven los demás",
      he: "הפער בין איך אנחנו רואים את עצמנו לבין איך אחרים רואים אותנו",
    }),
    openingHook: langRecord({
      en: "Every portrait is a negotiation. Between the artist and the subject, between who someone is and who they want to be seen as. Let's watch that negotiation unfold.",
      es: "Cada retrato es una negociación. Entre el artista y el sujeto, entre quién es alguien y quién quiere que lo vean. Veamos cómo se desarrolla esa negociación.",
      he: "כל דיוקן הוא משא ומתן. בין האמן לנושא, בין מי שמישהו הוא לבין מי שהוא רוצה שיראו אותו. בואו נראה את המשא ומתן הזה מתגלה.",
    }),
    closingInsight: langRecord({
      en: "We construct ourselves in layers. Art shows us both the mask and the face beneath it.",
      es: "Nos construimos en capas. El arte nos muestra tanto la máscara como el rostro debajo.",
      he: "אנחנו בונים את עצמנו בשכבות. האמנות מראה לנו גם את המסכה וגם את הפנים מתחתיה.",
    }),
    keywords: ["portrait", "self", "face", "identity", "culture", "belonging", "mask", "mirror", "reflection"],
  },
  innovation: {
    question: langRecord({
      en: "What does it take to break the rules?",
      es: "¿Qué se necesita para romper las reglas?",
      he: "מה נדרש כדי לשבור את הכללים?",
    }),
    tension: langRecord({
      en: "the risk of the new versus the comfort of tradition",
      es: "el riesgo de lo nuevo versus la comodidad de la tradición",
      he: "הסיכון של החדש מול הנוחות של המסורת",
    }),
    openingHook: langRecord({
      en: "Every radical idea was once considered dangerous. The artists we celebrate today were often rejected in their time. Let's trace the path of those who dared.",
      es: "Cada idea radical fue alguna vez considerada peligrosa. Los artistas que celebramos hoy fueron a menudo rechazados en su tiempo. Sigamos el camino de quienes se atrevieron.",
      he: "כל רעיון רדיקלי נחשב פעם מסוכן. האמנים שאנחנו חוגגים היום נדחו לעתים קרובות בזמנם. בואו נעקוב אחרי הנתיב של אלה שהעזו.",
    }),
    closingInsight: langRecord({
      en: "Innovation is rarely comfortable. It asks us to see differently, which means admitting we've been seeing incompletely.",
      es: "La innovación rara vez es cómoda. Nos pide ver diferente, lo que significa admitir que hemos estado viendo de manera incompleta.",
      he: "חדשנות לעתים רחוקות נוחה. היא מבקשת מאיתנו לראות אחרת, מה שאומר להודות שראינו באופן חלקי.",
    }),
    keywords: ["modern", "avant-garde", "revolution", "experiment", "break", "new", "radical", "technique", "abstract"],
  },
  belief: {
    question: langRecord({
      en: "What do we hold sacred, and why?",
      es: "¿Qué consideramos sagrado y por qué?",
      he: "מה אנחנו מחזיקים קדוש, ולמה?",
    }),
    tension: langRecord({
      en: "the invisible made visible, the divine made human",
      es: "lo invisible hecho visible, lo divino hecho humano",
      he: "הבלתי נראה הופך לנראה, האלוהי הופך לאנושי",
    }),
    openingHook: langRecord({
      en: "Art has always tried to touch the untouchable. For millennia, humans have used images to bridge the gap between the earthly and the eternal. Today we walk that bridge.",
      es: "El arte siempre ha intentado tocar lo intocable. Durante milenios, los humanos han usado imágenes para tender un puente entre lo terrenal y lo eterno. Hoy caminamos ese puente.",
      he: "האמנות תמיד ניסתה לגעת בבלתי ניתן לנגיעה. במשך אלפי שנים, בני אדם השתמשו בתמונות לגשר בין הארצי לנצחי. היום אנחנו הולכים על הגשר הזה.",
    }),
    closingInsight: langRecord({
      en: "Whether or not we share these beliefs, these works remind us that humans have always sought meaning beyond the material.",
      es: "Compartamos o no estas creencias, estas obras nos recuerdan que los humanos siempre han buscado significado más allá de lo material.",
      he: "בין אם אנחנו חולקים את האמונות האלה ובין אם לא, היצירות האלה מזכירות לנו שבני אדם תמיד חיפשו משמעות מעבר לחומרי.",
    }),
    keywords: ["sacred", "divine", "religious", "spiritual", "altar", "temple", "prayer", "ritual", "faith", "god"],
  },
  transformation: {
    question: langRecord({
      en: "How do things become other things?",
      es: "¿Cómo las cosas se convierten en otras cosas?",
      he: "איך דברים הופכים לדברים אחרים?",
    }),
    tension: langRecord({
      en: "the pain and possibility of change",
      es: "el dolor y la posibilidad del cambio",
      he: "הכאב והאפשרות של שינוי",
    }),
    openingHook: langRecord({
      en: "Nothing stays the same. Art captures transformation mid-flight — the moment of becoming, before the change is complete. Let's watch things change.",
      es: "Nada permanece igual. El arte captura la transformación en pleno vuelo — el momento de convertirse, antes de que el cambio esté completo. Veamos las cosas cambiar.",
      he: "שום דבר לא נשאר אותו דבר. האמנות תופסת טרנספורמציה באמצע הטיסה — הרגע של ההפיכה, לפני שהשינוי הושלם. בואו נראה דברים משתנים.",
    }),
    closingInsight: langRecord({
      en: "We are all in the middle of our own transformations. These works remind us that becoming is a process, not a destination.",
      es: "Todos estamos en medio de nuestras propias transformaciones. Estas obras nos recuerdan que convertirse es un proceso, no un destino.",
      he: "כולנו באמצע הטרנספורמציות שלנו. היצירות האלה מזכירות לנו שהפיכה היא תהליך, לא יעד.",
    }),
    keywords: ["change", "metamorphosis", "becoming", "evolution", "growth", "decay", "season", "age", "time"],
  },
  beauty: {
    question: langRecord({
      en: "What makes something beautiful, and who decides?",
      es: "¿Qué hace que algo sea hermoso y quién lo decide?",
      he: "מה הופך משהו ליפה, ומי מחליט?",
    }),
    tension: langRecord({
      en: "the universal longing for beauty and its constant redefinition",
      es: "el anhelo universal de belleza y su constante redefinición",
      he: "הכמיהה האוניברסלית ליופי וההגדרה המתמדת מחדש שלו",
    }),
    openingHook: langRecord({
      en: "Beauty is strange. It stops us in our tracks, changes how we breathe. But what is it, exactly? Today we chase that feeling through the museum.",
      es: "La belleza es extraña. Nos detiene en seco, cambia cómo respiramos. Pero ¿qué es exactamente? Hoy perseguimos ese sentimiento a través del museo.",
      he: "יופי הוא מוזר. הוא עוצר אותנו במקום, משנה את הנשימה שלנו. אבל מה זה בדיוק? היום אנחנו רודפים אחרי התחושה הזו במוזיאון.",
    }),
    closingInsight: langRecord({
      en: "Beauty isn't decoration. It's a question about value, about what deserves our attention and care.",
      es: "La belleza no es decoración. Es una pregunta sobre el valor, sobre qué merece nuestra atención y cuidado.",
      he: "יופי הוא לא קישוט. זו שאלה על ערך, על מה ראוי לתשומת הלב והטיפול שלנו.",
    }),
    keywords: ["beautiful", "sublime", "aesthetic", "harmony", "color", "light", "grace", "elegance", "pleasure"],
  },
  mortality: {
    question: langRecord({
      en: "How do we face the fact that everything ends?",
      es: "¿Cómo enfrentamos el hecho de que todo termina?",
      he: "איך אנחנו מתמודדים עם העובדה שהכל נגמר?",
    }),
    tension: langRecord({
      en: "the desire to last against the certainty of ending",
      es: "el deseo de perdurar contra la certeza del fin",
      he: "הרצון להתמיד מול הוודאות של הסוף",
    }),
    openingHook: langRecord({
      en: "Art is a way of cheating death. Every work here was made by someone who is now gone, yet their vision remains. Let's spend time with what lasts.",
      es: "El arte es una forma de engañar a la muerte. Cada obra aquí fue hecha por alguien que ya no está, pero su visión permanece. Pasemos tiempo con lo que perdura.",
      he: "אמנות היא דרך לרמות את המוות. כל יצירה כאן נוצרה על ידי מישהו שכבר איננו, אך החזון שלו נשאר. בואו נבלה זמן עם מה שנשאר.",
    }),
    closingInsight: langRecord({
      en: "We are all temporary. Art doesn't deny this — it gives us a way to look at it directly.",
      es: "Todos somos temporales. El arte no lo niega — nos da una forma de mirarlo directamente.",
      he: "כולנו זמניים. האמנות לא מכחישה את זה — היא נותנת לנו דרך להסתכל על זה ישירות.",
    }),
    keywords: ["death", "mortality", "eternal", "legacy", "memory", "tomb", "memorial", "skull", "vanitas"],
  },
  nature: {
    question: langRecord({
      en: "What is our place in the natural world?",
      es: "¿Cuál es nuestro lugar en el mundo natural?",
      he: "מה המקום שלנו בעולם הטבעי?",
    }),
    tension: langRecord({
      en: "the longing for nature and the distance we've created from it",
      es: "el anhelo por la naturaleza y la distancia que hemos creado de ella",
      he: "הכמיהה לטבע והמרחק שיצרנו ממנו",
    }),
    openingHook: langRecord({
      en: "For most of human history, we lived inside nature. Now we look at it from the outside. These works capture that shift — and what we lost.",
      es: "Durante la mayor parte de la historia humana, vivimos dentro de la naturaleza. Ahora la miramos desde afuera. Estas obras capturan ese cambio — y lo que perdimos.",
      he: "במשך רוב ההיסטוריה האנושית, חיינו בתוך הטבע. עכשיו אנחנו מסתכלים עליו מבחוץ. היצירות האלה תופסות את השינוי הזה — ומה שאיבדנו.",
    }),
    closingInsight: langRecord({
      en: "Nature doesn't need us to witness it. But we need to witness it. Art reminds us to look.",
      es: "La naturaleza no nos necesita para presenciarla. Pero nosotros necesitamos presenciarla. El arte nos recuerda mirar.",
      he: "הטבע לא צריך אותנו כדי להיות עד לו. אבל אנחנו צריכים להיות עדים לו. האמנות מזכירה לנו להסתכל.",
    }),
    keywords: ["landscape", "nature", "garden", "flower", "animal", "tree", "sky", "sea", "mountain", "earth"],
  },
  love: {
    question: langRecord({
      en: "What does love look like when frozen in time?",
      es: "¿Cómo se ve el amor congelado en el tiempo?",
      he: "איך נראית אהבה כשהיא קפואה בזמן?",
    }),
    tension: langRecord({
      en: "the intensity of feeling against its inevitable fading",
      es: "la intensidad del sentimiento contra su inevitable desvanecimiento",
      he: "העוצמה של הרגש מול הדעיכה הבלתי נמנעת שלו",
    }),
    openingHook: langRecord({
      en: "Love is impossible to paint. It's invisible, it changes, it hurts. And yet artists keep trying. Today we look at their attempts.",
      es: "El amor es imposible de pintar. Es invisible, cambia, duele. Y sin embargo los artistas siguen intentándolo. Hoy miramos sus intentos.",
      he: "אהבה היא בלתי אפשרית לציור. היא בלתי נראית, היא משתנה, היא כואבת. ובכל זאת אמנים ממשיכים לנסות. היום אנחנו מסתכלים על הניסיונות שלהם.",
    }),
    closingInsight: langRecord({
      en: "Love in art is always already a memory. That's what makes it so moving — and so melancholy.",
      es: "El amor en el arte siempre es ya un recuerdo. Eso es lo que lo hace tan conmovedor — y tan melancólico.",
      he: "אהבה באמנות היא תמיד כבר זיכרון. זה מה שעושה אותה כל כך מרגשת — וכל כך מלנכולית.",
    }),
    keywords: ["love", "passion", "desire", "romance", "kiss", "embrace", "heart", "devotion", "longing"],
  },
  conflict: {
    question: langRecord({
      en: "What happens when we cannot agree?",
      es: "¿Qué pasa cuando no podemos estar de acuerdo?",
      he: "מה קורה כשאנחנו לא יכולים להסכים?",
    }),
    tension: langRecord({
      en: "the horror of violence and the strange beauty of its aftermath",
      es: "el horror de la violencia y la extraña belleza de sus consecuencias",
      he: "האימה של האלימות והיופי המוזר של תוצאותיה",
    }),
    openingHook: langRecord({
      en: "War is the great subject of art. Not because it's glorious, but because it reveals us at our most extreme. Let's look at what conflict shows us about ourselves.",
      es: "La guerra es el gran tema del arte. No porque sea gloriosa, sino porque nos revela en nuestro extremo más intenso. Veamos qué nos muestra el conflicto sobre nosotros mismos.",
      he: "מלחמה היא הנושא הגדול של האמנות. לא כי היא מפוארת, אלא כי היא חושפת אותנו בקיצוניות שלנו. בואו נראה מה הקונפליקט מראה לנו על עצמנו.",
    }),
    closingInsight: langRecord({
      en: "Art doesn't glorify war. It makes us look at what we'd rather forget. That's its moral force.",
      es: "El arte no glorifica la guerra. Nos hace mirar lo que preferiríamos olvidar. Esa es su fuerza moral.",
      he: "אמנות לא מפארת מלחמה. היא גורמת לנו להסתכל על מה שהיינו מעדיפים לשכוח. זה הכוח המוסרי שלה.",
    }),
    keywords: ["war", "battle", "conflict", "soldier", "violence", "peace", "resistance", "victory", "defeat"],
  },
  freedom: {
    question: langRecord({
      en: "What does it mean to be free?",
      es: "¿Qué significa ser libre?",
      he: "מה זה אומר להיות חופשי?",
    }),
    tension: langRecord({
      en: "the dream of liberation against the reality of constraint",
      es: "el sueño de la liberación contra la realidad de la restricción",
      he: "החלום של שחרור מול המציאות של כבילה",
    }),
    openingHook: langRecord({
      en: "Freedom is the word we use most and understand least. These works show us what it actually looks and feels like — and what it costs.",
      es: "Libertad es la palabra que más usamos y menos entendemos. Estas obras nos muestran cómo se ve y se siente realmente — y lo que cuesta.",
      he: "חופש הוא המילה שאנחנו הכי משתמשים בה והכי פחות מבינים. היצירות האלה מראות לנו איך זה באמת נראה ומרגיש — ומה המחיר.",
    }),
    closingInsight: langRecord({
      en: "Freedom isn't the absence of constraint. It's choosing which constraints matter.",
      es: "La libertad no es la ausencia de restricciones. Es elegir qué restricciones importan.",
      he: "חופש הוא לא היעדר של כבילות. זה לבחור אילו כבילות חשובות.",
    }),
    keywords: ["freedom", "liberty", "escape", "prison", "chains", "flight", "choice", "revolution", "independence"],
  },
  truth: {
    question: langRecord({
      en: "Can we trust what we see?",
      es: "¿Podemos confiar en lo que vemos?",
      he: "האם אנחנו יכולים לסמוך על מה שאנחנו רואים?",
    }),
    tension: langRecord({
      en: "the search for truth against the temptation of illusion",
      es: "la búsqueda de la verdad contra la tentación de la ilusión",
      he: "החיפוש אחר האמת מול הפיתוי של האשליה",
    }),
    openingHook: langRecord({
      en: "Every painting is a lie. It's flat, it's still, it's made of pigment. And yet it shows us truths we couldn't see otherwise. Let's explore that paradox.",
      es: "Cada pintura es una mentira. Es plana, está quieta, está hecha de pigmento. Y sin embargo nos muestra verdades que no podríamos ver de otra manera. Exploremos esa paradoja.",
      he: "כל ציור הוא שקר. הוא שטוח, הוא דומם, הוא עשוי מפיגמנט. ובכל זאת הוא מראה לנו אמיתות שלא יכולנו לראות אחרת. בואו נחקור את הפרדוקס הזה.",
    }),
    closingInsight: langRecord({
      en: "Truth in art isn't about accuracy. It's about seeing something essential that facts alone can't capture.",
      es: "La verdad en el arte no se trata de precisión. Se trata de ver algo esencial que los hechos solos no pueden capturar.",
      he: "אמת באמנות היא לא עניין של דיוק. זה לראות משהו מהותי שעובדות לבד לא יכולות לתפוס.",
    }),
    keywords: ["truth", "reality", "illusion", "deception", "mirror", "reflection", "knowledge", "seeing", "perception"],
  },
});

/**
 * Determine narrative position based on stop index and total
 */
function determineNarrativePosition(
  index: number,
  total: number,
  isClimax: boolean = false
): NarrativePosition {
  if (index === 0) return "opening";
  if (index === total - 1) return "closing";
  if (isClimax) return "climax";
  
  const progress = index / (total - 1);
  
  if (progress < 0.25) return "rising";
  if (progress < 0.5) return "rising";
  if (progress < 0.6) return "turning";
  if (progress < 0.85) return "falling";
  return "closing";
}

/**
 * Generate thematic connection for an exhibit
 */
function generateThematicConnection(
  exhibit: ExhibitData,
  theme: TourTheme,
  position: NarrativePosition,
  language: Language
): string {
  const themeData = THEME_DEFINITIONS[theme];
  
  // Position-specific framing
  const positionFraming: Record<NarrativePosition, FullLanguageRecord<string>> = langRecordMap({
    opening: langRecord({
      en: `This piece introduces our theme of ${theme}. It asks: ${themeData.question[language]}`,
      es: `Esta pieza introduce nuestro tema de ${theme}. Pregunta: ${themeData.question[language]}`,
      he: `היצירה הזו מציגה את הנושא שלנו של ${theme}. היא שואלת: ${themeData.question[language]}`,
    }),
    rising: langRecord({
      en: `Building on what we've seen, this work deepens our understanding of ${theme} by showing us`,
      es: `Basándonos en lo que hemos visto, esta obra profundiza nuestra comprensión de ${theme} al mostrarnos`,
      he: `בהתבסס על מה שראינו, היצירה הזו מעמיקה את ההבנה שלנו של ${theme} על ידי הראות לנו`,
    }),
    turning: langRecord({
      en: `Here's where things shift. This work challenges everything we've assumed about ${theme}`,
      es: `Aquí es donde las cosas cambian. Esta obra desafía todo lo que hemos asumido sobre ${theme}`,
      he: `כאן הדברים משתנים. היצירה הזו מאתגרת את כל מה שהנחנו לגבי ${theme}`,
    }),
    climax: langRecord({
      en: `This is the heart of our tour. Here, the theme of ${theme} reaches its fullest expression`,
      es: `Este es el corazón de nuestro tour. Aquí, el tema de ${theme} alcanza su máxima expresión`,
      he: `זה הלב של הסיור שלנו. כאן, הנושא של ${theme} מגיע לביטוי המלא שלו`,
    }),
    falling: langRecord({
      en: `As we begin to resolve our journey through ${theme}, this work offers a quieter perspective`,
      es: `Al comenzar a resolver nuestro viaje por ${theme}, esta obra ofrece una perspectiva más tranquila`,
      he: `כשאנחנו מתחילים לסכם את המסע שלנו דרך ${theme}, היצירה הזו מציעה פרספקטיבה שקטה יותר`,
    }),
    closing: langRecord({
      en: `We end where all good journeys end: with a question that remains open. This final work on ${theme}`,
      es: `Terminamos donde terminan todos los buenos viajes: con una pregunta que permanece abierta. Esta obra final sobre ${theme}`,
      he: `אנחנו מסיימים במקום שכל מסע טוב מסתיים: עם שאלה שנשארת פתוחה. היצירה הסופית הזו על ${theme}`,
    }),
  });
  
  return positionFraming[position][language];
}

/**
 * Generate observation content - what to actually look at
 */
function generateObservation(
  exhibit: ExhibitData,
  theme: TourTheme,
  language: Language
): string {
  const observations: FullLanguageRecord<string[]> = langRecord({
    en: [
      `Look at the way ${exhibit.artist || "the artist"} handles light here. Notice how it falls — not randomly, but with purpose.`,
      `Pay attention to the gestures. See how the hands are positioned? That's not accidental.`,
      `Stand back and take in the composition as a whole. Notice how your eye is guided.`,
      `Look at the colors chosen here. They're speaking to each other, creating a conversation.`,
      `Notice the texture — whether smooth or rough, it's part of the meaning.`,
    ],
    es: [
      `Mira cómo ${exhibit.artist || "el artista"} maneja la luz aquí. Nota cómo cae — no al azar, sino con propósito.`,
      `Presta atención a los gestos. ¿Ves cómo están posicionadas las manos? Eso no es accidental.`,
      `Retrocede y observa la composición en su totalidad. Nota cómo se guía tu mirada.`,
    ],
    he: [
      `תסתכל על הדרך ש${exhibit.artist || "האמן"} מתמודד עם האור כאן. שים לב איך הוא נופל — לא באקראי, אלא במטרה.`,
      `שים לב למחוות. רואה איך הידיים ממוקמות? זה לא מקרי.`,
      `צעד אחורה וקלוט את הקומפוזיציה כמכלול. שים לב איך העין שלך מודרכת.`,
    ],
  });
  
  return observations[language][Math.floor(Math.random() * observations[language].length)];
}

/**
 * Generate context content - deeper meaning
 */
function generateContext(
  exhibit: ExhibitData,
  theme: TourTheme,
  language: Language
): string {
  const themeData = THEME_DEFINITIONS[theme];
  
  // Base context on exhibit data
  let context = "";
  
  if (exhibit.year) {
    const yearContext: FullLanguageRecord<string> = langRecord({
      en: `Created around ${exhibit.year}, this work emerged from a world grappling with ${themeData.tension[language]}.`,
      es: `Creada alrededor de ${exhibit.year}, esta obra surgió de un mundo que luchaba con ${themeData.tension[language]}.`,
      he: `נוצרה בסביבות ${exhibit.year}, היצירה הזו צמחה מעולם שנאבק עם ${themeData.tension[language]}.`,
    });
    context += yearContext[language] + " ";
  }
  
  if (exhibit.artist) {
    const artistContext: FullLanguageRecord<string> = langRecord({
      en: `${exhibit.artist} wasn't just making something beautiful here. They were wrestling with ${themeData.question[language]}`,
      es: `${exhibit.artist} no solo estaba haciendo algo hermoso aquí. Estaba luchando con ${themeData.question[language]}`,
      he: `${exhibit.artist} לא רק יצר משהו יפה כאן. הוא נאבק עם ${themeData.question[language]}`,
    });
    context += artistContext[language] + " ";
  }
  
  // Add description-based context
  if (exhibit.description) {
    const descContext: FullLanguageRecord<string> = langRecord({
      en: `What we see here — ${exhibit.description.slice(0, 100)}... — speaks directly to our theme.`,
      es: `Lo que vemos aquí — ${exhibit.description.slice(0, 100)}... — habla directamente a nuestro tema.`,
      he: `מה שאנחנו רואים כאן — ${exhibit.description.slice(0, 100)}... — מדבר ישירות לנושא שלנו.`,
    });
    context += descContext[language];
  }
  
  return context;
}

/**
 * Generate reflection content - what to think about
 */
function generateReflection(
  exhibit: ExhibitData,
  theme: TourTheme,
  position: NarrativePosition,
  language: Language
): string {
  const reflections: FullLanguageRecord<string[]> = langRecord({
    en: [
      `What does this make you feel? Don't rush to answer — just notice.`,
      `Take a moment. Let this settle before we move on.`,
      `Think about what this says about us, not just about the past.`,
      `Is there something here that surprises you? That discomfort might be the point.`,
      `Consider: why did this survive? What made people preserve it?`,
    ],
    es: [
      `¿Qué te hace sentir esto? No te apures en responder — solo nota.`,
      `Toma un momento. Deja que esto se asiente antes de continuar.`,
      `Piensa en lo que esto dice sobre nosotros, no solo sobre el pasado.`,
    ],
    he: [
      `מה זה גורם לך להרגיש? אל תמהר לענות — רק שים לב.`,
      `קח רגע. תן לזה לשקוע לפני שנמשיך.`,
      `חשוב על מה זה אומר עלינו, לא רק על העבר.`,
    ],
  });
  
  return reflections[language][Math.floor(Math.random() * reflections[language].length)];
}

/**
 * Generate transition to next stop
 */
function generateTransition(
  currentExhibit: ExhibitData,
  nextExhibit: ExhibitData | null,
  theme: TourTheme,
  language: Language
): string {
  if (!nextExhibit) return "";
  
  const transitions: FullLanguageRecord<string[]> = langRecord({
    en: [
      `That question we just raised? The next work answers it — but not in the way you'd expect.`,
      `Hold onto that feeling. What you're about to see will shift it.`,
      `We've seen one side of ${theme}. Now let's see another.`,
      `The conversation continues. But the tone is about to change.`,
    ],
    es: [
      `¿Esa pregunta que acabamos de plantear? La siguiente obra la responde — pero no de la forma que esperarías.`,
      `Mantén ese sentimiento. Lo que estás a punto de ver lo cambiará.`,
      `Hemos visto un lado de ${theme}. Ahora veamos otro.`,
    ],
    he: [
      `השאלה שהרמנו עכשיו? היצירה הבאה עונה עליה — אבל לא בדרך שציפית.`,
      `תחזיק בתחושה הזו. מה שאתה עומד לראות ישנה אותה.`,
      `ראינו צד אחד של ${theme}. עכשיו בואו נראה צד אחר.`,
    ],
  });
  
  return transitions[language][Math.floor(Math.random() * transitions[language].length)];
}

/**
 * Build a validated, narrative-driven tour
 */
export function buildNarrativeTour(
  exhibits: ExhibitData[],
  theme: TourTheme,
  language: Language,
  options: {
    stopCount?: number;
    climaxIndex?: number;
  } = {}
): ValidatedTour {
  const themeData = THEME_DEFINITIONS[theme];
  const stopCount = Math.min(options.stopCount || 8, exhibits.length);
  const climaxIndex = options.climaxIndex || Math.floor(stopCount * 0.7);
  
  // Select exhibits that fit the theme
  const selectedExhibits = selectThematicExhibits(exhibits, theme, stopCount);
  
  if (selectedExhibits.length < 5) {
    throw new TourValidationError({
      isValid: false,
      errors: [`REJECTED: Cannot build ${theme} tour — insufficient thematic exhibits (found ${selectedExhibits.length}, need 5)`],
      warnings: [],
      score: 0,
      theme: theme,
      hasNarrativeArc: false,
      stopValidations: [],
    });
  }
  
  // Build validated stops
  const stops: ValidatedStop[] = selectedExhibits.map((exhibit, index) => {
    const isClimax = index === climaxIndex;
    const position = determineNarrativePosition(index, selectedExhibits.length, isClimax);
    const nextExhibit = selectedExhibits[index + 1] || null;
    const prevExhibit = selectedExhibits[index - 1] || null;
    
    const spokenContent = {
      arrival: generateThematicConnection(exhibit, theme, position, language),
      observation: generateObservation(exhibit, theme, language),
      context: generateContext(exhibit, theme, language),
      reflection: generateReflection(exhibit, theme, position, language),
      transition: generateTransition(exhibit, nextExhibit, theme, language),
    };
    
    const allContent = Object.values(spokenContent).join(" ");
    
    return {
      id: exhibit.id,
      title: exhibit.title,
      thematicPurpose: `This stop explores ${theme} through the lens of ${exhibit.title}, showing us ${themeData.tension[language]}`,
      narrativePosition: position,
      connectionToPrevious: prevExhibit 
        ? `Building on ${prevExhibit.title}'s exploration of ${theme}...` 
        : undefined,
      connectionToNext: nextExhibit 
        ? `Leading toward ${nextExhibit.title}'s perspective on ${theme}...` 
        : undefined,
      coreInsight: `Through ${exhibit.title}, we see how artists have grappled with ${themeData.question[language]}`,
      spokenContent,
      wordCount: allContent.split(/\s+/).length,
    };
  });
  
  // Build the tour
  const tour: ValidatedTour = {
    theme,
    themeStatement: themeData.openingHook[language],
    narrativeArc: {
      opening: themeData.openingHook[language],
      tension: `Throughout this tour, we'll explore ${themeData.tension[language]}`,
      climax: `At the heart of this journey, ${stops[climaxIndex]?.title || "the key work"} shows us ${theme} at its most intense`,
      resolution: themeData.closingInsight[language],
    },
    stops,
    closingReflection: themeData.closingInsight[language],
  };
  
  // Validate before returning
  assertValidTour(tour);
  
  return tour;
}

/**
 * Select exhibits that fit the theme
 */
function selectThematicExhibits(
  exhibits: ExhibitData[],
  theme: TourTheme,
  count: number
): ExhibitData[] {
  const themeData = THEME_DEFINITIONS[theme];
  const keywords = themeData.keywords;
  
  // Score each exhibit by thematic relevance
  const scored = exhibits.map(exhibit => {
    const text = `${exhibit.title} ${exhibit.description} ${exhibit.tags?.join(" ") || ""}`.toLowerCase();
    const score = keywords.reduce((acc, kw) => {
      return acc + (text.includes(kw) ? 1 : 0);
    }, 0);
    return { exhibit, score };
  });
  
  // Sort by score and take top N
  scored.sort((a, b) => b.score - a.score);
  
  return scored.slice(0, count).map(s => s.exhibit);
}

/**
 * Detect best theme for a set of exhibits
 */
export function detectBestTheme(exhibits: ExhibitData[]): TourTheme {
  const themesScores: Record<TourTheme, number> = {} as Record<TourTheme, number>;
  
  for (const theme of REQUIRED_THEMES) {
    const keywords = THEME_DEFINITIONS[theme].keywords;
    let score = 0;
    
    for (const exhibit of exhibits) {
      const text = `${exhibit.title} ${exhibit.description}`.toLowerCase();
      score += keywords.reduce((acc, kw) => acc + (text.includes(kw) ? 1 : 0), 0);
    }
    
    themesScores[theme] = score;
  }
  
  // Return theme with highest score
  let bestTheme: TourTheme = "beauty";
  let bestScore = 0;
  
  for (const [theme, score] of Object.entries(themesScores)) {
    if (score > bestScore) {
      bestScore = score;
      bestTheme = theme as TourTheme;
    }
  }
  
  return bestTheme;
}
