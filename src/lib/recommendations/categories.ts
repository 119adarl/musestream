/**
 * Exhibit Category Taxonomy
 * 
 * Comprehensive categorization system for museum exhibits
 * to enable personalized recommendations.
 */

/**
 * Primary exhibit categories
 */
export type ExhibitCategory = 
  | "painting"
  | "sculpture"
  | "photography"
  | "textiles"
  | "decorative-arts"
  | "ceramics"
  | "jewelry"
  | "furniture"
  | "manuscripts"
  | "prints"
  | "mixed-media"
  | "installation"
  | "video-art";

/**
 * Historical/Cultural periods
 */
export type HistoricalPeriod =
  | "ancient"
  | "classical"
  | "medieval"
  | "renaissance"
  | "baroque"
  | "enlightenment"
  | "romantic"
  | "victorian"
  | "modern"
  | "contemporary"
  | "prehistoric";

/**
 * Cultural/Geographic origins
 */
export type CulturalOrigin =
  | "western-european"
  | "eastern-european"
  | "north-american"
  | "south-american"
  | "east-asian"
  | "south-asian"
  | "middle-eastern"
  | "african"
  | "oceanic"
  | "indigenous";

/**
 * Art movements and styles
 */
export type ArtMovement =
  | "impressionism"
  | "post-impressionism"
  | "expressionism"
  | "cubism"
  | "surrealism"
  | "abstract"
  | "pop-art"
  | "minimalism"
  | "realism"
  | "romanticism"
  | "baroque-art"
  | "neoclassical"
  | "art-nouveau"
  | "art-deco";

/**
 * Thematic content
 */
export type ThematicContent =
  | "portraits"
  | "landscapes"
  | "still-life"
  | "religious"
  | "mythology"
  | "historical"
  | "nature"
  | "abstract-concepts"
  | "social-commentary"
  | "everyday-life"
  | "war-conflict"
  | "love-beauty";

/**
 * Complete exhibit classification
 */
export interface ExhibitClassification {
  categories: ExhibitCategory[];
  periods: HistoricalPeriod[];
  origins: CulturalOrigin[];
  movements: ArtMovement[];
  themes: ThematicContent[];
  /** Confidence score for classification (0-1) */
  confidence: number;
}

/**
 * Keywords for automatic classification
 */
const CATEGORY_KEYWORDS: Record<ExhibitCategory, string[]> = {
  painting: ["painting", "canvas", "oil", "acrylic", "watercolor", "fresco", "tempera", "portrait", "landscape"],
  sculpture: ["sculpture", "statue", "bronze", "marble", "carving", "bust", "figurine", "relief"],
  photography: ["photograph", "photo", "daguerreotype", "print", "gelatin", "camera"],
  textiles: ["textile", "tapestry", "fabric", "weaving", "embroidery", "silk", "wool", "linen"],
  "decorative-arts": ["decorative", "ornamental", "vase", "urn", "box", "clock"],
  ceramics: ["ceramic", "pottery", "porcelain", "terracotta", "stoneware", "earthenware"],
  jewelry: ["jewelry", "jewel", "necklace", "ring", "bracelet", "brooch", "pendant", "gold", "silver"],
  furniture: ["furniture", "chair", "table", "cabinet", "desk", "throne", "chest"],
  manuscripts: ["manuscript", "book", "scroll", "codex", "illuminated", "calligraphy"],
  prints: ["print", "etching", "lithograph", "woodcut", "engraving", "aquatint"],
  "mixed-media": ["mixed media", "assemblage", "collage", "multimedia"],
  installation: ["installation", "site-specific", "immersive", "interactive"],
  "video-art": ["video", "film", "projection", "motion", "digital art"],
};

const PERIOD_KEYWORDS: Record<HistoricalPeriod, string[]> = {
  ancient: ["ancient", "egypt", "mesopotamia", "sumerian", "babylonian", "assyrian", "pharaoh"],
  classical: ["greek", "roman", "hellenistic", "classical", "antique", "parthenon"],
  medieval: ["medieval", "middle ages", "gothic", "romanesque", "byzantine", "crusade"],
  renaissance: ["renaissance", "quattrocento", "cinquecento", "florentine", "venetian"],
  baroque: ["baroque", "rococo", "17th century", "18th century"],
  enlightenment: ["enlightenment", "neoclassical", "revolution"],
  romantic: ["romantic", "romanticism", "19th century"],
  victorian: ["victorian", "edwardian", "belle epoque"],
  modern: ["modern", "modernist", "20th century", "avant-garde"],
  contemporary: ["contemporary", "21st century", "current", "living artist"],
  prehistoric: ["prehistoric", "paleolithic", "neolithic", "bronze age", "iron age", "cave"],
};

const ORIGIN_KEYWORDS: Record<CulturalOrigin, string[]> = {
  "western-european": ["french", "italian", "spanish", "dutch", "flemish", "german", "british", "english"],
  "eastern-european": ["russian", "polish", "czech", "hungarian", "balkan", "ukrainian"],
  "north-american": ["american", "canadian", "native american", "usa"],
  "south-american": ["mexican", "brazilian", "peruvian", "colombian", "inca", "maya", "aztec"],
  "east-asian": ["chinese", "japanese", "korean", "taiwan", "zen", "buddhist"],
  "south-asian": ["indian", "hindu", "mughal", "gandhara", "pakistan", "sri lankan"],
  "middle-eastern": ["persian", "islamic", "ottoman", "arab", "mesopotamian", "egyptian"],
  african: ["african", "tribal", "yoruba", "benin", "ethiopian", "congo", "mali"],
  oceanic: ["oceanic", "polynesian", "melanesian", "aboriginal", "maori", "pacific"],
  indigenous: ["indigenous", "native", "tribal", "first nations", "aboriginal"],
};

const MOVEMENT_KEYWORDS: Record<ArtMovement, string[]> = {
  impressionism: ["impressionist", "impressionism", "monet", "renoir", "degas", "pissarro"],
  "post-impressionism": ["post-impressionist", "van gogh", "cézanne", "gauguin", "seurat"],
  expressionism: ["expressionist", "expressionism", "munch", "kirchner", "kandinsky"],
  cubism: ["cubist", "cubism", "picasso", "braque", "geometric"],
  surrealism: ["surrealist", "surrealism", "dalí", "magritte", "ernst"],
  abstract: ["abstract", "abstraction", "non-representational", "pollock", "rothko"],
  "pop-art": ["pop art", "warhol", "lichtenstein", "consumer", "mass media"],
  minimalism: ["minimalist", "minimalism", "judd", "flavin", "simple forms"],
  realism: ["realist", "realism", "naturalist", "courbet"],
  romanticism: ["romantic", "romanticism", "delacroix", "turner", "friedrich"],
  "baroque-art": ["baroque", "caravaggio", "rembrandt", "rubens", "dramatic"],
  neoclassical: ["neoclassical", "david", "ingres", "canova"],
  "art-nouveau": ["art nouveau", "jugendstil", "mucha", "klimt", "organic"],
  "art-deco": ["art deco", "geometric", "1920s", "1930s", "streamline"],
};

const THEME_KEYWORDS: Record<ThematicContent, string[]> = {
  portraits: ["portrait", "face", "figure", "person", "likeness", "bust"],
  landscapes: ["landscape", "scenery", "vista", "nature", "outdoor", "seascape"],
  "still-life": ["still life", "flowers", "fruit", "objects", "vanitas"],
  religious: ["religious", "biblical", "christian", "madonna", "christ", "saints", "altar"],
  mythology: ["myth", "mythological", "greek gods", "roman gods", "legend"],
  historical: ["historical", "battle", "coronation", "event", "documentary"],
  nature: ["nature", "animals", "botanical", "wildlife", "flora", "fauna"],
  "abstract-concepts": ["abstract", "emotion", "spiritual", "metaphysical"],
  "social-commentary": ["social", "political", "protest", "commentary", "satire"],
  "everyday-life": ["genre", "daily life", "domestic", "peasant", "bourgeois"],
  "war-conflict": ["war", "battle", "conflict", "military", "soldier"],
  "love-beauty": ["love", "beauty", "venus", "romantic", "sensual", "erotic"],
};

/**
 * Classify an exhibit based on its text content
 */
export function classifyExhibit(
  title: string,
  description: string,
  additionalContext?: string
): ExhibitClassification {
  const text = `${title} ${description} ${additionalContext || ""}`.toLowerCase();
  
  const categories: ExhibitCategory[] = [];
  const periods: HistoricalPeriod[] = [];
  const origins: CulturalOrigin[] = [];
  const movements: ArtMovement[] = [];
  const themes: ThematicContent[] = [];
  
  // Match categories
  for (const [category, keywords] of Object.entries(CATEGORY_KEYWORDS)) {
    if (keywords.some(kw => text.includes(kw))) {
      categories.push(category as ExhibitCategory);
    }
  }
  
  // Match periods
  for (const [period, keywords] of Object.entries(PERIOD_KEYWORDS)) {
    if (keywords.some(kw => text.includes(kw))) {
      periods.push(period as HistoricalPeriod);
    }
  }
  
  // Match origins
  for (const [origin, keywords] of Object.entries(ORIGIN_KEYWORDS)) {
    if (keywords.some(kw => text.includes(kw))) {
      origins.push(origin as CulturalOrigin);
    }
  }
  
  // Match movements
  for (const [movement, keywords] of Object.entries(MOVEMENT_KEYWORDS)) {
    if (keywords.some(kw => text.includes(kw))) {
      movements.push(movement as ArtMovement);
    }
  }
  
  // Match themes
  for (const [theme, keywords] of Object.entries(THEME_KEYWORDS)) {
    if (keywords.some(kw => text.includes(kw))) {
      themes.push(theme as ThematicContent);
    }
  }
  
  // Calculate confidence based on how many classifications were found
  const totalMatches = categories.length + periods.length + origins.length + movements.length + themes.length;
  const confidence = Math.min(totalMatches / 5, 1); // Max confidence at 5+ matches
  
  return {
    categories: categories.length > 0 ? categories : ["mixed-media"],
    periods: periods.length > 0 ? periods : ["modern"],
    origins,
    movements,
    themes,
    confidence,
  };
}

/**
 * Get human-readable labels for categories
 */
export const CATEGORY_LABELS: Record<ExhibitCategory, { en: string; es: string; he: string }> = {
  painting: { en: "Painting", es: "Pintura", he: "ציור" },
  sculpture: { en: "Sculpture", es: "Escultura", he: "פיסול" },
  photography: { en: "Photography", es: "Fotografía", he: "צילום" },
  textiles: { en: "Textiles", es: "Textiles", he: "טקסטיל" },
  "decorative-arts": { en: "Decorative Arts", es: "Artes Decorativas", he: "אמנות דקורטיבית" },
  ceramics: { en: "Ceramics", es: "Cerámica", he: "קרמיקה" },
  jewelry: { en: "Jewelry", es: "Joyería", he: "תכשיטים" },
  furniture: { en: "Furniture", es: "Mobiliario", he: "רהיטים" },
  manuscripts: { en: "Manuscripts", es: "Manuscritos", he: "כתבי יד" },
  prints: { en: "Prints", es: "Grabados", he: "הדפסים" },
  "mixed-media": { en: "Mixed Media", es: "Técnica Mixta", he: "טכניקה מעורבת" },
  installation: { en: "Installation", es: "Instalación", he: "אינסטלציה" },
  "video-art": { en: "Video Art", es: "Video Arte", he: "וידאו ארט" },
};

export const PERIOD_LABELS: Record<HistoricalPeriod, { en: string; es: string; he: string }> = {
  ancient: { en: "Ancient", es: "Antiguo", he: "עתיק" },
  classical: { en: "Classical", es: "Clásico", he: "קלאסי" },
  medieval: { en: "Medieval", es: "Medieval", he: "ימי הביניים" },
  renaissance: { en: "Renaissance", es: "Renacimiento", he: "רנסנס" },
  baroque: { en: "Baroque", es: "Barroco", he: "בארוק" },
  enlightenment: { en: "Enlightenment", es: "Ilustración", he: "נאורות" },
  romantic: { en: "Romantic", es: "Romántico", he: "רומנטי" },
  victorian: { en: "Victorian", es: "Victoriano", he: "ויקטוריאני" },
  modern: { en: "Modern", es: "Moderno", he: "מודרני" },
  contemporary: { en: "Contemporary", es: "Contemporáneo", he: "עכשווי" },
  prehistoric: { en: "Prehistoric", es: "Prehistórico", he: "פרהיסטורי" },
};

export const MOVEMENT_LABELS: Record<ArtMovement, { en: string; es: string; he: string }> = {
  impressionism: { en: "Impressionism", es: "Impresionismo", he: "אימפרסיוניזם" },
  "post-impressionism": { en: "Post-Impressionism", es: "Post-Impresionismo", he: "פוסט-אימפרסיוניזם" },
  expressionism: { en: "Expressionism", es: "Expresionismo", he: "אקספרסיוניזם" },
  cubism: { en: "Cubism", es: "Cubismo", he: "קוביזם" },
  surrealism: { en: "Surrealism", es: "Surrealismo", he: "סוריאליזם" },
  abstract: { en: "Abstract", es: "Abstracto", he: "אבסטרקט" },
  "pop-art": { en: "Pop Art", es: "Pop Art", he: "פופ ארט" },
  minimalism: { en: "Minimalism", es: "Minimalismo", he: "מינימליזם" },
  realism: { en: "Realism", es: "Realismo", he: "ריאליזם" },
  romanticism: { en: "Romanticism", es: "Romanticismo", he: "רומנטיזם" },
  "baroque-art": { en: "Baroque", es: "Barroco", he: "בארוק" },
  neoclassical: { en: "Neoclassical", es: "Neoclásico", he: "ניאו-קלאסי" },
  "art-nouveau": { en: "Art Nouveau", es: "Art Nouveau", he: "ארט נובו" },
  "art-deco": { en: "Art Deco", es: "Art Deco", he: "ארט דקו" },
};
