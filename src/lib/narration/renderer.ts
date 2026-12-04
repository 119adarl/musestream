/**
 * =============================================================================
 * NARRATION RENDERER - Adapts content to each language
 * =============================================================================
 * 
 * Key principle: ADAPT, don't translate literally.
 * 
 * Preserves:
 * - Emotional intent
 * - Pacing and pauses
 * - Guide personality
 * 
 * Adapts:
 * - Sentence structure (per language norms)
 * - Cultural references
 * - Formality level
 */

import type {
  SupportedLanguage,
  NarrationScript,
  NarrationBeat,
  RenderedNarration,
  INarrationRenderer,
  RenderOptions,
  ValidationResult,
  PronunciationRule,
  EmotionMarker,
  PacingMarker,
  BeatType,
  PersonalityTrait,
  LANGUAGE_CONFIGS,
} from "./types";
import { getPronunciationManager } from "./pronunciation";

// =============================================================================
// PACING TO SSML
// =============================================================================

const PACING_SSML: Record<PacingMarker, { before: string; after: string; rate: string }> = {
  quick: { before: "", after: "", rate: "105%" },
  normal: { before: "", after: "", rate: "100%" },
  measured: { before: "", after: "", rate: "95%" },
  slow: { before: "", after: "", rate: "85%" },
  pause_before: { before: '<break time="800ms"/>', after: "", rate: "100%" },
  pause_after: { before: "", after: '<break time="800ms"/>', rate: "100%" },
  dramatic_pause: { before: '<break time="1200ms"/>', after: '<break time="600ms"/>', rate: "90%" },
};

// =============================================================================
// EMOTION TO SSML PROSODY
// =============================================================================

const EMOTION_PROSODY: Record<EmotionMarker, { pitch: string; rate: string; volume: string }> = {
  wonder: { pitch: "+5%", rate: "95%", volume: "medium" },
  curiosity: { pitch: "+3%", rate: "102%", volume: "medium" },
  warmth: { pitch: "0%", rate: "95%", volume: "soft" },
  contemplation: { pitch: "-2%", rate: "90%", volume: "soft" },
  excitement: { pitch: "+8%", rate: "108%", volume: "loud" },
  reverence: { pitch: "-5%", rate: "85%", volume: "soft" },
  playfulness: { pitch: "+5%", rate: "105%", volume: "medium" },
  intimacy: { pitch: "-3%", rate: "90%", volume: "x-soft" },
  tension: { pitch: "+2%", rate: "98%", volume: "medium" },
  peace: { pitch: "-5%", rate: "85%", volume: "soft" },
};

// =============================================================================
// BEAT TYPE TEMPLATES (per language)
// =============================================================================

/**
 * Sentence starters and patterns for each beat type, per language.
 * These help maintain consistent guide personality across languages.
 */
const BEAT_PATTERNS: Record<BeatType, Record<SupportedLanguage, string[]>> = {
  hook: {
    en: ["Imagine...", "Picture this:", "What if I told you...", "Here's something curious:"],
    es: ["Imagina...", "Piensa en esto:", "¿Y si te dijera que...", "Algo curioso:"],
    he: ["דמיין לעצמך...", "חשוב על זה:", "מה אם הייתי אומר לך ש...", "הנה משהו מעניין:"],
    fr: ["Imaginez...", "Pensez à ceci:", "Et si je vous disais...", "Voici quelque chose de curieux:"],
    de: ["Stellen Sie sich vor...", "Denken Sie daran:", "Was wäre, wenn ich Ihnen sage...", "Etwas Interessantes:"],
    zh: ["想象一下...", "想想这个:", "如果我告诉你...", "有件有趣的事:"],
    ja: ["想像してください...", "こう考えてみてください:", "もし私が言うとしたら...", "興味深いことがあります:"],
    ar: ["تخيل...", "فكر في هذا:", "ماذا لو قلت لك...", "شيء مثير للاهتمام:"],
  },
  observation: {
    en: ["Notice how...", "Look at...", "See the way...", "Pay attention to..."],
    es: ["Fíjate cómo...", "Mira...", "Observa cómo...", "Presta atención a..."],
    he: ["שים לב איך...", "הסתכל על...", "ראה איך...", "שים לב ל..."],
    fr: ["Remarquez comment...", "Regardez...", "Voyez comme...", "Notez..."],
    de: ["Beachten Sie, wie...", "Schauen Sie...", "Sehen Sie, wie...", "Achten Sie auf..."],
    zh: ["注意看...", "看这里...", "看看这种方式...", "留意..."],
    ja: ["ご覧ください...", "見てください...", "この様子を...", "注目してください..."],
    ar: ["لاحظ كيف...", "انظر إلى...", "لاحظ الطريقة...", "انتبه إلى..."],
  },
  insight: {
    en: ["What this really shows is...", "The deeper meaning here...", "This reveals..."],
    es: ["Lo que realmente muestra es...", "El significado profundo aquí...", "Esto revela..."],
    he: ["מה שזה באמת מראה...", "המשמעות העמוקה כאן...", "זה מגלה..."],
    fr: ["Ce que cela montre vraiment...", "Le sens profond ici...", "Cela révèle..."],
    de: ["Was dies wirklich zeigt...", "Die tiefere Bedeutung hier...", "Dies offenbart..."],
    zh: ["这真正展示的是...", "这里更深的含义...", "这揭示了..."],
    ja: ["これが本当に示しているのは...", "ここにある深い意味...", "これが明らかにするのは..."],
    ar: ["ما يظهره هذا حقًا...", "المعنى الأعمق هنا...", "هذا يكشف..."],
  },
  context: {
    en: ["At the time...", "In that era...", "The artist was...", "During this period..."],
    es: ["En esa época...", "En aquella era...", "El artista estaba...", "Durante este período..."],
    he: ["באותה תקופה...", "בעידן ההוא...", "האמן היה...", "במהלך תקופה זו..."],
    fr: ["À l'époque...", "Durant cette ère...", "L'artiste était...", "Pendant cette période..."],
    de: ["Zu jener Zeit...", "In dieser Ära...", "Der Künstler war...", "Während dieser Zeit..."],
    zh: ["那时候...", "在那个时代...", "艺术家当时...", "在这个时期..."],
    ja: ["当時...", "その時代に...", "アーティストは...", "この時期に..."],
    ar: ["في ذلك الوقت...", "في تلك الحقبة...", "كان الفنان...", "خلال هذه الفترة..."],
  },
  connection: {
    en: ["This connects to...", "Remember what we saw earlier...", "Like the previous piece..."],
    es: ["Esto se conecta con...", "Recuerda lo que vimos antes...", "Como la pieza anterior..."],
    he: ["זה מתחבר ל...", "זכור את מה שראינו קודם...", "כמו היצירה הקודמת..."],
    fr: ["Ceci se connecte à...", "Souvenez-vous de ce que nous avons vu...", "Comme l'œuvre précédente..."],
    de: ["Dies verbindet sich mit...", "Erinnern Sie sich an das, was wir sahen...", "Wie das vorherige Werk..."],
    zh: ["这与...相连", "记得我们之前看到的...", "像前面的作品一样..."],
    ja: ["これは...につながります", "先ほど見たものを思い出してください...", "前の作品のように..."],
    ar: ["هذا يرتبط بـ...", "تذكر ما رأيناه سابقًا...", "مثل القطعة السابقة..."],
  },
  transition: {
    en: ["Now let's...", "Moving on...", "This brings us to...", "Next..."],
    es: ["Ahora vamos a...", "Continuando...", "Esto nos lleva a...", "A continuación..."],
    he: ["עכשיו בוא נ...", "ממשיכים...", "זה מביא אותנו ל...", "הבא..."],
    fr: ["Maintenant...", "Passons à...", "Cela nous amène à...", "Ensuite..."],
    de: ["Jetzt...", "Weiter geht's...", "Das bringt uns zu...", "Als nächstes..."],
    zh: ["现在让我们...", "继续...", "这带我们到...", "接下来..."],
    ja: ["それでは...", "続いて...", "これは私たちを...に導きます", "次に..."],
    ar: ["الآن دعنا...", "لننتقل...", "هذا يقودنا إلى...", "التالي..."],
  },
  invitation: {
    en: ["Take a moment to...", "I invite you to...", "Come closer and...", "Let yourself..."],
    es: ["Tómate un momento para...", "Te invito a...", "Acércate y...", "Permítete..."],
    he: ["קח רגע ל...", "אני מזמין אותך ל...", "התקרב ו...", "תן לעצמך..."],
    fr: ["Prenez un moment pour...", "Je vous invite à...", "Approchez-vous et...", "Laissez-vous..."],
    de: ["Nehmen Sie sich einen Moment...", "Ich lade Sie ein...", "Kommen Sie näher und...", "Erlauben Sie sich..."],
    zh: ["花一点时间...", "我邀请你...", "靠近看看...", "让自己..."],
    ja: ["少し時間をとって...", "ご一緒に...", "近づいて...", "自分自身に..."],
    ar: ["خذ لحظة...", "أدعوك إلى...", "اقترب و...", "اسمح لنفسك..."],
  },
  revelation: {
    en: ["Here's what most people miss:", "The secret is...", "What you're really seeing is..."],
    es: ["Lo que la mayoría pasa por alto:", "El secreto es...", "Lo que realmente estás viendo es..."],
    he: ["הנה מה שרוב האנשים מפספסים:", "הסוד הוא...", "מה שאתה באמת רואה זה..."],
    fr: ["Voici ce que la plupart manquent:", "Le secret est...", "Ce que vous voyez vraiment..."],
    de: ["Was die meisten übersehen:", "Das Geheimnis ist...", "Was Sie wirklich sehen ist..."],
    zh: ["大多数人错过的是:", "秘密是...", "你真正看到的是..."],
    ja: ["多くの人が見落とすのは:", "秘密は...", "本当に見ているのは..."],
    ar: ["ما يفوته معظم الناس:", "السر هو...", "ما تراه حقًا هو..."],
  },
  reflection: {
    en: ["Consider...", "Think about...", "Let that sink in.", ""],
    es: ["Considera...", "Piensa en...", "Deja que eso penetre.", ""],
    he: ["שקול...", "חשוב על...", "תן לזה לחלחל.", ""],
    fr: ["Considérez...", "Pensez à...", "Laissez cela résonner.", ""],
    de: ["Bedenken Sie...", "Denken Sie über...", "Lassen Sie das wirken.", ""],
    zh: ["想想...", "思考...", "让它沉淀一下。", ""],
    ja: ["考えてみてください...", "について考えて...", "それを受け止めてください。", ""],
    ar: ["فكر في...", "تأمل في...", "دع ذلك يستقر.", ""],
  },
  closing: {
    en: ["And so...", "What we've seen today...", "As we finish here..."],
    es: ["Y así...", "Lo que hemos visto hoy...", "Al terminar aquí..."],
    he: ["ולכן...", "מה שראינו היום...", "כשאנחנו מסיימים כאן..."],
    fr: ["Et ainsi...", "Ce que nous avons vu aujourd'hui...", "En terminant ici..."],
    de: ["Und so...", "Was wir heute gesehen haben...", "Zum Abschluss..."],
    zh: ["所以...", "我们今天所看到的...", "在我们结束时..."],
    ja: ["そして...", "今日見たこと...", "ここで終わるにあたり..."],
    ar: ["وهكذا...", "ما رأيناه اليوم...", "وننتهي هنا..."],
  },
};

// =============================================================================
// NARRATION RENDERER
// =============================================================================

export class NarrationRenderer implements INarrationRenderer {
  private pronunciationManager = getPronunciationManager();
  
  async render(
    script: NarrationScript,
    language: SupportedLanguage,
    options: RenderOptions = {}
  ): Promise<RenderedNarration> {
    const beatTexts: { beatId: string; text: string }[] = [];
    const ssmlParts: string[] = [];
    const plainTextParts: string[] = [];
    
    for (const beat of script.beats) {
      const { text, ssml } = this.renderBeat(beat, language, script.personalityTraits, options);
      beatTexts.push({ beatId: beat.id, text });
      ssmlParts.push(ssml);
      plainTextParts.push(text);
    }
    
    // Apply pronunciation rules
    let fullSSML = ssmlParts.join("");
    if (options.includePronunciationHints !== false) {
      fullSSML = this.pronunciationManager.applyToText(fullSSML, language);
    }
    
    // Wrap in speak tags
    const speakingRate = options.speakingRate || 1.0;
    fullSSML = `<speak><prosody rate="${Math.round(speakingRate * 100)}%">${fullSSML}</prosody></speak>`;
    
    // Calculate duration (rough: 150 words per minute, adjusted for language)
    const wordCount = plainTextParts.join(" ").split(/\s+/).length;
    const languageRateMultiplier = this.getLanguageRateMultiplier(language);
    const estimatedDurationSeconds = Math.ceil((wordCount / 2.5) * languageRateMultiplier);
    
    return {
      stopId: script.stopId,
      language,
      sourceVersion: script.version,
      plainText: plainTextParts.join(" "),
      ssml: fullSSML,
      estimatedDurationSeconds,
      beatTexts,
    };
  }
  
  private renderBeat(
    beat: NarrationBeat,
    language: SupportedLanguage,
    traits: PersonalityTrait[],
    options: RenderOptions
  ): { text: string; ssml: string } {
    // Get beat pattern for this language
    const patterns = BEAT_PATTERNS[beat.type]?.[language] || BEAT_PATTERNS[beat.type]?.en || [];
    const pattern = patterns[Math.floor(Math.random() * patterns.length)] || "";
    
    // Adapt the intent to the language
    const adaptedText = this.adaptIntent(beat.intent, language, beat.type, traits);
    
    // Combine pattern with adapted text
    const fullText = pattern ? `${pattern} ${adaptedText}` : adaptedText;
    
    // Get pacing SSML
    const pacing = PACING_SSML[beat.pacing];
    
    // Get emotion prosody
    const emotion = EMOTION_PROSODY[beat.emotion];
    
    // Build SSML
    const ssml = [
      pacing.before,
      `<prosody pitch="${emotion.pitch}" rate="${pacing.rate}" volume="${emotion.volume}">`,
      fullText,
      `</prosody>`,
      pacing.after,
    ].join("");
    
    return { text: fullText, ssml };
  }
  
  private adaptIntent(
    intent: string,
    language: SupportedLanguage,
    beatType: BeatType,
    traits: PersonalityTrait[]
  ): string {
    // For now, return the intent as-is
    // In production, this would call a translation/adaptation service
    // that preserves meaning while adapting to language norms
    
    // TODO: Integrate with LLM for cultural adaptation
    // The LLM would receive:
    // - The intent (what we want to say)
    // - The target language
    // - The beat type (context)
    // - The personality traits (how to say it)
    // And return a culturally-appropriate adaptation
    
    return intent;
  }
  
  private getLanguageRateMultiplier(language: SupportedLanguage): number {
    // Some languages take longer to say the same thing
    const multipliers: Record<SupportedLanguage, number> = {
      en: 1.0,
      es: 1.1,   // Spanish is ~10% longer
      he: 1.05,  // Hebrew slightly longer
      fr: 1.1,   // French ~10% longer
      de: 1.15,  // German ~15% longer
      zh: 0.8,   // Chinese more concise
      ja: 0.85,  // Japanese more concise
      ar: 1.1,   // Arabic ~10% longer
    };
    return multipliers[language] || 1.0;
  }
  
  getPronunciationRules(language: SupportedLanguage): PronunciationRule[] {
    return this.pronunciationManager.getRules(language);
  }
  
  addPronunciationRule(rule: PronunciationRule): void {
    this.pronunciationManager.addRule(rule);
  }
  
  validate(narration: RenderedNarration): ValidationResult {
    const issues: ValidationResult["issues"] = [];
    
    // Check minimum length
    if (narration.plainText.length < 50) {
      issues.push({
        severity: "error",
        message: "Narration too short (< 50 characters)",
      });
    }
    
    // Check for unrendered beats
    if (narration.beatTexts.some(b => !b.text || b.text.length < 5)) {
      issues.push({
        severity: "warning",
        message: "Some beats may not have rendered properly",
      });
    }
    
    // Check SSML structure
    if (!narration.ssml.startsWith("<speak>") || !narration.ssml.endsWith("</speak>")) {
      issues.push({
        severity: "error",
        message: "Invalid SSML structure",
      });
    }
    
    return {
      valid: issues.filter(i => i.severity === "error").length === 0,
      issues,
    };
  }
}

// =============================================================================
// SINGLETON
// =============================================================================

let rendererInstance: NarrationRenderer | null = null;

export function getNarrationRenderer(): NarrationRenderer {
  if (!rendererInstance) {
    rendererInstance = new NarrationRenderer();
  }
  return rendererInstance;
}
