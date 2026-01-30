/**
 * Hebrew Phonetics and Pronunciation Enhancement
 * Handles grapheme-to-phoneme mapping and text preprocessing for Hebrew TTS
 */

/**
 * Common Hebrew pronunciation corrections for TTS
 * Maps problematic letter combinations to phonetic hints
 */
const HEBREW_PRONUNCIATION_RULES: Array<{
  pattern: RegExp;
  replacement: string;
  description: string;
}> = [
  // Silent letters and vowel adjustments
  {
    pattern: /([אהעח])$/g,
    replacement: "$1ְ",
    description: "Add shva hint at end of guttural letters",
  },
  
  // Common word-final adjustments
  {
    pattern: /יי$/g,
    replacement: "יי",
    description: "Double yod at end",
  },
  
  // Museum-specific terms that need pronunciation help
  {
    pattern: /מוזיאון/g,
    replacement: "מו-זֵ-אוֹן",
    description: "Museum - mu-ze-on",
  },
  {
    pattern: /תערוכה/g,
    replacement: "תַּעֲרוּכָה",
    description: "Exhibition",
  },
  {
    pattern: /אמנות/g,
    replacement: "אָמָּנוּת",
    description: "Art",
  },
  {
    pattern: /פסל/g,
    replacement: "פֶּסֶל",
    description: "Sculpture",
  },
  {
    pattern: /ציור/g,
    replacement: "צִיּוּר",
    description: "Painting",
  },
  
  // Artist names and foreign words common in museums
  {
    pattern: /דה וינצ׳י|דה וינצי/g,
    replacement: "דָה וִינְצִ'י",
    description: "Da Vinci",
  },
  {
    pattern: /מיכאלאנג׳לו|מיכלאנג׳לו/g,
    replacement: "מִיכֵלְאַנְג'ֵלוֹ",
    description: "Michelangelo",
  },
  {
    pattern: /רמברנדט/g,
    replacement: "רֵמְבְּרַנְדְט",
    description: "Rembrandt",
  },
  {
    pattern: /מונה/g,
    replacement: "מוֹנֵה",
    description: "Monet",
  },
  {
    pattern: /ואן גוך/g,
    replacement: "וָאן גוֹךְ",
    description: "Van Gogh",
  },
  {
    pattern: /פיקאסו/g,
    replacement: "פִּיקַאסוֹ",
    description: "Picasso",
  },
];

/**
 * Natural pause markers for Hebrew text
 * These help TTS sound more natural by adding appropriate pauses
 */
const HEBREW_PAUSE_MARKERS = {
  // Long pause markers
  sentenceEnd: ".",
  exclamation: "!",
  question: "?",
  
  // Medium pause markers
  comma: ",",
  semicolon: ";",
  colon: ":",
  dash: "—",
  
  // Short pause markers
  conjunctions: ["ו", "או", "אבל", "אולם", "אך", "רק"],
};

/**
 * Hebrew number words for TTS (cardinal)
 */
const HEBREW_NUMBERS: Record<number, { male: string; female: string }> = {
  0: { male: "אֶפֶס", female: "אֶפֶס" },
  1: { male: "אֶחָד", female: "אַחַת" },
  2: { male: "שְׁנַיִם", female: "שְׁתַּיִם" },
  3: { male: "שְׁלֹשָׁה", female: "שָׁלֹשׁ" },
  4: { male: "אַרְבָּעָה", female: "אַרְבַּע" },
  5: { male: "חֲמִשָּׁה", female: "חָמֵשׁ" },
  6: { male: "שִׁשָּׁה", female: "שֵׁשׁ" },
  7: { male: "שִׁבְעָה", female: "שֶׁבַע" },
  8: { male: "שְׁמוֹנָה", female: "שְׁמוֹנֶה" },
  9: { male: "תִּשְׁעָה", female: "תֵּשַׁע" },
  10: { male: "עֲשָׂרָה", female: "עֶשֶׂר" },
};

/**
 * Hebrew ordinal words
 */
const HEBREW_ORDINALS: Record<number, { male: string; female: string }> = {
  1: { male: "רִאשׁוֹן", female: "רִאשׁוֹנָה" },
  2: { male: "שֵׁנִי", female: "שְׁנִיָּה" },
  3: { male: "שְׁלִישִׁי", female: "שְׁלִישִׁית" },
  4: { male: "רְבִיעִי", female: "רְבִיעִית" },
  5: { male: "חֲמִישִׁי", female: "חֲמִישִׁית" },
  6: { male: "שִׁשִּׁי", female: "שִׁשִּׁית" },
  7: { male: "שְׁבִיעִי", female: "שְׁבִיעִית" },
  8: { male: "שְׁמִינִי", female: "שְׁמִינִית" },
  9: { male: "תְּשִׁיעִי", female: "תְּשִׁיעִית" },
  10: { male: "עֲשִׂירִי", female: "עֲשִׂירִית" },
};

/**
 * Preprocess Hebrew text for better TTS pronunciation
 * @param text - The Hebrew text to process
 * @returns Processed text with pronunciation hints
 */
export function preprocessHebrewText(text: string): string {
  let processed = text;
  
  // Apply pronunciation rules
  for (const rule of HEBREW_PRONUNCIATION_RULES) {
    processed = processed.replace(rule.pattern, rule.replacement);
  }
  
  return processed;
}

/**
 * Convert numbers to Hebrew words in text
 * @param text - Text containing numbers
 * @param useGenderFemale - Use feminine form of numbers
 * @returns Text with numbers converted to Hebrew words
 */
export function convertNumbersToHebrewWords(
  text: string, 
  useGenderFemale: boolean = true
): string {
  // Replace isolated numbers (not part of dates or years)
  return text.replace(/(?<!\d)\b(\d+)\b(?!\d)/g, (match, num) => {
    const n = parseInt(num, 10);
    if (n <= 10 && HEBREW_NUMBERS[n]) {
      return useGenderFemale ? HEBREW_NUMBERS[n].female : HEBREW_NUMBERS[n].male;
    }
    // Keep larger numbers as-is for now
    return match;
  });
}

/**
 * Add natural pauses to Hebrew text for more natural speech
 * Uses SSML-like markup that TTS providers can interpret
 * @param text - The Hebrew text
 * @returns Text with pause hints
 */
export function addHebrewPauses(text: string): string {
  // Add slight pauses after common conjunctions at sentence start
  let processed = text;
  
  // Add pause hints after sentence-starting words
  for (const conjunction of HEBREW_PAUSE_MARKERS.conjunctions) {
    // Only at start of phrases (after period, start of text)
    const pattern = new RegExp(`(^|[.!?]\\s+)(${conjunction})\\s`, "g");
    processed = processed.replace(pattern, `$1$2, `);
  }
  
  return processed;
}

/**
 * Prepare Hebrew text for TTS synthesis
 * Applies all preprocessing steps
 * @param text - Raw Hebrew text
 * @param options - Preprocessing options
 * @returns Fully processed text ready for TTS
 */
export function prepareHebrewForTTS(
  text: string,
  options: {
    addPronunciationHints?: boolean;
    convertNumbers?: boolean;
    addPauses?: boolean;
    useFeminineNumbers?: boolean;
  } = {}
): string {
  const {
    addPronunciationHints = true,
    convertNumbers = false,
    addPauses = true,
    useFeminineNumbers = true,
  } = options;
  
  let processed = text;
  
  if (addPronunciationHints) {
    processed = preprocessHebrewText(processed);
  }
  
  if (convertNumbers) {
    processed = convertNumbersToHebrewWords(processed, useFeminineNumbers);
  }
  
  if (addPauses) {
    processed = addHebrewPauses(processed);
  }
  
  return processed;
}

/**
 * Detect if text is primarily Hebrew
 * @param text - Text to analyze
 * @returns true if primarily Hebrew
 */
export function isHebrewText(text: string): boolean {
  const hebrewPattern = /[\u0590-\u05FF]/g;
  const hebrewChars = (text.match(hebrewPattern) || []).length;
  const totalLetters = text.replace(/[^a-zA-Z\u0590-\u05FF]/g, "").length;
  
  return totalLetters > 0 && hebrewChars / totalLetters > 0.5;
}

/**
 * Get Hebrew ordinal word
 * @param num - Number to convert
 * @param feminine - Use feminine form
 * @returns Hebrew ordinal word
 */
export function getHebrewOrdinal(num: number, feminine: boolean = true): string {
  if (HEBREW_ORDINALS[num]) {
    return feminine ? HEBREW_ORDINALS[num].female : HEBREW_ORDINALS[num].male;
  }
  return num.toString();
}
