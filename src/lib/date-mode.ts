/**
 * Date Mode — Couple-Specific Tour Experience
 *
 * Design philosophy:
 *   The museum is the backdrop, not the main event. The main event is the
 *   two people walking through it together. Every narration choice serves
 *   shared experience: prompts that build connection, language that creates
 *   intimacy without cringe, and pacing that leaves room for the couple
 *   to actually talk to each other.
 *
 * TONE RULES:
 *   ✓ Warm, unhurried, gently curious
 *   ✓ "you two" / "both of you" (never "you and your partner/date")
 *   ✓ Gallery-appropriate: intimate but never suggestive
 *   ✓ Prompts that reveal something about each person
 *   ✗ No pet names, no relationship references, no "romantic" framing
 *   ✗ No academic lecturing, no fact dumps
 *   ✗ No forced romance ("perfect for a date", "kiss under the painting")
 *   ✗ No pressure to perform ("tell each other what you feel")
 */

import type { Language } from "./i18n/languages";

// =============================================================================
// SHARED REFLECTION PROMPTS
// =============================================================================

/**
 * Prompts that invite two people to notice, compare, and share —
 * WITHOUT being cheesy or clinical.
 *
 * Each prompt is designed to:
 * 1. Be low-pressure (no "correct" answer)
 * 2. Reveal something personal (what you notice says something about you)
 * 3. Create a moment between the two people
 */
export const SHARED_REFLECTION_PROMPTS: Record<Language, string[]> = {
  en: [
    "Here's something worth trying — both of you look at this for a few seconds without saying anything. Then tell each other what you noticed first.",
    "I'm curious — do you two see the same thing here? Or something completely different?",
    "There's no wrong answer to this one. What mood does this put you in? See if you agree.",
    "Look at the same spot together. Now — what story is happening there?",
    "One of you probably noticed the colors first. The other noticed the shapes. Am I close?",
    "If this were hanging in your living room, would it change the feel of the place?",
    "Take a second. Point to the part that draws your eye. Don't think about it — just point.",
    "Here's a quiet question for you two: does this feel finished? Or like something's still unresolved?",
    "What would you title this if you didn't know the real name? Compare answers.",
    "This is one of those pieces where two people can stand side by side and see totally different things. What do you see?",
    "There's a small detail most people walk right past. See if either of you can find it.",
    "If you had to describe this to someone who couldn't see it — just the feeling of it — what would you say?",
    "Quick poll — what's been your favorite so far? Same one? Or different? I bet it's different.",
    "Before we keep going — if you had to go back and stand in front of one thing we've already seen, which one?",
  ],
  es: [
    "Prueben algo — los dos miren esto unos segundos sin decir nada. Luego cuéntense qué notaron primero.",
    "Me da curiosidad — ¿ven lo mismo aquí? ¿O algo completamente diferente?",
    "No hay respuesta incorrecta. ¿Qué ánimo les genera esto? Vean si coinciden.",
    "Miren el mismo punto juntos. Ahora — ¿qué historia está pasando ahí?",
    "Uno de ustedes probablemente notó los colores primero. El otro las formas. ¿Me acerco?",
    "Si esto estuviera colgado en su sala, ¿cambiaría el ambiente?",
    "Tómense un segundo. Señalen lo que les llama la atención. Sin pensarlo — solo señalen.",
    "Una pregunta tranquila para los dos: ¿esto se siente terminado? ¿O como si algo quedara sin resolver?",
    "¿Cómo lo titularían si no supieran el nombre real? Comparen respuestas.",
    "Esta es de esas obras donde dos personas pueden estar lado a lado y ver cosas totalmente diferentes.",
    "Hay un pequeño detalle que la mayoría pasa de largo. Vean si alguno lo encuentra.",
    "Si tuvieran que describir esto a alguien que no puede verlo — solo la sensación — ¿qué dirían?",
    "Encuesta rápida — ¿cuál ha sido su favorita hasta ahora? ¿La misma? Apuesto que no.",
    "Antes de seguir — si tuvieran que volver y pararse frente a algo que ya vimos, ¿cuál sería?",
  ],
  he: [
    "נסו משהו — שניכם תסתכלו על זה כמה שניות בלי לומר כלום. אחר כך תגידו אחד לשני מה שמתם לב אליו ראשון.",
    "אני סקרן — אתם רואים את אותו הדבר פה? או משהו לגמרי שונה?",
    "אין תשובה לא נכונה כאן. איזה מצב רוח זה נותן לכם? תבדקו אם אתם מסכימים.",
    "תסתכלו על אותה נקודה ביחד. עכשיו — איזה סיפור קורה שם?",
    "אחד מכם כנראה שם לב קודם לצבעים. השני לצורות. אני קרוב?",
    "אם זה היה תלוי בסלון שלכם, זה היה משנה את האווירה?",
    "קחו שנייה. תצביעו על מה שמושך לכם את העין. בלי לחשוב — פשוט תצביעו.",
    "שאלה שקטה לשניכם: זה מרגיש גמור? או שמשהו עדיין לא פתור?",
    "איך הייתם קוראים לזה אם לא ידעתם את השם האמיתי? תשוו תשובות.",
    "זו מהיצירות שבהן שני אנשים יכולים לעמוד זה לצד זה ולראות דברים שונים לגמרי.",
    "יש פרט קטן שרוב האנשים עוברים לידו. תראו אם מישהו מכם מוצא אותו.",
    "אם הייתם צריכים לתאר את זה למישהו שלא יכול לראות — רק את התחושה — מה הייתם אומרים?",
    "סקר מהיר — מה המועדפת שלכם עד עכשיו? אותו דבר? אני מהמר שלא.",
    "לפני שממשיכים — אם הייתם חוזרים לעמוד מול דבר אחד שכבר ראינו, איזה?",
  ],
};

// =============================================================================
// WHISPERED ASIDES — Intimate observations from the guide
// =============================================================================

/**
 * Short, quiet observations the guide "whispers" to the couple.
 * These feel like the guide is sharing something personal and close,
 * creating a warm pocket of intimacy in the gallery.
 */
export const WHISPERED_ASIDES: Record<Language, string[]> = {
  en: [
    "Between us — this is one of my favorite things in the entire building.",
    "I'll let you in on something. Most people walk right past this. Their loss.",
    "Here's something I've never told a group before. Look at the bottom left corner.",
    "Just between us — the story behind this one is better than the painting itself.",
    "I shouldn't play favorites, but... this one gets me every time.",
    "Can I tell you something? The first time I saw this, I stood here for ten minutes.",
    "Here's a secret — if you step back about three feet, something changes. Try it.",
    "This might sound strange, but this piece feels different depending on your mood. What's it giving you today?",
    "Okay — honest reaction only. First instinct. Love it, hate it, or somewhere in between?",
    "If I hadn't said anything, would you two have stopped here? I'm curious.",
  ],
  es: [
    "Entre nosotros — esta es una de mis cosas favoritas de todo el edificio.",
    "Les cuento un secreto. La mayoría pasa de largo. Se lo pierden.",
    "Algo que nunca le he dicho a un grupo. Miren la esquina inferior izquierda.",
    "Solo entre nosotros — la historia detrás de esta es mejor que la pintura misma.",
    "No debería tener favoritos, pero... esta me atrapa cada vez.",
    "¿Les cuento algo? La primera vez que vi esto, me quedé aquí diez minutos.",
    "Un secreto — si dan tres pasos hacia atrás, algo cambia. Pruébenlo.",
    "Puede sonar raro, pero esta pieza se siente diferente según tu ánimo. ¿Qué les da hoy?",
    "Reacción honesta. Primer instinto. ¿Les gusta, no les gusta, o algo intermedio?",
    "Si no hubiera dicho nada, ¿se habrían detenido aquí? Me da curiosidad.",
  ],
  he: [
    "בינינו — זה אחד הדברים האהובים עליי בכל הבניין.",
    "אגלה לכם משהו. רוב האנשים עוברים ליד זה בלי לעצור. ההפסד שלהם.",
    "משהו שמעולם לא סיפרתי לקבוצה. תסתכלו על הפינה השמאלית התחתונה.",
    "רק בינינו — הסיפור מאחורי זה יותר טוב מהציור עצמו.",
    "אסור לי להעדיף, אבל... הדבר הזה תופס אותי כל פעם.",
    "אני יכול לספר לכם משהו? בפעם הראשונה שראיתי את זה, עמדתי פה עשר דקות.",
    "סוד — אם תיסוגו שלושה צעדים אחורה, משהו משתנה. נסו.",
    "זה אולי נשמע מוזר, אבל היצירה הזו מרגישה אחרת בהתאם למצב הרוח שלכם. מה היא נותנת לכם היום?",
    "תגובה כנה בלבד. אינסטינקט ראשון. אוהבים, לא אוהבים, או משהו באמצע?",
    "אם לא הייתי אומר כלום, הייתם עוצרים כאן? אני סקרן.",
  ],
};

// =============================================================================
// CONNECTION-BUILDING MOMENTS — Prompts that build the couple's bond
// =============================================================================

/**
 * Deeper prompts that subtly invite vulnerability and connection.
 * These are placed at emotional peaks and reflective stops.
 *
 * NOT every stop. These are special moments — maybe 2-3 per tour.
 */
export const CONNECTION_MOMENTS: Record<Language, string[]> = {
  en: [
    "Here's a thought experiment. If you could own one piece from this room — not for money, just to live with — which one? Don't say it yet. Both think first.",
    "This artist made this in complete solitude. Something about making things alone and then sharing them with someone you trust. Think about that for a second.",
    "There's something in this piece about holding on and letting go. You don't have to say anything. Just notice what it stirs.",
    "Some art says something you haven't found words for yet. If this is doing that for either of you... just sit with it.",
    "People used to come to museums alone. Walking through one with someone changes what you see. What's different because you're here together?",
    "The person who made this wanted someone to feel something. Not everyone — just one person. I wonder what they'd think if they saw you two standing here.",
    "Art doesn't care who's looking at it. But who you're with changes what you see. What are you seeing that you wouldn't see alone?",
    "There's a version of you that exists only in museums — quieter, slower, more open. Is that version here right now?",
  ],
  es: [
    "Un experimento mental. Si pudieran tener una pieza de esta sala — no por dinero, solo para vivir con ella — ¿cuál sería? No lo digan aún. Los dos piensen primero.",
    "Este artista hizo esto en completa soledad. Algo hay sobre crear cosas solo y después compartirlas con alguien en quien confías.",
    "Hay algo en esta pieza sobre aferrarse y soltar. No tienen que decir nada. Solo noten lo que les despierta.",
    "A veces el arte dice algo para lo que aún no tienes palabras. Si esto les está haciendo eso... quédense con la sensación.",
    "La gente solía venir a museos sola. Caminar por uno con alguien cambia lo que ves. ¿Qué es diferente porque están aquí juntos?",
    "Quien hizo esto quería que alguien sintiera algo. No cualquiera — solo una persona. Me pregunto qué pensaría si los viera a los dos aquí.",
    "El arte no le importa quién lo mira. Pero con quién estás cambia lo que ves. ¿Qué están viendo que no verían solos?",
    "Hay una versión de ustedes que solo existe en museos — más lenta, más abierta. ¿Está esa versión aquí ahora?",
  ],
  he: [
    "ניסוי מחשבתי. אם יכולתם להחזיק יצירה אחת מהחדר הזה — לא בשביל הכסף, רק לחיות איתה — איזו? אל תגידו עוד. שניכם תחשבו קודם.",
    "האמן הזה יצר את זה בבדידות מוחלטת. יש משהו ביצירה בבדידות ואז בשיתוף עם מישהו שסומכים עליו.",
    "יש משהו ביצירה הזו על להחזיק ולשחרר. לא חייבים להגיד כלום. פשוט שימו לב מה זה מעורר.",
    "לפעמים אמנות אומרת משהו שעדיין לא מצאת לו מילים. אם זה קורה לאחד מכם... פשוט תישארו עם זה.",
    "אנשים נהגו לבוא למוזיאונים לבד. ללכת באחד עם מישהו משנה את מה שרואים. מה שונה כי אתם פה ביחד?",
    "מי שעשה את זה רצה שמישהו ירגיש משהו. לא כולם — רק אדם אחד. מעניין מה הם היו חושבים אם היו רואים אתכם שניכם עומדים כאן.",
    "לאמנות לא אכפת מי מסתכל עליה. אבל עם מי אתה משנה את מה שרואים. מה אתם רואים שלא הייתם רואים לבד?",
    "יש גרסה שלכם שקיימת רק במוזיאונים — שקטה יותר, איטית יותר, פתוחה יותר. היא כאן עכשיו?",
  ],
};

// =============================================================================
// DATE-MODE TRANSITIONS — Walking segments designed for couple conversation
// =============================================================================

/**
 * Walking transitions that give the couple breathing room to talk
 * and gently bridge between stops.
 */
export const DATE_TRANSITIONS: Record<Language, string[]> = {
  en: [
    "Take your time walking over. No rush — talk about what you just saw if you want.",
    "The next one's just around the corner. On the way, think about whether you agreed on that last piece.",
    "We're heading to something different now. Let that last one settle while we walk.",
    "Follow me. And if something catches your eye on the way — go ahead, stop. I'll wait.",
    "Short walk to the next stop. Use it. Sometimes the best part of a museum is the walk between things.",
    "This way. The next piece has a completely different energy. See if you both feel the shift.",
    "While we walk — did either of you change your mind about that last one? Sometimes it takes a few steps.",
    "Come this way. I want to show you something that might surprise one of you more than the other.",
  ],
  es: [
    "Tómense su tiempo caminando. Sin prisa — hablen de lo que acaban de ver si quieren.",
    "La siguiente está a la vuelta. De camino, piensen si estuvieron de acuerdo en la última pieza.",
    "Vamos hacia algo diferente. Dejen que lo anterior se asiente mientras caminamos.",
    "Síganme. Y si algo les llama la atención en el camino — deténganse. Yo espero.",
    "Caminata corta al próximo punto. Aprovéchenla. A veces lo mejor del museo es el camino entre piezas.",
    "Por aquí. La próxima pieza tiene una energía completamente diferente. Vean si ambos sienten el cambio.",
    "Mientras caminamos — ¿alguno cambió de opinión sobre la última? A veces toma unos pasos.",
    "Vengan por aquí. Quiero mostrarles algo que podría sorprender a uno más que al otro.",
  ],
  he: [
    "קחו את הזמן בהליכה. בלי לחץ — דברו על מה שראיתם אם בא לכם.",
    "הבאה ממש מעבר לפינה. בדרך, חשבו אם הסכמתם על היצירה האחרונה.",
    "אנחנו הולכים עכשיו למשהו שונה. תנו לדבר האחרון לשקוע בזמן שהולכים.",
    "לכו אחריי. ואם משהו תופס לכם את העין בדרך — תעצרו. אני אחכה.",
    "הליכה קצרה לתחנה הבאה. תנצלו אותה. לפעמים החלק הכי טוב במוזיאון הוא ההליכה בין הדברים.",
    "לכאן. ליצירה הבאה יש אנרגיה לגמרי אחרת. תראו אם שניכם מרגישים את השינוי.",
    "בזמן שאנחנו הולכים — מישהו מכם שינה דעה על הקודמת? לפעמים זה לוקח כמה צעדים.",
    "בואו לכאן. אני רוצה להראות לכם משהו שאולי יפתיע אחד מכם יותר מהשני.",
  ],
};

// =============================================================================
// DATE-MODE SILENCE — Quiet moments designed for two people
// =============================================================================

/**
 * Silence prompts for couples — framed as shared, not solitary.
 */
export const DATE_SILENCE_PROMPTS: Record<Language, string[]> = {
  en: [
    "I'm going to stop talking now. Just stand here together and look. You don't need words for this one.",
    "Sometimes the best thing I can do is get out of the way. Take a minute. Just the two of you and this.",
    "No narration for this one. Just... be here with it. Together.",
    "I'll be quiet. Look at this. If one of you wants to say something, say it. If not, that's perfect too.",
  ],
  es: [
    "Voy a dejar de hablar. Solo quédense aquí juntos y miren. No necesitan palabras para esta.",
    "A veces lo mejor que puedo hacer es quitarme del medio. Tómense un minuto. Solo ustedes dos y esto.",
    "Sin narración para esta. Solo... estén aquí con ella. Juntos.",
    "Me voy a callar. Miren esto. Si uno quiere decir algo, díganlo. Si no, también está perfecto.",
  ],
  he: [
    "אני הולך להפסיק לדבר עכשיו. פשוט עמדו פה ביחד והסתכלו. לא צריכים מילים לזה.",
    "לפעמים הדבר הכי טוב שאני יכול לעשות הוא לסלק את עצמי מהדרך. קחו דקה. רק שניכם והדבר הזה.",
    "בלי הסברים על זו. פשוט... תהיו פה איתה. ביחד.",
    "אני אשתוק. תסתכלו על זה. אם אחד מכם רוצה להגיד משהו, תגידו. אם לא, זה גם מושלם.",
  ],
};

// =============================================================================
// DATE-MODE OPENING — Welcome that sets the couple's tone
// =============================================================================

export interface DateWelcome {
  spokenText: string;
  language: Language;
}

export function buildDateWelcome(
  museumName: string,
  totalStops: number,
  durationMinutes: number,
  language: Language,
): DateWelcome {
  const templates: Record<Language, string> = {
    en: `Welcome to ${museumName}. I've picked ${totalStops} stops for you two — about ${durationMinutes} minutes total. I'll keep the talking short so you have room to actually enjoy this together. Between stops, take your time. There's no schedule. If you want to linger somewhere, linger. If you want to skip something, skip it. The best museum visits are the ones where you forget you're on a tour. Let's start.`,
    es: `Bienvenidos a ${museumName}. Elegí ${totalStops} paradas para ustedes dos — como ${durationMinutes} minutos en total. Voy a ser breve para que puedan disfrutar esto juntos. Entre paradas, tómense su tiempo. No hay horario. Si quieren quedarse más en algún lugar, quédense. Si quieren saltarse algo, salten. Las mejores visitas al museo son las que olvidas que estás en un tour. Empecemos.`,
    he: `ברוכים הבאים ל${museumName}. בחרתי ${totalStops} תחנות לשניכם — בערך ${durationMinutes} דקות בסך הכל. אני אדבר בקצרה כדי שתוכלו באמת ליהנות מזה ביחד. בין התחנות, קחו את הזמן. אין לוח זמנים. אם רוצים להישאר יותר במקום כלשהו, תישארו. אם רוצים לדלג על משהו, דלגו. הביקורים הכי טובים במוזיאון הם אלה שבהם שוכחים שאתם בסיור. בואו נתחיל.`,
  };

  return {
    spokenText: templates[language],
    language,
  };
}

// =============================================================================
// DATE-MODE CLOSING — Shared memory, not logistics
// =============================================================================

export interface DateClosing {
  spokenText: string;
  language: Language;
}

export function buildDateClosing(
  stopTitles: string[],
  museumName: string,
  language: Language,
): DateClosing {
  const mentionCount = Math.min(stopTitles.length, 3);
  const mentioned = stopTitles.slice(0, mentionCount);

  const templates: Record<Language, string> = {
    en: `That's the last stop. We went from ${mentioned[0] || "our first piece"}${mentioned[1] ? ` through ${mentioned[1]}` : ""}${mentioned[2] ? ` to ${mentioned[2]}` : ""}. Here's what I've noticed about couples in museums — you walk in as two people with the same plan, and you walk out seeing things a little differently. Not from each other. From who you were an hour ago. I wonder which piece you two will still be talking about at dinner. Not which one was "best" — which one you felt. That's the real souvenir. ${museumName} has plenty more to see if you want to wander. But honestly? Sometimes the best thing is to leave while you're still feeling something. Thank you for walking with me. Enjoy the rest of your evening together.`,
    es: `Esa fue la última parada. Fuimos desde ${mentioned[0] || "nuestra primera pieza"}${mentioned[1] ? ` pasando por ${mentioned[1]}` : ""}${mentioned[2] ? ` hasta ${mentioned[2]}` : ""}. Algo que noto en las parejas en los museos — entran como dos personas con el mismo plan y salen viendo las cosas un poco diferente. No diferente entre ustedes, sino de quienes eran hace una hora. Me pregunto cuál seguirán comentando en la cena. No cuál fue "la mejor" — cuál sintieron. Ese es el verdadero recuerdo. ${museumName} tiene mucho más si quieren explorar. Pero honestamente, a veces lo mejor es irse cuando aún sienten algo. Gracias por caminar conmigo. Disfruten el resto de su noche juntos.`,
    he: `זו הייתה התחנה האחרונה. עברנו מ${mentioned[0] || "היצירה הראשונה"}${mentioned[1] ? ` דרך ${mentioned[1]}` : ""}${mentioned[2] ? ` אל ${mentioned[2]}` : ""}. הנה מה ששמתי לב לגבי זוגות במוזיאונים — נכנסים כשני אנשים עם אותה תוכנית, ויוצאים רואים דברים קצת אחרת. לא אחד מהשני, אלא ממי שהיו לפני שעה. מעניין על איזו יצירה אתם עוד תדברו בארוחת הערב. לא איזו הייתה "הכי טובה" — איזו הרגשתם. זה המזכרת האמיתית. ל${museumName} יש הרבה יותר לראות אם רוצים לשוטט. אבל בכנות? לפעמים הדבר הכי טוב הוא לצאת כשעוד מרגישים משהו. תודה שהלכתם איתי. תהנו משאר הערב ביחד.`,
  };

  return {
    spokenText: templates[language],
    language,
  };
}

// =============================================================================
// FACT-DENSITY LIMITER — Date mode doesn't need fact dumps
// =============================================================================

/**
 * Transform authoritative declarations into shared-discovery language.
 * Date mode should invite exploration, not lecture.
 */
export function softenAuthoritativeTone(text: string, language: Language): string {
  if (language !== "en") return text; // Currently EN-only

  let result = text;
  // Transform declarations of importance into invitations
  result = result.replace(/\bThis is one of the most important\b/gi, "This is considered one of the standout");
  result = result.replace(/\bThis is the most important\b/gi, "A lot of people think this is the most significant");
  result = result.replace(/\bYou must see\b/gi, "I'd love for you two to see");
  result = result.replace(/\bOne cannot ignore\b/gi, "It's hard to miss");
  result = result.replace(/\bIt is essential to note\b/gi, "Here's something worth noticing —");
  result = result.replace(/\bThe significance of this\b/gi, "What makes this interesting");
  result = result.replace(/\bThis masterpiece\b/gi, "This piece");
  result = result.replace(/\bA masterwork of\b/gi, "A beautiful example of");
  result = result.replace(/\bscholars agree\b/gi, "most people who study this think");
  result = result.replace(/\bExperts believe\b/gi, "The thinking is");
  result = result.replace(/\bdemonstrates\b/gi, "shows");
  result = result.replace(/\bexemplifies\b/gi, "is a great example of");
  result = result.replace(/\brevered\b/gi, "loved");
  result = result.replace(/\bcommissioned\b/gi, "ordered");
  result = result.replace(/\bprocured\b/gi, "got");
  result = result.replace(/\bacquired\b/gi, "picked up");
  result = result.replace(/\bThis work\b/g, "This piece");
  result = result.replace(/\bthis work\b/g, "this piece");
  result = result.replace(/\bcreated during\b/gi, "made during");
  result = result.replace(/\bexecuted in\b/gi, "made in");
  result = result.replace(/\bdepicts\b/gi, "shows");
  result = result.replace(/\bportrays\b/gi, "shows");
  result = result.replace(/\brendered in\b/gi, "done in");
  result = result.replace(/\bchronicles\b/gi, "tells the story of");
  result = result.replace(/\bembodies\b/gi, "captures");
  result = result.replace(/\ba period of\b/gi, "a time of");
  return result;
}

/**
 * Detect and trim fact-heavy narration for date mode.
 *
 * Rules:
 *   - Max 1 date/year reference per stop
 *   - Max 1 dimension/measurement reference per stop
 *   - Remove parenthetical facts like "(oil on canvas, 72 x 58 cm)"
 *   - Remove catalogue/accession references
 *   - Keep emotional/story content intact
 */
export function trimFactsForDateMode(text: string, language: Language): string {
  let result = text;

  // Remove parenthetical dimensions/media
  result = result.replace(/\([^)]*(?:oil on|canvas|marble|bronze|cm|inches|x\s*\d)[^)]*\)/gi, "");

  // Remove accession/catalogue numbers
  result = result.replace(/\b(?:accession|catalogue|inv\.?)\s*(?:no\.?\s*)?[\w.\-]+/gi, "");

  // Limit date/year references: keep only the first year mention
  let yearCount = 0;
  result = result.replace(/\b(1[0-9]{3}|20[0-2][0-9])\b/g, (match) => {
    yearCount++;
    return yearCount <= 1 ? match : "";
  });

  // Clean up double spaces
  result = result.replace(/\s{2,}/g, " ").trim();

  return result;
}

// =============================================================================
// AWKWARD-STOP SENSITIVITY FILTER
// =============================================================================

/**
 * Detect stops that might be awkward for a date context.
 * Returns a comfort score from 0 (very awkward) to 1 (totally fine).
 *
 * Checks for:
 *   - Explicit violence/torture/death depictions
 *   - Religious martyrdom (graphic)
 *   - Nudity focused as subject (not artistic context)
 *   - Heavy grief/mourning themes
 */
const AWKWARD_PATTERNS_EN = [
  /\b(?:torture|torment|execution|beheading|crucif)/i,
  /\b(?:graphic|violent|disturbing|explicit)\b.*\b(?:scene|depict|content)/i,
  /\b(?:massacre|slaughter|mutilat)/i,
  /\b(?:death\s+of|dying|corpse|dead\s+body)/i,
];

export function getDateComfortScore(
  description: string,
  title: string,
): number {
  const combined = `${title} ${description}`.toLowerCase();
  let deductions = 0;

  for (const pattern of AWKWARD_PATTERNS_EN) {
    if (pattern.test(combined)) {
      deductions += 0.3;
    }
  }

  return Math.max(0, 1 - deductions);
}

/**
 * Generate a gentle skip suggestion for awkward stops.
 * The guide offers to move past it without making it weird.
 */
export function generateSkipSuggestion(language: Language): string {
  const suggestions: Record<Language, string[]> = {
    en: [
      "This next one's a bit intense. Want to see it, or shall we move to something lighter?",
      "Fair warning — the next piece is heavier than what we've been looking at. Your call.",
      "The next stop has some heavy subject matter. We can walk past it if you'd rather keep the mood.",
    ],
    es: [
      "La siguiente es un poco intensa. ¿Quieren verla o pasamos a algo más ligero?",
      "Aviso — la próxima pieza es más pesada que lo que hemos visto. Ustedes deciden.",
      "La siguiente parada tiene un tema fuerte. Podemos pasar de largo si prefieren mantener el ánimo.",
    ],
    he: [
      "הבאה קצת אינטנסיבית. רוצים לראות אותה, או נעבור למשהו קליל יותר?",
      "אזהרה — היצירה הבאה כבדה יותר ממה שראינו. ההחלטה שלכם.",
      "לתחנה הבאה יש נושא כבד. אפשר לעבור לידה אם מעדיפים לשמור על האווירה.",
    ],
  };

  const options = suggestions[language];
  return options[Math.floor(Math.random() * options.length)];
}

// =============================================================================
// INTIMATE OBSERVATION PROMPTS — "Look at the same detail together"
// =============================================================================

/**
 * Micro-prompts that direct both people to the same physical detail,
 * creating a shared moment of focused attention.
 */
export const INTIMATE_OBSERVATIONS: Record<Language, string[]> = {
  en: [
    "Both lean in and look at the brushwork right here. See how each stroke is visible? Someone's hand did that.",
    "Look at the eyes together. Follow where they're looking. Does it feel like they're watching you back?",
    "Stand shoulder to shoulder and look at the light in this one. Where is it coming from? There's no right answer.",
    "Focus on the hands. Both of you. Hands always tell you something the face doesn't.",
    "Step back together — far enough to see the whole thing. Now step forward. Different piece, isn't it?",
    "Look at the edges — not the center. What's happening at the margins usually tells you the real story.",
  ],
  es: [
    "Los dos acérquense y miren las pinceladas aquí. ¿Ven cómo cada trazo es visible? La mano de alguien hizo eso.",
    "Miren los ojos juntos. Sigan hacia dónde miran. ¿Sienten que les devuelven la mirada?",
    "Párense hombro con hombro y miren la luz. ¿De dónde viene? No hay respuesta correcta.",
    "Fíjense en las manos. Los dos. Las manos siempre dicen algo que la cara no.",
    "Retrocedan juntos — lo suficiente para ver todo. Ahora acérquense. Otra pieza, ¿no?",
    "Miren los bordes — no el centro. Lo que pasa en los márgenes suele ser la historia real.",
  ],
  he: [
    "שניכם תתקרבו ותסתכלו על משיכות המכחול פה. רואים איך כל משיכה נראית? יד של מישהו עשתה את זה.",
    "תסתכלו על העיניים ביחד. עקבו לאן הן מסתכלות. מרגיש שהן מסתכלות חזרה?",
    "עמדו כתף אל כתף והסתכלו על האור. מאיפה הוא בא? אין תשובה נכונה.",
    "שימו לב לידיים. שניכם. ידיים תמיד אומרות משהו שהפנים לא.",
    "סוגו אחורה ביחד — מספיק כדי לראות את הכל. עכשיו תתקרבו. יצירה אחרת, נכון?",
    "תסתכלו על השוליים — לא על המרכז. מה שקורה בשוליים בדרך כלל מספר את הסיפור האמיתי.",
  ],
};

// =============================================================================
// SHARED MEMORY ANCHORS — "Remember this one"
// =============================================================================

/**
 * Prompts that invite the couple to flag a piece as "theirs" —
 * creating a shared memory from the visit.
 */
export const MEMORY_ANCHORS: Record<Language, string[]> = {
  en: [
    "This might be the one you remember from today. Not because I said so — just because of how it landed.",
    "If you only remember one thing from this visit, this wouldn't be a bad choice.",
    "File this one away. Next time someone asks what you saw at the museum, this is the story to tell.",
    "Some pieces follow you home. I have a feeling this might be one of those.",
  ],
  es: [
    "Esta podría ser la que recuerden de hoy. No porque lo diga yo — solo por cómo les llegó.",
    "Si solo recuerdan una cosa de esta visita, esta no sería mala elección.",
    "Guarden esta. La próxima vez que alguien pregunte qué vieron en el museo, esta es la historia.",
    "Algunas piezas te siguen a casa. Tengo la sensación de que esta podría ser una de esas.",
  ],
  he: [
    "יכול להיות שזו מה שתזכרו מהיום. לא כי אמרתי — רק בגלל איך זה נחת.",
    "אם תזכרו רק דבר אחד מהביקור הזה, זו לא הייתה בחירה רעה.",
    "שמרו את זו. בפעם הבאה שמישהו ישאל מה ראיתם במוזיאון, זה הסיפור לספר.",
    "יש יצירות שעוקבות אחריכם הביתה. יש לי תחושה שזו אחת מהן.",
  ],
};

// =============================================================================
// GENTLE DISAGREEMENT PROMPTS — Invite different views without pressure
// =============================================================================

// =============================================================================
// EMOTIONAL TEMPERATURE PROMPTS — Check how the couple is doing
// =============================================================================

/**
 * Gentle mood-check prompts placed after intense stops.
 * Not logistical ("do you want to continue?") but emotional ("how did that land?").
 */
export const EMOTIONAL_TEMPERATURE: Record<Language, string[]> = {
  en: [
    "That was a heavy one. How did it land? You don't have to answer — just notice.",
    "Let that settle for a second. We can take a beat before the next one.",
    "That one hits differently depending on your mood. What mood are you two in right now?",
    "If that stirred something, let it. There's no rush to shake it off.",
  ],
  es: [
    "Esa fue intensa. ¿Cómo les cayó? No tienen que responder — solo nótenlo.",
    "Dejen que eso se asiente un segundo. Podemos tomar un respiro antes de la próxima.",
    "Esa pega diferente según el ánimo. ¿En qué ánimo están ustedes dos ahora?",
    "Si eso despertó algo, déjenlo. No hay prisa para sacudírselo.",
  ],
  he: [
    "זו הייתה כבדה. איך זה נחת? לא חייבים לענות — רק שימו לב.",
    "תנו לזה לשקוע לרגע. אפשר לקחת נשימה לפני הבאה.",
    "זו מכה אחרת בהתאם למצב הרוח. באיזה מצב רוח אתם שניכם עכשיו?",
    "אם זה העיר משהו, תנו לזה. אין לחץ להתנער.",
  ],
};

export const DISAGREEMENT_PROMPTS: Record<Language, string[]> = {
  en: [
    "I bet you two don't see the same thing here. And that's actually the interesting part.",
    "Do you agree on this one? Or is there a split? Usually the split is more fun.",
    "Here's where it gets interesting — one of you probably likes this and the other... doesn't. Tell me I'm wrong.",
    "This is the kind of piece where it's okay to disagree. Maybe even better.",
  ],
  es: [
    "Apuesto a que no ven lo mismo aquí. Y eso es lo interesante.",
    "¿Están de acuerdo en esta? ¿O hay división? Generalmente la división es más divertida.",
    "Aquí es donde se pone interesante — probablemente a uno le gusta y al otro... no. Díganme que me equivoco.",
    "Esta es de esas piezas donde está bien no estar de acuerdo. Quizás incluso mejor.",
  ],
  he: [
    "אני מהמר שאתם לא רואים את אותו הדבר פה. וזה בעצם החלק המעניין.",
    "אתם מסכימים על זו? או שיש פיצול? בדרך כלל הפיצול יותר כיף.",
    "כאן זה נהיה מעניין — כנראה שלאחד מכם זה מדבר ולשני... לא. תגידו לי שאני טועה.",
    "זו מסוג היצירות שבהן זה בסדר לא להסכים. אולי אפילו עדיף.",
  ],
};

// =============================================================================
// AMBIENT MOOD MARKERS — Comments on the space, not just the object
// =============================================================================

/**
 * Short observations about the museum environment itself.
 * Creates atmosphere and gives couples a shared sensory anchor.
 * Used sparingly — 1-2 per tour, typically at transitions.
 */
export const AMBIENT_MARKERS: Record<Language, string[]> = {
  en: [
    "Notice how quiet this room is. Museums are one of the last places where silence still feels natural.",
    "The light in here is different from the last room. That's deliberate — it changes how everything feels.",
    "Take a breath. This gallery has a different energy. Slower.",
    "Can you hear that hum? The building itself has a sound. Most people never notice.",
    "Look up for a second. The ceilings in here are worth a glance. Then come back down to the art.",
  ],
  es: [
    "Noten lo silenciosa que está esta sala. Los museos son uno de los últimos lugares donde el silencio se siente natural.",
    "La luz aquí es diferente a la de la sala anterior. Es deliberado — cambia cómo se siente todo.",
    "Respiren. Esta galería tiene otra energía. Más lenta.",
    "¿Escuchan ese zumbido? El edificio tiene su propio sonido. La mayoría nunca lo nota.",
    "Miren arriba un segundo. Los techos aquí merecen un vistazo. Luego vuelvan al arte.",
  ],
  he: [
    "שימו לב כמה שקט בחדר הזה. מוזיאונים הם אחד המקומות האחרונים שבהם שקט מרגיש טבעי.",
    "האור פה שונה מהחדר הקודם. זה מכוון — זה משנה איך הכל מרגיש.",
    "קחו נשימה. לגלריה הזו יש אנרגיה אחרת. יותר איטית.",
    "שומעים את הזמזום הזה? לבניין עצמו יש צליל. רוב האנשים אף פעם לא שמים לב.",
    "תסתכלו למעלה לרגע. התקרות פה שוות מבט. אחר כך תחזרו לאמנות.",
  ],
};

// =============================================================================
// RECIPROCAL PROMPTS — One person asks, the other answers
// =============================================================================

/**
 * Prompts where the guide asks one person to pose a question to the other.
 * Creates a turn-taking dynamic that feels like a real conversation.
 */
export const RECIPROCAL_PROMPTS: Record<Language, string[]> = {
  en: [
    "Here's a challenge. One of you ask the other: what do you think the artist was feeling? Not thinking — feeling.",
    "One of you pick a detail and show it to the other. Then explain why you picked it.",
    "Try this — one of you describe this piece in three words. The other gets to say if they agree.",
    "Ask each other: would you hang this in your home? The answer usually says something interesting.",
  ],
  es: [
    "Un reto. Uno de ustedes pregúntele al otro: ¿qué crees que sentía el artista? No pensaba — sentía.",
    "Uno elija un detalle y muéstreselo al otro. Luego explique por qué lo eligió.",
    "Prueben esto — uno describa esta pieza en tres palabras. El otro dice si está de acuerdo.",
    "Pregúntense: ¿colgarían esto en su casa? La respuesta siempre dice algo interesante.",
  ],
  he: [
    "אתגר. אחד מכם ישאל את השני: מה לדעתך הרגיש האמן? לא חשב — הרגיש.",
    "אחד מכם יבחר פרט ויראה אותו לשני. ואז יסביר למה בחר בזה.",
    "נסו ככה — אחד מכם יתאר את היצירה בשלוש מילים. השני יגיד אם הוא מסכים.",
    "תשאלו אחד את השני: הייתם תולים את זה בבית? התשובה תמיד אומרת משהו מעניין.",
  ],
};

// =============================================================================
// PROGRESSIVE INTIMACY LEVELS — Deeper prompts as the tour progresses
// =============================================================================

export type IntimacyLevel = "light" | "medium" | "deep";

/**
 * Get the intimacy level based on progress through the tour.
 * Early stops are light. Middle stops go medium. Final stops go deep.
 */
export function getIntimacyLevel(stopIndex: number, totalStops: number): IntimacyLevel {
  const progress = stopIndex / Math.max(totalStops - 1, 1);
  if (progress < 0.3) return "light";
  if (progress < 0.7) return "medium";
  return "deep";
}

/**
 * Select a prompt appropriate for the current intimacy level.
 * Light = shared observation. Medium = gentle disagreement/comparison. Deep = vulnerability/memory.
 */
export function selectDatePrompt(
  stopIndex: number,
  totalStops: number,
  language: Language,
): string | undefined {
  const level = getIntimacyLevel(stopIndex, totalStops);

  // Progressive prompt rate — escalates through the tour
  const promptRate = level === "light" ? 0.65 : level === "medium" ? 0.8 : 0.9;
  if (Math.random() > promptRate) return undefined;

  let pool: string[];
  switch (level) {
    case "light":
      pool = [
        ...SHARED_REFLECTION_PROMPTS[language].slice(0, 4),
        ...INTIMATE_OBSERVATIONS[language].slice(0, 2),
      ];
      break;
    case "medium":
      pool = [
        ...SHARED_REFLECTION_PROMPTS[language].slice(4, 8),
        ...DISAGREEMENT_PROMPTS[language],
        ...INTIMATE_OBSERVATIONS[language].slice(2),
        ...RECIPROCAL_PROMPTS[language],
      ];
      break;
    case "deep":
      pool = [
        ...CONNECTION_MOMENTS[language],
        ...MEMORY_ANCHORS[language],
        ...SHARED_REFLECTION_PROMPTS[language].slice(8),
        ...EMOTIONAL_TEMPERATURE[language],
      ];
      break;
  }

  return pool[Math.floor(Math.random() * pool.length)];
}

/** Track which ambient marker was used per tour (session-level) */
let _ambientUsedThisTour = false;

/** Reset ambient marker tracking (call at tour start) */
export function resetDateTourState(): void {
  _ambientUsedThisTour = false;
}

/**
 * Select a date-appropriate transition.
 * On one random transition, includes an ambient mood marker.
 */
export function selectDateTransition(language: Language): string {
  const pool = DATE_TRANSITIONS[language];
  const transition = pool[Math.floor(Math.random() * pool.length)];

  // Inject ambient marker once per tour (30% chance per transition until used)
  if (!_ambientUsedThisTour && Math.random() < 0.3) {
    const ambientPool = AMBIENT_MARKERS[language];
    const ambient = ambientPool[Math.floor(Math.random() * ambientPool.length)];
    _ambientUsedThisTour = true;
    return `${ambient} ${transition}`;
  }

  return transition;
}

/**
 * Select a date-appropriate silence prompt.
 */
export function selectDateSilence(language: Language): string {
  const pool = DATE_SILENCE_PROMPTS[language];
  return pool[Math.floor(Math.random() * pool.length)];
}

/**
 * Select a whispered aside.
 */
export function selectWhisperedAside(language: Language): string {
  const pool = WHISPERED_ASIDES[language];
  return pool[Math.floor(Math.random() * pool.length)];
}
