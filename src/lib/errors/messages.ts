/**
 * =============================================================================
 * ERROR MESSAGES - Honest, helpful user-facing messages
 * =============================================================================
 * 
 * No more:
 * - "Something went wrong"
 * - Silent failures
 * - Fake success
 * 
 * Instead:
 * - Clear explanation
 * - What we tried
 * - What you can do
 */

import type { ErrorCode, AppError, FallbackContent } from "./types";
import { langRecord } from "../i18n/languages";
import type { SupportedLanguage } from "../narration/types";

// =============================================================================
// ERROR MESSAGES
// =============================================================================

interface ErrorMessage {
  userMessage: string;
  suggestedAction: string;
  fallbackContent: string;
}

const ERROR_MESSAGES: Record<ErrorCode, Record<SupportedLanguage, ErrorMessage>> = {
  // Tour generation errors
  // GROUNDING NOTE: The actual minimum threshold is defined in museum-refresh.ts
  // (minExhibitsForTour = 5) and live-museum-data.ts (isSnapshotSufficient default = 5).
  // The user-facing message must NOT claim a different threshold.
  TOUR_INSUFFICIENT_DATA: langRecord({
    en: {
      userMessage: "This museum doesn't have enough verified artwork data to create a meaningful tour yet.",
      suggestedAction: "Try a different museum, or check back later as we add more content.",
      fallbackContent: "We need a minimum number of verified artworks with descriptions and gallery locations to build a tour. This museum doesn't have enough data yet.",
    },
    es: {
      userMessage: "Este museo aún no tiene suficientes datos de obras verificados para crear un tour significativo.",
      suggestedAction: "Prueba otro museo, o vuelve más tarde mientras añadimos más contenido.",
      fallbackContent: "Necesitamos un número mínimo de obras verificadas con descripciones y ubicaciones para crear un tour. Este museo aún no tiene suficientes datos.",
    },
    he: {
      userMessage: "למוזיאון זה עדיין אין מספיק נתונים מאומתים של יצירות אמנות כדי ליצור סיור משמעותי.",
      suggestedAction: "נסה מוזיאון אחר, או חזור מאוחר יותר כשנוסיף עוד תוכן.",
      fallbackContent: "אנחנו צריכים מספר מינימלי של יצירות מאומתות עם תיאורים ומיקומי גלריה כדי לבנות סיור. למוזיאון הזה עדיין אין מספיק נתונים.",
    },
    fr: {
      userMessage: "Ce musée n'a pas encore assez de données vérifiées pour créer une visite significative.",
      suggestedAction: "Essayez un autre musée, ou revenez plus tard.",
      fallbackContent: "Nous avons besoin d'un minimum d'œuvres vérifiées avec descriptions et emplacements. Ce musée n'a pas encore assez de données.",
    },
    de: {
      userMessage: "Dieses Museum hat noch nicht genug verifizierte Daten für eine sinnvolle Tour.",
      suggestedAction: "Versuchen Sie ein anderes Museum oder kommen Sie später wieder.",
      fallbackContent: "Wir benötigen eine Mindestanzahl verifizierter Kunstwerke mit Beschreibungen und Standorten. Dieses Museum hat noch nicht genug Daten.",
    },
    zh: {
      userMessage: "这个博物馆还没有足够的验证数据来创建有意义的游览。",
      suggestedAction: "尝试其他博物馆，或稍后再来。",
      fallbackContent: "我们需要一定数量的经过验证的艺术品及其描述和位置信息。这个博物馆的数据还不够。",
    },
    ja: {
      userMessage: "この美術館にはまだ意味のあるツアーを作成するのに十分な検証データがありません。",
      suggestedAction: "別の美術館を試すか、後で戻ってきてください。",
      fallbackContent: "説明と場所情報を含む検証済み作品が一定数必要です。この美術館にはまだ十分なデータがありません。",
    },
    ar: {
      userMessage: "هذا المتحف لا يملك بيانات كافية موثقة لإنشاء جولة ذات معنى بعد.",
      suggestedAction: "جرب متحفًا آخر، أو عد لاحقًا.",
      fallbackContent: "نحتاج إلى حد أدنى من الأعمال الفنية الموثقة مع أوصاف ومواقع. هذا المتحف ليس لديه بيانات كافية بعد.",
    },
  }),
  
  TOUR_GENERATION_FAILED: langRecord({
    en: {
      userMessage: "We couldn't create your tour. Our system encountered a problem.",
      suggestedAction: "Please try again. If this keeps happening, the museum data may need attention.",
      fallbackContent: "Tour generation failed after multiple attempts. This is our fault, not yours.",
    },
    es: {
      userMessage: "No pudimos crear tu tour. Nuestro sistema encontró un problema.",
      suggestedAction: "Por favor intenta de nuevo. Si sigue pasando, los datos del museo pueden necesitar atención.",
      fallbackContent: "La generación del tour falló después de múltiples intentos. Es nuestra culpa, no tuya.",
    },
    he: {
      userMessage: "לא הצלחנו ליצור את הסיור שלך. המערכת שלנו נתקלה בבעיה.",
      suggestedAction: "אנא נסה שוב. אם זה ממשיך לקרות, ייתכן שנתוני המוזיאון צריכים תשומת לב.",
      fallbackContent: "יצירת הסיור נכשלה לאחר מספר ניסיונות. זו האשמה שלנו, לא שלך.",
    },
    fr: {
      userMessage: "Nous n'avons pas pu créer votre visite. Notre système a rencontré un problème.",
      suggestedAction: "Veuillez réessayer. Si cela continue, les données du musée peuvent nécessiter attention.",
      fallbackContent: "La génération de la visite a échoué après plusieurs tentatives. C'est notre faute, pas la vôtre.",
    },
    de: {
      userMessage: "Wir konnten Ihre Tour nicht erstellen. Unser System hatte ein Problem.",
      suggestedAction: "Bitte versuchen Sie es erneut. Wenn das Problem weiterhin besteht, benötigen die Museumsdaten möglicherweise Aufmerksamkeit.",
      fallbackContent: "Die Tour-Generierung ist nach mehreren Versuchen fehlgeschlagen. Das ist unser Fehler, nicht Ihrer.",
    },
    zh: {
      userMessage: "我们无法创建您的游览。我们的系统遇到了问题。",
      suggestedAction: "请重试。如果问题持续，博物馆数据可能需要关注。",
      fallbackContent: "多次尝试后游览生成失败。这是我们的错，不是您的。",
    },
    ja: {
      userMessage: "ツアーを作成できませんでした。システムに問題が発生しました。",
      suggestedAction: "もう一度お試しください。問題が続く場合は、美術館データに注意が必要かもしれません。",
      fallbackContent: "複数回の試行後、ツアー生成に失敗しました。これは私たちのせいであり、あなたのせいではありません。",
    },
    ar: {
      userMessage: "لم نتمكن من إنشاء جولتك. واجه نظامنا مشكلة.",
      suggestedAction: "يرجى المحاولة مرة أخرى. إذا استمرت المشكلة، قد تحتاج بيانات المتحف إلى اهتمام.",
      fallbackContent: "فشل إنشاء الجولة بعد عدة محاولات. هذا خطأنا، ليس خطأك.",
    },
  }),
  
  TOUR_VALIDATION_FAILED: langRecord({
    en: {
      userMessage: "The tour we generated didn't meet our quality standards.",
      suggestedAction: "We're trying again with different settings.",
      fallbackContent: "We have quality checks to ensure your tour is meaningful, not shallow. This tour didn't pass.",
    },
    es: {
      userMessage: "El tour que generamos no cumplió con nuestros estándares de calidad.",
      suggestedAction: "Estamos intentando de nuevo con diferentes configuraciones.",
      fallbackContent: "Tenemos controles de calidad para asegurar que tu tour sea significativo, no superficial. Este tour no pasó.",
    },
    he: {
      userMessage: "הסיור שיצרנו לא עמד בסטנדרטים של האיכות שלנו.",
      suggestedAction: "אנחנו מנסים שוב עם הגדרות שונות.",
      fallbackContent: "יש לנו בדיקות איכות כדי להבטיח שהסיור שלך משמעותי, לא שטחי. הסיור הזה לא עבר.",
    },
    fr: {
      userMessage: "La visite générée n'a pas répondu à nos normes de qualité.",
      suggestedAction: "Nous réessayons avec des paramètres différents.",
      fallbackContent: "Nous avons des contrôles qualité pour que votre visite soit significative. Cette visite n'a pas réussi.",
    },
    de: {
      userMessage: "Die generierte Tour entsprach nicht unseren Qualitätsstandards.",
      suggestedAction: "Wir versuchen es mit anderen Einstellungen erneut.",
      fallbackContent: "Wir haben Qualitätskontrollen, um sicherzustellen, dass Ihre Tour bedeutsam ist. Diese Tour hat nicht bestanden.",
    },
    zh: {
      userMessage: "我们生成的游览没有达到我们的质量标准。",
      suggestedAction: "我们正在用不同的设置重试。",
      fallbackContent: "我们有质量检查以确保您的游览有意义。这次游览没有通过。",
    },
    ja: {
      userMessage: "生成したツアーは品質基準を満たしませんでした。",
      suggestedAction: "別の設定で再試行しています。",
      fallbackContent: "ツアーが意味のあるものになるよう品質チェックがあります。このツアーは通過しませんでした。",
    },
    ar: {
      userMessage: "الجولة التي أنشأناها لم تستوف معايير الجودة لدينا.",
      suggestedAction: "نحاول مرة أخرى بإعدادات مختلفة.",
      fallbackContent: "لدينا فحوصات جودة لضمان أن تكون جولتك ذات معنى. هذه الجولة لم تنجح.",
    },
  }),
  
  TOUR_THEME_UNAVAILABLE: langRecord({
    en: {
      userMessage: "We couldn't find enough content for your chosen theme in this museum.",
      suggestedAction: "Try a different theme, or let us suggest one based on what's available.",
      fallbackContent: "Not every museum has content for every theme. This one doesn't have enough for your choice.",
    },
    es: {
      userMessage: "No pudimos encontrar suficiente contenido para el tema elegido en este museo.",
      suggestedAction: "Prueba un tema diferente, o déjanos sugerir uno basado en lo disponible.",
      fallbackContent: "No todos los museos tienen contenido para cada tema. Este no tiene suficiente para tu elección.",
    },
    he: {
      userMessage: "לא מצאנו מספיק תוכן לנושא שבחרת במוזיאון הזה.",
      suggestedAction: "נסה נושא אחר, או תן לנו להציע אחד על בסיס מה שזמין.",
      fallbackContent: "לא לכל מוזיאון יש תוכן לכל נושא. לזה אין מספיק לבחירה שלך.",
    },
    fr: {
      userMessage: "Nous n'avons pas trouvé assez de contenu pour votre thème choisi.",
      suggestedAction: "Essayez un autre thème, ou laissez-nous en suggérer un.",
      fallbackContent: "Tous les musées n'ont pas de contenu pour chaque thème.",
    },
    de: {
      userMessage: "Wir konnten nicht genug Inhalt für Ihr gewähltes Thema finden.",
      suggestedAction: "Versuchen Sie ein anderes Thema oder lassen Sie uns eines vorschlagen.",
      fallbackContent: "Nicht jedes Museum hat Inhalte für jedes Thema.",
    },
    zh: {
      userMessage: "我们在这个博物馆找不到足够的内容来支持您选择的主题。",
      suggestedAction: "尝试不同的主题，或让我们根据可用内容推荐一个。",
      fallbackContent: "不是每个博物馆都有每个主题的内容。",
    },
    ja: {
      userMessage: "選択したテーマに十分なコンテンツが見つかりませんでした。",
      suggestedAction: "別のテーマを試すか、提案させてください。",
      fallbackContent: "すべての美術館にすべてのテーマのコンテンツがあるわけではありません。",
    },
    ar: {
      userMessage: "لم نتمكن من العثور على محتوى كافٍ للموضوع الذي اخترته.",
      suggestedAction: "جرب موضوعًا مختلفًا، أو دعنا نقترح واحدًا.",
      fallbackContent: "ليس كل متحف لديه محتوى لكل موضوع.",
    },
  }),
  
  TOUR_STOPS_BELOW_MINIMUM: langRecord({
    en: {
      userMessage: "We could only find a few stops that match your preferences.",
      suggestedAction: "Would you like a shorter tour, or should we broaden the criteria?",
      fallbackContent: "A meaningful tour needs at least 6 stops. We found fewer for your preferences.",
    },
    es: {
      userMessage: "Solo pudimos encontrar algunas paradas que coinciden con tus preferencias.",
      suggestedAction: "¿Quieres un tour más corto, o ampliamos los criterios?",
      fallbackContent: "Un tour significativo necesita al menos 6 paradas. Encontramos menos para tus preferencias.",
    },
    he: {
      userMessage: "מצאנו רק כמה תחנות שמתאימות להעדפות שלך.",
      suggestedAction: "האם תרצה סיור קצר יותר, או שנרחיב את הקריטריונים?",
      fallbackContent: "סיור משמעותי צריך לפחות 6 תחנות. מצאנו פחות להעדפות שלך.",
    },
    fr: {
      userMessage: "Nous n'avons trouvé que quelques arrêts correspondant à vos préférences.",
      suggestedAction: "Voulez-vous une visite plus courte, ou élargir les critères?",
      fallbackContent: "Une visite significative nécessite au moins 6 arrêts.",
    },
    de: {
      userMessage: "Wir konnten nur wenige Stopps finden, die Ihren Vorlieben entsprechen.",
      suggestedAction: "Möchten Sie eine kürzere Tour oder sollen wir die Kriterien erweitern?",
      fallbackContent: "Eine sinnvolle Tour braucht mindestens 6 Stopps.",
    },
    zh: {
      userMessage: "我们只找到了几个符合您偏好的站点。",
      suggestedAction: "您想要更短的游览，还是扩大标准？",
      fallbackContent: "有意义的游览需要至少6个站点。",
    },
    ja: {
      userMessage: "お好みに合うストップがほんの少ししか見つかりませんでした。",
      suggestedAction: "短いツアーにしますか、それとも条件を広げますか？",
      fallbackContent: "意味のあるツアーには少なくとも6つのストップが必要です。",
    },
    ar: {
      userMessage: "وجدنا فقط بضع محطات تتوافق مع تفضيلاتك.",
      suggestedAction: "هل تريد جولة أقصر، أم نوسع المعايير؟",
      fallbackContent: "الجولة ذات المعنى تحتاج 6 محطات على الأقل.",
    },
  }),
  
  // TTS errors
  TTS_PROVIDER_UNAVAILABLE: langRecord({
    en: {
      userMessage: "Our voice service is temporarily unavailable.",
      suggestedAction: "You can read the tour text on screen while we restore audio.",
      fallbackContent: "The neural voice system is down. We won't use a robotic fallback—you deserve better.",
    },
    es: {
      userMessage: "Nuestro servicio de voz está temporalmente no disponible.",
      suggestedAction: "Puedes leer el texto del tour en pantalla mientras restauramos el audio.",
      fallbackContent: "El sistema de voz neural está caído. No usaremos una alternativa robótica—mereces algo mejor.",
    },
    he: {
      userMessage: "שירות הקול שלנו אינו זמין זמנית.",
      suggestedAction: "אתה יכול לקרוא את טקסט הסיור על המסך בזמן שאנחנו משחזרים את האודיו.",
      fallbackContent: "מערכת הקול העצבית לא עובדת. לא נשתמש בחלופה רובוטית—מגיע לך יותר טוב.",
    },
    fr: {
      userMessage: "Notre service vocal est temporairement indisponible.",
      suggestedAction: "Vous pouvez lire le texte à l'écran en attendant.",
      fallbackContent: "Le système vocal neural est en panne. Nous n'utiliserons pas de voix robotique.",
    },
    de: {
      userMessage: "Unser Sprachdienst ist vorübergehend nicht verfügbar.",
      suggestedAction: "Sie können den Tourtext auf dem Bildschirm lesen.",
      fallbackContent: "Das neurale Sprachsystem ist ausgefallen. Wir werden keine robotische Alternative verwenden.",
    },
    zh: {
      userMessage: "我们的语音服务暂时不可用。",
      suggestedAction: "您可以在屏幕上阅读游览文字。",
      fallbackContent: "神经语音系统已关闭。我们不会使用机器人替代品。",
    },
    ja: {
      userMessage: "音声サービスが一時的に利用できません。",
      suggestedAction: "オーディオを復旧する間、画面でツアーテキストを読むことができます。",
      fallbackContent: "ニューラル音声システムがダウンしています。ロボット的な代替は使用しません。",
    },
    ar: {
      userMessage: "خدمة الصوت لدينا غير متاحة مؤقتًا.",
      suggestedAction: "يمكنك قراءة نص الجولة على الشاشة.",
      fallbackContent: "نظام الصوت العصبي معطل. لن نستخدم بديلاً آليًا.",
    },
  }),
  
  TTS_SYNTHESIS_FAILED: langRecord({
    en: {
      userMessage: "We couldn't generate the audio for this section.",
      suggestedAction: "The text is available on screen. Tap to continue.",
      fallbackContent: "Audio synthesis failed. Here's what we wanted to say:",
    },
    es: {
      userMessage: "No pudimos generar el audio para esta sección.",
      suggestedAction: "El texto está disponible en pantalla. Toca para continuar.",
      fallbackContent: "La síntesis de audio falló. Esto es lo que queríamos decir:",
    },
    he: {
      userMessage: "לא הצלחנו ליצור את האודיו לקטע הזה.",
      suggestedAction: "הטקסט זמין על המסך. הקש להמשיך.",
      fallbackContent: "סינתזת האודיו נכשלה. הנה מה שרצינו לומר:",
    },
    fr: {
      userMessage: "Nous n'avons pas pu générer l'audio pour cette section.",
      suggestedAction: "Le texte est disponible à l'écran. Appuyez pour continuer.",
      fallbackContent: "La synthèse audio a échoué. Voici ce que nous voulions dire:",
    },
    de: {
      userMessage: "Wir konnten das Audio für diesen Abschnitt nicht generieren.",
      suggestedAction: "Der Text ist auf dem Bildschirm verfügbar. Tippen Sie, um fortzufahren.",
      fallbackContent: "Die Audiosynthese ist fehlgeschlagen. Hier ist, was wir sagen wollten:",
    },
    zh: {
      userMessage: "我们无法为此部分生成音频。",
      suggestedAction: "文字显示在屏幕上。点击继续。",
      fallbackContent: "音频合成失败。这是我们想说的：",
    },
    ja: {
      userMessage: "このセクションのオーディオを生成できませんでした。",
      suggestedAction: "テキストは画面で確認できます。タップして続行してください。",
      fallbackContent: "オーディオ合成に失敗しました。伝えたかったことは：",
    },
    ar: {
      userMessage: "لم نتمكن من إنشاء الصوت لهذا القسم.",
      suggestedAction: "النص متاح على الشاشة. اضغط للمتابعة.",
      fallbackContent: "فشل تركيب الصوت. إليك ما أردنا قوله:",
    },
  }),
  
  TTS_VOICE_NOT_FOUND: langRecord({
    en: {
      userMessage: "Your selected voice isn't available right now.",
      suggestedAction: "We'll use a similar high-quality voice instead.",
      fallbackContent: "The specific voice you chose is unavailable. We're using a comparable alternative.",
    },
    es: {
      userMessage: "La voz seleccionada no está disponible ahora.",
      suggestedAction: "Usaremos una voz similar de alta calidad.",
      fallbackContent: "La voz específica que elegiste no está disponible. Usamos una alternativa comparable.",
    },
    he: {
      userMessage: "הקול שבחרת לא זמין כרגע.",
      suggestedAction: "נשתמש בקול דומה באיכות גבוהה במקום.",
      fallbackContent: "הקול הספציפי שבחרת לא זמין. אנחנו משתמשים בחלופה דומה.",
    },
    fr: {
      userMessage: "La voix sélectionnée n'est pas disponible.",
      suggestedAction: "Nous utiliserons une voix similaire de haute qualité.",
      fallbackContent: "La voix choisie n'est pas disponible. Nous utilisons une alternative comparable.",
    },
    de: {
      userMessage: "Ihre gewählte Stimme ist derzeit nicht verfügbar.",
      suggestedAction: "Wir verwenden eine ähnliche hochwertige Stimme.",
      fallbackContent: "Die gewählte Stimme ist nicht verfügbar. Wir verwenden eine vergleichbare Alternative.",
    },
    zh: {
      userMessage: "您选择的声音目前不可用。",
      suggestedAction: "我们将使用类似的高质量声音。",
      fallbackContent: "您选择的特定声音不可用。我们正在使用可比的替代品。",
    },
    ja: {
      userMessage: "選択した音声は現在利用できません。",
      suggestedAction: "同様の高品質な音声を使用します。",
      fallbackContent: "選択した特定の音声は利用できません。同等の代替を使用しています。",
    },
    ar: {
      userMessage: "الصوت الذي اخترته غير متاح حاليًا.",
      suggestedAction: "سنستخدم صوتًا مشابهًا عالي الجودة.",
      fallbackContent: "الصوت المحدد الذي اخترته غير متاح. نستخدم بديلاً مماثلاً.",
    },
  }),
  
  TTS_QUOTA_EXCEEDED: langRecord({
    en: {
      userMessage: "We've reached our audio limit for the moment.",
      suggestedAction: "Text is available on screen. Audio will resume shortly.",
      fallbackContent: "Our voice service has temporary limits. This protects quality for everyone.",
    },
    es: {
      userMessage: "Hemos alcanzado nuestro límite de audio por el momento.",
      suggestedAction: "El texto está disponible en pantalla. El audio se reanudará pronto.",
      fallbackContent: "Nuestro servicio de voz tiene límites temporales. Esto protege la calidad para todos.",
    },
    he: {
      userMessage: "הגענו למגבלת האודיו שלנו לרגע.",
      suggestedAction: "טקסט זמין על המסך. האודיו יחזור בקרוב.",
      fallbackContent: "לשירות הקול שלנו יש מגבלות זמניות. זה מגן על האיכות לכולם.",
    },
    fr: {
      userMessage: "Nous avons atteint notre limite audio pour le moment.",
      suggestedAction: "Le texte est disponible. L'audio reprendra bientôt.",
      fallbackContent: "Notre service vocal a des limites temporaires pour protéger la qualité.",
    },
    de: {
      userMessage: "Wir haben unser Audio-Limit momentan erreicht.",
      suggestedAction: "Text ist verfügbar. Audio wird in Kürze fortgesetzt.",
      fallbackContent: "Unser Sprachdienst hat temporäre Limits zum Schutz der Qualität.",
    },
    zh: {
      userMessage: "我们目前已达到音频限制。",
      suggestedAction: "文字显示在屏幕上。音频将很快恢复。",
      fallbackContent: "我们的语音服务有临时限制。这保护了每个人的质量。",
    },
    ja: {
      userMessage: "現在、オーディオの制限に達しました。",
      suggestedAction: "テキストは画面で確認できます。オーディオはまもなく再開されます。",
      fallbackContent: "音声サービスには一時的な制限があります。これは皆の品質を保護します。",
    },
    ar: {
      userMessage: "لقد وصلنا إلى حد الصوت لدينا في الوقت الحالي.",
      suggestedAction: "النص متاح على الشاشة. سيستأنف الصوت قريبًا.",
      fallbackContent: "خدمة الصوت لدينا لها حدود مؤقتة. هذا يحمي الجودة للجميع.",
    },
  }),
  
  // Museum errors
  MUSEUM_NOT_FOUND: langRecord({
    en: {
      userMessage: "We couldn't find this museum in our system.",
      suggestedAction: "Check the museum name or try searching again.",
      fallbackContent: "This museum isn't in our database yet. We're adding new museums regularly.",
    },
    es: {
      userMessage: "No pudimos encontrar este museo en nuestro sistema.",
      suggestedAction: "Verifica el nombre del museo o intenta buscar de nuevo.",
      fallbackContent: "Este museo aún no está en nuestra base de datos. Añadimos museos regularmente.",
    },
    he: {
      userMessage: "לא מצאנו את המוזיאון הזה במערכת שלנו.",
      suggestedAction: "בדוק את שם המוזיאון או נסה לחפש שוב.",
      fallbackContent: "המוזיאון הזה עדיין לא במאגר שלנו. אנחנו מוסיפים מוזיאונים חדשים באופן קבוע.",
    },
    fr: {
      userMessage: "Nous n'avons pas trouvé ce musée dans notre système.",
      suggestedAction: "Vérifiez le nom ou recherchez à nouveau.",
      fallbackContent: "Ce musée n'est pas encore dans notre base de données.",
    },
    de: {
      userMessage: "Wir konnten dieses Museum nicht in unserem System finden.",
      suggestedAction: "Überprüfen Sie den Namen oder suchen Sie erneut.",
      fallbackContent: "Dieses Museum ist noch nicht in unserer Datenbank.",
    },
    zh: {
      userMessage: "我们在系统中找不到这个博物馆。",
      suggestedAction: "检查博物馆名称或重新搜索。",
      fallbackContent: "这个博物馆还不在我们的数据库中。",
    },
    ja: {
      userMessage: "この美術館はシステムに見つかりませんでした。",
      suggestedAction: "美術館名を確認するか、再検索してください。",
      fallbackContent: "この美術館はまだデータベースにありません。",
    },
    ar: {
      userMessage: "لم نتمكن من العثور على هذا المتحف في نظامنا.",
      suggestedAction: "تحقق من اسم المتحف أو حاول البحث مرة أخرى.",
      fallbackContent: "هذا المتحف ليس في قاعدة بياناتنا بعد.",
    },
  }),
  
  MUSEUM_DATA_INCOMPLETE: langRecord({
    en: {
      userMessage: "This museum's data is incomplete.",
      suggestedAction: "We can create a partial tour, or you can try another museum.",
      fallbackContent: "We have some information about this museum, but not enough for a full experience.",
    },
    es: {
      userMessage: "Los datos de este museo están incompletos.",
      suggestedAction: "Podemos crear un tour parcial, o puedes probar otro museo.",
      fallbackContent: "Tenemos algo de información sobre este museo, pero no suficiente para una experiencia completa.",
    },
    he: {
      userMessage: "הנתונים של המוזיאון הזה לא שלמים.",
      suggestedAction: "אנחנו יכולים ליצור סיור חלקי, או שתוכל לנסות מוזיאון אחר.",
      fallbackContent: "יש לנו קצת מידע על המוזיאון הזה, אבל לא מספיק לחוויה מלאה.",
    },
    fr: {
      userMessage: "Les données de ce musée sont incomplètes.",
      suggestedAction: "Nous pouvons créer une visite partielle, ou essayer un autre musée.",
      fallbackContent: "Nous avons des informations, mais pas assez pour une expérience complète.",
    },
    de: {
      userMessage: "Die Daten dieses Museums sind unvollständig.",
      suggestedAction: "Wir können eine Teiltour erstellen, oder Sie versuchen ein anderes Museum.",
      fallbackContent: "Wir haben einige Informationen, aber nicht genug für ein vollständiges Erlebnis.",
    },
    zh: {
      userMessage: "这个博物馆的数据不完整。",
      suggestedAction: "我们可以创建部分游览，或您可以尝试其他博物馆。",
      fallbackContent: "我们有一些关于这个博物馆的信息，但不足以提供完整体验。",
    },
    ja: {
      userMessage: "この美術館のデータは不完全です。",
      suggestedAction: "部分的なツアーを作成するか、別の美術館を試してください。",
      fallbackContent: "この美術館についての情報はありますが、完全な体験には不十分です。",
    },
    ar: {
      userMessage: "بيانات هذا المتحف غير مكتملة.",
      suggestedAction: "يمكننا إنشاء جولة جزئية، أو يمكنك تجربة متحف آخر.",
      fallbackContent: "لدينا بعض المعلومات، لكنها ليست كافية لتجربة كاملة.",
    },
  }),
  
  MUSEUM_SYNC_FAILED: langRecord({
    en: {
      userMessage: "We couldn't update this museum's latest information.",
      suggestedAction: "Using cached data. Some details may be outdated.",
      fallbackContent: "Sync with the museum database failed. We're using our last known good data.",
    },
    es: {
      userMessage: "No pudimos actualizar la información más reciente de este museo.",
      suggestedAction: "Usando datos en caché. Algunos detalles pueden estar desactualizados.",
      fallbackContent: "La sincronización con la base de datos del museo falló. Usamos nuestros últimos datos conocidos.",
    },
    he: {
      userMessage: "לא הצלחנו לעדכן את המידע האחרון של המוזיאון הזה.",
      suggestedAction: "משתמשים בנתונים שמורים. חלק מהפרטים עשויים להיות לא מעודכנים.",
      fallbackContent: "הסנכרון עם מאגר המוזיאון נכשל. אנחנו משתמשים בנתונים האחרונים הטובים שלנו.",
    },
    fr: {
      userMessage: "Nous n'avons pas pu mettre à jour les dernières informations.",
      suggestedAction: "Utilisation des données en cache. Certains détails peuvent être obsolètes.",
      fallbackContent: "La synchronisation a échoué. Nous utilisons nos dernières données connues.",
    },
    de: {
      userMessage: "Wir konnten die neuesten Informationen nicht aktualisieren.",
      suggestedAction: "Verwende zwischengespeicherte Daten. Einige Details können veraltet sein.",
      fallbackContent: "Die Synchronisation ist fehlgeschlagen. Wir verwenden unsere letzten bekannten Daten.",
    },
    zh: {
      userMessage: "我们无法更新这个博物馆的最新信息。",
      suggestedAction: "使用缓存数据。某些详细信息可能已过时。",
      fallbackContent: "与博物馆数据库同步失败。我们使用最后已知的良好数据。",
    },
    ja: {
      userMessage: "この美術館の最新情報を更新できませんでした。",
      suggestedAction: "キャッシュデータを使用しています。一部の詳細は古い可能性があります。",
      fallbackContent: "美術館データベースとの同期に失敗しました。最後の既知の良好なデータを使用しています。",
    },
    ar: {
      userMessage: "لم نتمكن من تحديث أحدث معلومات هذا المتحف.",
      suggestedAction: "نستخدم البيانات المخزنة. بعض التفاصيل قد تكون قديمة.",
      fallbackContent: "فشلت المزامنة مع قاعدة بيانات المتحف. نستخدم آخر بيانات جيدة معروفة.",
    },
  }),
  
  MUSEUM_OBJECTS_INSUFFICIENT: langRecord({
    en: {
      userMessage: "This museum has fewer than 30 cataloged artworks in our system.",
      suggestedAction: "We can't create a quality tour yet. Check back as we add more.",
      fallbackContent: "Quality tours require at least 30 artworks. We currently have fewer for this museum.",
    },
    es: {
      userMessage: "Este museo tiene menos de 30 obras catalogadas en nuestro sistema.",
      suggestedAction: "Aún no podemos crear un tour de calidad. Vuelve mientras añadimos más.",
      fallbackContent: "Los tours de calidad requieren al menos 30 obras. Actualmente tenemos menos para este museo.",
    },
    he: {
      userMessage: "למוזיאון הזה יש פחות מ-30 יצירות מקוטלגות במערכת שלנו.",
      suggestedAction: "עדיין לא יכולים ליצור סיור איכותי. חזור כשנוסיף עוד.",
      fallbackContent: "סיורים איכותיים דורשים לפחות 30 יצירות. כרגע יש לנו פחות למוזיאון הזה.",
    },
    fr: {
      userMessage: "Ce musée a moins de 30 œuvres cataloguées dans notre système.",
      suggestedAction: "Nous ne pouvons pas encore créer une visite de qualité. Revenez plus tard.",
      fallbackContent: "Les visites de qualité nécessitent au moins 30 œuvres.",
    },
    de: {
      userMessage: "Dieses Museum hat weniger als 30 katalogisierte Kunstwerke in unserem System.",
      suggestedAction: "Wir können noch keine Qualitätstour erstellen. Kommen Sie später wieder.",
      fallbackContent: "Qualitätstouren erfordern mindestens 30 Kunstwerke.",
    },
    zh: {
      userMessage: "这个博物馆在我们的系统中编目的艺术品少于30件。",
      suggestedAction: "我们还无法创建高质量的游览。稍后再来查看。",
      fallbackContent: "高质量的游览需要至少30件艺术品。",
    },
    ja: {
      userMessage: "この美術館には、システムに登録された作品が30点未満です。",
      suggestedAction: "まだ品質の高いツアーを作成できません。追加されたら再度確認してください。",
      fallbackContent: "品質の高いツアーには少なくとも30点の作品が必要です。",
    },
    ar: {
      userMessage: "هذا المتحف لديه أقل من 30 عملاً فنيًا مفهرسًا في نظامنا.",
      suggestedAction: "لا يمكننا إنشاء جولة عالية الجودة بعد. عد لاحقًا.",
      fallbackContent: "الجولات عالية الجودة تتطلب 30 عملاً فنيًا على الأقل.",
    },
  }),
  
  // Navigation errors
  NAVIGATION_NO_ANCHORS: langRecord({
    en: {
      userMessage: "This museum hasn't set up navigation points yet.",
      suggestedAction: "Use the section hints to find your way. We can't provide turn-by-turn directions.",
      fallbackContent: "Without navigation anchors, we can only give you general directions.",
    },
    es: {
      userMessage: "Este museo aún no ha configurado puntos de navegación.",
      suggestedAction: "Usa las pistas de sección para encontrar tu camino. No podemos dar direcciones detalladas.",
      fallbackContent: "Sin anclas de navegación, solo podemos darte direcciones generales.",
    },
    he: {
      userMessage: "המוזיאון הזה עדיין לא הגדיר נקודות ניווט.",
      suggestedAction: "השתמש ברמזי האזור כדי למצוא את הדרך. לא יכולים לספק הנחיות מפורטות.",
      fallbackContent: "בלי עוגני ניווט, אנחנו יכולים לתת רק כיוונים כלליים.",
    },
    fr: {
      userMessage: "Ce musée n'a pas encore configuré de points de navigation.",
      suggestedAction: "Utilisez les indices de section. Nous ne pouvons pas fournir d'itinéraire détaillé.",
      fallbackContent: "Sans points de navigation, nous ne pouvons donner que des directions générales.",
    },
    de: {
      userMessage: "Dieses Museum hat noch keine Navigationspunkte eingerichtet.",
      suggestedAction: "Verwenden Sie die Abschnittshinweise. Wir können keine detaillierten Anweisungen geben.",
      fallbackContent: "Ohne Navigationsanker können wir nur allgemeine Richtungen geben.",
    },
    zh: {
      userMessage: "这个博物馆尚未设置导航点。",
      suggestedAction: "使用区域提示找到路。我们无法提供详细的路线指导。",
      fallbackContent: "没有导航锚点，我们只能给出大致方向。",
    },
    ja: {
      userMessage: "この美術館にはまだナビゲーションポイントが設定されていません。",
      suggestedAction: "セクションヒントを使って道を見つけてください。詳細な案内はできません。",
      fallbackContent: "ナビゲーションアンカーがないため、一般的な方向しかお伝えできません。",
    },
    ar: {
      userMessage: "هذا المتحف لم يُعد نقاط الملاحة بعد.",
      suggestedAction: "استخدم تلميحات القسم للعثور على طريقك. لا يمكننا تقديم توجيهات مفصلة.",
      fallbackContent: "بدون نقاط الملاحة، يمكننا فقط إعطاء اتجاهات عامة.",
    },
  }),
  
  NAVIGATION_PATH_NOT_FOUND: langRecord({
    en: {
      userMessage: "We couldn't find a path to your next stop.",
      suggestedAction: "Head toward the section mentioned. Ask museum staff if you need help.",
      fallbackContent: "Pathfinding failed. The stop may be in a temporarily closed area.",
    },
    es: {
      userMessage: "No pudimos encontrar un camino a tu próxima parada.",
      suggestedAction: "Dirígete hacia la sección mencionada. Pregunta al personal si necesitas ayuda.",
      fallbackContent: "La búsqueda de camino falló. La parada puede estar en un área temporalmente cerrada.",
    },
    he: {
      userMessage: "לא מצאנו נתיב לתחנה הבאה שלך.",
      suggestedAction: "פנה לכיוון האזור המוזכר. שאל את צוות המוזיאון אם צריך עזרה.",
      fallbackContent: "מציאת נתיב נכשלה. התחנה עשויה להיות באזור סגור זמנית.",
    },
    fr: {
      userMessage: "Nous n'avons pas trouvé de chemin vers votre prochain arrêt.",
      suggestedAction: "Dirigez-vous vers la section mentionnée. Demandez au personnel si besoin.",
      fallbackContent: "La recherche de chemin a échoué. L'arrêt peut être dans une zone temporairement fermée.",
    },
    de: {
      userMessage: "Wir konnten keinen Weg zu Ihrem nächsten Stopp finden.",
      suggestedAction: "Gehen Sie in Richtung des genannten Bereichs. Fragen Sie das Personal.",
      fallbackContent: "Wegfindung fehlgeschlagen. Der Stopp könnte in einem vorübergehend geschlossenen Bereich sein.",
    },
    zh: {
      userMessage: "我们找不到通往下一站的路线。",
      suggestedAction: "前往提到的区域。如需帮助，请询问博物馆工作人员。",
      fallbackContent: "路径查找失败。该站点可能在临时关闭的区域。",
    },
    ja: {
      userMessage: "次のストップへのルートが見つかりませんでした。",
      suggestedAction: "記載されたセクションに向かってください。必要なら職員に尋ねてください。",
      fallbackContent: "経路探索に失敗しました。ストップは一時的に閉鎖されたエリアにある可能性があります。",
    },
    ar: {
      userMessage: "لم نتمكن من العثور على مسار إلى محطتك التالية.",
      suggestedAction: "توجه نحو القسم المذكور. اسأل موظفي المتحف إذا احتجت مساعدة.",
      fallbackContent: "فشل البحث عن المسار. قد تكون المحطة في منطقة مغلقة مؤقتًا.",
    },
  }),
  
  NAVIGATION_DATA_MISSING: langRecord({
    en: {
      userMessage: "Navigation information for this stop is missing.",
      suggestedAction: "The artwork is in the gallery mentioned. Look for signs or ask staff.",
      fallbackContent: "We don't have detailed location data for this particular artwork.",
    },
    es: {
      userMessage: "Falta información de navegación para esta parada.",
      suggestedAction: "La obra está en la galería mencionada. Busca señales o pregunta al personal.",
      fallbackContent: "No tenemos datos detallados de ubicación para esta obra en particular.",
    },
    he: {
      userMessage: "חסר מידע ניווט לתחנה זו.",
      suggestedAction: "היצירה נמצאת בגלריה המוזכרת. חפש שלטים או שאל את הצוות.",
      fallbackContent: "אין לנו נתוני מיקום מפורטים ליצירה הספציפית הזו.",
    },
    fr: {
      userMessage: "Les informations de navigation pour cet arrêt sont manquantes.",
      suggestedAction: "L'œuvre est dans la galerie mentionnée. Cherchez les panneaux ou demandez au personnel.",
      fallbackContent: "Nous n'avons pas de données de localisation détaillées pour cette œuvre.",
    },
    de: {
      userMessage: "Navigationsinformationen für diesen Stopp fehlen.",
      suggestedAction: "Das Kunstwerk ist in der genannten Galerie. Suchen Sie nach Schildern oder fragen Sie das Personal.",
      fallbackContent: "Wir haben keine detaillierten Standortdaten für dieses Kunstwerk.",
    },
    zh: {
      userMessage: "缺少此站点的导航信息。",
      suggestedAction: "作品在提到的展厅中。寻找标识或询问工作人员。",
      fallbackContent: "我们没有这件特定作品的详细位置数据。",
    },
    ja: {
      userMessage: "このストップのナビゲーション情報がありません。",
      suggestedAction: "作品は記載されたギャラリーにあります。案内板を探すか職員に聞いてください。",
      fallbackContent: "この特定の作品の詳細な位置データがありません。",
    },
    ar: {
      userMessage: "معلومات الملاحة لهذه المحطة مفقودة.",
      suggestedAction: "العمل الفني في المعرض المذكور. ابحث عن اللافتات أو اسأل الموظفين.",
      fallbackContent: "ليس لدينا بيانات موقع مفصلة لهذا العمل الفني.",
    },
  }),
  
  // Network errors
  NETWORK_OFFLINE: langRecord({
    en: {
      userMessage: "You're offline.",
      suggestedAction: "Your tour is saved. Keep walking and listening to cached content.",
      fallbackContent: "No internet connection. The tour continues with what we've already loaded.",
    },
    es: {
      userMessage: "Estás sin conexión.",
      suggestedAction: "Tu tour está guardado. Sigue caminando y escuchando el contenido guardado.",
      fallbackContent: "Sin conexión a internet. El tour continúa con lo que ya cargamos.",
    },
    he: {
      userMessage: "אתה לא מחובר.",
      suggestedAction: "הסיור שלך שמור. המשך ללכת ולהאזין לתוכן השמור.",
      fallbackContent: "אין חיבור לאינטרנט. הסיור ממשיך עם מה שכבר טענו.",
    },
    fr: {
      userMessage: "Vous êtes hors ligne.",
      suggestedAction: "Votre visite est sauvegardée. Continuez avec le contenu en cache.",
      fallbackContent: "Pas de connexion internet. La visite continue avec ce qui est déjà chargé.",
    },
    de: {
      userMessage: "Sie sind offline.",
      suggestedAction: "Ihre Tour ist gespeichert. Gehen Sie weiter mit zwischengespeicherten Inhalten.",
      fallbackContent: "Keine Internetverbindung. Die Tour wird mit bereits geladenen Inhalten fortgesetzt.",
    },
    zh: {
      userMessage: "您处于离线状态。",
      suggestedAction: "您的游览已保存。继续行走并收听已缓存的内容。",
      fallbackContent: "没有网络连接。游览继续使用已加载的内容。",
    },
    ja: {
      userMessage: "オフラインです。",
      suggestedAction: "ツアーは保存されています。キャッシュされたコンテンツで続けてください。",
      fallbackContent: "インターネット接続がありません。すでに読み込まれた内容でツアーは続きます。",
    },
    ar: {
      userMessage: "أنت غير متصل بالإنترنت.",
      suggestedAction: "جولتك محفوظة. استمر في المشي والاستماع للمحتوى المخزن.",
      fallbackContent: "لا يوجد اتصال بالإنترنت. الجولة تستمر بما تم تحميله بالفعل.",
    },
  }),
  
  NETWORK_TIMEOUT: langRecord({
    en: {
      userMessage: "The request is taking too long.",
      suggestedAction: "Trying again. This might be a slow connection.",
      fallbackContent: "Network timeout. We're retrying automatically.",
    },
    es: {
      userMessage: "La solicitud está tardando demasiado.",
      suggestedAction: "Intentando de nuevo. Podría ser una conexión lenta.",
      fallbackContent: "Tiempo de espera de red agotado. Reintentando automáticamente.",
    },
    he: {
      userMessage: "הבקשה לוקחת יותר מדי זמן.",
      suggestedAction: "מנסים שוב. ייתכן שזה חיבור איטי.",
      fallbackContent: "זמן קצוב לרשת. מנסים שוב אוטומטית.",
    },
    fr: {
      userMessage: "La requête prend trop de temps.",
      suggestedAction: "Nouvel essai. La connexion peut être lente.",
      fallbackContent: "Délai réseau dépassé. Nouvelle tentative automatique.",
    },
    de: {
      userMessage: "Die Anfrage dauert zu lange.",
      suggestedAction: "Versuche es erneut. Die Verbindung könnte langsam sein.",
      fallbackContent: "Netzwerk-Timeout. Automatischer Wiederholungsversuch.",
    },
    zh: {
      userMessage: "请求时间过长。",
      suggestedAction: "正在重试。可能是连接较慢。",
      fallbackContent: "网络超时。正在自动重试。",
    },
    ja: {
      userMessage: "リクエストに時間がかかりすぎています。",
      suggestedAction: "再試行中。接続が遅い可能性があります。",
      fallbackContent: "ネットワークタイムアウト。自動的に再試行しています。",
    },
    ar: {
      userMessage: "الطلب يستغرق وقتًا طويلاً.",
      suggestedAction: "نحاول مرة أخرى. قد يكون الاتصال بطيئًا.",
      fallbackContent: "انتهت مهلة الشبكة. نعيد المحاولة تلقائيًا.",
    },
  }),
  
  NETWORK_API_ERROR: langRecord({
    en: {
      userMessage: "Our service encountered an error.",
      suggestedAction: "Please try again in a moment.",
      fallbackContent: "API error. We've logged this and will look into it.",
    },
    es: {
      userMessage: "Nuestro servicio encontró un error.",
      suggestedAction: "Por favor intenta de nuevo en un momento.",
      fallbackContent: "Error de API. Lo hemos registrado y lo investigaremos.",
    },
    he: {
      userMessage: "השירות שלנו נתקל בשגיאה.",
      suggestedAction: "אנא נסה שוב בעוד רגע.",
      fallbackContent: "שגיאת API. רשמנו את זה ונבדוק.",
    },
    fr: {
      userMessage: "Notre service a rencontré une erreur.",
      suggestedAction: "Veuillez réessayer dans un instant.",
      fallbackContent: "Erreur API. Nous avons enregistré cela et allons enquêter.",
    },
    de: {
      userMessage: "Unser Dienst hatte einen Fehler.",
      suggestedAction: "Bitte versuchen Sie es gleich noch einmal.",
      fallbackContent: "API-Fehler. Wir haben dies protokolliert und werden es untersuchen.",
    },
    zh: {
      userMessage: "我们的服务遇到了错误。",
      suggestedAction: "请稍后重试。",
      fallbackContent: "API错误。我们已记录并将进行调查。",
    },
    ja: {
      userMessage: "サービスでエラーが発生しました。",
      suggestedAction: "しばらくしてからもう一度お試しください。",
      fallbackContent: "APIエラー。記録しました。調査します。",
    },
    ar: {
      userMessage: "واجهت خدمتنا خطأ.",
      suggestedAction: "يرجى المحاولة مرة أخرى بعد قليل.",
      fallbackContent: "خطأ في API. لقد سجلنا هذا وسنبحث فيه.",
    },
  }),
  
  // General errors
  UNKNOWN_ERROR: langRecord({
    en: {
      userMessage: "Something unexpected happened.",
      suggestedAction: "Please try again. If this keeps happening, restart the app.",
      fallbackContent: "An unexpected error occurred. We've logged the details.",
    },
    es: {
      userMessage: "Algo inesperado sucedió.",
      suggestedAction: "Por favor intenta de nuevo. Si sigue pasando, reinicia la app.",
      fallbackContent: "Ocurrió un error inesperado. Hemos registrado los detalles.",
    },
    he: {
      userMessage: "משהו לא צפוי קרה.",
      suggestedAction: "אנא נסה שוב. אם זה ממשיך לקרות, הפעל מחדש את האפליקציה.",
      fallbackContent: "אירעה שגיאה לא צפויה. רשמנו את הפרטים.",
    },
    fr: {
      userMessage: "Quelque chose d'inattendu s'est produit.",
      suggestedAction: "Veuillez réessayer. Si cela continue, redémarrez l'application.",
      fallbackContent: "Une erreur inattendue s'est produite. Nous avons enregistré les détails.",
    },
    de: {
      userMessage: "Etwas Unerwartetes ist passiert.",
      suggestedAction: "Bitte versuchen Sie es erneut. Wenn das Problem weiterhin besteht, starten Sie die App neu.",
      fallbackContent: "Ein unerwarteter Fehler ist aufgetreten. Wir haben die Details protokolliert.",
    },
    zh: {
      userMessage: "发生了意外情况。",
      suggestedAction: "请重试。如果问题持续，请重启应用。",
      fallbackContent: "发生了意外错误。我们已记录详细信息。",
    },
    ja: {
      userMessage: "予期しないことが起きました。",
      suggestedAction: "もう一度お試しください。問題が続く場合は、アプリを再起動してください。",
      fallbackContent: "予期しないエラーが発生しました。詳細を記録しました。",
    },
    ar: {
      userMessage: "حدث شيء غير متوقع.",
      suggestedAction: "يرجى المحاولة مرة أخرى. إذا استمرت المشكلة، أعد تشغيل التطبيق.",
      fallbackContent: "حدث خطأ غير متوقع. لقد سجلنا التفاصيل.",
    },
  }),
  
  VALIDATION_ERROR: langRecord({
    en: {
      userMessage: "The information provided isn't valid.",
      suggestedAction: "Please check your input and try again.",
      fallbackContent: "Validation failed. Please correct the highlighted fields.",
    },
    es: {
      userMessage: "La información proporcionada no es válida.",
      suggestedAction: "Por favor verifica tu entrada e intenta de nuevo.",
      fallbackContent: "La validación falló. Por favor corrige los campos resaltados.",
    },
    he: {
      userMessage: "המידע שסופק אינו תקין.",
      suggestedAction: "אנא בדוק את הקלט שלך ונסה שוב.",
      fallbackContent: "האימות נכשל. אנא תקן את השדות המסומנים.",
    },
    fr: {
      userMessage: "Les informations fournies ne sont pas valides.",
      suggestedAction: "Veuillez vérifier votre saisie et réessayer.",
      fallbackContent: "Validation échouée. Veuillez corriger les champs surlignés.",
    },
    de: {
      userMessage: "Die angegebenen Informationen sind ungültig.",
      suggestedAction: "Bitte überprüfen Sie Ihre Eingabe und versuchen Sie es erneut.",
      fallbackContent: "Validierung fehlgeschlagen. Bitte korrigieren Sie die markierten Felder.",
    },
    zh: {
      userMessage: "提供的信息无效。",
      suggestedAction: "请检查您的输入并重试。",
      fallbackContent: "验证失败。请更正突出显示的字段。",
    },
    ja: {
      userMessage: "提供された情報が無効です。",
      suggestedAction: "入力を確認して、もう一度お試しください。",
      fallbackContent: "検証に失敗しました。ハイライトされたフィールドを修正してください。",
    },
    ar: {
      userMessage: "المعلومات المقدمة غير صالحة.",
      suggestedAction: "يرجى التحقق من إدخالك والمحاولة مرة أخرى.",
      fallbackContent: "فشل التحقق. يرجى تصحيح الحقول المميزة.",
    },
  }),
  
  // Rate limiting (languages not listed fall back to English via langRecord)
  RATE_LIMIT_TOUR: langRecord({
    en: {
      userMessage: "You've created several tours in a short time.",
      suggestedAction: "Please wait a minute and try again.",
      fallbackContent: "Requests are limited to keep the service responsive for everyone.",
    },
    es: {
      userMessage: "Has creado varios recorridos en poco tiempo.",
      suggestedAction: "Espera un minuto e inténtalo de nuevo.",
      fallbackContent: "Las solicitudes están limitadas para que el servicio responda bien para todos.",
    },
    fr: {
      userMessage: "Vous avez créé plusieurs visites en peu de temps.",
      suggestedAction: "Veuillez patienter une minute et réessayer.",
      fallbackContent: "Les requêtes sont limitées afin que le service reste réactif pour tous.",
    },
    de: {
      userMessage: "Sie haben in kurzer Zeit mehrere Touren erstellt.",
      suggestedAction: "Bitte warten Sie eine Minute und versuchen Sie es erneut.",
      fallbackContent: "Anfragen sind begrenzt, damit der Dienst für alle reaktionsschnell bleibt.",
    },
  }),

  RATE_LIMIT_TTS: langRecord({
    en: {
      userMessage: "Too many audio requests in a short time.",
      suggestedAction: "Please wait a minute and try again.",
      fallbackContent: "Requests are limited to keep the service responsive for everyone.",
    },
    es: {
      userMessage: "Demasiadas solicitudes de audio en poco tiempo.",
      suggestedAction: "Espera un minuto e inténtalo de nuevo.",
      fallbackContent: "Las solicitudes están limitadas para que el servicio responda bien para todos.",
    },
    fr: {
      userMessage: "Trop de demandes audio en peu de temps.",
      suggestedAction: "Veuillez patienter une minute et réessayer.",
      fallbackContent: "Les requêtes sont limitées afin que le service reste réactif pour tous.",
    },
    de: {
      userMessage: "Zu viele Audioanfragen in kurzer Zeit.",
      suggestedAction: "Bitte warten Sie eine Minute und versuchen Sie es erneut.",
      fallbackContent: "Anfragen sind begrenzt, damit der Dienst für alle reaktionsschnell bleibt.",
    },
  }),

  RATE_LIMIT_QA: langRecord({
    en: {
      userMessage: "You've asked a lot of questions in a short time.",
      suggestedAction: "Please wait a minute and try again.",
      fallbackContent: "Requests are limited to keep the service responsive for everyone.",
    },
    es: {
      userMessage: "Has hecho muchas preguntas en poco tiempo.",
      suggestedAction: "Espera un minuto e inténtalo de nuevo.",
      fallbackContent: "Las solicitudes están limitadas para que el servicio responda bien para todos.",
    },
    fr: {
      userMessage: "Vous avez posé beaucoup de questions en peu de temps.",
      suggestedAction: "Veuillez patienter une minute et réessayer.",
      fallbackContent: "Les requêtes sont limitées afin que le service reste réactif pour tous.",
    },
    de: {
      userMessage: "Sie haben in kurzer Zeit viele Fragen gestellt.",
      suggestedAction: "Bitte warten Sie eine Minute und versuchen Sie es erneut.",
      fallbackContent: "Anfragen sind begrenzt, damit der Dienst für alle reaktionsschnell bleibt.",
    },
  }),

  RATE_LIMIT_SCAN: langRecord({
    en: {
      userMessage: "Too many scans in a short time.",
      suggestedAction: "Please wait a minute and try again.",
      fallbackContent: "Requests are limited to keep the service responsive for everyone.",
    },
    es: {
      userMessage: "Demasiados escaneos en poco tiempo.",
      suggestedAction: "Espera un minuto e inténtalo de nuevo.",
      fallbackContent: "Las solicitudes están limitadas para que el servicio responda bien para todos.",
    },
    fr: {
      userMessage: "Trop de scans en peu de temps.",
      suggestedAction: "Veuillez patienter une minute et réessayer.",
      fallbackContent: "Les requêtes sont limitées afin que le service reste réactif pour tous.",
    },
    de: {
      userMessage: "Zu viele Scans in kurzer Zeit.",
      suggestedAction: "Bitte warten Sie eine Minute und versuchen Sie es erneut.",
      fallbackContent: "Anfragen sind begrenzt, damit der Dienst für alle reaktionsschnell bleibt.",
    },
  }),

  RATE_LIMIT_GENERAL: langRecord({
    en: {
      userMessage: "Too many requests in a short time.",
      suggestedAction: "Please wait a minute and try again.",
      fallbackContent: "Requests are limited to keep the service responsive for everyone.",
    },
    es: {
      userMessage: "Demasiadas solicitudes en poco tiempo.",
      suggestedAction: "Espera un minuto e inténtalo de nuevo.",
      fallbackContent: "Las solicitudes están limitadas para que el servicio responda bien para todos.",
    },
    fr: {
      userMessage: "Trop de requêtes en peu de temps.",
      suggestedAction: "Veuillez patienter une minute et réessayer.",
      fallbackContent: "Les requêtes sont limitées afin que le service reste réactif pour tous.",
    },
    de: {
      userMessage: "Zu viele Anfragen in kurzer Zeit.",
      suggestedAction: "Bitte warten Sie eine Minute und versuchen Sie es erneut.",
      fallbackContent: "Anfragen sind begrenzt, damit der Dienst für alle reaktionsschnell bleibt.",
    },
  }),

  PERMISSION_DENIED: langRecord({
    en: {
      userMessage: "You don't have permission to access this.",
      suggestedAction: "Please sign in or contact support if you believe this is an error.",
      fallbackContent: "Access denied. This resource requires different permissions.",
    },
    es: {
      userMessage: "No tienes permiso para acceder a esto.",
      suggestedAction: "Por favor inicia sesión o contacta soporte si crees que es un error.",
      fallbackContent: "Acceso denegado. Este recurso requiere permisos diferentes.",
    },
    he: {
      userMessage: "אין לך הרשאה לגשת לזה.",
      suggestedAction: "אנא התחבר או פנה לתמיכה אם אתה מאמין שזו טעות.",
      fallbackContent: "הגישה נדחתה. משאב זה דורש הרשאות שונות.",
    },
    fr: {
      userMessage: "Vous n'avez pas la permission d'accéder à ceci.",
      suggestedAction: "Veuillez vous connecter ou contacter le support.",
      fallbackContent: "Accès refusé. Cette ressource nécessite des permissions différentes.",
    },
    de: {
      userMessage: "Sie haben keine Berechtigung, darauf zuzugreifen.",
      suggestedAction: "Bitte melden Sie sich an oder kontaktieren Sie den Support.",
      fallbackContent: "Zugriff verweigert. Diese Ressource erfordert andere Berechtigungen.",
    },
    zh: {
      userMessage: "您没有访问此内容的权限。",
      suggestedAction: "请登录或联系支持。",
      fallbackContent: "访问被拒绝。此资源需要不同的权限。",
    },
    ja: {
      userMessage: "このアクセス権限がありません。",
      suggestedAction: "サインインするか、サポートにお問い合わせください。",
      fallbackContent: "アクセスが拒否されました。このリソースには異なる権限が必要です。",
    },
    ar: {
      userMessage: "ليس لديك إذن للوصول إلى هذا.",
      suggestedAction: "يرجى تسجيل الدخول أو الاتصال بالدعم.",
      fallbackContent: "تم رفض الوصول. هذا المورد يتطلب أذونات مختلفة.",
    },
  }),
  
  CONTENT_NOT_FOUND: langRecord({
    en: {
      userMessage: "The content you're looking for doesn't exist.",
      suggestedAction: "It may have been removed or moved.",
      fallbackContent: "Content not found. This item may no longer be available.",
    },
    es: {
      userMessage: "El contenido que buscas no existe.",
      suggestedAction: "Puede haber sido eliminado o movido.",
      fallbackContent: "Contenido no encontrado. Este elemento puede ya no estar disponible.",
    },
    he: {
      userMessage: "התוכן שאתה מחפש לא קיים.",
      suggestedAction: "ייתכן שהוא הוסר או הועבר.",
      fallbackContent: "התוכן לא נמצא. פריט זה עשוי כבר לא להיות זמין.",
    },
    fr: {
      userMessage: "Le contenu que vous recherchez n'existe pas.",
      suggestedAction: "Il a peut-être été supprimé ou déplacé.",
      fallbackContent: "Contenu non trouvé. Cet élément n'est peut-être plus disponible.",
    },
    de: {
      userMessage: "Der gesuchte Inhalt existiert nicht.",
      suggestedAction: "Er wurde möglicherweise entfernt oder verschoben.",
      fallbackContent: "Inhalt nicht gefunden. Dieses Element ist möglicherweise nicht mehr verfügbar.",
    },
    zh: {
      userMessage: "您要查找的内容不存在。",
      suggestedAction: "它可能已被删除或移动。",
      fallbackContent: "找不到内容。此项目可能不再可用。",
    },
    ja: {
      userMessage: "お探しのコンテンツは存在しません。",
      suggestedAction: "削除または移動された可能性があります。",
      fallbackContent: "コンテンツが見つかりません。このアイテムはもう利用できない可能性があります。",
    },
    ar: {
      userMessage: "المحتوى الذي تبحث عنه غير موجود.",
      suggestedAction: "ربما تم إزالته أو نقله.",
      fallbackContent: "المحتوى غير موجود. قد لا يكون هذا العنصر متاحًا بعد الآن.",
    },
  }),
  
  CONTENT_STALE: langRecord({
    en: {
      userMessage: "This information may be outdated.",
      suggestedAction: "We're showing you what we have. Some details might have changed.",
      fallbackContent: "This content hasn't been verified recently. Use with appropriate caution.",
    },
    es: {
      userMessage: "Esta información puede estar desactualizada.",
      suggestedAction: "Te mostramos lo que tenemos. Algunos detalles podrían haber cambiado.",
      fallbackContent: "Este contenido no ha sido verificado recientemente. Usa con precaución apropiada.",
    },
    he: {
      userMessage: "מידע זה עשוי להיות מיושן.",
      suggestedAction: "אנחנו מראים לך מה שיש לנו. חלק מהפרטים ייתכן שהשתנו.",
      fallbackContent: "תוכן זה לא אומת לאחרונה. השתמש בזהירות מתאימה.",
    },
    fr: {
      userMessage: "Ces informations peuvent être obsolètes.",
      suggestedAction: "Nous vous montrons ce que nous avons. Certains détails ont pu changer.",
      fallbackContent: "Ce contenu n'a pas été vérifié récemment. Utilisez avec prudence.",
    },
    de: {
      userMessage: "Diese Informationen sind möglicherweise veraltet.",
      suggestedAction: "Wir zeigen Ihnen, was wir haben. Einige Details könnten sich geändert haben.",
      fallbackContent: "Dieser Inhalt wurde kürzlich nicht verifiziert. Mit Vorsicht verwenden.",
    },
    zh: {
      userMessage: "此信息可能已过时。",
      suggestedAction: "我们向您展示我们拥有的内容。某些细节可能已更改。",
      fallbackContent: "此内容最近未经验证。请谨慎使用。",
    },
    ja: {
      userMessage: "この情報は古い可能性があります。",
      suggestedAction: "持っている情報を表示しています。一部の詳細は変更されている可能性があります。",
      fallbackContent: "このコンテンツは最近検証されていません。適切な注意を払って使用してください。",
    },
    ar: {
      userMessage: "قد تكون هذه المعلومات قديمة.",
      suggestedAction: "نعرض لك ما لدينا. بعض التفاصيل قد تكون تغيرت.",
      fallbackContent: "لم يتم التحقق من هذا المحتوى مؤخرًا. استخدم بحذر مناسب.",
    },
  }),
  
  CONTENT_INVALID: langRecord({
    en: {
      userMessage: "This content appears to be corrupted.",
      suggestedAction: "We're trying to reload it. Please wait.",
      fallbackContent: "Content validation failed. We're attempting to recover.",
    },
    es: {
      userMessage: "Este contenido parece estar corrupto.",
      suggestedAction: "Estamos intentando recargarlo. Por favor espera.",
      fallbackContent: "La validación del contenido falló. Estamos intentando recuperarlo.",
    },
    he: {
      userMessage: "נראה שתוכן זה פגום.",
      suggestedAction: "אנחנו מנסים לטעון אותו מחדש. אנא המתן.",
      fallbackContent: "אימות התוכן נכשל. אנחנו מנסים לשחזר.",
    },
    fr: {
      userMessage: "Ce contenu semble corrompu.",
      suggestedAction: "Nous essayons de le recharger. Veuillez patienter.",
      fallbackContent: "Validation du contenu échouée. Nous essayons de récupérer.",
    },
    de: {
      userMessage: "Dieser Inhalt scheint beschädigt zu sein.",
      suggestedAction: "Wir versuchen, ihn neu zu laden. Bitte warten.",
      fallbackContent: "Inhaltsvalidierung fehlgeschlagen. Wir versuchen zu reparieren.",
    },
    zh: {
      userMessage: "此内容似乎已损坏。",
      suggestedAction: "我们正在尝试重新加载。请稍候。",
      fallbackContent: "内容验证失败。我们正在尝试恢复。",
    },
    ja: {
      userMessage: "このコンテンツは破損しているようです。",
      suggestedAction: "再読み込みを試みています。お待ちください。",
      fallbackContent: "コンテンツの検証に失敗しました。復旧を試みています。",
    },
    ar: {
      userMessage: "يبدو أن هذا المحتوى تالف.",
      suggestedAction: "نحاول إعادة تحميله. يرجى الانتظار.",
      fallbackContent: "فشل التحقق من المحتوى. نحاول الاسترداد.",
    },
  }),
  
  CONTENT_FETCH_FAILED: langRecord({
    en: {
      userMessage: "We couldn't load this content.",
      suggestedAction: "Check your connection and try again.",
      fallbackContent: "Content fetch failed. This may be a temporary issue.",
    },
    es: {
      userMessage: "No pudimos cargar este contenido.",
      suggestedAction: "Verifica tu conexión e intenta de nuevo.",
      fallbackContent: "La carga del contenido falló. Esto puede ser un problema temporal.",
    },
    he: {
      userMessage: "לא הצלחנו לטעון את התוכן הזה.",
      suggestedAction: "בדוק את החיבור שלך ונסה שוב.",
      fallbackContent: "טעינת התוכן נכשלה. זו עשויה להיות בעיה זמנית.",
    },
    fr: {
      userMessage: "Nous n'avons pas pu charger ce contenu.",
      suggestedAction: "Vérifiez votre connexion et réessayez.",
      fallbackContent: "Échec du chargement. Cela peut être temporaire.",
    },
    de: {
      userMessage: "Wir konnten diesen Inhalt nicht laden.",
      suggestedAction: "Überprüfen Sie Ihre Verbindung und versuchen Sie es erneut.",
      fallbackContent: "Inhalt konnte nicht geladen werden. Dies kann ein vorübergehendes Problem sein.",
    },
    zh: {
      userMessage: "我们无法加载此内容。",
      suggestedAction: "检查您的连接并重试。",
      fallbackContent: "内容获取失败。这可能是暂时性问题。",
    },
    ja: {
      userMessage: "このコンテンツを読み込めませんでした。",
      suggestedAction: "接続を確認して、もう一度お試しください。",
      fallbackContent: "コンテンツの取得に失敗しました。一時的な問題かもしれません。",
    },
    ar: {
      userMessage: "لم نتمكن من تحميل هذا المحتوى.",
      suggestedAction: "تحقق من اتصالك وحاول مرة أخرى.",
      fallbackContent: "فشل جلب المحتوى. قد تكون هذه مشكلة مؤقتة.",
    },
  }),
};

// =============================================================================
// HELPER
// =============================================================================

export function getErrorMessage(
  code: ErrorCode,
  language: SupportedLanguage = "en"
): ErrorMessage {
  return ERROR_MESSAGES[code]?.[language] || ERROR_MESSAGES[code]?.en || {
    userMessage: "An error occurred.",
    suggestedAction: "Please try again.",
    fallbackContent: "Something went wrong.",
  };
}
