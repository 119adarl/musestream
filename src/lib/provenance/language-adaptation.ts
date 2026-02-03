/**
 * =============================================================================
 * LANGUAGE ADAPTATION - Adjust speech based on confidence
 * =============================================================================
 * 
 * The guide speaks differently when less certain:
 * - Verified: Direct, confident statements
 * - High: Normal narrative
 * - Medium: Subtle hedging
 * - Low: Clear acknowledgment of uncertainty
 * - Speculative: "Some believe...", "It's thought that..."
 * - Uncertain: "We don't know for certain..."
 */

import type { 
  ConfidenceLevel, 
  ContentProvenance,
  SourceType,
} from "./types";
import type { SupportedLanguage } from "../narration/types";

// =============================================================================
// HEDGING PHRASES
// =============================================================================

const HEDGING_PHRASES: Record<ConfidenceLevel, Record<SupportedLanguage, string[]>> = {
  verified: {
    en: [], // No hedging needed
    es: [],
    he: [],
    fr: [],
    de: [],
    zh: [],
    ja: [],
    ar: [],
  },
  
  high: {
    en: [], // Minimal hedging
    es: [],
    he: [],
    fr: [],
    de: [],
    zh: [],
    ja: [],
    ar: [],
  },
  
  medium: {
    en: [
      "Scholars believe",
      "According to art historians",
      "The prevailing view is",
      "Research suggests",
    ],
    es: [
      "Los expertos creen",
      "Según los historiadores del arte",
      "La opinión predominante es",
      "La investigación sugiere",
    ],
    he: [
      "חוקרים מאמינים",
      "לפי היסטוריונים של אמנות",
      "הדעה הרווחת היא",
      "מחקרים מציעים",
    ],
    fr: [
      "Les spécialistes pensent",
      "Selon les historiens de l'art",
      "L'opinion dominante est",
      "La recherche suggère",
    ],
    de: [
      "Wissenschaftler glauben",
      "Laut Kunsthistorikern",
      "Die vorherrschende Meinung ist",
      "Die Forschung legt nahe",
    ],
    zh: [
      "学者们认为",
      "根据艺术史学家",
      "主流观点是",
      "研究表明",
    ],
    ja: [
      "学者たちは信じている",
      "美術史家によると",
      "一般的な見解は",
      "研究が示唆している",
    ],
    ar: [
      "يعتقد العلماء",
      "وفقاً لمؤرخي الفن",
      "الرأي السائد هو",
      "تشير الأبحاث إلى",
    ],
  },
  
  low: {
    en: [
      "It's thought that",
      "One interpretation suggests",
      "Some historians believe",
      "The evidence points to",
      "While not certain,",
    ],
    es: [
      "Se cree que",
      "Una interpretación sugiere",
      "Algunos historiadores creen",
      "La evidencia apunta a",
      "Aunque no es seguro,",
    ],
    he: [
      "קיימת סברה ש",
      "פרשנות אחת מציעה",
      "היסטוריונים מסוימים מאמינים",
      "הראיות מצביעות על",
      "למרות שלא בטוח,",
    ],
    fr: [
      "On pense que",
      "Une interprétation suggère",
      "Certains historiens croient",
      "Les preuves indiquent",
      "Bien que non certain,",
    ],
    de: [
      "Man vermutet, dass",
      "Eine Interpretation legt nahe",
      "Einige Historiker glauben",
      "Die Beweise deuten auf",
      "Obwohl nicht sicher,",
    ],
    zh: [
      "人们认为",
      "一种解释认为",
      "一些历史学家相信",
      "证据表明",
      "虽然不确定，",
    ],
    ja: [
      "〜と考えられている",
      "一つの解釈では",
      "一部の歴史家は信じている",
      "証拠が示している",
      "確実ではないが、",
    ],
    ar: [
      "يُعتقد أن",
      "يقترح تفسير واحد",
      "يعتقد بعض المؤرخين",
      "تشير الأدلة إلى",
      "على الرغم من عدم اليقين،",
    ],
  },
  
  speculative: {
    en: [
      "Some believe",
      "There's a theory that",
      "Legend has it",
      "Stories suggest",
      "It's been speculated that",
      "Popular tradition holds",
    ],
    es: [
      "Algunos creen",
      "Hay una teoría de que",
      "Cuenta la leyenda",
      "Las historias sugieren",
      "Se ha especulado que",
      "La tradición popular sostiene",
    ],
    he: [
      "יש הסוברים",
      "קיימת תיאוריה ש",
      "האגדה מספרת",
      "סיפורים מציעים",
      "יש ספקולציות ש",
      "המסורת העממית טוענת",
    ],
    fr: [
      "Certains croient",
      "Il existe une théorie selon laquelle",
      "La légende raconte",
      "Les récits suggèrent",
      "On a spéculé que",
      "La tradition populaire veut",
    ],
    de: [
      "Manche glauben",
      "Es gibt eine Theorie, dass",
      "Der Legende nach",
      "Geschichten deuten darauf hin",
      "Es wurde spekuliert, dass",
      "Die Volkstradition besagt",
    ],
    zh: [
      "有些人相信",
      "有一种理论认为",
      "传说中",
      "故事表明",
      "有人猜测",
      "民间传统认为",
    ],
    ja: [
      "〜と信じる人もいる",
      "〜という説がある",
      "伝説によると",
      "物語が示唆している",
      "〜と推測されている",
      "民間伝承では",
    ],
    ar: [
      "يعتقد البعض",
      "هناك نظرية تقول",
      "تقول الأسطورة",
      "تشير القصص إلى",
      "تم التكهن بأن",
      "يقول التقليد الشعبي",
    ],
  },
  
  uncertain: {
    en: [
      "We don't know for certain",
      "The truth is, no one knows",
      "Mystery surrounds",
      "What we do know is limited",
      "Honestly, it's unclear",
      "This remains debated",
    ],
    es: [
      "No sabemos con certeza",
      "La verdad es que nadie sabe",
      "El misterio rodea",
      "Lo que sabemos es limitado",
      "Honestamente, no está claro",
      "Esto sigue siendo debatido",
    ],
    he: [
      "אנחנו לא יודעים בוודאות",
      "האמת היא שאף אחד לא יודע",
      "מסתורין אופף",
      "מה שאנחנו יודעים מוגבל",
      "בכנות, זה לא ברור",
      "זה עדיין נתון לויכוח",
    ],
    fr: [
      "Nous ne savons pas avec certitude",
      "La vérité est que personne ne sait",
      "Le mystère entoure",
      "Ce que nous savons est limité",
      "Honnêtement, ce n'est pas clair",
      "Cela reste débattu",
    ],
    de: [
      "Wir wissen es nicht genau",
      "Die Wahrheit ist, niemand weiß es",
      "Geheimnis umgibt",
      "Was wir wissen, ist begrenzt",
      "Ehrlich gesagt ist es unklar",
      "Dies bleibt umstritten",
    ],
    zh: [
      "我们不确定",
      "事实是，没人知道",
      "神秘笼罩着",
      "我们知道的很有限",
      "说实话，不清楚",
      "这仍有争议",
    ],
    ja: [
      "確かなことはわかりません",
      "真実は誰も知りません",
      "謎に包まれている",
      "私たちが知っていることは限られている",
      "正直なところ、不明です",
      "これは議論の余地がある",
    ],
    ar: [
      "لا نعرف على وجه اليقين",
      "الحقيقة هي أن لا أحد يعرف",
      "يحيط الغموض",
      "ما نعرفه محدود",
      "بصراحة، الأمر غير واضح",
      "هذا لا يزال محل جدل",
    ],
  },
};

// =============================================================================
// SOURCE MENTIONS
// =============================================================================

const SOURCE_PHRASES: Record<SupportedLanguage, Record<SourceType, string>> = {
  en: {
    museum_official: "According to the museum",
    museum_label: "The museum label tells us",
    curator_interview: "A curator shared that",
    academic_publication: "Art historians have documented",
    exhibition_catalog: "The exhibition catalog notes",
    artist_statement: "The artist themselves said",
    reputable_media: "As reported",
    encyclopedia: "Historical records show",
    public_api: "Museum records indicate",
    general_knowledge: "",
    ai_inference: "One way to see this is",
    user_contributed: "Visitors have noted",
    unknown: "",
  },
  es: {
    museum_official: "Según el museo",
    museum_label: "La etiqueta del museo nos dice",
    curator_interview: "Un curador compartió que",
    academic_publication: "Los historiadores del arte han documentado",
    exhibition_catalog: "El catálogo de la exposición señala",
    artist_statement: "El artista mismo dijo",
    reputable_media: "Según se informa",
    encyclopedia: "Los registros históricos muestran",
    public_api: "Los registros del museo indican",
    general_knowledge: "",
    ai_inference: "Una forma de ver esto es",
    user_contributed: "Los visitantes han notado",
    unknown: "",
  },
  he: {
    museum_official: "לפי המוזיאון",
    museum_label: "התווית במוזיאון מספרת לנו",
    curator_interview: "אוצר שיתף ש",
    academic_publication: "היסטוריונים של אמנות תיעדו",
    exhibition_catalog: "קטלוג התערוכה מציין",
    artist_statement: "האמן עצמו אמר",
    reputable_media: "כפי שדווח",
    encyclopedia: "הרשומות ההיסטוריות מראות",
    public_api: "רשומות המוזיאון מציינות",
    general_knowledge: "",
    ai_inference: "דרך אחת לראות זאת היא",
    user_contributed: "מבקרים ציינו",
    unknown: "",
  },
  fr: {
    museum_official: "Selon le musée",
    museum_label: "Le cartel nous dit",
    curator_interview: "Un conservateur a partagé que",
    academic_publication: "Les historiens de l'art ont documenté",
    exhibition_catalog: "Le catalogue d'exposition note",
    artist_statement: "L'artiste lui-même a dit",
    reputable_media: "Comme rapporté",
    encyclopedia: "Les archives historiques montrent",
    public_api: "Les registres du musée indiquent",
    general_knowledge: "",
    ai_inference: "Une façon de voir ceci est",
    user_contributed: "Les visiteurs ont noté",
    unknown: "",
  },
  de: {
    museum_official: "Laut dem Museum",
    museum_label: "Das Museumslabel sagt uns",
    curator_interview: "Ein Kurator teilte mit, dass",
    academic_publication: "Kunsthistoriker haben dokumentiert",
    exhibition_catalog: "Der Ausstellungskatalog vermerkt",
    artist_statement: "Der Künstler selbst sagte",
    reputable_media: "Wie berichtet",
    encyclopedia: "Historische Aufzeichnungen zeigen",
    public_api: "Museumsaufzeichnungen zeigen",
    general_knowledge: "",
    ai_inference: "Eine Betrachtungsweise ist",
    user_contributed: "Besucher haben bemerkt",
    unknown: "",
  },
  zh: {
    museum_official: "根据博物馆",
    museum_label: "博物馆标签告诉我们",
    curator_interview: "策展人分享说",
    academic_publication: "艺术史学家记录了",
    exhibition_catalog: "展览目录指出",
    artist_statement: "艺术家本人说",
    reputable_media: "据报道",
    encyclopedia: "历史记录显示",
    public_api: "博物馆记录显示",
    general_knowledge: "",
    ai_inference: "一种看法是",
    user_contributed: "游客注意到",
    unknown: "",
  },
  ja: {
    museum_official: "美術館によると",
    museum_label: "美術館のラベルは教えてくれます",
    curator_interview: "キュレーターが共有したところ",
    academic_publication: "美術史家は記録しています",
    exhibition_catalog: "展覧会カタログは記しています",
    artist_statement: "アーティスト自身が言いました",
    reputable_media: "報道によると",
    encyclopedia: "歴史的記録は示しています",
    public_api: "美術館の記録は示しています",
    general_knowledge: "",
    ai_inference: "見方の一つとして",
    user_contributed: "訪問者は気づきました",
    unknown: "",
  },
  ar: {
    museum_official: "وفقاً للمتحف",
    museum_label: "يخبرنا ملصق المتحف",
    curator_interview: "شارك أمين المتحف أن",
    academic_publication: "وثق مؤرخو الفن",
    exhibition_catalog: "يشير كتالوج المعرض",
    artist_statement: "قال الفنان نفسه",
    reputable_media: "كما ذُكر",
    encyclopedia: "تُظهر السجلات التاريخية",
    public_api: "تشير سجلات المتحف",
    general_knowledge: "",
    ai_inference: "إحدى الطرق لرؤية هذا هي",
    user_contributed: "لاحظ الزوار",
    unknown: "",
  },
};

// =============================================================================
// LANGUAGE ADAPTER
// =============================================================================

export class ProvenanceLanguageAdapter {
  private language: SupportedLanguage = "en";
  
  setLanguage(language: SupportedLanguage): void {
    this.language = language;
  }
  
  /**
   * Get a hedging phrase for the confidence level
   */
  getHedgingPhrase(level: ConfidenceLevel): string {
    const phrases = HEDGING_PHRASES[level]?.[this.language] 
      || HEDGING_PHRASES[level]?.en 
      || [];
    
    if (phrases.length === 0) return "";
    
    return phrases[Math.floor(Math.random() * phrases.length)];
  }
  
  /**
   * Get a source mention phrase
   */
  getSourceMention(sourceType: SourceType): string {
    return SOURCE_PHRASES[this.language]?.[sourceType] 
      || SOURCE_PHRASES.en[sourceType] 
      || "";
  }
  
  /**
   * Wrap content with appropriate confidence language
   */
  wrapWithConfidence(
    content: string,
    provenance: ContentProvenance
  ): string {
    const { confidence, primarySource } = provenance;
    
    // Verified and high confidence: no modification
    if (confidence.level === "verified" || confidence.level === "high") {
      return content;
    }
    
    // Get hedging phrase
    const hedging = this.getHedgingPhrase(confidence.level);
    
    // For low confidence, optionally mention source
    if (confidence.level === "low" || confidence.level === "speculative") {
      const sourceMention = this.getSourceMention(primarySource.type);
      if (sourceMention && Math.random() > 0.5) {
        return `${sourceMention}, ${content.charAt(0).toLowerCase()}${content.slice(1)}`;
      }
    }
    
    // Add hedging
    if (hedging) {
      return `${hedging}, ${content.charAt(0).toLowerCase()}${content.slice(1)}`;
    }
    
    return content;
  }
  
  /**
   * Generate a disclosure about uncertainty
   */
  generateDisclosure(level: ConfidenceLevel): string | null {
    if (level === "verified" || level === "high" || level === "medium") {
      return null;
    }
    
    const disclosures: Record<SupportedLanguage, Record<ConfidenceLevel, string>> = {
      en: {
        verified: "",
        high: "",
        medium: "",
        low: "I should mention—some of this isn't fully documented.",
        speculative: "This is more interpretation than established fact.",
        uncertain: "I want to be honest: we don't really know this for sure.",
      },
      es: {
        verified: "",
        high: "",
        medium: "",
        low: "Debo mencionar—algo de esto no está completamente documentado.",
        speculative: "Esto es más interpretación que hecho establecido.",
        uncertain: "Quiero ser honesto: realmente no sabemos esto con certeza.",
      },
      he: {
        verified: "",
        high: "",
        medium: "",
        low: "צריך לציין—חלק מזה לא מתועד במלואו.",
        speculative: "זו יותר פרשנות מאשר עובדה מבוססת.",
        uncertain: "אני רוצה להיות כנה: אנחנו לא באמת יודעים את זה בוודאות.",
      },
      fr: {
        verified: "",
        high: "",
        medium: "",
        low: "Je dois mentionner—une partie n'est pas entièrement documentée.",
        speculative: "C'est plus une interprétation qu'un fait établi.",
        uncertain: "Je veux être honnête: nous ne savons pas vraiment avec certitude.",
      },
      de: {
        verified: "",
        high: "",
        medium: "",
        low: "Ich sollte erwähnen—einiges davon ist nicht vollständig dokumentiert.",
        speculative: "Dies ist eher Interpretation als etablierte Tatsache.",
        uncertain: "Ich möchte ehrlich sein: wir wissen das nicht wirklich sicher.",
      },
      zh: {
        verified: "",
        high: "",
        medium: "",
        low: "我应该提一下——有些内容没有完全记录。",
        speculative: "这更多是解释而非既定事实。",
        uncertain: "我想诚实地说：我们真的不确定这一点。",
      },
      ja: {
        verified: "",
        high: "",
        medium: "",
        low: "お伝えすべきですが—一部は完全に文書化されていません。",
        speculative: "これは確立された事実というより解釈です。",
        uncertain: "正直に言うと：確かなことはわかりません。",
      },
      ar: {
        verified: "",
        high: "",
        medium: "",
        low: "يجب أن أذكر—بعض هذا غير موثق بالكامل.",
        speculative: "هذا تفسير أكثر منه حقيقة ثابتة.",
        uncertain: "أريد أن أكون صادقاً: لا نعرف هذا على وجه اليقين.",
      },
    };
    
    return disclosures[this.language]?.[level] || disclosures.en[level] || null;
  }
}

// =============================================================================
// SINGLETON
// =============================================================================

let adapter: ProvenanceLanguageAdapter | null = null;

export function getProvenanceLanguageAdapter(): ProvenanceLanguageAdapter {
  if (!adapter) {
    adapter = new ProvenanceLanguageAdapter();
  }
  return adapter;
}
