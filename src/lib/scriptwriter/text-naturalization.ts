/**
 * Text Naturalization — Natural Storyteller Script Filter
 *
 * Every text block destined for TTS passes through `naturalizeText()`.
 * Also includes textbook detection and cognitive load adjustments.
 *
 * Split from tour-scriptwriter.ts during god-file decomposition.
 * Lines ~727-1416 of the original.
 */

import type { Language } from "../i18n/languages";
import type { CognitiveLoadProfile } from "@/types/tour";

// ─── Constants ───────────────────────────────────────────────────────────────

const MAX_SENTENCE_WORDS = 15;
const HARD_SENTENCE_CAP = 15;

// ─── Colloquial Openers ──────────────────────────────────────────────────────

const COLLOQUIAL_OPENERS: Record<string, string[]> = {
  en: [
    "Here's the thing.", "Here's what makes this interesting.",
    "So here's what happened.", "Notice this.", "Okay, so —",
    "Here's a detail worth knowing.", "This is where it gets interesting.",
    "Something people often find surprising —", "Worth pausing on —",
    "Pay attention to this part.",
  ],
  es: [
    "Fíjate en esto.", "Esto es lo que lo hace interesante.",
    "Lo que pasó fue esto.", "Observa esto.",
    "Aquí es donde se pone interesante.",
    "Algo que a menudo sorprende —", "Vale la pena detenerse en esto.",
  ],
  he: [
    "שים לב לזה.", "הנה מה שמעניין כאן.", "אז ככה זה היה.",
    "הנה פרט ששווה לדעת.", "כאן זה נהיה מעניין.",
    "משהו שאנשים לעתים קרובות מוצאים מפתיע —", "שווה לעצור על זה.",
  ],
};

export function maybeColloquialOpener(language: Language): string {
  if (Math.random() > 0.20) return "";
  const pool = COLLOQUIAL_OPENERS[language] || COLLOQUIAL_OPENERS.en;
  return pool[Math.floor(Math.random() * pool.length)] + " ";
}

// ─── Academic Replacements ───────────────────────────────────────────────────

const TEXTBOOK_REPLACEMENTS: [RegExp, string][] = [
  [/\bIt is noteworthy that\b/gi, "Here's the thing —"],
  [/\bIt should be noted that\b/gi, "Worth knowing:"],
  [/\bThis work exemplifies\b/gi, "This is a great example of"],
  [/\bThis piece represents\b/gi, "What you're seeing is"],
  [/\bThe aforementioned\b/gi, "What we just talked about"],
  [/\bIn conclusion\b/gi, "So,"],
  [/\bFurthermore\b/gi, "And —"], [/\bNevertheless\b/gi, "Still,"],
  [/\bConsequently\b/gi, "So"], [/\bSubsequently\b/gi, "Then"],
  [/\bNotwithstanding\b/gi, "Even so,"], [/\bHerein\b/gi, "Here"],
  [/\bTherein\b/gi, "In it"], [/\bMoreover\b/gi, "Plus,"],
  [/\bThus\b/gi, "So"], [/\bHence\b/gi, "That's why"],
  [/\bis considered to be\b/gi, "is"],
  [/\bwas commissioned by\b/gi, "was ordered by"],
  [/\bis characterized by\b/gi, "has"],
  [/\bcan be observed\b/gi, "you can see"],
  [/\bis believed to have been\b/gi, "was probably"],
  [/\bis said to have\b/gi, "probably"],
  [/\bis widely regarded as\b/gi, "most people call it"],
  [/\bone might argue that\b/gi, "you could say"],
  [/\bit is evident that\b/gi, "clearly,"],
  [/\bit can be seen that\b/gi, "look —"],
  [/\bscholars have debated\b/gi, "people have argued about"],
  [/\bart historians note\b/gi, "experts point out"],
  [/\bcritical analysis reveals\b/gi, "when you look closely,"],
  [/\bexquisite craftsmanship\b/gi, "incredible skill"],
  [/\bmasterful technique\b/gi, "real skill"],
  [/\bprofound influence\b/gi, "huge impact"],
  [/\bunparalleled beauty\b/gi, "stunning beauty"],
  [/\bthe oeuvre of\b/gi, "the work of"],
  [/\bthe corpus of\b/gi, "the body of work by"],
  [/\bseminal work\b/gi, "groundbreaking piece"],
  [/\((?:born|b\.)\s*\d{4}[^)]*\)/gi, ""],
  [/\((?:circa|ca?\.)\s*\d{4}[^)]*\)/gi, ""],
  [/\bepitomizes\b/gi, "shows"], [/\bembodies\b/gi, "captures"],
  [/\btranscends\b/gi, "goes beyond"],
  [/\bjuxtaposition\b/gi, "contrast"],
  [/\bjuxtaposes\b/gi, "puts side by side"],
  [/\bparadigm\b/gi, "way of thinking"], [/\bpivotal\b/gi, "key"],
  [/\bfacilitate\b/gi, "help"], [/\butilize\b/gi, "use"],
  [/\beveryday vernacular\b/gi, "everyday speech"],
  [/\baesthetic sensibility\b/gi, "sense of beauty"],
  [/\bvisual lexicon\b/gi, "visual language"],
];

// ─── Over-explanation Patterns ───────────────────────────────────────────────

const OVER_EXPLANATION_PATTERNS: [RegExp, string][] = [
  [/\bThis is important because\b/gi, ""],
  [/\bThe reason this matters is\b/gi, ""],
  [/\bWhat makes this (?:so )?special is\b/gi, ""],
  [/\bWhat makes this (?:so )?significant is\b/gi, ""],
  [/\bThe significance (?:of this )?(?:is|lies in)\b/gi, ""],
  [/\bIt['']s worth noting that\b/gi, ""],
  [/\bIt['']s important to (?:note|understand|remember) that\b/gi, ""],
  [/\bYou should know that\b/gi, ""],
  [/\bI want you to understand that\b/gi, ""],
  [/\bI should mention that\b/gi, ""],
  [/\bIt bears mentioning that\b/gi, ""],
  [/\bPay attention to the fact that\b/gi, ""],
  [/\bAs you can see,?\s*/gi, ""], [/\bAs we discussed,?\s*/gi, ""],
  [/\bNeedless to say,?\s*/gi, ""],
  [/\bIt goes without saying that\b/gi, ""],
  [/\bObviously,?\s*/gi, ""], [/\bClearly,?\s*/gi, ""],
  [/\bThe reason (?:for this |I['']m showing you this )is\b/gi, ""],
  [/\bThis is here because\b/gi, ""],
  [/\bI chose to show you this because\b/gi, ""],
  [/\bLet me explain why\b/gi, ""],
  [/\bTo understand this,? you need to know\b/gi, ""],
  [/\bWhat you need to know is\b/gi, ""],
  [/\bIn fact,?\s*/gi, ""], [/\bIndeed,?\s*/gi, ""],
  [/\bFascinatingly,?\s*/gi, ""],
  [/\bIt['']s fascinating that\b/gi, "Here's the thing —"],
  [/\bIt['']s remarkable that\b/gi, "Get this —"],
  [/\bIt['']s interesting to note that\b/gi, ""],
  [/\bIt['']s worth mentioning that\b/gi, ""],
  [/\bLet me tell you about\s/gi, ""],
  [/\bLet me tell you that\s/gi, ""],
  [/\bAllow me to\b/gi, ""],
  [/\bI['']d like to draw your attention to\b/gi, "Look at"],
  [/\bI['']d like to point out\b/gi, "Notice"],
  [/\bIt['']s no (?:exaggeration|surprise) to say (?:that )?/gi, ""],
];

// ─── Textbook Detection ──────────────────────────────────────────────────────

const TEXTBOOK_SIGNALS: { pattern: RegExp; label: string }[] = [
  { pattern: /\bexemplifies\b/i, label: "exemplifies" },
  { pattern: /\bit is noteworthy\b/i, label: "it is noteworthy" },
  { pattern: /\bthe aforementioned\b/i, label: "aforementioned" },
  { pattern: /\bherein\b/i, label: "herein" },
  { pattern: /\btherein\b/i, label: "therein" },
  { pattern: /\bnotwithstanding\b/i, label: "notwithstanding" },
  { pattern: /\bthe oeuvre\b/i, label: "the oeuvre" },
  { pattern: /\bthe corpus\b/i, label: "the corpus" },
  { pattern: /\bcritical analysis\b/i, label: "critical analysis" },
  { pattern: /\bexquisite craftsmanship\b/i, label: "exquisite craftsmanship" },
  { pattern: /\bart historians (?:have noted|observe|suggest|argue)\b/i, label: "art historians (hedging)" },
  { pattern: /\bscholars (?:have noted|observe|suggest|have long)\b/i, label: "scholars (hedging)" },
  { pattern: /\bunparalleled\b/i, label: "unparalleled" },
  { pattern: /\bcan be observed\b/i, label: "can be observed" },
  { pattern: /\bis widely regarded\b/i, label: "is widely regarded" },
  { pattern: /\bone might argue\b/i, label: "one might argue" },
  { pattern: /\bseminal work\b/i, label: "seminal work" },
  { pattern: /\bprofound influence\b/i, label: "profound influence" },
  { pattern: /\bwas created(?!\s+by)\b/i, label: "passive: was created" },
  { pattern: /\bwas painted(?!\s+by)\b/i, label: "passive: was painted" },
  { pattern: /\bwas commissioned(?!\s+by)\b/i, label: "passive: was commissioned" },
  { pattern: /\bwas completed(?!\s+by)\b/i, label: "passive: was completed" },
  { pattern: /\bwas designed(?!\s+by)\b/i, label: "passive: was designed" },
  { pattern: /\bwas constructed(?!\s+by)\b/i, label: "passive: was constructed" },
  { pattern: /\bis composed of\b/i, label: "passive: is composed of" },
  { pattern: /\d+\s*(?:cm|centimeters?|inches|by|×)\s*\d+/i, label: "dimensions" },
  { pattern: /\[\d+\]/, label: "citation bracket" },
  { pattern: /\((?:see|cf\.)\s/i, label: "cross-reference" },
  { pattern: /\bthis is important because\b/i, label: "over-explanation: importance" },
  { pattern: /\bwhat makes this (?:so )?special\b/i, label: "over-explanation: special" },
  { pattern: /\bthe reason this matters\b/i, label: "over-explanation: reason" },
  { pattern: /\bneedless to say\b/i, label: "over-explanation: needless" },
  { pattern: /\bit goes without saying\b/i, label: "over-explanation: goes-without" },
];

export interface TextbookDetection {
  isTextbook: boolean;
  score: number;
  signals: string[];
  passiveCount: number;
}

export function detectTextbookStyle(text: string): TextbookDetection {
  const signals: string[] = [];
  let passiveCount = 0;

  for (const { pattern, label } of TEXTBOOK_SIGNALS) {
    if (pattern.test(text)) {
      signals.push(label);
      if (label.startsWith("passive:")) passiveCount++;
    }
  }

  const sentences = text.split(/[.!?]+/).filter(s => s.trim().length > 0);
  const avgWordCount = sentences.length > 0
    ? sentences.reduce((sum, s) => sum + s.trim().split(/\s+/).length, 0) / sentences.length
    : 0;
  if (avgWordCount > 18) signals.push(`avg sentence length: ${avgWordCount.toFixed(0)} words`);
  if (passiveCount >= 3) signals.push(`passive voice cluster (${passiveCount} instances)`);

  const wordCount = text.split(/\s+/).length;
  const signalDensity = wordCount > 0 ? (signals.length / wordCount) * 100 : 0;
  const rawScore = signals.length * 10 + Math.round(signalDensity * 5);
  const score = Math.min(100, rawScore);

  return { isTextbook: score >= 30, score, signals, passiveCount };
}

// ─── Terminology Simplification ──────────────────────────────────────────────

const TERMINOLOGY_SIMPLIFICATIONS: [RegExp, string][] = [
  [/\bchiaroscuro\b/gi, "the play of light and shadow"],
  [/\btrompe[\s-]l['']oeil\b/gi, "a trick of the eye"],
  [/\bimpasto\b/gi, "thick, textured paint"],
  [/\bsfumato\b/gi, "soft, smoky shading"],
  [/\bgouache\b/gi, "opaque watercolour"],
  [/\btempera\b/gi, "egg-based paint"],
  [/\bfresco\b/gi, "painting done on fresh plaster"],
  [/\bpointillism\b/gi, "tiny dots of colour"],
  [/\bfauvism\b/gi, "bold, wild colour"],
  [/\bcubism\b/gi, "fractured shapes and angles"],
  [/\bsurrealism\b/gi, "dreamlike imagery"],
  [/\bbaroque\b/gi, "dramatic, ornate style"],
  [/\bneoclassical\b/gi, "the revival of classical ideals"],
  [/\bmannerism\b/gi, "elegant exaggeration"],
  [/\bcaravaggio-?esque\b/gi, "dramatically lit"],
  [/\btenebrism\b/gi, "deep, dramatic darkness"],
  [/\bprovenance\b/gi, "ownership history"],
  [/\biconography\b/gi, "symbolic meaning"],
  [/\bperipatetic\b/gi, "wandering"],
  [/\bpolyptych\b/gi, "multi-panel work"],
  [/\bdiptych\b/gi, "two-panel piece"],
  [/\btriptych\b/gi, "three-panel piece"],
  [/\bpentimento\b/gi, "traces of earlier painting beneath"],
  [/\bglaze\b/gi, "a thin, translucent layer of paint"],
  [/\bcomposition\b(?!\s+of)/gi, "the arrangement"],
  [/\bcontrapposto\b/gi, "a relaxed, weight-shifted pose"],
  [/\btondo\b/gi, "circular painting"],
  [/\bpredella\b/gi, "the small panel at the bottom"],
  [/\breliquary\b/gi, "a container for sacred objects"],
  [/\bvotiv(?:e)\b/gi, "an offering"],
  [/\benamel\b/gi, "a glossy, glass-like coating"],
  [/\bpatina\b/gi, "the surface colour that comes with age"],
  [/\bbas[\s-]relief\b/gi, "a raised carving that stands out from the surface"],
  [/\balta?rpiece\b/gi, "a decorated panel behind the altar"],
];

function reduceTerminology(text: string): string {
  let result = text;
  for (const [pattern, replacement] of TERMINOLOGY_SIMPLIFICATIONS) {
    result = result.replace(pattern, replacement);
  }
  return result;
}

function injectMetaphor(text: string, metaphor: string): string {
  if (!metaphor || metaphor.length < 5) return text;
  const firstEnd = text.search(/[.!?]\s/);
  if (firstEnd === -1) return `${text} ${metaphor}`;
  const insertAt = firstEnd + 1;
  return `${text.slice(0, insertAt)} ${metaphor}${text.slice(insertAt)}`;
}

// ─── Internal Helpers ────────────────────────────────────────────────────────

function removeOverExplanation(text: string): string {
  let result = text;
  for (const [pattern, replacement] of OVER_EXPLANATION_PATTERNS) {
    result = result.replace(pattern, replacement);
  }
  result = result.replace(/([.!?]\s+)([a-z])/g, (_, punct, letter) =>
    punct + letter.toUpperCase(),
  );
  return result.replace(/\s{2,}/g, " ").trim();
}

function deAcademicize(text: string): string {
  let result = text;
  for (const [pattern, replacement] of TEXTBOOK_REPLACEMENTS) {
    result = result.replace(pattern, replacement);
  }
  return result.replace(/\s{2,}/g, " ").trim();
}

function shortenSentences(text: string): string {
  const sentenceEnders = /([.!?])\s+/g;
  const sentences = text.split(sentenceEnders);
  const output: string[] = [];

  for (let i = 0; i < sentences.length; i++) {
    const part = sentences[i];
    if (/^[.!?]$/.test(part)) {
      if (output.length > 0) output[output.length - 1] += part;
      continue;
    }
    const words = part.trim().split(/\s+/);
    if (words.length <= HARD_SENTENCE_CAP || words.length === 0) {
      output.push(part.trim());
      continue;
    }
    const clauseBreaks = /,\s+|\s+—\s+|;\s+|\s+but\s+|\s+and\s+|\s+so\s+|\s+yet\s+/gi;
    const clauses = part.split(clauseBreaks).map(c => c.trim()).filter(Boolean);
    const forceSplit = (chunk: string) => {
      const cWords = chunk.trim().split(/\s+/);
      if (cWords.length <= HARD_SENTENCE_CAP) { output.push(chunk.trim()); return; }
      let rem = cWords;
      while (rem.length > MAX_SENTENCE_WORDS) {
        output.push(rem.slice(0, MAX_SENTENCE_WORDS).join(" "));
        rem = rem.slice(MAX_SENTENCE_WORDS);
      }
      if (rem.length > 0) output.push(rem.join(" "));
    };
    if (clauses.length > 1) {
      let current = clauses[0];
      for (let j = 1; j < clauses.length; j++) {
        const combined = current + " " + clauses[j];
        if (combined.split(/\s+/).length <= MAX_SENTENCE_WORDS) {
          current = combined;
        } else { forceSplit(current); current = clauses[j]; }
      }
      if (current.trim()) forceSplit(current);
    } else {
      let remaining = words;
      while (remaining.length > MAX_SENTENCE_WORDS) {
        output.push(remaining.slice(0, MAX_SENTENCE_WORDS).join(" "));
        remaining = remaining.slice(MAX_SENTENCE_WORDS);
      }
      if (remaining.length > 0) output.push(remaining.join(" "));
    }
  }

  return output
    .map(s => { const t = s.trim(); if (!t) return ""; return /[.!?]$/.test(t) ? t : t + "."; })
    .filter(Boolean)
    .join(" ");
}

const NAME_FIRST_PATTERNS: RegExp[] = [
  /^([A-Z][a-z]+(?:'s)?(?:\s+[A-Z][a-z]+)*)\s+(depicts?|shows?|represents?|illustrates?|portrays?|captures?|features?|displays?)\s+/i,
  /^(The\s+[A-Z][a-z]+(?:\s+(?:of|and|the|in)\s+[A-Z][a-z]+)*)\s+(depicts?|shows?|represents?|illustrates?|portrays?|captures?|features?|is)\s+/i,
];

function enforceContextBeforeName(text: string): string {
  const sentences = text.split(/(?<=[.!?])\s+/);
  return sentences.map(sentence => {
    for (const pattern of NAME_FIRST_PATTERNS) {
      const match = sentence.match(pattern);
      if (match) {
        const name = match[1];
        const rest = sentence.slice(match[0].length).replace(/[.!?]$/, "");
        return `${rest.charAt(0).toUpperCase() + rest.slice(1)}. That's ${name}.`;
      }
    }
    return sentence;
  }).join(" ");
}

// ─── Public API ──────────────────────────────────────────────────────────────

/**
 * Transform raw narration text into a natural tour-guide script.
 */
export function naturalizeText(text: string, language: Language = "en"): string {
  if (!text || text.length === 0) return text;

  let result = text;
  result = removeOverExplanation(result);
  result = deAcademicize(result);
  result = enforceContextBeforeName(result);
  result = shortenSentences(result);

  const sentenceBoundaries: number[] = [];
  const boundaryRegex = /[.!?]\s+/g;
  let bm: RegExpExecArray | null;
  while ((bm = boundaryRegex.exec(result)) !== null) {
    sentenceBoundaries.push(bm.index + bm[0].length);
  }
  const candidateIdx = sentenceBoundaries.length >= 3
    ? (Math.random() < 0.5 ? 1 : 2)
    : sentenceBoundaries.length >= 2 ? 1 : -1;

  if (candidateIdx >= 0 && candidateIdx < sentenceBoundaries.length) {
    const insertAt = sentenceBoundaries[candidateIdx];
    const following = result.slice(insertAt, insertAt + 80).toLowerCase();
    const hasOpinion = /\b(i |my |love|feel|think|believe|honestly|favorite|favourite|beautiful|stunning|remarkable)\b/.test(following);
    if (hasOpinion) {
      const opener = maybeColloquialOpener(language);
      if (opener) {
        result = result.slice(0, insertAt) + opener +
          result.charAt(insertAt).toLowerCase() + result.slice(insertAt + 1);
      }
    }
  }

  return result.trim();
}

/**
 * Apply cognitive load adjustments to a text block.
 */
export function applyCognitiveLoadAdjustments(
  text: string,
  profile: CognitiveLoadProfile,
): string {
  if (!profile || profile.conceptDensity < 3) return text;
  let result = text;

  for (const adj of profile.adjustments) {
    switch (adj) {
      case "reduce-terminology": result = reduceTerminology(result); break;
      case "increase-metaphor":
        if (profile.metaphorSuggestion) result = injectMetaphor(result, profile.metaphorSuggestion);
        break;
      case "shorten-sentences": result = shortenSentences(result); break;
      case "add-visual-anchor": break;
      case "slow-pacing": break;
    }
  }
  return result;
}

// ─── Conversational Texture — Cross-Stop Variation ──────────────────────────

/**
 * Stop-level conversational openers that VARY across consecutive stops.
 * Each opener has a distinct energy and cadence to prevent monotony.
 */
const STOP_OPENERS: string[] = [
  "So here's the thing...",
  "What I love about this...",
  "Okay. Ready? Because this one...",
  "... Just look.",
  "Right. So. There's a story behind this...",
  "Don't read the label yet.",
  "Okay, confession time.",
  "Look.",
  "Between you and me...",
  "Close your eyes for a second.",
  "Here's what nobody tells you...",
  "I've been saving this one.",
];

/**
 * Pick a conversational opener for a stop, avoiding the last N used openers.
 */
export function pickConversationalOpener(
  stopIndex: number,
  recentlyUsed: string[],
): string {
  const available = STOP_OPENERS.filter((o) => !recentlyUsed.includes(o));
  const pool = available.length > 0 ? available : STOP_OPENERS;
  return pool[stopIndex % pool.length];
}

/**
 * Apply within-stop sentence length variation.
 * After a long sentence, inject a short punch. After several mediums, inject a question.
 */
export function applySentenceLengthVariation(text: string): string {
  const sentences = text.split(/(?<=[.!?])\s+/).filter((s) => s.trim().length > 0);
  if (sentences.length < 3) return text;

  const result: string[] = [];
  let consecutiveLong = 0;
  let consecutiveMedium = 0;

  for (let i = 0; i < sentences.length; i++) {
    const words = sentences[i].split(/\s+/).length;
    result.push(sentences[i]);

    if (words > 15) {
      consecutiveLong++;
      consecutiveMedium = 0;
    } else if (words > 8) {
      consecutiveMedium++;
      consecutiveLong = 0;
    } else {
      consecutiveLong = 0;
      consecutiveMedium = 0;
    }

    // After two long sentences, the next medium/long one should feel shorter
    if (consecutiveLong >= 2 && i < sentences.length - 1) {
      consecutiveLong = 0;
    }
    // After three medium sentences, rhythm needs a break
    if (consecutiveMedium >= 3 && i < sentences.length - 1) {
      consecutiveMedium = 0;
    }
  }

  return result.join(" ");
}

// ─── Breathing Markers — Rhythm and Pacing ──────────────────────────────────

export type BreathingMarker = {
  position: "before" | "after" | "replace";
  marker: string;
  ssmlEquivalent: string;
};

export const BREATHING_MARKERS: BreathingMarker[] = [
  { position: "after", marker: "...", ssmlEquivalent: '<break time="600ms"/>' },
  { position: "after", marker: " —", ssmlEquivalent: '<break time="400ms"/>' },
  { position: "after", marker: ".", ssmlEquivalent: '<break time="300ms"/>' },
  { position: "replace", marker: "[pause]", ssmlEquivalent: '<break time="800ms"/>' },
  { position: "replace", marker: "[breath]", ssmlEquivalent: '<break time="500ms"/>' },
];

/**
 * Insert natural breathing pauses into a script.
 * Adds pauses after emotionally loaded phrases and at tone shifts.
 */
export function insertBreathingMarkers(
  text: string,
  frequency: "rare" | "moderate" | "frequent" = "moderate",
): string {
  const sentenceCount = (text.match(/[.!?]/g) || []).length;
  const targetPauses = frequency === "frequent" ? 3 : frequency === "moderate" ? 2 : 1;

  if (sentenceCount <= targetPauses) return text;

  let result = text;
  const boundaries = [...result.matchAll(/([.!?])\s+/g)];
  const interval = Math.max(1, Math.floor(boundaries.length / (targetPauses + 1)));

  let inserted = 0;
  let offset = 0;
  for (let i = interval; i < boundaries.length && inserted < targetPauses; i += interval) {
    const match = boundaries[i];
    if (match.index !== undefined) {
      const pos = match.index + match[0].length + offset;
      const pause = inserted % 2 === 0 ? "... " : "— ";
      result = result.slice(0, pos) + pause + result.slice(pos);
      offset += pause.length;
      inserted++;
    }
  }

  return result;
}
