/**
 * =============================================================================
 * OFFLINE MESSAGING - Calm, clear communication
 * =============================================================================
 * 
 * When things don't work, we communicate:
 * - Calmly (no alarms)
 * - Clearly (what's happening)
 * - Helpfully (what they can do)
 * 
 * Never: "Error", "Failed", "Cannot"
 * Always: "Right now", "When you're back online", "In the meantime"
 */

import type { SupportedLanguage } from "../narration/types";
import type { ConnectivityState, OfflineCapabilities, LimitedFeature } from "./types";

// =============================================================================
// OFFLINE MESSAGES
// =============================================================================

interface OfflineMessages {
  /** Current status */
  status: Record<ConnectivityState, string>;
  /** Feature-specific messages */
  features: Record<string, { offline: string; limited: string }>;
  /** Encouragement */
  encouragement: string[];
  /** What still works */
  stillWorks: string;
  /** Return online */
  backOnline: string;
}

const MESSAGES: Record<SupportedLanguage, OfflineMessages> = {
  en: {
    status: {
      online: "",
      slow: "Connection is a bit slow right now",
      intermittent: "Connection is spotty",
      offline: "You're offline right now",
    },
    features: {
      tour: {
        offline: "Your tour is saved. You can keep walking and listening.",
        limited: "Some features need a connection. The tour continues.",
      },
      audio: {
        offline: "Audio for upcoming stops is ready to play.",
        limited: "New audio may take a moment to load.",
      },
      qa: {
        offline: "I can answer questions about what we've seen.",
        limited: "For deeper questions, I'll do my best with what I know.",
      },
      navigation: {
        offline: "Directions are available for your current path.",
        limited: "Live navigation needs a connection.",
      },
      newTour: {
        offline: "Starting a new tour needs a connection.",
        limited: "You can finish this tour and start a new one when online.",
      },
    },
    encouragement: [
      "The art isn't going anywhere. Take your time.",
      "Sometimes the best viewing happens without a phone connection.",
      "You're in a museum. The important things are right in front of you.",
      "This is a good moment to just look.",
    ],
    stillWorks: "What still works:",
    backOnline: "You're back online",
  },
  
  es: {
    status: {
      online: "",
      slow: "La conexión está un poco lenta ahora",
      intermittent: "La conexión es intermitente",
      offline: "Estás sin conexión ahora",
    },
    features: {
      tour: {
        offline: "Tu tour está guardado. Puedes seguir caminando y escuchando.",
        limited: "Algunas funciones necesitan conexión. El tour continúa.",
      },
      audio: {
        offline: "El audio de las próximas paradas está listo.",
        limited: "El nuevo audio puede tardar un momento en cargar.",
      },
      qa: {
        offline: "Puedo responder preguntas sobre lo que hemos visto.",
        limited: "Para preguntas más profundas, haré lo mejor con lo que sé.",
      },
      navigation: {
        offline: "Las direcciones están disponibles para tu ruta actual.",
        limited: "La navegación en vivo necesita conexión.",
      },
      newTour: {
        offline: "Iniciar un nuevo tour necesita conexión.",
        limited: "Puedes terminar este tour y empezar uno nuevo cuando estés en línea.",
      },
    },
    encouragement: [
      "El arte no va a ningún lado. Tómate tu tiempo.",
      "A veces la mejor observación ocurre sin conexión.",
      "Estás en un museo. Lo importante está frente a ti.",
      "Este es un buen momento para simplemente mirar.",
    ],
    stillWorks: "Lo que sigue funcionando:",
    backOnline: "Estás de vuelta en línea",
  },
  
  he: {
    status: {
      online: "",
      slow: "החיבור קצת איטי כרגע",
      intermittent: "החיבור לא יציב",
      offline: "אתה לא מחובר כרגע",
    },
    features: {
      tour: {
        offline: "הסיור שלך שמור. אתה יכול להמשיך ללכת ולהקשיב.",
        limited: "כמה תכונות צריכות חיבור. הסיור ממשיך.",
      },
      audio: {
        offline: "האודיו לתחנות הבאות מוכן לנגן.",
        limited: "אודיו חדש עשוי לקחת רגע להיטען.",
      },
      qa: {
        offline: "אני יכול לענות על שאלות לגבי מה שראינו.",
        limited: "לשאלות עמוקות יותר, אעשה את המיטב עם מה שאני יודע.",
      },
      navigation: {
        offline: "הנחיות זמינות למסלול הנוכחי שלך.",
        limited: "ניווט חי צריך חיבור.",
      },
      newTour: {
        offline: "התחלת סיור חדש צריכה חיבור.",
        limited: "אתה יכול לסיים את הסיור הזה ולהתחיל חדש כשתתחבר.",
      },
    },
    encouragement: [
      "האמנות לא הולכת לשום מקום. קח את הזמן שלך.",
      "לפעמים הצפייה הטובה ביותר קורית בלי חיבור לטלפון.",
      "אתה במוזיאון. הדברים החשובים ממש מולך.",
      "זה רגע טוב פשוט להסתכל.",
    ],
    stillWorks: "מה עדיין עובד:",
    backOnline: "אתה שוב מחובר",
  },
  
  fr: {
    status: {
      online: "",
      slow: "La connexion est un peu lente",
      intermittent: "La connexion est instable",
      offline: "Vous êtes hors ligne",
    },
    features: {
      tour: {
        offline: "Votre visite est enregistrée. Continuez à marcher et écouter.",
        limited: "Certaines fonctions nécessitent une connexion. La visite continue.",
      },
      audio: {
        offline: "L'audio des prochains arrêts est prêt.",
        limited: "Le nouvel audio peut prendre un moment à charger.",
      },
      qa: {
        offline: "Je peux répondre aux questions sur ce que nous avons vu.",
        limited: "Pour des questions plus profondes, je ferai de mon mieux.",
      },
      navigation: {
        offline: "Les directions sont disponibles pour votre parcours actuel.",
        limited: "La navigation en direct nécessite une connexion.",
      },
      newTour: {
        offline: "Commencer une nouvelle visite nécessite une connexion.",
        limited: "Vous pouvez finir cette visite et en commencer une nouvelle en ligne.",
      },
    },
    encouragement: [
      "L'art n'ira nulle part. Prenez votre temps.",
      "Parfois, la meilleure observation se fait sans connexion.",
      "Vous êtes dans un musée. L'essentiel est devant vous.",
      "C'est un bon moment pour simplement regarder.",
    ],
    stillWorks: "Ce qui fonctionne encore:",
    backOnline: "Vous êtes de retour en ligne",
  },
  
  de: {
    status: {
      online: "",
      slow: "Die Verbindung ist gerade etwas langsam",
      intermittent: "Die Verbindung ist unzuverlässig",
      offline: "Sie sind gerade offline",
    },
    features: {
      tour: {
        offline: "Ihre Tour ist gespeichert. Sie können weitergehen und zuhören.",
        limited: "Einige Funktionen benötigen eine Verbindung. Die Tour geht weiter.",
      },
      audio: {
        offline: "Audio für kommende Stationen ist bereit.",
        limited: "Neues Audio kann einen Moment zum Laden brauchen.",
      },
      qa: {
        offline: "Ich kann Fragen zu dem beantworten, was wir gesehen haben.",
        limited: "Für tiefere Fragen werde ich mein Bestes tun.",
      },
      navigation: {
        offline: "Wegbeschreibungen sind für Ihre aktuelle Route verfügbar.",
        limited: "Live-Navigation benötigt eine Verbindung.",
      },
      newTour: {
        offline: "Eine neue Tour zu starten benötigt eine Verbindung.",
        limited: "Sie können diese Tour beenden und online eine neue starten.",
      },
    },
    encouragement: [
      "Die Kunst geht nirgendwo hin. Nehmen Sie sich Zeit.",
      "Manchmal ist das beste Betrachten ohne Telefonverbindung.",
      "Sie sind in einem Museum. Das Wichtige ist direkt vor Ihnen.",
      "Dies ist ein guter Moment, einfach zu schauen.",
    ],
    stillWorks: "Was noch funktioniert:",
    backOnline: "Sie sind wieder online",
  },
  
  zh: {
    status: {
      online: "",
      slow: "连接有点慢",
      intermittent: "连接不稳定",
      offline: "您目前处于离线状态",
    },
    features: {
      tour: {
        offline: "您的游览已保存。您可以继续行走和收听。",
        limited: "某些功能需要连接。游览继续进行。",
      },
      audio: {
        offline: "接下来站点的音频已准备好播放。",
        limited: "新音频可能需要一些时间加载。",
      },
      qa: {
        offline: "我可以回答关于我们所看到的问题。",
        limited: "对于更深入的问题，我会尽我所知回答。",
      },
      navigation: {
        offline: "当前路线的导航可用。",
        limited: "实时导航需要连接。",
      },
      newTour: {
        offline: "开始新游览需要连接。",
        limited: "您可以完成此游览，在线时开始新的。",
      },
    },
    encouragement: [
      "艺术品不会跑掉。慢慢来。",
      "有时最好的观赏发生在没有手机连接的时候。",
      "您在博物馆里。重要的东西就在您面前。",
      "这是一个静静观看的好时刻。",
    ],
    stillWorks: "仍然可用的功能：",
    backOnline: "您已重新上线",
  },
  
  ja: {
    status: {
      online: "",
      slow: "接続が少し遅いです",
      intermittent: "接続が不安定です",
      offline: "現在オフラインです",
    },
    features: {
      tour: {
        offline: "ツアーは保存されています。歩き続けて聴くことができます。",
        limited: "一部の機能には接続が必要です。ツアーは続きます。",
      },
      audio: {
        offline: "次のストップの音声は再生準備ができています。",
        limited: "新しい音声の読み込みに時間がかかる場合があります。",
      },
      qa: {
        offline: "見たものについての質問にお答えできます。",
        limited: "より深い質問には、知っている範囲でお答えします。",
      },
      navigation: {
        offline: "現在のルートの案内は利用可能です。",
        limited: "リアルタイムナビゲーションには接続が必要です。",
      },
      newTour: {
        offline: "新しいツアーを開始するには接続が必要です。",
        limited: "このツアーを終了し、オンラインで新しいツアーを開始できます。",
      },
    },
    encouragement: [
      "アートはどこにも行きません。ゆっくりどうぞ。",
      "時には、電話接続なしの方がよく見えることがあります。",
      "あなたは美術館にいます。大切なものは目の前にあります。",
      "ただ見るのに良い瞬間です。",
    ],
    stillWorks: "まだ使える機能：",
    backOnline: "オンラインに戻りました",
  },
  
  ar: {
    status: {
      online: "",
      slow: "الاتصال بطيء قليلاً الآن",
      intermittent: "الاتصال متقطع",
      offline: "أنت غير متصل الآن",
    },
    features: {
      tour: {
        offline: "جولتك محفوظة. يمكنك الاستمرار في المشي والاستماع.",
        limited: "بعض الميزات تحتاج اتصال. الجولة مستمرة.",
      },
      audio: {
        offline: "الصوت للمحطات القادمة جاهز للتشغيل.",
        limited: "قد يستغرق الصوت الجديد لحظة للتحميل.",
      },
      qa: {
        offline: "يمكنني الإجابة على أسئلة حول ما رأيناه.",
        limited: "للأسئلة الأعمق، سأبذل قصارى جهدي بما أعرفه.",
      },
      navigation: {
        offline: "الاتجاهات متاحة لمسارك الحالي.",
        limited: "الملاحة المباشرة تحتاج اتصال.",
      },
      newTour: {
        offline: "بدء جولة جديدة يحتاج اتصال.",
        limited: "يمكنك إنهاء هذه الجولة وبدء جديدة عند الاتصال.",
      },
    },
    encouragement: [
      "الفن لن يذهب إلى أي مكان. خذ وقتك.",
      "أحياناً أفضل مشاهدة تحدث بدون اتصال الهاتف.",
      "أنت في متحف. الأشياء المهمة أمامك مباشرة.",
      "هذه لحظة جيدة للنظر فقط.",
    ],
    stillWorks: "ما يزال يعمل:",
    backOnline: "أنت متصل مرة أخرى",
  },
};

// =============================================================================
// MESSAGE GENERATOR
// =============================================================================

export class OfflineMessaging {
  private language: SupportedLanguage = "en";
  
  setLanguage(language: SupportedLanguage): void {
    this.language = language;
  }
  
  /**
   * Get status message for connectivity state
   */
  getStatusMessage(state: ConnectivityState): string {
    return MESSAGES[this.language]?.status[state] || MESSAGES.en.status[state];
  }
  
  /**
   * Get message for a specific feature in offline mode
   */
  getFeatureMessage(feature: string, isLimited: boolean): string {
    const messages = MESSAGES[this.language]?.features[feature] || MESSAGES.en.features[feature];
    if (!messages) return "";
    return isLimited ? messages.limited : messages.offline;
  }
  
  /**
   * Get a random encouragement message
   */
  getEncouragement(): string {
    const encouragements = MESSAGES[this.language]?.encouragement || MESSAGES.en.encouragement;
    return encouragements[Math.floor(Math.random() * encouragements.length)];
  }
  
  /**
   * Get "what still works" header
   */
  getStillWorksHeader(): string {
    return MESSAGES[this.language]?.stillWorks || MESSAGES.en.stillWorks;
  }
  
  /**
   * Get "back online" message
   */
  getBackOnlineMessage(): string {
    return MESSAGES[this.language]?.backOnline || MESSAGES.en.backOnline;
  }
  
  /**
   * Generate a complete offline status message
   */
  generateOfflineStatus(capabilities: OfflineCapabilities): {
    headline: string;
    details: string[];
    encouragement: string;
    stillWorks: string[];
  } {
    const headline = this.getStatusMessage("offline");
    const details: string[] = [];
    const stillWorks: string[] = [];
    
    // What still works
    if (capabilities.canContinueTour) {
      stillWorks.push(this.getFeatureMessage("tour", false));
    }
    if (capabilities.canPlayCurrentStop) {
      stillWorks.push(this.getFeatureMessage("audio", false));
    }
    if (capabilities.canAnswerQuestions) {
      stillWorks.push(this.getFeatureMessage("qa", true));
    }
    if (capabilities.canNavigate) {
      stillWorks.push(this.getFeatureMessage("navigation", false));
    }
    
    // What's limited
    for (const limited of capabilities.limitedFeatures) {
      details.push(limited.userMessage);
    }
    
    return {
      headline,
      details,
      encouragement: this.getEncouragement(),
      stillWorks,
    };
  }
}

// =============================================================================
// SINGLETON
// =============================================================================

let messaging: OfflineMessaging | null = null;

export function getOfflineMessaging(): OfflineMessaging {
  if (!messaging) {
    messaging = new OfflineMessaging();
  }
  return messaging;
}
