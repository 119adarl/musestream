/**
 * =============================================================================
 * MARKET-SPECIFIC CONTENT — Onboarding, help, and cultural context by locale
 * =============================================================================
 *
 * Each market needs localized:
 *   1. ONBOARDING — First-time user flow adapted to local museum culture
 *   2. HELP CONTENT — FAQ, troubleshooting in native language
 *   3. CULTURAL CONTEXT — How museums work in this culture
 *   4. PAYMENT CONTEXT — Local payment expectations, pricing presentation
 *
 * =============================================================================
 */

// =============================================================================
// TYPES
// =============================================================================

export interface MarketProfile {
  locale: string;
  localeName: string;
  /** Top museums in this market */
  keyMuseums: string[];
  /** How museum visits typically work in this culture */
  museumCulture: string;
  /** Audio guide expectations */
  audioGuideExpectation: string;
  /** Average museum visit duration */
  avgVisitDurationMin: number;
  /** Payment preferences */
  paymentPreferences: string[];
  /** Currency */
  currency: string;
  /** Price sensitivity (1-5, 5 = very price sensitive) */
  priceSensitivity: number;
  /** Preferred app stores / distribution */
  distribution: string[];
  /** Internet connectivity in museums */
  typicalConnectivity: string;
}

export interface OnboardingFlow {
  locale: string;
  /** Number of onboarding screens */
  screenCount: number;
  /** Screens in order */
  screens: OnboardingScreen[];
  /** Skip option visibility */
  showSkipAfterScreen: number;
  /** Whether to ask for language preference */
  askLanguagePreference: boolean;
  /** Whether to ask for museum preference */
  askMuseumPreference: boolean;
}

export interface OnboardingScreen {
  id: string;
  /** Headline */
  headline: string;
  /** Subtitle/description */
  subtitle: string;
  /** Visual type */
  visual: "illustration" | "screenshot" | "animation" | "museum_photo";
  /** Key message */
  keyMessage: string;
  /** CTA button text */
  ctaText: string;
}

export interface HelpArticle {
  id: string;
  locale: string;
  /** Article title */
  title: string;
  /** Category */
  category: "getting_started" | "during_tour" | "audio" | "account" | "billing" | "troubleshooting";
  /** Article body (markdown) */
  bodyMarkdown: string;
  /** Tags for search */
  tags: string[];
  /** Priority (lower = shown first) */
  priority: number;
}

// =============================================================================
// MARKET PROFILES
// =============================================================================

export const MARKET_PROFILES: MarketProfile[] = [
  {
    locale: "en",
    localeName: "English (US/UK)",
    keyMuseums: ["The Met", "MoMA", "Smithsonian", "British Museum", "Tate Modern", "Getty"],
    museumCulture: "Audio guides are common and expected. Visitors comfortable with self-guided tech. Tipping culture means willingness to pay for premium experiences.",
    audioGuideExpectation: "Familiar with traditional audio guides ($5-10). Open to AI-enhanced alternatives.",
    avgVisitDurationMin: 120,
    paymentPreferences: ["credit_card", "apple_pay", "google_pay"],
    currency: "USD",
    priceSensitivity: 2,
    distribution: ["App Store", "Google Play", "PWA"],
    typicalConnectivity: "Museum WiFi common in major institutions, cellular backup",
  },
  {
    locale: "fr",
    localeName: "French",
    keyMuseums: ["Louvre", "Musée d'Orsay", "Centre Pompidou", "Musée Rodin", "Versailles"],
    museumCulture: "France has the world's most visited museums. Audio guides are standard. French visitors expect high-quality, culturally sophisticated narration. Museum-going is a cultural ritual.",
    audioGuideExpectation: "High expectations from Louvre's audio guide standard (€5). Quality must match or exceed.",
    avgVisitDurationMin: 150,
    paymentPreferences: ["credit_card", "carte_bancaire", "apple_pay"],
    currency: "EUR",
    priceSensitivity: 3,
    distribution: ["App Store", "Google Play", "PWA"],
    typicalConnectivity: "Major museums have WiFi. Smaller provincial museums may not.",
  },
  {
    locale: "ja",
    localeName: "Japanese",
    keyMuseums: ["Tokyo National Museum", "teamLab Borderless", "Mori Art Museum", "Kyoto National Museum"],
    museumCulture: "Japanese museum visitors are respectful and thorough. They read every label. Audio guides are popular and seen as essential for understanding context. Exhibition-specific guides are the norm.",
    audioGuideExpectation: "Audio guides standard at ¥500-600. Visitors expect comprehensive, detailed narration.",
    avgVisitDurationMin: 180,
    paymentPreferences: ["credit_card", "ic_card_suica", "paypay", "apple_pay"],
    currency: "JPY",
    priceSensitivity: 3,
    distribution: ["App Store", "Google Play"],
    typicalConnectivity: "Excellent WiFi in Japanese museums. Cellular is fast and reliable.",
  },
  {
    locale: "de",
    localeName: "German",
    keyMuseums: ["Pergamon Museum", "Alte Pinakothek", "Kunsthistorisches Museum (Vienna)", "Museum Island Berlin"],
    museumCulture: "Germans value thoroughness and accuracy in museum information. Free museum days are common. Strong appreciation for art history context.",
    audioGuideExpectation: "Audio guides are standard (€3-5). Emphasis on factual accuracy over entertainment.",
    avgVisitDurationMin: 140,
    paymentPreferences: ["credit_card", "giropay", "sofort", "apple_pay"],
    currency: "EUR",
    priceSensitivity: 3,
    distribution: ["App Store", "Google Play", "PWA"],
    typicalConnectivity: "WiFi available in major museums. German cellular coverage is good.",
  },
  {
    locale: "zh",
    localeName: "Chinese (Simplified)",
    keyMuseums: ["National Museum of China", "Shanghai Museum", "Palace Museum (Forbidden City)", "Guangdong Museum"],
    museumCulture: "Museum visits are often group/family activities. QR-code-based guides are very popular (WeChat integration). Visitors photograph extensively. Young urban visitors are tech-savvy.",
    audioGuideExpectation: "QR-scanned audio guides are the norm (¥20-30). WeChat Mini Programs are the expected delivery channel.",
    avgVisitDurationMin: 90,
    paymentPreferences: ["wechat_pay", "alipay", "unionpay"],
    currency: "CNY",
    priceSensitivity: 4,
    distribution: ["WeChat Mini Program", "App Store (China)", "PWA"],
    typicalConnectivity: "Excellent 4G/5G. Most museums have WiFi. VPN considerations for foreign services.",
  },
];

// =============================================================================
// ONBOARDING FLOWS (localized)
// =============================================================================

export const ONBOARDING_FLOWS: OnboardingFlow[] = [
  {
    locale: "en",
    screenCount: 3,
    showSkipAfterScreen: 1,
    askLanguagePreference: false,
    askMuseumPreference: true,
    screens: [
      {
        id: "en_welcome",
        headline: "Your personal museum guide",
        subtitle: "AI-powered audio tours that make every artwork come alive",
        visual: "illustration",
        keyMessage: "Position MuseStream as a smart companion, not a replacement for the museum experience",
        ctaText: "Get Started",
      },
      {
        id: "en_how_it_works",
        headline: "Scan, listen, discover",
        subtitle: "Point your camera at any exhibit label, and we'll create a personalized narration just for you",
        visual: "screenshot",
        keyMessage: "Show the core interaction: scan → narrate",
        ctaText: "Next",
      },
      {
        id: "en_museum_select",
        headline: "Choose your museum",
        subtitle: "Select a museum near you, or search for one you're visiting",
        visual: "museum_photo",
        keyMessage: "Get them to a tour as fast as possible",
        ctaText: "Start Exploring",
      },
    ],
  },
  {
    locale: "fr",
    screenCount: 3,
    showSkipAfterScreen: 1,
    askLanguagePreference: true, // French visitors in non-French museums need this
    askMuseumPreference: true,
    screens: [
      {
        id: "fr_welcome",
        headline: "Votre guide de musée personnel",
        subtitle: "Des audioguides intelligents qui donnent vie à chaque œuvre",
        visual: "illustration",
        keyMessage: "Position as a premium, culturally sophisticated alternative to traditional audio guides",
        ctaText: "Commencer",
      },
      {
        id: "fr_how_it_works",
        headline: "Scannez, écoutez, découvrez",
        subtitle: "Dirigez votre appareil photo vers n'importe quelle étiquette et nous créerons une narration personnalisée",
        visual: "screenshot",
        keyMessage: "Emphasize the quality and depth of narration — French visitors value this",
        ctaText: "Suivant",
      },
      {
        id: "fr_museum_select",
        headline: "Choisissez votre musée",
        subtitle: "Sélectionnez un musée proche ou recherchez celui que vous visitez",
        visual: "museum_photo",
        keyMessage: "Highlight French museum partners prominently",
        ctaText: "Explorer",
      },
    ],
  },
  {
    locale: "ja",
    screenCount: 4, // Extra screen for Japanese visitors who expect thoroughness
    showSkipAfterScreen: 2,
    askLanguagePreference: true,
    askMuseumPreference: true,
    screens: [
      {
        id: "ja_welcome",
        headline: "あなた専用のミュージアムガイド",
        subtitle: "AIが作品の魅力を深く伝える、パーソナルオーディオガイド",
        visual: "illustration",
        keyMessage: "Emphasize personalization and depth of knowledge",
        ctaText: "はじめる",
      },
      {
        id: "ja_how_it_works",
        headline: "スキャン・聴く・発見する",
        subtitle: "作品のラベルにカメラを向けるだけで、あなただけのガイドが始まります",
        visual: "screenshot",
        keyMessage: "Show the simplicity of the interaction",
        ctaText: "次へ",
      },
      {
        id: "ja_quality",
        headline: "専門家レベルの解説",
        subtitle: "美術史の知識に基づいた正確で深い解説をお届けします",
        visual: "animation",
        keyMessage: "Japanese visitors value accuracy — emphasize scholarly quality and source transparency",
        ctaText: "次へ",
      },
      {
        id: "ja_museum_select",
        headline: "美術館を選択",
        subtitle: "お近くの美術館を選択するか、訪問予定の美術館を検索してください",
        visual: "museum_photo",
        keyMessage: "Show Japanese museum partners with familiar names",
        ctaText: "ガイドを始める",
      },
    ],
  },
];

// =============================================================================
// HELP ARTICLES (sample per locale)
// =============================================================================

export const HELP_ARTICLES: HelpArticle[] = [
  // ── English ────────────────────────────────────────────────
  {
    id: "en_getting_started",
    locale: "en",
    title: "Getting Started with MuseStream",
    category: "getting_started",
    bodyMarkdown: "# Getting Started\n\n1. Open MuseStream at your museum\n2. Select your museum from the list or scan a QR code\n3. Choose your tour style (Quick Visit, Standard, Deep Dive)\n4. Put on headphones and press Play\n\nMuseStream works best with headphones in a quiet gallery.",
    tags: ["start", "begin", "first time", "how to"],
    priority: 1,
  },
  {
    id: "en_audio_issues",
    locale: "en",
    title: "Audio Not Playing?",
    category: "troubleshooting",
    bodyMarkdown: "# Audio Troubleshooting\n\n**Audio won't start:**\n- Check your phone's volume is up\n- Make sure headphones are connected\n- Try tapping the play button again\n\n**Audio cuts out:**\n- Move to an area with better WiFi\n- The app will resume from cached audio when possible\n\n**Audio sounds robotic:**\n- This shouldn't happen! MuseStream uses neural voices. Contact support.",
    tags: ["audio", "sound", "not working", "problem"],
    priority: 2,
  },

  // ── French ─────────────────────────────────────────────────
  {
    id: "fr_getting_started",
    locale: "fr",
    title: "Commencer avec MuseStream",
    category: "getting_started",
    bodyMarkdown: "# Pour commencer\n\n1. Ouvrez MuseStream dans votre musée\n2. Sélectionnez votre musée dans la liste ou scannez un QR code\n3. Choisissez votre style de visite (Rapide, Standard, Approfondie)\n4. Mettez vos écouteurs et appuyez sur Lecture\n\nMuseStream fonctionne mieux avec des écouteurs dans une galerie calme.",
    tags: ["commencer", "début", "première fois", "comment"],
    priority: 1,
  },
  {
    id: "fr_audio_issues",
    locale: "fr",
    title: "L'audio ne fonctionne pas ?",
    category: "troubleshooting",
    bodyMarkdown: "# Dépannage audio\n\n**L'audio ne démarre pas :**\n- Vérifiez que le volume est activé\n- Assurez-vous que les écouteurs sont connectés\n- Essayez d'appuyer à nouveau sur le bouton de lecture\n\n**L'audio se coupe :**\n- Déplacez-vous vers une zone avec un meilleur WiFi\n- L'application reprendra depuis l'audio en cache si possible",
    tags: ["audio", "son", "ne marche pas", "problème"],
    priority: 2,
  },

  // ── Japanese ───────────────────────────────────────────────
  {
    id: "ja_getting_started",
    locale: "ja",
    title: "MuseStreamの使い方",
    category: "getting_started",
    bodyMarkdown: "# はじめに\n\n1. 美術館でMuseStreamを開きます\n2. リストから美術館を選択するか、QRコードをスキャンします\n3. ツアースタイルを選択します（クイック、スタンダード、ディープダイブ）\n4. イヤホンを着けて再生ボタンを押します\n\n静かなギャラリーでイヤホンを使用すると最高の体験が得られます。",
    tags: ["始め方", "使い方", "初めて", "方法"],
    priority: 1,
  },

  // ── Hebrew ─────────────────────────────────────────────────
  {
    id: "he_getting_started",
    locale: "he",
    title: "איך מתחילים עם MuseStream",
    category: "getting_started",
    bodyMarkdown: "# איך מתחילים\n\n1. פתחו את MuseStream במוזיאון\n2. בחרו את המוזיאון מהרשימה או סרקו קוד QR\n3. בחרו סגנון סיור (קצר, רגיל, מעמיק)\n4. חברו אוזניות ולחצו על הפעלה\n\nMuseStream עובד הכי טוב עם אוזניות בגלריה שקטה.",
    tags: ["התחלה", "איך", "פעם ראשונה"],
    priority: 1,
  },
];

// =============================================================================
// FUNCTIONS
// =============================================================================

/** Get market profile for a locale */
export function getMarketProfile(locale: string): MarketProfile | undefined {
  return MARKET_PROFILES.find((m) => m.locale === locale);
}

/** Get onboarding flow for a locale (falls back to English) */
export function getOnboardingFlow(locale: string): OnboardingFlow {
  return ONBOARDING_FLOWS.find((o) => o.locale === locale) ?? ONBOARDING_FLOWS[0];
}

/** Get help articles for a locale */
export function getHelpArticles(locale: string): HelpArticle[] {
  const articles = HELP_ARTICLES.filter((a) => a.locale === locale);
  if (articles.length === 0) return HELP_ARTICLES.filter((a) => a.locale === "en"); // Fallback
  return articles.sort((a, b) => a.priority - b.priority);
}

/** Get help articles by category */
export function getHelpByCategory(locale: string, category: HelpArticle["category"]): HelpArticle[] {
  return getHelpArticles(locale).filter((a) => a.category === category);
}

/** Check if a locale has market-specific onboarding */
export function hasLocalizedOnboarding(locale: string): boolean {
  return ONBOARDING_FLOWS.some((o) => o.locale === locale);
}

/** Get all locales with market profiles */
export function getMarketLocales(): string[] {
  return MARKET_PROFILES.map((m) => m.locale);
}
