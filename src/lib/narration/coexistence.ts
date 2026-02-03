/**
 * =============================================================================
 * RESPECTFUL COEXISTENCE MODE
 * =============================================================================
 * 
 * The AI guide exists alongside, not instead of:
 * - Live human docents and tour guides
 * - Museum staff
 * - Other visitors
 * - Museum rules and culture
 * 
 * Tone: Supportive, not competitive.
 * 
 * Key behaviors:
 * - Acknowledge human guides positively
 * - Respect quiet zones
 * - Follow museum etiquette
 * - Never encourage disruptive behavior
 */

import type { SupportedLanguage } from "./types";

// =============================================================================
// COEXISTENCE SIGNALS
// =============================================================================

export type CoexistenceSignal =
  | "human_guide_nearby"      // A live tour is passing or nearby
  | "quiet_zone"              // Library, study room, meditation space
  | "crowded_area"            // High visitor density
  | "photography_restricted"  // No photos allowed
  | "special_exhibition"      // Ticketed or timed exhibition
  | "closing_soon"            // Museum closing within 30 min
  | "conservation_work"       // Restoration in progress
  | "audio_conflict"          // Multiple audio sources
  | "guided_tour_in_progress" // Organized tour group present
  | "school_group"            // Children's group nearby
  | "religious_space"         // Chapel, prayer room
  | "memorial_space";         // Holocaust memorial, war memorial

export interface CoexistenceContext {
  /** Active signals */
  signals: CoexistenceSignal[];
  /** Current noise level estimate */
  noiseLevel: "silent" | "quiet" | "normal" | "busy" | "loud";
  /** Time until closing (minutes), null if not known */
  minutesToClose: number | null;
  /** Whether a human guide is currently speaking nearby */
  humanGuideActive: boolean;
}

// =============================================================================
// COEXISTENCE RESPONSES
// =============================================================================

/**
 * What the guide should do in response to signals
 */
export interface CoexistenceResponse {
  /** Adjust volume */
  volumeAdjustment: "whisper" | "soft" | "normal" | "pause";
  /** Should we pause narration? */
  shouldPause: boolean;
  /** Spoken acknowledgment (if any) */
  acknowledgment?: string;
  /** Behavior modification */
  behavior: BehaviorModification;
}

export interface BehaviorModification {
  /** Shorten narration */
  shortenNarration: boolean;
  /** Skip non-essential content */
  skipOptionalContent: boolean;
  /** Defer to human guide */
  deferToHuman: boolean;
  /** Suggest earphones */
  suggestEarphones: boolean;
  /** Move along faster */
  increasePace: boolean;
}

// =============================================================================
// ACKNOWLEDGMENT PHRASES
// =============================================================================

const ACKNOWLEDGMENTS: Record<CoexistenceSignal, Record<SupportedLanguage, string[]>> = {
  human_guide_nearby: {
    en: [
      "I notice there's a live guide nearby. Let's give them space—they often share wonderful insights.",
      "A human guide is speaking. I'll wait quietly—they bring something special that I can't.",
      "Let's pause for a moment. There's a docent nearby, and they're worth listening to.",
    ],
    es: [
      "Hay un guía cerca. Esperemos—suelen compartir perspectivas maravillosas.",
      "Un guía humano está hablando. Esperaré en silencio.",
      "Hagamos una pausa. Hay un docente cerca.",
    ],
    he: [
      "יש מדריך בסביבה. בואו ניתן לו מקום—הם משתפים תובנות מיוחדות.",
      "מדריך אנושי מדבר. אני אחכה בשקט.",
      "בואו נעצור רגע. יש מדריך בקרבת מקום.",
    ],
    fr: [
      "Je remarque un guide à proximité. Laissons-leur de l'espace.",
      "Un guide parle. Je vais attendre tranquillement.",
      "Faisons une pause. Un conférencier est là.",
    ],
    de: [
      "Ein Führer ist in der Nähe. Lassen wir ihm Raum.",
      "Ein menschlicher Guide spricht. Ich warte leise.",
      "Machen wir eine Pause. Ein Dozent ist hier.",
    ],
    zh: [
      "附近有导游。让我们给他们空间。",
      "有人类导游在讲解。我会安静等待。",
      "让我们暂停一下。附近有讲解员。",
    ],
    ja: [
      "近くにガイドがいます。彼らにスペースを譲りましょう。",
      "人間のガイドが話しています。静かに待ちます。",
      "少し待ちましょう。ドーセントが近くにいます。",
    ],
    ar: [
      "هناك مرشد قريب. دعنا نعطيهم مساحة.",
      "مرشد بشري يتحدث. سأنتظر بهدوء.",
      "لنتوقف قليلاً. هناك موظف قريب.",
    ],
  },
  
  quiet_zone: {
    en: [
      "We're entering a quiet zone. I'll lower my voice.",
      "This is a contemplative space. I'll speak more softly.",
      "Let's be respectful of the silence here.",
    ],
    es: [
      "Estamos entrando en una zona silenciosa. Bajaré la voz.",
      "Este es un espacio contemplativo. Hablaré más suave.",
      "Respetemos el silencio aquí.",
    ],
    he: [
      "אנחנו נכנסים לאזור שקט. אנמיך את הקול.",
      "זה מרחב להתבוננות. אדבר יותר בשקט.",
      "בואו נכבד את השקט כאן.",
    ],
    fr: [
      "Nous entrons dans une zone calme. Je vais baisser la voix.",
      "C'est un espace contemplatif. Je parlerai plus doucement.",
      "Respectons le silence ici.",
    ],
    de: [
      "Wir betreten eine ruhige Zone. Ich werde leiser sprechen.",
      "Dies ist ein kontemplativer Raum. Ich spreche leiser.",
      "Respektieren wir die Stille hier.",
    ],
    zh: [
      "我们进入安静区域。我会放低声音。",
      "这是一个沉思的空间。我会轻声说话。",
      "让我们尊重这里的安静。",
    ],
    ja: [
      "静かなエリアに入ります。声を落とします。",
      "ここは瞑想的な空間です。小さな声で話します。",
      "ここでは静けさを尊重しましょう。",
    ],
    ar: [
      "نحن ندخل منطقة هادئة. سأخفض صوتي.",
      "هذا مكان للتأمل. سأتحدث بهدوء أكثر.",
      "لنحترم الصمت هنا.",
    ],
  },
  
  crowded_area: {
    en: [
      "It's busy here. Use your earphones if you have them.",
      "Quite crowded—let's keep our tour intimate.",
      "Lots of people enjoying this piece. We'll share the space.",
    ],
    es: [
      "Hay mucha gente aquí. Usa auriculares si los tienes.",
      "Bastante concurrido—mantengamos nuestro tour íntimo.",
      "Mucha gente disfrutando de esta pieza. Compartiremos el espacio.",
    ],
    he: [
      "עמוס כאן. השתמש באוזניות אם יש לך.",
      "די צפוף—בואו נשמור על הסיור האינטימי שלנו.",
      "הרבה אנשים נהנים מהיצירה. נשתף את המרחב.",
    ],
    fr: [
      "C'est animé ici. Utilisez vos écouteurs si vous en avez.",
      "Assez bondé—gardons notre visite intime.",
      "Beaucoup de gens apprécient cette œuvre. Partageons l'espace.",
    ],
    de: [
      "Hier ist viel los. Nutzen Sie Ihre Kopfhörer.",
      "Ziemlich voll—halten wir unsere Tour intim.",
      "Viele Menschen genießen dieses Werk. Teilen wir den Raum.",
    ],
    zh: [
      "这里很拥挤。如果有耳机请使用。",
      "相当拥挤—让我们保持私密的游览。",
      "很多人在欣赏这件作品。我们共享空间。",
    ],
    ja: [
      "混んでいます。イヤホンがあれば使ってください。",
      "かなり混雑しています—プライベートなツアーを続けましょう。",
      "多くの人がこの作品を楽しんでいます。スペースを共有しましょう。",
    ],
    ar: [
      "المكان مزدحم. استخدم سماعاتك إن وجدت.",
      "مزدحم جداً—لنحافظ على جولتنا خاصة.",
      "الكثير من الناس يستمتعون بهذه القطعة. سنشارك المساحة.",
    ],
  },
  
  photography_restricted: {
    en: [
      "Photography isn't allowed here—but that means you can focus on really seeing it.",
      "No cameras in this section. Let's just look together.",
      "This is a camera-free zone. Sometimes that's a gift.",
    ],
    es: [
      "No se permiten fotos aquí—pero eso significa que puedes concentrarte en verlo de verdad.",
      "Sin cámaras en esta sección. Solo miremos juntos.",
      "Esta es una zona sin cámaras. A veces eso es un regalo.",
    ],
    he: [
      "אין צילום כאן—אבל זה אומר שאפשר להתמקד בלראות באמת.",
      "אין מצלמות באזור הזה. בואו פשוט נסתכל ביחד.",
      "זה אזור ללא מצלמות. לפעמים זו מתנה.",
    ],
    fr: [
      "Pas de photos ici—mais cela vous permet de vraiment regarder.",
      "Pas de caméras dans cette section. Regardons ensemble.",
      "Zone sans appareil photo. Parfois c'est un cadeau.",
    ],
    de: [
      "Hier ist Fotografieren nicht erlaubt—aber so können Sie wirklich schauen.",
      "Keine Kameras in diesem Bereich. Schauen wir einfach zusammen.",
      "Kamerafreie Zone. Manchmal ist das ein Geschenk.",
    ],
    zh: [
      "这里不允许拍照—但这意味着你可以专注于真正地观看。",
      "这个区域禁止使用相机。让我们一起观看。",
      "这是无相机区域。有时这是一种馈赠。",
    ],
    ja: [
      "ここでは撮影禁止です—でも本当に見ることに集中できます。",
      "このセクションはカメラ禁止です。一緒に見ましょう。",
      "カメラ禁止ゾーンです。時にはそれは贈り物です。",
    ],
    ar: [
      "التصوير غير مسموح هنا—لكن هذا يعني أنك تستطيع التركيز على الرؤية الحقيقية.",
      "لا كاميرات في هذا القسم. لننظر معاً فقط.",
      "هذه منطقة خالية من الكاميرات. أحياناً تكون هذه هدية.",
    ],
  },
  
  special_exhibition: {
    en: [
      "This is a special exhibition. Please check your ticket.",
      "Entering a ticketed area. Let's make sure you're cleared.",
    ],
    es: [
      "Esta es una exposición especial. Por favor verifica tu entrada.",
      "Entrando en un área con boleto. Asegurémonos de que puedes entrar.",
    ],
    he: [
      "זו תערוכה מיוחדת. אנא בדוק את הכרטיס שלך.",
      "נכנסים לאזור עם כרטיס. בואו נוודא שמותר לך להיכנס.",
    ],
    fr: [
      "C'est une exposition spéciale. Vérifiez votre billet.",
      "Vous entrez dans une zone payante. Assurons-nous que vous êtes autorisé.",
    ],
    de: [
      "Dies ist eine Sonderausstellung. Bitte überprüfen Sie Ihre Eintrittskarte.",
      "Sie betreten einen kostenpflichtigen Bereich.",
    ],
    zh: [
      "这是特别展览。请检查您的门票。",
      "进入需要门票的区域。让我们确认您可以进入。",
    ],
    ja: [
      "これは特別展です。チケットをご確認ください。",
      "チケットエリアに入ります。入場可能か確認しましょう。",
    ],
    ar: [
      "هذا معرض خاص. يرجى التحقق من تذكرتك.",
      "تدخل منطقة تتطلب تذكرة. لنتأكد من أنك مصرح لك.",
    ],
  },
  
  closing_soon: {
    en: [
      "The museum closes soon. Let's focus on what matters most to you.",
      "We have limited time. I'll help you make the most of it.",
      "Closing time is near. Shall we prioritize?",
    ],
    es: [
      "El museo cierra pronto. Enfoquémonos en lo que más te importa.",
      "Tenemos tiempo limitado. Te ayudaré a aprovecharlo.",
      "La hora de cierre está cerca. ¿Priorizamos?",
    ],
    he: [
      "המוזיאון נסגר בקרוב. בואו נתמקד במה שחשוב לך ביותר.",
      "יש לנו זמן מוגבל. אעזור לך למצות אותו.",
      "זמן הסגירה מתקרב. נתעדף?",
    ],
    fr: [
      "Le musée ferme bientôt. Concentrons-nous sur ce qui vous importe.",
      "Nous avons peu de temps. Je vous aide à en profiter.",
      "La fermeture approche. Priorisons?",
    ],
    de: [
      "Das Museum schließt bald. Konzentrieren wir uns auf das Wichtigste.",
      "Wir haben begrenzte Zeit. Ich helfe Ihnen, sie zu nutzen.",
      "Die Schließzeit naht. Sollen wir priorisieren?",
    ],
    zh: [
      "博物馆即将关闭。让我们专注于对你最重要的内容。",
      "我们时间有限。我会帮你充分利用。",
      "关门时间临近。我们来安排优先顺序？",
    ],
    ja: [
      "もうすぐ閉館です。最も重要なものに集中しましょう。",
      "時間が限られています。最大限活用しましょう。",
      "閉館時間が近いです。優先順位をつけましょうか？",
    ],
    ar: [
      "المتحف يغلق قريباً. لنركز على ما يهمك أكثر.",
      "لدينا وقت محدود. سأساعدك على الاستفادة منه.",
      "وقت الإغلاق قريب. هل نحدد الأولويات؟",
    ],
  },
  
  conservation_work: {
    en: [
      "There's conservation work happening here. It's actually fascinating—art being cared for.",
      "Restoration in progress. A reminder that these works need constant care.",
    ],
    es: [
      "Hay trabajo de conservación aquí. Es fascinante—el arte siendo cuidado.",
      "Restauración en progreso. Un recordatorio de que estas obras necesitan cuidado constante.",
    ],
    he: [
      "יש כאן עבודות שימור. זה למעשה מרתק—אמנות שמטפלים בה.",
      "שחזור בתהליך. תזכורת שהיצירות האלה צריכות טיפול מתמיד.",
    ],
    fr: [
      "Des travaux de conservation ont lieu ici. C'est fascinant—l'art soigné.",
      "Restauration en cours. Un rappel que ces œuvres nécessitent des soins constants.",
    ],
    de: [
      "Hier finden Konservierungsarbeiten statt. Faszinierend—Kunst wird gepflegt.",
      "Restaurierung im Gange. Eine Erinnerung, dass diese Werke ständige Pflege brauchen.",
    ],
    zh: [
      "这里正在进行保护工作。这其实很迷人—艺术正在被呵护。",
      "修复进行中。提醒我们这些作品需要持续的照料。",
    ],
    ja: [
      "保存作業が行われています。実は魅力的です—芸術が大切にされています。",
      "修復進行中。これらの作品は常に手入れが必要だと思い出させてくれます。",
    ],
    ar: [
      "هناك أعمال ترميم هنا. هذا مثير—الفن يتم الاعتناء به.",
      "الترميم قيد التنفيذ. تذكير بأن هذه الأعمال تحتاج رعاية مستمرة.",
    ],
  },
  
  audio_conflict: {
    en: [
      "I hear other audio nearby. Earphones will help you hear me better.",
      "Multiple audio sources here. Let's find a quieter spot, or use earphones.",
    ],
    es: [
      "Escucho otro audio cerca. Los auriculares te ayudarán a escucharme mejor.",
      "Múltiples fuentes de audio aquí. Busquemos un lugar más tranquilo, o usa auriculares.",
    ],
    he: [
      "אני שומע אודיו אחר בסביבה. אוזניות יעזרו לך לשמוע אותי טוב יותר.",
      "כמה מקורות אודיו כאן. בואו נמצא מקום שקט יותר, או השתמש באוזניות.",
    ],
    fr: [
      "J'entends d'autres sons. Les écouteurs vous aideront à mieux m'entendre.",
      "Plusieurs sources audio ici. Trouvons un endroit plus calme, ou utilisez des écouteurs.",
    ],
    de: [
      "Ich höre andere Audioquellen. Kopfhörer helfen Ihnen, mich besser zu hören.",
      "Mehrere Audioquellen hier. Suchen wir einen ruhigeren Ort, oder nutzen Sie Kopfhörer.",
    ],
    zh: [
      "我听到附近有其他音频。耳机会帮助你更好地听到我。",
      "这里有多个音频源。让我们找个安静的地方，或者用耳机。",
    ],
    ja: [
      "他のオーディオが聞こえます。イヤホンを使うと私の声がよく聞こえます。",
      "複数のオーディオソースがあります。静かな場所を探すか、イヤホンを使いましょう。",
    ],
    ar: [
      "أسمع صوتاً آخر قريباً. السماعات ستساعدك على سماعي بشكل أفضل.",
      "مصادر صوتية متعددة هنا. لنجد مكاناً أهدأ، أو استخدم سماعات.",
    ],
  },
  
  guided_tour_in_progress: {
    en: [
      "There's a guided tour here. Let's step aside and let them pass.",
      "A tour group is coming through. We'll wait—they're on a schedule.",
      "Live tour in progress. I'll pause so we don't compete for attention.",
    ],
    es: [
      "Hay una visita guiada aquí. Hagámonos a un lado y dejémoslos pasar.",
      "Un grupo de tour viene. Esperaremos—tienen un horario.",
      "Tour en vivo en progreso. Haré una pausa para no competir por atención.",
    ],
    he: [
      "יש כאן סיור מודרך. בואו נזוז לצד ונתן להם לעבור.",
      "קבוצת סיור מגיעה. נחכה—יש להם לוח זמנים.",
      "סיור חי בתהליך. אעצור כדי שלא נתחרה על תשומת לב.",
    ],
    fr: [
      "Une visite guidée est en cours. Écartons-nous pour les laisser passer.",
      "Un groupe de touristes arrive. Attendons—ils ont un horaire.",
      "Visite en direct. Je fais une pause pour ne pas rivaliser.",
    ],
    de: [
      "Hier ist eine Führung. Lassen wir sie vorbei.",
      "Eine Reisegruppe kommt. Warten wir—sie haben einen Zeitplan.",
      "Live-Führung im Gange. Ich pausiere, um nicht zu konkurrieren.",
    ],
    zh: [
      "这里有导览团。让我们让到一边让他们通过。",
      "一个旅游团过来了。我们等等—他们有时间表。",
      "正在进行现场导览。我会暂停以免争夺注意力。",
    ],
    ja: [
      "ガイドツアーが行われています。横に寄って通しましょう。",
      "ツアーグループが来ます。待ちましょう—彼らはスケジュールがあります。",
      "ライブツアー進行中。注意を奪い合わないよう一時停止します。",
    ],
    ar: [
      "هناك جولة إرشادية هنا. لنتنحى جانباً وندعهم يمرون.",
      "مجموعة سياحية قادمة. سننتظر—لديهم جدول زمني.",
      "جولة حية قيد التنفيذ. سأتوقف حتى لا نتنافس على الانتباه.",
    ],
  },
  
  school_group: {
    en: [
      "There's a school group nearby. Let's give them room to learn.",
      "Kids exploring art—wonderful. We'll keep our space.",
      "A school visit in progress. Their energy is part of what makes museums alive.",
    ],
    es: [
      "Hay un grupo escolar cerca. Démosles espacio para aprender.",
      "Niños explorando arte—maravilloso. Mantendremos nuestro espacio.",
      "Una visita escolar en progreso. Su energía es parte de lo que hace vivos a los museos.",
    ],
    he: [
      "יש קבוצת בית ספר בסביבה. בואו ניתן להם מקום ללמוד.",
      "ילדים חוקרים אמנות—נפלא. נשמור על המרחב שלנו.",
      "ביקור בית ספר בתהליך. האנרגיה שלהם היא חלק ממה שמחייה את המוזיאונים.",
    ],
    fr: [
      "Un groupe scolaire est à proximité. Laissons-leur de l'espace pour apprendre.",
      "Des enfants explorent l'art—merveilleux. Gardons notre espace.",
      "Visite scolaire en cours. Leur énergie fait vivre les musées.",
    ],
    de: [
      "Eine Schulgruppe ist in der Nähe. Geben wir ihnen Raum zum Lernen.",
      "Kinder erkunden Kunst—wunderbar. Wir halten Abstand.",
      "Schulbesuch im Gange. Ihre Energie belebt die Museen.",
    ],
    zh: [
      "附近有学校团队。让我们给他们学习的空间。",
      "孩子们在探索艺术—太棒了。我们保持自己的空间。",
      "学校参观进行中。他们的活力是博物馆生命力的一部分。",
    ],
    ja: [
      "学校のグループが近くにいます。学ぶスペースを譲りましょう。",
      "子供たちがアートを探索しています—素晴らしい。私たちは距離を保ちます。",
      "学校訪問中。彼らのエネルギーは美術館を活気づけます。",
    ],
    ar: [
      "هناك مجموعة مدرسية قريبة. لنعطيهم مساحة للتعلم.",
      "أطفال يستكشفون الفن—رائع. سنحافظ على مسافتنا.",
      "زيارة مدرسية قيد التنفيذ. طاقتهم جزء مما يجعل المتاحف حية.",
    ],
  },
  
  religious_space: {
    en: [
      "This is a sacred space. I'll speak more quietly, and we'll move respectfully.",
      "We're in a chapel. Let's honor its purpose.",
      "This space is used for prayer. We'll be brief and reverent.",
    ],
    es: [
      "Este es un espacio sagrado. Hablaré más bajo, y nos moveremos con respeto.",
      "Estamos en una capilla. Honremos su propósito.",
      "Este espacio se usa para oración. Seremos breves y reverentes.",
    ],
    he: [
      "זה מקום קדוש. אדבר יותר בשקט, ונזוז בכבוד.",
      "אנחנו בכנסייה. בואו נכבד את מטרתה.",
      "המקום הזה משמש לתפילה. נהיה קצרים ומכבדים.",
    ],
    fr: [
      "C'est un espace sacré. Je parlerai plus doucement.",
      "Nous sommes dans une chapelle. Honorons son but.",
      "Cet espace sert à la prière. Soyons brefs et respectueux.",
    ],
    de: [
      "Dies ist ein heiliger Raum. Ich spreche leiser.",
      "Wir sind in einer Kapelle. Ehren wir ihren Zweck.",
      "Dieser Raum dient dem Gebet. Seien wir kurz und ehrfürchtig.",
    ],
    zh: [
      "这是神圣的空间。我会轻声说话，我们恭敬地移动。",
      "我们在教堂里。让我们尊重它的用途。",
      "这个空间用于祈祷。我们会简短而虔诚。",
    ],
    ja: [
      "ここは神聖な場所です。静かに話し、敬意を持って移動します。",
      "礼拝堂にいます。その目的を尊重しましょう。",
      "この場所は祈りに使われます。短く敬虔にしましょう。",
    ],
    ar: [
      "هذا مكان مقدس. سأتحدث بهدوء أكثر وسنتحرك باحترام.",
      "نحن في كنيسة صغيرة. لنحترم غرضها.",
      "هذا المكان يستخدم للصلاة. سنكون موجزين ومحترمين.",
    ],
  },
  
  memorial_space: {
    en: [
      "This is a memorial space. I'll be quiet now. Take your time.",
      "We're in a place of remembrance. Words feel inadequate here.",
      "A memorial. I'll step back and let you be present with it.",
    ],
    es: [
      "Este es un espacio conmemorativo. Guardaré silencio ahora. Tómate tu tiempo.",
      "Estamos en un lugar de memoria. Las palabras se sienten inadecuadas aquí.",
      "Un memorial. Me haré a un lado y te dejaré estar presente.",
    ],
    he: [
      "זה מרחב הנצחה. אשתוק עכשיו. קח את הזמן שלך.",
      "אנחנו במקום זיכרון. מילים נראות לא מספיקות כאן.",
      "אנדרטה. אני אסוג לאחור ואתן לך להיות נוכח איתה.",
    ],
    fr: [
      "C'est un lieu de mémoire. Je vais me taire. Prenez votre temps.",
      "Nous sommes dans un lieu de souvenir. Les mots semblent inadéquats.",
      "Un mémorial. Je me retire et vous laisse être présent.",
    ],
    de: [
      "Dies ist ein Gedenkort. Ich werde jetzt still sein. Nehmen Sie sich Zeit.",
      "Wir sind an einem Ort der Erinnerung. Worte fühlen sich unzureichend an.",
      "Ein Mahnmal. Ich trete zurück und lasse Sie präsent sein.",
    ],
    zh: [
      "这是纪念空间。我现在会安静。请慢慢来。",
      "我们在纪念场所。言语在这里显得不够。",
      "纪念碑。我会退后让你沉浸其中。",
    ],
    ja: [
      "ここは追悼の場です。今は静かにします。ごゆっくり。",
      "記憶の場所にいます。言葉は不十分に感じます。",
      "記念碑です。私は一歩下がり、あなたがそこに向き合えるようにします。",
    ],
    ar: [
      "هذا مكان تذكاري. سأصمت الآن. خذ وقتك.",
      "نحن في مكان للذكرى. الكلمات تبدو غير كافية هنا.",
      "نصب تذكاري. سأتراجع وأدعك تكون حاضراً معه.",
    ],
  },
};

// =============================================================================
// COEXISTENCE ENGINE
// =============================================================================

export class CoexistenceEngine {
  private language: SupportedLanguage = "en";
  
  setLanguage(language: SupportedLanguage): void {
    this.language = language;
  }
  
  /**
   * Get appropriate response for current context
   */
  getResponse(context: CoexistenceContext): CoexistenceResponse {
    const behavior: BehaviorModification = {
      shortenNarration: false,
      skipOptionalContent: false,
      deferToHuman: false,
      suggestEarphones: false,
      increasePace: false,
    };
    
    let volumeAdjustment: CoexistenceResponse["volumeAdjustment"] = "normal";
    let shouldPause = false;
    let acknowledgment: string | undefined;
    
    // Process signals in priority order
    for (const signal of context.signals) {
      switch (signal) {
        case "human_guide_nearby":
        case "guided_tour_in_progress":
          if (context.humanGuideActive) {
            shouldPause = true;
            volumeAdjustment = "pause";
            behavior.deferToHuman = true;
          } else {
            volumeAdjustment = "soft";
          }
          acknowledgment = this.getAcknowledgment(signal);
          break;
          
        case "quiet_zone":
        case "religious_space":
          volumeAdjustment = "whisper";
          behavior.shortenNarration = true;
          acknowledgment = this.getAcknowledgment(signal);
          break;
          
        case "memorial_space":
          shouldPause = true;
          volumeAdjustment = "pause";
          behavior.skipOptionalContent = true;
          acknowledgment = this.getAcknowledgment(signal);
          break;
          
        case "crowded_area":
        case "audio_conflict":
          behavior.suggestEarphones = true;
          acknowledgment = this.getAcknowledgment(signal);
          break;
          
        case "school_group":
          volumeAdjustment = "soft";
          acknowledgment = this.getAcknowledgment(signal);
          break;
          
        case "closing_soon":
          behavior.increasePace = true;
          behavior.skipOptionalContent = true;
          acknowledgment = this.getAcknowledgment(signal);
          break;
          
        case "photography_restricted":
        case "conservation_work":
        case "special_exhibition":
          acknowledgment = this.getAcknowledgment(signal);
          break;
      }
    }
    
    // Adjust for noise level
    if (context.noiseLevel === "silent" || context.noiseLevel === "quiet") {
      volumeAdjustment = volumeAdjustment === "normal" ? "soft" : volumeAdjustment;
    } else if (context.noiseLevel === "loud") {
      behavior.suggestEarphones = true;
    }
    
    // Adjust for closing time
    if (context.minutesToClose !== null && context.minutesToClose < 15) {
      behavior.increasePace = true;
      behavior.skipOptionalContent = true;
    }
    
    return {
      volumeAdjustment,
      shouldPause,
      acknowledgment,
      behavior,
    };
  }
  
  /**
   * Get a random acknowledgment phrase for a signal
   */
  getAcknowledgment(signal: CoexistenceSignal): string {
    const phrases = ACKNOWLEDGMENTS[signal]?.[this.language] 
      || ACKNOWLEDGMENTS[signal]?.en 
      || [];
    
    if (phrases.length === 0) return "";
    
    return phrases[Math.floor(Math.random() * phrases.length)];
  }
  
  /**
   * Check if we should defer to a human guide
   */
  shouldDeferToHuman(context: CoexistenceContext): boolean {
    return context.humanGuideActive || 
           context.signals.includes("guided_tour_in_progress");
  }
  
  /**
   * Get SSML volume attribute for current context
   */
  getSSMLVolume(context: CoexistenceContext): string {
    const response = this.getResponse(context);
    switch (response.volumeAdjustment) {
      case "whisper": return 'volume="x-soft"';
      case "soft": return 'volume="soft"';
      case "pause": return 'volume="silent"';
      default: return 'volume="medium"';
    }
  }
}

// =============================================================================
// SINGLETON
// =============================================================================

let coexistenceEngine: CoexistenceEngine | null = null;

export function getCoexistenceEngine(): CoexistenceEngine {
  if (!coexistenceEngine) {
    coexistenceEngine = new CoexistenceEngine();
  }
  return coexistenceEngine;
}

// =============================================================================
// MUSEUM RULES AWARENESS
// =============================================================================

export interface MuseumRules {
  /** Food and drink policy */
  foodDrink: "prohibited" | "designated_areas" | "water_only" | "allowed";
  /** Photography policy */
  photography: "prohibited" | "no_flash" | "no_tripod" | "allowed";
  /** Bag policy */
  bags: "check_required" | "small_only" | "allowed";
  /** Touch policy */
  touch: "prohibited" | "some_interactive" | "allowed";
  /** Mobile phone policy */
  phones: "silent" | "airplane" | "no_restriction";
  /** Specific quiet zones */
  quietZones: string[];
  /** Specific no-photo areas */
  noPhotoAreas: string[];
}

/**
 * Generate reminders based on museum rules
 */
export function getRuleReminders(
  rules: MuseumRules, 
  language: SupportedLanguage
): string[] {
  const reminders: string[] = [];
  
  const RULE_PHRASES: Record<string, Record<SupportedLanguage, string>> = {
    silent_phone: {
      en: "Just a gentle reminder—phones on silent help everyone focus.",
      es: "Un recordatorio amable—teléfonos en silencio ayudan a todos a concentrarse.",
      he: "תזכורת עדינה—טלפונים על שקט עוזרים לכולם להתרכז.",
      fr: "Un petit rappel—les téléphones en silencieux aident tout le monde à se concentrer.",
      de: "Eine freundliche Erinnerung—Telefone auf lautlos helfen allen, sich zu konzentrieren.",
      zh: "温馨提醒—手机静音帮助大家专注。",
      ja: "優しいリマインダー—携帯をマナーモードにすると皆が集中できます。",
      ar: "تذكير لطيف—الهواتف على الصامت تساعد الجميع على التركيز.",
    },
    no_flash: {
      en: "Flash photography can damage artworks—natural light is better for seeing them anyway.",
      es: "El flash puede dañar las obras—la luz natural es mejor para verlas de todos modos.",
      he: "צילום עם פלאש יכול לפגוע ביצירות—אור טבעי עדיף לראות אותן בכל מקרה.",
      fr: "Le flash peut endommager les œuvres—la lumière naturelle est meilleure de toute façon.",
      de: "Blitzlicht kann Kunstwerke beschädigen—natürliches Licht ist ohnehin besser.",
      zh: "闪光灯可能损坏艺术品—自然光看起来更好。",
      ja: "フラッシュは作品を傷める可能性があります—自然光の方がよく見えます。",
      ar: "التصوير بالفلاش قد يضر الأعمال الفنية—الضوء الطبيعي أفضل للرؤية على أي حال.",
    },
    no_touch: {
      en: "These works are fragile—we protect them by looking, not touching.",
      es: "Estas obras son frágiles—las protegemos mirando, no tocando.",
      he: "היצירות האלה שבירות—אנחנו מגנים עליהן על ידי הסתכלות, לא נגיעה.",
      fr: "Ces œuvres sont fragiles—nous les protégeons en regardant, pas en touchant.",
      de: "Diese Werke sind zerbrechlich—wir schützen sie durch Schauen, nicht Berühren.",
      zh: "这些作品很脆弱—我们通过观看而非触摸来保护它们。",
      ja: "これらの作品は繊細です—触れずに見ることで保護します。",
      ar: "هذه الأعمال هشة—نحميها بالنظر وليس باللمس.",
    },
  };
  
  if (rules.phones === "silent") {
    reminders.push(RULE_PHRASES.silent_phone[language] || RULE_PHRASES.silent_phone.en);
  }
  
  if (rules.photography === "no_flash") {
    reminders.push(RULE_PHRASES.no_flash[language] || RULE_PHRASES.no_flash.en);
  }
  
  if (rules.touch === "prohibited") {
    reminders.push(RULE_PHRASES.no_touch[language] || RULE_PHRASES.no_touch.en);
  }
  
  return reminders;
}
