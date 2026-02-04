/**
 * =============================================================================
 * COPY STYLE - Quietly Confident Voice
 * =============================================================================
 * 
 * TONE: Professional guide, not startup pitch
 * 
 * ❌ AVOID:
 * - Hype: "amazing", "incredible", "magical", "revolutionary"
 * - Marketing: "AI-powered", "personalized for you", "just for you"
 * - Exclamation marks (unless genuinely warranted)
 * - Emojis in core UI (🚀 ✨ 💫 🔥)
 * - Superlatives: "best", "most", "ultimate"
 * - Pressure: "Don't miss", "Must see", "You won't believe"
 * - Filler enthusiasm: "We're so excited to..."
 * 
 * ✅ USE:
 * - Calm authority: "This is...", "You'll find...", "Notice how..."
 * - Clarity: Short sentences. Direct language.
 * - Warmth: "Take your time", "When you're ready", "I'll be here"
 * - Confidence: State facts without overselling
 * - Respect: Treat the visitor as intelligent
 * 
 * EXAMPLES:
 * 
 * ❌ "Get ready for an AMAZING journey through history!"
 * ✅ "We'll walk through several centuries of art together."
 * 
 * ❌ "Your AI-powered personalized tour is ready!"
 * ✅ "Your tour is ready."
 * 
 * ❌ "Discover the INCREDIBLE story behind this masterpiece!"
 * ✅ "There's an interesting story here."
 * 
 * ❌ "Unlock the secrets of ancient Egypt! 🔓✨"
 * ✅ "This is how we came to understand hieroglyphics."
 * 
 * ❌ "We're SO excited to show you around!"
 * ✅ "I'll show you around."
 */

// =============================================================================
// WORD REPLACEMENTS
// =============================================================================

/** Words to avoid and their calm alternatives */
export const WORD_REPLACEMENTS: Record<string, string> = {
  // Hype words → calm alternatives
  "amazing": "interesting",
  "incredible": "notable",
  "awesome": "good",
  "magical": "remarkable",
  "revolutionary": "significant",
  "groundbreaking": "influential",
  "mind-blowing": "striking",
  "breathtaking": "beautiful",
  "stunning": "beautiful",
  "spectacular": "impressive",
  "extraordinary": "unusual",
  "unbelievable": "surprising",
  "insane": "unusual",
  
  // Marketing → plain language
  "AI-powered": "",
  "smart": "",
  "intelligent": "",
  "personalized for you": "based on your preferences",
  "just for you": "for you",
  "tailored": "suited",
  "curated": "selected",
  "handpicked": "selected",
  "exclusive": "",
  "premium": "",
  "ultimate": "",
  
  // Pressure → calm invitation
  "Don't miss": "You might like",
  "Must see": "Worth seeing",
  "You won't believe": "Notice how",
  "Get ready for": "",
  "Prepare to be": "",
  
  // Filler enthusiasm → direct
  "We're excited to": "We'll",
  "We're thrilled to": "We'll",
  "We can't wait to": "We'll",
  "So glad you're here": "Welcome",
};

// =============================================================================
// UI TEXT (Calm, Direct)
// =============================================================================

export const UI_TEXT = {
  // Navigation
  start: "Start",
  next: "Next",
  back: "Back",
  done: "Done",
  skip: "Skip",
  cancel: "Cancel",
  
  // Tour
  beginTour: "Begin tour",
  continueTour: "Continue",
  endTour: "End tour",
  pauseTour: "Pause",
  resumeTour: "Resume",
  
  // Actions
  askQuestion: "Ask",
  repeat: "Repeat",
  help: "Help",
  
  // Status
  loading: "Loading",
  generating: "Preparing your tour",
  ready: "Ready",
  
  // Onboarding
  welcome: "Welcome",
  whereAreYou: "Where are you?",
  howLong: "How long do you have?",
  preferences: "A few questions to get started",
  
  // Errors (calm, not apologetic)
  errorGeneric: "Something went wrong. Let's try again.",
  errorNetwork: "No connection. Your tour is saved.",
  errorTTS: "Audio unavailable. Text is on screen.",
  
  // Confirmations (direct, warm)
  tourReady: "Tour ready.",
  saved: "Saved.",
  
  // Guide voice
  letsBegin: "Let's begin.",
  thisWay: "This way.",
  takeYourTime: "Take your time.",
  whenReady: "When you're ready.",
  followMe: "Follow me.",
  hereWeAre: "Here we are.",
  
  // Closing
  thankYou: "Thank you for walking with me.",
  comeBack: "Come back anytime.",
};

// =============================================================================
// METADATA TEXT (For SEO, App Store, etc.)
// =============================================================================

export const METADATA = {
  title: "MuseStream",
  tagline: "Audio tours that feel like a friend showing you around",
  description: "Put on headphones, pick a museum, and start walking. A voice guide joins you, pointing out what matters and telling the stories behind what you see.",
  
  // App store descriptions (calm, factual)
  shortDescription: "Audio tours for museums. Personal, knowledgeable, unhurried.",
  longDescription: `
MuseStream is an audio tour companion. 

Pick a museum. Answer a few questions about what you're interested in. 
Put on your headphones and start walking.

A guide joins you through your headphones. They'll point out what to look at, 
tell you the stories worth knowing, and give you time to take it all in.

The guide speaks clearly, pauses when you need a moment, and adapts to your pace. 
No rushing. No reading labels. Just walking through the museum with someone 
who knows it well.

Works with major museums worldwide. New museums added regularly.
  `.trim(),
};

// =============================================================================
// HELPER: Clean text of hype
// =============================================================================

export function cleanHype(text: string): string {
  let cleaned = text;
  
  // Replace hype words
  for (const [hype, calm] of Object.entries(WORD_REPLACEMENTS)) {
    const regex = new RegExp(`\\b${hype}\\b`, "gi");
    cleaned = cleaned.replace(regex, calm);
  }
  
  // Remove excessive exclamation marks
  cleaned = cleaned.replace(/!{2,}/g, ".");
  cleaned = cleaned.replace(/([^.!?])!(\s|$)/g, "$1.$2");
  
  // Remove common emojis
  cleaned = cleaned.replace(/[🎉🚀✨💫🔥💪🎯⚡️🌟💥🙌👏]/g, "");
  
  // Remove "AI" claims
  cleaned = cleaned.replace(/\bAI[- ]?(powered|driven|enhanced|based)\b/gi, "");
  
  // Clean up extra spaces
  cleaned = cleaned.replace(/\s{2,}/g, " ").trim();
  
  return cleaned;
}

// =============================================================================
// HELPER: Check if text is too hyped
// =============================================================================

export function isOverlyHyped(text: string): boolean {
  const lowerText = text.toLowerCase();
  
  // Count hype indicators
  let hypeScore = 0;
  
  // Exclamation marks
  hypeScore += (text.match(/!/g) || []).length;
  
  // Hype words
  const hypeWords = [
    "amazing", "incredible", "awesome", "magical", "revolutionary",
    "mind-blowing", "breathtaking", "stunning", "spectacular",
    "extraordinary", "unbelievable", "ultimate", "best ever",
  ];
  for (const word of hypeWords) {
    if (lowerText.includes(word)) hypeScore += 2;
  }
  
  // Marketing patterns
  if (/\bAI[- ]?(powered|driven)\b/i.test(text)) hypeScore += 2;
  if (/just for you/i.test(text)) hypeScore += 1;
  if (/don't miss/i.test(text)) hypeScore += 1;
  if (/you won't believe/i.test(text)) hypeScore += 2;
  
  // Emojis
  if (/[🎉🚀✨💫🔥]/.test(text)) hypeScore += 1;
  
  // All caps words (excluding acronyms)
  const allCapsWords = text.match(/\b[A-Z]{3,}\b/g) || [];
  const realAcronyms = ["USA", "UK", "NYC", "TTS", "API", "ID"];
  for (const word of allCapsWords) {
    if (!realAcronyms.includes(word)) hypeScore += 1;
  }
  
  return hypeScore >= 3;
}
