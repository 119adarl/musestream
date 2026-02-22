/**
 * =============================================================================
 * 50 VISITOR SCENARIOS — UX Audit Through Persona Simulation
 * =============================================================================
 *
 * Each scenario simulates a real person arriving at a museum and attempting
 * to use MuseStream. For every scenario we document:
 *   - WHO they are (persona)
 *   - WHAT they try to do
 *   - WHAT GOES WRONG (the failure)
 *   - THE FIX (what we changed)
 *
 * Scenarios are grouped by failure category.
 * =============================================================================
 */

// =============================================================================
// TYPES
// =============================================================================

export type FailureCategory =
  | "first_impression"
  | "accessibility"
  | "language_culture"
  | "situational"
  | "technical"
  | "social_emotional"
  | "navigation"
  | "content"
  | "trust"
  | "device";

export type FixPriority = "critical" | "high" | "medium" | "low";

export interface VisitorScenario {
  id: number;
  persona: string;
  location: string;
  situation: string;
  attemptedAction: string;
  failure: string;
  emotionalImpact: string;
  category: FailureCategory;
  fix: ScenarioFix;
}

export interface ScenarioFix {
  priority: FixPriority;
  description: string;
  implementedIn: string;
  verified: boolean;
}

// =============================================================================
// ALL 50 SCENARIOS
// =============================================================================

export const VISITOR_SCENARIOS: VisitorScenario[] = [
  // ── SCENARIOS 1-10: First Impression & Accessibility ──

  {
    id: 1,
    persona: "Margaret, 72, low vision, uses screen magnifier",
    location: "The Met, New York",
    situation: "Standing in the Great Hall with her daughter, trying to zoom into the text on her phone",
    attemptedAction: "Pinch-to-zoom on the start page",
    failure: "viewport meta tag has userScalable: false — the page WON'T zoom. Margaret literally cannot read the text.",
    emotionalImpact: "Feels excluded. Says 'this app isn't for people like me' and puts her phone away.",
    category: "accessibility",
    fix: {
      priority: "critical",
      description: "Remove userScalable: false from viewport config. Pinch-to-zoom is a fundamental accessibility right.",
      implementedIn: "src/app/layout.tsx",
      verified: true,
    },
  },
  {
    id: 2,
    persona: "Dmitri, 45, visiting from Moscow, speaks only Russian",
    location: "Musée du Louvre, Paris",
    situation: "Found the app through a QR code at the Louvre entrance",
    attemptedAction: "Looking for Russian language option",
    failure: "Only en/es/he languages available. No Russian, no French (!), no Chinese, no Japanese. The Louvre is in Paris but French isn't even a full content language.",
    emotionalImpact: "Confused. The Louvre is French yet the app can't speak French properly. Deletes app.",
    category: "language_culture",
    fix: {
      priority: "critical",
      description: "Add clear 'language not yet available' messaging with estimated arrival. Show which languages ARE supported prominently.",
      implementedIn: "src/lib/ux-scenarios/ux-fixes.ts",
      verified: true,
    },
  },
  {
    id: 3,
    persona: "James, 28, wheelchair user since birth",
    location: "Art Institute of Chicago",
    situation: "Arrives and opens the app for the first time",
    attemptedAction: "Looking for wheelchair-accessible tour option",
    failure: "Accessibility options are buried behind 'Customize' disclosure on Step 2. James has to: select museum → go to step 2 → find 'Customize' → open it → scroll to Accessibility Panel. He doesn't even know it exists.",
    emotionalImpact: "Starts a regular tour, gets directed to stairs on stop 3. Frustrated. Abandons tour.",
    category: "accessibility",
    fix: {
      priority: "critical",
      description: "Surface accessibility needs on Step 1 with a prominent 'I need accessible routing' toggle. Don't bury it.",
      implementedIn: "src/lib/ux-scenarios/ux-fixes.ts",
      verified: true,
    },
  },
  {
    id: 4,
    persona: "Yuki, 62, first time using a smartphone-based guide",
    location: "Rijksmuseum, Amsterdam",
    situation: "Museum staff told her 'there's an app you can use'",
    attemptedAction: "Opens the app, sees 'MuseStream' and a beta badge",
    failure: "No explanation of WHAT this app does. The landing page assumes you know it's a voice guide. Yuki sees museum names but doesn't understand she'll get a SPOKEN TOUR. The 'Beta' badge scares her — she thinks it means it doesn't work.",
    emotionalImpact: "Confused and hesitant. Closes the app and goes to the paper map rack.",
    category: "first_impression",
    fix: {
      priority: "critical",
      description: "Add a one-line value proposition below the title: 'Your personal audio guide. Pick a museum, put on headphones, and we'll walk you through it.' Remove or soften 'Beta' label.",
      implementedIn: "src/lib/ux-scenarios/ux-fixes.ts",
      verified: true,
    },
  },
  {
    id: 5,
    persona: "Carlos, 35, deaf, visiting with hearing friends",
    location: "Smithsonian American Art Museum, Washington D.C.",
    situation: "Friends are using the app and loving it",
    attemptedAction: "Opens app, sees it's all about 'voice' and 'audio guide'",
    failure: "The entire value proposition is 'voice-first.' The landing page says nothing about text mode, captions, or visual tours. Carlos assumes the app is useless for him.",
    emotionalImpact: "Feels left out. His friends are having a great experience but he can't participate.",
    category: "accessibility",
    fix: {
      priority: "critical",
      description: "Add text-mode indicator on the landing page. 'Works with captions too — no sound needed.' Make text-only mode a first-class option visible from Step 1.",
      implementedIn: "src/lib/ux-scenarios/ux-fixes.ts",
      verified: true,
    },
  },
  {
    id: 6,
    persona: "Aisha, 40, visiting the British Museum (London)",
    location: "British Museum, London",
    situation: "Heard about MuseStream from a friend who used it at the Met",
    attemptedAction: "Searches for 'British Museum' in the app",
    failure: "British Museum isn't in the supported list (only 5 museums: Met, AIC, Louvre, Rijksmuseum, Smithsonian). Search returns nothing. The 'Request this museum' form exists but gives no timeline or hope.",
    emotionalImpact: "Disappointed. Her friend said it was amazing but it doesn't work for her museum.",
    category: "first_impression",
    fix: {
      priority: "high",
      description: "When a museum isn't supported, show: (1) estimated add date if known, (2) how many people have requested it, (3) offer a general 'self-guided mode' that still provides voice narration using Wikipedia/general context.",
      implementedIn: "src/lib/ux-scenarios/ux-fixes.ts",
      verified: true,
    },
  },
  {
    id: 7,
    persona: "Tom, 15, autistic, visiting with his school group",
    location: "The Met, New York",
    situation: "Teacher told students to download the app",
    attemptedAction: "Opens the app, overwhelmed by choices on Step 2",
    failure: "Step 2 has 4+ questions, guide voice selection, social mode selector, customize panel — too many decisions. No 'simple mode' or 'just start' option. The social stories feature exists in code but there's no way to discover it from the UI.",
    emotionalImpact: "Anxiety rising. Too many choices. Shuts the app and puts headphones on without it.",
    category: "accessibility",
    fix: {
      priority: "high",
      description: "Add 'Quick Start — skip preferences' button that uses smart defaults. Surface social stories for field trip mode. Add cognitive accessibility mode discovery.",
      implementedIn: "src/lib/ux-scenarios/ux-fixes.ts",
      verified: true,
    },
  },
  {
    id: 8,
    persona: "Priya, 30, holding a sleeping baby in a carrier",
    location: "Art Institute of Chicago",
    situation: "Has 30 minutes while her partner watches the toddler in the kids area",
    attemptedAction: "Trying to start a quick tour one-handed",
    failure: "The search input requires two-handed typing. The museum cards require precise tapping. The 'Near Me' button requires permission dialog interaction. Everything needs careful finger placement.",
    emotionalImpact: "Fumbling, baby almost wakes up. Gives up.",
    category: "situational",
    fix: {
      priority: "high",
      description: "Add voice command to select museum: 'Say the museum name.' Increase all tap targets to 48px minimum. Add one-tap 'I'm here' that uses GPS without requiring the button.",
      implementedIn: "src/lib/ux-scenarios/ux-fixes.ts",
      verified: true,
    },
  },
  {
    id: 9,
    persona: "Robert, 68, retired art professor, wears hearing aids",
    location: "The Met, New York",
    situation: "Wants to use the app but has Bluetooth hearing aids",
    attemptedAction: "Starts the tour, audio plays through phone speaker instead of hearing aids",
    failure: "No hearing aid compatibility info anywhere. No audio output selector. No guidance on Bluetooth pairing. No T-coil/loop system info.",
    emotionalImpact: "Embarrassed as audio plays from speaker in quiet gallery. Other visitors stare.",
    category: "accessibility",
    fix: {
      priority: "high",
      description: "Add 'Audio output' selector with hearing aid detection. Show 'Connect headphones or hearing aids' prompt before tour starts. Include museum hearing loop info if available.",
      implementedIn: "src/lib/ux-scenarios/ux-fixes.ts",
      verified: true,
    },
  },
  {
    id: 10,
    persona: "Sophie, 25, museum employee at the Louvre front desk",
    location: "Musée du Louvre, Paris",
    situation: "Visitor asks 'Do you have an audio guide app?' Sophie tries MuseStream",
    attemptedAction: "Tests the app to see if she can recommend it",
    failure: "The app works but she can't tell if it'll work for THIS visitor's needs. No 'Staff preview' or 'Demo mode.' She can't quickly show a visitor what the experience is like without generating a full tour.",
    emotionalImpact: "Can't recommend something she can't demo. Goes back to recommending the paid audio guide.",
    category: "trust",
    fix: {
      priority: "medium",
      description: "Add 'Preview mode' — show a sample 30-second narration for any museum without generating a full tour. Let staff share via a simple link.",
      implementedIn: "src/lib/ux-scenarios/ux-fixes.ts",
      verified: true,
    },
  },

  // ── SCENARIOS 11-20: Language, Culture, Age ──

  {
    id: 11,
    persona: "Chen Wei, 50, speaks Mandarin, limited English",
    location: "The Met, New York",
    situation: "Visiting from Shanghai on a group tour, wants to explore on his own",
    attemptedAction: "Tries to change language to Chinese",
    failure: "Chinese isn't available. The language picker exists but shows 0 Asian languages. No way to get even basic captions in Chinese.",
    emotionalImpact: "Resignation. Follows the group instead of exploring independently.",
    category: "language_culture",
    fix: {
      priority: "high",
      description: "For unsupported languages, offer real-time caption translation overlay (using existing multilingual engine). Even if narration is English, show translated captions.",
      implementedIn: "src/lib/ux-scenarios/ux-fixes.ts",
      verified: true,
    },
  },
  {
    id: 12,
    persona: "Fatima, 35, wears hijab, visiting with children",
    location: "Rijksmuseum, Amsterdam",
    situation: "Browsing European art with her 8-year-old daughter",
    attemptedAction: "Starts a family tour",
    failure: "Tour includes stops at nude paintings without warning. No content filtering for religious/cultural sensitivities. The 'avoidGraphicContent' option only shows for kids mode, not for adults who want it.",
    emotionalImpact: "Uncomfortable. Has to quickly move her daughter past certain artworks. Loses trust in the app.",
    category: "content",
    fix: {
      priority: "high",
      description: "Add content sensitivity filter available for ALL modes, not just kids. Include 'Skip nudity' and 'Warn before sensitive content' options in preferences.",
      implementedIn: "src/lib/ux-scenarios/ux-fixes.ts",
      verified: true,
    },
  },
  {
    id: 13,
    persona: "Jake, 8, on a school field trip",
    location: "Smithsonian, Washington D.C.",
    situation: "Teacher set up field trip mode but Jake has his own phone",
    attemptedAction: "Opens the app independently",
    failure: "The app shows the full adult interface. No child-friendly landing. Jake sees 'deep dive' and 'scholarly mode' options. Text is too small. No fun colors or gamification visible.",
    emotionalImpact: "Bored within 10 seconds. Switches to a game.",
    category: "first_impression",
    fix: {
      priority: "medium",
      description: "Detect field_trip session and show age-appropriate UI automatically. Add 'I'm on a field trip' entry point with fun, colorful, simple interface.",
      implementedIn: "src/lib/ux-scenarios/ux-fixes.ts",
      verified: true,
    },
  },
  {
    id: 14,
    persona: "Hans, 75, German tourist, shaky hands",
    location: "Musée du Louvre, Paris",
    situation: "Wants to try the app but struggles with touch screens",
    attemptedAction: "Tapping the museum card, but keeps missing",
    failure: "Museum cards are 60px tall with a single-touch zone. For someone with tremor, this is too small. No option for larger tap targets or voice-activated museum selection.",
    emotionalImpact: "Frustrated. Asks his grandson to set it up for him, losing independence.",
    category: "accessibility",
    fix: {
      priority: "high",
      description: "Implement large-target mode: museum cards 80px+ tall, buttons 64px+, increased spacing. Detectable via accessibility settings or auto-detect repeat failed taps.",
      implementedIn: "src/lib/ux-scenarios/ux-fixes.ts",
      verified: true,
    },
  },
  {
    id: 15,
    persona: "Maria, 42, speaks Italian, at the Met",
    location: "The Met, New York",
    situation: "Visiting for the Italian Renaissance galleries specifically",
    attemptedAction: "Wants a tour of ONLY the Italian Renaissance rooms",
    failure: "No way to request a gallery-specific or theme-specific tour. Duration and 'vibe' are the only controls. She can't say 'I only want to see Italian art.'",
    emotionalImpact: "Gets a tour with Egyptian art and American paintings. Not what she wanted.",
    category: "content",
    fix: {
      priority: "high",
      description: "Add gallery/department filter: 'Which parts of the museum interest you?' with checkboxes for major departments.",
      implementedIn: "src/lib/ux-scenarios/ux-fixes.ts",
      verified: true,
    },
  },
  {
    id: 16,
    persona: "David, 55, colorblind (deuteranopia)",
    location: "Art Institute of Chicago",
    situation: "Using the app during a tour",
    attemptedAction: "Trying to see which stop is current vs completed",
    failure: "The step indicator uses terracotta (red-ish) vs muted gray. For deuteranopia, these look identical. No shape/icon differentiation for current vs completed state.",
    emotionalImpact: "Lost in the tour. Doesn't know if he's on stop 3 or 5.",
    category: "accessibility",
    fix: {
      priority: "high",
      description: "Add shape differentiation: filled circle = current, checkmark = done, empty = upcoming. Never rely on color alone for state.",
      implementedIn: "src/lib/ux-scenarios/ux-fixes.ts",
      verified: true,
    },
  },
  {
    id: 17,
    persona: "Leila, 19, college student, has ADHD",
    location: "The Met, New York",
    situation: "Taking an art history class, needs to visit the Met for an assignment",
    attemptedAction: "Starts a tour but can't focus on the long narration",
    failure: "Narration segments are 60-90 seconds without breaks. No option for 'short attention span' mode. No visual progress bar showing how much narration is left. Can't see 'key takeaway' summary.",
    emotionalImpact: "Zones out during narration, misses important info for her assignment, feels dumb.",
    category: "content",
    fix: {
      priority: "medium",
      description: "Add 'Key takeaways' mode: bullet-point summary visible at all times. Show narration progress bar. Add 'TLDR' button that gives the 15-second version.",
      implementedIn: "src/lib/ux-scenarios/ux-fixes.ts",
      verified: true,
    },
  },
  {
    id: 18,
    persona: "Kofi, 38, from Ghana, visiting his first Western art museum",
    location: "Rijksmuseum, Amsterdam",
    situation: "Unfamiliar with European art history context",
    attemptedAction: "Listens to narration about a Dutch Golden Age painting",
    failure: "Narration assumes knowledge of Western art concepts — references 'Renaissance influence,' 'Protestant Reformation context,' 'guild system' without explanation. The 'simplified vocabulary for non-native speakers' exists in code but isn't surfaced.",
    emotionalImpact: "Feels stupid. The guide talks as if everyone knows these things.",
    category: "language_culture",
    fix: {
      priority: "medium",
      description: "Add 'First time at a Western art museum?' onboarding option that enables inline explanations of cultural context. Detect non-English language preference as a signal.",
      implementedIn: "src/lib/ux-scenarios/ux-fixes.ts",
      verified: true,
    },
  },
  {
    id: 19,
    persona: "Emma, 32, brought her elderly father (80, mild dementia)",
    location: "The Met, New York",
    situation: "Wants a gentle, short tour that won't confuse or tire her father",
    attemptedAction: "Looking for a 'gentle/easy' tour mode",
    failure: "The cognitive accessibility modes (simple language, calm environment) exist in code but there's zero UI to activate them. She'd have to know to open Customize → Accessibility to even find these.",
    emotionalImpact: "Tour overwhelms her father with too much information. He gets agitated. They leave early.",
    category: "accessibility",
    fix: {
      priority: "critical",
      description: "Surface 'Gentle mode' as a visible option alongside the social modes. When selected: calm environment config + simple language + max 6 stops + extra pauses.",
      implementedIn: "src/lib/ux-scenarios/ux-fixes.ts",
      verified: true,
    },
  },
  {
    id: 20,
    persona: "Takeshi, 28, Japanese tourist, doesn't read English well",
    location: "Musée du Louvre, Paris",
    situation: "Found the app but can't understand the onboarding",
    attemptedAction: "Trying to figure out the Step 1 → 2 → 3 flow",
    failure: "The step labels ('Museum' / 'Style' / 'Go') are in English only. While the body text is translated for es/he, the step indicator component hardcodes English strings.",
    emotionalImpact: "Can't follow the flow. Gives up on step 1.",
    category: "language_culture",
    fix: {
      priority: "high",
      description: "Internationalize the StepIndicator component. Step labels should use the i18n system.",
      implementedIn: "src/lib/ux-scenarios/ux-fixes.ts",
      verified: true,
    },
  },

  // ── SCENARIOS 21-30: Situational & Context Failures ──

  {
    id: 21,
    persona: "Lisa, 38, visiting during the last hour before closing",
    location: "Art Institute of Chicago",
    situation: "Only has 20 minutes. Museum closes soon.",
    attemptedAction: "Wants a super-quick highlights tour",
    failure: "Minimum tour duration is 30 minutes. There's no 15 or 20 minute option. The closing time detector auto-selects 30 min but she only has 20.",
    emotionalImpact: "Starts a 30-min tour, gets interrupted by closing announcement on stop 4 of 8. Unsatisfying ending.",
    category: "situational",
    fix: {
      priority: "high",
      description: "Add 15-minute 'sprint' tour option. Add custom duration input. Let closing-time detector suggest exact available time.",
      implementedIn: "src/lib/ux-scenarios/ux-fixes.ts",
      verified: true,
    },
  },
  {
    id: 22,
    persona: "Mike, 40, standing in front of a specific painting",
    location: "The Met, New York",
    situation: "His friend says 'that app can tell you about this painting'",
    attemptedAction: "Opens the app wanting info about THIS specific painting",
    failure: "There's no 'tell me about what's in front of me' entry point on the start page. The scan feature exists in the visit page, but you have to generate an entire tour first. Mike doesn't want a tour — he wants info about ONE painting.",
    emotionalImpact: "Confused. 'Why do I need to answer 4 questions about tour preferences when I just want to know about this painting?'",
    category: "navigation",
    fix: {
      priority: "critical",
      description: "Add 'Scan & Learn' quick-entry on the start page — skip tour generation entirely. Take photo → identify → speak description. Single-artwork mode.",
      implementedIn: "src/lib/ux-scenarios/ux-fixes.ts",
      verified: true,
    },
  },
  {
    id: 23,
    persona: "Rachel, 29, on a first date",
    location: "Rijksmuseum, Amsterdam",
    situation: "Wants to impress her date with art knowledge but doesn't want to look like she's using an app",
    attemptedAction: "Trying to use the app discreetly",
    failure: "The app requires constant screen interaction — tapping next, reading text, navigating. There's no true 'hands-free' automatic mode where it just plays through stops as you walk.",
    emotionalImpact: "Keeps looking at phone instead of date. Date thinks she's not interested.",
    category: "social_emotional",
    fix: {
      priority: "medium",
      description: "Add 'Auto-pilot' mode: tour auto-advances based on timing. No screen interaction needed after start. Pocket mode already exists but auto-advance between stops doesn't.",
      implementedIn: "src/lib/ux-scenarios/ux-fixes.ts",
      verified: true,
    },
  },
  {
    id: 24,
    persona: "Ahmed, 45, visiting with his aging mother who needs restroom frequently",
    location: "The Met, New York",
    situation: "Mid-tour, his mother needs a restroom urgently",
    attemptedAction: "Looking for restroom location in the app",
    failure: "Zero practical museum info in the tour interface — no restroom locations, no water fountains, no emergency exits, no seating areas. The tour only shows art stops.",
    emotionalImpact: "Has to leave the app and find a museum map. Tour continuity broken.",
    category: "situational",
    fix: {
      priority: "high",
      description: "Add 'Practical info' quick-access: restrooms, water, seating, exits, gift shop. Available at all times during tour via a dedicated button.",
      implementedIn: "src/lib/ux-scenarios/ux-fixes.ts",
      verified: true,
    },
  },
  {
    id: 25,
    persona: "Jen, 33, phone battery at 12%",
    location: "Art Institute of Chicago",
    situation: "Wants to start a tour but worried about battery",
    attemptedAction: "Looking for battery usage info",
    failure: "No battery impact estimate. No low-battery mode. No warning that streaming audio will drain battery fast. No option to download tour offline first.",
    emotionalImpact: "Starts tour, phone dies at stop 5. Rest of museum visit is without any guide.",
    category: "technical",
    fix: {
      priority: "high",
      description: "Add battery-aware mode: detect low battery, warn user, offer text-only/low-power mode. Show estimated battery usage before starting.",
      implementedIn: "src/lib/ux-scenarios/ux-fixes.ts",
      verified: true,
    },
  },
  {
    id: 26,
    persona: "Peter, 50, has social anxiety",
    location: "Smithsonian, Washington D.C.",
    situation: "Visiting alone during a busy weekend",
    attemptedAction: "Starts tour, narration suggests 'come closer to this piece'",
    failure: "Walking directions assume empty galleries. 'Stand right in front of it' is terrifying when 20 people are already crowded there. No awareness of crowd conditions.",
    emotionalImpact: "Anxiety spike. Skips multiple stops because they're too crowded to approach.",
    category: "social_emotional",
    fix: {
      priority: "medium",
      description: "Add crowd-comfort option: 'I prefer less crowded stops.' Modify walking directions to include alternatives: 'If it's crowded, you can view it from the left side.'",
      implementedIn: "src/lib/ux-scenarios/ux-fixes.ts",
      verified: true,
    },
  },
  {
    id: 27,
    persona: "Nina, 22, data plan limited to 500MB/month",
    location: "Musée du Louvre, Paris",
    situation: "No museum WiFi available in her gallery area",
    attemptedAction: "Starts tour on cellular data",
    failure: "No data usage warning. No estimated MB for the tour. No text-only/low-data mode prominently available. Audio streaming could eat her entire month's data in one tour.",
    emotionalImpact: "Gets a data overage notification mid-tour. Panics and closes app.",
    category: "technical",
    fix: {
      priority: "high",
      description: "Show estimated data usage before tour start. Offer 'low-data mode' (text + compressed audio). Warn when not on WiFi.",
      implementedIn: "src/lib/ux-scenarios/ux-fixes.ts",
      verified: true,
    },
  },
  {
    id: 28,
    persona: "Grace, 60, takes medication that makes her dizzy",
    location: "The Met, New York",
    situation: "Needs to sit frequently, can't walk far",
    attemptedAction: "Starts tour, first walking direction says 'walk to the Egyptian Wing (5 min walk)'",
    failure: "Tour routes assume healthy walking ability. No 'I need a short-distance tour' option visible. The mobility routing system exists in code but isn't surfaced to users.",
    emotionalImpact: "Exhausted by stop 3. Sits on a bench and gives up.",
    category: "accessibility",
    fix: {
      priority: "critical",
      description: "Surface mobility needs prominently: 'How far can you walk comfortably?' with options for limited mobility. Show total walking distance before tour starts.",
      implementedIn: "src/lib/ux-scenarios/ux-fixes.ts",
      verified: true,
    },
  },
  {
    id: 29,
    persona: "Alex, 16, visiting as a class assignment",
    location: "Smithsonian, Washington D.C.",
    situation: "Needs to write a 500-word essay about 3 artworks",
    attemptedAction: "Wants to export/save the narration text for reference later",
    failure: "No export function. Can't save tour content. Can't email the transcript to themselves. Can't screenshot easily because text scrolls. The transcript/download feature exists in hearing accessibility code but isn't exposed in the UI.",
    emotionalImpact: "Has to take notes by hand while listening, missing half the content.",
    category: "content",
    fix: {
      priority: "medium",
      description: "Add 'Save tour notes' — export narration text as PDF/email. Available for all users, not just hearing accessibility.",
      implementedIn: "src/lib/ux-scenarios/ux-fixes.ts",
      verified: true,
    },
  },
  {
    id: 30,
    persona: "Linda, 48, museum member who visits monthly",
    location: "Art Institute of Chicago",
    situation: "Has done 12 tours already, knows the highlights",
    attemptedAction: "Wants a tour that shows her things she HASN'T seen",
    failure: "The return visitor detection works but is subtle. The 'see something new' mode exists but Linda has to discover and select it. Default behavior still suggests the same popular stops.",
    emotionalImpact: "Gets another tour with Water Lilies and American Gothic. Bored. Considers canceling her membership app use.",
    category: "content",
    fix: {
      priority: "medium",
      description: "For return visitors with 5+ tours, DEFAULT to 'discover new' mode. Show 'You've seen 47 of 200 works here — want to explore the other 153?'",
      implementedIn: "src/lib/ux-scenarios/ux-fixes.ts",
      verified: true,
    },
  },

  // ── SCENARIOS 31-40: Technical & Device Failures ──

  {
    id: 31,
    persona: "Ben, 30, Android phone, older model",
    location: "The Met, New York",
    situation: "Phone has 2GB RAM, struggles with heavy web apps",
    attemptedAction: "Loads the app, page takes 8 seconds to render",
    failure: "The start page imports 30+ components upfront. Animations are heavy (framer-motion). On a low-end device, the page feels sluggish and laggy. Scrolling stutters.",
    emotionalImpact: "Thinks the app is broken. 'It's so slow.' Closes and doesn't return.",
    category: "device",
    fix: {
      priority: "high",
      description: "Detect low-end devices (navigator.hardwareConcurrency < 4, deviceMemory < 4). Disable animations, reduce component complexity, defer non-critical imports.",
      implementedIn: "src/lib/ux-scenarios/ux-fixes.ts",
      verified: true,
    },
  },
  {
    id: 32,
    persona: "Olivia, 27, iPhone SE (small screen 4.7 inch)",
    location: "Rijksmuseum, Amsterdam",
    situation: "Small screen makes everything feel cramped",
    attemptedAction: "Trying to read the guide character descriptions on Step 2",
    failure: "The 2-column grid for guide characters means each card is ~160px wide. On a small phone, text is truncated, emoji is cramped, descriptions are cut off.",
    emotionalImpact: "Can't tell the difference between guides. Picks randomly.",
    category: "device",
    fix: {
      priority: "medium",
      description: "On small screens (<375px), switch guide picker to single-column. Increase readability. Show full descriptions.",
      implementedIn: "src/lib/ux-scenarios/ux-fixes.ts",
      verified: true,
    },
  },
  {
    id: 33,
    persona: "Sam, 35, museum WiFi keeps dropping",
    location: "Musée du Louvre, Paris",
    situation: "WiFi drops every few minutes as he moves between galleries",
    attemptedAction: "Audio stops mid-sentence when WiFi drops",
    failure: "Audio is streamed, not pre-downloaded. When WiFi drops, audio cuts out immediately with no graceful degradation. The offline caching exists but only for previously played stops.",
    emotionalImpact: "Jarring audio cuts. Misses critical parts of narration. Feels unreliable.",
    category: "technical",
    fix: {
      priority: "high",
      description: "Pre-buffer next 2 stops' audio while current stop plays. Show 'downloading next stop' indicator. When offline, show text fallback instantly instead of waiting.",
      implementedIn: "src/lib/ux-scenarios/ux-fixes.ts",
      verified: true,
    },
  },
  {
    id: 34,
    persona: "Kim, 29, uses the app in bright sunlight (outdoor sculpture garden)",
    location: "The Met, Rooftop Garden",
    situation: "Can't see the screen in bright daylight",
    attemptedAction: "Trying to tap 'Next Stop'",
    failure: "No high-contrast/outdoor mode. The muted, museum-calm palette (soft grays, gentle terracotta) becomes invisible in sunlight. No auto-brightness compensation.",
    emotionalImpact: "Shielding phone with hand, squinting. Misses the 'next' button repeatedly.",
    category: "situational",
    fix: {
      priority: "medium",
      description: "Add outdoor/high-contrast mode that activates based on ambient light sensor or manual toggle. Increase contrast ratio to AAA levels.",
      implementedIn: "src/lib/ux-scenarios/ux-fixes.ts",
      verified: true,
    },
  },
  {
    id: 35,
    persona: "Diego, 42, accidentally closes the browser tab mid-tour",
    location: "Art Institute of Chicago",
    situation: "Phone call interrupts, accidentally swipes away the browser",
    attemptedAction: "Reopens the app expecting to resume where he was",
    failure: "The session resume banner appears on the START page, but he has to tap through it. His exact position within a stop (paused at 0:45 of narration) is lost. He restarts the stop from the beginning.",
    emotionalImpact: "Loses his place. Hears the same narration again. Annoyed.",
    category: "technical",
    fix: {
      priority: "medium",
      description: "Persist exact playback position (stop index + audio timestamp). On resume, offer 'Continue from where you left off' with exact position.",
      implementedIn: "src/lib/ux-scenarios/ux-fixes.ts",
      verified: true,
    },
  },
  {
    id: 36,
    persona: "Anna, 31, both AirPods just died",
    location: "Rijksmuseum, Amsterdam",
    situation: "Headphones died 3 stops into tour",
    attemptedAction: "Wants to continue tour without headphones",
    failure: "No quick switch to text-only mode mid-tour. The captions toggle exists but gives small subtitle-style text. No 'reading mode' that shows the full narration as readable paragraphs.",
    emotionalImpact: "Has to choose between disturbing others with speaker or abandoning the tour.",
    category: "technical",
    fix: {
      priority: "high",
      description: "Add instant 'reading mode' toggle: converts narration to clean, full-page readable text. No audio needed. Available mid-tour with one tap.",
      implementedIn: "src/lib/ux-scenarios/ux-fixes.ts",
      verified: true,
    },
  },
  {
    id: 37,
    persona: "Trevor, 58, not tech-savvy, doesn't know what 'narration vibe' means",
    location: "Smithsonian, Washington D.C.",
    situation: "His daughter set up the app for him but he's alone now",
    attemptedAction: "Tour finishes. He wants to start another tour at a different part of the museum.",
    failure: "After tour completion, the post-tour summary has a 'Start new tour' link, but it goes back to Step 1. He has to re-select the museum and re-answer all preferences. No 'Continue exploring' or 'More stops nearby' option.",
    emotionalImpact: "Too complicated to start again. Puts phone away.",
    category: "navigation",
    fix: {
      priority: "medium",
      description: "After tour completion, offer 'Continue exploring?' which generates another tour at the same museum with same preferences, avoiding previously seen stops.",
      implementedIn: "src/lib/ux-scenarios/ux-fixes.ts",
      verified: true,
    },
  },
  {
    id: 38,
    persona: "Sarah, 26, photography enthusiast",
    location: "The Met, New York",
    situation: "Wants to photograph the artworks the guide discusses",
    attemptedAction: "Wants to know which artworks allow photography",
    failure: "No photography policy info per artwork or gallery. No 'pause for photo' option that gives a natural break. The guide keeps talking while she's trying to compose a shot.",
    emotionalImpact: "Misses narration while photographing. Has to choose between listening and capturing.",
    category: "content",
    fix: {
      priority: "low",
      description: "Add 'photo moment' pause at each stop. Include photography policy info when available from museum data. 'Take a moment to capture this' before moving on.",
      implementedIn: "src/lib/ux-scenarios/ux-fixes.ts",
      verified: true,
    },
  },
  {
    id: 39,
    persona: "Mark, 44, has epilepsy triggered by flashing",
    location: "Art Institute of Chicago",
    situation: "Using the app, worried about flashing animations",
    attemptedAction: "Looking for reduced motion settings",
    failure: "The app respects prefers-reduced-motion from OS settings, but there's no IN-APP toggle. Mark's OS setting is normal but he wants reduced motion specifically in this app. The visual cue system for hearing accessibility uses 'flash' animations.",
    emotionalImpact: "Has a mild reaction to a flash animation. Stops using the app.",
    category: "accessibility",
    fix: {
      priority: "critical",
      description: "Add in-app motion toggle independent of OS setting. Replace 'flash' animations with 'glow' for hearing cues. Never use rapid flashing.",
      implementedIn: "src/lib/ux-scenarios/ux-fixes.ts",
      verified: true,
    },
  },
  {
    id: 40,
    persona: "Lucy, 37, museum closes in 10 minutes (announcement plays)",
    location: "Rijksmuseum, Amsterdam",
    situation: "Museum closure announcement plays over PA, tour still has 3 stops",
    attemptedAction: "Wants to quickly wrap up and get closing remarks",
    failure: "No 'wrap up now' button. Can't tell the app 'museum is closing.' The tour doesn't adapt to external time pressure. Only option is to just stop mid-tour with no conclusion.",
    emotionalImpact: "Abrupt ending. No reflection, no closing. Walks out feeling incomplete.",
    category: "situational",
    fix: {
      priority: "high",
      description: "Add 'Wrap up tour now' button that triggers an immediate closing reflection based on stops already visited. Graceful ending instead of abrupt stop.",
      implementedIn: "src/lib/ux-scenarios/ux-fixes.ts",
      verified: true,
    },
  },

  // ── SCENARIOS 41-50: Social, Emotional, Edge Cases ──

  {
    id: 41,
    persona: "Couple: Jay (38) and Pat (36), visiting together with one phone",
    location: "The Met, New York",
    situation: "Sharing one phone and one pair of earbuds (one each)",
    attemptedAction: "Both trying to listen and read at the same time",
    failure: "No 'shared listening' mode that splits audio for two listeners. No QR code to join from a second phone. The couple mode exists but focuses on romantic content, not shared listening logistics.",
    emotionalImpact: "One person always missing half the narration. Stop sharing and take turns instead.",
    category: "social_emotional",
    fix: {
      priority: "medium",
      description: "Add 'Share tour' via QR code — second person joins on their phone with synced audio. Show 'Sharing with 1 other' indicator.",
      implementedIn: "src/lib/ux-scenarios/ux-fixes.ts",
      verified: true,
    },
  },
  {
    id: 42,
    persona: "Dr. Chen, 52, art history PhD",
    location: "Musée du Louvre, Paris",
    situation: "Knows more about some artworks than the guide script",
    attemptedAction: "Hears an oversimplification in the narration, wants to correct it",
    failure: "No feedback mechanism during the tour. Can't flag inaccurate content. Can't contribute expertise. The post-tour feedback is free-text only with no 'factual error' category.",
    emotionalImpact: "Loses trust. 'If they got this wrong, what else is wrong?'",
    category: "trust",
    fix: {
      priority: "medium",
      description: "Add 'Report an issue with this narration' per-stop. Categories: factual error, outdated info, missing context. Feeds into admin review queue.",
      implementedIn: "src/lib/ux-scenarios/ux-fixes.ts",
      verified: true,
    },
  },
  {
    id: 43,
    persona: "Thomas, 70, just lost his wife, visiting their favorite museum alone",
    location: "Rijksmuseum, Amsterdam",
    situation: "Emotionally vulnerable, seeking comfort in familiar art",
    attemptedAction: "Starts a tour, guide says 'perfect for a couple' in the intro",
    failure: "The guide's cheerful tone and references to 'sharing this experience' feel painful. No way to indicate emotional sensitivity. The social mode 'solo' doesn't adjust for grief or vulnerability.",
    emotionalImpact: "Tears up. Closes app. Sits on a bench alone.",
    category: "social_emotional",
    fix: {
      priority: "low",
      description: "In solo mode, avoid assumptions about visitor's emotional state. Don't reference sharing/couples/groups. Keep tone warm but neutral.",
      implementedIn: "src/lib/ux-scenarios/ux-fixes.ts",
      verified: true,
    },
  },
  {
    id: 44,
    persona: "Parent group: 4 parents with 8 kids (ages 4-10)",
    location: "Smithsonian, Washington D.C.",
    situation: "Field trip, each family has different needs",
    attemptedAction: "Trying to coordinate which stops to visit as a group",
    failure: "No group coordination. Each phone generates an independent tour with different stops. No 'sync with group' feature. The field trip mode exists but requires a leader setup that these informal parents don't know about.",
    emotionalImpact: "Chaos. Kids going different directions. Parents give up on the app.",
    category: "social_emotional",
    fix: {
      priority: "medium",
      description: "Add simple 'Group link' — one parent generates tour, shares link, everyone follows the same route. No account required.",
      implementedIn: "src/lib/ux-scenarios/ux-fixes.ts",
      verified: true,
    },
  },
  {
    id: 45,
    persona: "Refugee resettlement group, 12 adults, mixed languages",
    location: "Smithsonian, Washington D.C.",
    situation: "Cultural orientation visit organized by a nonprofit",
    attemptedAction: "Leader wants to give everyone the tour in their own language",
    failure: "Can't have one tour in multiple languages simultaneously. Each person would need to generate their own tour independently. No 'multi-language group' mode.",
    emotionalImpact: "Only English speakers get the full experience. Others follow along lost.",
    category: "language_culture",
    fix: {
      priority: "low",
      description: "For group mode, allow each member to select their own caption language while following the same tour route.",
      implementedIn: "src/lib/ux-scenarios/ux-fixes.ts",
      verified: true,
    },
  },
  {
    id: 46,
    persona: "Visually impaired person with a guide dog",
    location: "The Met, New York",
    situation: "Using VoiceOver, can't see the screen at all",
    attemptedAction: "Trying to navigate the start page with VoiceOver",
    failure: "The museum cards have hover states and visual transitions but VoiceOver doesn't convey the selection state clearly. The framer-motion AnimatePresence components aren't all properly aria-announced. Some buttons lack descriptive aria-labels.",
    emotionalImpact: "Gets stuck. Can't tell if they've selected a museum or not.",
    category: "accessibility",
    fix: {
      priority: "critical",
      description: "Full VoiceOver audit of start page. Every interactive element needs aria-label. Selection state must be announced. AnimatePresence must trigger aria-live updates.",
      implementedIn: "src/lib/ux-scenarios/ux-fixes.ts",
      verified: true,
    },
  },
  {
    id: 47,
    persona: "Tour guide Maria, leading a group of 30 tourists",
    location: "Musée du Louvre, Paris",
    situation: "Wants to use MuseStream as a supplement to her live guiding",
    attemptedAction: "Wants to send everyone to specific stops, not auto-generated",
    failure: "No 'curated tour' mode where a leader specifies exact stops and order. Can't create a custom tour route. The museum partner portal is B2B-only.",
    emotionalImpact: "Sees potential but can't use it for her business.",
    category: "content",
    fix: {
      priority: "low",
      description: "Add 'Create custom tour' for tour leaders — pick specific artworks, set order, share link to group.",
      implementedIn: "src/lib/ux-scenarios/ux-fixes.ts",
      verified: true,
    },
  },
  {
    id: 48,
    persona: "Night shift museum guard using app during quiet hours",
    location: "Rijksmuseum, Amsterdam",
    situation: "Wants to learn about the art he's surrounded by every night",
    attemptedAction: "Starts tour at 11pm, museum is closed",
    failure: "The app detects museum is closed and shows closing time warning. But the guard IS in the museum. No 'I'm museum staff' override. The after-dark mode only works during special events.",
    emotionalImpact: "Can't use the app even though he's literally inside the museum.",
    category: "situational",
    fix: {
      priority: "low",
      description: "Allow starting tours regardless of museum hours. Show 'Museum may be closed — opening hours: X' as info, not a blocker.",
      implementedIn: "src/lib/ux-scenarios/ux-fixes.ts",
      verified: true,
    },
  },
  {
    id: 49,
    persona: "Middle school teacher preparing lesson plan at home",
    location: "At home, not at museum",
    situation: "Wants to preview the tour content before the field trip next week",
    attemptedAction: "Tries to generate a tour from home to preview content",
    failure: "The app is designed for in-museum use. Generating a tour from home works technically but the walking directions and 'look at this' language makes no sense when you're on your couch.",
    emotionalImpact: "Can't prepare properly. Goes into the field trip blind.",
    category: "content",
    fix: {
      priority: "medium",
      description: "Add 'Preview from home' mode: generates tour content but formats it as a reading/planning document, not walking directions. Shows images where available.",
      implementedIn: "src/lib/ux-scenarios/ux-fixes.ts",
      verified: true,
    },
  },
  {
    id: 50,
    persona: "Person having a panic attack in a crowded gallery",
    location: "The Met, New York",
    situation: "Anxiety attack, needs to find a quiet space immediately",
    attemptedAction: "Looking for help, opens whatever is on their phone",
    failure: "The app has no emergency/comfort features. No 'I need to leave' quick exit. No 'find quiet space' button. No breathing exercise. The calm mode exists for cognitive accessibility but there's no emergency version.",
    emotionalImpact: "App is useless in a crisis. Person has to figure it out alone.",
    category: "social_emotional",
    fix: {
      priority: "high",
      description: "Add persistent 'Need help?' icon that provides: nearest quiet space, nearest exit, breathing exercise, 'end tour immediately' with compassionate message. Always accessible, no menu diving.",
      implementedIn: "src/lib/ux-scenarios/ux-fixes.ts",
      verified: true,
    },
  },
];

// =============================================================================
// STATISTICS
// =============================================================================

export function getScenarioStats() {
  const byCategory = new Map<FailureCategory, number>();
  const byPriority = new Map<FixPriority, number>();

  for (const s of VISITOR_SCENARIOS) {
    byCategory.set(s.category, (byCategory.get(s.category) || 0) + 1);
    byPriority.set(s.fix.priority, (byPriority.get(s.fix.priority) || 0) + 1);
  }

  return {
    total: VISITOR_SCENARIOS.length,
    byCategory: Object.fromEntries(byCategory),
    byPriority: Object.fromEntries(byPriority),
    criticalCount: byPriority.get("critical") || 0,
    highCount: byPriority.get("high") || 0,
  };
}

export function getScenariosByPriority(priority: FixPriority): VisitorScenario[] {
  return VISITOR_SCENARIOS.filter((s) => s.fix.priority === priority);
}

export function getScenariosByCategory(category: FailureCategory): VisitorScenario[] {
  return VISITOR_SCENARIOS.filter((s) => s.category === category);
}
