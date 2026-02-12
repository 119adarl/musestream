/**
 * =============================================================================
 * BIDI & TYPOGRAPHY — RTL/LTR robustness and font fallback quality
 * =============================================================================
 *
 * Museum visitors use MuseStream in Hebrew, Arabic (RTL) and a growing set
 * of LTR languages with non-Latin scripts (Japanese, Chinese, Korean,
 * Hindi, Russian, Greek, Thai).
 *
 * This module ensures:
 *   1. RTL layout mirrors correctly (not just text direction)
 *   2. BiDi mixed content (dates, numbers, brand names in RTL text) is correct
 *   3. Font fallback chains provide beautiful typography in every script
 *   4. Text expansion/contraction doesn't break layouts
 *   5. Line breaking, hyphenation, and word spacing are locale-appropriate
 *
 * =============================================================================
 */

// =============================================================================
// TYPES
// =============================================================================

export type ScriptType = "latin" | "arabic" | "hebrew" | "cjk" | "devanagari" | "hangul" | "cyrillic" | "thai" | "greek";
export type TextDirection = "ltr" | "rtl";

export interface BiDiRule {
  id: string;
  name: string;
  description: string;
  /** Elements/contexts this applies to */
  appliesTo: string[];
  /** CSS properties to set */
  cssProperties: Record<string, string>;
  /** Verification method */
  verification: string;
}

export interface FontFallbackChain {
  /** Script system */
  script: ScriptType;
  /** Primary font family (Google Fonts or system) */
  primary: string;
  /** Fallback chain */
  fallbacks: string[];
  /** CSS font-family declaration */
  cssFontFamily: string;
  /** Whether font requires preload */
  preload: boolean;
  /** Subset to load (reduces font file size) */
  unicodeRange?: string;
  /** Size-adjust value to minimize CLS when fallback font loads */
  sizeAdjust?: number;
  /** Line height that works for this script */
  lineHeight: number;
  /** Letter spacing adjustment */
  letterSpacing: string;
}

export interface TextExpansionRule {
  locale: string;
  /** Expansion relative to English (1.0 = same length) */
  expansionFactor: number;
  /** Maximum container overflow before truncation */
  maxOverflowPct: number;
  /** Strategy when text overflows */
  overflowStrategy: "wrap" | "truncate" | "shrink_font" | "tooltip";
  /** Example: how "Start Tour" looks in this locale */
  exampleButton: { english: string; localized: string; charDiff: number };
}

export interface RTLMirrorRule {
  id: string;
  /** CSS property that must be mirrored */
  property: string;
  /** LTR value */
  ltrValue: string;
  /** RTL value */
  rtlValue: string;
  /** Description */
  note: string;
}

export interface BiDiTestCase {
  id: string;
  name: string;
  description: string;
  /** Input text with mixed direction */
  input: string;
  /** Expected rendered order */
  expectedOrder: string;
  /** Unicode markers needed */
  markers: string[];
}

// =============================================================================
// BIDI LAYOUT RULES
// =============================================================================

export const BIDI_RULES: BiDiRule[] = [
  {
    id: "html_dir",
    name: "HTML dir attribute",
    description: "Set dir='rtl' on <html> for RTL locales. This triggers CSS logical properties and browser BiDi algorithm.",
    appliesTo: ["html"],
    cssProperties: { direction: "rtl" },
    verification: "Check document.dir matches locale direction",
  },
  {
    id: "logical_properties",
    name: "Use CSS Logical Properties",
    description: "Replace physical properties (left/right) with logical ones (inline-start/inline-end) for automatic RTL mirroring.",
    appliesTo: ["all layout elements"],
    cssProperties: {
      "margin-inline-start": "replaces margin-left",
      "margin-inline-end": "replaces margin-right",
      "padding-inline-start": "replaces padding-left",
      "padding-inline-end": "replaces padding-right",
      "inset-inline-start": "replaces left",
      "inset-inline-end": "replaces right",
      "border-inline-start": "replaces border-left",
      "text-align": "start (not left)",
    },
    verification: "Search codebase for margin-left/right, padding-left/right, left:/right: and replace with logical equivalents",
  },
  {
    id: "flexbox_direction",
    name: "Flexbox auto-mirrors with dir",
    description: "flex-direction: row automatically reverses in RTL when dir='rtl' is set on ancestor. Do NOT manually reverse.",
    appliesTo: ["flex containers"],
    cssProperties: { "flex-direction": "row (auto-reverses with dir)" },
    verification: "Verify nav bar, audio controls, and stop pagination reverse correctly in RTL",
  },
  {
    id: "icon_mirroring",
    name: "Mirror directional icons",
    description: "Icons that indicate direction (arrows, chevrons, progress bars) must mirror in RTL. Non-directional icons (play, pause, volume) must NOT mirror.",
    appliesTo: ["svg icons", "icon components"],
    cssProperties: { transform: "scaleX(-1) for directional icons only" },
    verification: "Audit all icons: back arrow mirrors, play button does NOT mirror, progress bar fills RTL",
  },
  {
    id: "bidi_isolation",
    name: "Isolate embedded opposite-direction text",
    description: "Use <bdi> or unicode isolates (U+2066/U+2069) for user-generated content, names, and numbers embedded in RTL text.",
    appliesTo: ["user-generated content", "names", "numbers", "dates"],
    cssProperties: { "unicode-bidi": "isolate" },
    verification: "Verify dates, numbers, and English proper nouns display correctly within Hebrew/Arabic text",
  },
  {
    id: "text_alignment",
    name: "Text alignment follows direction",
    description: "Use text-align: start (not left). Body text should be start-aligned, headings can be start or center.",
    appliesTo: ["all text elements"],
    cssProperties: { "text-align": "start" },
    verification: "All text aligns to the start edge in both LTR and RTL",
  },
];

// =============================================================================
// RTL MIRROR RULES (Physical → Logical mapping)
// =============================================================================

export const RTL_MIRROR_RULES: RTLMirrorRule[] = [
  { id: "margin_left", property: "margin-left", ltrValue: "16px", rtlValue: "margin-inline-start: 16px", note: "Use logical property" },
  { id: "margin_right", property: "margin-right", ltrValue: "16px", rtlValue: "margin-inline-end: 16px", note: "Use logical property" },
  { id: "padding_left", property: "padding-left", ltrValue: "16px", rtlValue: "padding-inline-start: 16px", note: "Use logical property" },
  { id: "padding_right", property: "padding-right", ltrValue: "16px", rtlValue: "padding-inline-end: 16px", note: "Use logical property" },
  { id: "text_align_left", property: "text-align: left", ltrValue: "left", rtlValue: "text-align: start", note: "Use 'start' keyword" },
  { id: "text_align_right", property: "text-align: right", ltrValue: "right", rtlValue: "text-align: end", note: "Use 'end' keyword" },
  { id: "float_left", property: "float: left", ltrValue: "left", rtlValue: "float: inline-start", note: "Use logical float" },
  { id: "border_radius", property: "border-radius (asymmetric)", ltrValue: "8px 0 0 8px", rtlValue: "border-start-start-radius etc.", note: "Use logical border-radius" },
  { id: "left_position", property: "left", ltrValue: "0", rtlValue: "inset-inline-start: 0", note: "Use logical inset" },
  { id: "right_position", property: "right", ltrValue: "0", rtlValue: "inset-inline-end: 0", note: "Use logical inset" },
  { id: "back_arrow", property: "transform (back arrow)", ltrValue: "rotate(0deg)", rtlValue: "scaleX(-1)", note: "Mirror directional icons" },
  { id: "progress_bar", property: "background gradient direction", ltrValue: "to right", rtlValue: "to left", note: "Progress fills from start" },
];

// =============================================================================
// FONT FALLBACK CHAINS
// =============================================================================

export const FONT_FALLBACK_CHAINS: FontFallbackChain[] = [
  {
    script: "latin",
    primary: "Inter",
    fallbacks: ["system-ui", "-apple-system", "Segoe UI", "Roboto", "sans-serif"],
    cssFontFamily: "'Inter', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
    preload: true,
    unicodeRange: "U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+2000-206F",
    sizeAdjust: 1.0,
    lineHeight: 1.5,
    letterSpacing: "normal",
  },
  {
    script: "arabic",
    primary: "Noto Sans Arabic",
    fallbacks: ["Tahoma", "Arial", "sans-serif"],
    cssFontFamily: "'Noto Sans Arabic', Tahoma, Arial, sans-serif",
    preload: true,
    unicodeRange: "U+0600-06FF, U+0750-077F, U+08A0-08FF, U+FB50-FDFF, U+FE70-FEFF",
    sizeAdjust: 1.05,
    lineHeight: 1.8,
    letterSpacing: "normal",
  },
  {
    script: "hebrew",
    primary: "Noto Sans Hebrew",
    fallbacks: ["Arial Hebrew", "David", "sans-serif"],
    cssFontFamily: "'Noto Sans Hebrew', 'Arial Hebrew', David, sans-serif",
    preload: true,
    unicodeRange: "U+0590-05FF, U+FB1D-FB4F",
    sizeAdjust: 1.0,
    lineHeight: 1.6,
    letterSpacing: "0.02em",
  },
  {
    script: "cjk",
    primary: "Noto Sans JP",
    fallbacks: ["Hiragino Sans", "Yu Gothic", "Meiryo", "MS PGothic", "sans-serif"],
    cssFontFamily: "'Noto Sans JP', 'Hiragino Sans', 'Yu Gothic', Meiryo, sans-serif",
    preload: false, // CJK fonts are large; load on demand
    sizeAdjust: 1.0,
    lineHeight: 1.7,
    letterSpacing: "0.05em",
  },
  {
    script: "devanagari",
    primary: "Noto Sans Devanagari",
    fallbacks: ["Mangal", "sans-serif"],
    cssFontFamily: "'Noto Sans Devanagari', Mangal, sans-serif",
    preload: false,
    unicodeRange: "U+0900-097F, U+A8E0-A8FF",
    sizeAdjust: 1.1,
    lineHeight: 1.8,
    letterSpacing: "normal",
  },
  {
    script: "hangul",
    primary: "Noto Sans KR",
    fallbacks: ["Malgun Gothic", "Apple SD Gothic Neo", "sans-serif"],
    cssFontFamily: "'Noto Sans KR', 'Malgun Gothic', 'Apple SD Gothic Neo', sans-serif",
    preload: false,
    sizeAdjust: 1.0,
    lineHeight: 1.7,
    letterSpacing: "normal",
  },
  {
    script: "cyrillic",
    primary: "Inter",
    fallbacks: ["system-ui", "Segoe UI", "Roboto", "sans-serif"],
    cssFontFamily: "'Inter', system-ui, 'Segoe UI', Roboto, sans-serif",
    preload: false,
    unicodeRange: "U+0400-04FF, U+0500-052F",
    sizeAdjust: 1.0,
    lineHeight: 1.5,
    letterSpacing: "normal",
  },
  {
    script: "thai",
    primary: "Noto Sans Thai",
    fallbacks: ["Tahoma", "sans-serif"],
    cssFontFamily: "'Noto Sans Thai', Tahoma, sans-serif",
    preload: false,
    unicodeRange: "U+0E00-0E7F",
    sizeAdjust: 1.05,
    lineHeight: 1.8,
    letterSpacing: "normal",
  },
  {
    script: "greek",
    primary: "Inter",
    fallbacks: ["system-ui", "Segoe UI", "sans-serif"],
    cssFontFamily: "'Inter', system-ui, 'Segoe UI', sans-serif",
    preload: false,
    unicodeRange: "U+0370-03FF",
    sizeAdjust: 1.0,
    lineHeight: 1.5,
    letterSpacing: "normal",
  },
];

// =============================================================================
// TEXT EXPANSION RULES
// =============================================================================

export const TEXT_EXPANSION_RULES: TextExpansionRule[] = [
  { locale: "en", expansionFactor: 1.0, maxOverflowPct: 0, overflowStrategy: "wrap", exampleButton: { english: "Start Tour", localized: "Start Tour", charDiff: 0 } },
  { locale: "es", expansionFactor: 1.15, maxOverflowPct: 20, overflowStrategy: "shrink_font", exampleButton: { english: "Start Tour", localized: "Iniciar Recorrido", charDiff: 8 } },
  { locale: "fr", expansionFactor: 1.20, maxOverflowPct: 25, overflowStrategy: "shrink_font", exampleButton: { english: "Start Tour", localized: "Commencer la Visite", charDiff: 9 } },
  { locale: "de", expansionFactor: 1.25, maxOverflowPct: 30, overflowStrategy: "shrink_font", exampleButton: { english: "Start Tour", localized: "Tour Starten", charDiff: 2 } },
  { locale: "he", expansionFactor: 0.85, maxOverflowPct: 0, overflowStrategy: "wrap", exampleButton: { english: "Start Tour", localized: "התחל סיור", charDiff: -1 } },
  { locale: "ar", expansionFactor: 0.90, maxOverflowPct: 0, overflowStrategy: "wrap", exampleButton: { english: "Start Tour", localized: "ابدأ الجولة", charDiff: 1 } },
  { locale: "ja", expansionFactor: 0.80, maxOverflowPct: 0, overflowStrategy: "wrap", exampleButton: { english: "Start Tour", localized: "ツアー開始", charDiff: -5 } },
  { locale: "zh", expansionFactor: 0.75, maxOverflowPct: 0, overflowStrategy: "wrap", exampleButton: { english: "Start Tour", localized: "开始导览", charDiff: -6 } },
  { locale: "ko", expansionFactor: 0.85, maxOverflowPct: 0, overflowStrategy: "wrap", exampleButton: { english: "Start Tour", localized: "투어 시작", charDiff: -5 } },
  { locale: "ru", expansionFactor: 1.10, maxOverflowPct: 15, overflowStrategy: "shrink_font", exampleButton: { english: "Start Tour", localized: "Начать тур", charDiff: 0 } },
  { locale: "it", expansionFactor: 1.15, maxOverflowPct: 20, overflowStrategy: "shrink_font", exampleButton: { english: "Start Tour", localized: "Inizia il Tour", charDiff: 4 } },
  { locale: "pt-BR", expansionFactor: 1.15, maxOverflowPct: 20, overflowStrategy: "shrink_font", exampleButton: { english: "Start Tour", localized: "Iniciar Passeio", charDiff: 5 } },
];

// =============================================================================
// BIDI TEST CASES
// =============================================================================

export const BIDI_TEST_CASES: BiDiTestCase[] = [
  {
    id: "rtl_date_embed",
    name: "Date embedded in RTL text (Hebrew)",
    description: "Dates should render LTR within RTL text",
    input: "נוצר בשנת 1889 על ידי ואן גוך",
    expectedOrder: "Van Gogh → 1889 → created (reading RTL, numbers stay LTR)",
    markers: ["U+200F (RLM)", "U+2066 (LRI)", "U+2069 (PDI)"],
  },
  {
    id: "rtl_brand_name",
    name: "Brand name (MuseStream) in Arabic text",
    description: "English brand names should remain LTR within RTL text",
    input: "مرحباً بكم في MuseStream",
    expectedOrder: "'MuseStream' appears LTR at logical end of RTL sentence",
    markers: ["U+2066 (LRI)", "U+2069 (PDI)"],
  },
  {
    id: "rtl_mixed_numbers",
    name: "Stop progress in RTL (3 of 12)",
    description: "Progress indicator '3 מתוך 12' must show numbers correctly",
    input: "תחנה 3 מתוך 12",
    expectedOrder: "'3' and '12' render as LTR numbers within RTL text",
    markers: ["U+200F (RLM)"],
  },
  {
    id: "rtl_url",
    name: "URL in RTL context",
    description: "URLs must remain LTR and not be broken by RTL algorithm",
    input: "בקרו באתר https://musestream.app לפרטים",
    expectedOrder: "URL is fully LTR, not reversed",
    markers: ["U+2066 (LRI)", "U+2069 (PDI)"],
  },
];

// =============================================================================
// FUNCTIONS
// =============================================================================

/** Get font fallback chain for a script */
export function getFontChain(script: ScriptType): FontFallbackChain | undefined {
  return FONT_FALLBACK_CHAINS.find((f) => f.script === script);
}

/** Get text expansion rule for a locale */
export function getExpansionRule(locale: string): TextExpansionRule | undefined {
  return TEXT_EXPANSION_RULES.find((r) => r.locale === locale);
}

/** Estimate expanded text length */
export function estimateExpandedLength(englishChars: number, locale: string): number {
  const rule = TEXT_EXPANSION_RULES.find((r) => r.locale === locale);
  return Math.ceil(englishChars * (rule?.expansionFactor ?? 1.0));
}

/** Check if a locale is RTL */
export function isRTL(locale: string): boolean {
  const rtlScripts: ScriptType[] = ["arabic", "hebrew"];
  const chain = FONT_FALLBACK_CHAINS.find((f) => rtlScripts.includes(f.script));
  // Direct locale check
  return ["he", "ar", "fa", "ur"].includes(locale.split("-")[0]);
}

/** Get CSS logical property mapping for a physical property */
export function getLogicalProperty(physicalProp: string): RTLMirrorRule | undefined {
  return RTL_MIRROR_RULES.find((r) => r.property.includes(physicalProp));
}

/** Get all fonts that should be preloaded */
export function getPreloadFonts(): FontFallbackChain[] {
  return FONT_FALLBACK_CHAINS.filter((f) => f.preload);
}

/** Generate CSS @font-face declarations for a set of scripts */
export function generateFontCSS(scripts: ScriptType[]): string {
  return scripts
    .map((script) => {
      const chain = FONT_FALLBACK_CHAINS.find((f) => f.script === script);
      if (!chain) return "";
      const rangeRule = chain.unicodeRange ? `  unicode-range: ${chain.unicodeRange};` : "";
      const adjustRule = chain.sizeAdjust ? `  size-adjust: ${chain.sizeAdjust * 100}%;` : "";
      return `/* ${script} */\n@font-face {\n  font-family: '${chain.primary}';\n  font-display: swap;\n${rangeRule}\n${adjustRule}\n}`;
    })
    .filter(Boolean)
    .join("\n\n");
}

/** Validate that BiDi markers are present in a string */
export function validateBiDiMarkers(text: string, locale: string): {
  valid: boolean;
  issues: string[];
} {
  if (!isRTL(locale)) return { valid: true, issues: [] };

  const issues: string[] = [];

  // Check for embedded LTR content (numbers, URLs, brand names) without isolation
  const hasNumbers = /\d{2,}/.test(text);
  const hasLatinWords = /[a-zA-Z]{3,}/.test(text);
  const hasURL = /https?:\/\//.test(text);

  const hasLRI = text.includes("\u2066"); // Left-to-Right Isolate
  const hasRLM = text.includes("\u200F"); // Right-to-Left Mark

  if (hasNumbers && !hasLRI && !hasRLM) {
    issues.push("Numbers found in RTL text without BiDi isolation markers");
  }
  if (hasLatinWords && !hasLRI) {
    issues.push("Latin text found in RTL text without Left-to-Right Isolate (U+2066)");
  }
  if (hasURL && !hasLRI) {
    issues.push("URL found in RTL text without Left-to-Right Isolate (U+2066)");
  }

  return { valid: issues.length === 0, issues };
}
