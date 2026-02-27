/**
 * Concept Progression Engine
 *
 * Defines foundational art concepts that can be taught through museum visits,
 * tracks progression through 5 depth levels, and ensures tours build knowledge
 * sequentially. At later stops the guide references concepts introduced earlier.
 *
 * Depth levels:
 *   1: "Notice this..."       — point out the concept in the artwork
 *   2: "Here's why..."        — explain significance
 *   3: "Compare these..."     — connect to another artwork in the tour
 *   4: "The bigger picture..."— place in art history context
 *   5: "Your turn..."         — prompt the visitor to apply the concept
 */

// =============================================================================
// TYPES
// =============================================================================

export type ConceptCategory = "visual" | "historical" | "technical" | "interpretive";

export type DepthLevel = 1 | 2 | 3 | 4 | 5;

export interface ArtConcept {
  id: string;
  name: string;
  category: ConceptCategory;
  /** Short explanation for internal/debug use */
  summary: string;
  /** Level-specific spoken script templates. {artwork} and {detail} are placeholders. */
  levels: Record<DepthLevel, string>;
  /** Keywords that signal this concept is relevant to an artwork */
  keywords: string[];
}

/** A concept tagged to a specific tour stop */
export interface StopConceptTag {
  conceptId: string;
  level: DepthLevel;
  /** The spoken text for this concept at this stop */
  spokenCue: string;
  /** The stop index where this concept was first introduced */
  introducedAtStop: number;
}

/** Tour-wide concept tracking */
export interface ConceptProgressionState {
  /** Map of concept ID → highest level reached so far */
  currentLevels: Record<string, DepthLevel>;
  /** Map of concept ID → stop index where first introduced */
  introductionStops: Record<string, number>;
  /** Ordered list of concept IDs in the order they were introduced */
  introductionOrder: string[];
  /** Per-stop concept tags */
  stopTags: Record<number, StopConceptTag[]>;
}

// =============================================================================
// CONCEPT CATALOG — 28 foundational art concepts
// =============================================================================

export const ART_CONCEPTS: ArtConcept[] = [
  // ── VISUAL (9) ──────────────────────────────────────────────────────────
  {
    id: "composition",
    name: "Composition",
    category: "visual",
    summary: "How elements are arranged within the frame",
    levels: {
      1: "Notice how the artist arranged everything in this piece. Your eye is being pulled in a specific direction — that's deliberate.",
      2: "Composition isn't random. Artists use it to tell you where to look first, second, and third. It's a visual argument.",
      3: "Compare the composition here to {artwork}. Completely different strategies, but both effective.",
      4: "The rules of composition have evolved over centuries — from the rigid symmetry of Byzantine art to the dynamic diagonals of Baroque to the radical cropping of Impressionism.",
      5: "Your turn. Look at this piece and trace the path your eye takes. Where does it start? Where does it end? That's the composition talking to you.",
    },
    keywords: ["composition", "arrange", "layout", "structure", "balance", "focal point"],
  },
  {
    id: "color-theory",
    name: "Color Theory",
    category: "visual",
    summary: "How colors interact, contrast, and create mood",
    levels: {
      1: "Look at the colors. The artist didn't just pick these randomly — warm and cool tones are doing different jobs here.",
      2: "Color creates emotion. Warm reds and golds feel intimate. Cool blues feel distant. This artist is using color to set a mood.",
      3: "Remember the palette we saw at {artwork}? Compare it to this. Same subject, completely different emotional register — all through color.",
      4: "Color theory as we know it comes from Newton, Goethe, and Chevreul. The Impressionists were the first to really exploit complementary colors — placing orange next to blue to make both sing.",
      5: "Your turn. If you had to describe this painting's mood using only colors — no words about the subject — what would you say?",
    },
    keywords: ["color", "palette", "hue", "warm", "cool", "complementary", "tone", "saturation"],
  },
  {
    id: "perspective",
    name: "Perspective",
    category: "visual",
    summary: "Creating the illusion of depth on a flat surface",
    levels: {
      1: "See how things in the back look smaller? That's perspective — the artist is tricking your brain into seeing depth on a flat surface.",
      2: "Perspective was one of the greatest inventions in Western art. It changed everything — suddenly paintings felt like windows into real space.",
      3: "Compare the depth here to {artwork}. One uses linear perspective, the other uses atmospheric perspective — different tools, same goal.",
      4: "Brunelleschi demonstrated perspective around 1420 in Florence. Within a generation, every Italian painter adopted it. It was the AI revolution of the Renaissance.",
      5: "Your turn. Find the vanishing point in this painting — where do all the lines converge? That's the point the artist wants you to feel pulled toward.",
    },
    keywords: ["perspective", "depth", "vanishing point", "foreground", "background", "horizon"],
  },
  {
    id: "light-shadow",
    name: "Light & Shadow",
    category: "visual",
    summary: "How artists use light to create drama and form",
    levels: {
      1: "Notice where the light is coming from. The shadows tell you — the artist is sculpting with light.",
      2: "Light in painting isn't just illumination — it's storytelling. Where the artist puts the brightest spot is where the meaning is.",
      3: "The light in {artwork} was soft and diffused. Here it's harsh and directional. Feel the difference in mood?",
      4: "Caravaggio revolutionized light in art. His tenebrism — extreme darks with spotlight-bright subjects — influenced centuries of painting, photography, and cinema.",
      5: "Your turn. Cup your hand and block the brightest area. How does the painting change? That's how much the light is doing.",
    },
    keywords: ["light", "shadow", "chiaroscuro", "tenebrism", "illumination", "glow", "brightness", "dark"],
  },
  {
    id: "scale",
    name: "Scale & Proportion",
    category: "visual",
    summary: "How size creates impact, importance, and emotion",
    levels: {
      1: "Step back and take in the size of this piece. That scale is a choice. It changes how you feel about it.",
      2: "Scale communicates importance. Medieval artists made holy figures larger. Modern artists use extreme size to overwhelm or extreme smallness to create intimacy.",
      3: "Remember how intimate {artwork} felt? That was partly its size. This piece uses scale to achieve the opposite effect.",
      4: "The shift from human-scaled easel painting to room-sized canvases in the 1950s — Pollock, Rothko, Newman — was about creating environments, not just images.",
      5: "Your turn. Imagine this piece was the size of a postcard. Would it still work? What would change?",
    },
    keywords: ["scale", "size", "monumental", "miniature", "proportion", "massive", "tiny", "large"],
  },
  {
    id: "texture",
    name: "Texture",
    category: "visual",
    summary: "Surface quality — smooth, rough, layered, flat",
    levels: {
      1: "Even though you can't touch it — look at the surface. Can you see the texture? Some areas are thick and raised, others smooth.",
      2: "Texture is information. A thick, rough surface tells you about urgency, energy, physical labor. A smooth, polished surface whispers precision and control.",
      3: "The texture here is radically different from {artwork}. One artist wanted you to forget the surface; this one wants you to see every mark.",
      4: "The idea that the surface of a painting matters — not just the image — emerged with Impressionism and exploded with Abstract Expressionism.",
      5: "Your turn. If you could run your hand across this surface, what would it feel like? Describe the texture in one word.",
    },
    keywords: ["texture", "surface", "impasto", "smooth", "rough", "brushstroke", "layered"],
  },
  {
    id: "negative-space",
    name: "Negative Space",
    category: "visual",
    summary: "The empty areas that shape what we see",
    levels: {
      1: "Look at the empty space here — the areas where nothing is happening. That emptiness is as deliberate as what's filled in.",
      2: "Negative space gives subjects room to breathe. Crowd everything together and you feel anxiety; leave space and you feel calm.",
      3: "Compare the breathing room in {artwork} to how packed this composition is. The negative space — or lack of it — changes everything.",
      4: "East Asian art understood negative space centuries before Western art caught up. In Chinese painting, the unpainted areas are the mist, the distance, the spiritual void.",
      5: "Your turn. Try to see only the empty spaces. Let the subject disappear and see the shapes the emptiness makes.",
    },
    keywords: ["negative space", "empty", "void", "breathing room", "sparse", "whitespace"],
  },
  {
    id: "symmetry",
    name: "Symmetry & Asymmetry",
    category: "visual",
    summary: "Balance, tension, and visual stability",
    levels: {
      1: "Is this symmetrical? Draw an imaginary line down the center. The balance — or imbalance — is saying something.",
      2: "Symmetry creates formality, authority, timelessness. Asymmetry creates movement, tension, modernity. Both are powerful.",
      3: "The perfect balance in {artwork} was reassuring. This piece deliberately breaks that balance — and it makes you feel it.",
      4: "Religious art demanded symmetry — God is order. The break toward asymmetry in the 1800s was partly a rejection of absolute authority in favor of individual perception.",
      5: "Your turn. If you rearranged this piece to be perfectly symmetrical, would it be better or worse? Why?",
    },
    keywords: ["symmetry", "balance", "asymmetry", "centered", "off-center", "equilibrium"],
  },
  {
    id: "line",
    name: "Line & Movement",
    category: "visual",
    summary: "How lines guide the eye and create energy",
    levels: {
      1: "Follow the lines in this piece. Straight lines feel rigid and stable. Curved lines feel organic and alive. See which ones dominate?",
      2: "Lines do invisible work. A diagonal line creates tension. A horizontal line creates calm. Artists control your emotional state through lines you barely notice.",
      3: "The energy of the lines in {artwork} was completely different from here. There, everything flowed. Here, the lines clash.",
      4: "Art Nouveau worshipped the organic curve. Constructivism worshipped the diagonal. De Stijl worshipped the grid. Each movement had a relationship with line that defined its philosophy.",
      5: "Your turn. Trace the dominant line of this piece with your finger in the air. Is it calm, tense, chaotic, or lyrical?",
    },
    keywords: ["line", "curve", "diagonal", "movement", "flow", "contour", "edge"],
  },

  // ── HISTORICAL (7) ──────────────────────────────────────────────────────
  {
    id: "patronage",
    name: "Patronage",
    category: "historical",
    summary: "Who paid for this and why it matters",
    levels: {
      1: "Someone paid to have this made. Art has always needed a patron — a church, a king, a merchant, a collector. That patron shaped what you see.",
      2: "Patronage isn't just money. The patron often dictated the subject, size, and even style. Understanding who paid changes how you read the work.",
      3: "The patron behind {artwork} had very different priorities than whoever commissioned this piece. That difference shaped both works.",
      4: "The shift from religious/royal patronage to the open market in the 1800s freed artists to paint what they wanted — and forced them to starve for it.",
      5: "Your turn. Who do you think paid for this, and what were they trying to say about themselves by commissioning it?",
    },
    keywords: ["patron", "commission", "funded", "church", "royalty", "collector", "sponsor"],
  },
  {
    id: "iconography",
    name: "Iconography",
    category: "historical",
    summary: "Visual symbols with specific cultural meanings",
    levels: {
      1: "See that object in the figure's hand? It's not just a prop — it's a symbol. In art, objects carry hidden meanings.",
      2: "Iconography is the language of symbols. A skull means mortality. A lily means purity. Once you learn the code, paintings become readable like books.",
      3: "Compare the symbols in {artwork} to these. Same cultural tradition, but the symbols have evolved — meanings shift over centuries.",
      4: "The study of iconography was pioneered by Erwin Panofsky in the 1930s, who showed that understanding symbols was essential to understanding art's meaning.",
      5: "Your turn. Pick one object in this painting. What do you think it symbolizes? Don't worry about being right — just read it like a clue.",
    },
    keywords: ["symbol", "iconography", "icon", "attribute", "emblem", "motif", "religious"],
  },
  {
    id: "artistic-movements",
    name: "Artistic Movements",
    category: "historical",
    summary: "How groups of artists formed schools of thought",
    levels: {
      1: "This piece belongs to a movement — a group of artists who shared ideas, rebelled together, or invented a new way of seeing.",
      2: "Artistic movements are rebellions. Impressionism rejected the Academy. Cubism rejected single viewpoints. Abstract Expressionism rejected Europe entirely.",
      3: "The movement behind {artwork} was reacting against the same traditions this movement is reacting against — but they went in completely different directions.",
      4: "The pace of movements accelerated dramatically in the 20th century. From Renaissance to Baroque took 200 years. From Cubism to Abstract Expressionism took 40.",
      5: "Your turn. If you had to name this movement based only on what you see — ignoring the label — what would you call it?",
    },
    keywords: ["movement", "ism", "school", "impressionism", "cubism", "renaissance", "baroque", "modernism"],
  },
  {
    id: "cultural-exchange",
    name: "Cultural Exchange",
    category: "historical",
    summary: "How ideas traveled between civilizations",
    levels: {
      1: "This piece wasn't made in isolation. Ideas, techniques, and materials traveled between cultures — sometimes through trade, sometimes through conquest.",
      2: "Cultural exchange means influence flows both ways. When Japan opened to the West, Impressionists were transformed by Japanese prints — and Japanese artists absorbed Western perspective.",
      3: "The cultural influences in {artwork} came from the East. Here, the exchange goes the other direction. Two sides of the same conversation.",
      4: "The Silk Road, colonial trade routes, and immigration created artistic cross-pollination that makes 'pure' national styles a myth.",
      5: "Your turn. Can you spot anything in this piece that looks like it came from a different culture? That's the exchange in action.",
    },
    keywords: ["influence", "cultural", "exchange", "trade", "cross-cultural", "imported", "eastern", "western"],
  },
  {
    id: "portraiture",
    name: "Portraiture",
    category: "historical",
    summary: "The art of representing a human face and identity",
    levels: {
      1: "This is a portrait — but it's not just a likeness. Every choice the artist made tells you something about the person beyond their face.",
      2: "Portraits were résumés before photography. They communicated wealth, power, piety, intelligence. Nothing was accidental.",
      3: "Compare this portrait to {artwork}. Same idea — capture a person — but the approach reveals completely different values about what matters in a human being.",
      4: "Portraiture evolved from idealized Roman busts through individualized Renaissance faces to photography's disruption, which freed painted portraits to become psychological rather than documentary.",
      5: "Your turn. What three words would you use to describe this person's personality based only on how they're portrayed? That's what the artist wanted you to think.",
    },
    keywords: ["portrait", "face", "likeness", "sitter", "self-portrait", "bust", "figure"],
  },
  {
    id: "religious-art",
    name: "Sacred & Secular Art",
    category: "historical",
    summary: "Art made for worship vs. art made for the world",
    levels: {
      1: "This was made for a church — or at least for religious contemplation. That purpose shaped everything about it.",
      2: "Religious art follows strict rules — which saints hold which objects, which scenes must include which figures. It's standardized storytelling for people who couldn't read.",
      3: "The sacred purpose of {artwork} required very different choices than the secular ambitions of this piece.",
      4: "The shift from religious to secular art in the Renaissance didn't happen overnight. It was a 200-year negotiation between the Church, artists, and newly wealthy merchants who wanted art about themselves.",
      5: "Your turn. Does this piece feel sacred or secular to you? Why? Your instinct is reading cues the artist embedded.",
    },
    keywords: ["religious", "sacred", "secular", "church", "devotion", "altar", "biblical", "spiritual"],
  },
  {
    id: "art-politics",
    name: "Art & Power",
    category: "historical",
    summary: "How art serves, critiques, and subverts political power",
    levels: {
      1: "This piece has a political dimension. Art has always been tangled up with power — who has it, who wants it, who challenges it.",
      2: "Rulers commissioned art to legitimize power. Revolutionaries used art to challenge it. Even choosing to make 'apolitical' art is a political statement.",
      3: "The relationship with power in {artwork} was about legitimacy. Here it's about resistance. Art is always having this argument.",
      4: "From Egyptian pharaohs to Napoleonic propaganda to Soviet socialist realism to protest art — the conversation between art and power is the longest-running dialogue in human civilization.",
      5: "Your turn. Who benefits from this piece existing? Follow the money and the power — that's how you read political art.",
    },
    keywords: ["political", "power", "propaganda", "protest", "revolution", "authority", "state", "regime"],
  },

  // ── TECHNICAL (6) ───────────────────────────────────────────────────────
  {
    id: "oil-painting",
    name: "Oil Painting",
    category: "technical",
    summary: "The dominant Western medium for 500 years",
    levels: {
      1: "This is oil paint — pigment mixed with oil. Notice how the colors glow? Oil lets light pass through layers, bouncing off the white canvas underneath.",
      2: "Oil dries slowly, so artists can blend, rework, and build up layers over weeks. That's why oil paintings have a depth that other media can't match.",
      3: "Compare the surface of this oil painting to {artwork}. Different techniques with the same medium can produce radically different results.",
      4: "Jan van Eyck perfected oil painting in the 1430s. Before that, tempera (egg-based paint) was standard. Oil's superiority was so obvious that it dominated Western art for five centuries.",
      5: "Your turn. Look for the thickest and thinnest areas of paint. The thick areas are where the artist spent the most time and thought.",
    },
    keywords: ["oil", "oil paint", "canvas", "linseed", "glazing", "layering", "varnish"],
  },
  {
    id: "sculpture",
    name: "Sculpture & 3D Form",
    category: "technical",
    summary: "Art that exists in physical space",
    levels: {
      1: "This exists in three dimensions — unlike a painting, you can walk around it. Each angle shows you something different.",
      2: "Sculptors work in two ways: carving (removing material) and modeling (adding material). The method shapes the result — carved forms feel released; modeled forms feel built.",
      3: "The three-dimensional presence of this is completely different from {artwork}. Sculpture demands that you move your body — it's interactive art before that was a term.",
      4: "From Greek marble ideals to Bernini's theatrical drama to Brancusi's polished abstraction — sculpture's relationship with the human body has been a continuous conversation about what bodies mean.",
      5: "Your turn. Walk to a different angle. What changes? That's the sculptor inviting you to participate.",
    },
    keywords: ["sculpture", "carved", "marble", "bronze", "cast", "three-dimensional", "statue", "figure", "relief"],
  },
  {
    id: "printmaking",
    name: "Printmaking",
    category: "technical",
    summary: "Reproducible art — democratizing images",
    levels: {
      1: "This is a print — not a unique painting but an image made from a plate, block, or screen. The artist designed it, then reproduced it.",
      2: "Printmaking was the internet of its time. Before it, images were unique and expensive. After Gutenberg, images could reach thousands. It democratized visual culture.",
      3: "Compare the intimacy of this print to {artwork}. Prints were designed to be held, examined closely, collected — a different relationship than standing before a painting.",
      4: "Dürer, Rembrandt, Hokusai, and Warhol all chose printmaking as their primary medium. Each used reproducibility as a feature, not a limitation.",
      5: "Your turn. Can you see the marks of the printing process? Look for plate edges, ink variations, or registration marks. Those are the medium speaking.",
    },
    keywords: ["print", "etching", "woodcut", "lithograph", "engraving", "edition", "plate"],
  },
  {
    id: "photography-art",
    name: "Photography as Art",
    category: "technical",
    summary: "When a camera becomes an artistic tool",
    levels: {
      1: "This is a photograph — but it's in an art museum, not a photo album. The photographer made deliberate artistic choices about light, framing, and moment.",
      2: "Photography's relationship with art has always been contentious. Is it art or documentation? The answer the medium arrived at: it's whatever the photographer intends.",
      3: "Compare the visual choices in this photograph to {artwork}. Painters and photographers ask the same questions about composition, light, and subject — they just use different tools.",
      4: "Photography didn't just join art — it liberated painting from the burden of realism. Once cameras could capture reality, painters were free to do something else entirely.",
      5: "Your turn. What would this image look like if it were a painting instead? What would change? What would stay the same?",
    },
    keywords: ["photograph", "photography", "camera", "exposure", "darkroom", "digital", "lens"],
  },
  {
    id: "mixed-media",
    name: "Mixed Media & Found Objects",
    category: "technical",
    summary: "When art breaks free of traditional materials",
    levels: {
      1: "This isn't made of traditional art materials. The artist chose to use everyday objects — and that choice is the whole point.",
      2: "When artists use found objects, they're asking: what makes something art? Is it the material? The skill? The idea? The context?",
      3: "The materials in {artwork} were conventional. Here the artist has abandoned those conventions entirely. That leap is itself a statement.",
      4: "Duchamp's readymades (1913) asked the radical question: if an artist puts a urinal in a gallery, is it art? A century later, we're still debating the answer.",
      5: "Your turn. Look around this gallery. Could anything in this room — the bench, the fire extinguisher, the guard — become art if framed differently?",
    },
    keywords: ["mixed media", "collage", "assemblage", "found object", "readymade", "installation", "unconventional"],
  },
  {
    id: "fresco",
    name: "Fresco",
    category: "technical",
    summary: "Painting directly into wet plaster",
    levels: {
      1: "This is a fresco — the artist painted directly into wet plaster. That means each section had to be completed in a single day before it dried.",
      2: "Fresco is unforgiving. No erasing, no reworking. The artist plans every section (called a 'giornata') and executes it perfectly or starts over.",
      3: "The permanence of fresco in {artwork} gives it a completely different presence than this work. Frescoes become part of the building itself.",
      4: "From Pompeii's walls through Giotto's Arena Chapel to Michelangelo's Sistine ceiling — fresco was the supreme test of an artist's skill and planning.",
      5: "Your turn. Look for the seams between days of work — subtle lines where one section of plaster meets the next. Finding them reveals the artist's process.",
    },
    keywords: ["fresco", "plaster", "wall painting", "mural", "giornata", "buon fresco"],
  },

  // ── INTERPRETIVE (6) ───────────────────────────────────────────────────
  {
    id: "symbolism",
    name: "Symbolism",
    category: "interpretive",
    summary: "Objects and images that carry deeper meanings",
    levels: {
      1: "There's more here than meets the eye. Some of these objects are symbols — they mean something beyond what they literally show.",
      2: "Symbolism lets artists layer meaning. A skull whispers mortality. A mirror warns of vanity. Once you see the code, every painting becomes a puzzle.",
      3: "The symbols in {artwork} were overt. Here they're buried — the artist is playing a more subtle game with meaning.",
      4: "The Symbolist movement of the 1880s-1910s rejected realism entirely, believing art should suggest rather than describe, evoke rather than depict.",
      5: "Your turn. Pick one object in this piece that seems oddly specific. Why is it there? What might it represent? Trust your instinct.",
    },
    keywords: ["symbol", "symbolism", "meaning", "hidden", "allegory", "metaphor", "represent"],
  },
  {
    id: "narrative",
    name: "Visual Narrative",
    category: "interpretive",
    summary: "How art tells stories without words",
    levels: {
      1: "This piece is telling a story. Look at the gestures, the expressions, the moment captured. The artist chose this specific instant for a reason.",
      2: "Visual narrative predates writing. Before humans could read, they could read pictures. Art is our oldest storytelling medium.",
      3: "The story in {artwork} was told through action. Here it's told through stillness. Both are valid narrative strategies.",
      4: "From Egyptian tomb paintings that sequenced events through Hogarth's morality series to contemporary graphic novels — visual narrative has never stopped evolving.",
      5: "Your turn. What happened just before this moment? What happens next? The best narrative art makes you fill in the story yourself.",
    },
    keywords: ["narrative", "story", "scene", "moment", "action", "drama", "episode"],
  },
  {
    id: "abstraction",
    name: "Abstraction",
    category: "interpretive",
    summary: "Art that moves away from representation",
    levels: {
      1: "This doesn't look like anything 'real' — and that's the point. The artist is working with pure form, color, and feeling.",
      2: "Abstraction isn't about removing meaning — it's about finding meaning in form itself. Color can be joyful without depicting a happy scene.",
      3: "The representational approach in {artwork} and the abstraction here are opposite ends of the same spectrum. Both are ways of making you feel something.",
      4: "Kandinsky, Mondrian, and Malevich independently arrived at abstraction around 1910-1915. It was a revolution as fundamental as the invention of perspective 500 years earlier.",
      5: "Your turn. Don't try to 'see' anything in this. Just stand with it. What emotion does it create in you? That's the content.",
    },
    keywords: ["abstract", "non-representational", "non-figurative", "geometric", "form", "pure"],
  },
  {
    id: "realism",
    name: "Realism",
    category: "interpretive",
    summary: "Art that aims to depict the world as it actually is",
    levels: {
      1: "This is trying to look real — like a window into an actual moment. That's harder than it sounds, and more radical than you'd think.",
      2: "Realism isn't just skill. When Courbet painted ordinary peasants at heroic scale in the 1850s, it was a political act — saying everyday life deserved the same attention as mythology.",
      3: "The realism here and the idealization in {artwork} represent opposite philosophies. One says 'show it as it is.' The other says 'show it as it should be.'",
      4: "Realism has been art's default mode for most of human history. What changed in the modern era wasn't the invention of alternatives — it was the realization that 'reality' itself is subjective.",
      5: "Your turn. How real is this, really? Look closely. Where does the artist deviate from reality — and why?",
    },
    keywords: ["realism", "realistic", "lifelike", "naturalism", "photorealistic", "truth", "documentary"],
  },
  {
    id: "artists-gaze",
    name: "The Artist's Gaze",
    category: "interpretive",
    summary: "The viewpoint and attitude the artist brings to the subject",
    levels: {
      1: "How is the artist looking at this subject? With admiration? Irony? Tenderness? Criticism? That attitude is as much the content as the image itself.",
      2: "The artist's gaze shapes what you feel. A portrait painted with love looks different from one painted with obligation, even if the technique is identical.",
      3: "The warmth in {artwork} came from the artist's gaze. Here the gaze is cooler, more analytical. Same medium, completely different emotional temperature.",
      4: "Feminist art criticism identified the 'male gaze' — how the assumed viewer's gender shapes representation. This idea transformed how we read art made across all centuries.",
      5: "Your turn. How would this piece change if someone who loved the subject made it? Or someone who feared it? The gaze is the invisible ingredient.",
    },
    keywords: ["gaze", "viewpoint", "perspective", "attitude", "regard", "observation", "eye"],
  },
  {
    id: "viewers-role",
    name: "The Viewer's Role",
    category: "interpretive",
    summary: "How art activates and requires the viewer",
    levels: {
      1: "This piece needs you to complete it. Without a viewer, it's just material. Your reaction is part of the work.",
      2: "Some art is made to be passively admired. Other art demands participation — it asks you to move, think, feel, or decide. This is the second kind.",
      3: "Your experience of {artwork} was contemplative. Here the artist is actively provoking you. Different demands on the viewer create different kinds of art.",
      4: "Marcel Duchamp said 'the viewer completes the artwork.' Minimalism, Conceptual art, and Relational Aesthetics all built on this idea — art as a conversation, not a monologue.",
      5: "Your turn. Step back. Then step close. How does your physical position change the work? The artist designed it for that shift.",
    },
    keywords: ["viewer", "audience", "experience", "interactive", "participatory", "engage", "respond"],
  },
];

// =============================================================================
// STATE MANAGEMENT
// =============================================================================

export function createConceptProgressionState(): ConceptProgressionState {
  return {
    currentLevels: {},
    introductionStops: {},
    introductionOrder: [],
    stopTags: {},
  };
}

// =============================================================================
// CONCEPT MATCHING
// =============================================================================

/**
 * Find which concepts are naturally relevant to a given artwork/stop.
 * Uses keyword matching against the stop's title, medium, description, etc.
 */
export function detectConcepts(
  searchText: string,
  maxConcepts: number = 3,
): ArtConcept[] {
  const lower = searchText.toLowerCase();
  const scored: Array<{ concept: ArtConcept; score: number }> = [];

  for (const concept of ART_CONCEPTS) {
    let score = 0;
    for (const kw of concept.keywords) {
      if (lower.includes(kw.toLowerCase())) {
        score += kw.length;
      }
    }
    if (score > 0) {
      scored.push({ concept, score });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, maxConcepts).map((s) => s.concept);
}

// =============================================================================
// LEVEL PROGRESSION
// =============================================================================

/**
 * Determine the appropriate depth level for a concept at a given stop.
 * Enforces: never skip a level. Must be introduced at L1 before advancing.
 */
export function getNextLevel(
  state: ConceptProgressionState,
  conceptId: string,
  stopIndex: number,
): DepthLevel {
  const current = state.currentLevels[conceptId];

  if (current === undefined) return 1;

  // Only advance if we're at a later stop than the introduction
  const introStop = state.introductionStops[conceptId] ?? 0;
  const stopsSinceIntro = stopIndex - introStop;

  if (stopsSinceIntro < 2) return current;

  const next = Math.min(current + 1, 5) as DepthLevel;
  return next;
}

/**
 * Tag a stop with concepts and advance the progression state.
 * Returns the updated state and the concept tags for this stop.
 */
export function tagStopWithConcepts(
  state: ConceptProgressionState,
  stopIndex: number,
  stopSearchText: string,
  earlierStopTitle?: string,
): { state: ConceptProgressionState; tags: StopConceptTag[] } {
  const detected = detectConcepts(stopSearchText);
  const tags: StopConceptTag[] = [];

  const newState: ConceptProgressionState = {
    currentLevels: { ...state.currentLevels },
    introductionStops: { ...state.introductionStops },
    introductionOrder: [...state.introductionOrder],
    stopTags: { ...state.stopTags },
  };

  for (const concept of detected) {
    const level = getNextLevel(state, concept.id, stopIndex);
    let spokenCue = concept.levels[level];

    // Replace {artwork} placeholder with an earlier stop title
    if (spokenCue.includes("{artwork}") && earlierStopTitle) {
      spokenCue = spokenCue.replace("{artwork}", `"${earlierStopTitle}"`);
    } else if (spokenCue.includes("{artwork}")) {
      spokenCue = spokenCue.replace("{artwork}", "an earlier piece");
    }

    const isNewIntroduction = newState.currentLevels[concept.id] === undefined;

    tags.push({
      conceptId: concept.id,
      level,
      spokenCue,
      introducedAtStop: isNewIntroduction ? stopIndex : (newState.introductionStops[concept.id] ?? stopIndex),
    });

    newState.currentLevels[concept.id] = level;
    if (isNewIntroduction) {
      newState.introductionStops[concept.id] = stopIndex;
      newState.introductionOrder.push(concept.id);
    }
  }

  newState.stopTags[stopIndex] = tags;
  return { state: newState, tags };
}

/**
 * Generate a callback reference to an earlier concept introduction.
 * Used when the guide says "Remember when we talked about X at that first piece?"
 */
export function generateConceptCallback(
  state: ConceptProgressionState,
  conceptId: string,
  currentStopIndex: number,
  earlierStopTitle: string,
): string | null {
  const introStop = state.introductionStops[conceptId];
  if (introStop === undefined || introStop >= currentStopIndex) return null;

  const concept = ART_CONCEPTS.find((c) => c.id === conceptId);
  if (!concept) return null;

  const callbacks = [
    `Remember when we talked about ${concept.name.toLowerCase()} at "${earlierStopTitle}"? Here's a completely different approach to the same idea.`,
    `We first noticed ${concept.name.toLowerCase()} back at "${earlierStopTitle}." Now look at how this artist handles it.`,
    `"${earlierStopTitle}" introduced us to ${concept.name.toLowerCase()}. Here it gets more interesting.`,
  ];

  return callbacks[currentStopIndex % callbacks.length];
}

/**
 * Get all concepts that have been introduced so far.
 */
export function getIntroducedConcepts(
  state: ConceptProgressionState,
): Array<{ concept: ArtConcept; level: DepthLevel; introducedAtStop: number }> {
  return state.introductionOrder
    .map((id) => {
      const concept = ART_CONCEPTS.find((c) => c.id === id);
      if (!concept) return null;
      return {
        concept,
        level: state.currentLevels[id] || 1,
        introducedAtStop: state.introductionStops[id] ?? 0,
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);
}
