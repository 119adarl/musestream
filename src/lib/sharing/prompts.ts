/**
 * =============================================================================
 * SHARE PROMPTS - Gentle, organic prompts to share
 * =============================================================================
 * 
 * Rules:
 * - Never during the visit
 * - Always dismissible
 * - Respectful of user's choice
 */

import type { SupportedLanguage } from "../narration/types";
import type { ShareTrigger, VisitJournal } from "./types";

// =============================================================================
// PROMPT MESSAGES
// =============================================================================

interface PromptMessage {
  title: string;
  body: string;
  cta: string;
  dismiss: string;
}

const PROMPTS: Record<ShareTrigger, Record<SupportedLanguage, PromptMessage>> = {
  tour_end: {
    en: {
      title: "Your visit journal is ready",
      body: "You saved some beautiful moments today. They're yours to keep—or share, if you'd like.",
      cta: "View my moments",
      dismiss: "Maybe later",
    },
    es: {
      title: "Tu diario de visita está listo",
      body: "Guardaste algunos momentos hermosos hoy. Son tuyos para guardar—o compartir, si quieres.",
      cta: "Ver mis momentos",
      dismiss: "Quizás después",
    },
    he: {
      title: "יומן הביקור שלך מוכן",
      body: "שמרת כמה רגעים יפים היום. הם שלך לשמור—או לשתף, אם תרצה.",
      cta: "צפה ברגעים שלי",
      dismiss: "אולי מאוחר יותר",
    },
    fr: {
      title: "Votre journal de visite est prêt",
      body: "Vous avez sauvegardé de beaux moments aujourd'hui. Ils sont à vous—ou à partager, si vous le souhaitez.",
      cta: "Voir mes moments",
      dismiss: "Peut-être plus tard",
    },
    de: {
      title: "Ihr Besuchsjournal ist fertig",
      body: "Sie haben heute schöne Momente gespeichert. Sie gehören Ihnen—oder zum Teilen, wenn Sie möchten.",
      cta: "Meine Momente ansehen",
      dismiss: "Vielleicht später",
    },
    zh: {
      title: "您的参观日记已准备好",
      body: "您今天保存了一些美好的时刻。它们属于您——如果愿意，也可以分享。",
      cta: "查看我的时刻",
      dismiss: "以后再说",
    },
    ja: {
      title: "訪問ジャーナルの準備ができました",
      body: "今日、美しい瞬間を保存しました。あなたのものです—共有したければ。",
      cta: "私の瞬間を見る",
      dismiss: "後で",
    },
    ar: {
      title: "مذكرات زيارتك جاهزة",
      body: "حفظت بعض اللحظات الجميلة اليوم. إنها لك—أو للمشاركة، إذا أردت.",
      cta: "عرض لحظاتي",
      dismiss: "ربما لاحقاً",
    },
  },
  
  next_day: {
    en: {
      title: "Remembering yesterday",
      body: "You visited the museum yesterday. Want to revisit those moments?",
      cta: "Open journal",
      dismiss: "Not now",
    },
    es: {
      title: "Recordando ayer",
      body: "Visitaste el museo ayer. ¿Quieres revivir esos momentos?",
      cta: "Abrir diario",
      dismiss: "Ahora no",
    },
    he: {
      title: "נזכרים באתמול",
      body: "ביקרת במוזיאון אתמול. רוצה לחזור לרגעים האלה?",
      cta: "פתח יומן",
      dismiss: "לא עכשיו",
    },
    fr: {
      title: "Se souvenir d'hier",
      body: "Vous avez visité le musée hier. Envie de revoir ces moments?",
      cta: "Ouvrir le journal",
      dismiss: "Pas maintenant",
    },
    de: {
      title: "An gestern erinnern",
      body: "Sie haben gestern das Museum besucht. Möchten Sie diese Momente noch einmal erleben?",
      cta: "Journal öffnen",
      dismiss: "Nicht jetzt",
    },
    zh: {
      title: "回忆昨天",
      body: "您昨天参观了博物馆。想重温那些时刻吗？",
      cta: "打开日记",
      dismiss: "现在不要",
    },
    ja: {
      title: "昨日を思い出す",
      body: "昨日美術館を訪れました。あの瞬間をもう一度見たいですか？",
      cta: "ジャーナルを開く",
      dismiss: "今はいい",
    },
    ar: {
      title: "تذكر الأمس",
      body: "زرت المتحف بالأمس. هل تريد استعادة تلك اللحظات؟",
      cta: "فتح المذكرات",
      dismiss: "ليس الآن",
    },
  },
  
  reflection_saved: {
    en: {
      title: "Reflection saved",
      body: "That's a keeper. It'll be in your journal when you're ready.",
      cta: "See all moments",
      dismiss: "Continue tour",
    },
    es: {
      title: "Reflexión guardada",
      body: "Vale la pena guardarla. Estará en tu diario cuando estés listo.",
      cta: "Ver todos los momentos",
      dismiss: "Continuar tour",
    },
    he: {
      title: "הרהור נשמר",
      body: "זה שווה לשמור. זה יהיה ביומן שלך כשתהיה מוכן.",
      cta: "ראה את כל הרגעים",
      dismiss: "המשך סיור",
    },
    fr: {
      title: "Réflexion sauvegardée",
      body: "À garder. Elle sera dans votre journal quand vous serez prêt.",
      cta: "Voir tous les moments",
      dismiss: "Continuer la visite",
    },
    de: {
      title: "Reflexion gespeichert",
      body: "Das ist es wert, behalten zu werden. Es wird in Ihrem Journal sein, wenn Sie bereit sind.",
      cta: "Alle Momente sehen",
      dismiss: "Tour fortsetzen",
    },
    zh: {
      title: "反思已保存",
      body: "值得保留。当您准备好时，它会在您的日记中。",
      cta: "查看所有时刻",
      dismiss: "继续游览",
    },
    ja: {
      title: "リフレクションが保存されました",
      body: "保存する価値があります。準備ができたらジャーナルにあります。",
      cta: "すべての瞬間を見る",
      dismiss: "ツアーを続ける",
    },
    ar: {
      title: "تم حفظ التأمل",
      body: "يستحق الاحتفاظ. سيكون في مذكراتك عندما تكون جاهزاً.",
      cta: "عرض جميع اللحظات",
      dismiss: "متابعة الجولة",
    },
  },
  
  journal_view: {
    en: {
      title: "Share a moment?",
      body: "If any of these moved you, they might move someone else too.",
      cta: "Choose to share",
      dismiss: "Just browsing",
    },
    es: {
      title: "¿Compartir un momento?",
      body: "Si alguno de estos te conmovió, podría conmover a alguien más también.",
      cta: "Elegir para compartir",
      dismiss: "Solo mirando",
    },
    he: {
      title: "לשתף רגע?",
      body: "אם אחד מאלה ריגש אותך, הוא עשוי לרגש גם מישהו אחר.",
      cta: "בחר לשתף",
      dismiss: "רק מסתכל",
    },
    fr: {
      title: "Partager un moment?",
      body: "Si l'un de ces moments vous a touché, il pourrait toucher quelqu'un d'autre aussi.",
      cta: "Choisir de partager",
      dismiss: "Je regarde juste",
    },
    de: {
      title: "Einen Moment teilen?",
      body: "Wenn einer davon Sie bewegt hat, könnte er auch jemand anderen bewegen.",
      cta: "Zum Teilen auswählen",
      dismiss: "Nur stöbern",
    },
    zh: {
      title: "分享一个时刻？",
      body: "如果其中任何一个触动了你，它也可能触动其他人。",
      cta: "选择分享",
      dismiss: "只是浏览",
    },
    ja: {
      title: "瞬間を共有しますか？",
      body: "これらのいずれかがあなたを感動させたなら、他の誰かも感動させるかもしれません。",
      cta: "共有を選択",
      dismiss: "見ているだけ",
    },
    ar: {
      title: "مشاركة لحظة؟",
      body: "إذا أثرت عليك أي من هذه، فقد تؤثر على شخص آخر أيضاً.",
      cta: "اختر للمشاركة",
      dismiss: "أتصفح فقط",
    },
  },
  
  anniversary: {
    en: {
      title: "A year ago today",
      body: `You visited the museum. Here's what you saved.`,
      cta: "Revisit memories",
      dismiss: "Maybe later",
    },
    es: {
      title: "Hace un año hoy",
      body: "Visitaste el museo. Esto es lo que guardaste.",
      cta: "Revivir recuerdos",
      dismiss: "Quizás después",
    },
    he: {
      title: "לפני שנה בדיוק",
      body: "ביקרת במוזיאון. הנה מה ששמרת.",
      cta: "חזור לזכרונות",
      dismiss: "אולי מאוחר יותר",
    },
    fr: {
      title: "Il y a un an aujourd'hui",
      body: "Vous avez visité le musée. Voici ce que vous avez sauvegardé.",
      cta: "Revisiter les souvenirs",
      dismiss: "Peut-être plus tard",
    },
    de: {
      title: "Vor einem Jahr heute",
      body: "Sie haben das Museum besucht. Hier ist, was Sie gespeichert haben.",
      cta: "Erinnerungen erneut besuchen",
      dismiss: "Vielleicht später",
    },
    zh: {
      title: "一年前的今天",
      body: "您参观了博物馆。这是您保存的内容。",
      cta: "重温回忆",
      dismiss: "以后再说",
    },
    ja: {
      title: "1年前の今日",
      body: "美術館を訪れました。保存したものはこちらです。",
      cta: "思い出を再訪",
      dismiss: "後で",
    },
    ar: {
      title: "منذ عام مضى اليوم",
      body: "زرت المتحف. إليك ما حفظته.",
      cta: "استعادة الذكريات",
      dismiss: "ربما لاحقاً",
    },
  },
};

// =============================================================================
// PROMPT MANAGER
// =============================================================================

export class SharePromptManager {
  private language: SupportedLanguage = "en";
  private dismissedPrompts: Set<ShareTrigger> = new Set();
  
  setLanguage(language: SupportedLanguage): void {
    this.language = language;
  }
  
  /**
   * Get prompt for a trigger
   */
  getPrompt(trigger: ShareTrigger): PromptMessage | null {
    // Don't show if dismissed
    if (this.dismissedPrompts.has(trigger)) {
      return null;
    }
    
    return PROMPTS[trigger]?.[this.language] || PROMPTS[trigger]?.en || null;
  }
  
  /**
   * Dismiss a prompt
   */
  dismiss(trigger: ShareTrigger): void {
    this.dismissedPrompts.add(trigger);
    this.saveDismissals();
  }
  
  /**
   * Check if should show tour end prompt
   */
  shouldShowTourEndPrompt(journal: VisitJournal): boolean {
    // Only show if they saved moments
    return journal.moments.length > 0 && !this.dismissedPrompts.has("tour_end");
  }
  
  /**
   * Check if should show next day prompt
   */
  shouldShowNextDayPrompt(lastVisit: Date): boolean {
    const now = new Date();
    const yesterday = new Date(now);
    yesterday.setDate(yesterday.getDate() - 1);
    
    const isYesterday = 
      lastVisit.getDate() === yesterday.getDate() &&
      lastVisit.getMonth() === yesterday.getMonth() &&
      lastVisit.getFullYear() === yesterday.getFullYear();
    
    return isYesterday && !this.dismissedPrompts.has("next_day");
  }
  
  /**
   * Check if should show anniversary prompt
   */
  shouldShowAnniversaryPrompt(visitDate: Date): boolean {
    const now = new Date();
    
    const isAnniversary = 
      visitDate.getDate() === now.getDate() &&
      visitDate.getMonth() === now.getMonth() &&
      visitDate.getFullYear() === now.getFullYear() - 1;
    
    return isAnniversary && !this.dismissedPrompts.has("anniversary");
  }
  
  /**
   * Load dismissals from storage
   */
  loadDismissals(): void {
    if (typeof window === "undefined") return;
    
    try {
      const data = localStorage.getItem("share-prompt-dismissals");
      if (data) {
        const dismissed = JSON.parse(data) as ShareTrigger[];
        this.dismissedPrompts = new Set(dismissed);
      }
    } catch {
      // Ignore
    }
  }
  
  /**
   * Save dismissals to storage
   */
  private saveDismissals(): void {
    if (typeof window === "undefined") return;
    
    try {
      localStorage.setItem(
        "share-prompt-dismissals",
        JSON.stringify([...this.dismissedPrompts])
      );
    } catch {
      // Ignore
    }
  }
  
  /**
   * Reset dismissals
   */
  resetDismissals(): void {
    this.dismissedPrompts.clear();
    if (typeof window !== "undefined") {
      localStorage.removeItem("share-prompt-dismissals");
    }
  }
}

// =============================================================================
// SINGLETON
// =============================================================================

let promptManager: SharePromptManager | null = null;

export function getSharePromptManager(): SharePromptManager {
  if (!promptManager) {
    promptManager = new SharePromptManager();
    promptManager.loadDismissals();
  }
  return promptManager;
}
