/**
 * Museum Profiles Database
 * 
 * Rich information about museums including:
 * - Images, location, description
 * - Famous for, visitor count, importance
 * - Opening hours, ticket info, highlights
 */

import type { Language, FullLanguageRecord } from "./i18n/languages";
import { langRecord, getLocalizedTemplate, langRecordMap } from "./i18n/languages";

export interface MuseumProfile {
  id: string;
  name: string;
  shortName?: string;
  /** Hero image URL (verified Unsplash CDN — each photo manually confirmed to depict this museum) */
  imageUrl: string;
  /** Thumbnail/avatar image */
  thumbnailUrl: string;
  /** Location details */
  location: {
    city: string;
    country: string;
    address: string;
    coordinates?: { lat: number; lng: number };
  };
  /** What this museum is famous for */
  famousFor: string[];
  /** Annual visitor count (approximate) */
  annualVisitors: number;
  /** Year founded/opened */
  founded: number;
  /** Short description */
  description: FullLanguageRecord<string>;
  /** Why it's important to visit */
  importance: FullLanguageRecord<string>;
  /** Top highlights/must-see items */
  highlights: string[];
  /** Museum type/category */
  category: "art" | "history" | "science" | "natural-history" | "contemporary" | "specialized" | "memorial";
  /** Size indicator */
  size: "small" | "medium" | "large" | "massive";
  /** Average visit duration in hours */
  avgVisitHours: number;
  /** Website URL */
  website?: string;
  /** Color theme for the museum card */
  themeColor?: string;
}

/**
 * Museum profiles database
 */
export const MUSEUM_PROFILES: Record<string, MuseumProfile> = {
  // === MAJOR WORLD MUSEUMS ===
  "met": {
    id: "met",
    name: "The Metropolitan Museum of Art",
    shortName: "The Met",
    imageUrl: "https://images.unsplash.com/photo-1665399319491-e3f198e8e60a?w=800&q=80",
    thumbnailUrl: "https://images.unsplash.com/photo-1665399319491-e3f198e8e60a?w=200&q=80",
    location: {
      city: "New York",
      country: "USA",
      address: "1000 5th Ave, New York, NY 10028",
      coordinates: { lat: 40.7794, lng: -73.9632 },
    },
    famousFor: ["Egyptian Temple of Dendur", "European Paintings", "Arms and Armor", "American Wing"],
    annualVisitors: 5800000,
    founded: 1870,
    description: langRecord({
      en: "One of the world's largest and most comprehensive art museums, spanning 5,000 years of world culture.",
      es: "Uno de los museos de arte más grandes y completos del mundo, que abarca 5.000 años de cultura mundial.",
      he: "אחד ממוזיאוני האמנות הגדולים והמקיפים בעולם, המשתרע על פני 5,000 שנות תרבות עולמית.",
    }),
    importance: langRecord({
      en: "One of the largest art collections in the world, with masterpieces from cultures spanning 5,000 years. The Temple of Dendur is the only complete Egyptian temple in the Western Hemisphere.",
      es: "Alberga más de 2 millones de obras de arte, incluyendo obras maestras de culturas que abarcan 5.000 años.",
      he: "מאכלס למעלה מ-2 מיליון יצירות אמנות, כולל יצירות מופת מכל הציביליזציות.",
    }),
    highlights: ["Temple of Dendur", "Washington Crossing the Delaware", "Van Gogh's Self-Portrait", "Egyptian Mummies"],
    category: "art",
    size: "massive",
    avgVisitHours: 4,
    website: "https://www.metmuseum.org",
    themeColor: "#C41E3A",
  },
  
  "louvre": {
    id: "louvre",
    name: "Musée du Louvre",
    shortName: "The Louvre",
    imageUrl: "https://images.unsplash.com/photo-1756307947631-40d920500fa5?w=800&q=80",
    thumbnailUrl: "https://images.unsplash.com/photo-1756307947631-40d920500fa5?w=200&q=80",
    location: {
      city: "Paris",
      country: "France",
      address: "Rue de Rivoli, 75001 Paris",
      coordinates: { lat: 48.8606, lng: 2.3376 },
    },
    famousFor: ["Mona Lisa", "Venus de Milo", "Winged Victory", "Glass Pyramid"],
    annualVisitors: 9600000,
    founded: 1793,
    description: langRecord({
      en: "One of the world's most visited museums and a historic monument, housed in a 12th-century fortress turned royal palace.",
      es: "El museo y monumento histórico más visitado del mundo, ubicado en una fortaleza del siglo XII convertida en palacio real.",
      he: "המוזיאון והאתר ההיסטורי המבוקר ביותר בעולם, השוכן במבצר מהמאה ה-12 שהפך לארמון מלכותי.",
    }),
    importance: langRecord({
      en: "Home to the Mona Lisa and hundreds of thousands of objects spanning 11,000 years of human history. The glass pyramid entrance is an architectural icon.",
      es: "Hogar de la Mona Lisa y 380.000 objetos que abarcan 11.000 años de historia humana.",
      he: "בית למונה ליזה ול-380,000 פריטים המשתרעים על פני 11,000 שנות ציביליזציה אנושית.",
    }),
    highlights: ["Mona Lisa", "Venus de Milo", "Winged Victory of Samothrace", "Code of Hammurabi"],
    category: "art",
    size: "massive",
    avgVisitHours: 5,
    website: "https://www.louvre.fr",
    themeColor: "#1E3A5F",
  },
  
  "british-museum": {
    id: "british-museum",
    name: "The British Museum",
    shortName: "British Museum",
    imageUrl: "https://images.unsplash.com/photo-1660898405611-0be730707aa3?w=800&q=80",
    thumbnailUrl: "https://images.unsplash.com/photo-1660898405611-0be730707aa3?w=200&q=80",
    location: {
      city: "London",
      country: "United Kingdom",
      address: "Great Russell St, London WC1B 3DG",
      coordinates: { lat: 51.5194, lng: -0.1269 },
    },
    famousFor: ["Rosetta Stone", "Parthenon Sculptures", "Egyptian Mummies", "Sutton Hoo"],
    annualVisitors: 5800000,
    founded: 1753,
    description: langRecord({
      en: "The first public national museum in the world, dedicated to human history, art, and culture with over 8 million works.",
      es: "El primer museo nacional público del mundo, dedicado a la historia humana, el arte y la cultura con más de 8 millones de obras.",
      he: "המוזיאון הלאומי הציבורי הראשון בעולם, המוקדש להיסטוריה האנושית, אמנות ותרבות עם למעלה מ-8 מיליון יצירות.",
    }),
    importance: langRecord({
      en: "The Rosetta Stone enabled modern scholars to decipher Egyptian hieroglyphics. The permanent collection has historically been free to visit — though many of its objects have complex histories of acquisition. Check the museum's website for current admission details.",
      es: "La Piedra de Rosetta permitió a los estudiosos modernos descifrar los jeroglíficos egipcios. La colección permanente ha sido históricamente gratuita — aunque muchos de sus objetos tienen historias de adquisición complejas. Consulta el sitio web del museo para detalles de admisión actuales.",
      he: "אבן הרוזטה אפשרה לחוקרים מודרניים לפענח את ההירוגליפים המצריים. האוסף הקבוע היה היסטורית חינמי — אם כי לרבים מהחפצים שלו יש היסטוריות רכישה מורכבות. בדקו באתר המוזיאון לפרטי כניסה עדכניים.",
    }),
    highlights: ["Rosetta Stone", "Parthenon Sculptures", "Egyptian Mummies", "Lewis Chessmen"],
    category: "history",
    size: "massive",
    avgVisitHours: 4,
    website: "https://www.britishmuseum.org",
    themeColor: "#1B365D",
  },
  
  "aic": {
    id: "aic",
    name: "Art Institute of Chicago",
    shortName: "Art Institute",
    imageUrl: "https://images.unsplash.com/photo-1724626730905-9641f903f942?w=800&q=80",
    thumbnailUrl: "https://images.unsplash.com/photo-1724626730905-9641f903f942?w=200&q=80",
    location: {
      city: "Chicago",
      country: "USA",
      address: "111 S Michigan Ave, Chicago, IL 60603",
      coordinates: { lat: 41.8796, lng: -87.6237 },
    },
    famousFor: ["American Gothic", "A Sunday on La Grande Jatte", "Nighthawks", "Impressionist Collection"],
    annualVisitors: 1500000,
    founded: 1879,
    description: langRecord({
      en: "One of the oldest and largest art museums in the United States, home to the finest collection of Impressionist paintings outside France.",
      es: "Uno de los museos de arte más antiguos y grandes de los Estados Unidos, hogar de la mejor colección de pinturas impresionistas fuera de Francia.",
      he: "אחד ממוזיאוני האמנות הוותיקים והגדולים בארצות הברית, בית לאוסף הציורים האימפרסיוניסטיים הטוב ביותר מחוץ לצרפת.",
    }),
    importance: langRecord({
      en: "Houses iconic American artworks like 'American Gothic' and the world's best collection of French Impressionism including Monet's haystacks and Seurat's pointillist masterpiece.",
      es: "Alberga obras de arte estadounidenses icónicas como 'American Gothic' y la mejor colección mundial de impresionismo francés.",
      he: "מאכלס יצירות אמריקאיות אייקוניות כמו 'אמריקן גותיק' ואת האוסף הטוב בעולם של אימפרסיוניזם צרפתי.",
    }),
    highlights: ["American Gothic", "A Sunday on La Grande Jatte", "Nighthawks", "The Old Guitarist"],
    category: "art",
    size: "large",
    avgVisitHours: 3,
    website: "https://www.artic.edu",
    themeColor: "#B71234",
  },
  
  "moma": {
    id: "moma",
    name: "Museum of Modern Art",
    shortName: "MoMA",
    imageUrl: "https://images.unsplash.com/photo-1576531946810-5b358dc8d545?w=800&q=80",
    thumbnailUrl: "https://images.unsplash.com/photo-1576531946810-5b358dc8d545?w=200&q=80",
    location: {
      city: "New York",
      country: "USA",
      address: "11 W 53rd St, New York, NY 10019",
      coordinates: { lat: 40.7614, lng: -73.9776 },
    },
    famousFor: ["Starry Night", "Campbell's Soup Cans", "Les Demoiselles d'Avignon", "The Persistence of Memory"],
    annualVisitors: 2700000,
    founded: 1929,
    description: langRecord({
      en: "The world's most influential modern art museum, pioneering the concept of collecting and displaying contemporary art.",
      es: "El museo de arte moderno más influyente del mundo, pionero en el concepto de coleccionar y exhibir arte contemporáneo.",
      he: "מוזיאון האמנות המודרנית המשפיע ביותר בעולם, חלוץ בקונספט של אסיפה והצגת אמנות עכשווית.",
    }),
    importance: langRecord({
      en: "Defined what modern art means. Home to Van Gogh's 'Starry Night' and Warhol's iconic pop art. Changed how the world views contemporary creativity.",
      es: "Definió lo que significa el arte moderno. Hogar de 'La noche estrellada' de Van Gogh y el icónico arte pop de Warhol.",
      he: "הגדיר את משמעות האמנות המודרנית. בית ל'ליל כוכבים' של ואן גוך ולאמנות הפופ האייקונית של וורהול.",
    }),
    highlights: ["The Starry Night", "Campbell's Soup Cans", "Les Demoiselles d'Avignon", "The Persistence of Memory"],
    category: "contemporary",
    size: "large",
    avgVisitHours: 3,
    website: "https://www.moma.org",
    themeColor: "#000000",
  },
  
  "uffizi": {
    id: "uffizi",
    name: "Galleria degli Uffizi",
    shortName: "Uffizi Gallery",
    imageUrl: "https://images.unsplash.com/photo-1704658863645-809b68ac62cd?w=800&q=80",
    thumbnailUrl: "https://images.unsplash.com/photo-1704658863645-809b68ac62cd?w=200&q=80",
    location: {
      city: "Florence",
      country: "Italy",
      address: "Piazzale degli Uffizi, 6, 50122 Firenze",
      coordinates: { lat: 43.7687, lng: 11.2559 },
    },
    famousFor: ["Birth of Venus", "Primavera", "Annunciation", "Medici Collection"],
    annualVisitors: 2200000,
    founded: 1581,
    description: langRecord({
      en: "One of the oldest and most famous art museums in the Western world, housing the Medici family's Renaissance masterpiece collection.",
      es: "Uno de los museos de arte más antiguos y famosos del mundo occidental, que alberga la colección de obras maestras del Renacimiento de la familia Medici.",
      he: "אחד ממוזיאוני האמנות העתיקים והמפורסמים ביותר בעולם המערבי, המאכלס את אוסף יצירות המופת הרנסנסיות של משפחת מדיצ'י.",
    }),
    importance: langRecord({
      en: "The birthplace of Renaissance art appreciation. Botticelli's 'Birth of Venus' is one of the most recognized images in art history.",
      es: "El lugar de nacimiento de la apreciación del arte renacentista. El 'Nacimiento de Venus' de Botticelli es una de las imágenes más reconocidas en la historia del arte.",
      he: "מקום הולדת הערכת האמנות הרנסנסית. 'הולדת ונוס' של בוטיצ'לי היא אחת התמונות המוכרות ביותר בתולדות האמנות.",
    }),
    highlights: ["Birth of Venus", "Primavera", "Annunciation", "Tondo Doni"],
    category: "art",
    size: "large",
    avgVisitHours: 3,
    website: "https://www.uffizi.it",
    themeColor: "#8B4513",
  },
  
  "rijksmuseum": {
    id: "rijksmuseum",
    name: "Rijksmuseum",
    shortName: "Rijksmuseum",
    imageUrl: "https://images.unsplash.com/photo-1664563363995-5309a73e63c2?w=800&q=80",
    thumbnailUrl: "https://images.unsplash.com/photo-1664563363995-5309a73e63c2?w=200&q=80",
    location: {
      city: "Amsterdam",
      country: "Netherlands",
      address: "Museumstraat 1, 1071 XX Amsterdam",
      coordinates: { lat: 52.3600, lng: 4.8852 },
    },
    famousFor: ["The Night Watch", "The Milkmaid", "Dutch Golden Age", "Vermeer Collection"],
    annualVisitors: 2700000,
    founded: 1800,
    description: langRecord({
      en: "The national museum of the Netherlands, dedicated to arts and history with the world's largest collection of Dutch Golden Age paintings.",
      es: "El museo nacional de los Países Bajos, dedicado a las artes y la historia con la mayor colección de pinturas de la Edad de Oro holandesa.",
      he: "המוזיאון הלאומי של הולנד, המוקדש לאמנויות והיסטוריה עם אוסף הציורים הגדול בעולם מתור הזהב ההולנדי.",
    }),
    importance: langRecord({
      en: "Rembrandt's 'The Night Watch' is the crown jewel. The museum underwent a decade-long renovation, reopening in 2013 as a 21st-century treasure house.",
      es: "La 'Ronda de noche' de Rembrandt es la joya de la corona. El museo se sometió a una renovación de una década, reabriendo en 2013.",
      he: "'משמר הלילה' של רמברנדט הוא פנינת הכתר. המוזיאון עבר שיפוץ של עשור ונפתח מחדש ב-2013.",
    }),
    // NOTE: "Girl with a Pearl Earring" is owned by the Mauritshuis, not the Rijksmuseum.
    // It is occasionally loaned for special exhibitions. Do NOT list it as a permanent highlight.
    highlights: ["The Night Watch", "The Milkmaid", "The Jewish Bride", "Self-Portrait (Rembrandt)"],
    category: "art",
    size: "large",
    avgVisitHours: 3,
    website: "https://www.rijksmuseum.nl",
    themeColor: "#B22222",
  },
  
  "prado": {
    id: "prado",
    name: "Museo Nacional del Prado",
    shortName: "Museo del Prado",
    imageUrl: "https://images.unsplash.com/photo-1766083685964-9c2781f6d658?w=800&q=80",
    thumbnailUrl: "https://images.unsplash.com/photo-1766083685964-9c2781f6d658?w=200&q=80",
    location: {
      city: "Madrid",
      country: "Spain",
      address: "Calle de Ruiz de Alarcón, 23, 28014 Madrid",
      coordinates: { lat: 40.4138, lng: -3.6921 },
    },
    famousFor: ["Las Meninas", "The Garden of Earthly Delights", "The Third of May 1808", "Spanish Masters"],
    annualVisitors: 3300000,
    founded: 1819,
    description: langRecord({
      en: "Spain's main national art museum, featuring the world's finest collection of Spanish art including Velázquez, Goya, and El Greco.",
      es: "El principal museo nacional de arte de España, con la mejor colección de arte español del mundo, incluyendo Velázquez, Goya y El Greco.",
      he: "מוזיאון האמנות הלאומי המרכזי של ספרד, המציג את האוסף הטוב בעולם של אמנות ספרדית כולל ולאסקז, גויה ואל גרקו.",
    }),
    importance: langRecord({
      en: "Velázquez's 'Las Meninas' is considered the world's greatest painting by many art historians. Houses Goya's haunting 'Black Paintings'.",
      es: "Las Meninas de Velázquez es considerada la mejor pintura del mundo por muchos historiadores del arte.",
      he: "'לאס מנינאס' של ולאסקז נחשבת לציור הגדול בעולם על ידי היסטוריונים רבים של אמנות.",
    }),
    highlights: ["Las Meninas", "The Garden of Earthly Delights", "The Third of May 1808", "Saturn Devouring His Son"],
    category: "art",
    size: "large",
    avgVisitHours: 3,
    website: "https://www.museodelprado.es",
    themeColor: "#6B8E23",
  },
  
  "hermitage": {
    id: "hermitage",
    name: "State Hermitage Museum",
    shortName: "The Hermitage",
    imageUrl: "https://images.unsplash.com/photo-1747404810265-77a54c59f2d1?w=800&q=80",
    thumbnailUrl: "https://images.unsplash.com/photo-1747404810265-77a54c59f2d1?w=200&q=80",
    location: {
      city: "St. Petersburg",
      country: "Russia",
      address: "Palace Sq, 2, St Petersburg, 190000",
      coordinates: { lat: 59.9398, lng: 30.3146 },
    },
    famousFor: ["Winter Palace", "Rembrandt Collection", "Scythian Gold", "Impressionist Art"],
    annualVisitors: 4900000,
    founded: 1764,
    description: langRecord({
      en: "The second largest art museum in the world, housed in the magnificent Winter Palace of the Russian Tsars.",
      es: "El segundo museo de arte más grande del mundo, ubicado en el magnífico Palacio de Invierno de los zares rusos.",
      he: "מוזיאון האמנות השני בגודלו בעולם, השוכן בארמון החורף המפואר של הצארים הרוסים.",
    }),
    importance: langRecord({
      en: "Three million artworks spanning from ancient Egypt to modern Europe. The Winter Palace itself is a work of art, with 1,945 windows and 1,500 rooms.",
      es: "Tres millones de obras de arte que abarcan desde el antiguo Egipto hasta la Europa moderna.",
      he: "שלושה מיליון יצירות אמנות המשתרעות ממצרים העתיקה ועד אירופה המודרנית.",
    }),
    highlights: ["Madonna Litta", "Return of the Prodigal Son", "Dance by Matisse", "Peacock Clock"],
    category: "art",
    size: "massive",
    avgVisitHours: 5,
    website: "https://www.hermitagemuseum.org",
    themeColor: "#006400",
  },
  
  "vatican-museums": {
    id: "vatican-museums",
    name: "Vatican Museums",
    shortName: "Vatican Museums",
    imageUrl: "https://images.unsplash.com/photo-1764507484379-927133f619b9?w=800&q=80",
    thumbnailUrl: "https://images.unsplash.com/photo-1764507484379-927133f619b9?w=200&q=80",
    location: {
      city: "Vatican City",
      country: "Vatican City",
      address: "Viale Vaticano, 00165 Roma",
      coordinates: { lat: 41.9065, lng: 12.4536 },
    },
    famousFor: ["Sistine Chapel", "Raphael Rooms", "Laocoön", "St. Peter's Basilica View"],
    annualVisitors: 6800000,
    founded: 1506,
    description: langRecord({
      en: "The public art and sculpture museums in the Vatican City, featuring some of the most renowned Renaissance masterpieces.",
      es: "Los museos públicos de arte y escultura en la Ciudad del Vaticano, con algunas de las obras maestras más renombradas del Renacimiento.",
      he: "מוזיאוני האמנות והפיסול הציבוריים בוותיקן, המציגים חלק מיצירות המופת המפורסמות ביותר מהרנסנס.",
    }),
    importance: langRecord({
      en: "Michelangelo's Sistine Chapel ceiling is arguably the greatest artistic achievement in history. The collection spans 70,000 works with 20,000 on display.",
      es: "El techo de la Capilla Sixtina de Miguel Ángel es posiblemente el mayor logro artístico de la historia.",
      he: "תקרת הקפלה הסיסטינית של מיכלאנג'לו היא ללא ספק ההישג האמנותי הגדול ביותר בהיסטוריה.",
    }),
    highlights: ["Sistine Chapel Ceiling", "The School of Athens", "Laocoön and His Sons", "Apollo Belvedere"],
    category: "art",
    size: "massive",
    avgVisitHours: 4,
    website: "https://www.museivaticani.va",
    themeColor: "#FFD700",
  },
  
  "smithsonian": {
    id: "smithsonian",
    name: "Smithsonian American Art Museum",
    shortName: "Smithsonian",
    imageUrl: "https://images.unsplash.com/photo-1520525003249-2b9cdda513bc?w=800&q=80",
    thumbnailUrl: "https://images.unsplash.com/photo-1520525003249-2b9cdda513bc?w=200&q=80",
    location: {
      city: "Washington D.C.",
      country: "USA",
      address: "8th and G Streets NW, Washington, D.C. 20004",
      coordinates: { lat: 38.8977, lng: -77.0230 },
    },
    famousFor: ["American Art Collection", "Contemporary Craft", "Video Game Art", "Folk Art"],
    annualVisitors: 1100000,
    founded: 1829,
    description: langRecord({
      en: "Home to one of the world's largest and most inclusive collections of American art, from colonial times to present.",
      es: "Hogar de una de las colecciones de arte estadounidense más grandes e inclusivas del mundo, desde la época colonial hasta el presente.",
      he: "בית לאחד מאוספי האמנות האמריקאית הגדולים והמכלילים ביותר בעולם, מתקופת הקולוניות ועד היום.",
    }),
    importance: langRecord({
      en: "Admission has historically been free, embodying the Smithsonian mission of 'the increase and diffusion of knowledge.' Part of the world's largest museum complex. Verify current admission at the museum's website.",
      es: "La entrada ha sido históricamente gratuita, encarnando la misión del Smithsonian de 'el aumento y difusión del conocimiento'. Verifica la admisión actual en el sitio web del museo.",
      he: "הכניסה הייתה היסטורית חינמית, בהתאם למשימת סמית'סוניאן של 'הגדלה והפצת הידע'. חלק ממתחם המוזיאונים הגדול בעולם. אמתו כניסה עדכנית באתר המוזיאון.",
    }),
    highlights: ["Electronic Superhighway", "Throne of the Third Heaven", "American West Art", "Contemporary Crafts"],
    category: "art",
    size: "large",
    avgVisitHours: 2,
    website: "https://americanart.si.edu",
    themeColor: "#002868",
  },
  
  "amnh": {
    id: "amnh",
    name: "American Museum of Natural History",
    shortName: "Natural History",
    imageUrl: "https://images.unsplash.com/photo-1539233406165-4a1007febe4b?w=800&q=80",
    thumbnailUrl: "https://images.unsplash.com/photo-1539233406165-4a1007febe4b?w=200&q=80",
    location: {
      city: "New York",
      country: "USA",
      address: "200 Central Park West, New York, NY 10024",
      coordinates: { lat: 40.7813, lng: -73.9740 },
    },
    famousFor: ["T-Rex Skeleton", "Blue Whale Model", "Planetarium", "Dioramas"],
    annualVisitors: 5000000,
    founded: 1869,
    description: langRecord({
      en: "One of the largest natural history museums in the world, featuring 45 permanent exhibition halls on everything from human origins to outer space.",
      es: "Uno de los museos de historia natural más grandes del mundo, con 45 salas de exhibición permanente.",
      he: "אחד ממוזיאוני הטבע הגדולים בעולם, המציג 45 אולמות תצוגה קבועים על הכל מתחילת האנושות ועד החלל.",
    }),
    importance: langRecord({
      en: "The famous T-Rex skeleton and life-size blue whale model have inspired generations. The Rose Center Planetarium is world-class.",
      es: "El famoso esqueleto de T-Rex y el modelo de ballena azul a tamaño real han inspirado generaciones.",
      he: "שלד הטי-רקס המפורסם ודגם הלווייתן הכחול בגודל טבעי העניקו השראה לדורות.",
    }),
    highlights: ["T-Rex Skeleton", "Blue Whale Model", "Hall of Biodiversity", "Rose Center Planetarium"],
    category: "natural-history",
    size: "massive",
    avgVisitHours: 4,
    website: "https://www.amnh.org",
    themeColor: "#4169E1",
  },
  
  "getty": {
    id: "getty",
    name: "The Getty Center",
    shortName: "The Getty",
    imageUrl: "https://images.unsplash.com/photo-1508965068988-c880392f61d4?w=800&q=80",
    thumbnailUrl: "https://images.unsplash.com/photo-1508965068988-c880392f61d4?w=200&q=80",
    location: {
      city: "Los Angeles",
      country: "USA",
      address: "1200 Getty Center Dr, Los Angeles, CA 90049",
      coordinates: { lat: 34.0780, lng: -118.4741 },
    },
    famousFor: ["Irises by Van Gogh", "Richard Meier Architecture", "Gardens", "LA Views"],
    annualVisitors: 1800000,
    founded: 1997,
    description: langRecord({
      en: "A stunning hilltop campus housing European paintings, drawings, and decorative arts with breathtaking views of Los Angeles.",
      es: "Un impresionante campus en la cima de una colina que alberga pinturas europeas, dibujos y artes decorativas.",
      he: "קמפוס מדהים על גבעה המאכלס ציורים אירופיים, רישומים ואמנות דקורטיבית עם נוף עוצר נשימה של לוס אנג'לס.",
    }),
    importance: langRecord({
      en: "Admission has historically been free, with parking available — making world-class art accessible to all. The Richard Meier-designed buildings are architectural masterpieces. Verify current visitor information at the museum's website.",
      es: "La entrada ha sido históricamente gratuita, con estacionamiento disponible — haciendo que el arte de clase mundial sea accesible para todos. Verifica la información actual en el sitio web del museo.",
      he: "הכניסה הייתה היסטורית חינמית, עם חניה זמינה — מה שמנגיש אמנות ברמה עולמית לכולם. הבניינים שתוכננו על ידי ריצ'רד מאייר הם יצירות מופת אדריכליות. אמתו מידע עדכני באתר המוזיאון.",
    }),
    highlights: ["Irises", "The Central Garden", "Manuscripts Collection", "Photography Collection"],
    category: "art",
    size: "large",
    avgVisitHours: 3,
    website: "https://www.getty.edu",
    themeColor: "#C5B358",
  },
  
  // Additional important museums
  "tate-modern": {
    id: "tate-modern",
    name: "Tate Modern",
    shortName: "Tate Modern",
    imageUrl: "https://images.unsplash.com/photo-1740598161630-881a4722b5c9?w=800&q=80",
    thumbnailUrl: "https://images.unsplash.com/photo-1740598161630-881a4722b5c9?w=200&q=80",
    location: {
      city: "London",
      country: "United Kingdom",
      address: "Bankside, London SE1 9TG",
      coordinates: { lat: 51.5076, lng: -0.0994 },
    },
    famousFor: ["Modern Art", "Turbine Hall", "Industrial Architecture", "Free Admission"],
    annualVisitors: 5800000,
    founded: 2000,
    description: langRecord({
      en: "Britain's national gallery of international modern and contemporary art, housed in the former Bankside Power Station.",
      es: "La galería nacional británica de arte moderno y contemporáneo internacional, ubicada en la antigua Central Eléctrica de Bankside.",
      he: "הגלריה הלאומית הבריטית לאמנות מודרנית ועכשווית בינלאומית, השוכנת בתחנת הכוח לשעבר של בנקסייד.",
    }),
    importance: langRecord({
      en: "The permanent collection has historically been free to visit, and the stunning Turbine Hall installations make modern art accessible to millions. Iconic Thames-side location with views to St. Paul's. Check the museum's website for current admission details.",
      es: "La colección permanente ha sido históricamente gratuita, y las impresionantes instalaciones del Turbine Hall hacen que el arte moderno sea accesible para millones. Consulta el sitio web del museo para detalles actuales.",
      he: "האוסף הקבוע היה היסטורית חינמי, והתקנות המרהיבות באולם הטורבינה מנגישים אמנות מודרנית למיליונים. בדקו באתר המוזיאון לפרטים עדכניים.",
    }),
    highlights: ["Turbine Hall Installations", "Rothko Room", "Picasso Collection", "Warhol Works"],
    category: "contemporary",
    size: "large",
    avgVisitHours: 3,
    website: "https://www.tate.org.uk/visit/tate-modern",
    themeColor: "#000000",
  },

  "musee-d-orsay": {
    id: "musee-d-orsay",
    name: "Musée d'Orsay",
    shortName: "Orsay",
    imageUrl: "https://images.unsplash.com/photo-1683347435150-bd0fc72987c3?w=800&q=80",
    thumbnailUrl: "https://images.unsplash.com/photo-1683347435150-bd0fc72987c3?w=200&q=80",
    location: {
      city: "Paris",
      country: "France",
      address: "1 Rue de la Légion d'Honneur, 75007 Paris",
      coordinates: { lat: 48.8600, lng: 2.3266 },
    },
    famousFor: ["Impressionist Art", "Van Gogh", "Monet", "Former Railway Station"],
    annualVisitors: 3600000,
    founded: 1986,
    description: langRecord({
      en: "The world's greatest collection of Impressionist and Post-Impressionist masterpieces, housed in a stunning Beaux-Arts railway station.",
      es: "La mejor colección del mundo de obras maestras impresionistas y postimpresionistas, alojada en una impresionante estación de tren de estilo Beaux-Arts.",
      he: "האוסף הגדול בעולם של יצירות מופת אימפרסיוניסטיות ופוסט-אימפרסיוניסטיות, בתחנת רכבת מרהיבה בסגנון בוז-אר.",
    }),
    importance: langRecord({
      en: "Van Gogh, Monet, Renoir, Degas—the Orsay holds the definitive collection of the art movement that changed everything.",
      es: "Van Gogh, Monet, Renoir, Degas—el Orsay alberga la colección definitiva del movimiento artístico que lo cambió todo.",
      he: "ואן גוך, מונה, רנואר, דגא—האורסיי מחזיק באוסף הקובע של התנועה האמנותית ששינתה הכל.",
    }),
    highlights: ["Starry Night Over the Rhône", "Luncheon on the Grass", "Bal du moulin de la Galette", "Self-Portrait (Van Gogh)"],
    category: "art",
    size: "large",
    avgVisitHours: 3,
    website: "https://www.musee-orsay.fr",
    themeColor: "#3D5A80",
  },

  "national-gallery-london": {
    id: "national-gallery-london",
    name: "The National Gallery",
    shortName: "National Gallery",
    imageUrl: "https://images.unsplash.com/photo-1680823896520-be2e18ca94b2?w=800&q=80",
    thumbnailUrl: "https://images.unsplash.com/photo-1680823896520-be2e18ca94b2?w=200&q=80",
    location: {
      city: "London",
      country: "United Kingdom",
      address: "Trafalgar Square, London WC2N 5DN",
      coordinates: { lat: 51.5089, lng: -0.1283 },
    },
    famousFor: ["European Paintings", "Van Gogh's Sunflowers", "Trafalgar Square", "Free Admission"],
    annualVisitors: 5200000,
    founded: 1824,
    description: langRecord({
      en: "Home to over 2,300 paintings dating from the 13th to the 19th century, including works by da Vinci, Rembrandt, and Van Gogh.",
      es: "Hogar de más de 2.300 pinturas que datan del siglo XIII al XIX, incluyendo obras de da Vinci, Rembrandt y Van Gogh.",
      he: "בית ליותר מ-2,300 ציורים מהמאה ה-13 עד ה-19, כולל יצירות של דה וינצ'י, רמברנדט וואן גוך.",
    }),
    importance: langRecord({
      en: "The permanent collection has historically been free to visit, and the central Trafalgar Square location makes this one of the world's most visited art museums. Van Gogh's Sunflowers is an icon. Check the museum's website for current admission details.",
      es: "La colección permanente ha sido históricamente gratuita, y la ubicación central en Trafalgar Square lo convierte en uno de los museos más visitados del mundo. Consulta el sitio web para detalles actuales.",
      he: "האוסף הקבוע היה היסטורית חינמי, והמיקום המרכזי בכיכר טרפלגר הופכים זאת לאחד המוזיאונים המבוקרים בעולם. בדקו באתר לפרטים עדכניים.",
    }),
    highlights: ["Sunflowers", "The Arnolfini Portrait", "The Fighting Temeraire", "Virgin of the Rocks"],
    category: "art",
    size: "large",
    avgVisitHours: 3,
    website: "https://www.nationalgallery.org.uk",
    themeColor: "#7B2D26",
  },

  "tokyo-national-museum": {
    id: "tokyo-national-museum",
    name: "Tokyo National Museum",
    shortName: "Tokyo National",
    imageUrl: "https://images.unsplash.com/photo-1682588383933-4298c4878037?w=800&q=80",
    thumbnailUrl: "https://images.unsplash.com/photo-1682588383933-4298c4878037?w=200&q=80",
    location: {
      city: "Tokyo",
      country: "Japan",
      address: "13-9 Uenokoen, Taito City, Tokyo 110-8712",
      coordinates: { lat: 35.7189, lng: 139.7765 },
    },
    famousFor: ["Japanese Art", "Samurai Armor", "Buddhist Art", "National Treasures"],
    annualVisitors: 2200000,
    founded: 1872,
    description: langRecord({
      en: "Japan's oldest and largest museum, with a comprehensive collection of art and archaeological artifacts from Japan and broader Asia.",
      es: "El museo más antiguo y grande de Japón, con una colección completa de arte y artefactos arqueológicos de Japón y Asia.",
      he: "המוזיאון העתיק והגדול ביותר ביפן, עם אוסף מקיף של אמנות וממצאים ארכיאולוגיים מיפן ואסיה.",
    }),
    importance: langRecord({
      en: "Houses 89 National Treasures and 648 Important Cultural Properties. The finest collection of Japanese art anywhere in the world.",
      es: "Alberga 89 Tesoros Nacionales y 648 Propiedades Culturales Importantes. La mejor colección de arte japonés del mundo.",
      he: "מאכלס 89 אוצרות לאומיים ו-648 נכסי תרבות חשובים. האוסף הטוב ביותר של אמנות יפנית בעולם.",
    }),
    highlights: ["Samurai Armor Collection", "Haniwa Figures", "Buddhist Sculptures", "Ukiyo-e Prints"],
    category: "art",
    size: "large",
    avgVisitHours: 3,
    website: "https://www.tnm.jp",
    themeColor: "#8B0000",
  },

  "israel-museum": {
    id: "israel-museum",
    name: "Israel Museum",
    shortName: "Israel Museum",
    imageUrl: "https://images.unsplash.com/photo-1658510981473-74f9920add0c?w=800&q=80",
    thumbnailUrl: "https://images.unsplash.com/photo-1658510981473-74f9920add0c?w=200&q=80",
    location: {
      city: "Jerusalem",
      country: "Israel",
      address: "Derech Ruppin 11, Jerusalem",
      coordinates: { lat: 31.7730, lng: 35.2045 },
    },
    famousFor: ["Dead Sea Scrolls", "Shrine of the Book", "Model of Jerusalem", "Israeli Art"],
    annualVisitors: 900000,
    founded: 1965,
    description: langRecord({
      en: "Israel's national museum and largest cultural institution, housing the Dead Sea Scrolls and encyclopedic archaeological collections.",
      es: "El museo nacional de Israel y la institución cultural más grande, que alberga los Rollos del Mar Muerto y colecciones arqueológicas enciclopédicas.",
      he: "המוזיאון הלאומי של ישראל והמוסד התרבותי הגדול ביותר, המאכלס את מגילות ים המלח ואוספים ארכיאולוגיים אנציקלופדיים.",
    }),
    importance: langRecord({
      en: "The Dead Sea Scrolls are among humanity's most significant archaeological discoveries. The Shrine of the Book's architecture is iconic.",
      es: "Los Rollos del Mar Muerto se encuentran entre los descubrimientos arqueológicos más significativos de la humanidad.",
      he: "מגילות ים המלח הן בין הממצאים הארכיאולוגיים המשמעותיים ביותר של האנושות. האדריכלות של היכל הספר היא אייקונית.",
    }),
    highlights: ["Dead Sea Scrolls", "Shrine of the Book", "Second Temple Model", "Jewish Art and Life"],
    category: "history",
    size: "large",
    avgVisitHours: 3,
    website: "https://www.imj.org.il",
    themeColor: "#C4A35A",
  },
};

/**
 * Get museum profile by ID
 */
export function getMuseumProfile(museumId: string): MuseumProfile | null {
  return MUSEUM_PROFILES[museumId] || null;
}

/**
 * Format visitor count for display
 */
export function formatVisitorCount(count: number, language: Language = "en"): string {
  if (count >= 1000000) {
    const millions = (count / 1000000).toFixed(1);
    return language === "he" 
      ? `${millions} מיליון מבקרים בשנה`
      : language === "es"
      ? `${millions}M visitantes/año`
      : `${millions}M visitors/year`;
  }
  const formatted = new Intl.NumberFormat(language === "he" ? "he-IL" : language === "es" ? "es-ES" : "en-US").format(count);
  return language === "he"
    ? `${formatted} מבקרים בשנה`
    : language === "es"
    ? `${formatted} visitantes/año`
    : `${formatted} visitors/year`;
}

/**
 * Get size label
 */
export function getSizeLabel(size: MuseumProfile["size"], language: Language = "en"): string {
  const labels: Record<MuseumProfile["size"], FullLanguageRecord<string>> = langRecordMap({
    small: langRecord({ en: "Intimate", es: "Íntimo", he: "אינטימי" }),
    medium: langRecord({ en: "Medium", es: "Mediano", he: "בינוני" }),
    large: langRecord({ en: "Large", es: "Grande", he: "גדול" }),
    massive: langRecord({ en: "World-Class", es: "Clase Mundial", he: "בקנה מידה עולמי" }),
  });
  return labels[size][language];
}

/**
 * Get category label
 */
export function getCategoryLabel(category: MuseumProfile["category"], language: Language = "en"): string {
  const labels: Record<MuseumProfile["category"], FullLanguageRecord<string>> = langRecordMap({
    art: langRecord({ en: "Art Museum", es: "Museo de Arte", he: "מוזיאון לאמנות" }),
    history: langRecord({ en: "History Museum", es: "Museo de Historia", he: "מוזיאון היסטורי" }),
    science: langRecord({ en: "Science Museum", es: "Museo de Ciencia", he: "מוזיאון מדע" }),
    "natural-history": langRecord({ en: "Natural History", es: "Historia Natural", he: "היסטוריה טבעית" }),
    contemporary: langRecord({ en: "Contemporary Art", es: "Arte Contemporáneo", he: "אמנות עכשווית" }),
    specialized: langRecord({ en: "Specialized", es: "Especializado", he: "מתמחה" }),
    memorial: langRecord({ en: "Memorial", es: "Memorial", he: "אנדרטה" }),
  });
  return labels[category][language];
}
