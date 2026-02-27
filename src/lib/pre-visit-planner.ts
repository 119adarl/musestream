/**
 * Pre-Visit Planning Module
 *
 * Provides practical information a visitor needs BEFORE entering the museum:
 * - Visit hours, ticket pricing, and tips
 * - Amenity locations (restrooms, café, coat check, shop, etc.)
 * - Suggested starting areas by theme or available time
 * - Quick previews of what's ahead with rough time estimates
 *
 * Data is derived from MuseumProfile + MUSEUMS section layout.
 */

import type { Language, FullLanguageRecord } from "./i18n/languages";
import { langRecord, getLocalizedTemplate, langRecordMap } from "./i18n/languages";
import { MUSEUM_PROFILES, type MuseumProfile } from "./museum-profiles";
import { MUSEUMS, type MuseumSection } from "./museum-data";

// ─── Types ───────────────────────────────────────────────────────────────────

export interface VisitHours {
  /** e.g. "10:00 AM – 5:30 PM" */
  standard: string;
  /** Late-night opening, if any */
  lateNight?: string;
  /** Days closed (e.g. "Tuesdays") */
  closedDays: string[];
  /** Holiday or special-schedule notes */
  notes?: string;
  /** ISO date when this data was last verified against the official source */
  lastVerified?: string;
  /** URL of the official source for these hours */
  sourceUrl?: string;
}

export interface TicketInfo {
  /** e.g. "$30" or "Free" */
  adultPrice: string;
  /** Under-18 / student / senior pricing */
  discounts: string[];
  /** Free-admission windows ("Free Fridays 4–8 PM") */
  freeWindows?: string[];
  /** "Online", "At the door", or "Both" */
  purchaseMethod: string;
  /** Practical tip (e.g. "Buy online to skip the line") */
  tip?: string;
  /** ISO date when this pricing was last verified against the official source */
  lastVerified?: string;
  /** URL of the official source for pricing */
  sourceUrl?: string;
}

export interface Amenity {
  type:
    | "restroom"
    | "cafe"
    | "restaurant"
    | "coat_check"
    | "gift_shop"
    | "lockers"
    | "wheelchair"
    | "strollers"
    | "audio_guide"
    | "wifi"
    | "water_fountain"
    | "nursing_room"
    | "first_aid";
  /** Human-readable name */
  name: FullLanguageRecord<string>;
  /** Where inside the museum */
  location: string;
  /** Additional info */
  note?: string;
}

export interface ThemeSuggestion {
  id: string;
  /** Theme name in each language */
  name: FullLanguageRecord<string>;
  /** One-line hook explaining why this theme is interesting */
  hook: FullLanguageRecord<string>;
  /** Section IDs that belong to this theme (in walking order) */
  sectionIds: string[];
  /** Estimated time in minutes */
  estimatedMinutes: number;
  /** Number of highlights along this theme */
  highlightCount: number;
  /** Top 2-3 highlight names */
  topHighlights: string[];
  /** Emoji icon */
  icon: string;
}

export interface TimeBasedRoute {
  /** Duration bucket — must match TourDuration in start page */
  minutes: 30 | 60 | 120;
  /** Label in each language */
  label: FullLanguageRecord<string>;
  /** Sections included (in walking order) */
  sectionIds: string[];
  /** Number of stops */
  stopCount: number;
  /** What you'll see */
  preview: FullLanguageRecord<string>;
}

export interface PreVisitPlan {
  museumId: string;
  museumName: string;
  /** Visit hours */
  hours: VisitHours;
  /** Ticket information */
  tickets: TicketInfo;
  /** Amenities and facilities */
  amenities: Amenity[];
  /** Suggested starting areas by theme */
  themeSuggestions: ThemeSuggestion[];
  /** Time-based route options */
  timeRoutes: TimeBasedRoute[];
  /** Quick practical tips */
  tips: FullLanguageRecord<string[]>;
  /** URL to the museum's official website for verification */
  officialWebsite?: string;
  /**
   * Freshness disclaimer — MUST be displayed alongside hours/prices.
   * Format: "Hours and prices last verified {date}. Always confirm at the museum's official website."
   */
  freshnessDisclaimer: FullLanguageRecord<string>;
}

// ─── Museum-specific data ────────────────────────────────────────────────────

const MUSEUM_HOURS: Record<string, VisitHours> = langRecordMap({
  met: {
    standard: "10:00 AM – 5:00 PM",
    lateNight: "Fridays & Saturdays: 10:00 AM – 9:00 PM",
    closedDays: ["Mondays"],
    notes: "Recommended-admission pricing for NY residents",
    lastVerified: "2026-02-09",
    sourceUrl: "https://www.metmuseum.org/visit/plan-your-visit",
  },
  louvre: {
    standard: "9:00 AM – 6:00 PM",
    lateNight: "Wednesdays & Fridays: 9:00 AM – 9:45 PM",
    closedDays: ["Tuesdays"],
    notes: "Last entry 1 hour before closing",
    lastVerified: "2026-02-09",
    sourceUrl: "https://www.louvre.fr/en/visit",
  },
  "british-museum": {
    standard: "10:00 AM – 5:00 PM",
    lateNight: "Fridays: 10:00 AM – 8:30 PM",
    closedDays: [],
    notes: "Free admission to the permanent collection",
    lastVerified: "2026-02-09",
    sourceUrl: "https://www.britishmuseum.org/visit",
  },
  aic: {
    standard: "11:00 AM – 5:00 PM",
    lateNight: "Thursdays: 11:00 AM – 8:00 PM",
    closedDays: ["Tuesdays", "Wednesdays"],
    notes: "Illinois residents: free select evenings",
    lastVerified: "2026-02-09",
    sourceUrl: "https://www.artic.edu/visit",
  },
  moma: {
    standard: "10:30 AM – 5:30 PM",
    closedDays: ["Tuesdays"],
    notes: "Free for NYC residents via IDNYC program",
    lastVerified: "2026-02-09",
    sourceUrl: "https://www.moma.org/visit",
  },
  uffizi: {
    standard: "8:15 AM – 6:50 PM",
    closedDays: ["Mondays"],
    notes: "Last entry 1 hour before closing. Book in advance — lines can exceed 2 hours.",
    lastVerified: "2026-02-09",
    sourceUrl: "https://www.uffizi.it/en/tickets",
  },
  rijksmuseum: {
    standard: "9:00 AM – 5:00 PM",
    closedDays: [],
    notes: "Open 365 days a year",
    lastVerified: "2026-02-09",
    sourceUrl: "https://www.rijksmuseum.nl/en/tickets",
  },
  prado: {
    standard: "10:00 AM – 8:00 PM",
    closedDays: [],
    notes: "Free entry Mon–Sat 6:00–8:00 PM and Sun 5:00–7:00 PM",
    lastVerified: "2026-02-09",
    sourceUrl: "https://www.museodelprado.es/en/visit-the-museum",
  },
  "national-gallery": {
    standard: "10:00 AM – 6:00 PM",
    lateNight: "Fridays: 10:00 AM – 9:00 PM",
    closedDays: [],
    notes: "Free admission to the permanent collection",
    lastVerified: "2026-02-09",
    sourceUrl: "https://www.nationalgallery.org.uk/visiting",
  },
  "tokyo-national-museum": {
    standard: "9:30 AM – 5:00 PM",
    lateNight: "Fridays & Saturdays: 9:30 AM – 9:00 PM",
    closedDays: ["Mondays"],
    notes: "If Monday is a national holiday, open Monday, closed Tuesday instead",
    lastVerified: "2026-02-09",
    sourceUrl: "https://www.tnm.jp/en",
  },
  "israel-museum": {
    standard: "10:00 AM – 5:00 PM",
    lateNight: "Tuesdays: 4:00 PM – 9:00 PM",
    closedDays: ["Saturdays"],
    notes: "Free for children under 17",
    lastVerified: "2026-02-09",
    sourceUrl: "https://www.imj.org.il/en",
  },
});

const MUSEUM_TICKETS: Record<string, TicketInfo> = {
  met: {
    adultPrice: "$30",
    discounts: ["Seniors (65+): $22", "Students: $17", "Members: Free", "Under 12: Free"],
    freeWindows: ["NY/NJ/CT residents: pay what you wish"],
    purchaseMethod: "Both",
    tip: "Buy online to skip the ticket desk — go directly to security.",
    lastVerified: "2026-02-09",
    sourceUrl: "https://www.metmuseum.org/visit/plan-your-visit",
  },
  louvre: {
    adultPrice: "€22",
    discounts: ["Under 18: Free", "EU residents 18–25: Free", "1st Saturday of month (Oct–Mar): Free"],
    freeWindows: ["July 14 (Bastille Day): Free"],
    purchaseMethod: "Online recommended",
    tip: "Book a timed-entry ticket online — the Pyramid line can exceed 90 minutes.",
    lastVerified: "2026-02-09",
    sourceUrl: "https://www.louvre.fr/en/visit",
  },
  "british-museum": {
    adultPrice: "Free",
    discounts: ["Free for everyone — donations appreciated"],
    purchaseMethod: "No ticket needed",
    tip: "Special exhibitions may require a separate ticket. Book ahead for popular ones.",
    lastVerified: "2026-02-09",
    sourceUrl: "https://www.britishmuseum.org/visit",
  },
  aic: {
    adultPrice: "$35",
    discounts: ["Seniors: $28", "Students/Teens: $28", "Chicago residents: $28", "Under 14: Free"],
    freeWindows: ["Illinois residents: Free on select Thursdays"],
    purchaseMethod: "Both",
    tip: "The second floor has the greatest density of masterpieces — plan your energy.",
    lastVerified: "2026-02-09",
    sourceUrl: "https://www.artic.edu/visit",
  },
  moma: {
    adultPrice: "$25",
    discounts: ["Seniors: $18", "Students: $14", "Under 16: Free"],
    freeWindows: ["First Friday 4–8 PM: Free", "IDNYC: Free anytime"],
    purchaseMethod: "Both",
    tip: "UNIQLO Free Friday Nights are crowded but energetic — arrive early.",
    lastVerified: "2026-02-09",
    sourceUrl: "https://www.moma.org/visit",
  },
  uffizi: {
    adultPrice: "€25",
    discounts: ["EU citizens 18–25: €2", "Under 18: Free"],
    freeWindows: ["1st Sunday of month: Free (Oct–Mar)"],
    purchaseMethod: "Online strongly recommended",
    tip: "Skip-the-line tickets are essential in high season. Visit after 3 PM for smaller crowds.",
    lastVerified: "2026-02-09",
    sourceUrl: "https://www.uffizi.it/en/tickets",
  },
  rijksmuseum: {
    adultPrice: "€22.50",
    discounts: ["Under 18: Free", "Museumkaart holders: Free"],
    purchaseMethod: "Online recommended",
    tip: "Arrive before 10 AM or after 3 PM for a calmer experience at The Night Watch.",
    lastVerified: "2026-02-09",
    sourceUrl: "https://www.rijksmuseum.nl/en/tickets",
  },
  prado: {
    adultPrice: "€15",
    discounts: ["Students 18–25: €7.50", "Under 18: Free", "Over 65: Free"],
    freeWindows: ["Mon–Sat 6:00–8:00 PM: Free", "Sundays 5:00–7:00 PM: Free"],
    purchaseMethod: "Both",
    tip: "The free evening hours are wonderful but crowded. Morning is best for Las Meninas.",
    lastVerified: "2026-02-09",
    sourceUrl: "https://www.museodelprado.es/en/visit-the-museum",
  },
  "national-gallery": {
    adultPrice: "Free",
    discounts: ["Free for everyone"],
    purchaseMethod: "No ticket needed",
    tip: "Pick up a free map at the entrance and start in the Sainsbury Wing for chronological flow.",
    lastVerified: "2026-02-09",
    sourceUrl: "https://www.nationalgallery.org.uk/visiting",
  },
  "tokyo-national-museum": {
    adultPrice: "¥1,000",
    discounts: ["University students: ¥500", "Under 18: Free", "Over 70: Free"],
    purchaseMethod: "Both",
    tip: "The Honkan (main building) has the best overview of Japanese art history.",
    lastVerified: "2026-02-09",
    sourceUrl: "https://www.tnm.jp/en",
  },
  "israel-museum": {
    adultPrice: "₪54",
    discounts: ["Students: ₪39", "Under 17: Free", "Soldiers: Free"],
    freeWindows: ["Tuesdays 4–9 PM: Discounted"],
    purchaseMethod: "Both",
    tip: "Start at the Shrine of the Book — it's the most iconic experience and sets the tone.",
    lastVerified: "2026-02-09",
    sourceUrl: "https://www.imj.org.il/en",
  },
};

const MUSEUM_AMENITIES: Record<string, Amenity[]> = {
  met: [
    { type: "restroom", name: langRecord({ en: "Restrooms", es: "Baños", he: "שירותים" }), location: "Every floor, near stairs" },
    { type: "cafe", name: langRecord({ en: "The American Wing Café", es: "Café del Ala Americana", he: "קפה הכנף האמריקאית" }), location: "1st Floor, American Wing" },
    { type: "restaurant", name: langRecord({ en: "The Met Dining Room", es: "Comedor del Met", he: "חדר אוכל של המט" }), location: "Balcony, 2nd Floor", note: "Reservations recommended" },
    { type: "coat_check", name: langRecord({ en: "Coat Check", es: "Guardarropa", he: "מלתחה" }), location: "Great Hall, ground level" },
    { type: "gift_shop", name: langRecord({ en: "Museum Store", es: "Tienda del Museo", he: "חנות המוזיאון" }), location: "Great Hall & Exit" },
    { type: "wheelchair", name: langRecord({ en: "Wheelchair Access", es: "Acceso silla de ruedas", he: "נגישות כיסא גלגלים" }), location: "All galleries — elevators at every wing" },
    { type: "audio_guide", name: langRecord({ en: "Audio Guide Desk", es: "Audioguía", he: "מדריך שמע" }), location: "Great Hall, left side" },
    { type: "wifi", name: langRecord({ en: "Free WiFi", es: "WiFi gratis", he: "WiFi חינם" }), location: "Museum-wide" },
  ],
  louvre: [
    { type: "restroom", name: langRecord({ en: "Restrooms", es: "Baños", he: "שירותים" }), location: "Under the Pyramid and every wing" },
    { type: "cafe", name: langRecord({ en: "Café Mollien", es: "Café Mollien", he: "קפה מולייאן" }), location: "Denon Wing, 1st Floor", note: "Beautiful terrace overlooking the Pyramid" },
    { type: "restaurant", name: langRecord({ en: "Le Grand Louvre", es: "Le Grand Louvre", he: "לה גראנד לובר" }), location: "Under the Pyramid" },
    { type: "coat_check", name: langRecord({ en: "Cloakroom", es: "Guardarropa", he: "מלתחה" }), location: "Under the Pyramid, Hall Napoléon" },
    { type: "gift_shop", name: langRecord({ en: "Librairie-Boutique", es: "Librería-Boutique", he: "חנות ספרים" }), location: "Under the Pyramid" },
    { type: "lockers", name: langRecord({ en: "Lockers", es: "Taquillas", he: "לוקרים" }), location: "Under the Pyramid", note: "Free — max bag size enforced" },
    { type: "wheelchair", name: langRecord({ en: "Wheelchair Access", es: "Acceso silla de ruedas", he: "נגישות כיסא גלגלים" }), location: "Elevators in all wings" },
    { type: "wifi", name: langRecord({ en: "Free WiFi", es: "WiFi gratis", he: "WiFi חינם" }), location: "Museum-wide" },
  ],
  "british-museum": [
    { type: "restroom", name: langRecord({ en: "Restrooms", es: "Baños", he: "שירותים" }), location: "Ground and upper floors" },
    { type: "cafe", name: langRecord({ en: "Great Court Restaurant", es: "Restaurante del Gran Patio", he: "מסעדת החצר הגדולה" }), location: "Great Court, upper level" },
    { type: "coat_check", name: langRecord({ en: "Cloakroom", es: "Guardarropa", he: "מלתחה" }), location: "Near main entrance" },
    { type: "gift_shop", name: langRecord({ en: "Museum Shop", es: "Tienda del Museo", he: "חנות המוזיאון" }), location: "Great Court" },
    { type: "wheelchair", name: langRecord({ en: "Wheelchair Access", es: "Acceso silla de ruedas", he: "נגישות כיסא גלגלים" }), location: "All galleries accessible" },
    { type: "wifi", name: langRecord({ en: "Free WiFi", es: "WiFi gratis", he: "WiFi חינם" }), location: "Museum-wide" },
  ],
};

// ─── Theme suggestion builder ────────────────────────────────────────────────

/** Maps section keywords to thematic categories */
const SECTION_THEMES: Record<string, { theme: string; icon: string; name: FullLanguageRecord<string>; hook: FullLanguageRecord<string> }> = {
  // Egyptian
  egyptian: {
    theme: "ancient-egypt", icon: "🏺",
    name: langRecord({ en: "Ancient Egypt", es: "Egipto Antiguo", he: "מצרים העתיקה" }),
    hook: langRecord({ en: "Mummies, temples, and 3,000-year-old mysteries", es: "Momias, templos y misterios de 3.000 años", he: "מומיות, מקדשים ותעלומות בנות 3,000 שנה" }),
  },
  // Greek & Roman
  greek: {
    theme: "classical-world", icon: "🏛️",
    name: langRecord({ en: "The Classical World", es: "El Mundo Clásico", he: "העולם הקלאסי" }),
    hook: langRecord({ en: "Where Western art and philosophy were born", es: "Donde nacieron el arte y la filosofía occidentales", he: "שם נולדו האמנות והפילוסופיה המערבית" }),
  },
  roman: {
    theme: "classical-world", icon: "🏛️",
    name: langRecord({ en: "The Classical World", es: "El Mundo Clásico", he: "העולם הקלאסי" }),
    hook: langRecord({ en: "Where Western art and philosophy were born", es: "Donde nacieron el arte y la filosofía occidentales", he: "שם נולדו האמנות והפילוסופיה המערבית" }),
  },
  // European painting
  european: {
    theme: "european-masters", icon: "🎨",
    name: langRecord({ en: "European Masters", es: "Maestros Europeos", he: "אמני אירופה" }),
    hook: langRecord({ en: "From Renaissance genius to Impressionist light", es: "Del genio renacentista a la luz impresionista", he: "מגאונות הרנסנס ועד אור האימפרסיוניזם" }),
  },
  painting: {
    theme: "european-masters", icon: "🎨",
    name: langRecord({ en: "European Masters", es: "Maestros Europeos", he: "אמני אירופה" }),
    hook: langRecord({ en: "From Renaissance genius to Impressionist light", es: "Del genio renacentista a la luz impresionista", he: "מגאונות הרנסנס ועד אור האימפרסיוניזם" }),
  },
  // Asian art
  asian: {
    theme: "asian-art", icon: "🏯",
    name: langRecord({ en: "Asian Art & Culture", es: "Arte y Cultura Asiática", he: "אמנות ותרבות אסיה" }),
    hook: langRecord({ en: "Silk, ceramics, and centuries of contemplation", es: "Seda, cerámica y siglos de contemplación", he: "משי, קרמיקה ומאות שנים של התבוננות" }),
  },
  // American
  american: {
    theme: "american-story", icon: "🗽",
    name: langRecord({ en: "The American Story", es: "La Historia Americana", he: "הסיפור האמריקאי" }),
    hook: langRecord({ en: "Art that shaped a nation's identity", es: "Arte que forjó la identidad de una nación", he: "אמנות שעיצבה את הזהות של אומה" }),
  },
  // Medieval
  medieval: {
    theme: "medieval", icon: "⚔️",
    name: langRecord({ en: "The Medieval World", es: "El Mundo Medieval", he: "ימי הביניים" }),
    hook: langRecord({ en: "Knights, cathedrals, and illuminated manuscripts", es: "Caballeros, catedrales y manuscritos iluminados", he: "אבירים, קתדרלות וכתבי יד מוארים" }),
  },
  // Modern / Contemporary
  modern: {
    theme: "modern-contemporary", icon: "🖼️",
    name: langRecord({ en: "Modern & Contemporary", es: "Moderno y Contemporáneo", he: "מודרני ועכשווי" }),
    hook: langRecord({ en: "Art that broke rules and started conversations", es: "Arte que rompió reglas e inició conversaciones", he: "אמנות ששברה כללים ופתחה שיחות" }),
  },
  contemporary: {
    theme: "modern-contemporary", icon: "🖼️",
    name: langRecord({ en: "Modern & Contemporary", es: "Moderno y Contemporáneo", he: "מודרני ועכשווי" }),
    hook: langRecord({ en: "Art that broke rules and started conversations", es: "Arte que rompió reglas e inició conversaciones", he: "אמנות ששברה כללים ופתחה שיחות" }),
  },
  // Arms and armor
  armor: {
    theme: "arms-armor", icon: "🛡️",
    name: langRecord({ en: "Arms & Armor", es: "Armas y Armaduras", he: "נשק ושריון" }),
    hook: langRecord({ en: "The art and engineering of historical warfare", es: "El arte e ingeniería de la guerra histórica", he: "אמנות וההנדסה של מלחמות היסטוריות" }),
  },
  arms: {
    theme: "arms-armor", icon: "🛡️",
    name: langRecord({ en: "Arms & Armor", es: "Armas y Armaduras", he: "נשק ושריון" }),
    hook: langRecord({ en: "The art and engineering of historical warfare", es: "El arte e ingeniería de la guerra histórica", he: "אמנות וההנדסה של מלחמות היסטוריות" }),
  },
  // Sculpture
  sculpture: {
    theme: "sculpture", icon: "🗿",
    name: langRecord({ en: "Sculpture Through the Ages", es: "Escultura a Través de los Siglos", he: "פיסול לאורך הדורות" }),
    hook: langRecord({ en: "From ancient marble to modern bronze — stories in three dimensions", es: "Del mármol antiguo al bronce moderno — historias en tres dimensiones", he: "משיש עתיק ועד ברונזה מודרנית — סיפורים בשלושה ממדים" }),
  },
  // Decorative arts
  decorative: {
    theme: "decorative", icon: "✨",
    name: langRecord({ en: "Decorative Arts", es: "Artes Decorativas", he: "אמנות דקורטיבית" }),
    hook: langRecord({ en: "Beauty in everyday objects — furniture, glass, and design", es: "Belleza en objetos cotidianos — muebles, vidrio y diseño", he: "יופי בחפצי יום-יום — רהיטים, זכוכית ועיצוב" }),
  },
  // Photography
  photo: {
    theme: "photography", icon: "📷",
    name: langRecord({ en: "Photography", es: "Fotografía", he: "צילום" }),
    hook: langRecord({ en: "Capturing moments that changed how we see the world", es: "Capturando momentos que cambiaron cómo vemos el mundo", he: "תפיסת רגעים ששינו את הדרך שבה אנו רואים את העולם" }),
  },
  // Antiquities / Ancient Near East
  ancient: {
    theme: "ancient-civilizations", icon: "🏺",
    name: langRecord({ en: "Ancient Civilizations", es: "Civilizaciones Antiguas", he: "ציביליזציות עתיקות" }),
    hook: langRecord({ en: "The origins of writing, cities, and human imagination", es: "Los orígenes de la escritura, las ciudades y la imaginación humana", he: "מקורות הכתיבה, הערים והדמיון האנושי" }),
  },
  near_east: {
    theme: "ancient-civilizations", icon: "🏺",
    name: langRecord({ en: "Ancient Civilizations", es: "Civilizaciones Antiguas", he: "ציביליזציות עתיקות" }),
    hook: langRecord({ en: "The origins of writing, cities, and human imagination", es: "Los orígenes de la escritura, las ciudades y la imaginación humana", he: "מקורות הכתיבה, הערים והדמיון האנושי" }),
  },
};

/** Estimate minutes per section based on number of highlights */
function estimateSectionMinutes(section: MuseumSection): number {
  const basePerStop = 7; // ~7 min per stop including walking
  const walkingBuffer = 3; // walking between sections
  return section.highlights.length * basePerStop + walkingBuffer;
}

function buildThemeSuggestions(museumId: string): ThemeSuggestion[] {
  const museum = MUSEUMS[museumId];
  if (!museum) return [];

  const themeMap = new Map<string, {
    theme: (typeof SECTION_THEMES)[string];
    sections: MuseumSection[];
    highlights: string[];
    totalMinutes: number;
  }>();

  for (const section of museum.sections) {
    if (section.isEntrance) continue; // Entrance is not a thematic destination

    // Match section id to themes
    const sectionIdLower = section.id.toLowerCase();
    const sectionNameLower = section.name.toLowerCase();

    for (const [keyword, themeConfig] of Object.entries(SECTION_THEMES)) {
      if (sectionIdLower.includes(keyword) || sectionNameLower.includes(keyword)) {
        const existing = themeMap.get(themeConfig.theme);
        const sectionHighlights = section.highlights.map(h => h.title);
        const sectionMinutes = estimateSectionMinutes(section);

        if (existing) {
          existing.sections.push(section);
          existing.highlights.push(...sectionHighlights);
          existing.totalMinutes += sectionMinutes;
        } else {
          themeMap.set(themeConfig.theme, {
            theme: themeConfig,
            sections: [section],
            highlights: [...sectionHighlights],
            totalMinutes: sectionMinutes,
          });
        }
        break; // Only match the first theme per section
      }
    }
  }

  return Array.from(themeMap.entries())
    .map(([id, data]) => ({
      id,
      name: data.theme.name,
      hook: data.theme.hook,
      sectionIds: data.sections
        .sort((a, b) => a.walkingOrder - b.walkingOrder)
        .map(s => s.id),
      estimatedMinutes: data.totalMinutes,
      highlightCount: data.highlights.length,
      topHighlights: data.highlights.slice(0, 3),
      icon: data.theme.icon,
    }))
    .filter(t => t.sectionIds.length > 0 && t.highlightCount > 0)
    .sort((a, b) => b.highlightCount - a.highlightCount);
}

function buildTimeRoutes(museumId: string): TimeBasedRoute[] {
  const museum = MUSEUMS[museumId];
  if (!museum) return [];

  const sections = [...museum.sections].sort((a, b) => a.walkingOrder - b.walkingOrder);

  const routes: TimeBasedRoute[] = [];

  // Build cumulative time and pick sections that fit each budget
  let cumulative = 0;
  const sectionTimes: { section: MuseumSection; cumMinutes: number }[] = [];
  for (const section of sections) {
    if (section.isEntrance) {
      sectionTimes.push({ section, cumMinutes: 0 });
      continue;
    }
    cumulative += estimateSectionMinutes(section);
    sectionTimes.push({ section, cumMinutes: cumulative });
  }

  const budgets: { minutes: 30 | 60 | 120; label: FullLanguageRecord<string> }[] = [
    { minutes: 30, label: langRecord({ en: "Quick Visit (30 min)", es: "Visita Rápida (30 min)", he: "ביקור מהיר (30 דק')" }) },
    { minutes: 60, label: langRecord({ en: "Standard Tour (1 hour)", es: "Tour Estándar (1 hora)", he: "סיור סטנדרטי (שעה)" }) },
    { minutes: 120, label: langRecord({ en: "Deep Dive (2 hours)", es: "Inmersión Profunda (2 horas)", he: "צלילה עמוקה (שעתיים)" }) },
  ];

  for (const budget of budgets) {
    const included = sectionTimes.filter(st => st.cumMinutes <= budget.minutes);
    if (included.length < 2) continue; // Need at least entrance + 1 section

    const sectionIds = included.map(st => st.section.id);
    const stopCount = included
      .filter(st => !st.section.isEntrance)
      .reduce((n, st) => n + st.section.highlights.length, 0);

    const topNames = included
      .flatMap(st => st.section.highlights.map(h => h.title))
      .slice(0, 4);

    routes.push({
      minutes: budget.minutes,
      label: budget.label,
      sectionIds,
      stopCount: Math.min(stopCount, budget.minutes === 30 ? 5 : budget.minutes === 60 ? 8 : 15),
      preview: langRecord({
        en: `You'll see ${topNames.slice(0, 3).join(", ")} and more`,
        es: `Verás ${topNames.slice(0, 3).join(", ")} y más`,
        he: `תראו ${topNames.slice(0, 3).join(", ")} ועוד`,
      }),
    });
  }

  return routes;
}

// ─── Practical tips ──────────────────────────────────────────────────────────

const MUSEUM_TIPS: Record<string, FullLanguageRecord<string[]>> = langRecordMap({
  met: langRecord({
    en: [
      "Wear comfortable shoes — the Met covers 2 million sq ft.",
      "The rooftop garden (seasonal) offers stunning Central Park views.",
      "Ask a guard for the quietest galleries — they know the hidden gems.",
      "The Egyptian Wing is best visited early before crowds build.",
    ],
    es: [
      "Usa zapatos cómodos — el Met tiene 190,000 m².",
      "El jardín de la azotea (temporal) ofrece vistas impresionantes de Central Park.",
      "Pregunta a un guardia por las galerías más tranquilas.",
      "El Ala Egipcia se visita mejor temprano.",
    ],
    he: [
      "נעלו נעליים נוחות — המט משתרע על פני 190,000 מ\"ר.",
      "גינת הגג (עונתית) מציעה נוף מדהים של סנטרל פארק.",
      "שאלו שומר על הגלריות השקטות ביותר — הם מכירים את הפנינים הנסתרות.",
      "הכנף המצרית מומלצת בשעות הבוקר לפני שמגיעים ההמונים.",
    ],
  }),
  louvre: langRecord({
    en: [
      "Enter through the Richelieu passage or Carrousel du Louvre to avoid the Pyramid line.",
      "The Mona Lisa room is busiest 11 AM – 2 PM. Visit early or late.",
      "Don't miss the Winged Victory at the top of the Daru staircase — it's breathtaking.",
      "The Louvre is too large for one visit. Pick 2–3 wings and enjoy them fully.",
    ],
    es: [
      "Entra por el pasaje Richelieu o el Carrousel du Louvre para evitar la cola de la Pirámide.",
      "La sala de la Mona Lisa está más llena entre las 11 y las 14h.",
      "No te pierdas la Victoria de Samotracia en lo alto de la escalera Daru.",
      "El Louvre es demasiado grande para una visita. Elige 2–3 alas y disfrútalas.",
    ],
    he: [
      "היכנסו דרך מעבר רישלייה או הקרוסל דו לובר כדי להימנע מתור הפירמידה.",
      "חדר המונה ליזה עמוס ביותר בין 11 ל-14. בקרו מוקדם או מאוחר.",
      "אל תפספסו את הניצחון מסמותרקי בראש מדרגות דרו — זה עוצר נשימה.",
      "הלובר גדול מדי לביקור אחד. בחרו 2-3 כנפיים ותהנו מהן.",
    ],
  }),
});

// ─── Default amenities fallback ──────────────────────────────────────────────

function getDefaultAmenities(): Amenity[] {
  return [
    { type: "restroom", name: langRecord({ en: "Restrooms", es: "Baños", he: "שירותים" }), location: "Near entrance and each floor" },
    { type: "coat_check", name: langRecord({ en: "Coat Check", es: "Guardarropa", he: "מלתחה" }), location: "Near main entrance" },
    { type: "gift_shop", name: langRecord({ en: "Gift Shop", es: "Tienda", he: "חנות מזכרות" }), location: "Near exit" },
    { type: "wheelchair", name: langRecord({ en: "Wheelchair Access", es: "Acceso silla de ruedas", he: "נגישות כיסא גלגלים" }), location: "Elevators available" },
    { type: "wifi", name: langRecord({ en: "Free WiFi", es: "WiFi gratis", he: "WiFi חינם" }), location: "Museum-wide" },
  ];
}

function getDefaultTips(): FullLanguageRecord<string[]> {
  return langRecord({
    en: [
      "Wear comfortable shoes — museums involve a lot of walking.",
      "Ask staff for recommendations — they often know the best hidden pieces.",
      "Take breaks — museum fatigue is real. A café stop restores your focus.",
    ],
    es: [
      "Usa zapatos cómodos — los museos implican mucho caminar.",
      "Pregunta al personal por recomendaciones — suelen conocer las mejores piezas ocultas.",
      "Toma descansos — la fatiga de museo es real. Una pausa en el café renueva tu concentración.",
    ],
    he: [
      "נעלו נעליים נוחות — ביקורים במוזיאון כוללים הליכה רבה.",
      "שאלו את הצוות להמלצות — הם לרוב מכירים את היצירות הנסתרות.",
      "קחו הפסקות — עייפות מוזיאון היא אמיתית. עצירה בקפה מרעננת את הריכוז.",
    ],
  });
}

// ─── Main builder ────────────────────────────────────────────────────────────

export function buildPreVisitPlan(museumId: string): PreVisitPlan | null {
  const profile = MUSEUM_PROFILES[museumId];
  if (!profile) return null;

  const hours = MUSEUM_HOURS[museumId] || {
    standard: "Check museum website",
    closedDays: [],
    notes: "Hours may vary — verify before your visit",
  };
  const tickets = MUSEUM_TICKETS[museumId] || {
    adultPrice: "Check museum website",
    discounts: [],
    purchaseMethod: "Check museum website",
  };

  // Build freshness disclaimer from verification dates
  const verifiedDate = hours.lastVerified || tickets.lastVerified;
  const websiteUrl = profile.website || hours.sourceUrl || tickets.sourceUrl || "";
  const websiteDomain = websiteUrl ? new URL(websiteUrl).hostname.replace(/^www\./, "") : "the museum's website";
  const freshnessDisclaimer = buildFreshnessDisclaimer(verifiedDate, websiteDomain);

  return {
    museumId,
    museumName: profile.shortName || profile.name,
    hours,
    tickets,
    amenities: MUSEUM_AMENITIES[museumId] || getDefaultAmenities(),
    themeSuggestions: buildThemeSuggestions(museumId),
    timeRoutes: buildTimeRoutes(museumId),
    tips: MUSEUM_TIPS[museumId] || getDefaultTips(),
    officialWebsite: websiteUrl || undefined,
    freshnessDisclaimer,
  };
}

/**
 * Build a localized freshness disclaimer for hours and prices.
 */
function buildFreshnessDisclaimer(
  verifiedDate: string | undefined,
  websiteDomain: string,
): FullLanguageRecord<string> {
  if (verifiedDate) {
    return langRecord({
      en: `Hours and prices last verified ${verifiedDate}. Always confirm at ${websiteDomain} before your visit.`,
      es: `Horarios y precios verificados por última vez el ${verifiedDate}. Confirma siempre en ${websiteDomain} antes de tu visita.`,
      he: `שעות ומחירים אומתו לאחרונה ב-${verifiedDate}. תמיד אשרו ב-${websiteDomain} לפני הביקור.`,
    });
  }
  return langRecord({
    en: `Hours and prices may change. Always verify at ${websiteDomain} before your visit.`,
    es: `Los horarios y precios pueden cambiar. Verifica siempre en ${websiteDomain} antes de tu visita.`,
    he: `שעות ומחירים עשויים להשתנות. בדקו תמיד ב-${websiteDomain} לפני הביקור.`,
  });
}

// ─── Amenity icon helper ─────────────────────────────────────────────────────

export const AMENITY_ICONS: Record<Amenity["type"], string> = langRecordMap({
  restroom: "🚻",
  cafe: "☕",
  restaurant: "🍽️",
  coat_check: "🧥",
  gift_shop: "🛍️",
  lockers: "🔒",
  wheelchair: "♿",
  strollers: "👶",
  audio_guide: "🎧",
  wifi: "📶",
  water_fountain: "🚰",
  nursing_room: "🤱",
  first_aid: "🏥",
});
