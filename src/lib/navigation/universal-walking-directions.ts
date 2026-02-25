/**
 * =============================================================================
 * UNIVERSAL WALKING DIRECTION GENERATOR
 * =============================================================================
 *
 * Generates walking directions for ANY museum, even without hand-authored
 * static data. When getWalkingDirection() returns null/empty, this module
 * produces generic but helpful spoken navigation.
 *
 * Strategy:
 *   1. SAME SECTION  → no movement needed ("The next piece is right here.")
 *   2. SAME FLOOR    → room-to-room transition using layout template
 *   3. FLOOR CHANGE  → explicit up/down instruction
 *   4. FIRST STOP    → special welcome/beginning direction
 *
 * Layout templates handle 4 common museum architectures:
 *   - linear:        rooms in a row
 *   - hub-and-spoke: central hall with radiating wings
 *   - multi-floor:   stacked galleries (use stairs/elevator)
 *   - campus:        separate buildings
 *
 * All templates support 8 languages: en, es, he, fr, de, zh, ja, ar.
 */

import type { Language, FullLanguageRecord } from "@/lib/i18n/languages";
import { langRecord } from "@/lib/i18n/languages";

// =============================================================================
// TYPES
// =============================================================================

/** Museum layout archetype — determines direction phrasing */
export type MuseumLayout = "linear" | "hub-and-spoke" | "multi-floor" | "campus";

/** Minimal stop info needed to generate walking directions */
export interface WalkingStop {
  title: string;
  sectionId?: string;
  sectionName?: string;
  floor?: string;
  /** Walking order (lower = closer to entrance) */
  walkingOrder?: number;
}

/** Floor plan gallery position (from FloorplanImage or database) */
export interface GalleryPosition {
  sectionId: string;
  sectionName: string;
  floor: string;
  /** Normalized X (0-1, 0=left, 1=right) */
  x: number;
  /** Normalized Y (0-1, 0=top/back, 1=bottom/entrance) */
  y: number;
}

/** Options for the universal direction generator */
export interface DirectionOptions {
  language?: Language;
  layout?: MuseumLayout;
  /** Gallery positions from floor plan data (enables relative directions) */
  galleryPositions?: GalleryPosition[];
  /** Museum name (used in campus-style directions) */
  museumName?: string;
}

// =============================================================================
// DIRECTION TEMPLATE DICTIONARIES (8 languages)
// =============================================================================

const T_FIRST_STOP: FullLanguageRecord<string[]> = langRecord({
  en: [
    "We're starting right here. Take a look around — this is where our journey begins.",
    "This is our starting point. Let's begin.",
    "Here we are — this is where we start. Ready? Let's go.",
  ],
  es: [
    "Empezamos aquí mismo. Mira a tu alrededor — aquí comienza nuestro viaje.",
    "Este es nuestro punto de partida. Comencemos.",
    "Aquí estamos — aquí es donde empezamos. ¿Listo? Vamos.",
  ],
  he: [
    "אנחנו מתחילים ממש כאן. הסתכל סביב — כאן מתחיל המסע שלנו.",
    "זו נקודת ההתחלה שלנו. בואו נתחיל.",
    "הנה אנחנו — כאן אנחנו מתחילים. מוכנים? יאללה.",
  ],
  fr: [
    "Nous commençons ici. Regardez autour de vous — c'est ici que notre voyage commence.",
    "C'est notre point de départ. Commençons.",
    "Nous y sommes — c'est ici que nous commençons. Prêt ? Allons-y.",
  ],
  de: [
    "Wir starten genau hier. Schau dich um — hier beginnt unsere Reise.",
    "Das ist unser Ausgangspunkt. Fangen wir an.",
    "Hier sind wir — hier fangen wir an. Bereit? Los geht's.",
  ],
  zh: [
    "我们就从这里开始。环顾四周——我们的旅程从这里开始。",
    "这是我们的出发点。让我们开始吧。",
    "我们到了——从这里开始。准备好了吗？走吧。",
  ],
  ja: [
    "ここからスタートです。周りを見渡してください——ここから旅が始まります。",
    "ここが出発点です。始めましょう。",
    "さあ着きました——ここからです。準備はいいですか？行きましょう。",
  ],
  ar: [
    "نبدأ من هنا. ألقِ نظرة حولك — هنا تبدأ رحلتنا.",
    "هذه نقطة انطلاقنا. لنبدأ.",
    "ها نحن — هنا نبدأ. مستعد؟ هيا بنا.",
  ],
});

const T_SAME_ROOM: FullLanguageRecord<string[]> = langRecord({
  en: [
    "The next piece is right here in this room.",
    "Don't go far — our next stop is right over here.",
    "Just turn around — it's in this same gallery.",
    "Stay with me — we're not leaving this room yet.",
  ],
  es: [
    "La siguiente pieza está aquí mismo en esta sala.",
    "No te vayas lejos — nuestra próxima parada está aquí cerca.",
    "Solo da la vuelta — está en esta misma galería.",
    "Quédate conmigo — no salimos de esta sala aún.",
  ],
  he: [
    "היצירה הבאה נמצאת ממש כאן באולם הזה.",
    "אל תלך רחוק — התחנה הבאה שלנו ממש כאן.",
    "פשוט הסתובב — זה באותה גלריה.",
    "הישאר איתי — אנחנו לא עוזבים את החדר הזה עדיין.",
  ],
  fr: [
    "La prochaine pièce est juste ici dans cette salle.",
    "Ne vous éloignez pas — notre prochain arrêt est juste ici.",
    "Retournez-vous — c'est dans cette même galerie.",
    "Restez avec moi — nous ne quittons pas encore cette salle.",
  ],
  de: [
    "Das nächste Werk ist gleich hier in diesem Raum.",
    "Geh nicht weit — unser nächster Halt ist gleich hier drüben.",
    "Dreh dich einfach um — es ist in derselben Galerie.",
    "Bleib bei mir — wir verlassen diesen Raum noch nicht.",
  ],
  zh: [
    "下一件作品就在这个房间里。",
    "不要走远——我们的下一站就在这里。",
    "转身看看——就在同一个展厅里。",
    "跟着我——我们还没有离开这个房间。",
  ],
  ja: [
    "次の作品はこの部屋にあります。",
    "遠くに行かないで——次の場所はすぐそこです。",
    "振り向いてください——同じギャラリーにあります。",
    "ついてきてください——まだこの部屋を出ません。",
  ],
  ar: [
    "القطعة التالية هنا في هذه القاعة.",
    "لا تبتعد — محطتنا التالية هنا بالقرب.",
    "فقط استدر — إنها في نفس المعرض.",
    "ابقَ معي — لن نغادر هذه القاعة بعد.",
  ],
});

const T_NEXT_ROOM: FullLanguageRecord<string[]> = langRecord({
  en: [
    "Head to the next gallery. Look for signs pointing to {section}.",
    "Continue through the doorway on your right into the next room.",
    "Walk with me to {section} — it's just ahead.",
    "Let's move to the next room. Follow me through the archway.",
    "Come with me — {section} is through this doorway.",
  ],
  es: [
    "Dirígete a la siguiente galería. Busca las señales hacia {section}.",
    "Continúa por la puerta a tu derecha hacia la siguiente sala.",
    "Camina conmigo a {section} — está justo adelante.",
    "Vamos a la siguiente sala. Sígueme por el arco.",
    "Ven conmigo — {section} está por esta puerta.",
  ],
  he: [
    "עברו לגלריה הבאה. חפשו שלטים שמכוונים ל{section}.",
    "המשיכו דרך הפתח מימין לחדר הבא.",
    "בואו איתי ל{section} — זה ממש כאן.",
    "בואו נעבור לחדר הבא. עקבו אחריי דרך הקשת.",
    "בואו איתי — {section} דרך הפתח הזה.",
  ],
  fr: [
    "Dirigez-vous vers la prochaine galerie. Cherchez les panneaux vers {section}.",
    "Continuez par la porte à votre droite vers la salle suivante.",
    "Marchez avec moi vers {section} — c'est juste devant.",
    "Passons à la salle suivante. Suivez-moi sous l'arche.",
    "Venez avec moi — {section} est par cette porte.",
  ],
  de: [
    "Geh zur nächsten Galerie. Achte auf Schilder Richtung {section}.",
    "Geh weiter durch den Durchgang rechts in den nächsten Raum.",
    "Komm mit mir zu {section} — es ist gleich da vorne.",
    "Gehen wir in den nächsten Raum. Folge mir durch den Bogen.",
    "Komm mit — {section} ist durch diese Tür.",
  ],
  zh: [
    "前往下一个展厅。寻找指向{section}的标识。",
    "穿过右边的门进入下一个房间。",
    "跟我走到{section}——就在前面。",
    "我们去下一个房间吧。跟我穿过拱门。",
    "跟我来——{section}就在这扇门那边。",
  ],
  ja: [
    "次のギャラリーに向かいましょう。{section}への案内表示を探してください。",
    "右側の出入口を通って次の部屋へ進んでください。",
    "一緒に{section}へ歩きましょう——すぐ先です。",
    "次の部屋に移動しましょう。アーチを通ってついてきてください。",
    "一緒に来てください——{section}はこの出入口の先です。",
  ],
  ar: [
    "توجّه إلى المعرض التالي. ابحث عن اللافتات نحو {section}.",
    "استمر عبر المدخل على يمينك إلى القاعة التالية.",
    "امشِ معي إلى {section} — إنه في الأمام مباشرة.",
    "لننتقل إلى القاعة التالية. اتبعني عبر القوس.",
    "تعال معي — {section} عبر هذا المدخل.",
  ],
});

const T_FLOOR_UP: FullLanguageRecord<string[]> = langRecord({
  en: [
    "We're heading upstairs now. Take the stairs or elevator to {floor}.",
    "Time to go up. Head to {floor} — look for the staircase or elevator nearby.",
    "Let's head up to {floor}. Follow the signs to the stairs.",
  ],
  es: [
    "Vamos arriba ahora. Toma las escaleras o el ascensor al {floor}.",
    "Es hora de subir. Dirígete al {floor} — busca las escaleras o el ascensor.",
    "Subamos al {floor}. Sigue las señales hacia las escaleras.",
  ],
  he: [
    "אנחנו עולים עכשיו. קח את המדרגות או המעלית ל{floor}.",
    "הגיע הזמן לעלות. פנה ל{floor} — חפש את גרם המדרגות או המעלית.",
    "בואו נעלה ל{floor}. עקוב אחרי השלטים למדרגות.",
  ],
  fr: [
    "Nous montons maintenant. Prenez l'escalier ou l'ascenseur pour le {floor}.",
    "Il est temps de monter. Direction le {floor} — cherchez l'escalier ou l'ascenseur.",
    "Montons au {floor}. Suivez les panneaux vers l'escalier.",
  ],
  de: [
    "Wir gehen jetzt nach oben. Nimm die Treppe oder den Aufzug zum {floor}.",
    "Zeit nach oben zu gehen. Geh zum {floor} — such die Treppe oder den Aufzug.",
    "Gehen wir hoch zum {floor}. Folge den Schildern zur Treppe.",
  ],
  zh: [
    "我们现在上楼。走楼梯或电梯到{floor}。",
    "该上楼了。前往{floor}——找楼梯或电梯。",
    "让我们上到{floor}。跟着楼梯标识走。",
  ],
  ja: [
    "上の階に向かいましょう。階段かエレベーターで{floor}へ。",
    "上に行く時間です。{floor}へ——階段かエレベーターを探してください。",
    "{floor}に上がりましょう。階段の案内に従ってください。",
  ],
  ar: [
    "نصعد الآن. استخدم الدرج أو المصعد إلى {floor}.",
    "حان وقت الصعود. توجّه إلى {floor} — ابحث عن الدرج أو المصعد.",
    "لنصعد إلى {floor}. اتبع اللافتات نحو الدرج.",
  ],
});

const T_FLOOR_DOWN: FullLanguageRecord<string[]> = langRecord({
  en: [
    "We're heading downstairs. Take the stairs or elevator down to {floor}.",
    "Let's go down to {floor}. Look for the staircase or elevator nearby.",
    "Time to head downstairs to {floor}. Follow me.",
  ],
  es: [
    "Bajamos ahora. Toma las escaleras o el ascensor al {floor}.",
    "Vamos abajo al {floor}. Busca las escaleras o el ascensor.",
    "Es hora de bajar al {floor}. Sígueme.",
  ],
  he: [
    "אנחנו יורדים עכשיו. קח את המדרגות או המעלית ל{floor}.",
    "בואו נרד ל{floor}. חפש את גרם המדרגות או המעלית.",
    "הגיע הזמן לרדת ל{floor}. עקוב אחריי.",
  ],
  fr: [
    "Nous descendons. Prenez l'escalier ou l'ascenseur pour le {floor}.",
    "Descendons au {floor}. Cherchez l'escalier ou l'ascenseur.",
    "Il est temps de descendre au {floor}. Suivez-moi.",
  ],
  de: [
    "Wir gehen nach unten. Nimm die Treppe oder den Aufzug zum {floor}.",
    "Gehen wir runter zum {floor}. Such die Treppe oder den Aufzug.",
    "Zeit nach unten zu gehen zum {floor}. Folge mir.",
  ],
  zh: [
    "我们现在下楼。走楼梯或电梯到{floor}。",
    "我们去{floor}吧。找楼梯或电梯。",
    "该下楼到{floor}了。跟我来。",
  ],
  ja: [
    "下の階に向かいましょう。階段かエレベーターで{floor}へ。",
    "{floor}に降りましょう。階段かエレベーターを探してください。",
    "{floor}に下りる時間です。ついてきてください。",
  ],
  ar: [
    "ننزل الآن. استخدم الدرج أو المصعد إلى {floor}.",
    "لننزل إلى {floor}. ابحث عن الدرج أو المصعد.",
    "حان وقت النزول إلى {floor}. اتبعني.",
  ],
});

// ── Layout-specific same-floor transitions ──

const T_LINEAR_NEXT: FullLanguageRecord<string[]> = langRecord({
  en: [
    "Continue straight ahead to the next room — {section} is just through there.",
    "Walk straight through to {section}. You'll see it right ahead.",
    "Keep going forward. {section} is the next room down.",
  ],
  es: [
    "Continúa recto a la siguiente sala — {section} está justo ahí.",
    "Camina recto hacia {section}. Lo verás justo adelante.",
    "Sigue adelante. {section} es la siguiente sala.",
  ],
  he: [
    "המשיכו ישר לחדר הבא — {section} ממש שם.",
    "לכו ישר ל{section}. תראו את זה ממש קדימה.",
    "המשיכו קדימה. {section} הוא החדר הבא.",
  ],
  fr: [
    "Continuez tout droit vers la salle suivante — {section} est juste là.",
    "Marchez tout droit vers {section}. Vous le verrez droit devant.",
    "Continuez en avant. {section} est la prochaine salle.",
  ],
  de: ["Geh geradeaus zum nächsten Raum — {section} ist gleich dort.", "Geh geradeaus zu {section}. Du siehst es direkt vor dir.", "Weiter geradeaus. {section} ist der nächste Raum."],
  zh: ["直走到下一个房间——{section}就在那里。", "直走到{section}。就在前面。", "继续往前走。{section}是下一个房间。"],
  ja: ["まっすぐ次の部屋へ進んでください——{section}はすぐそこです。", "まっすぐ{section}へ歩いてください。すぐ前にあります。", "前に進んでください。{section}は次の部屋です。"],
  ar: ["استمر بالمشي مباشرة إلى القاعة التالية — {section} هناك مباشرة.", "امشِ مباشرة إلى {section}. ستراه أمامك.", "استمر للأمام. {section} هي القاعة التالية."],
});

const T_HUB_SPOKE: FullLanguageRecord<string[]> = langRecord({
  en: [
    "Head back through the main hall, then take the corridor to {section}.",
    "Return to the central atrium and follow signs to {section}.",
    "We're crossing through the central hall to reach {section}.",
  ],
  es: [
    "Vuelve por el salón principal y toma el pasillo hacia {section}.",
    "Regresa al atrio central y sigue las señales hacia {section}.",
    "Cruzamos el salón central para llegar a {section}.",
  ],
  he: [
    "חזור דרך האולם הראשי, ואז קח את המסדרון ל{section}.",
    "חזור לאטריום המרכזי ועקוב אחרי השלטים ל{section}.",
    "אנחנו חוצים את האולם המרכזי כדי להגיע ל{section}.",
  ],
  fr: [
    "Revenez par le hall principal, puis prenez le couloir vers {section}.",
    "Retournez à l'atrium central et suivez les panneaux vers {section}.",
    "Nous traversons le hall central pour atteindre {section}.",
  ],
  de: ["Geh zurück durch die Haupthalle und nimm den Flur zu {section}.", "Geh zurück zum zentralen Atrium und folge den Schildern zu {section}.", "Wir gehen durch die zentrale Halle zu {section}."],
  zh: ["穿过大厅，然后走向{section}的走廊。", "回到中央大厅，跟着{section}的指示走。", "我们穿过中央大厅到达{section}。"],
  ja: ["メインホールを通って、{section}への廊下に向かいましょう。", "中央のアトリウムに戻って、{section}の案内に従ってください。", "中央ホールを横切って{section}に向かいます。"],
  ar: ["عد عبر القاعة الرئيسية ثم اتجه إلى الممر نحو {section}.", "ارجع إلى الردهة المركزية واتبع اللافتات نحو {section}.", "نحن نعبر القاعة المركزية للوصول إلى {section}."],
});

const T_CAMPUS: FullLanguageRecord<string[]> = langRecord({
  en: [
    "We're heading to a different building now. Follow the signs to {section}.",
    "Walk outside and head toward the {section} building — it's a short walk.",
    "Our next stop is in {section}. Let's head over there.",
  ],
  es: [
    "Vamos a otro edificio ahora. Sigue las señales hacia {section}.",
    "Sal y dirígete al edificio de {section} — es una caminata corta.",
    "Nuestra próxima parada está en {section}. Vamos hacia allá.",
  ],
  he: [
    "אנחנו נעים לבניין אחר עכשיו. עקוב אחרי השלטים ל{section}.",
    "צא החוצה ופנה לבניין {section} — זו הליכה קצרה.",
    "התחנה הבאה שלנו ב{section}. בואו נלך לשם.",
  ],
  fr: [
    "Nous allons dans un autre bâtiment. Suivez les panneaux vers {section}.",
    "Sortez et dirigez-vous vers le bâtiment {section} — c'est une courte marche.",
    "Notre prochain arrêt est à {section}. Allons-y.",
  ],
  de: ["Wir gehen jetzt in ein anderes Gebäude. Folge den Schildern zu {section}.", "Geh nach draußen und Richtung {section} — es ist ein kurzer Weg.", "Unser nächster Halt ist in {section}. Lass uns rübergehen."],
  zh: ["我们现在去另一栋楼。跟着{section}的指示走。", "走到外面，往{section}的方向走——很短的路。", "我们的下一站在{section}。我们走过去吧。"],
  ja: ["別の建物に向かいます。{section}への案内に従ってください。", "外に出て{section}の建物へ——短い距離です。", "次の目的地は{section}です。そちらに行きましょう。"],
  ar: ["نتوجّه إلى مبنى آخر الآن. اتبع اللافتات نحو {section}.", "اخرج وتوجّه نحو مبنى {section} — إنها مسافة قصيرة.", "محطتنا التالية في {section}. هيا نذهب إلى هناك."],
});

// ── Relative directions (from floor plan positions) ──

const T_DIRECTION_LEFT: FullLanguageRecord<string> = langRecord({
  en: "Turn left and head to {section}.",
  es: "Gira a la izquierda y dirígete a {section}.",
  he: "פנה שמאלה וגש ל{section}.",
  fr: "Tournez à gauche et dirigez-vous vers {section}.",
  de: "Biege links ab und geh zu {section}.",
  zh: "左转，前往{section}。",
  ja: "左に曲がって{section}へ向かってください。",
  ar: "انعطف يساراً وتوجّه إلى {section}.",
});

const T_DIRECTION_RIGHT: FullLanguageRecord<string> = langRecord({
  en: "Turn right and head to {section}.",
  es: "Gira a la derecha y dirígete a {section}.",
  he: "פנה ימינה וגש ל{section}.",
  fr: "Tournez à droite et dirigez-vous vers {section}.",
  de: "Biege rechts ab und geh zu {section}.",
  zh: "右转，前往{section}。",
  ja: "右に曲がって{section}へ向かってください。",
  ar: "انعطف يميناً وتوجّه إلى {section}.",
});

const T_DIRECTION_STRAIGHT: FullLanguageRecord<string> = langRecord({
  en: "Continue straight ahead to {section}.",
  es: "Continúa recto hacia {section}.",
  he: "המשיכו ישר ל{section}.",
  fr: "Continuez tout droit vers {section}.",
  de: "Geh geradeaus weiter zu {section}.",
  zh: "直走到{section}。",
  ja: "まっすぐ{section}へ進んでください。",
  ar: "استمر بالمشي مباشرة إلى {section}.",
});

const T_DIRECTION_BEHIND: FullLanguageRecord<string> = langRecord({
  en: "Turn around and head back toward {section}.",
  es: "Da la vuelta y regresa hacia {section}.",
  he: "הסתובב וחזור לכיוון {section}.",
  fr: "Faites demi-tour et retournez vers {section}.",
  de: "Dreh dich um und geh zurück Richtung {section}.",
  zh: "转身往回走到{section}。",
  ja: "振り返って{section}の方へ戻ってください。",
  ar: "استدر وعد باتجاه {section}.",
});

// =============================================================================
// LAYOUT DETECTION
// =============================================================================

/**
 * Infer the museum layout from available stop data.
 * Uses floor diversity and section count as heuristics.
 */
export function inferLayout(stops: WalkingStop[]): MuseumLayout {
  const floors = new Set(stops.map((s) => s.floor).filter(Boolean));
  const sections = new Set(stops.map((s) => s.sectionId).filter(Boolean));

  if (floors.size > 2) return "multi-floor";
  if (sections.size > 8) return "hub-and-spoke";
  if (floors.size === 1 && sections.size <= 6) return "linear";
  return "hub-and-spoke";
}

// =============================================================================
// RELATIVE DIRECTION FROM FLOOR PLAN POSITIONS
// =============================================================================

/**
 * Estimate a relative direction (left/right/straight/behind) from
 * gallery positions on the floor plan.
 */
export function estimateRelativeDirection(
  from: GalleryPosition,
  to: GalleryPosition,
): "left" | "right" | "straight" | "behind" {
  const dx = to.x - from.x;
  const dy = to.y - from.y;

  // Floor plan convention: (0,0) = top-left, y increases downward (toward entrance).
  // Visitor faces "forward" = upward on floor plan = decreasing y.
  // atan2(dx, -dy) gives angle from the visitor's forward direction.
  const angle = Math.atan2(dx, -dy) * (180 / Math.PI);

  if (angle >= -45 && angle < 45) return "straight";
  if (angle >= 45 && angle < 135) return "right";
  if (angle >= -135 && angle < -45) return "left";
  return "behind";
}

// =============================================================================
// MAIN GENERATOR
// =============================================================================

/**
 * Generate a walking direction for a single transition between two stops.
 *
 * @param stopIndex - 0-based index of the CURRENT stop (the one we're walking TO)
 * @param current - The current stop
 * @param previous - The previous stop (null for first stop)
 * @param options - Language, layout, floor plan data
 * @returns A non-empty spoken walking instruction
 */
export function generateWalkingDirection(
  stopIndex: number,
  current: WalkingStop,
  previous: WalkingStop | null,
  options: DirectionOptions = {},
): string {
  const { language = "en", galleryPositions } = options;
  const layout = options.layout || (previous ? inferLayout([previous, current]) : "linear");

  // ── First stop ──
  if (stopIndex === 0 || !previous) {
    return pick(T_FIRST_STOP[language]);
  }

  const section = current.sectionName || current.sectionId || "";

  // ── Same section/gallery ──
  if (
    current.sectionId &&
    previous.sectionId &&
    current.sectionId === previous.sectionId
  ) {
    return pick(T_SAME_ROOM[language]);
  }

  // ── Floor change ──
  const fromFloor = normalizeFloor(previous.floor);
  const toFloor = normalizeFloor(current.floor);

  if (fromFloor !== null && toFloor !== null && fromFloor !== toFloor) {
    const floorLabel = current.floor || `floor ${toFloor}`;
    if (toFloor > fromFloor) {
      return pick(T_FLOOR_UP[language]).replace("{floor}", floorLabel);
    }
    return pick(T_FLOOR_DOWN[language]).replace("{floor}", floorLabel);
  }

  // ── Floor plan relative directions ──
  if (galleryPositions && current.sectionId && previous.sectionId) {
    const fromPos = galleryPositions.find((g) => g.sectionId === previous.sectionId);
    const toPos = galleryPositions.find((g) => g.sectionId === current.sectionId);

    if (fromPos && toPos) {
      const dir = estimateRelativeDirection(fromPos, toPos);
      return getDirectionalTemplate(dir, language).replace("{section}", section);
    }
  }

  // ── Layout-specific same-floor transitions ──
  return getLayoutTemplate(layout, language, section);
}

/**
 * Generate walking directions for ALL stops in a tour.
 * Returns an array parallel to the stops array.
 */
export function generateAllWalkingDirections(
  stops: WalkingStop[],
  options: DirectionOptions = {},
): string[] {
  const layout = options.layout || inferLayout(stops);
  const opts = { ...options, layout };

  return stops.map((stop, i) =>
    generateWalkingDirection(i, stop, i > 0 ? stops[i - 1] : null, opts),
  );
}

/**
 * Fill in missing walking directions for a tour.
 * Only replaces empty/missing instructions; preserves existing ones.
 *
 * @param stops - Array of stops with their current walkingInstruction values
 * @param options - Language, layout, floor plan data
 * @returns The same array with empty instructions filled in
 */
export function fillMissingWalkingDirections<
  T extends WalkingStop & { walkingInstruction?: string },
>(stops: T[], options: DirectionOptions = {}): T[] {
  const layout = options.layout || inferLayout(stops);
  const opts = { ...options, layout };

  return stops.map((stop, i) => {
    if (stop.walkingInstruction && stop.walkingInstruction.trim()) {
      return stop;
    }

    const direction = generateWalkingDirection(
      i,
      stop,
      i > 0 ? stops[i - 1] : null,
      opts,
    );

    return { ...stop, walkingInstruction: direction };
  });
}

// =============================================================================
// HELPERS
// =============================================================================

function pick(options: string[]): string {
  return options[Math.floor(Math.random() * options.length)];
}

function normalizeFloor(floor?: string): number | null {
  if (!floor) return null;
  const match = floor.match(/(\d+)/);
  if (match) return parseInt(match[1], 10);
  if (/ground|lobby|entrada|כניסה|rez/i.test(floor)) return 0;
  if (/basement|sótano|מרתף|sous-sol|lower/i.test(floor)) return -1;
  return null;
}

function getDirectionalTemplate(
  dir: "left" | "right" | "straight" | "behind",
  language: Language,
): string {
  switch (dir) {
    case "left":
      return T_DIRECTION_LEFT[language];
    case "right":
      return T_DIRECTION_RIGHT[language];
    case "straight":
      return T_DIRECTION_STRAIGHT[language];
    case "behind":
      return T_DIRECTION_BEHIND[language];
  }
}

function getLayoutTemplate(
  layout: MuseumLayout,
  language: Language,
  section: string,
): string {
  switch (layout) {
    case "linear":
      return pick(T_LINEAR_NEXT[language]).replace("{section}", section);
    case "hub-and-spoke":
      return pick(T_HUB_SPOKE[language]).replace("{section}", section);
    case "campus":
      return pick(T_CAMPUS[language]).replace("{section}", section);
    case "multi-floor":
    default:
      return pick(T_NEXT_ROOM[language]).replace("{section}", section);
  }
}

// =============================================================================
// DETECTED LAYOUT INTEGRATION
// =============================================================================

/**
 * Map a DetectedMuseumLayout's layoutType string to the walking direction
 * MuseumLayout type. Handles the "hub-spoke" → "hub-and-spoke" mapping.
 */
export function mapDetectedLayoutType(
  layoutType: string,
): MuseumLayout {
  switch (layoutType) {
    case "linear":
      return "linear";
    case "hub-spoke":
    case "hub-and-spoke":
      return "hub-and-spoke";
    case "campus":
      return "campus";
    case "multi-floor":
      return "multi-floor";
    default:
      return "linear";
  }
}

/**
 * Build DirectionOptions from a detected museum layout.
 *
 * Converts the auto-detected layout data (from the layout detector module)
 * into options the walking direction generator can use directly.
 */
export function buildDirectionOptionsFromLayout(
  detectedLayout: {
    layoutType: string;
    floorCount: number;
    galleryNames: string[];
    walkingSequence?: string[];
    floors?: Array<{
      name: string;
      level?: number;
      galleries: Array<{ name: string; floor?: string; wing?: string; walkingOrder: number }>;
    }>;
  },
  language?: Language,
  museumName?: string,
): DirectionOptions {
  const layout = mapDetectedLayoutType(detectedLayout.layoutType);

  // Build gallery positions from floor data if available
  const galleryPositions: GalleryPosition[] = [];
  if (detectedLayout.floors) {
    for (const floor of detectedLayout.floors) {
      const galleriesOnFloor = floor.galleries;
      const count = galleriesOnFloor.length;
      galleriesOnFloor.forEach((g, idx) => {
        galleryPositions.push({
          sectionId: g.name,
          sectionName: g.name,
          floor: g.floor || floor.name,
          x: count > 1 ? idx / (count - 1) : 0.5,
          y: count > 1 ? idx / (count - 1) : 0.5,
        });
      });
    }
  }

  return {
    language,
    layout,
    galleryPositions: galleryPositions.length > 0 ? galleryPositions : undefined,
    museumName,
  };
}

/**
 * Reorder stops based on the detected walking sequence.
 * Stops whose sectionName matches a gallery in the walking sequence
 * are sorted to follow that physical order.
 */
export function reorderStopsByLayout<T extends WalkingStop>(
  stops: T[],
  walkingSequence: string[],
): T[] {
  if (!walkingSequence.length || !stops.length) return stops;

  const sequenceOrder = new Map<string, number>();
  walkingSequence.forEach((name, idx) => {
    sequenceOrder.set(name.toLowerCase(), idx);
  });

  return [...stops].sort((a, b) => {
    const aSection = (a.sectionName || a.sectionId || "").toLowerCase();
    const bSection = (b.sectionName || b.sectionId || "").toLowerCase();

    const aOrder = sequenceOrder.get(aSection) ?? findClosestMatch(aSection, sequenceOrder);
    const bOrder = sequenceOrder.get(bSection) ?? findClosestMatch(bSection, sequenceOrder);

    if (aOrder !== undefined && bOrder !== undefined) return aOrder - bOrder;
    if (aOrder !== undefined) return -1;
    if (bOrder !== undefined) return 1;

    // Fallback: preserve original order
    return (a.walkingOrder ?? 0) - (b.walkingOrder ?? 0);
  });
}

/**
 * Find the closest fuzzy match in the walking sequence map.
 * Returns undefined if no reasonable match exists.
 */
function findClosestMatch(
  name: string,
  sequenceOrder: Map<string, number>,
): number | undefined {
  if (!name) return undefined;
  for (const [key, order] of sequenceOrder) {
    if (key.includes(name) || name.includes(key)) return order;
  }
  return undefined;
}
