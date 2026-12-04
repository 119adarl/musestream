/**
 * =============================================================================
 * TEMPLATE TOUR GENERATOR — Works with MINIMAL Museum Data
 * =============================================================================
 *
 * When the universal museum provider can't extract enough detailed exhibit data,
 * this generator creates a structured tour using only:
 *   - Museum name, city, and type
 *   - Gallery/section names (if available)
 *   - Any partial exhibit data discovered
 *
 * Museum type is detected from name keywords, website content, and Wikipedia
 * categories. Each type gets a different narrative progression:
 *   - Art museum:       Old Masters → Modern → Contemporary
 *   - History museum:   Ancient → Medieval → Modern
 *   - Science museum:   Space → Biology → Physics → Technology
 *   - Natural history:  Geological → Biological → Anthropological
 *   - General/unknown:  Highlights → Hidden Gems → Must-See
 *
 * All stops are labeled "general-context" with explicit disclaimers.
 * Template tours use a LOWER quality gate threshold.
 *
 * =============================================================================
 */

import type {
  VisitPlan,
  VisitPlanStop,
  TourConflict,
  TourStopNarrative,
  NarrativeRole,
  EmotionalIntent,
  RhythmProfile,
  TourActNumber,
  ExistentialContext,
  TemporalModulation,
  StopPersonalization,
  VisitorMirroring,
  SpatialNarrative,
  GuideConfidence,
  CognitiveLoadProfile,
  MemoryAnchor,
  DataProvenance,
  ProvenanceInfo,
  StopEmotionalTone,
} from "@/types/tour";

// =============================================================================
// MUSEUM TYPE DETECTION
// =============================================================================

export type MuseumType =
  | "art"
  | "history"
  | "science"
  | "natural-history"
  | "general";

const TYPE_KEYWORDS: Record<MuseumType, string[]> = {
  art: [
    "art", "arte", "kunst", "beaux-arts", "gallery", "galleria", "galerie",
    "painting", "sculpture", "modern art", "contemporary art", "fine art",
    "musée d'art", "museo de arte", "kunstmuseum", "pinacoteca",
  ],
  history: [
    "history", "historical", "historia", "histoire", "geschicht",
    "war", "military", "maritime", "archaeological", "archaeology",
    "civilization", "heritage", "national museum",
  ],
  science: [
    "science", "technology", "ciencia", "wissenschaft", "tech",
    "space", "aviation", "physics", "engineering", "discovery",
    "exploratorium", "planetarium",
  ],
  "natural-history": [
    "natural history", "natural science", "nature", "naturkunde",
    "histoire naturelle", "historia natural",
    "paleontology", "dinosaur", "zoology", "botanical", "geology",
  ],
  general: [],
};

/**
 * Detect museum type from name, description, and optional Wikipedia categories.
 */
export function detectMuseumType(
  name: string,
  description?: string,
  wikiCategories?: string[],
): MuseumType {
  const haystack = [
    name,
    description ?? "",
    ...(wikiCategories ?? []),
  ].join(" ").toLowerCase();

  const scores: Record<MuseumType, number> = {
    art: 0,
    history: 0,
    science: 0,
    "natural-history": 0,
    general: 0,
  };

  for (const [type, keywords] of Object.entries(TYPE_KEYWORDS) as [MuseumType, string[]][]) {
    for (const kw of keywords) {
      if (haystack.includes(kw)) {
        scores[type] += kw.includes(" ") ? 2 : 1;
      }
    }
  }

  // Natural history must beat generic "history" — check compound term first
  if (scores["natural-history"] > 0 && scores["natural-history"] >= scores.history) {
    return "natural-history";
  }

  const best = (Object.entries(scores) as [MuseumType, number][])
    .filter(([t]) => t !== "general")
    .sort((a, b) => b[1] - a[1])[0];

  if (best && best[1] > 0) return best[0];
  return "general";
}

// =============================================================================
// TEMPLATE STOP DEFINITIONS — per museum type
// =============================================================================

interface TemplateStopSeed {
  title: string;
  sectionHint: string;
  narrativeRole: NarrativeRole;
  emotionalIntent: EmotionalIntent;
  rhythm: RhythmProfile;
  act: TourActNumber;
  walkingInstruction: string;
  whyThisMatters: string;
  whatToNotice: string;
  humanStory: string;
  emotionalHook: string;
  spokenNarration: string;
  existential: ExistentialContext;
  temporalCue: string;
  temporalScale: "compress" | "stretch" | "juxtapose";
  spatialCue: string;
  memoryAnchor: string;
  conflict?: TourConflict;
}

const ART_MUSEUM_STOPS: TemplateStopSeed[] = [
  {
    title: "The Grand Entrance",
    sectionHint: "Main Hall",
    narrativeRole: "orientation",
    emotionalIntent: "awe",
    rhythm: "standard",
    act: 1,
    walkingInstruction: "Head through the main entrance and pause in the central hall. Take in the architecture before we begin.",
    whyThisMatters: "Every great museum tells a story through its entrance — the architects designed this space to shift your mindset from the everyday world to a place of contemplation.",
    whatToNotice: "I don't have specific details about every piece in this entrance hall, but look at how the space itself was designed to welcome you — the proportions, the light, the way your eyes are drawn inward.",
    humanStory: "Someone dreamed this building into existence. They imagined thousands of visitors standing right where you're standing, feeling that first moment of possibility.",
    emotionalHook: "That shift you feel — from the busy street to this calm interior — that's intentional. The building is already telling you something.",
    spokenNarration: "Stand with me here for a moment. Before we see a single painting or sculpture, I want you to notice this space itself. Someone designed every proportion of this hall to make you feel a certain way — to slow you down, to shift your attention. I don't have the architect's name handy, but their intention is written into every surface. That feeling you get right now? That's the museum already working on you. Let's carry that openness with us.",
    existential: { whyMade: "This space was built to create a threshold between ordinary life and encounters with beauty and meaning." },
    temporalCue: "Centuries of human creativity are gathered under this roof.",
    temporalScale: "compress",
    spatialCue: "Notice how the ceiling height changes your sense of scale — you feel smaller, and that's by design.",
    memoryAnchor: "The museum as a time machine — you step through the door and centuries collapse around you.",
  },
  {
    title: "Early Masters & Foundations",
    sectionHint: "Classical & Renaissance Galleries",
    narrativeRole: "foreshadowing",
    emotionalIntent: "curiosity",
    rhythm: "standard",
    act: 1,
    walkingInstruction: "Head to the older collections — look for rooms with religious paintings, gold leaf, or dramatic lighting.",
    whyThisMatters: "The oldest works in any art museum reveal what people once believed was worth preserving — mostly devotion, power, and the promise of eternity.",
    whatToNotice: "Look for the gold backgrounds in early paintings — that gold wasn't decorative, it represented divine light. The artists weren't being lavish; they were being literal.",
    humanStory: "These artists were often anonymous craftspeople who spent years grinding pigments and mixing oils. The idea of the 'artist as genius' hadn't been invented yet.",
    emotionalHook: "Imagine spending your entire life creating beauty, knowing your name would never be remembered — only the saint or king you painted.",
    spokenNarration: "Let me take you to where it all began. These older works might seem distant at first, but here's what I love about them — they show us what an entire civilization thought was worth keeping forever. Look for the gold in the backgrounds. That's not decoration. Those artists believed they were painting actual divine light. I may not know every piece here by name, but I can tell you this: the people who made these spent lifetimes mastering their craft, often without ever signing their work. Imagine that kind of devotion.",
    existential: { whyThen: "In an age before photography or printing, these works were the only way to preserve faces, stories, and beliefs for future generations." },
    temporalCue: "These works are five, six, seven hundred years old — and they're still teaching us.",
    temporalScale: "compress",
    spatialCue: "These rooms are often smaller and more intimate — the scale matches the personal devotion that created these works.",
    memoryAnchor: "Anonymous hands painting divine light — devotion without fame.",
    conflict: {
      type: "cultural",
      label: "The Anonymous Artist Paradox",
      narration: "We celebrate artistic genius today, but many of the greatest works in these rooms were made by people whose names were deliberately left off. The question is: did we lose something when art became about the artist instead of the art?",
      uncertaintyAcknowledgment: "Historians differ on how much that anonymity was a choice, and it remains an open question what was gained or lost.",
    },
  },
  {
    title: "The Height of Craft",
    sectionHint: "17th–19th Century Galleries",
    narrativeRole: "deep-dive",
    emotionalIntent: "intimacy",
    rhythm: "immersive",
    act: 2,
    walkingInstruction: "Move deeper into the museum — you're looking for the larger galleries with grand-scale paintings and sculpture.",
    whyThisMatters: "This is where art became a conversation between individuals. Artists started signing their work, arguing with each other across canvases, and pushing technique to its limits.",
    whatToNotice: "Look at the eyes in any portrait here. The best painters could make you feel like someone is actually looking back at you across centuries.",
    humanStory: "Behind every masterwork was a messy, complicated life — debts, rivalries, passionate love affairs, and obsessive perfectionism.",
    emotionalHook: "When you lock eyes with a portrait painted three hundred years ago, you're experiencing exactly what the artist intended — a moment of human connection across time.",
    spokenNarration: "Now we're getting to the heart of things. Walk slowly through here with me. These galleries represent a time when artists stopped being anonymous craftspeople and became celebrities, rebels, even outcasts. Find a portrait — any portrait — and look at the eyes. I mean really look. The greatest painters could capture something in a gaze that makes you feel seen by someone who died centuries ago. I can't tell you the specific stories behind every canvas in this room, but I can tell you this: behind each one was a complicated, passionate human being who poured everything into this moment.",
    existential: { whyStillMatters: "These works endure because they capture something timeless about human expression — the need to be seen, remembered, and understood." },
    temporalCue: "Lock eyes with any portrait here and three centuries evaporate.",
    temporalScale: "stretch",
    spatialCue: "The galleries get larger here — the art demanded more room to breathe, more wall space to command your attention.",
    memoryAnchor: "Eyes that follow you — a three-hundred-year-old gaze that still connects.",
  },
  {
    title: "Breaking the Rules",
    sectionHint: "Impressionism & Early Modern",
    narrativeRole: "contrast",
    emotionalIntent: "tension",
    rhythm: "standard",
    act: 2,
    walkingInstruction: "Look for where the colors get brighter and the brushstrokes get visible — you're entering the modern era.",
    whyThisMatters: "This is where artists decided the old rules weren't enough. They stopped trying to paint what things looked like and started painting what things felt like.",
    whatToNotice: "Stand close to a painting and then step back. The magic of impressionism is that the blur becomes clarity — your brain does the finishing work.",
    humanStory: "The first impressionists were laughed out of the official exhibitions. Critics called their work sloppy, unfinished, even insulting. Those 'failures' changed art forever.",
    emotionalHook: "Every revolution starts with someone brave enough to fail in public. These artists risked everything to paint truth instead of beauty.",
    spokenNarration: "Here's where things get exciting. Notice the shift — the colors get brighter, the brushstrokes get bolder, the subjects get more personal. This is rebellion on canvas. The artists in these rooms were told their work was ugly, unfinished, a joke. They showed it anyway. Come close to any painting here — see those thick, visible strokes? Now step back. Watch what happens. Your eyes blend everything together and suddenly the whole scene comes alive. That's not sloppiness — that's genius. These artists trusted your brain to finish the painting.",
    existential: { whyHere: "These works hang in museums today precisely because they were initially rejected — their defiance became their legacy." },
    temporalCue: "What was mocked in 1874 is priceless in today's gallery.",
    temporalScale: "juxtapose",
    spatialCue: "You might notice the light changes in these rooms — many museums light impressionist galleries to mimic the natural light the artists were chasing.",
    memoryAnchor: "Rejection letters turned into museum walls — defiance as legacy.",
  },
  {
    title: "A Moment of Silence",
    sectionHint: "Gallery Transition",
    narrativeRole: "synthesis",
    emotionalIntent: "reflection",
    rhythm: "standard",
    act: 2,
    walkingInstruction: "Find a quiet spot between galleries. A bench would be perfect.",
    whyThisMatters: "Sometimes the best thing a guide can do is stop talking. You've taken in a lot. Let it settle.",
    whatToNotice: "Look around at the other visitors. Everyone is having a different experience with the same art.",
    humanStory: "Museums are one of the last places where strangers share a space in complete silence, each having a deeply personal experience.",
    emotionalHook: "In a world of constant noise, a museum is a sanctuary. Honor that for a moment.",
    spokenNarration: "I'm going to be quiet now. You've seen a lot. Let's just... stop. Look around you. Notice the other visitors. Everyone here is having a completely different experience with the same art. That person over there might be remembering someone they lost. That one might be seeing their favorite color in a new way. Take a breath. Really see this place. I'll wait.",
    existential: { whyStillMatters: "In an age of constant stimulation, the museum offers something rare: permission to simply be present with beauty." },
    temporalCue: "Take a breath. Really see it. I'll wait.",
    temporalScale: "stretch",
    spatialCue: "From this vantage point, you can see how the museum flows from one era to the next — each room a different chapter.",
    memoryAnchor: "Strangers in shared silence — a museum full of private universes.",
  },
  {
    title: "Into the Unknown",
    sectionHint: "Modern & Contemporary Wing",
    narrativeRole: "emotional-peak",
    emotionalIntent: "discomfort",
    rhythm: "immersive",
    act: 2,
    walkingInstruction: "Head toward the contemporary galleries — the rooms with larger, bolder, sometimes puzzling works.",
    whyThisMatters: "Contemporary art doesn't ask you to admire it. It asks you to confront something — an idea, an emotion, sometimes your own discomfort.",
    whatToNotice: "Notice your first reaction to each piece. If something confuses or annoys you, stay with it longer. That reaction IS the art working.",
    humanStory: "Many contemporary artists are responding to real trauma — wars, injustice, displacement, loss. The work that looks 'easy' often comes from the hardest experiences.",
    emotionalHook: "Art that makes you uncomfortable is art that's asking you a question you haven't answered yet.",
    spokenNarration: "Now comes the part where some people get nervous. Contemporary art. The stuff that makes people say 'my kid could do that.' Here's what I've learned as a guide: if a piece makes you uncomfortable or confused, stay with it. That discomfort? That's the art doing exactly what it's supposed to do. It's asking you a question you haven't figured out how to answer yet. I may not know every artist in this wing, but I know this: the work that looks the simplest often comes from the deepest pain. Don't look away too quickly.",
    existential: { whyMade: "These works exist because someone needed to process experiences too large for words — war, displacement, injustice, love." },
    temporalCue: "Some of these works were made within your lifetime — they're speaking directly to your world.",
    temporalScale: "juxtapose",
    spatialCue: "Contemporary galleries are often vast, white, minimal — the emptiness forces you to confront the work without distraction.",
    memoryAnchor: "Discomfort as dialogue — art asking questions you can't answer yet.",
    conflict: {
      type: "cultural",
      label: "What Counts as Art?",
      narration: "Scholars and critics still argue fiercely about this. Some say anything in a museum is art by definition. Others say the label has lost all meaning. There's no right answer — but your reaction to these pieces is itself a kind of answer.",
      uncertaintyAcknowledgment: "Scholars disagree on where the line sits, and it may stay an open question.",
    },
  },
  {
    title: "Hidden Treasures",
    sectionHint: "Lesser-Visited Galleries",
    narrativeRole: "deep-dive",
    emotionalIntent: "intimacy",
    rhythm: "immersive",
    act: 3,
    walkingInstruction: "Let's wander away from the crowds. Look for smaller rooms, side galleries, or upstairs sections that most visitors skip.",
    whyThisMatters: "Every museum has corners that only the curious find. The famous pieces draw the crowds, but the real discoveries happen in the quiet rooms.",
    whatToNotice: "In quieter galleries, you can get closer to the work. Notice details you'd miss from behind a crowd.",
    humanStory: "Some of the finest works in any museum are the ones nobody stops to look at. They're waiting patiently for someone like you.",
    emotionalHook: "The best conversations happen in quiet rooms. The best art experiences do too.",
    spokenNarration: "Come with me to where the crowds thin out. This is my favorite part of any museum — the rooms that most visitors walk right past. Here's a secret: the famous pieces are famous for many reasons, and not all of them have to do with quality. Some of the most extraordinary works in any collection are the ones nobody stops to see. They're just... waiting. So let's give them a moment. Pick anything that catches your eye. Stand with it. You might be the first person today who really looked.",
    existential: { whyHere: "These works survive in museum collections because curators saw value that the public hasn't discovered yet — gems hiding in plain sight." },
    temporalCue: "This piece has been waiting patiently — maybe years — for someone to truly see it.",
    temporalScale: "stretch",
    spatialCue: "The smaller scale of these rooms creates intimacy — it's just you and the work, face to face.",
    memoryAnchor: "A masterpiece with no crowd — waiting patiently for you.",
  },
  {
    title: "Carrying It With You",
    sectionHint: "Near the Exit",
    narrativeRole: "cooldown",
    emotionalIntent: "reflection",
    rhythm: "standard",
    act: 3,
    walkingInstruction: "Start heading back toward the museum entrance. Walk slowly — this is your last chance to look.",
    whyThisMatters: "A tour isn't over when the guide stops talking. It's over when you stop thinking about what you saw.",
    whatToNotice: "As you walk back, notice which works pull your gaze. Your subconscious is telling you what mattered most.",
    humanStory: "Every person who walks through a museum leaves with a different painting in their heart. That's the real collection — the one visitors carry home.",
    emotionalHook: "The art you remember tomorrow is the art that found something in you. Not the other way around.",
    spokenNarration: "What we've really seen today isn't just art — it's centuries of people trying to make sense of being alive. From the anonymous craftspeople painting divine light, through the rebels who dared to paint differently, to the contemporary artists asking questions we can't answer. This matters today because those same struggles — identity, beauty, meaning, defiance — are exactly what we face right now. Thank you for walking with me. I mean that. Pick one thing you saw today and tell someone about it tonight. That's how art stays alive — not in museums, but in conversations.",
    existential: { whyStillMatters: "Art endures because each new viewer brings fresh meaning. The museum's collection is renewed every time someone walks through and truly looks." },
    temporalCue: "Everything we've seen — centuries compressed into a single afternoon — will keep unfolding in your memory.",
    temporalScale: "compress",
    spatialCue: "Walking back toward the entrance, you're crossing the threshold again — but you're leaving as a slightly different person than you entered.",
    memoryAnchor: "The invisible museum — the collection of moments you carry home in your memory.",
  },
];

const HISTORY_MUSEUM_STOPS: TemplateStopSeed[] = [
  {
    title: "Where It All Began",
    sectionHint: "Ancient & Early History",
    narrativeRole: "orientation",
    emotionalIntent: "awe",
    rhythm: "standard",
    act: 1,
    walkingInstruction: "Start at the beginning — most history museums are laid out chronologically. Head for the oldest collections.",
    whyThisMatters: "Every history museum starts with the same question: where did we come from? The objects here are the earliest answers humanity could offer.",
    whatToNotice: "Look at the scale of ancient objects — they're often smaller than you'd expect. People held these in their hands thousands of years ago.",
    humanStory: "Every artifact here was once someone's everyday object — a tool, a decoration, a prayer. We turned their ordinary into our extraordinary.",
    emotionalHook: "Hold your hand near any ancient object. The distance between your hand and theirs is measured in millennia, but the human need that made it is identical.",
    spokenNarration: "Stand with me at the beginning. These are some of the oldest things you'll ever be in a room with. I may not know every artifact here by name, but I know this: each one was made by hands not so different from yours. Someone shaped this, used it, valued it. And here it is, thousands of years later, still telling its story. That's not just history — that's a kind of immortality.",
    existential: { whyMade: "These objects were created out of basic human needs — survival, communication, worship, beauty — the same drives that shape us today." },
    temporalCue: "These objects have been waiting thousands of years to tell you their story.",
    temporalScale: "compress",
    spatialCue: "Notice how history museums often start underground or on lower floors — you literally descend into the past.",
    memoryAnchor: "Hands across millennia — your hand hovering where theirs once gripped.",
  },
  {
    title: "Empires Rise",
    sectionHint: "Classical Civilizations",
    narrativeRole: "foreshadowing",
    emotionalIntent: "curiosity",
    rhythm: "standard",
    act: 1,
    walkingInstruction: "Move forward through time — look for sections on major civilizations, empires, or early states.",
    whyThisMatters: "The transition from small communities to vast empires is one of the most dramatic stories in human history — and it keeps repeating.",
    whatToNotice: "Look for objects that show power: crowns, weapons, monumental sculptures. Then look for the everyday objects nearby — they tell you who actually lived in those empires.",
    humanStory: "Every empire was built by ordinary people who never asked to be part of something grand. Their stories are in the small objects, not the grand ones.",
    emotionalHook: "The gap between a king's crown and a farmer's tool tells you everything about how power works — then and now.",
    spokenNarration: "Now we're moving into the age of empires. Look around — you'll see objects of power and objects of daily life, side by side. That contrast tells the real story. I don't have every label memorized here, but here's what I want you to see: the crown and the cooking pot are equally important. One tells you who ruled. The other tells you how people actually lived. Which story matters more? That's a question historians are still arguing about.",
    existential: { whyThen: "Empires emerged when agricultural surplus created hierarchies — a handful of people started deciding the fate of millions." },
    temporalCue: "Empires that lasted centuries are compressed into a single display case.",
    temporalScale: "compress",
    spatialCue: "The galleries tend to expand here — mirroring how civilizations grew in scale and ambition.",
    memoryAnchor: "A crown next to a cooking pot — power and daily life, inches apart.",
    conflict: {
      type: "historical",
      label: "Whose History Gets Told?",
      narration: "Most of what we know about ancient empires comes from the powerful — they're the ones who could afford to write things down. Scholars continue to debate how to recover the stories of everyone else.",
      uncertaintyAcknowledgment: "The surviving evidence is uneven, so much of this remains debated — we may never know the full picture.",
    },
  },
  {
    title: "The World Changes",
    sectionHint: "Revolutions & Transformations",
    narrativeRole: "deep-dive",
    emotionalIntent: "tension",
    rhythm: "immersive",
    act: 2,
    walkingInstruction: "Look for sections on major turning points — revolutions, wars, industrial change, or social movements.",
    whyThisMatters: "History isn't a smooth flow — it lurches forward through crises. The most important moments are often the most violent and disruptive.",
    whatToNotice: "Look for personal objects from periods of upheaval — letters, diaries, photographs. They humanize the statistics.",
    humanStory: "Behind every revolution is someone who decided the world as it was wasn't acceptable anymore. These rooms are full of that defiant energy.",
    emotionalHook: "Every freedom you enjoy was fought for by someone who could have stayed quiet. These objects are evidence of their courage.",
    spokenNarration: "Here's where history gets uncomfortable — and honest. These sections deal with the moments when everything changed. Wars. Revolutions. Upheavals. I may not know every artifact's full story, but I can tell you this: look for the personal objects. The official records tell you what happened. A letter home tells you what it felt like. That's the difference between history and memory. Both are in these cases.",
    existential: { whyStillMatters: "The struggles for justice, freedom, and dignity that shaped these events are ongoing — their echoes are in today's headlines." },
    temporalCue: "A single letter from the front lines can make a century-old conflict feel like yesterday.",
    temporalScale: "stretch",
    spatialCue: "These galleries often feel heavier — lower light, more enclosure. The architecture mirrors the weight of what's being shown.",
    memoryAnchor: "A handwritten letter home — the private voice inside the official record.",
  },
  {
    title: "Quiet Reflection",
    sectionHint: "Gallery Transition",
    narrativeRole: "synthesis",
    emotionalIntent: "reflection",
    rhythm: "standard",
    act: 2,
    walkingInstruction: "Find a quiet corner. Sit if you can.",
    whyThisMatters: "History can be overwhelming. Sometimes you need to stop and let the stories settle before you can hear the next one.",
    whatToNotice: "Let's stop talking for a moment and just look.",
    humanStory: "Museums are one of the few places left where we collectively acknowledge the weight of what came before us.",
    emotionalHook: "In a world of constant noise, a museum is permission to feel the weight of time.",
    spokenNarration: "I'm going to be quiet now. Just take it in. No words for this one. Just... be here with it. Sometimes the best thing a guide can do is shut up. This is one of those times. Take a breath. Really see it. I'll wait.",
    existential: { whyHere: "These objects are gathered here as evidence — proof of human resilience, cruelty, creativity, and hope." },
    temporalCue: "Take a breath. Really see it. I'll wait.",
    temporalScale: "stretch",
    spatialCue: "From here, you can see both directions — the past we've walked through and the future ahead.",
    memoryAnchor: "A pause between chapters — the silence where understanding lives.",
  },
  {
    title: "Living Memory",
    sectionHint: "Modern & Contemporary History",
    narrativeRole: "emotional-peak",
    emotionalIntent: "discomfort",
    rhythm: "immersive",
    act: 2,
    walkingInstruction: "Move into the more recent sections — 20th century and beyond.",
    whyThisMatters: "Recent history is the hardest to display because it's still alive — people in this room might remember these events firsthand.",
    whatToNotice: "Look for photographs and film footage. These are the first eras where we can see actual faces, not just artists' interpretations.",
    humanStory: "Someone walking through this museum today might have lived through the events displayed on these walls. History is never just the past.",
    emotionalHook: "The distance between 'history' and 'memory' is measured in lifetimes. In these rooms, that distance shrinks to nothing.",
    spokenNarration: "Now we're in living memory. This is where history stops being abstract and becomes personal. Someone in this room — maybe you — might remember these events. That changes everything. These aren't just artifacts anymore; they're evidence. I can't tell you the full story behind every display, but I can tell you this: the events documented here shaped the world you woke up in this morning. That's not ancient history. That's your inheritance.",
    existential: { whyStillMatters: "These events didn't end — their consequences are the world we live in right now." },
    temporalCue: "Your grandparents might have been there. This isn't ancient history — it's yesterday.",
    temporalScale: "juxtapose",
    spatialCue: "Modern history galleries often use multimedia — the shift from quiet cases to screens and sound mirrors the speed of recent change.",
    memoryAnchor: "The moment history becomes your own memory — when the display case holds your lifetime.",
    conflict: {
      type: "moral",
      label: "How We Remember Difficult History",
      narration: "Museums constantly struggle with how to present traumatic events. Too clinical and it feels cold. Too emotional and it can feel exploitative. There's no perfect answer — and that tension is part of what makes these spaces important.",
      uncertaintyAcknowledgment: "Curators and historians do not fully agree on the right balance; it remains an open question.",
    },
  },
  {
    title: "What Comes Next",
    sectionHint: "Near the Exit",
    narrativeRole: "cooldown",
    emotionalIntent: "reflection",
    rhythm: "standard",
    act: 3,
    walkingInstruction: "Head toward the exit, walking slowly.",
    whyThisMatters: "History doesn't end at the museum door. You're living in it right now.",
    whatToNotice: "As you leave, glance back at the timeline. You're standing at the very end of it — the most recent entry in a story that stretches back millennia.",
    humanStory: "Every person who walked through this museum is now part of its story. Including you.",
    emotionalHook: "You came to learn about the past. You're leaving as part of the future.",
    spokenNarration: "What we've really seen today is the story of us — from the first tools to the world we built with them. From small communities to global crises. This matters today because we're writing the next chapter right now, with the choices we make tomorrow. Thank you for walking with me through all of this. I mean that. Here's one thing to carry with you: the next time you hear someone say 'that's just the way things are,' remember what you saw here. Nothing was ever 'just the way things were.' Everything was made by people. And people can always make something different.",
    existential: { whyStillMatters: "History isn't a closed book — it's a conversation between the past and the present, and you're now part of it." },
    temporalCue: "All of human history — compressed into one afternoon — will keep unfolding in your life.",
    temporalScale: "compress",
    spatialCue: "Walking toward the exit, you cross back into the present — but now you carry the past with you.",
    memoryAnchor: "The unwritten chapter — you, walking out into the history that hasn't happened yet.",
  },
];

const SCIENCE_MUSEUM_STOPS: TemplateStopSeed[] = [
  {
    title: "The Wonder of Discovery",
    sectionHint: "Main Exhibition Hall",
    narrativeRole: "orientation",
    emotionalIntent: "awe",
    rhythm: "standard",
    act: 1,
    walkingInstruction: "Start in the main exhibition hall. Let the scale of it wash over you.",
    whyThisMatters: "Science museums exist because someone believed that understanding how the world works should be available to everyone, not just experts.",
    whatToNotice: "Look for the interactive exhibits — they're designed to spark the same curiosity that drives real scientific discovery.",
    humanStory: "Every exhibit here represents someone's 'eureka moment' — years of frustrated work suddenly clicking into place.",
    emotionalHook: "The same curiosity that made you walk in here is the same force that drives every scientific breakthrough.",
    spokenNarration: "Stand with me here and just look. Everything in this building exists because someone asked 'why?' or 'how?' and refused to stop until they found an answer. I may not know every exhibit here by heart, but I know this: the curiosity you feel right now is the exact same force that split the atom, mapped the genome, and put people on the moon. Let's see where it takes us.",
    existential: { whyMade: "Science museums were built to democratize knowledge — to give everyone access to the 'how' and 'why' of the universe." },
    temporalCue: "Centuries of discovery are compressed into these halls.",
    temporalScale: "compress",
    spatialCue: "The open floor plan of science museums invites exploration — there's no single 'right' path, just like real science.",
    memoryAnchor: "Curiosity as a superpower — the same force that drives you and drove every discoverer.",
  },
  {
    title: "The Cosmos Above",
    sectionHint: "Space & Astronomy",
    narrativeRole: "deep-dive",
    emotionalIntent: "awe",
    rhythm: "immersive",
    act: 1,
    walkingInstruction: "Look for the space or astronomy section — it's often one of the most dramatic areas.",
    whyThisMatters: "Looking outward into space was humanity's first act of pure curiosity — no survival need, just wonder.",
    whatToNotice: "Scale models are deceptive here. The actual distances involved are so vast that no model can truly represent them.",
    humanStory: "The first astronomers were just people lying on their backs, staring up, and deciding the lights above weren't random.",
    emotionalHook: "You are made of atoms that were forged inside stars that died before our sun was born. You are literally stardust visiting a museum.",
    spokenNarration: "Now let's look up — way up. The space section of any science museum always hits me the same way. Here's something worth sitting with: every atom in your body was forged inside a star that exploded billions of years ago. You're not just looking at space exhibits — you're stardust examining its own history. I may not know every spacecraft model here, but that fundamental fact connects you to everything in this room.",
    existential: { whyStillMatters: "Space exploration represents humanity's refusal to accept limits — the same impulse that drives all progress." },
    temporalCue: "The light from distant stars traveled for millions of years to reach your eyes tonight.",
    temporalScale: "compress",
    spatialCue: "Space galleries often use darkness and dramatic lighting to simulate the vastness of the cosmos.",
    memoryAnchor: "Stardust visiting a museum — you examining your own cosmic origin story.",
    conflict: {
      type: "technological",
      label: "The Cost of Reaching the Stars",
      narration: "Space exploration is thrilling but not free. Every rocket launch costs millions that could feed thousands. Scientists and ethicists still debate: is reaching for the stars a luxury or a necessity for human survival?",
      uncertaintyAcknowledgment: "The trade-off is still debated, and it's possible there is no single right answer.",
    },
  },
  {
    title: "Life Itself",
    sectionHint: "Biology & Life Sciences",
    narrativeRole: "contrast",
    emotionalIntent: "curiosity",
    rhythm: "standard",
    act: 2,
    walkingInstruction: "Head toward the biology or life sciences area.",
    whyThisMatters: "Understanding life means understanding ourselves — how we grow, adapt, fail, and persist.",
    whatToNotice: "Look for scale shifts — from whole organisms down to cells and molecules. The pattern of life repeats at every level.",
    humanStory: "Darwin spent eight years studying barnacles before he felt ready to publish his theory. Breakthroughs require patience most people can't imagine.",
    emotionalHook: "You share DNA with every living thing you see here. You're not separate from nature — you're nature examining itself.",
    spokenNarration: "From the unimaginably large to the unimaginably small. Life sciences are humbling because they remind you that you're not separate from nature — you ARE nature. You share DNA with trees, mushrooms, fish. I can't explain every exhibit here, but I can tell you the most important thing biology teaches us: everything alive is connected. And that includes you, standing here right now, made of the same basic ingredients as everything in these cases.",
    existential: { whyThen: "The study of life emerged when humans realized that understanding nature was key to understanding — and healing — themselves." },
    temporalCue: "Four billion years of evolution produced the brain you're using to read this label.",
    temporalScale: "compress",
    spatialCue: "Biology exhibits shift between macro and micro — whole ecosystems next to microscope views.",
    memoryAnchor: "Nature examining itself — you are the experiment and the scientist at once.",
  },
  {
    title: "The Quiet Moment",
    sectionHint: "Gallery Transition",
    narrativeRole: "synthesis",
    emotionalIntent: "reflection",
    rhythm: "quick-hit",
    act: 2,
    walkingInstruction: "Pause anywhere that feels right.",
    whyThisMatters: "Let's stop talking for a moment and just look.",
    whatToNotice: "Notice how the different sections connect — space, life, physics, technology — they're all different angles on the same universe.",
    humanStory: "The greatest scientists were the ones who saw connections between fields that everyone else kept separate.",
    emotionalHook: "Sometimes understanding arrives not through more information, but through quiet.",
    spokenNarration: "Let's stop talking for a moment and just look. No words for this one. Take a breath. The connections between everything we've seen — space, life, energy — they're not separate chapters. They're one story. I'll give you a moment to let that settle.",
    existential: { whyHere: "These exhibits are gathered together because the universe is one interconnected system — separation into 'subjects' is our invention." },
    temporalCue: "Take a breath. Really see it. I'll wait.",
    temporalScale: "stretch",
    spatialCue: "Transition spaces in science museums are designed as breathing room between dense information zones.",
    memoryAnchor: "The web of connection — every exhibit is a different window into the same universe.",
  },
  {
    title: "What We've Built",
    sectionHint: "Technology & Innovation",
    narrativeRole: "emotional-peak",
    emotionalIntent: "tension",
    rhythm: "immersive",
    act: 2,
    walkingInstruction: "Head to the technology or innovation section.",
    whyThisMatters: "Technology is applied curiosity — turning 'what if?' into 'what is.' But every invention has consequences its creator never imagined.",
    whatToNotice: "Look at how quickly technology evolves compared to biology — millennia of evolution vs. decades of invention.",
    humanStory: "Many of the most world-changing inventions were accidents. The inventor was looking for something completely different.",
    emotionalHook: "Every device in your pocket contains technology that would have been magic to someone standing in this museum a century ago.",
    spokenNarration: "Now let's see what curiosity built. Technology sections always make me feel two things at once: amazed and a little nervous. Because here's the thing — every invention solved a problem AND created new ones nobody predicted. I may not know every machine or gadget here, but the pattern is always the same: someone asks 'what if?', builds the answer, and the world changes in ways they never expected. The phone in your pocket would have been magic a hundred years ago. What will seem like magic a hundred years from now?",
    existential: { whyMade: "Every technology was built to solve a problem — but the problems they create in turn drive the next wave of invention." },
    temporalCue: "The phone in your pocket would have been inconceivable magic just a century ago.",
    temporalScale: "juxtapose",
    spatialCue: "Technology galleries often feel more industrial — exposed materials, working mechanisms, the aesthetic of function.",
    memoryAnchor: "Yesterday's magic, today's mundane — the accelerating pace of the impossible becoming ordinary.",
    conflict: {
      type: "technological",
      label: "Progress Isn't Neutral",
      narration: "Every technological leap has winners and losers. The automobile gave us freedom and gave the planet pollution. Nuclear energy powers cities and destroys them. Ethicists and scientists continue to grapple with the question: is technology advancing faster than our wisdom to use it?",
      uncertaintyAcknowledgment: "This remains an open question — some argue we adapt in time, others believe we are already behind.",
    },
  },
  {
    title: "The Next Question",
    sectionHint: "Near the Exit",
    narrativeRole: "cooldown",
    emotionalIntent: "reflection",
    rhythm: "standard",
    act: 3,
    walkingInstruction: "Head toward the exit, taking your time.",
    whyThisMatters: "Science doesn't give you answers — it gives you better questions. That's the gift you're taking home.",
    whatToNotice: "On your way out, notice the questions you still have. Those questions are the beginning, not the end.",
    humanStory: "Every great scientist started exactly where you are now — curious, slightly overwhelmed, and excited to learn more.",
    emotionalHook: "You came here to see exhibits. You're leaving with better questions. That's exactly how science works.",
    spokenNarration: "What we've really seen today is curiosity in action — from stardust to circuits, from cells to spacecraft. This matters today because the biggest questions haven't been answered yet. Climate change, consciousness, the origin of life — those puzzles are waiting for someone. Maybe someone inspired by walking through a museum like this one. Thank you for walking with me. Here's your homework: take one question you have right now — one thing you're curious about — and look it up tonight. That's how every discovery started. With one person wondering.",
    existential: { whyStillMatters: "Science is unfinished by definition — every answer opens new questions, and your curiosity is part of that process." },
    temporalCue: "All of scientific history — compressed into one visit — will keep unfolding in your curiosity.",
    temporalScale: "compress",
    spatialCue: "Heading back to the entrance, you move from the controlled museum environment back into the wild, wonderful, uncontrolled world science tries to understand.",
    memoryAnchor: "The unanswered question — the souvenir that weighs nothing and lasts forever.",
  },
];

function buildGeneralStops(museumName: string): TemplateStopSeed[] {
  return [
    {
      title: `Welcome to ${museumName}`,
      sectionHint: "Main Entrance",
      narrativeRole: "orientation",
      emotionalIntent: "awe",
      rhythm: "standard",
      act: 1,
      walkingInstruction: "Head through the main entrance and take a moment to orient yourself. Grab a map if one is available.",
      whyThisMatters: `Every museum has a personality, and ${museumName} is no exception. The entrance sets the tone for everything that follows.`,
      whatToNotice: "Look at the architecture, the layout, the first objects that greet you. Nothing here is accidental.",
      humanStory: "Someone decided which objects should welcome visitors first — that choice tells you what this museum values most.",
      emotionalHook: "That first moment of entering a new museum is like opening a book to page one. Everything is possible.",
      spokenNarration: `Stand with me here at the entrance to ${museumName}. Before we see anything specific, I want you to notice this space. Someone designed this entrance to set a mood, to shift your mindset. I'll be honest with you — I don't have museum-verified details about every object here, so this tour is based on general knowledge. But here's what I can promise: I'll help you see this place with fresh eyes. Let's begin.`,
      existential: { whyMade: "Museums exist because every civilization eventually asks: what do we want to remember? What matters enough to preserve?" },
      temporalCue: "Everything gathered here represents lifetimes of human effort and creativity.",
      temporalScale: "compress",
      spatialCue: "The entrance hall is designed as a threshold — a passage from the ordinary world into something curated and intentional.",
      memoryAnchor: "Page one of a new story — the entrance as invitation.",
    },
    {
      title: "The Highlights",
      sectionHint: "Main Exhibition Halls",
      narrativeRole: "foreshadowing",
      emotionalIntent: "curiosity",
      rhythm: "standard",
      act: 1,
      walkingInstruction: "Head toward the largest or most prominent exhibition halls — follow the flow of other visitors.",
      whyThisMatters: "Every museum has pieces that define it — the works or objects that appear on postcards and guidebooks. They're famous for a reason, but the reason isn't always what you'd expect.",
      whatToNotice: "Look for the most crowded areas — they'll lead you to the highlights. But also notice what's next to those famous pieces.",
      humanStory: "Fame is a strange thing. Some of these highlights are famous because they're extraordinary. Others are famous because someone once wrote a compelling story about them.",
      emotionalHook: "The famous pieces are worth seeing, but the real discovery is noticing what was placed beside them — and asking why.",
      spokenNarration: `Let's start with what ${museumName} is known for. Every museum has its stars — the pieces that draw the crowds. Follow the flow of visitors and you'll find them. But here's what I want you to do differently: after you've seen the famous piece, turn around. Look at what's behind you, or next to it. Curators are storytellers, and they always place things in conversation with each other. The piece nobody's looking at might be the most interesting one in the room.`,
      existential: { whyHere: "Museums place their most famous works strategically — not just for display, but to anchor the stories told by everything around them." },
      temporalCue: "Some of these highlights have been drawing visitors for generations.",
      temporalScale: "compress",
      spatialCue: "Highlight galleries are usually the grandest rooms — high ceilings, good lighting, generous spacing between objects.",
      memoryAnchor: "The famous piece and its quiet neighbor — the conversation you almost missed.",
    },
    {
      title: "Look Closer",
      sectionHint: "Focused Gallery",
      narrativeRole: "deep-dive",
      emotionalIntent: "intimacy",
      rhythm: "immersive",
      act: 2,
      walkingInstruction: "Pick a gallery that interests you and commit to spending time there. Quality over quantity.",
      whyThisMatters: "Most museum visitors spend an average of 8 seconds in front of each object. You're about to break that pattern.",
      whatToNotice: "Choose one object and look at it for a full two minutes. You'll be amazed at what you see after thirty seconds that you missed at first glance.",
      humanStory: "The artists and makers who created these objects spent weeks, months, sometimes years on them. We owe them more than a glance.",
      emotionalHook: "The object doesn't change. You do. Slow looking is a transformation that happens inside you.",
      spokenNarration: `Here's a challenge. Pick one object — anything that catches your eye — and give it two full minutes. That sounds easy but most people can't do it. Here's what happens: the first ten seconds, you see the obvious. The next twenty, you notice details. After a minute, you start to feel something. After two minutes, you understand something you can't quite put into words. That's what museums are really for. Not information — transformation. I don't have specific details about what you're looking at right now, but I can tell you that you're seeing more of it than almost anyone else in this room.`,
      existential: { whyStillMatters: "In an age of scrolling and swiping, the ability to look slowly is almost a radical act — and these objects reward it." },
      temporalCue: "Two minutes of looking unlocks what a glance never could.",
      temporalScale: "stretch",
      spatialCue: "Get closer than you think you're allowed to — within reason. The details live in the inches most people never cross.",
      memoryAnchor: "The two-minute challenge — what appears after you stop glancing and start looking.",
      conflict: {
        type: "cultural",
        label: "The Paradox of Museum Crowds",
        narration: "Museums want visitors, but crowds make deep looking almost impossible. There's an ongoing debate about whether museums should limit attendance to protect the quality of experience. No easy answer exists.",
        uncertaintyAcknowledgment: "The question is still debated among museum professionals, and the evidence is unclear on what works best.",
      },
    },
    {
      title: "A Quiet Pause",
      sectionHint: "Gallery Transition",
      narrativeRole: "synthesis",
      emotionalIntent: "reflection",
      rhythm: "quick-hit",
      act: 2,
      walkingInstruction: "Find a bench or a quiet corner.",
      whyThisMatters: "Let's stop talking for a moment and just look.",
      whatToNotice: "Notice what's on your mind right now. What's stayed with you? What surprised you?",
      humanStory: "Museums are rare places where silence is socially acceptable. Take advantage of it.",
      emotionalHook: "The space between stops is where understanding forms.",
      spokenNarration: "Let's stop talking for a moment and just look. I'm going to be quiet now. Just take it in. Take a breath. Really see it. I'll wait.",
      existential: { whyHere: "This pause is part of the experience — museums include transition spaces because understanding needs breathing room." },
      temporalCue: "Take a breath. Really see it. I'll wait.",
      temporalScale: "stretch",
      spatialCue: "Transition spaces connect the different chapters of the museum — they're the commas between clauses.",
      memoryAnchor: "The productive pause — when understanding catches up with experience.",
    },
    {
      title: "The Hidden Corner",
      sectionHint: "Lesser-Visited Gallery",
      narrativeRole: "emotional-peak",
      emotionalIntent: "intimacy",
      rhythm: "standard",
      act: 2,
      walkingInstruction: "Wander away from the main halls. Look for smaller rooms, upstairs galleries, or sections marked with unfamiliar names.",
      whyThisMatters: "The best-kept secrets in any museum are in the rooms most visitors skip.",
      whatToNotice: "In quiet galleries, you can often get incredibly close to objects. Take advantage of the space.",
      humanStory: "Some of the most passionate curators spend their careers caring for collections that few people ever see. Their devotion is written into these displays.",
      emotionalHook: "Discovery isn't about going somewhere new — it's about seeing what everyone else walked past.",
      spokenNarration: `Here's my favorite part of any museum visit — getting lost on purpose. The crowds are behind us now. In these quieter rooms, you can take your time, get close, really look. I don't have specific stories about every piece here, but I can tell you this: a curator chose to display each one. Someone thought it was important enough to preserve, label, light, and present to you. Pick the one that speaks to you. That's your discovery today. Nobody else will make the same choice.`,
      existential: { whyMade: "Every object in a museum was made for a purpose — some functional, some ceremonial, some purely from the need to create beauty." },
      temporalCue: "This object has been waiting — maybe years — for someone like you to discover it.",
      temporalScale: "stretch",
      spatialCue: "The quieter galleries feel more intimate — you're sharing the space with the objects, not competing with crowds.",
      memoryAnchor: "Your personal discovery — the one piece nobody else stopped to see.",
    },
    {
      title: "Walking Away Richer",
      sectionHint: "Near the Exit",
      narrativeRole: "cooldown",
      emotionalIntent: "reflection",
      rhythm: "standard",
      act: 3,
      walkingInstruction: "Head back toward the entrance. Walk slowly.",
      whyThisMatters: "The best museum experiences don't end at the exit. They change how you see the world outside.",
      whatToNotice: "As you leave, notice which memories are already forming. Your subconscious is curating its own exhibition from today.",
      humanStory: "Everyone leaves a museum with a different experience. The collection you carry home — the images, the feelings — is uniquely yours.",
      emotionalHook: "You came here as a visitor. You're leaving as someone who's seen something they'll carry forever.",
      spokenNarration: `What we've really experienced today is something you can't get from a book or a screen — being physically present with objects that carry meaning across time. This matters today because in a world of copies and screens, the real thing still has power. Thank you for walking with me through ${museumName}. I truly mean that. Here's my one request: tell someone about what you saw today. The thing that stuck with you — share it. That's how museums extend beyond their walls. Through people like you, carrying stories forward.`,
      existential: { whyStillMatters: "Museums matter because they're proof that every generation found something worth preserving — and that chain of care connects us all." },
      temporalCue: "Everything we've seen today — all compressed into a single visit — will keep unfolding in your memory.",
      temporalScale: "compress",
      spatialCue: "Crossing back through the entrance, you're returning to the world — but the museum comes with you.",
      memoryAnchor: "The invisible souvenir — the feeling you carry home, worth more than anything in the gift shop.",
    },
  ];
}

function getNaturalHistoryStops(): TemplateStopSeed[] {
  const stops = [...HISTORY_MUSEUM_STOPS];
  stops[0] = {
    ...stops[0],
    title: "Deep Time",
    sectionHint: "Geological Collections",
    whyThisMatters: "Natural history begins with rocks, minerals, and the planet itself — billions of years before life as we know it.",
    whatToNotice: "Look at the oldest specimens. Some of these rocks are older than life on Earth.",
    humanStory: "The geologists who collected these specimens spent lifetimes in remote places, mapping time itself.",
    emotionalHook: "You're looking at something older than every living thing that has ever existed. Let that sink in.",
    spokenNarration: "Stand with me at the very beginning — not of human history, but of Earth itself. These rocks and minerals are billions of years old. I may not know every specimen by name, but I know this: you're looking at things older than life on this planet. Before the first cell divided, before the first breath was drawn, these existed. Put your hand near the glass. The gap between your hand and this rock is measured in eons.",
  };
  stops[1] = {
    ...stops[1],
    title: "When Life Exploded",
    sectionHint: "Paleontology & Fossils",
    whyThisMatters: "The fossil record tells the story of life's greatest experiments — most of which failed spectacularly.",
    whatToNotice: "Look for the size differences between species. Evolution doesn't always trend toward 'bigger and better.'",
    humanStory: "Many of these fossils were discovered by amateur collectors, farmers, or children who happened to look down at the right moment.",
    emotionalHook: "99% of all species that ever lived are extinct. You're looking at the evidence. And you're one of the survivors.",
    spokenNarration: "Now we're in the age of life — fossils, bones, traces of creatures that ruled this planet long before we arrived. Here's the humbling truth: 99% of every species that ever existed is gone. Extinct. These displays are a memorial as much as a museum. But you — you're one of the survivors. Your lineage made it through every extinction event, every ice age, every catastrophe. You're here. That's worth celebrating.",
    conflict: {
      type: "moral",
      label: "The Sixth Extinction",
      narration: "Scientists debate whether we're in the middle of a sixth mass extinction — one caused not by asteroids or volcanoes but by us. The fossils around you are a reminder of how fragile life really is.",
      uncertaintyAcknowledgment: "How far along we are is still debated, and the evidence suggests more than one reading.",
    },
  };
  return stops;
}

// =============================================================================
// TEMPLATE STOP BUILDER
// =============================================================================

function buildStopFromSeed(
  seed: TemplateStopSeed,
  index: number,
  totalStops: number,
  museumName: string,
): VisitPlanStop {
  const provenance: DataProvenance = "general-context";

  // General knowledge only: no verifiable sources, and a confidence below
  // LOW_CONFIDENCE_THRESHOLD (0.6) so narration and UI add their disclaimers.
  const provenanceInfo: ProvenanceInfo = {
    provenance,
    sources: [],
    confidence: 0.3,
    note: `General knowledge about ${museumName}. Details may vary.`,
  };

  const narrative: TourStopNarrative = {
    whyThisStopMatters: seed.whyThisMatters,
    whatToNotice: seed.whatToNotice,
    humanStory: seed.humanStory,
    emotionalHook: seed.emotionalHook,
    spokenNarration: seed.spokenNarration,
    conflict: seed.conflict,
    emotionalTone: {
      primaryTone: mapEmotionalIntentToTone(seed.emotionalIntent),
      expressionPhrase: seed.emotionalHook.slice(0, 80),
    },
  };

  const existential: ExistentialContext = seed.existential;

  const temporal: TemporalModulation = {
    scale: seed.temporalScale,
    spokenCue: seed.temporalCue,
  };

  const personalization: StopPersonalization = {
    adaptations: [
      {
        dimension: "depthAppetite",
        trigger: "low",
        action: { durationFactor: 0.7, description: "Shorten narration for quick browsers" },
      },
      {
        dimension: "pacingPreference",
        trigger: "high",
        action: { ssmlRate: "+10%", description: "Speed up for fast-paced visitors" },
      },
    ],
    allowExplicitQuestion: index === Math.floor(totalStops / 2),
  };

  const mirroring: VisitorMirroring = {
    context: "solo",
    spokenCue: "Take your time here — there's no rush.",
    framingStyle: "you",
  };

  const spatial: SpatialNarrative = {
    cues: ["room-transition"],
    spokenIntegration: seed.spatialCue,
    narrativePurpose: `The physical space reinforces the ${seed.narrativeRole} phase of the tour — architecture as storytelling.`,
  };

  const confidence: GuideConfidence = {
    confidenceLevel: "measured",
    toneMarker: "warm, conversational, slightly humble",
    calibrationReason: "Template tour built from general knowledge, not verified object data.",
    spokenHedge: "I may not know every detail here, but here's what I find meaningful...",
  };

  const cognitiveLoad: CognitiveLoadProfile = {
    conceptDensity: 2,
    adjustments: [],
    densityReason: "Template stop: general themes only, no object-specific concepts.",
  };

  const memoryAnchor: MemoryAnchor = {
    anchor: seed.memoryAnchor,
  };

  return {
    id: `template-stop-${index + 1}`,
    order: index + 1,
    title: seed.title,
    sectionHint: seed.sectionHint,
    durationMin: seed.rhythm === "immersive" ? 6 : seed.rhythm === "quick-hit" ? 2 : 4,
    narrativeRole: seed.narrativeRole,
    narrativeRoleExplanation: `Template tour: ${seed.narrativeRole} phase of the narrative arc.`,
    emotionalIntent: seed.emotionalIntent,
    rhythmProfile: seed.rhythm,
    tourAct: seed.act,
    existentialContext: existential,
    temporalModulation: temporal,
    personalization,
    visitorMirroring: mirroring,
    spatialNarrative: spatial,
    guideConfidence: confidence,
    cognitiveLoadProfile: cognitiveLoad,
    memoryAnchor,
    narrative,
    walkingInstruction: seed.walkingInstruction,
    dataProvenance: provenance,
    provenanceInfo,
    hasFullSilence: hasSilenceMoment(seed.spokenNarration),
    fullSilenceDurationSec: hasSilenceMoment(seed.spokenNarration) ? 8 : undefined,
    fullSilencePrompt: hasSilenceMoment(seed.spokenNarration)
      ? "Let's stop talking for a moment and just look."
      : undefined,
  };
}

function hasSilenceMoment(narration: string): boolean {
  const silencePhrases = [
    "Let's stop talking",
    "I'm going to be quiet",
    "No words for this one",
    "I'll wait",
    "be quiet now",
    "shut up",
  ];
  const lower = narration.toLowerCase();
  return silencePhrases.some((p) => lower.includes(p.toLowerCase()));
}

function mapEmotionalIntentToTone(intent: EmotionalIntent): StopEmotionalTone["primaryTone"] {
  const map: Record<EmotionalIntent, StopEmotionalTone["primaryTone"]> = {
    awe: "wonder",
    curiosity: "curiosity",
    discomfort: "discomfort",
    intimacy: "admiration",
    humor: "playfulness",
    reflection: "reverence",
    tension: "critique",
  };
  return map[intent] ?? "curiosity";
}

// =============================================================================
// TEMPLATE TOUR BANNER MESSAGE
// =============================================================================

export const TEMPLATE_TOUR_BANNER =
  "This is an AI-guided general tour. For the most accurate experience, " +
  "help us improve by sharing details about this museum.";

export const TEMPLATE_TOUR_QUALITY_GATE_MIN_SCORE = 30;

// =============================================================================
// PUBLIC API
// =============================================================================

export interface TemplateTourOptions {
  museumId: string;
  museumName: string;
  city: string;
  museumType?: MuseumType;
  description?: string;
  wikiCategories?: string[];
  sectionNames?: string[];
  duration?: number;
  /** Auto-detected layout for physical stop sequencing */
  layout?: {
    layoutType: string;
    floorCount: number;
    galleryNames: string[];
    walkingSequence?: string[];
    confidence?: number;
  };
}

/**
 * Generate a template tour for a museum with minimal data.
 *
 * Returns a complete VisitPlan with all required fields populated using
 * general-context content appropriate for the detected museum type.
 */
export function generateTemplateTour(opts: TemplateTourOptions): VisitPlan {
  const {
    museumId,
    museumName,
    city,
    description,
    wikiCategories,
    sectionNames,
    duration = 60,
  } = opts;

  const type = opts.museumType ?? detectMuseumType(museumName, description, wikiCategories);

  let seeds: TemplateStopSeed[];
  switch (type) {
    case "art":
      seeds = ART_MUSEUM_STOPS;
      break;
    case "history":
      seeds = HISTORY_MUSEUM_STOPS;
      break;
    case "science":
      seeds = SCIENCE_MUSEUM_STOPS;
      break;
    case "natural-history":
      seeds = getNaturalHistoryStops();
      break;
    default:
      seeds = buildGeneralStops(museumName);
  }

  const targetStops = Math.min(seeds.length, Math.max(6, Math.floor(duration / 10)));

  // Always include the first (orientation) and last (cooldown) stop,
  // then fill from the middle to reach the target count.
  let selectedSeeds: TemplateStopSeed[];
  if (targetStops >= seeds.length) {
    selectedSeeds = seeds;
  } else {
    const first = seeds[0];
    const last = seeds[seeds.length - 1];
    const middle = seeds.slice(1, seeds.length - 1);
    const middleCount = targetStops - 2;
    const step = middle.length / middleCount;
    const pickedMiddle: TemplateStopSeed[] = [];
    for (let i = 0; i < middleCount; i++) {
      pickedMiddle.push(middle[Math.min(Math.round(i * step), middle.length - 1)]);
    }
    selectedSeeds = [first, ...pickedMiddle, last];
  }

  // Use layout gallery names for section hints if available, otherwise
  // fall back to explicit sectionNames.
  const effectiveSectionNames = opts.layout?.walkingSequence?.length
    ? opts.layout.walkingSequence
    : opts.layout?.galleryNames?.length
      ? opts.layout.galleryNames
      : sectionNames;

  if (effectiveSectionNames && effectiveSectionNames.length > 0) {
    selectedSeeds = selectedSeeds.map((seed, i) => {
      if (i < effectiveSectionNames.length) {
        return { ...seed, sectionHint: effectiveSectionNames[i] };
      }
      return seed;
    });
  }

  // Enrich section hints with floor info from layout when multi-floor
  if (opts.layout?.floorCount && opts.layout.floorCount > 1) {
    const stopsPerFloor = Math.ceil(selectedSeeds.length / opts.layout.floorCount);
    selectedSeeds = selectedSeeds.map((seed, i) => {
      const floorIdx = Math.floor(i / stopsPerFloor);
      const floorLabel = `Floor ${floorIdx + 1}`;
      const hint = seed.sectionHint;
      if (hint && !hint.toLowerCase().includes("floor")) {
        return { ...seed, sectionHint: `${hint} — ${floorLabel}` };
      }
      return seed;
    });
  }

  const stops = selectedSeeds.map((seed, i) =>
    buildStopFromSeed(seed, i, selectedSeeds.length, museumName),
  );

  const conflicts: TourConflict[] = stops
    .map((s) => s.narrative.conflict)
    .filter((c): c is TourConflict => !!c);

  if (conflicts.length === 0) {
    conflicts.push({
      type: "cultural",
      label: "What Museums Choose to Show",
      narration:
        "Every museum makes choices about what to display and what to keep in storage. " +
        "Those choices are never neutral — they reflect values, budgets, politics, and taste. " +
        "Scholars continue to debate whether museums truly represent their communities or only " +
        "the perspectives of those who built them.",
      uncertaintyAcknowledgment:
        "Scholars disagree on how well any museum can do this, and it remains an open question.",
    });
  }

  const orientationText =
    `Welcome to ${museumName} in ${city}. I'll be your guide today. ` +
    `I want to be upfront with you — this tour is based on general knowledge about this museum, ` +
    `not museum-verified data, so some details may not be perfectly accurate. ` +
    `But I'll do my best to help you see this place with fresh eyes and find moments that matter to you. ` +
    `Let's begin.`;

  const reflectiveConclusionText =
    `What we've really experienced today at ${museumName} is more than a collection of objects — ` +
    `it's a conversation across time. Every piece we saw was made by a human being who wanted to ` +
    `say something that words couldn't capture. This matters today because that impulse — to create, ` +
    `to preserve, to share — is exactly what connects us to every maker and thinker whose work fills these halls.`;

  const afterYouLeaveText =
    `Thank you for walking with me through ${museumName}. I truly mean that. ` +
    `Here's one last thought: pick the one thing you saw today that you'll remember tomorrow. ` +
    `Tell someone about it. That's how museums live beyond their walls — through people like you.`;

  const plan: VisitPlan = {
    id: `template-${museumId}-${Date.now()}`,
    museumId,
    museumName,
    createdAt: new Date().toISOString(),
    estimatedDurationMin: stops.reduce((sum, s) => sum + s.durationMin, 0),
    stops,
    conflicts,
    dataFreshness: {
      fetchedAt: new Date().toISOString(),
      label: "General Tour — based on general knowledge, not museum-verified data",
      sources: ["general-context"],
    },
    orientationText,
    reflectiveConclusionText,
    afterYouLeaveText,
    guideSignatureText: "This has been a general tour. For a more detailed experience, visit again when museum-specific data becomes available.",
    isTemplateTour: true,
    templateTourBanner: TEMPLATE_TOUR_BANNER,
    degraded: {
      isDegraded: true,
      qualityScore: TEMPLATE_TOUR_QUALITY_GATE_MIN_SCORE,
      bannerMessage: TEMPLATE_TOUR_BANNER,
      confidence: "reduced",
      waivedIssues: [
        { code: "TEMPLATE_TOUR", label: "Tour generated from general knowledge, not museum-specific data" },
      ],
    },
  };

  return plan;
}

/**
 * Whether to fall back to a template tour given the available exhibit count.
 */
export function shouldUseTemplateTour(exhibitCount: number): boolean {
  return exhibitCount < 15;
}

export { type TemplateTourOptions as TemplateTourInput };
