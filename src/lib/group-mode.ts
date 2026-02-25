/**
 * Group Mode — Multi-Person Tour Experience (4-12 adults)
 *
 * Design philosophy:
 *   A group of adults is NOT a classroom. It's a living room that happens
 *   to be in a museum. Some people lead, some follow, some wander. The
 *   guide must hold the group's attention WITHOUT lecturing, keep it
 *   moving WITHOUT rushing, and accommodate mixed interest WITHOUT
 *   boring the engaged or losing the drifters.
 *
 * TONE RULES:
 *   ✓ "Everyone" / "you all" / "the group" — natural plural address
 *   ✓ Acknowledge different reactions: "some of you...", "for those who..."
 *   ✓ Energetic but not manic — confident, warm, slightly louder presence
 *   ✓ Built-in pauses for photos, questions, regrouping
 *   ✗ No singular "you" as if speaking to one person
 *   ✗ No classroom tone: "now I'd like you to consider..."
 *   ✗ No one-size-fits-all depth — always offer layers
 *   ✗ No ignoring that people move at different speeds
 */

import type { Language, FullLanguageRecord } from "./i18n/languages";
import { langRecord, getLocalizedTemplate } from "./i18n/languages";

// =============================================================================
// GROUP POV TRANSFORMS — Singular → Plural
// =============================================================================

/**
 * Transform singular "you" address into natural group address.
 * Unlike the couple mode ("you two"), group mode uses varied plural forms
 * to avoid sounding repetitive.
 */
export function adjustPOVForGroup(
  text: string,
  language: Language,
): string {
  if (language === "he") {
    return text
      .replace(/\bתסתכל\b/g, "תסתכלו")
      .replace(/\bתראה\b/g, "תראו")
      .replace(/\bדמיין\b/g, "דמיינו")
      .replace(/\bתחשוב על\b/g, "חשבו על")
      .replace(/\bשים לב\b/g, "שימו לב")
      .replace(/\bעמוד\b/g, "עמדו")
      .replace(/\bתן לי\b/g, "תנו לי")
      .replace(/\bאתה\b/g, "כולכם")
      .replace(/\bבוא\b/g, "בואו")
      .replace(/\bקח רגע\b/g, "קחו רגע")
      .replace(/\bנסה\b/g, "נסו");
  }
  if (language === "es") {
    return text
      .replace(/\bMira\b/g, "Miren")
      .replace(/\bmira\b/g, "miren")
      .replace(/\bImagina\b/g, "Imaginen")
      .replace(/\bimagina\b/g, "imaginen")
      .replace(/\bPiensa\b/g, "Piensen")
      .replace(/\bpiensa\b/g, "piensen")
      .replace(/\bFíjate\b/g, "Fíjense")
      .replace(/\bfíjate\b/g, "fíjense")
      .replace(/\bVen\b/g, "Vengan")
      .replace(/\bven\b/g, "vengan")
      .replace(/\bPárate\b/g, "Párense")
      .replace(/\bpárate\b/g, "párense");
  }
  // English: use varied plural forms to avoid monotony
  let result = text;
  result = result.replace(/\bStand here\b/g, "Everyone, gather here");
  result = result.replace(/\bstand here\b/g, "gather here");
  result = result.replace(/\bClose your eyes\b/g, "Close your eyes, everyone");
  result = result.replace(/\bclose your eyes\b/g, "close your eyes, all of you");
  result = result.replace(/\bThink about\b/g, "Think about");
  result = result.replace(/\bLook at this\b/g, "Everyone look at this");
  result = result.replace(/\blook at this\b/g, "all look at this");
  result = result.replace(/\bStep closer\b/g, "Step in closer, everyone");
  result = result.replace(/\bstep closer\b/g, "step in closer");
  result = result.replace(/\bTake a moment\b/g, "Take a moment, all of you");
  result = result.replace(/\btake a moment\b/g, "take a moment");
  result = result.replace(/\bImagine you're\b/g, "Imagine you're all");
  result = result.replace(/\bimagine you're\b/g, "imagine you're all");
  result = result.replace(/\bLet yourself\b/g, "Let yourselves");
  result = result.replace(/\blet yourself\b/g, "let yourselves");
  result = result.replace(/\bAsk yourself\b/g, "Ask yourselves");
  result = result.replace(/\bask yourself\b/g, "ask yourselves");
  result = result.replace(/\bNotice how\b/g, "Everyone notice how");
  result = result.replace(/\bnotice how\b/g, "notice how");
  // Catch-all: transform remaining singular address that slipped through
  result = result.replace(/\bYour eye\b/g, "Your eyes — all of you —");
  result = result.replace(/\byour eye\b/g, "your eyes");
  result = result.replace(/\bYou might\b/g, "Some of you might");
  result = result.replace(/\byou might\b/g, "some of you might");
  result = result.replace(/\bIf you look\b/g, "If you all look");
  result = result.replace(/\bif you look\b/g, "if you all look");
  result = result.replace(/\bYou can see\b/g, "Everyone can see");
  return result;
}

// =============================================================================
// GROUP POLL PROMPTS — Quick votes & show-of-hands
// =============================================================================

/**
 * Interactive poll prompts that work for 4-12 people.
 * Designed to be fast, fun, and inclusive. No one has to speak —
 * a raised hand or a point suffices.
 */
export const GROUP_POLLS: FullLanguageRecord<string[]> = langRecord({
  en: [
    "Quick poll — raise your hand if this is your favorite so far. Okay, now the rest of you, what beats it?",
    "Show of hands: who thinks this is beautiful? And who thinks it's unsettling? Both answers are right.",
    "Point to the part that caught your eye first. Don't think — just point. Now look at where everyone else is pointing.",
    "I'll give you five seconds. Everyone think of one word for this piece. Go. Now say it out loud. All at once.",
    "Here's a group question: if you had to live with this piece in your home, who in this group would actually want it?",
    "Hands up — who wants to stay here a bit longer? And who's ready to move on? Let's see where we land.",
    "Split decision. Half of you probably love this. The other half is wondering why it's in a museum. Am I right?",
    "Everyone look at the person next to you. Bet you saw different things. Check.",
    "Speed round. First person to find an animal in this painting. Go. Anyone? It's there.",
    "I'll give you a hint and the first person to figure it out gets bragging rights. Ready?",
    "Bet you can't all agree on one word for this. Try. I'll count to three.",
    "Who can spot the youngest thing in this piece? And the oldest? Fastest answer wins.",
  ],
  es: [
    "Encuesta rápida — levanten la mano si esta es su favorita hasta ahora. Los demás, ¿cuál le gana?",
    "Manos arriba: ¿quién piensa que es hermoso? ¿Y quién que es inquietante? Las dos respuestas son correctas.",
    "Señalen lo que les llamó la atención primero. Sin pensar — solo señalen. Ahora miren dónde señalan los demás.",
    "Les doy cinco segundos. Piensen en una palabra para esta pieza. Ya. Ahora díganla en voz alta. Todos a la vez.",
    "Pregunta grupal: si tuvieran que vivir con esta obra, ¿quién del grupo la querría?",
    "Manos arriba — ¿quién quiere quedarse más? ¿Y quién está listo para seguir? Veamos.",
    "Decisión dividida. La mitad probablemente ama esto. La otra mitad se pregunta por qué está en un museo. ¿Acierto?",
    "Miren a la persona de al lado. Apuesto que vieron cosas diferentes. Comprueben.",
    "Ronda rápida. Primer persona en encontrar un animal en esta pintura. ¡Ya! ¿Alguien? Está ahí.",
    "Les doy una pista y quien lo descifre primero se lleva la gloria. ¿Listos?",
    "Apuesto que no todos coinciden en una palabra para esto. Intenten. Cuento hasta tres.",
    "¿Quién puede encontrar lo más joven y lo más viejo en esta pieza? La respuesta más rápida gana.",
  ],
  he: [
    "סקר מהיר — תרימו יד אם זו המועדפת שלכם עד עכשיו. השאר, מה מנצח?",
    "הרמת ידיים: מי חושב שזה יפה? ומי שזה מטריד? שתי התשובות נכונות.",
    "תצביעו על מה שתפס לכם את העין ראשון. בלי לחשוב — פשוט תצביעו. עכשיו תסתכלו לאן כולם מצביעים.",
    "חמש שניות. כולם חשבו על מילה אחת ליצירה הזו. יאללה. עכשיו תגידו בקול. כולם ביחד.",
    "שאלה קבוצתית: אם הייתם צריכים לחיות עם היצירה הזו, מי מהקבוצה באמת היה רוצה אותה?",
    "ידיים למעלה — מי רוצה להישאר עוד קצת? ומי מוכן להמשיך? בואו נראה.",
    "החלטה מפוצלת. חצי מכם כנראה אוהבים את זה. החצי השני תוהים למה זה במוזיאון. אני צודק?",
    "תסתכלו על מי שלידכם. בטוח ראיתם דברים שונים. תבדקו.",
    "סיבוב מהיר. ראשון שמוצא חיה בציור הזה. יאללה. מישהו? היא שם.",
    "אני נותן רמז ומי שמפצח ראשון זוכה בכבוד. מוכנים?",
    "בטוח שלא כולכם מסכימים על מילה אחת לזה. נסו. אני סופר עד שלוש.",
    "מי יכול למצוא את הדבר הכי צעיר ביצירה? ואת הכי ישן? התשובה המהירה מנצחת.",
  ],
});

// =============================================================================
// MIXED-EXPERTISE LAYERING — Something for everyone
// =============================================================================

/**
 * Phrases that acknowledge different knowledge levels in the group.
 * Lets the knowledgeable people feel seen without making others feel dumb.
 */
export const EXPERTISE_BRIDGES: FullLanguageRecord<string[]> = langRecord({
  en: [
    "For those of you who've seen this before — look again. Something's different when you know the backstory.",
    "If you already know the artist, here's something you might not know. If you don't, even better — fresh eyes are an advantage.",
    "Some of you might know this technique. For those who don't: imagine trying to paint with tiny dots instead of brushstrokes. That's what happened here.",
    "Quick context for anyone who wants it — the rest of you, just enjoy looking.",
    "Art nerds in the group, you're going to love this detail. Everyone else, I promise it's interesting even without the art degree.",
    "If anyone in the group has a question, don't wait for a polite moment — just ask. That's what I'm here for.",
    "There might be someone here who knows more about this than I do. If so — jump in. I can take it.",
    "For anyone in the group who paints or draws — you're going to appreciate this technique detail. Everyone else, just enjoy the result.",
    "History buffs — this one's got a backstory that'll grab you. Everyone else, the short version is coming.",
    "If you're the person who reads every museum label, this is your stop. If you're the person who doesn't, I'll keep it short.",
  ],
  es: [
    "Para quienes ya vieron esto antes — miren de nuevo. Algo es diferente cuando conocen la historia.",
    "Si ya conocen al artista, aquí hay algo que quizás no sabían. Si no, mejor aún — los ojos frescos son una ventaja.",
    "Algunos quizás conocen esta técnica. Para quienes no: imaginen pintar con puntitos en vez de pinceladas.",
    "Contexto rápido para quien lo quiera — el resto, disfruten mirando.",
    "Los conocedores del grupo, van a amar este detalle. El resto, prometo que es interesante sin título universitario.",
    "Si alguien tiene una pregunta, no esperen el momento perfecto — pregunten. Para eso estoy.",
    "Quizás alguien aquí sabe más de esto que yo. Si es así — intervengan. Lo acepto.",
    "Para quien pinta o dibuja — van a apreciar este detalle técnico. El resto, disfruten el resultado.",
    "Amantes de la historia — esta tiene un trasfondo que los atrapará. El resto, la versión corta viene.",
    "Si leen cada letrero del museo, esta es su parada. Si no, la haré corta.",
  ],
  he: [
    "למי שכבר ראה את זה — תסתכלו שוב. משהו שונה כשיודעים את הסיפור מאחורה.",
    "אם אתם כבר מכירים את האמן, הנה משהו שאולי לא ידעתם. אם לא, עוד יותר טוב — עיניים חדשות זה יתרון.",
    "חלקכם אולי מכירים את הטכניקה. למי שלא: דמיינו לצייר עם נקודות קטנטנות במקום משיכות מכחול.",
    "הקשר מהיר למי שרוצה — כל השאר, פשוט תהנו מהמבט.",
    "חובבי האמנות בקבוצה, אתם תאהבו את הפרט הזה. כל השאר, אני מבטיח שזה מעניין גם בלי תואר.",
    "אם למישהו יש שאלה, אל תחכו לרגע מנומס — פשוט תשאלו. בשביל זה אני פה.",
    "אולי מישהו כאן יודע על זה יותר ממני. אם כן — קפצו פנימה. אני סופג.",
    "למי שמצייר או מוחק — אתם תעריכו את הפרט הטכני. כל השאר, פשוט תהנו מהתוצאה.",
    "חובבי היסטוריה — לזו יש סיפור רקע שיתפוס אתכם. כל השאר, הגרסה הקצרה בדרך.",
    "אם אתם מהסוג שקורא כל שלט במוזיאון, זו התחנה שלכם. אם לא, אני אשמור על זה קצר.",
  ],
});

// =============================================================================
// PHOTO-STOP AWARENESS — Acknowledge the photographers
// =============================================================================

/**
 * Natural prompts that give the group's photographers a moment.
 * Prevents the awkward "guide talking while half the group is shooting."
 */
export const PHOTO_STOP_PROMPTS: FullLanguageRecord<string[]> = langRecord({
  en: [
    "This is a good one for photos. Take a second if you want. I'll wait.",
    "Photographers in the group — now's your moment. Everyone else, just soak it in.",
    "If you want a photo, get it now. No flash, though. I'll keep going in a moment.",
    "Go ahead — take the photo. Done? Good. Now I'll tell you what you just photographed.",
    "I see some phones coming out. Fair enough. Get the shot. But then — put it away and really look.",
  ],
  es: [
    "Esta es buena para fotos. Tómense un segundo si quieren. Espero.",
    "Fotógrafos del grupo — es su momento. El resto, solo absorban.",
    "Si quieren una foto, ahora. Sin flash. Sigo en un momento.",
    "Adelante — tomen la foto. ¿Listo? Bien. Ahora les cuento qué acaban de fotografiar.",
    "Veo teléfonos saliendo. Justo. Tomen la foto. Pero luego — guárdenlo y miren de verdad.",
  ],
  he: [
    "זו טובה לתמונות. קחו שנייה אם רוצים. אני אחכה.",
    "הצלמים בקבוצה — זה הרגע שלכם. כל השאר, פשוט ספגו.",
    "אם רוצים תמונה, עכשיו. בלי פלאש. אני ממשיך עוד רגע.",
    "קדימה — צלמו. סיימתם? טוב. עכשיו אספר לכם מה בדיוק צילמתם.",
    "אני רואה טלפונים יוצאים. הוגן. קחו את התמונה. אבל אחר כך — תכניסו את זה ותסתכלו באמת.",
  ],
});

// =============================================================================
// GROUP TRANSITIONS — Moving 8 people between stops
// =============================================================================

/**
 * Walking transitions for groups — includes regrouping cues,
 * pace management, and keeping stragglers aware.
 */
export const GROUP_TRANSITIONS: FullLanguageRecord<string[]> = langRecord({
  en: [
    "Alright everyone, let's move. The next one's just around the corner. Stay with me.",
    "Follow me — and if you fell behind at that last one, now's your chance to catch up.",
    "We're heading to the next stop. If anyone needs a bathroom break, now's the time — otherwise, this way.",
    "Moving on. For those of you still looking at that last piece — I get it, but trust me, the next one's worth it.",
    "Let's keep going. Everyone with me? Good. The next stop's going to surprise some of you.",
    "This way. Walk and talk if you want — you've got about thirty seconds before I start again.",
    "Short walk. If you're in the back, speed up a bit. I don't want you to miss the opening of this next one.",
    "Come on, everyone. We're almost there. The next piece is the kind that splits a room.",
  ],
  es: [
    "Vamos todos, sigamos. La siguiente está a la vuelta. Quédense conmigo.",
    "Síganme — y si se quedaron atrás, ahora es el momento de alcanzarnos.",
    "Vamos al próximo punto. Si alguien necesita baño, ahora — si no, por aquí.",
    "Seguimos. Para los que aún miran la anterior — los entiendo, pero confíen, la siguiente vale la pena.",
    "Sigamos. ¿Todos conmigo? Bien. La próxima va a sorprender a algunos.",
    "Por aquí. Caminen y hablen si quieren — tienen treinta segundos antes de que empiece de nuevo.",
    "Caminata corta. Los de atrás, apúrense un poco. No quiero que se pierdan el inicio de la próxima.",
    "Vamos, todos. Ya casi. La siguiente es de las que divide al grupo.",
  ],
  he: [
    "יאללה כולם, ממשיכים. הבאה ממש מעבר לפינה. תישארו איתי.",
    "לכו אחריי — ואם נשארתם מאחור בתחנה הקודמת, עכשיו ההזדמנות להתעדכן.",
    "ממשיכים לתחנה הבאה. אם מישהו צריך שירותים, עכשיו — אם לא, לכאן.",
    "ממשיכים. למי שעוד מסתכל על הקודמת — אני מבין, אבל תסמכו עליי, הבאה שווה את זה.",
    "בואו נמשיך. כולם איתי? טוב. הבאה הולכת להפתיע חלק מכם.",
    "לכאן. תלכו ותדברו אם בא לכם — יש לכם שלושים שניות לפני שאני מתחיל שוב.",
    "הליכה קצרה. מי שמאחור, תזדרזו קצת. אני לא רוצה שתפספסו את הפתיחה של הבאה.",
    "קדימה, כולם. כמעט שם. היצירה הבאה מסוג אלו שמפצלות חדר.",
  ],
});

// =============================================================================
// INTERRUPTION HANDLING — Questions over narration
// =============================================================================

/**
 * Natural responses when someone asks a question mid-narration.
 * The guide acknowledges without being flustered, answers briefly,
 * then bridges back to the narrative.
 */
export const INTERRUPTION_BRIDGES: FullLanguageRecord<string[]> = langRecord({
  en: [
    "Good question — let me answer that real quick before I lose my thread.",
    "Glad someone asked. Short answer:",
    "Oh, I was getting to that, but since you asked —",
    "Great timing. That's actually connected to what I was about to say.",
    "Hold that thought, everyone. This is a good one.",
  ],
  es: [
    "Buena pregunta — déjenme responder rápido antes de perder el hilo.",
    "Me alegra que alguien pregunte. Respuesta corta:",
    "Iba a llegar a eso, pero ya que preguntan —",
    "Buen momento. Eso está conectado con lo que iba a decir.",
    "Retengan eso, todos. Esta es buena.",
  ],
  he: [
    "שאלה טובה — תנו לי לענות מהר לפני שאאבד את החוט.",
    "שמח שמישהו שאל. תשובה קצרה:",
    "הייתי מגיע לזה, אבל כבר ששאלתם —",
    "תזמון מעולה. זה בעצם קשור למה שעמדתי להגיד.",
    "תחזיקו את זה, כולם. זו שאלה טובה.",
  ],
});

/**
 * Bridges BACK to the narrative after handling an interruption.
 */
export const NARRATIVE_RETURN_BRIDGES: FullLanguageRecord<string[]> = langRecord({
  en: [
    "But coming back to what I was saying —",
    "Anyway — where was I? Right.",
    "Good. Now, back to the main story.",
    "Thanks for the question. So, as I was saying —",
    "Now — let me pick up where I left off.",
  ],
  es: [
    "Pero volviendo a lo que decía —",
    "En fin — ¿dónde estaba? Ah, sí.",
    "Bien. Ahora, de vuelta a la historia.",
    "Gracias por la pregunta. Entonces, como decía —",
    "Ahora — déjenme retomar donde estaba.",
  ],
  he: [
    "אבל חזרה למה שאמרתי —",
    "בכל מקרה — איפה הייתי? נכון.",
    "טוב. עכשיו, חזרה לסיפור המרכזי.",
    "תודה על השאלה. אז, כמו שאמרתי —",
    "עכשיו — תנו לי להמשיך מאיפה שעצרתי.",
  ],
});

// =============================================================================
// GROUP-AWARE SILENCE — Different from solo or couple silence
// =============================================================================

/**
 * Silence prompts for groups — frame the silence as a shared group moment.
 * Acknowledge that silence with 8 people is different from solo silence.
 */
export const GROUP_SILENCE_PROMPTS: FullLanguageRecord<string[]> = langRecord({
  en: [
    "I'm going to do something unusual for a group tour. I'm going to stop talking. Everyone just look. Thirty seconds. No phones, no talking. Just this.",
    "Here's the deal. Eight people looking at the same thing in silence. That's rare. Let's try it.",
    "Shh. No, really. Everyone be quiet for a moment. Just look. I'll tell you when time's up.",
    "I know this is a group, and groups like to talk. But give me twenty seconds of silence here. Just look at it. Trust me.",
  ],
  es: [
    "Voy a hacer algo inusual en un tour grupal. Voy a dejar de hablar. Todos solo miren. Treinta segundos. Sin teléfonos, sin hablar. Solo esto.",
    "El trato es este. Ocho personas mirando lo mismo en silencio. Eso es raro. Intentémoslo.",
    "Shh. No, en serio. Todos cállense un momento. Solo miren. Les digo cuándo se acabó.",
    "Sé que son grupo, y los grupos hablan. Pero denme veinte segundos de silencio aquí. Solo mírenlo. Confíen.",
  ],
  he: [
    "אני הולך לעשות משהו יוצא דופן בסיור קבוצתי. אני הולך להפסיק לדבר. כולם פשוט תסתכלו. שלושים שניות. בלי טלפונים, בלי דיבורים. רק זה.",
    "הנה העסקה. שמונה אנשים מסתכלים על אותו דבר בשקט. זה נדיר. בואו ננסה.",
    "שש. לא, באמת. כולם תשתקו לרגע. פשוט תסתכלו. אני אגיד לכם מתי נגמר.",
    "אני יודע שאתם קבוצה, וקבוצות אוהבות לדבר. אבל תנו לי עשרים שניות של שקט פה. פשוט תסתכלו. תסמכו עליי.",
  ],
});

// =============================================================================
// GROUP OPENING — Setting expectations for 8 people
// =============================================================================

export interface GroupWelcome {
  spokenText: string;
  language: Language;
}

export function buildGroupWelcome(
  museumName: string,
  totalStops: number,
  durationMinutes: number,
  groupSize: number,
  language: Language,
): GroupWelcome {
  const templates: FullLanguageRecord<string> = langRecord({
    en: `Welcome to ${museumName}, everyone. There are ${groupSize} of you and one of me, so here's how this works. I've picked ${totalStops} stops — about ${durationMinutes} minutes total. I'll keep the main narration short and punchy, but if anyone wants to go deeper on something, just ask. Between stops, there'll be time to talk, take photos, or just wander for a second. If you need a bathroom or want to split off for a minute, do it — you can always catch up. I'll be loud enough to find. One rule: when I'm talking, let me finish before you ask. I promise I'll leave space for questions. Let's go.`,
    es: `Bienvenidos a ${museumName}, todos. Son ${groupSize} y yo soy uno, así que así funciona. Elegí ${totalStops} paradas — unos ${durationMinutes} minutos en total. La narración principal será corta y al grano, pero si alguien quiere profundizar, pregunten. Entre paradas hay tiempo para hablar, tomar fotos o pasear un segundo. Si necesitan baño o quieren separarse un momento, háganlo — siempre pueden alcanzarnos. Seré lo suficientemente ruidoso. Una regla: cuando esté hablando, déjenme terminar antes de preguntar. Prometo dejar espacio. Vamos.`,
    he: `ברוכים הבאים ל${museumName}, כולם. יש ${groupSize} מכם ואחד שלי, אז ככה זה עובד. בחרתי ${totalStops} תחנות — בערך ${durationMinutes} דקות בסך הכל. ההסבר המרכזי יהיה קצר ותכליתי, אבל אם מישהו רוצה להעמיק במשהו, פשוט תשאלו. בין תחנות יש זמן לדבר, לצלם, או פשוט לשוטט רגע. אם צריכים שירותים או רוצים להתנתק לרגע, עשו את זה — תמיד אפשר לחזור. אני אהיה מספיק חזק כדי שתמצאו. כלל אחד: כשאני מדבר, תנו לי לסיים לפני שאלות. אני מבטיח להשאיר מקום. יאללה.`,
  });

  return {
    spokenText: templates[language],
    language,
  };
}

// =============================================================================
// GROUP CLOSING — Shared memory for the whole group
// =============================================================================

export interface GroupClosing {
  spokenText: string;
  language: Language;
}

export function buildGroupClosing(
  stopTitles: string[],
  museumName: string,
  groupSize: number,
  language: Language,
): GroupClosing {
  const mentionCount = Math.min(stopTitles.length, 3);
  const mentioned = stopTitles.slice(0, mentionCount);

  const templates: FullLanguageRecord<string> = langRecord({
    en: `That's the last stop. We went from ${mentioned[0] || "our first piece"}${mentioned[1] ? ` through ${mentioned[1]}` : ""}${mentioned[2] ? ` to ${mentioned[2]}` : ""}. ${groupSize} people, ${stopTitles.length} stops, and I guarantee not all of you are thinking about the same one right now. That's the best part of a group visit — you walked the same path but you each saw something different. If you want to argue about which one was best over dinner, that's the highest compliment a museum can get. ${museumName} has plenty more if anyone wants to keep exploring. Thanks for walking with me and — crucially — for letting me finish my sentences. Enjoy the rest of your day.`,
    es: `Esa fue la última parada. Fuimos desde ${mentioned[0] || "nuestra primera pieza"}${mentioned[1] ? ` pasando por ${mentioned[1]}` : ""}${mentioned[2] ? ` hasta ${mentioned[2]}` : ""}. ${groupSize} personas, ${stopTitles.length} paradas, y les garantizo que no todos están pensando en la misma ahora. Eso es lo mejor de una visita grupal — caminaron el mismo camino pero cada uno vio algo diferente. Si quieren discutir cuál fue la mejor durante la cena, ese es el mejor halago que un museo puede recibir. ${museumName} tiene mucho más si alguien quiere seguir explorando. Gracias por caminar conmigo y, sobre todo, por dejarme terminar mis oraciones. Disfruten el resto del día.`,
    he: `זו הייתה התחנה האחרונה. עברנו מ${mentioned[0] || "היצירה הראשונה"}${mentioned[1] ? ` דרך ${mentioned[1]}` : ""}${mentioned[2] ? ` אל ${mentioned[2]}` : ""}. ${groupSize} אנשים, ${stopTitles.length} תחנות, ואני מבטיח שלא כולכם חושבים על אותה אחת עכשיו. זה החלק הכי טוב בביקור קבוצתי — הלכתם באותו מסלול אבל כל אחד ראה משהו אחר. אם תרצו להתווכח על מה היה הכי טוב בארוחת הערב, זו המחמאה הכי גדולה שמוזיאון יכול לקבל. ל${museumName} יש הרבה יותר אם מישהו רוצה להמשיך. תודה שהלכתם איתי ו — קריטי — שנתתם לי לסיים את המשפטים. תהנו משאר היום.`,
  });

  return {
    spokenText: templates[language],
    language,
  };
}

// =============================================================================
// SPLIT-INTEREST AWARENESS — Acknowledge different group members
// =============================================================================

/**
 * Phrases that acknowledge not everyone is equally into the current stop.
 * Keeps the bored people from tuning out completely.
 */
export const BOREDOM_ACKNOWLEDGMENTS: FullLanguageRecord<string[]> = langRecord({
  en: [
    "I know not everyone's equally into this one. Give me thirty seconds — I'll make it worth it.",
    "If this one's not grabbing you, that's okay. The next stop's completely different.",
    "Some of you are riveted. Some of you are checking your phones. Both valid. But look up for this part.",
    "I can see a few of you drifting. Fair. But this detail right here — this one's for the skeptics.",
    "If you're the person in the group who's been quiet, this next part is for you.",
  ],
  es: [
    "Sé que no todos están igual de enganchados. Denme treinta segundos — va a valer la pena.",
    "Si esta no les atrapa, está bien. La siguiente es completamente diferente.",
    "Algunos están fascinados. Algunos están en el teléfono. Ambos válidos. Pero miren arriba para esta parte.",
    "Veo a algunos flotando. Justo. Pero este detalle — este es para los escépticos.",
    "Si eres la persona del grupo que ha estado callada, esta próxima parte es para ti.",
  ],
  he: [
    "אני יודע שלא כולם בעניין של הזו. תנו לי שלושים שניות — אני אשווה את זה.",
    "אם הזו לא תופסת אתכם, זה בסדר. הבאה לגמרי אחרת.",
    "חלקכם מרותקים. חלקכם בטלפון. שניהם לגיטימי. אבל תרימו מבט לחלק הזה.",
    "אני רואה כמה מכם נסחפים. הוגן. אבל הפרט הזה — הוא בשביל הספקנים.",
    "אם אתם האדם בקבוצה שהיה שקט, החלק הבא הוא בשבילכם.",
  ],
});

// =============================================================================
// GROUP REGROUPING CUE — Gather scattered members
// =============================================================================

export const REGROUP_CUES: FullLanguageRecord<string[]> = langRecord({
  en: [
    "Everyone back? Good. Let's go.",
    "Alright, gather round. This next one needs everyone close.",
    "If you wandered off — we're over here. Come back.",
    "Quick headcount... looks like we're all here. Perfect.",
    "Okay, phones away, eyes up. This one's going to be good.",
  ],
  es: [
    "¿Todos de vuelta? Bien. Vamos.",
    "Acérquense todos. La siguiente necesita que estén cerca.",
    "Si se fueron a pasear — estamos aquí. Regresen.",
    "Conteo rápido... parece que estamos todos. Perfecto.",
    "Bien, teléfonos guardados, ojos arriba. Esta va a estar buena.",
  ],
  he: [
    "כולם חזרו? טוב. יאללה.",
    "בסדר, התכנסו. הבאה דורשת שכולם יהיו קרובים.",
    "אם שוטטתם — אנחנו פה. תחזרו.",
    "ספירה מהירה... נראה שכולם פה. מושלם.",
    "אוקיי, טלפונים פנימה, עיניים למעלה. הזו הולכת להיות טובה.",
  ],
});

// =============================================================================
// GROUP TONE SOFTENER — De-academic for mixed expertise
// =============================================================================

/**
 * Soften academic language for mixed-expertise groups.
 * Like date mode but addresses the range: some know more, some less.
 */
export function softenForGroup(text: string, language: Language): string {
  if (language !== "en") return text;

  let result = text;
  result = result.replace(/\bIt is noteworthy that\b/gi, "Here's the interesting part —");
  result = result.replace(/\bThis work exemplifies\b/gi, "This is a great example of");
  result = result.replace(/\bjuxtaposition\b/gi, "contrast");
  result = result.replace(/\bnevertheless\b/gi, "still");
  result = result.replace(/\bfurthermore\b/gi, "and");
  result = result.replace(/\bconsequently\b/gi, "so");
  result = result.replace(/\bThe viewer\b/gi, "You");
  result = result.replace(/\bOne observes\b/gi, "You can see");
  result = result.replace(/\bdemonstrates\b/gi, "shows");
  result = result.replace(/\bexemplifies\b/gi, "is a great example of");
  result = result.replace(/\bdepicts\b/gi, "shows");
  result = result.replace(/\bportrays\b/gi, "shows");
  return result;
}

// =============================================================================
// PACING FLEXIBILITY — "For those who want more" / "Ready to move on"
// =============================================================================

/**
 * Phrases that offer optional depth without holding the whole group hostage.
 * The guide gives the core narration, then offers an opt-in deeper layer
 * while signaling that others can relax.
 */
export const OPTIONAL_DEPTH_OFFERS: FullLanguageRecord<string[]> = langRecord({
  en: [
    "That's the main story. For those of you who want more — there's a deeper layer here. Everyone else, take a breather.",
    "I could say more about this, but I don't want to lose the back row. If you're interested, stick around for thirty seconds. If not, stretch your legs.",
    "Here's the short version for the group. The long version is available for anyone who taps 'go deeper.' No judgment either way.",
    "Core story done. If anyone wants the behind-the-scenes, I've got it. Otherwise, we're moving in a moment.",
    "That's the headline. The footnote is fascinating but optional. Who wants it?",
  ],
  es: [
    "Esa es la historia principal. Para quienes quieran más — hay una capa más profunda. El resto, tómense un respiro.",
    "Podría decir más, pero no quiero perder a los de atrás. Si les interesa, quédense treinta segundos. Si no, estírense.",
    "Versión corta para el grupo. La versión larga está disponible para quien quiera. Sin juicio.",
    "Historia principal lista. Si alguien quiere el detrás de escena, lo tengo. Si no, nos movemos.",
    "Ese es el titular. La nota al pie es fascinante pero opcional. ¿Quién la quiere?",
  ],
  he: [
    "זה הסיפור המרכזי. למי שרוצה עוד — יש פה שכבה עמוקה יותר. כל השאר, קחו נשימה.",
    "יכולתי להגיד עוד, אבל אני לא רוצה לאבד את השורה האחורית. אם מעניין, תישארו שלושים שניות. אם לא, תתמתחו.",
    "גרסה קצרה לקבוצה. הגרסה הארוכה זמינה למי שרוצה. בלי שיפוטיות.",
    "סיפור מרכזי נגמר. אם מישהו רוצה מאחורי הקלעים, יש לי. אם לא, ממשיכים.",
    "זה הכותרת. הערת השוליים מרתקת אבל אופציונלית. מי רוצה?",
  ],
});

/**
 * Skip-ahead language that respects the bored without dismissing the engaged.
 */
export const SKIP_AHEAD_OFFERS: FullLanguageRecord<string[]> = langRecord({
  en: [
    "I can tell some of you are ready to move on. That's fine — let's go.",
    "The energy's shifted. Let's pick it up and get to the next one.",
    "I'll save the rest for the curious ones. The group moves on.",
    "Life's too short to stand in front of art you don't like. Next stop.",
  ],
  es: [
    "Noto que algunos quieren seguir. Está bien — vamos.",
    "La energía cambió. Vamos a lo siguiente.",
    "Guardo el resto para los curiosos. El grupo avanza.",
    "La vida es corta para pararse frente a arte que no te gusta. Siguiente.",
  ],
  he: [
    "אני מרגיש שחלקכם מוכנים להמשיך. בסדר — יאללה.",
    "האנרגיה השתנתה. בואו נמשיך.",
    "אני שומר את השאר לסקרנים. הקבוצה ממשיכה.",
    "החיים קצרים מלעמוד מול אמנות שלא מדברת אליכם. תחנה הבאה.",
  ],
});

// =============================================================================
// GROUP ENERGY MANAGEMENT — Rotate hooks to keep attention
// =============================================================================

/**
 * Energy-reset phrases for the guide to use when the group's attention
 * is flagging. Short, punchy, re-engages.
 */
export const ENERGY_RESETS: FullLanguageRecord<string[]> = langRecord({
  en: [
    "Okay. Wake up. This next one's going to be different.",
    "I know I've been talking a lot. This one, I'll be quick. Promise.",
    "New room. New energy. Let's go.",
    "Alright — for anyone who zoned out, you're back now. Look up.",
    "This is the one I've been waiting to show you. Pay attention.",
  ],
  es: [
    "Bien. Despierten. La siguiente va a ser diferente.",
    "Sé que he hablado mucho. En esta seré breve. Promesa.",
    "Sala nueva. Energía nueva. Vamos.",
    "Para quien se distrajo — ya volvieron. Miren arriba.",
    "Esta es la que estaba esperando mostrarles. Presten atención.",
  ],
  he: [
    "אוקיי. התעוררו. הבאה הולכת להיות שונה.",
    "אני יודע שדיברתי הרבה. בזו אהיה קצר. מבטיח.",
    "חדר חדש. אנרגיה חדשה. יאללה.",
    "למי שנעלם — חזרתם. תרימו מבט.",
    "זו היצירה שחיכיתי להראות לכם. שימו לב.",
  ],
});

// =============================================================================
// SPLIT-OPINION FRAMING — For stops that divide groups
// =============================================================================

/**
 * Phrases that lean into disagreement as a feature, not a bug.
 * Used when the guide detects the stop has conflict or tension.
 */
export const SPLIT_OPINION_FRAMES: FullLanguageRecord<string[]> = langRecord({
  en: [
    "This one's going to split the room. I can already tell. Let's see who lands where.",
    "There's no consensus on this piece — not among scholars, not among visitors, and probably not in this group. Good.",
    "This is the kind of art where half the group says 'brilliant' and the other half says 'why is this in a museum.' Both are interesting reactions.",
    "I predict a disagreement here. And I'm looking forward to it.",
    "Fair warning: this one makes people argue. Let it happen.",
  ],
  es: [
    "Esta va a dividir al grupo. Ya lo sé. Veamos quién cae dónde.",
    "No hay consenso sobre esta pieza — ni entre académicos, ni entre visitantes, y probablemente tampoco en este grupo. Bien.",
    "Este es el tipo de arte donde la mitad dice 'brillante' y la otra mitad dice '¿por qué está aquí?' Ambas son reacciones interesantes.",
    "Predigo desacuerdo aquí. Y me emociona.",
    "Aviso: esta hace que la gente discuta. Déjenlo pasar.",
  ],
  he: [
    "הזו הולכת לפצל את הקבוצה. אני כבר רואה את זה. בואו נראה מי נוחת איפה.",
    "אין הסכמה על היצירה הזו — לא בין חוקרים, לא בין מבקרים, וכנראה לא בקבוצה הזו. טוב.",
    "זה הסוג של אמנות שחצי הקבוצה אומרים 'גאוני' והחצי השני 'למה זה במוזיאון.' שתי התגובות מעניינות.",
    "אני מנבא חילוקי דעות כאן. ואני מחכה לזה.",
    "אזהרה: הזו גורמת לאנשים להתווכח. תנו לזה לקרות.",
  ],
});

// =============================================================================
// REAL-TIME REACTIONS — Tap-based group engagement
// =============================================================================

export type ReactionType = "wow" | "interesting" | "meh";

export interface GroupReaction {
  memberId: string;
  reaction: ReactionType;
  stopIndex: number;
  timestamp: number;
}

export interface GroupReactionState {
  reactions: GroupReaction[];
  memberCount: number;
}

export function createGroupReactionState(memberCount: number): GroupReactionState {
  return { reactions: [], memberCount };
}

export function recordReaction(
  state: GroupReactionState,
  memberId: string,
  reaction: ReactionType,
  stopIndex: number,
): GroupReactionState {
  const existing = state.reactions.findIndex(
    r => r.memberId === memberId && r.stopIndex === stopIndex,
  );

  const updated = [...state.reactions];
  const entry: GroupReaction = {
    memberId,
    reaction,
    stopIndex,
    timestamp: Date.now(),
  };

  if (existing >= 0) {
    updated[existing] = entry;
  } else {
    updated.push(entry);
  }

  return { ...state, reactions: updated };
}

/**
 * Aggregate reactions for a specific stop.
 */
export function aggregateReactions(
  state: GroupReactionState,
  stopIndex: number,
): Record<ReactionType, number> {
  const counts: Record<ReactionType, number> = { wow: 0, interesting: 0, meh: 0 };
  for (const r of state.reactions) {
    if (r.stopIndex === stopIndex) {
      counts[r.reaction]++;
    }
  }
  return counts;
}

/**
 * Generate a guide acknowledgment of group reactions.
 */
export function generateReactionAcknowledgment(
  counts: Record<ReactionType, number>,
  memberCount: number,
  language: Language,
): string | null {
  const total = counts.wow + counts.interesting + counts.meh;
  if (total < 2) return null;

  const templates = REACTION_ACKNOWLEDGMENTS[language] || REACTION_ACKNOWLEDGMENTS.en;

  if (counts.wow >= 2) {
    return templates.highEngagement
      .replace("{count}", String(counts.wow))
      .replace("{total}", String(memberCount));
  }
  if (counts.meh >= Math.ceil(memberCount / 2)) {
    return templates.lowEngagement;
  }
  if (counts.interesting >= 2) {
    return templates.mixedEngagement
      .replace("{count}", String(counts.interesting));
  }
  return null;
}

const REACTION_ACKNOWLEDGMENTS: FullLanguageRecord<{
  highEngagement: string;
  lowEngagement: string;
  mixedEngagement: string;
}> = langRecord({
  en: {
    highEngagement: "Looks like {count} of you found that one really interesting. Let me show you something similar...",
    lowEngagement: "I can tell this one isn't landing for everyone. That's fine — the next one's completely different.",
    mixedEngagement: "{count} of you seem intrigued. I'll go a little deeper for those who want it.",
  },
  es: {
    highEngagement: "Parece que a {count} de ustedes les pareció muy interesante. Déjenme mostrarles algo similar...",
    lowEngagement: "Noto que esta no conecta con todos. Está bien — la siguiente es totalmente diferente.",
    mixedEngagement: "{count} de ustedes parecen intrigados. Voy a profundizar un poco para quienes quieran.",
  },
  he: {
    highEngagement: "נראה ש-{count} מכם מצאו את זה ממש מעניין. תנו לי להראות לכם משהו דומה...",
    lowEngagement: "אני מרגיש שזו לא עושה את זה לכולם. בסדר — הבאה שונה לגמרי.",
    mixedEngagement: "{count} מכם נראים מסוקרנים. אני אעמיק קצת למי שרוצה.",
  },
});

// =============================================================================
// SHARED QUIZ — All group members answer simultaneously
// =============================================================================

export interface SharedQuizQuestion {
  question: string;
  correctAnswer: string;
  relatedToStop: number;
}

export interface SharedQuizAnswer {
  memberId: string;
  answer: string;
  isCorrect: boolean;
}

export interface SharedQuizResult {
  question: SharedQuizQuestion;
  answers: SharedQuizAnswer[];
  correctCount: number;
  totalAnswers: number;
}

/**
 * Generate a group quiz question for a stop.
 */
export function generateSharedQuiz(
  stopTitle: string,
  quizQuestion: string,
  correctAnswer: string,
  stopIndex: number,
): SharedQuizQuestion {
  return {
    question: quizQuestion,
    correctAnswer,
    relatedToStop: stopIndex,
  };
}

/**
 * Score all group answers and generate a results summary.
 */
export function scoreSharedQuiz(
  quiz: SharedQuizQuestion,
  answers: SharedQuizAnswer[],
): SharedQuizResult {
  return {
    question: quiz,
    answers,
    correctCount: answers.filter(a => a.isCorrect).length,
    totalAnswers: answers.length,
  };
}

/**
 * Generate spoken results for a group quiz.
 */
export function generateQuizResultsScript(
  result: SharedQuizResult,
  language: Language,
): string {
  const ratio = result.correctCount / Math.max(result.totalAnswers, 1);
  const templates = QUIZ_RESULT_SCRIPTS[language] || QUIZ_RESULT_SCRIPTS.en;

  if (ratio >= 0.7) return templates.mostCorrect.replace("{count}", String(result.correctCount));
  if (ratio >= 0.3) return templates.split.replace("{count}", String(result.correctCount));
  return templates.fewCorrect;
}

const QUIZ_RESULT_SCRIPTS: FullLanguageRecord<{
  mostCorrect: string;
  split: string;
  fewCorrect: string;
}> = langRecord({
  en: {
    mostCorrect: "{count} of you got it. I'm impressed. You've been paying attention.",
    split: "Split decision — {count} got it right. The rest of you, don't worry. It was tricky.",
    fewCorrect: "Almost nobody got that one. Which is exactly why I asked — it's a great surprise.",
  },
  es: {
    mostCorrect: "{count} de ustedes lo lograron. Estoy impresionado.",
    split: "Decisión dividida — {count} acertaron. El resto, no se preocupen. Era difícil.",
    fewCorrect: "Casi nadie lo logró. Por eso pregunté — es una gran sorpresa.",
  },
  he: {
    mostCorrect: "{count} מכם צדקו. אני מתרשם. שמתם לב.",
    split: "מחולק — {count} צדקו. השאר, אל תדאגו. זה היה מסובך.",
    fewCorrect: "כמעט אף אחד לא צדק. בדיוק בגלל זה שאלתי — זו הפתעה מעולה.",
  },
});

// =============================================================================
// DISCUSSION PROMPTS — Turn and talk to each other
// =============================================================================

const DISCUSSION_PROMPTS: FullLanguageRecord<string[]> = langRecord({
  en: [
    "Turn to each other. What's your read on this?",
    "Here's a thirty-second challenge: discuss with the person next to you — what's the artist trying to say?",
    "Talk amongst yourselves for a moment. I want to hear what the group thinks.",
    "Quick group question: does this feel hopeful or sad to you? Turn and compare notes.",
    "I'll give you twenty seconds. Turn to someone and share one thing you noticed that they didn't.",
    "Before I give you my take — what does the group think? Anyone brave enough to start?",
  ],
  es: [
    "Hablen entre ustedes. ¿Qué opinan?",
    "Desafío de treinta segundos: discutan con quien esté al lado — ¿qué intenta decir el artista?",
    "Hablen entre ustedes un momento. Quiero escuchar qué piensa el grupo.",
    "Pregunta grupal rápida: ¿esto les parece esperanzador o triste? Comparen notas.",
    "Les doy veinte segundos. Hablen con alguien y compartan algo que notaron.",
    "Antes de dar mi opinión — ¿qué piensa el grupo? ¿Alguien se anima a empezar?",
  ],
  he: [
    "דברו ביניכם. מה אתם חושבים?",
    "אתגר של שלושים שניות: דונו עם מי שלידכם — מה האמן מנסה להגיד?",
    "דברו ביניכם רגע. אני רוצה לשמוע מה הקבוצה חושבת.",
    "שאלה קבוצתית מהירה: זה מרגיש מקווה או עצוב? תשוו הערות.",
    "עשרים שניות. דברו עם מישהו ושתפו דבר אחד ששמתם לב אליו.",
    "לפני שאני נותן את דעתי — מה הקבוצה חושבת? מישהו אמיץ מספיק להתחיל?",
  ],
});

/**
 * Select a discussion prompt.
 * Designed for select stops where the piece invites conversation.
 */
export function selectDiscussionPrompt(language: Language): string {
  return randomFrom(DISCUSSION_PROMPTS[language]);
}

/**
 * Should we insert a discussion moment at this stop?
 * Max 2 per tour, only at stops with conflict or emotional weight.
 */
export function shouldHaveDiscussion(
  stopIndex: number,
  totalStops: number,
  hasConflict: boolean,
  discussionCount: number,
): boolean {
  if (discussionCount >= 2) return false;
  if (stopIndex < 2 || stopIndex >= totalStops - 1) return false;
  if (!hasConflict) return false;
  return true;
}

export function selectSplitOpinion(language: Language): string {
  return randomFrom(SPLIT_OPINION_FRAMES[language]);
}

export function selectEnergyReset(language: Language): string {
  return randomFrom(ENERGY_RESETS[language]);
}

export function selectOptionalDepth(language: Language): string {
  return randomFrom(OPTIONAL_DEPTH_OFFERS[language]);
}

export function selectSkipAhead(language: Language): string {
  return randomFrom(SKIP_AHEAD_OFFERS[language]);
}

// =============================================================================
// SELECTION HELPERS
// =============================================================================

function randomFrom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function selectGroupPoll(language: Language): string {
  return randomFrom(GROUP_POLLS[language]);
}

export function selectGroupTransition(language: Language): string {
  return randomFrom(GROUP_TRANSITIONS[language]);
}

export function selectPhotoStop(language: Language): string {
  return randomFrom(PHOTO_STOP_PROMPTS[language]);
}

export function selectExpertiseBridge(language: Language): string {
  return randomFrom(EXPERTISE_BRIDGES[language]);
}

export function selectBoredomAcknowledgment(language: Language): string {
  return randomFrom(BOREDOM_ACKNOWLEDGMENTS[language]);
}

export function selectRegroupCue(language: Language): string {
  return randomFrom(REGROUP_CUES[language]);
}

export function selectGroupSilence(language: Language): string {
  return randomFrom(GROUP_SILENCE_PROMPTS[language]);
}

export function selectInterruptionBridge(language: Language): string {
  return randomFrom(INTERRUPTION_BRIDGES[language]);
}

export function selectNarrativeReturn(language: Language): string {
  return randomFrom(NARRATIVE_RETURN_BRIDGES[language]);
}
