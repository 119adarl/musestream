/**
 * =============================================================================
 * PRONUNCIATION RULES - Per-language pronunciation handling
 * =============================================================================
 * 
 * Ensures proper pronunciation of:
 * - Artist names (Monet, Van Gogh, Caravaggio)
 * - Museum names (Louvre, Uffizi, Hermitage)
 * - Artwork titles (especially non-English)
 * - Places and historical terms
 */

import type { Language } from "../i18n/languages";
import type { SupportedLanguage, PronunciationRule } from "./types";

// =============================================================================
// CORE PRONUNCIATION RULES
// =============================================================================

/**
 * Base pronunciation rules that apply across languages
 */
const BASE_RULES: Omit<PronunciationRule, "language">[] = [
  // Artists - French
  { match: "Monet", matchType: "exact", pronunciation: "moh-NAY", category: "artist" },
  { match: "Manet", matchType: "exact", pronunciation: "mah-NAY", category: "artist" },
  { match: "Renoir", matchType: "exact", pronunciation: "ren-WAHR", category: "artist" },
  { match: "Cézanne", matchType: "exact", pronunciation: "say-ZAHN", category: "artist" },
  { match: "Degas", matchType: "exact", pronunciation: "day-GAH", category: "artist" },
  { match: "Seurat", matchType: "exact", pronunciation: "suh-RAH", category: "artist" },
  { match: "Gauguin", matchType: "exact", pronunciation: "go-GAN", category: "artist" },
  { match: "Rodin", matchType: "exact", pronunciation: "roh-DAN", category: "artist" },
  
  // Artists - Dutch/Flemish
  { match: "Van Gogh", matchType: "exact", pronunciation: "van-GOH", category: "artist" },
  { match: "Vermeer", matchType: "exact", pronunciation: "ver-MEER", category: "artist" },
  { match: "Rembrandt", matchType: "exact", pronunciation: "REM-brant", category: "artist" },
  { match: "Bosch", matchType: "exact", pronunciation: "BOSH", category: "artist" },
  { match: "Bruegel", matchType: "exact", pronunciation: "BROY-gul", category: "artist" },
  
  // Artists - Italian
  { match: "Caravaggio", matchType: "exact", pronunciation: "kah-rah-VAH-joh", category: "artist" },
  { match: "Botticelli", matchType: "exact", pronunciation: "boh-tee-CHEL-lee", category: "artist" },
  { match: "Michelangelo", matchType: "exact", pronunciation: "mee-kel-AN-jel-oh", category: "artist" },
  { match: "Leonardo", matchType: "exact", pronunciation: "lay-oh-NAR-doh", category: "artist" },
  { match: "Raphael", matchType: "exact", pronunciation: "RAF-ay-el", category: "artist" },
  { match: "Titian", matchType: "exact", pronunciation: "TISH-un", category: "artist" },
  { match: "Tintoretto", matchType: "exact", pronunciation: "tin-toh-RET-oh", category: "artist" },
  
  // Artists - Spanish
  { match: "Velázquez", matchType: "exact", pronunciation: "veh-LAHTH-keth", category: "artist" },
  { match: "Goya", matchType: "exact", pronunciation: "GOY-ah", category: "artist" },
  { match: "Picasso", matchType: "exact", pronunciation: "pee-KAH-soh", category: "artist" },
  { match: "Dalí", matchType: "exact", pronunciation: "dah-LEE", category: "artist" },
  { match: "Miró", matchType: "exact", pronunciation: "mee-ROH", category: "artist" },
  
  // Artists - Other
  { match: "Klimt", matchType: "exact", pronunciation: "KLIMT", category: "artist" },
  { match: "Kandinsky", matchType: "exact", pronunciation: "kan-DIN-skee", category: "artist" },
  { match: "Munch", matchType: "exact", pronunciation: "MOONK", category: "artist" },
  { match: "Hokusai", matchType: "exact", pronunciation: "HOH-koo-sigh", category: "artist" },
  
  // Museums
  { match: "Louvre", matchType: "exact", pronunciation: "LOOV-ruh", category: "museum" },
  { match: "Uffizi", matchType: "exact", pronunciation: "oo-FEE-tsee", category: "museum" },
  { match: "Hermitage", matchType: "exact", pronunciation: "AIR-mih-tahzh", category: "museum" },
  { match: "Prado", matchType: "exact", pronunciation: "PRAH-doh", category: "museum" },
  { match: "Rijksmuseum", matchType: "exact", pronunciation: "RIKES-moo-zay-um", category: "museum" },
  { match: "Musée d'Orsay", matchType: "exact", pronunciation: "moo-ZAY dor-SAY", category: "museum" },
  { match: "Guggenheim", matchType: "exact", pronunciation: "GOO-gen-hime", category: "museum" },
  
  // Art terms
  { match: "chiaroscuro", matchType: "exact", pronunciation: "kee-ar-oh-SKOO-roh", category: "term" },
  { match: "sfumato", matchType: "exact", pronunciation: "sfoo-MAH-toh", category: "term" },
  { match: "trompe l'oeil", matchType: "exact", pronunciation: "tromp LOY", category: "term" },
  { match: "en plein air", matchType: "exact", pronunciation: "on PLAYN AIR", category: "term" },
  { match: "impasto", matchType: "exact", pronunciation: "im-PAH-stoh", category: "term" },
];

// =============================================================================
// LANGUAGE-SPECIFIC OVERRIDES
// =============================================================================

/**
 * Spanish speakers may pronounce these differently
 */
const SPANISH_OVERRIDES: Partial<Record<string, string>> = {
  "Velázquez": "beh-LAHTH-keth", // More natural in Spanish
  "Goya": "GO-ya",
  "Picasso": "pee-KAH-so",
  "Dalí": "da-LEE",
};

/**
 * Hebrew speakers may need different phonetic guides
 */
const HEBREW_OVERRIDES: Partial<Record<string, string>> = {
  "Van Gogh": "ואן גוך",
  "Monet": "מונה",
  "Picasso": "פיקאסו",
};

/**
 * French speakers already know French pronunciations
 */
const FRENCH_NATURAL: string[] = [
  "Monet", "Manet", "Renoir", "Cézanne", "Degas", "Seurat", 
  "Gauguin", "Rodin", "Louvre", "Musée d'Orsay"
];

// =============================================================================
// PRONUNCIATION MANAGER
// =============================================================================

export class PronunciationManager {
  private rules: Map<SupportedLanguage, PronunciationRule[]> = new Map();
  private customRules: PronunciationRule[] = [];
  
  constructor() {
    this.initializeRules();
  }
  
  private initializeRules(): void {
    const languages: SupportedLanguage[] = ["en", "es", "he", "fr", "de", "zh", "ja", "ar"];
    
    for (const lang of languages) {
      const langRules: PronunciationRule[] = [];
      
      for (const baseRule of BASE_RULES) {
        // Check for language-specific overrides
        let pronunciation = baseRule.pronunciation;
        
        if (lang === "es" && SPANISH_OVERRIDES[baseRule.match]) {
          pronunciation = SPANISH_OVERRIDES[baseRule.match]!;
        } else if (lang === "he" && HEBREW_OVERRIDES[baseRule.match]) {
          pronunciation = HEBREW_OVERRIDES[baseRule.match]!;
        } else if (lang === "fr" && FRENCH_NATURAL.includes(baseRule.match)) {
          // Skip pronunciation hint - native speakers know this
          continue;
        }
        
        langRules.push({
          ...baseRule,
          language: lang,
          pronunciation,
        });
      }
      
      this.rules.set(lang, langRules);
    }
  }
  
  /**
   * Get all pronunciation rules for a language
   */
  getRules(language: SupportedLanguage): PronunciationRule[] {
    const baseRules = this.rules.get(language) || [];
    const customForLang = this.customRules.filter(r => r.language === language);
    return [...baseRules, ...customForLang];
  }
  
  /**
   * Add a custom pronunciation rule
   */
  addRule(rule: PronunciationRule): void {
    this.customRules.push(rule);
  }
  
  /**
   * Apply pronunciation rules to text, returning SSML
   */
  applyToText(text: string, language: SupportedLanguage): string {
    const rules = this.getRules(language);
    let result = text;
    
    for (const rule of rules) {
      const regex = this.getRegex(rule);
      if (regex.test(result)) {
        // Wrap in SSML phoneme or say-as
        const replacement = rule.ssmlPhoneme 
          ? rule.ssmlPhoneme 
          : `<phoneme alphabet="ipa" ph="${this.toIPA(rule.pronunciation)}">${rule.match}</phoneme>`;
        
        // Only replace if not already wrapped in SSML
        if (!result.includes(`<phoneme`) || !result.includes(rule.match)) {
          result = result.replace(regex, replacement);
        }
      }
    }
    
    return result;
  }
  
  /**
   * Get regex for matching rule
   */
  private getRegex(rule: PronunciationRule): RegExp {
    switch (rule.matchType) {
      case "exact":
        return new RegExp(`\\b${this.escapeRegex(rule.match)}\\b`, "gi");
      case "prefix":
        return new RegExp(`\\b${this.escapeRegex(rule.match)}`, "gi");
      case "suffix":
        return new RegExp(`${this.escapeRegex(rule.match)}\\b`, "gi");
      case "contains":
        return new RegExp(this.escapeRegex(rule.match), "gi");
      case "regex":
        return new RegExp(rule.match, "gi");
      default:
        return new RegExp(`\\b${this.escapeRegex(rule.match)}\\b`, "gi");
    }
  }
  
  /**
   * Escape special regex characters
   */
  private escapeRegex(str: string): string {
    return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }
  
  /**
   * Convert simple phonetic to IPA (simplified)
   */
  private toIPA(phonetic: string): string {
    // This is a simplified mapping - in production, use proper IPA
    return phonetic
      .replace(/oh/g, "oʊ")
      .replace(/ah/g, "ɑ")
      .replace(/ay/g, "eɪ")
      .replace(/ee/g, "i")
      .replace(/oo/g, "u")
      .toLowerCase();
  }
}

// =============================================================================
// SINGLETON
// =============================================================================

let pronunciationManager: PronunciationManager | null = null;

export function getPronunciationManager(): PronunciationManager {
  if (!pronunciationManager) {
    pronunciationManager = new PronunciationManager();
  }
  return pronunciationManager;
}
