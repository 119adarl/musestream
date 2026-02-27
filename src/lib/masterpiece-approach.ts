/**
 * =============================================================================
 * MASTERPIECE APPROACH
 * =============================================================================
 *
 * Famous works should feel like CLIMAXES, not checklist items.
 *
 * When the tour approaches a major masterpiece, the guide must:
 *   1. FORESHADOW (2 stops before) — subtle hints, thematic seeds
 *   2. BUILD ANTICIPATION (1 stop before) — openly acknowledge something
 *      special is ahead, raise emotional temperature
 *   3. ARRIVE WITH WEIGHT — slow down, let it land, create a moment
 *   4. EXPLAIN WHY NOW — connect the piece to the visitor's present life,
 *      not just its historical significance
 *
 * The result: a famous painting doesn't just appear — it ARRIVES.
 * The visitor has been thinking about it before they even see it.
 *
 * =============================================================================
 */

import type { Language, FullLanguageRecord } from "./i18n/languages";
import { langRecord, getLocalizedTemplate } from "./i18n/languages";
import type { ExhibitCandidate, NarrativeStop, NarrativePhase } from "./narrative-first-builder";

// =============================================================================
// TYPES
// =============================================================================

/**
 * The approach plan for a single masterpiece.
 * Contains all the spoken material for the 2-stop buildup + arrival.
 */
export interface MasterpieceApproach {
  /** The masterpiece exhibit this approach targets */
  masterpiece: ExhibitCandidate;
  /** Index of the masterpiece in the stops array */
  masterpieceStopIndex: number;

  /**
   * FORESHADOW — spoken line injected 2 stops before the masterpiece.
   * Subtle: mentions the era, technique, cultural moment, or artist
   * without naming the piece. Plants a seed.
   */
  foreshadow: {
    /** The spoken foreshadow line */
    spoken: string;
    /** Where to inject: into the transition, context, or closing of the stop */
    placement: "transition_to" | "context_close" | "during_walking";
  };

  /**
   * ANTICIPATION BEAT — spoken line injected 1 stop before the masterpiece.
   * More direct: the guide openly signals that something special is ahead.
   * Raises emotional temperature.
   */
  anticipation: {
    /** The spoken anticipation line */
    spoken: string;
    /** Where to inject */
    placement: "transition_to" | "context_close";
  };

  /**
   * CLIMAX ARRIVAL — special arrival text for the masterpiece itself.
   * The guide slows down, creates a moment of silence, lets it land.
   */
  climaxArrival: {
    /** The full climax arrival spoken text */
    spoken: string;
    /** A brief pause/silence cue before revealing */
    pauseCue: string;
  };

  /**
   * PRESENT-DAY RESONANCE — WHY this piece matters NOW.
   * Not "this was painted in 1503" but "this is why you're standing
   * here, centuries later, and it still gets to you."
   */
  presentDayResonance: string;
}

// =============================================================================
// MASTERPIECE KNOWLEDGE BASE
// =============================================================================
// Specific knowledge about major masterpieces: what makes them
// foreshadow-able, what their present-day resonance is, what details
// to seed in anticipation.

interface MasterpieceProfile {
  /** Title fragments to match (lowercase) */
  titleMatches: string[];
  /** The technique, era, or concept to foreshadow */
  foreshadowSeeds: FullLanguageRecord<string[]>;
  /** Direct anticipation language */
  anticipationSeeds: FullLanguageRecord<string[]>;
  /** Climax arrival templates */
  climaxTemplates: FullLanguageRecord<string[]>;
  /** Present-day resonance */
  resonanceTemplates: FullLanguageRecord<string[]>;
  /** Pause cue before reveal */
  pauseCues: FullLanguageRecord<string[]>;
}

const MASTERPIECE_PROFILES: MasterpieceProfile[] = [
  {
    titleMatches: ["mona lisa", "la gioconda", "la joconde"],
    foreshadowSeeds: langRecord({
      en: [
        "Leonardo was obsessed with something most artists ignored — the space between a smile and a thought. We're about to see what he meant by that.",
        "The Renaissance changed how we see faces. Not as symbols, but as people with inner lives. That shift? It leads somewhere very specific in this museum.",
        "Pay attention to how these painters handle eyes. There's one portrait ahead that changed the entire game.",
      ],
      es: [
        "Leonardo estaba obsesionado con algo que la mayoría de los artistas ignoraban — el espacio entre una sonrisa y un pensamiento. Estamos a punto de ver lo que quiso decir.",
        "El Renacimiento cambió cómo vemos los rostros. No como símbolos, sino como personas con vidas interiores. Ese cambio lleva a un lugar muy específico en este museo.",
        "Presta atención a cómo estos pintores manejan los ojos. Hay un retrato adelante que cambió todo el juego.",
      ],
      he: [
        "לאונרדו היה אובססיבי לגבי משהו שרוב האמנים התעלמו ממנו — הרווח בין חיוך למחשבה. אנחנו עומדים לראות למה הוא התכוון.",
        "הרנסנס שינה את האופן שבו אנחנו רואים פנים. לא כסמלים, אלא כאנשים עם חיים פנימיים. השינוי הזה מוביל למקום מאוד ספציפי במוזיאון.",
        "שים לב איך הציירים האלה מטפלים בעיניים. יש דיוקן אחד קדימה ששינה את כל המשחק.",
      ],
    }),
    anticipationSeeds: langRecord({
      en: [
        "We're getting close to something you've probably seen a thousand times in reproduction. But I promise you — the real thing is different. Completely different.",
        "Around the next corner is a painting that six million people a year come to see. Most of them spend forty seconds. We're going to do better than that.",
        "What's ahead is arguably the most famous painting on Earth. Forget everything you think you know about it. I want you to actually SEE it.",
      ],
      es: [
        "Nos estamos acercando a algo que probablemente has visto mil veces en reproducciones. Pero te prometo — lo real es diferente. Completamente diferente.",
        "A la vuelta de la esquina hay una pintura que seis millones de personas al año vienen a ver. La mayoría pasa cuarenta segundos. Nosotros lo haremos mejor.",
        "Lo que viene es posiblemente la pintura más famosa del mundo. Olvida todo lo que crees saber. Quiero que realmente la VEAS.",
      ],
      he: [
        "אנחנו מתקרבים למשהו שכנראה ראית אלף פעמים בהעתקות. אבל אני מבטיח לך — הדבר האמיתי שונה. לגמרי שונה.",
        "מעבר לפינה הבאה יש ציור שישה מיליון אנשים בשנה באים לראות. רובם מבלים ארבעים שניות. אנחנו נעשה יותר טוב מזה.",
        "מה שלפנינו הוא אולי הציור הכי מפורסם על פני כדור הארץ. תשכח מכל מה שאתה חושב שאתה יודע. אני רוצה שבאמת תראה אותו.",
      ],
    }),
    climaxTemplates: langRecord({
      en: [
        "And here she is. ... Don't rush. Let your eyes adjust. She's smaller than you expected, isn't she? That's part of it. This isn't a painting that shouts. It whispers.",
        "There. ... Before you do anything else, just stand here for a moment. Ignore the crowd. Look at her eyes. They follow you, but not aggressively. It's an invitation.",
        "... Take a breath. You're standing in front of the most reproduced image in human history. But no reproduction captures this — the sfumato, the way the colors bleed into each other like smoke.",
      ],
      es: [
        "Y aquí está. ... No te apures. Deja que tus ojos se ajusten. Es más pequeña de lo que esperabas, ¿verdad? Eso es parte de su poder.",
        "Ahí. ... Antes de hacer nada, quédate aquí un momento. Ignora la multitud. Mira sus ojos. Te siguen, pero no agresivamente. Es una invitación.",
        "... Respira. Estás frente a la imagen más reproducida en la historia. Pero ninguna reproducción captura esto — el sfumato, la forma en que los colores se funden como humo.",
      ],
      he: [
        "והנה היא. ... אל תמהר. תן לעיניים שלך להסתגל. היא קטנה יותר ממה שציפית, נכון? זה חלק מזה. זה לא ציור שצועק. הוא לוחש.",
        "הנה. ... לפני שתעשה משהו, פשוט עמוד כאן לרגע. תתעלם מהקהל. תסתכל בעיניים שלה. הן עוקבות אחריך, אבל לא באגרסיביות. זו הזמנה.",
        "... קח נשימה. אתה עומד מול התמונה המשוכפלת ביותר בהיסטוריה האנושית. אבל שום שכפול לא תופס את זה — הספומאטו, האופן שבו הצבעים נמסים אחד לתוך השני כמו עשן.",
      ],
    }),
    resonanceTemplates: langRecord({
      en: [
        "Five hundred years, and we still can't agree on what she's thinking. That's not a flaw — that's the whole point. Leonardo painted ambiguity itself. And ambiguity is the most human thing there is.",
        "Here's why she matters now: in a world of filters and curated images, this is a portrait of someone being genuinely, unreadably themselves. That's radical, even today.",
        "Every generation sees something different in her. Your grandparents saw mystery. Your parents saw fame. What do you see? That's between you and her.",
      ],
      es: [
        "Quinientos años, y todavía no nos ponemos de acuerdo en qué está pensando. Eso no es un defecto — ese es todo el punto. Leonardo pintó la ambigüedad misma.",
        "Por eso importa hoy: en un mundo de filtros e imágenes curadas, este es un retrato de alguien siendo genuinamente, ilegiblemente, ellos mismos.",
        "Cada generación ve algo diferente. Tus abuelos vieron misterio. Tus padres vieron fama. ¿Qué ves tú? Eso es entre tú y ella.",
      ],
      he: [
        "חמש מאות שנה, ואנחנו עדיין לא מסכימים על מה היא חושבת. זה לא פגם — זה כל העניין. לאונרדו צייר את העמימות עצמה.",
        "הנה למה היא חשובה עכשיו: בעולם של פילטרים ותמונות מאצרות, זה דיוקן של מישהי שהיא באמת, באופן בלתי קריא, עצמה.",
        "כל דור רואה משהו אחר. הסבא והסבתא שלך ראו מסתורין. ההורים שלך ראו תהילה. מה אתה רואה? זה ביניך לבינה.",
      ],
    }),
    pauseCues: langRecord({
      en: ["...", "... Take a breath.", "... Just look."],
      es: ["...", "... Respira.", "... Solo mira."],
      he: ["...", "... קח נשימה.", "... פשוט תסתכל."],
    }),
  },

  {
    titleMatches: ["winged victory", "nike of samothrace", "victoire de samothrace"],
    foreshadowSeeds: langRecord({
      en: [
        "The Greeks understood something about sculpture that most people miss — the best ones don't stand still. They're caught mid-motion. You'll see what I mean soon.",
        "Notice how these pieces feel rooted to the ground? There's something ahead that's the exact opposite. Something that feels like it's about to take flight.",
      ],
      es: [
        "Los griegos entendían algo sobre la escultura que la mayoría ignora — las mejores no se quedan quietas. Están captadas a medio movimiento. Pronto verás lo que quiero decir.",
        "¿Notas cómo estas piezas se sienten arraigadas al suelo? Hay algo adelante que es exactamente lo opuesto. Algo que parece estar a punto de alzar vuelo.",
      ],
      he: [
        "היוונים הבינו משהו על פיסול שרוב האנשים מפספסים — הכי טובים לא עומדים במקום. הם נתפסים באמצע תנועה. תראה למה אני מתכוון בקרוב.",
        "שים לב איך היצירות האלה מרגישות מעוגנות בקרקע? יש משהו קדימה שהוא בדיוק ההפך. משהו שמרגיש כאילו הוא עומד להמריא.",
      ],
    }),
    anticipationSeeds: langRecord({
      en: [
        "We're heading up the Daru Staircase now. When you reach the top, look up before you look forward. What you'll see was designed to take your breath away — and it still does, two thousand years later.",
        "The next thing we see — you'll know it when you see it. It's at the top of the stairs. The ancient Greeks put Nike on the prow of a ship. The Louvre put her on a staircase. Both were right.",
      ],
      es: [
        "Estamos subiendo la Escalera Daru. Cuando llegues arriba, mira hacia arriba antes de mirar hacia adelante. Lo que verás fue diseñado para quitarte el aliento — y todavía lo hace.",
        "Lo siguiente que veremos — lo sabrás cuando lo veas. Está en lo alto de las escaleras. Los griegos pusieron a Nike en la proa de un barco. El Louvre la puso en una escalera. Ambos tenían razón.",
      ],
      he: [
        "אנחנו עולים במדרגות דארו עכשיו. כשתגיע למעלה, תסתכל למעלה לפני שתסתכל קדימה. מה שתראה תוכנן לקחת לך את הנשימה — וזה עדיין עובד, אלפיים שנה אחר כך.",
        "הדבר הבא שנראה — תדע אותו כשתראה אותו. הוא בראש המדרגות. היוונים העתיקים שמו את ניקה על חרטום ספינה. הלובר שם אותה על מדרגות. שניהם צדקו.",
      ],
    }),
    climaxTemplates: langRecord({
      en: [
        "... There she is. ... The Winged Victory. Two thousand years old, and she still looks like she landed five seconds ago. Feel the wind in her robes? That's not carved. That's felt.",
        "... Look at her. ... No head. No arms. And she is the most powerful figure in this entire museum. That's the genius — she doesn't need a face to move you.",
      ],
      es: [
        "... Ahí está. ... La Victoria Alada. Dos mil años, y todavía parece que aterrizó hace cinco segundos. ¿Sientes el viento en sus ropas? No está tallado. Se siente.",
        "... Mírala. ... Sin cabeza. Sin brazos. Y es la figura más poderosa de todo este museo. Ese es el genio — no necesita un rostro para conmoverte.",
      ],
      he: [
        "... הנה היא. ... ניקה המכונפת. בת אלפיים שנה, והיא עדיין נראית כאילו נחתה לפני חמש שניות. מרגיש את הרוח בגלימה שלה? זה לא מגולף. זה מורגש.",
        "... תסתכל עליה. ... בלי ראש. בלי ידיים. והיא הדמות החזקה ביותר בכל המוזיאון הזה. זו הגאונות — היא לא צריכה פנים כדי לזעזע אותך.",
      ],
    }),
    resonanceTemplates: langRecord({
      en: [
        "Here's why she matters now: we live in a world that worships completion, perfection, wholeness. And this fragment — this broken, headless, armless fragment — is more alive than anything around it. That should tell you something about what really makes art powerful.",
        "Two thousand years from now, most of what we build will be dust. But someone, somewhere, will find a fragment of something we made. And if we're lucky, it will make someone feel the way this makes you feel right now.",
      ],
      es: [
        "Por eso importa hoy: vivimos en un mundo que adora la perfección y la completitud. Y este fragmento — roto, sin cabeza, sin brazos — está más vivo que cualquier cosa a su alrededor.",
        "Dentro de dos mil años, la mayor parte de lo que construimos será polvo. Pero alguien, en algún lugar, encontrará un fragmento de algo que hicimos. Y si tenemos suerte, hará sentir a alguien lo que tú sientes ahora.",
      ],
      he: [
        "הנה למה היא חשובה עכשיו: אנחנו חיים בעולם שסוגד לשלמות. והשבר הזה — שבור, בלי ראש, בלי ידיים — חי יותר מכל דבר סביבו.",
        "עוד אלפיים שנה, רוב מה שבנינו יהיה אבק. אבל מישהו, איפשהו, ימצא שבר של משהו שיצרנו. ואם יהיה לנו מזל, זה יגרום למישהו להרגיש מה שאתה מרגיש עכשיו.",
      ],
    }),
    pauseCues: langRecord({
      en: ["...", "... Just stand here.", "... Let it land."],
      es: ["...", "... Solo quédate aquí.", "... Deja que llegue."],
      he: ["...", "... פשוט עמוד כאן.", "... תן לזה לנחות."],
    }),
  },

  {
    titleMatches: ["starry night", "noche estrellada"],
    foreshadowSeeds: langRecord({
      en: [
        "There's a painting ahead that was made by a man who saw the world differently than everyone around him. And I don't mean that as a metaphor. He literally saw swirling energy where others saw still sky.",
        "Van Gogh wrote hundreds of letters to his brother. In one of them, he said: 'I often think that the night is more alive and more richly colored than the day.' Keep that in mind.",
      ],
      es: [
        "Hay una pintura más adelante hecha por un hombre que veía el mundo diferente a todos los demás. Y no lo digo como metáfora.",
        "Van Gogh escribió cientos de cartas a su hermano. En una dijo: 'A menudo pienso que la noche es más viva y más ricamente coloreada que el día.' Tenlo en mente.",
      ],
      he: [
        "יש ציור קדימה שנעשה על ידי אדם שראה את העולם אחרת מכל מי שסביבו. ואני לא מתכוון לזה כמטאפורה.",
        "ואן גוך כתב מאות מכתבים לאחיו. באחד מהם הוא כתב: 'הרבה פעמים אני חושב שהלילה חי יותר ועשיר יותר בצבע מהיום.' תזכור את זה.",
      ],
    }),
    anticipationSeeds: langRecord({
      en: [
        "What's next is a painting you know. You've seen it on posters, mugs, phone cases. But when you stand in front of the real thing, it's going to hit you differently. The brushstrokes are thick enough to cast shadows.",
        "We're about to see a painting that was made in an asylum, by a man who most people called crazy. It's the most hopeful painting I know.",
      ],
      es: [
        "Lo que sigue es una pintura que conoces. La has visto en pósters, tazas, fundas de teléfono. Pero cuando te pongas frente a la real, va a ser diferente.",
        "Estamos a punto de ver una pintura hecha en un asilo, por un hombre que la mayoría llamaba loco. Es la pintura más esperanzadora que conozco.",
      ],
      he: [
        "מה שבא אחר כך הוא ציור שאתה מכיר. ראית אותו על פוסטרים, ספלים, כיסויי טלפון. אבל כשתעמוד מול הדבר האמיתי, זה יפגע בך אחרת.",
        "אנחנו עומדים לראות ציור שנעשה בבית משוגעים, על ידי אדם שרוב האנשים קראו לו משוגע. זה הציור הכי מלא תקווה שאני מכיר.",
      ],
    }),
    climaxTemplates: langRecord({
      en: [
        "... Here it is. ... The Starry Night. ... Look at the sky. It's not still. It's not calm. It's alive — swirling, pulsing, breathing. Van Gogh didn't paint what the night looked like. He painted what the night FELT like.",
        "... There. ... Don't look at it like a picture. Look at it like weather. Those spirals aren't decoration. They're energy. Van Gogh could see forces that the rest of us only feel.",
      ],
      es: [
        "... Aquí está. ... La Noche Estrellada. ... Mira el cielo. No está quieto. No está en calma. Está vivo — girando, pulsando, respirando. Van Gogh no pintó cómo se veía la noche. Pintó cómo se SENTÍA.",
        "... Ahí. ... No la mires como una imagen. Mírala como clima. Esas espirales no son decoración. Son energía.",
      ],
      he: [
        "... הנה הוא. ... ליל כוכבים. ... תסתכל על השמיים. הם לא שקטים. הם לא רגועים. הם חיים — מסתחררים, פועמים, נושמים. ואן גוך לא צייר איך הלילה נראה. הוא צייר איך הלילה מרגיש.",
        "... הנה. ... אל תסתכל על זה כתמונה. תסתכל על זה כמזג אוויר. הספירלות האלה הן לא קישוט. הן אנרגיה.",
      ],
    }),
    resonanceTemplates: langRecord({
      en: [
        "Here's why this matters now: Van Gogh painted this while confined, isolated, and in pain. And what did he paint? Not his suffering. He painted beauty. He looked up and found wonder. That choice — to see beauty when everything is breaking — that's the most human thing I know.",
        "We live in a world that pathologizes difference. Van Gogh's difference? It gave us this. The thing that made him 'crazy' is the thing that makes this painting immortal.",
      ],
      es: [
        "Por eso importa ahora: Van Gogh pintó esto confinado, aislado y sufriendo. ¿Y qué pintó? No su sufrimiento. Pintó belleza. Esa elección — ver belleza cuando todo se rompe — es lo más humano que conozco.",
        "Vivimos en un mundo que patologiza la diferencia. ¿La diferencia de Van Gogh? Nos dio esto. Lo que lo hacía 'loco' es lo que hace a esta pintura inmortal.",
      ],
      he: [
        "הנה למה זה חשוב עכשיו: ואן גוך צייר את זה כשהיה כלוא, מבודד, וכואב. ומה הוא צייר? לא את הסבל שלו. הוא צייר יופי. הבחירה הזו — לראות יופי כשהכל נשבר — זה הדבר הכי אנושי שאני מכיר.",
        "אנחנו חיים בעולם שמפתולוגיזציה של שוני. השוני של ואן גוך? הוא נתן לנו את זה. הדבר שעשה אותו 'משוגע' הוא הדבר שעושה את הציור הזה אלמותי.",
      ],
    }),
    pauseCues: langRecord({
      en: ["...", "... Just breathe.", "... Let it wash over you."],
      es: ["...", "... Solo respira.", "... Deja que te envuelva."],
      he: ["...", "... פשוט תנשום.", "... תן לזה לשטוף אותך."],
    }),
  },
];

// =============================================================================
// GENERIC TEMPLATES (for any famous work not in the profiles above)
// =============================================================================

const GENERIC_FORESHADOW: FullLanguageRecord<string[]> = langRecord({
  en: [
    "There's something ahead that people travel across the world to see. But I want you to arrive at it with context, not just expectation. So let's keep building.",
    "We're working our way toward one of this museum's great masterpieces. But masterpieces are better when you earn them. So stay with me.",
    "Everything we've been seeing? It leads somewhere. The thread we've been following has a destination — and we're getting close.",
    "The next few minutes are going to shift the energy. I'm building toward something, and I want you to feel the contrast when we get there.",
    "I could take you straight to the famous piece. But that would be like reading the last page of a novel first. Let's do this properly.",
  ],
  es: [
    "Hay algo adelante por lo que la gente viaja alrededor del mundo. Pero quiero que llegues con contexto, no solo expectativas.",
    "Estamos avanzando hacia una de las grandes obras maestras de este museo. Pero las obras maestras son mejores cuando te las ganas.",
    "Todo lo que hemos visto lleva a algún lugar. El hilo que hemos seguido tiene un destino — y nos estamos acercando.",
    "Los próximos minutos van a cambiar la energía. Estoy construyendo hacia algo, y quiero que sientas el contraste.",
    "Podría llevarte directo a la pieza famosa. Pero sería como leer la última página de una novela primero.",
  ],
  he: [
    "יש משהו קדימה שאנשים טסים מכל העולם כדי לראות. אבל אני רוצה שתגיע אליו עם הקשר, לא רק ציפיות.",
    "אנחנו מתקדמים לאחת מיצירות המופת הגדולות של המוזיאון. אבל יצירות מופת טובות יותר כשמרוויחים אותן.",
    "כל מה שראינו מוביל למקום. לחוט שעקבנו אחריו יש יעד — ואנחנו מתקרבים.",
    "הדקות הבאות הולכות לשנות את האנרגיה. אני בונה לקראת משהו, ואני רוצה שתרגיש את הניגוד כשנגיע.",
    "הייתי יכול לקחת אותך ישר ליצירה המפורסמת. אבל זה יהיה כמו לקרוא את העמוד האחרון של רומן קודם.",
  ],
});

const GENERIC_ANTICIPATION: FullLanguageRecord<string[]> = langRecord({
  en: [
    "We're one stop away from something extraordinary. I want you to carry everything we've talked about into that room with you.",
    "What's coming next is the reason most people walk through these doors. But you? You're going to see it with different eyes. You've earned that.",
    "Almost there. The next piece is one of the most important works in this museum. Take a breath. Let everything we've discussed settle.",
    "One more stop. Then the big one. And when you see it, you'll understand why everything before it was preparation.",
    "I've been building to this. Everything — the themes, the contrasts, the stories — they converge at the next stop.",
  ],
  es: [
    "Estamos a una parada de algo extraordinario. Quiero que lleves todo lo que hemos hablado a esa sala contigo.",
    "Lo que viene es la razón por la que la mayoría de la gente cruza estas puertas. Pero tú vas a verlo con ojos diferentes.",
    "Casi llegamos. La próxima pieza es una de las más importantes. Respira. Deja que todo lo que discutimos se asiente.",
    "Una parada más. Luego la grande. Y cuando la veas, entenderás por qué todo antes fue preparación.",
    "He estado construyendo hacia esto. Todo — los temas, los contrastes, las historias — convergen en la próxima parada.",
  ],
  he: [
    "אנחנו תחנה אחת לפני משהו יוצא דופן. אני רוצה שתיקח איתך לחדר הזה את כל מה שדיברנו עליו.",
    "מה שבא אחר כך הוא הסיבה שרוב האנשים נכנסים דרך הדלתות האלה. אבל אתה? אתה הולך לראות את זה עם עיניים אחרות.",
    "כמעט שם. היצירה הבאה היא אחת החשובות ביותר במוזיאון. קח נשימה. תן לכל מה שדיברנו עליו לשקוע.",
    "עוד תחנה אחת. ואז הגדולה. וכשתראה אותה, תבין למה כל מה שלפניה היה הכנה.",
    "בניתי לקראת זה. הכל — הנושאים, הניגודים, הסיפורים — מתכנסים בתחנה הבאה.",
  ],
});

const GENERIC_CLIMAX: FullLanguageRecord<string[]> = langRecord({
  en: [
    "... And here we are. ... Take a moment. Don't read the label yet. Just look. Let it come to you.",
    "... This is it. ... Everything we've been building toward. Stand here. Breathe. Look.",
    "... Here. ... Before I say anything, I want you to have your own reaction first. What do you notice? What do you feel?",
    "... We've arrived. ... This is the moment the tour has been leading to. Take your time with it.",
  ],
  es: [
    "... Y aquí estamos. ... Tómate un momento. No leas la etiqueta todavía. Solo mira. Deja que llegue a ti.",
    "... Esto es. ... Todo lo que hemos estado construyendo. Quédate aquí. Respira. Mira.",
    "... Aquí. ... Antes de que diga nada, quiero que tengas tu propia reacción primero.",
    "... Hemos llegado. ... Este es el momento hacia el que el tour ha estado llevando.",
  ],
  he: [
    "... והנה אנחנו. ... קח רגע. אל תקרא את השלט עדיין. פשוט תסתכל. תן לזה לבוא אליך.",
    "... זהו. ... כל מה שבנינו לקראתו. עמוד כאן. נשום. תסתכל.",
    "... כאן. ... לפני שאגיד משהו, אני רוצה שתהיה לך תגובה משלך קודם. מה אתה שם לב אליו?",
    "... הגענו. ... זה הרגע שהסיור הוביל אליו. קח את הזמן שלך עם זה.",
  ],
});

const GENERIC_RESONANCE: FullLanguageRecord<string[]> = langRecord({
  en: [
    "Here's what I want you to take away: this piece doesn't just belong to history. It belongs to right now. The questions it raises — about beauty, about power, about what it means to be human — those questions are still open. You're standing inside an ongoing conversation.",
    "This wasn't made for a museum. It was made for people. Real people, with real emotions. The fact that it still moves you, centuries later, means something. It means the artist succeeded at the only thing that matters — making another human being feel something real.",
    "Why does this matter today? Because the thing this artist was struggling with — how to capture something true — is the same struggle we all face. In our work, our relationships, our lives. This is a record of someone trying, brilliantly, to get it right.",
  ],
  es: [
    "Esto es lo que quiero que te lleves: esta pieza no pertenece solo a la historia. Pertenece al ahora. Las preguntas que plantea siguen abiertas. Estás parado dentro de una conversación en curso.",
    "Esto no fue hecho para un museo. Fue hecho para personas. Personas reales, con emociones reales. El hecho de que todavía te conmueva, siglos después, significa algo.",
    "¿Por qué importa hoy? Porque lo que este artista luchaba por capturar — algo verdadero — es la misma lucha que todos enfrentamos.",
  ],
  he: [
    "הנה מה שאני רוצה שתיקח מפה: היצירה הזו לא שייכת רק להיסטוריה. היא שייכת לעכשיו. השאלות שהיא מעלה — על יופי, על כוח, על מה זה אומר להיות בן אדם — השאלות האלה עדיין פתוחות.",
    "זה לא נעשה בשביל מוזיאון. זה נעשה בשביל אנשים. אנשים אמיתיים, עם רגשות אמיתיים. העובדה שזה עדיין מזעזע אותך, מאות שנים אחר כך, אומרת משהו.",
    "למה זה חשוב היום? כי הדבר שהאמן הזה נאבק בו — איך לתפוס משהו אמיתי — זה אותו מאבק שכולנו מתמודדים איתו.",
  ],
});

const GENERIC_PAUSE_CUES: FullLanguageRecord<string[]> = langRecord({
  en: ["...", "... Take a breath.", "... Just be here for a moment."],
  es: ["...", "... Respira.", "... Solo quédate aquí un momento."],
  he: ["...", "... קח נשימה.", "... פשוט תהיה כאן לרגע."],
});

// =============================================================================
// MAIN FUNCTIONS
// =============================================================================

function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

/**
 * Find the masterpiece profile for a given exhibit, or return null for generic.
 */
function findProfile(exhibit: ExhibitCandidate): MasterpieceProfile | null {
  const titleLower = exhibit.title.toLowerCase();
  for (const profile of MASTERPIECE_PROFILES) {
    for (const match of profile.titleMatches) {
      if (titleLower.includes(match)) {
        return profile;
      }
    }
  }
  return null;
}

/**
 * Plan the masterpiece approach for a tour.
 *
 * Scans all stops, identifies famous works, and for each one generates
 * foreshadowing (2 stops before), anticipation (1 stop before), climax
 * arrival language, and present-day resonance.
 *
 * Returns an array of MasterpieceApproach objects — one per famous stop.
 */
export function planMasterpieceApproaches(
  stops: NarrativeStop[],
  language: Language,
): MasterpieceApproach[] {
  const approaches: MasterpieceApproach[] = [];

  for (let i = 0; i < stops.length; i++) {
    const stop = stops[i];
    if (!stop.exhibit.isFamous) continue;

    // Don't foreshadow pieces in the first 3 stops (not enough buildup room)
    if (i < 3) continue;

    const profile = findProfile(stop.exhibit);

    // FORESHADOW (2 stops before)
    const foreshadowSpoken = profile
      ? pickRandom(profile.foreshadowSeeds[language])
      : pickRandom(GENERIC_FORESHADOW[language]);

    // ANTICIPATION (1 stop before)
    const anticipationSpoken = profile
      ? pickRandom(profile.anticipationSeeds[language])
      : pickRandom(GENERIC_ANTICIPATION[language]);

    // CLIMAX ARRIVAL
    const climaxSpoken = profile
      ? pickRandom(profile.climaxTemplates[language])
      : pickRandom(GENERIC_CLIMAX[language]);

    const pauseCue = profile
      ? pickRandom(profile.pauseCues[language])
      : pickRandom(GENERIC_PAUSE_CUES[language]);

    // PRESENT-DAY RESONANCE
    const resonance = profile
      ? pickRandom(profile.resonanceTemplates[language])
      : pickRandom(GENERIC_RESONANCE[language]);

    approaches.push({
      masterpiece: stop.exhibit,
      masterpieceStopIndex: i,
      foreshadow: {
        spoken: foreshadowSpoken,
        placement: Math.random() < 0.6 ? "context_close" : "transition_to",
      },
      anticipation: {
        spoken: anticipationSpoken,
        placement: "transition_to",
      },
      climaxArrival: {
        spoken: climaxSpoken,
        pauseCue,
      },
      presentDayResonance: resonance,
    });
  }

  return approaches;
}

/**
 * Apply masterpiece approaches to the narrative stops.
 *
 * This mutates the stops array by injecting foreshadowing, anticipation,
 * and climax data into the appropriate stops.
 */
export function applyMasterpieceApproaches(
  stops: NarrativeStop[],
  approaches: MasterpieceApproach[],
): void {
  for (const approach of approaches) {
    const idx = approach.masterpieceStopIndex;

    // ── FORESHADOW: inject into stop [idx - 2] ──
    if (idx >= 2 && stops[idx - 2]) {
      const foreshadowStop = stops[idx - 2];
      foreshadowStop.masterpieceForeshadow = approach.foreshadow.spoken;
      foreshadowStop.masterpieceForeshadowPlacement = approach.foreshadow.placement;
    }

    // ── ANTICIPATION: inject into stop [idx - 1] ──
    if (idx >= 1 && stops[idx - 1]) {
      const anticipationStop = stops[idx - 1];
      anticipationStop.masterpieceAnticipation = approach.anticipation.spoken;
      anticipationStop.masterpieceAnticipationPlacement = approach.anticipation.placement;
    }

    // ── CLIMAX: inject into the masterpiece stop itself ──
    const masterpieceStop = stops[idx];
    masterpieceStop.masterpieceClimaxArrival = approach.climaxArrival.spoken;
    masterpieceStop.masterpieceClimaxPause = approach.climaxArrival.pauseCue;
    masterpieceStop.masterpieceResonance = approach.presentDayResonance;
    masterpieceStop.isMasterpieceClimax = true;
  }
}
