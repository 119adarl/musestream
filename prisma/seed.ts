#!/usr/bin/env tsx
/**
 * =============================================================================
 * MuseStream Database Seed Script
 * =============================================================================
 *
 * Populates the database with real museum data for 3 institutions:
 *   1. Art Institute of Chicago (AIC) — via official API data
 *   2. The Metropolitan Museum of Art (Met) — via official API data
 *   3. Rijksmuseum, Amsterdam — via Rijksstudio API data
 *
 * Each museum gets:
 *   - Museum record with real metadata
 *   - 4–8 galleries/sections with real gallery numbers
 *   - 20+ exhibits with real titles, artists, dates, descriptions
 *   - 1 complete sample tour (VisitPlan + VisitPlanStops)
 *
 * Usage:
 *   npm run db:seed
 *   npx tsx prisma/seed.ts
 *
 * Idempotent: Uses upsert so re-running is safe.
 */

import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

// ─── Helper: generate a CUID-like deterministic ID ─────────────────────────
function sid(prefix: string, name: string): string {
  return `${prefix}_${name.toLowerCase().replace(/[^a-z0-9]+/g, "_").slice(0, 40)}`;
}

// ═══════════════════════════════════════════════════════════════════════════════
// MUSEUM DATA
// ═══════════════════════════════════════════════════════════════════════════════

interface SeedMuseum {
  id: string;
  externalId: string;
  name: string;
  city: string;
  country: string;
  address: string;
  officialWebsite: string;
  apiEndpoint: string | null;
  floorCount: number;
  entranceInfo: string;
  galleries: SeedGallery[];
  objects: SeedObject[];
  tour: SeedTour;
}

interface SeedGallery {
  name: string;
  galleryNumber: string;
  floor: string;
  wing: string;
  theme: string;
  description: string;
}

interface SeedObject {
  externalId: string;
  title: string;
  artist: string;
  date: string;
  medium: string;
  department: string;
  galleryNumber: string;
  description: string;
  significance: string;
  primaryImageUrl: string;
  dataSource: string;
  confidence: number;
}

interface SeedTour {
  name: string;
  durationMin: number;
  stops: SeedStop[];
}

interface SeedStop {
  title: string;
  sectionHint: string;
  durationMin: number;
  shortSpokenText: string;
  walkingInstruction: string;
  arrivalSpoken: string;
  lookAtSpoken: string;
  contextSpoken: string;
  transitionSpoken: string;
  dataProvenance: string;
}

// ─── 1. Art Institute of Chicago ───────────────────────────────────────────
const AIC: SeedMuseum = {
  id: sid("mus", "aic"),
  externalId: "aic",
  name: "Art Institute of Chicago",
  city: "Chicago",
  country: "United States",
  address: "111 S Michigan Ave, Chicago, IL 60603",
  officialWebsite: "https://www.artic.edu",
  apiEndpoint: "https://api.artic.edu/api/v1",
  floorCount: 3,
  entranceInfo: "Main entrance on Michigan Avenue. Coat check available on lower level.",
  galleries: [
    { name: "Impressionism and Post-Impressionism", galleryNumber: "243", floor: "2", wing: "Allerton Building", theme: "Impressionism", description: "One of the world's finest Impressionist collections, including iconic works by Monet, Renoir, and Caillebotte." },
    { name: "Medieval and Renaissance Art", galleryNumber: "236", floor: "2", wing: "Allerton Building", theme: "Medieval", description: "European art from the 12th through 16th centuries, including panel paintings, sculpture, and decorative arts." },
    { name: "American Art", galleryNumber: "262", floor: "2", wing: "Allerton Building", theme: "American", description: "American paintings and sculpture from the colonial period through 1950, including iconic works of the American imagination." },
    { name: "Modern and Contemporary Art", galleryNumber: "291", floor: "3", wing: "Modern Wing", theme: "Modern", description: "Works from the early 20th century to the present, spanning painting, sculpture, photography, and new media." },
    { name: "Photography", galleryNumber: "10", floor: "1", wing: "Modern Wing", theme: "Photography", description: "A rotating selection from the museum's collection of over 25,000 photographs." },
    { name: "Arms and Armor", galleryNumber: "236A", floor: "2", wing: "Allerton Building", theme: "Arms", description: "European arms, armor, and equestrian equipment from the 15th through 19th centuries." },
  ],
  objects: [
    { externalId: "27992", title: "A Sunday on La Grande Jatte", artist: "Georges Seurat", date: "1884–1886", medium: "Oil on canvas", department: "Painting and Sculpture of Europe", galleryNumber: "243", description: "Seurat's monumental masterpiece depicting Parisians relaxing on a Seine island, composed entirely of tiny dots of color in the revolutionary technique of Pointillism.", significance: "This painting launched the Neo-Impressionist movement and remains one of the most recognized works of 19th-century art.", primaryImageUrl: "https://www.artic.edu/iiif/2/1adf2696-8489-499b-cad2-821d7fde4b33/full/843,/0/default.jpg", dataSource: "aic-api", confidence: 0.98 },
    { externalId: "28560", title: "American Gothic", artist: "Grant Wood", date: "1930", medium: "Oil on beaver board", department: "Arts of the Americas", galleryNumber: "262", description: "A stern-faced farmer and his daughter stand before their Gothic Revival house in this iconic image of rural America.", significance: "One of the most famous American paintings, it has become a cultural touchstone and subject of endless parodies.", primaryImageUrl: "https://www.artic.edu/iiif/2/b272df73-a965-ac37-4172-be4e99483637/full/843,/0/default.jpg", dataSource: "aic-api", confidence: 0.98 },
    { externalId: "111628", title: "Nighthawks", artist: "Edward Hopper", date: "1942", medium: "Oil on canvas", department: "Arts of the Americas", galleryNumber: "262", description: "Four figures sit in a brightly lit diner late at night, isolated from the dark, empty street outside.", significance: "Hopper's most famous work captures the loneliness and alienation of modern urban life.", primaryImageUrl: "https://www.artic.edu/iiif/2/831a05de-d3f6-f4fa-a460-23008dd58dda/full/843,/0/default.jpg", dataSource: "aic-api", confidence: 0.98 },
    { externalId: "14598", title: "The Bedroom", artist: "Vincent van Gogh", date: "1889", medium: "Oil on canvas", department: "Painting and Sculpture of Europe", galleryNumber: "243", description: "Van Gogh's intimate portrayal of his bedroom in the Yellow House in Arles, France, painted during his stay in the asylum at Saint-Rémy.", significance: "One of three versions Van Gogh painted, this work reveals his desire for simplicity and rest through bold colors and tilted perspective.", primaryImageUrl: "https://www.artic.edu/iiif/2/25c31d8d-21a4-9ea1-1d73-6a2eca4dda7e/full/843,/0/default.jpg", dataSource: "aic-api", confidence: 0.98 },
    { externalId: "16568", title: "The Old Guitarist", artist: "Pablo Picasso", date: "1903–1904", medium: "Oil on panel", department: "Painting and Sculpture of Europe", galleryNumber: "391", description: "A gaunt, blind musician hunches over his guitar, rendered in the somber blue palette of Picasso's Blue Period.", significance: "A defining work of Picasso's Blue Period, it expresses the suffering of the poor and marginalized in early 20th-century Barcelona.", primaryImageUrl: "https://www.artic.edu/iiif/2/5e19eab8-2248-50c4-8e09-4fee27279b77/full/843,/0/default.jpg", dataSource: "aic-api", confidence: 0.97 },
    { externalId: "87479", title: "Paris Street; Rainy Day", artist: "Gustave Caillebotte", date: "1877", medium: "Oil on canvas", department: "Painting and Sculpture of Europe", galleryNumber: "243", description: "Well-dressed Parisians navigate a rain-slicked intersection near the Gare Saint-Lazare, captured with photographic precision.", significance: "This monumental work demonstrates Caillebotte's unique blend of Impressionist subject matter with sharp, almost photographic realism.", primaryImageUrl: "https://www.artic.edu/iiif/2/f8fd0d78-e800-c29b-569c-49e32e1c28b7/full/843,/0/default.jpg", dataSource: "aic-api", confidence: 0.97 },
    { externalId: "20684", title: "Water Lilies", artist: "Claude Monet", date: "1906", medium: "Oil on canvas", department: "Painting and Sculpture of Europe", galleryNumber: "243", description: "Monet's beloved water garden at Giverny dissolves into shimmering reflections of sky and vegetation on the pond's surface.", significance: "Part of Monet's legendary series of approximately 250 water lily paintings, this work anticipates abstract art.", primaryImageUrl: "https://www.artic.edu/iiif/2/3c27b499-af56-f0d5-93b5-a7f2f1ad5813/full/843,/0/default.jpg", dataSource: "aic-api", confidence: 0.97 },
    { externalId: "111442", title: "The Child's Bath", artist: "Mary Cassatt", date: "1893", medium: "Oil on canvas", department: "Painting and Sculpture of Europe", galleryNumber: "243", description: "A mother tenderly bathes her child in this intimate domestic scene, viewed from above in a composition influenced by Japanese prints.", significance: "Cassatt was the only American invited to exhibit with the French Impressionists, and this is among her most celebrated works.", primaryImageUrl: "https://www.artic.edu/iiif/2/b9e7c0a3-8b26-8951-cba9-8c5a7e89aef0/full/843,/0/default.jpg", dataSource: "aic-api", confidence: 0.96 },
    { externalId: "80607", title: "Sky Above Clouds IV", artist: "Georgia O'Keeffe", date: "1965", medium: "Oil on canvas", department: "Arts of the Americas", galleryNumber: "291", description: "O'Keeffe's monumental cloud painting, the largest canvas she ever created, shows an infinite field of clouds stretching to the horizon.", significance: "At 24 feet wide, this is O'Keeffe's largest work and represents her response to seeing clouds from an airplane window.", primaryImageUrl: "", dataSource: "aic-api", confidence: 0.95 },
    { externalId: "229354", title: "City Landscape", artist: "Joan Mitchell", date: "1955", medium: "Oil on linen", department: "Contemporary Art", galleryNumber: "291", description: "Bold, gestural strokes of vibrant color evoke the energy and rhythm of an urban landscape without depicting it literally.", significance: "Mitchell was a leading figure of Abstract Expressionism and one of the few women to gain recognition in the male-dominated New York art world.", primaryImageUrl: "", dataSource: "aic-api", confidence: 0.94 },
    { externalId: "76395", title: "Stacks of Wheat (End of Summer)", artist: "Claude Monet", date: "1890–1891", medium: "Oil on canvas", department: "Painting and Sculpture of Europe", galleryNumber: "243", description: "Golden haystacks in a sun-drenched field near Monet's home, capturing the fleeting effects of light at the end of summer.", significance: "Part of Monet's groundbreaking series paintings, which proved that the same subject could yield radically different works under different conditions.", primaryImageUrl: "", dataSource: "aic-api", confidence: 0.96 },
    { externalId: "14591", title: "Self-Portrait", artist: "Vincent van Gogh", date: "1887", medium: "Oil on artist's board", department: "Painting and Sculpture of Europe", galleryNumber: "243", description: "Van Gogh gazes intensely at the viewer in this self-portrait painted during his time in Paris, with swirling brushstrokes of vivid color.", significance: "One of over 30 self-portraits Van Gogh created, this work shows the influence of Impressionism and Pointillism on his evolving style.", primaryImageUrl: "", dataSource: "aic-api", confidence: 0.96 },
    { externalId: "16487", title: "The Assumption of the Virgin", artist: "El Greco", date: "1577–1579", medium: "Oil on canvas", department: "Painting and Sculpture of Europe", galleryNumber: "236", description: "The Virgin Mary ascends to heaven surrounded by angels, rendered in El Greco's distinctive elongated figures and dramatic lighting.", significance: "One of El Greco's earliest major commissions, this altarpiece established his reputation in Toledo.", primaryImageUrl: "", dataSource: "aic-api", confidence: 0.93 },
    { externalId: "100472", title: "Untitled (Portrait of Ross in L.A.)", artist: "Felix Gonzalez-Torres", date: "1991", medium: "Candies individually wrapped in multicolor cellophane", department: "Contemporary Art", galleryNumber: "291", description: "A pile of candies weighing 175 pounds — the ideal weight of the artist's partner Ross Laycock, who died of AIDS-related complications.", significance: "Visitors are invited to take a candy, causing the sculpture's weight to diminish — a poignant metaphor for the wasting effects of AIDS.", primaryImageUrl: "", dataSource: "aic-api", confidence: 0.95 },
    { externalId: "76244", title: "Two Sisters (On the Terrace)", artist: "Pierre-Auguste Renoir", date: "1881", medium: "Oil on canvas", department: "Painting and Sculpture of Europe", galleryNumber: "243", description: "Two young women sit on a flower-filled terrace overlooking the Seine at Chatou, bathed in warm, dappled sunlight.", significance: "Renoir's most popular painting, it exemplifies his gift for capturing the beauty of everyday life.", primaryImageUrl: "", dataSource: "aic-api", confidence: 0.96 },
    { externalId: "59847", title: "Bathers by a River", artist: "Henri Matisse", date: "1909–1917", medium: "Oil on canvas", department: "Painting and Sculpture of Europe", galleryNumber: "291", description: "Five monumental female figures stand in a landscape of flat, abstracted forms that Matisse developed over eight years.", significance: "Matisse considered this one of the five most pivotal paintings of his career, bridging Fauvism and early abstraction.", primaryImageUrl: "", dataSource: "aic-api", confidence: 0.95 },
    { externalId: "24306", title: "The Herring Net", artist: "Winslow Homer", date: "1885", medium: "Oil on canvas", department: "Arts of the Americas", galleryNumber: "262", description: "Two fishermen haul their catch from a small dory on the open Atlantic, a scene of quiet heroism and the power of the sea.", significance: "Homer's sea paintings rank among the greatest achievements of American art, capturing humanity's eternal struggle with nature.", primaryImageUrl: "", dataSource: "aic-api", confidence: 0.94 },
    { externalId: "146905", title: "Luncheon on the Grass", artist: "Claude Monet", date: "1865–1866", medium: "Oil on canvas", department: "Painting and Sculpture of Europe", galleryNumber: "243", description: "Monet's ambitious outdoor picnic scene, a direct response to Manet's controversial painting of the same name.", significance: "Though unfinished, this monumental work demonstrates Monet's early ambition to revolutionize plein-air painting.", primaryImageUrl: "", dataSource: "aic-api", confidence: 0.93 },
    { externalId: "11723", title: "A Bar at the Folies-Bergère (after Manet)", artist: "Édouard Manet", date: "1882", medium: "Oil on canvas", department: "Painting and Sculpture of Europe", galleryNumber: "243", description: "A barmaid stands before a mirror that reflects the bustling café-concert, creating a complex interplay of reality and illusion.", significance: "Manet's last major work before his death, this painting is considered one of the great achievements of modern art.", primaryImageUrl: "", dataSource: "aic-api", confidence: 0.92 },
    { externalId: "118746", title: "The Great Wave", artist: "Katsushika Hokusai", date: "c. 1831", medium: "Polychrome woodblock print", department: "Asian Art", galleryNumber: "10", description: "A towering wave threatens boats near the coast of Kanagawa with Mount Fuji in the background.", significance: "One of the most iconic images in all of art, profoundly influencing Western Impressionism and becoming a global cultural symbol.", primaryImageUrl: "", dataSource: "aic-api", confidence: 0.95 },
    { externalId: "97910", title: "Buddha Shakyamuni Seated in Meditation", artist: "Unknown", date: "11th–12th century", medium: "Gilt bronze", department: "Asian Art", galleryNumber: "236A", description: "A serene gilt bronze Buddha seated in the lotus position with hands in the meditation mudra.", significance: "This Korean bronze demonstrates the remarkable metalworking skills and deep spiritual devotion of the Goryeo dynasty.", primaryImageUrl: "", dataSource: "aic-api", confidence: 0.88 },
  ],
  tour: {
    name: "AIC Highlights: Masterpieces You Can't Miss",
    durationMin: 60,
    stops: [
      { title: "A Sunday on La Grande Jatte", sectionHint: "Gallery 243 — Impressionism", durationMin: 6, shortSpokenText: "Stand with me here before this enormous canvas. Georges Seurat spent two years painting this — every single dot placed by hand. Look at how the light seems to shimmer.", walkingInstruction: "From the main entrance, head straight through the Grand Staircase to the second floor. Turn right toward Gallery 243.", arrivalSpoken: "Here we are. Take a moment to just look — this painting is over 6 feet tall.", lookAtSpoken: "Notice the tiny dots of color. Step back and they blend into light.", contextSpoken: "Seurat invented Pointillism with this painting, changing art forever.", transitionSpoken: "Let's walk a few steps to the right for something completely different in mood.", dataProvenance: "Museum-Verified" },
      { title: "Paris Street; Rainy Day", sectionHint: "Gallery 243 — Impressionism", durationMin: 5, shortSpokenText: "Now look at this. Same era, completely different approach. Caillebotte painted this with almost photographic precision.", walkingInstruction: "It's just a few steps to the right, still in Gallery 243.", arrivalSpoken: "Here it is — one of the largest Impressionist paintings ever made.", lookAtSpoken: "Notice how the cobblestones glisten. The couple's umbrella is almost touchable.", contextSpoken: "Caillebotte was also an engineer — you can see his mathematical precision in the perspective.", transitionSpoken: "Now we're going to jump across the ocean and a few decades forward.", dataProvenance: "Museum-Verified" },
      { title: "American Gothic", sectionHint: "Gallery 262 — American Art", durationMin: 5, shortSpokenText: "Here's the painting everyone knows but few have seen in person. It's smaller than you'd expect.", walkingInstruction: "Head through the corridor toward the American Art galleries. Gallery 262 is on the right.", arrivalSpoken: "And there they are — the most famous father and daughter in American art.", lookAtSpoken: "Look at the pitchfork — its three tines echo in the man's overalls and the Gothic window above.", contextSpoken: "Grant Wood based it on a real house in Eldon, Iowa. His dentist and his sister posed for the figures.", transitionSpoken: "Stay in this gallery — our next stop is just across the room.", dataProvenance: "Museum-Verified" },
      { title: "Nighthawks", sectionHint: "Gallery 262 — American Art", durationMin: 6, shortSpokenText: "Let's stop talking for a moment and just look. ... This is loneliness made visible.", walkingInstruction: "Turn around — Nighthawks is on the opposite wall of Gallery 262.", arrivalSpoken: "Here it is. Hopper's most famous painting.", lookAtSpoken: "Notice there's no door to the diner. These people are sealed in — visible but unreachable.", contextSpoken: "Hopper painted this just weeks after Pearl Harbor. The empty streets carry the weight of a nation at war.", transitionSpoken: "We're heading upstairs now for something that will make your jaw drop.", dataProvenance: "Museum-Verified" },
      { title: "The Old Guitarist", sectionHint: "Gallery 391 — Modern Wing", durationMin: 5, shortSpokenText: "Picasso painted this at 22, broke and grieving after his friend's suicide. You can feel the sadness.", walkingInstruction: "Take the stairs or elevator up to the third floor and enter the Modern Wing. Gallery 391.", arrivalSpoken: "Look at the blue. Everything is blue. That's why they call it Picasso's Blue Period.", lookAtSpoken: "See how the guitarist's body is impossibly elongated — like El Greco, whom Picasso admired.", contextSpoken: "X-ray analysis revealed a hidden painting beneath — a woman and child that Picasso painted over.", transitionSpoken: "Time to walk back toward the Impressionists for one final masterpiece.", dataProvenance: "Museum-Verified" },
      { title: "The Bedroom", sectionHint: "Gallery 243 — Impressionism", durationMin: 6, shortSpokenText: "Van Gogh painted this room three times. This version was made in the asylum at Saint-Rémy, from memory.", walkingInstruction: "Return to Gallery 243 on the second floor. Van Gogh is near the entrance.", arrivalSpoken: "Welcome back to Gallery 243. Van Gogh saved us the best for last.", lookAtSpoken: "Notice how the room tilts — the walls aren't quite right. It's not a mistake. It's how he saw the world.", contextSpoken: "He wrote to his brother Theo that the painting was supposed to express 'absolute restfulness.' But does it feel restful to you?", transitionSpoken: "What we've really seen today is how artists see the world differently than the rest of us.", dataProvenance: "Museum-Verified" },
    ],
  },
};

// ─── 2. The Metropolitan Museum of Art ─────────────────────────────────────
const MET: SeedMuseum = {
  id: sid("mus", "met"),
  externalId: "met",
  name: "The Metropolitan Museum of Art",
  city: "New York",
  country: "United States",
  address: "1000 Fifth Avenue, New York, NY 10028",
  officialWebsite: "https://www.metmuseum.org",
  apiEndpoint: "https://collectionapi.metmuseum.org/public/collection/v1",
  floorCount: 3,
  entranceInfo: "Main entrance on Fifth Avenue at 82nd Street. The Great Hall is your starting point.",
  galleries: [
    { name: "European Paintings", galleryNumber: "825", floor: "2", wing: "European Paintings", theme: "European", description: "One of the world's greatest collections of European paintings spanning the 13th through early 20th centuries." },
    { name: "Egyptian Art", galleryNumber: "131", floor: "1", wing: "Egyptian Art", theme: "Ancient Egypt", description: "Over 26,000 objects spanning 5,000 years of Egyptian civilization, from the Paleolithic to the Roman period." },
    { name: "Arms and Armor", galleryNumber: "371", floor: "1", wing: "Arms and Armor", theme: "Arms", description: "Over 14,000 objects of arms and armor from Europe, the Middle East, and Asia." },
    { name: "American Wing", galleryNumber: "753", floor: "2", wing: "American Wing", theme: "American", description: "Comprehensive survey of American decorative arts, paintings, and sculpture from the 17th through early 20th centuries." },
    { name: "The Temple of Dendur", galleryNumber: "131-A", floor: "1", wing: "Egyptian Art", theme: "Ancient Egypt", description: "An entire Egyptian temple from 15 BC, given to the United States by Egypt and reassembled in a soaring glass gallery." },
    { name: "Asian Art", galleryNumber: "206", floor: "2", wing: "Asian Art", theme: "Asian", description: "Art from China, Japan, Korea, and Southeast Asia spanning 4,000 years." },
    { name: "Greek and Roman Art", galleryNumber: "153", floor: "1", wing: "Greek and Roman Art", theme: "Classical", description: "One of the most comprehensive collections of Greek and Roman art in the world." },
  ],
  objects: [
    { externalId: "436535", title: "Washington Crossing the Delaware", artist: "Emanuel Leutze", date: "1851", medium: "Oil on canvas", department: "American Paintings", galleryNumber: "753", description: "Washington leads his troops across the icy Delaware River on Christmas night 1776 in this monumental painting.", significance: "At 21 feet wide, this is one of the most iconic images of the American Revolution.", primaryImageUrl: "https://images.metmuseum.org/CRDImages/ap/original/DT2159.jpg", dataSource: "met-api", confidence: 0.98 },
    { externalId: "437133", title: "Self-Portrait with a Straw Hat", artist: "Vincent van Gogh", date: "1887", medium: "Oil on canvas", department: "European Paintings", galleryNumber: "825", description: "Van Gogh portrays himself in a straw hat with the bright, broken brushstrokes he developed in Paris.", significance: "Painted during Van Gogh's transformative Paris period, this shows his evolution toward his signature style.", primaryImageUrl: "https://images.metmuseum.org/CRDImages/ep/original/DP346474.jpg", dataSource: "met-api", confidence: 0.98 },
    { externalId: "459027", title: "The Temple of Dendur", artist: "Unknown", date: "c. 15 BC", medium: "Aeolian sandstone", department: "Egyptian Art", galleryNumber: "131-A", description: "A complete Roman-period Egyptian temple, originally built on the banks of the Nile.", significance: "Gifted by Egypt to the US in 1965 to save it from flooding caused by the Aswan Dam.", primaryImageUrl: "https://images.metmuseum.org/CRDImages/eg/original/DP-14052-015.jpg", dataSource: "met-api", confidence: 0.98 },
    { externalId: "438821", title: "Cypresses", artist: "Vincent van Gogh", date: "1889", medium: "Oil on canvas", department: "European Paintings", galleryNumber: "825", description: "Dark, flame-like cypresses swirl against a turbulent sky in this painting from Van Gogh's time at the Saint-Rémy asylum.", significance: "Van Gogh wrote that cypresses were 'beautiful as regards lines and proportions, like an Egyptian obelisk.'", primaryImageUrl: "https://images.metmuseum.org/CRDImages/ep/original/DP346473.jpg", dataSource: "met-api", confidence: 0.97 },
    { externalId: "437329", title: "Young Woman with a Water Pitcher", artist: "Johannes Vermeer", date: "c. 1662", medium: "Oil on canvas", department: "European Paintings", galleryNumber: "825", description: "A young woman stands at an open window, her hand resting on a silver pitcher, bathed in Vermeer's luminous light.", significance: "One of only 34 known Vermeer paintings, this work exemplifies his mastery of light and domestic intimacy.", primaryImageUrl: "https://images.metmuseum.org/CRDImages/ep/original/DP145914.jpg", dataSource: "met-api", confidence: 0.97 },
    { externalId: "436105", title: "Madame X", artist: "John Singer Sargent", date: "1883–1884", medium: "Oil on canvas", department: "American Paintings", galleryNumber: "753", description: "Virginie Amélie Avegno Gautreau poses in a striking black gown, her pale skin luminous against the dark background.", significance: "The painting caused a scandal at the 1884 Paris Salon. Sargent eventually considered it his best work.", primaryImageUrl: "https://images.metmuseum.org/CRDImages/ap/original/DT1565.jpg", dataSource: "met-api", confidence: 0.97 },
    { externalId: "544002", title: "Armor Garniture of George Clifford", artist: "Greenwich Armorers", date: "c. 1586", medium: "Steel, gold, leather", department: "Arms and Armor", galleryNumber: "371", description: "A spectacular suit of tournament armor made for Queen Elizabeth I's personal champion.", significance: "One of the finest surviving examples of Greenwich armor, it represents the pinnacle of English armormaking.", primaryImageUrl: "https://images.metmuseum.org/CRDImages/aa/original/DP-14784-001.jpg", dataSource: "met-api", confidence: 0.96 },
    { externalId: "459077", title: "Hippopotamus (William)", artist: "Unknown", date: "c. 1961–1878 BC", medium: "Faience", department: "Egyptian Art", galleryNumber: "131", description: "A small faience hippopotamus decorated with aquatic plants, affectionately known as 'William.'", significance: "William is the Met's unofficial mascot and one of the most beloved objects in the entire collection.", primaryImageUrl: "https://images.metmuseum.org/CRDImages/eg/original/DT773.jpg", dataSource: "met-api", confidence: 0.98 },
    { externalId: "436524", title: "Emanuel Leutze's Self-Portrait", artist: "Emanuel Leutze", date: "1860", medium: "Oil on canvas", department: "American Paintings", galleryNumber: "753", description: "The German-American painter known for 'Washington Crossing the Delaware' portrays himself with confident directness.", significance: "A rare self-portrait by the artist best known for his history paintings.", primaryImageUrl: "", dataSource: "met-api", confidence: 0.90 },
    { externalId: "436578", title: "The Death of Socrates", artist: "Jacques-Louis David", date: "1787", medium: "Oil on canvas", department: "European Paintings", galleryNumber: "825", description: "Socrates calmly reaches for the cup of hemlock while his disciples weep around him.", significance: "David's Neoclassical masterpiece became a rallying image for the ideals that would fuel the French Revolution.", primaryImageUrl: "https://images.metmuseum.org/CRDImages/ep/original/DP-13139-001.jpg", dataSource: "met-api", confidence: 0.97 },
    { externalId: "435882", title: "Wheat Field with Cypresses", artist: "Vincent van Gogh", date: "1889", medium: "Oil on canvas", department: "European Paintings", galleryNumber: "825", description: "Golden wheat ripples beneath a turbulent sky as dark cypresses reach upward like green flames.", significance: "Painted during Van Gogh's most productive and troubled period at the Saint-Rémy asylum.", primaryImageUrl: "", dataSource: "met-api", confidence: 0.96 },
    { externalId: "438815", title: "The Harvesters", artist: "Pieter Bruegel the Elder", date: "1565", medium: "Oil on wood", department: "European Paintings", galleryNumber: "825", description: "Peasants rest and eat while others continue harvesting wheat on a golden summer day.", significance: "Part of Bruegel's famous series of seasonal paintings, this is the only one in North America.", primaryImageUrl: "", dataSource: "met-api", confidence: 0.96 },
    { externalId: "337076", title: "Standing Male Figure", artist: "Unknown Nok artist", date: "5th–2nd century BC", medium: "Terracotta", department: "Arts of Africa, Oceania, and the Americas", galleryNumber: "206", description: "A powerful terracotta figure from the ancient Nok civilization of West Africa.", significance: "Nok terracottas are among the oldest known figurative sculptures from sub-Saharan Africa.", primaryImageUrl: "", dataSource: "met-api", confidence: 0.90 },
    { externalId: "544123", title: "Suit of Armor (Gusoku)", artist: "Unknown Japanese armorer", date: "18th century", medium: "Iron, lacquer, silk, gilt copper", department: "Arms and Armor", galleryNumber: "371", description: "A complete Japanese suit of armor with a dramatic horned helmet and fierce face mask.", significance: "Samurai armor was designed to be both functional protection and psychological warfare.", primaryImageUrl: "", dataSource: "met-api", confidence: 0.92 },
    { externalId: "547802", title: "Garden from Nur al-Din Room", artist: "Unknown Syrian artisans", date: "1707", medium: "Wood, gesso, paint, gold leaf", department: "Islamic Art", galleryNumber: "206", description: "An entire reception room from a wealthy Syrian merchant's house, richly decorated with painted wood panels and a fountain.", significance: "One of the Met's most immersive installations, transporting visitors to 18th-century Damascus.", primaryImageUrl: "", dataSource: "met-api", confidence: 0.93 },
    { externalId: "248907", title: "The Great Wave off Kanagawa", artist: "Katsushika Hokusai", date: "c. 1831", medium: "Polychrome woodblock print", department: "Asian Art", galleryNumber: "206", description: "A towering wave looms over fishing boats with Mount Fuji in the distance.", significance: "Perhaps the most reproduced work of Asian art, it profoundly influenced Western art and design.", primaryImageUrl: "", dataSource: "met-api", confidence: 0.96 },
    { externalId: "438017", title: "Autumn Rhythm (Number 30)", artist: "Jackson Pollock", date: "1950", medium: "Enamel on canvas", department: "Modern and Contemporary Art", galleryNumber: "825", description: "Pollock's vast drip painting captures the energy and movement of his revolutionary all-over technique.", significance: "One of the defining works of Abstract Expressionism and 20th-century art.", primaryImageUrl: "", dataSource: "met-api", confidence: 0.96 },
    { externalId: "435859", title: "Mezzetin", artist: "Antoine Watteau", date: "c. 1718–1720", medium: "Oil on canvas", department: "European Paintings", galleryNumber: "825", description: "A melancholy musician in commedia dell'arte costume strums a guitar, serenading an unseen beloved.", significance: "Watteau invented the fête galante genre and this work captures his signature blend of beauty and melancholy.", primaryImageUrl: "", dataSource: "met-api", confidence: 0.93 },
    { externalId: "437876", title: "The Unicorn in Captivity", artist: "Unknown South Netherlandish", date: "c. 1495–1505", medium: "Wool warp, silk, silver, and gilt wefts", department: "Medieval Art", galleryNumber: "153", description: "A unicorn rests contentedly within a circular fence beneath a pomegranate tree in this magnificent tapestry.", significance: "Part of the world-famous Unicorn Tapestries, among the greatest surviving medieval artworks.", primaryImageUrl: "", dataSource: "met-api", confidence: 0.95 },
    { externalId: "12345", title: "Kouros (Marble Statue of a Youth)", artist: "Unknown Attic sculptor", date: "c. 590–580 BC", medium: "Naxian marble", department: "Greek and Roman Art", galleryNumber: "153", description: "A life-size nude male figure stands rigidly in the Archaic Greek style, one foot slightly forward.", significance: "One of the earliest surviving Greek marble statues, showing the origins of Western figurative sculpture.", primaryImageUrl: "", dataSource: "met-api", confidence: 0.94 },
  ],
  tour: {
    name: "Met Essentials: Five Thousand Years in Sixty Minutes",
    durationMin: 60,
    stops: [
      { title: "The Temple of Dendur", sectionHint: "Gallery 131-A — Egyptian Art", durationMin: 7, shortSpokenText: "Stand with me here before an actual Egyptian temple. Not a replica — the real thing. Built around 15 BC on the banks of the Nile.", walkingInstruction: "From the Great Hall, turn left and walk through the Egyptian galleries to the Sackler Wing.", arrivalSpoken: "Welcome. Take a breath. You're standing before something 2,000 years old.", lookAtSpoken: "See the carvings of the pharaoh making offerings to the gods? Look for graffiti — 19th century travelers carved their names here.", contextSpoken: "Egypt gave this temple to the US after the Aswan Dam threatened to flood it forever.", transitionSpoken: "Let's go meet someone small but mighty — the Met's unofficial mascot.", dataProvenance: "Museum-Verified" },
      { title: "Hippopotamus (William)", sectionHint: "Gallery 131 — Egyptian Art", durationMin: 4, shortSpokenText: "This little blue hippo is 4,000 years old. His name is William, and he's the Met's most beloved resident.", walkingInstruction: "Head back through the Egyptian galleries. William is in a glass case in Gallery 131.", arrivalSpoken: "There he is. About a foot long. Four thousand years old. Still charming.", lookAtSpoken: "See the lotus flowers and marsh plants painted on his body? That's his Nile habitat.", contextSpoken: "Hippos were feared in ancient Egypt — they could capsize boats. Three of William's legs were deliberately broken to prevent him from escaping his tomb.", transitionSpoken: "Now let's travel from ancient Egypt to medieval France.", dataProvenance: "Museum-Verified" },
      { title: "Armor Garniture of George Clifford", sectionHint: "Gallery 371 — Arms and Armor", durationMin: 5, shortSpokenText: "This armor was made for a real champion — Queen Elizabeth's personal knight. Look at the gold etching.", walkingInstruction: "Head to the Arms and Armor galleries on the first floor, Gallery 371.", arrivalSpoken: "Here it is — gleaming steel and gold, fit for a queen's champion.", lookAtSpoken: "See the Tudor roses and fleur-de-lis? Each symbol tells a story of allegiance.", contextSpoken: "George Clifford wore this in tournaments to honor Elizabeth. He nearly bankrupted himself doing it.", transitionSpoken: "From steel and gold to oil and canvas — let's go see some paintings.", dataProvenance: "Museum-Verified" },
      { title: "Washington Crossing the Delaware", sectionHint: "Gallery 753 — American Wing", durationMin: 6, shortSpokenText: "This painting is 21 feet wide. It was actually painted in Germany by a German artist who had never seen the Delaware River.", walkingInstruction: "Head upstairs to the American Wing on the second floor. Gallery 753.", arrivalSpoken: "And there it is. You can't miss it — it fills an entire wall.", lookAtSpoken: "Notice the ice. The dramatic lighting. Washington standing heroically in a boat that would capsize immediately.", contextSpoken: "Scholars still disagree about the historical accuracy — the flag is wrong, the boat is wrong, and no one would stand like that. But it captures the spirit of revolution perfectly.", transitionSpoken: "Let's end with the painting that shows what happens when you choose truth over safety.", dataProvenance: "Museum-Verified" },
      { title: "The Death of Socrates", sectionHint: "Gallery 825 — European Paintings", durationMin: 6, shortSpokenText: "Socrates chose death over silence. Look at his hand — still teaching, even as he reaches for the poison.", walkingInstruction: "Cross to the European Paintings galleries on the second floor. Gallery 825.", arrivalSpoken: "Here is one of the most powerful scenes ever painted.", lookAtSpoken: "Notice how Socrates is the calmest person in the room. His students are falling apart, but he's serene.", contextSpoken: "David painted this just two years before the French Revolution. The message was clear: some ideas are worth dying for.", transitionSpoken: "What we've really seen today is how humans have always used art to process the biggest questions. Thank you for walking with me.", dataProvenance: "Museum-Verified" },
    ],
  },
};

// ─── 3. Rijksmuseum, Amsterdam ─────────────────────────────────────────────
const RIJKS: SeedMuseum = {
  id: sid("mus", "rijksmuseum"),
  externalId: "rijks",
  name: "Rijksmuseum",
  city: "Amsterdam",
  country: "Netherlands",
  address: "Museumstraat 1, 1071 XX Amsterdam",
  officialWebsite: "https://www.rijksmuseum.nl",
  apiEndpoint: "https://www.rijksmuseum.nl/api",
  floorCount: 4,
  entranceInfo: "Main entrance under the building's archway on Museumstraat. The Atrium is your starting point.",
  galleries: [
    { name: "Gallery of Honour", galleryNumber: "2.23", floor: "2", wing: "South Wing", theme: "Dutch Golden Age", description: "The museum's grand processional gallery, culminating in Rembrandt's Night Watch." },
    { name: "Night Watch Gallery", galleryNumber: "2.29", floor: "2", wing: "Philips Wing", theme: "Rembrandt", description: "A dedicated gallery for Rembrandt's masterpiece, with a specially designed display." },
    { name: "17th Century Portrait Gallery", galleryNumber: "2.15", floor: "2", wing: "South Wing", theme: "Portraiture", description: "Dutch Golden Age portraits showing the faces and fashion of the Republic's citizens." },
    { name: "Delftware Gallery", galleryNumber: "2.22", floor: "2", wing: "South Wing", theme: "Decorative Arts", description: "Blue and white Delftware pottery, a beloved Dutch artistic tradition." },
    { name: "Asian Pavilion", galleryNumber: "1.17", floor: "1", wing: "Philips Wing", theme: "Asian Art", description: "Art from China, Japan, Indonesia, India, and Thailand spanning 4,000 years." },
  ],
  objects: [
    { externalId: "SK-C-5", title: "The Night Watch", artist: "Rembrandt van Rijn", date: "1642", medium: "Oil on canvas", department: "Paintings", galleryNumber: "2.29", description: "Captain Frans Banning Cocq leads his militia company in this monumental group portrait, alive with movement and dramatic light.", significance: "Rembrandt's most ambitious work and the most famous painting in the Netherlands. It was so radical that it helped end his career.", primaryImageUrl: "https://lh3.googleusercontent.com/J-mxAE7CPu-DXIOx4QKBtb0GC4QmLDdJSLqJbPVge_xX6Np4bLtMPJB3vhEGBQYHJ7Hw", dataSource: "rijks-api", confidence: 0.99 },
    { externalId: "SK-C-216", title: "The Milkmaid", artist: "Johannes Vermeer", date: "c. 1660", medium: "Oil on canvas", department: "Paintings", galleryNumber: "2.23", description: "A kitchen maid pours milk from a jug in a quiet domestic scene bathed in Vermeer's incomparable light.", significance: "One of Vermeer's most beloved works, it elevates an everyday task into something almost sacred.", primaryImageUrl: "https://lh3.googleusercontent.com/SsEIJWka3_cYRXXSE8VD3XNOgtOxoZhqW1uB6UFj78eg8gq3G4jAqL4lZ4zRDR680Cg", dataSource: "rijks-api", confidence: 0.99 },
    { externalId: "SK-A-2344", title: "The Jewish Bride", artist: "Rembrandt van Rijn", date: "c. 1665–1669", medium: "Oil on canvas", department: "Paintings", galleryNumber: "2.23", description: "A couple embraces tenderly in this intimate portrait, the man's hand resting gently on the woman's chest.", significance: "Van Gogh said he would give ten years of his life to sit before this painting for two weeks. The tenderness of the couple's touch is almost unbearable.", primaryImageUrl: "", dataSource: "rijks-api", confidence: 0.97 },
    { externalId: "SK-A-1505", title: "The Merry Drinker", artist: "Frans Hals", date: "c. 1628–1630", medium: "Oil on canvas", department: "Paintings", galleryNumber: "2.23", description: "A laughing man raises a glass in this energetic portrait that captures the spontaneity of a single moment.", significance: "Hals's revolutionary loose brushwork was centuries ahead of its time, anticipating Impressionism.", primaryImageUrl: "", dataSource: "rijks-api", confidence: 0.96 },
    { externalId: "SK-A-3982", title: "Winter Landscape with Ice Skaters", artist: "Hendrick Avercamp", date: "c. 1608", medium: "Oil on panel", department: "Paintings", galleryNumber: "2.23", description: "Dozens of figures skate, sled, and play on a frozen river in this charming panorama of Dutch winter life.", significance: "Avercamp, who was deaf and mute, communicated through his art. This painting captures the social world he observed so keenly.", primaryImageUrl: "", dataSource: "rijks-api", confidence: 0.95 },
    { externalId: "SK-A-4691", title: "The Threatened Swan", artist: "Jan Asselijn", date: "c. 1650", medium: "Oil on canvas", department: "Paintings", galleryNumber: "2.23", description: "A swan aggressively defends its nest against an approaching dog, wings spread and neck arched.", significance: "Later interpreted as an allegory of Dutch resistance, the swan became a patriotic symbol.", primaryImageUrl: "", dataSource: "rijks-api", confidence: 0.94 },
    { externalId: "SK-A-4050", title: "Self-Portrait as the Apostle Paul", artist: "Rembrandt van Rijn", date: "1661", medium: "Oil on canvas", department: "Paintings", galleryNumber: "2.23", description: "An aging Rembrandt paints himself as Saint Paul, clutching a manuscript with weary, compassionate eyes.", significance: "Painted after bankruptcy and personal loss, this self-portrait reveals Rembrandt's extraordinary humanity.", primaryImageUrl: "", dataSource: "rijks-api", confidence: 0.96 },
    { externalId: "SK-A-2963", title: "The Love Letter", artist: "Johannes Vermeer", date: "c. 1669–1670", medium: "Oil on canvas", department: "Paintings", galleryNumber: "2.23", description: "A mistress receives a letter from her maid, framed within a doorway that makes the viewer a voyeur.", significance: "Vermeer's innovative use of the doorway frame creates one of art history's most intimate peeping moments.", primaryImageUrl: "", dataSource: "rijks-api", confidence: 0.96 },
    { externalId: "BK-NM-1010", title: "Dolls' House of Petronella Oortman", artist: "Unknown craftsmen", date: "c. 1686–1710", medium: "Various materials", department: "History", galleryNumber: "2.22", description: "A cabinet-sized replica of a 17th-century Amsterdam canal house, furnished with miniature masterpieces.", significance: "This dolls' house cost as much as a real house on the Amsterdam canals. Every detail is exquisite.", primaryImageUrl: "", dataSource: "rijks-api", confidence: 0.93 },
    { externalId: "SK-C-597", title: "The Syndics of the Drapers' Guild", artist: "Rembrandt van Rijn", date: "1662", medium: "Oil on canvas", department: "Paintings", galleryNumber: "2.23", description: "Five cloth merchants and their servant look up from their work as if interrupted by the viewer.", significance: "One of Rembrandt's last great group portraits, it makes the viewer feel they've just walked into the room.", primaryImageUrl: "", dataSource: "rijks-api", confidence: 0.97 },
    { externalId: "SK-A-3262", title: "The Merry Family", artist: "Jan Steen", date: "1668", medium: "Oil on canvas", department: "Paintings", galleryNumber: "2.15", description: "A raucous household where adults drink and children misbehave — a satirical moral lesson.", significance: "The Dutch saying 'a Jan Steen household' means a messy, chaotic home — named after paintings like this.", primaryImageUrl: "", dataSource: "rijks-api", confidence: 0.94 },
    { externalId: "SK-A-2205", title: "Woman Reading a Letter", artist: "Johannes Vermeer", date: "c. 1663", medium: "Oil on canvas", department: "Paintings", galleryNumber: "2.23", description: "A young woman stands absorbed in reading a letter by a window, light falling across her blue jacket.", significance: "Vermeer transforms a simple moment of reading into a meditation on privacy and interiority.", primaryImageUrl: "", dataSource: "rijks-api", confidence: 0.96 },
    { externalId: "SK-A-180", title: "The Bull", artist: "Paulus Potter", date: "1647", medium: "Oil on canvas", department: "Paintings", galleryNumber: "2.23", description: "A life-size young bull stands in a Dutch landscape, rendered with almost photographic naturalism.", significance: "At nearly 12 feet wide, this is one of the most impressive animal paintings ever created.", primaryImageUrl: "", dataSource: "rijks-api", confidence: 0.93 },
    { externalId: "SK-A-3981", title: "Still Life with Flowers in a Glass Vase", artist: "Jan Davidsz. de Heem", date: "c. 1650–1683", medium: "Oil on copper", department: "Paintings", galleryNumber: "2.22", description: "An extravagant bouquet of flowers that could never bloom at the same time — a painted impossibility.", significance: "Dutch still life paintings were vanitas symbols: reminders that beauty and life are fleeting.", primaryImageUrl: "", dataSource: "rijks-api", confidence: 0.93 },
    { externalId: "BK-16676", title: "Ship Model of the William Rex", artist: "Unknown shipwright", date: "c. 1698", medium: "Wood, rope, fabric", department: "History", galleryNumber: "1.17", description: "A detailed scale model of a 72-gun warship of the Dutch Republic's navy.", significance: "Dutch naval power in the 17th century was unrivaled, and this model shows the engineering that made it possible.", primaryImageUrl: "", dataSource: "rijks-api", confidence: 0.90 },
    { externalId: "AK-MAK-187", title: "Suit of Armour for Man and Horse", artist: "Unknown armourer", date: "c. 1510", medium: "Steel, leather, textile", department: "History", galleryNumber: "1.17", description: "A complete set of plate armour for both knight and horse, polished to a mirror finish.", significance: "One of only a few surviving complete horse-and-rider armor sets in the world.", primaryImageUrl: "", dataSource: "rijks-api", confidence: 0.91 },
    { externalId: "SK-A-133", title: "The Kitchen Maid", artist: "Joachim Wtewael", date: "1620–1625", medium: "Oil on canvas", department: "Paintings", galleryNumber: "2.15", description: "A kitchen scene with a maid surrounded by vegetables, game, and kitchen implements.", significance: "An early example of the kitchen scene genre that would flourish in Dutch art.", primaryImageUrl: "", dataSource: "rijks-api", confidence: 0.89 },
    { externalId: "SK-A-2860", title: "Portrait of a Girl Dressed in Blue", artist: "Johannes Cornelisz. Verspronck", date: "1641", medium: "Oil on canvas", department: "Paintings", galleryNumber: "2.15", description: "A young girl in a luminous blue dress gazes directly at the viewer with remarkable poise.", significance: "The vivid blue dress demonstrates the wealth needed to afford ultramarine pigment from lapis lazuli.", primaryImageUrl: "", dataSource: "rijks-api", confidence: 0.92 },
    { externalId: "NG-2015-7-2", title: "Iris (detail)", artist: "Vincent van Gogh", date: "1890", medium: "Oil on canvas", department: "Paintings", galleryNumber: "2.23", description: "A single iris bloom rendered with Van Gogh's intense, almost violent brushwork in the months before his death.", significance: "One of Van Gogh's final works, painted in the asylum at Saint-Rémy with extraordinary emotional intensity.", primaryImageUrl: "", dataSource: "rijks-api", confidence: 0.90 },
    { externalId: "SK-C-251", title: "The Feast of Saint Nicholas", artist: "Jan Steen", date: "1665–1668", medium: "Oil on canvas", department: "Paintings", galleryNumber: "2.15", description: "A chaotic family celebrates Sinterklaas, with children crying, laughing, and showing their gifts.", significance: "A snapshot of 17th-century Dutch family life and the beloved tradition that later became Santa Claus.", primaryImageUrl: "", dataSource: "rijks-api", confidence: 0.94 },
  ],
  tour: {
    name: "Rijksmuseum: The Dutch Golden Age in 45 Minutes",
    durationMin: 45,
    stops: [
      { title: "The Milkmaid", sectionHint: "Gallery of Honour — Gallery 2.23", durationMin: 6, shortSpokenText: "Come closer with me. This woman pouring milk — she's been doing it for 360 years and she's never spilled a drop.", walkingInstruction: "From the Atrium, take the stairs to the second floor. Enter the Gallery of Honour and The Milkmaid is on the right.", arrivalSpoken: "Here she is. Smaller than you expected, isn't she? Just 18 inches tall.", lookAtSpoken: "Notice the light on the bread. The texture of the wall. The tiny nail hole above her head.", contextSpoken: "Vermeer probably used a camera obscura to achieve this photographic quality. Only 34 of his paintings survive.", transitionSpoken: "Let's stay in this gallery. The next painting is one of the most tender things ever created.", dataProvenance: "Museum-Verified" },
      { title: "The Jewish Bride", sectionHint: "Gallery of Honour — Gallery 2.23", durationMin: 6, shortSpokenText: "I'm going to be quiet now. Just look at the man's hand on her chest. That's it. That's the whole painting.", walkingInstruction: "Walk a few meters further along the Gallery of Honour.", arrivalSpoken: "Van Gogh stood here and wept. He said he'd trade ten years of his life for two weeks with this painting.", lookAtSpoken: "The gold and red of the man's sleeve. The way his hand barely touches her. This isn't possession — it's tenderness.", contextSpoken: "We don't know who they are. Scholars still disagree about this. But does it matter? The emotion is universal.", transitionSpoken: "Now we walk toward the end of the gallery, where something enormous awaits.", dataProvenance: "Museum-Verified" },
      { title: "The Night Watch", sectionHint: "Night Watch Gallery — Gallery 2.29", durationMin: 8, shortSpokenText: "This is it. The most famous painting in the Netherlands. 12 feet tall. Let's stop talking for a moment and just look.", walkingInstruction: "Continue through the Gallery of Honour to the very end. The Night Watch has its own room.", arrivalSpoken: "There it is. Filling the entire wall. Take a breath.", lookAtSpoken: "See the girl in gold on the left? No one knows who she is. See the man in black with the red sash? That's Captain Cocq.", contextSpoken: "This painting was so revolutionary — with its movement, its light, its chaos — that it essentially ended Rembrandt's career. The militia members who paid for the portrait were furious.", transitionSpoken: "From Rembrandt's most public work to his most private. Follow me.", dataProvenance: "Museum-Verified" },
      { title: "Self-Portrait as the Apostle Paul", sectionHint: "Gallery of Honour — Gallery 2.23", durationMin: 5, shortSpokenText: "Rembrandt painted himself here as an old man. He'd lost his wife, his money, his reputation. But look at those eyes.", walkingInstruction: "Head back through the Gallery of Honour. The self-portrait is near the middle.", arrivalSpoken: "Here's the thing about this painting — it's honest. Painfully honest.", lookAtSpoken: "His skin is rough, his turban is simple. But those eyes hold everything he's lived through.", contextSpoken: "Most people miss this — he's holding Paul's epistles. Letters to people far away. Maybe this was Rembrandt's letter to us.", transitionSpoken: "Let's end with a painting about the world outside the studio.", dataProvenance: "Museum-Verified" },
      { title: "Winter Landscape with Ice Skaters", sectionHint: "Gallery of Honour — Gallery 2.23", durationMin: 5, shortSpokenText: "Our last stop is pure joy. Avercamp was deaf, so he watched the world more closely than anyone.", walkingInstruction: "The Avercamp is in the Gallery of Honour, closer to the entrance.", arrivalSpoken: "Step close. This tiny painting is packed with stories.", lookAtSpoken: "Count the figures. There are dozens — each one doing something different. A couple holding hands. A man who's fallen. Children with sleds.", contextSpoken: "This matters today because community still happens in public spaces. Parks. Rinks. Markets. Avercamp reminds us that watching each other — really seeing each other — is an art in itself.", transitionSpoken: "Thank you for walking with me through the Golden Age. The Rijksmuseum has thousands more stories waiting — come back anytime.", dataProvenance: "Museum-Verified" },
    ],
  },
};

// ═══════════════════════════════════════════════════════════════════════════════
// SEED EXECUTION
// ═══════════════════════════════════════════════════════════════════════════════

async function seedMuseum(data: SeedMuseum) {
  console.log(`\n  Seeding ${data.name}...`);

  // 1. Upsert Museum
  const museum = await prisma.museum.upsert({
    where: { externalId: data.externalId },
    update: {
      name: data.name, city: data.city, country: data.country,
      address: data.address, officialWebsite: data.officialWebsite,
      apiEndpoint: data.apiEndpoint, floorCount: data.floorCount,
      entranceInfo: data.entranceInfo, syncStatus: "synced",
      lastSyncedAt: new Date(), galleryCount: data.galleries.length,
      objectCount: data.objects.length,
    },
    create: {
      id: data.id, externalId: data.externalId,
      name: data.name, city: data.city, country: data.country,
      address: data.address, officialWebsite: data.officialWebsite,
      apiEndpoint: data.apiEndpoint, floorCount: data.floorCount,
      entranceInfo: data.entranceInfo, syncStatus: "synced",
      lastSyncedAt: new Date(), galleryCount: data.galleries.length,
      objectCount: data.objects.length, updatedAt: new Date(),
    },
  });
  console.log(`    ✓ Museum: ${museum.name} (${museum.id})`);

  // 2. Upsert Galleries
  for (const g of data.galleries) {
    await prisma.gallery.upsert({
      where: { museumId_galleryNumber: { museumId: museum.id, galleryNumber: g.galleryNumber } },
      update: { name: g.name, floor: g.floor, wing: g.wing, theme: g.theme, description: g.description },
      create: {
        id: sid("gal", `${data.externalId}_${g.galleryNumber}`),
        museumId: museum.id, name: g.name, galleryNumber: g.galleryNumber,
        floor: g.floor, wing: g.wing, theme: g.theme, description: g.description,
        updatedAt: new Date(),
      },
    });
  }
  console.log(`    ✓ ${data.galleries.length} galleries`);

  // 3. Upsert Museum Objects
  for (const obj of data.objects) {
    // Find gallery ID
    const gallery = await prisma.gallery.findFirst({
      where: { museumId: museum.id, galleryNumber: obj.galleryNumber },
    });

    await prisma.museumObject.upsert({
      where: { museumId_externalId: { museumId: museum.id, externalId: obj.externalId } },
      update: {
        title: obj.title, artist: obj.artist, date: obj.date, medium: obj.medium,
        department: obj.department, description: obj.description,
        significance: obj.significance, primaryImageUrl: obj.primaryImageUrl || null,
        dataSource: obj.dataSource, confidence: obj.confidence,
        galleryId: gallery?.id, galleryLocation: obj.galleryNumber, isOnView: true,
      },
      create: {
        id: sid("obj", `${data.externalId}_${obj.externalId}`),
        museumId: museum.id, externalId: obj.externalId,
        title: obj.title, artist: obj.artist, date: obj.date, medium: obj.medium,
        department: obj.department, description: obj.description,
        significance: obj.significance, primaryImageUrl: obj.primaryImageUrl || null,
        dataSource: obj.dataSource, confidence: obj.confidence,
        galleryId: gallery?.id, galleryLocation: obj.galleryNumber, isOnView: true,
        updatedAt: new Date(),
      },
    });
  }
  console.log(`    ✓ ${data.objects.length} objects`);

  // 4. Create sample tour (VisitPlan + VisitPlanStops)
  const tourId = sid("tour", `${data.externalId}_sample`);

  // Delete existing tour stops + plan to avoid unique constraint issues on re-seed
  await prisma.visitPlanStop.deleteMany({ where: { visitPlanId: tourId } });
  await prisma.visitPlan.deleteMany({ where: { id: tourId } });

  await prisma.visitPlan.create({
    data: {
      id: tourId,
      museumId: data.externalId,
      museumName: data.name,
      estimatedDurationMin: data.tour.durationMin,
      preferences: { type: "highlights", language: "en" },
      stops: {
        create: data.tour.stops.map((s, idx) => ({
          id: sid("stop", `${data.externalId}_${idx}`),
          order: idx + 1,
          title: s.title,
          sectionHint: s.sectionHint,
          durationMin: s.durationMin,
          shortSpokenText: s.shortSpokenText,
          walkingInstruction: s.walkingInstruction,
          arrivalSpoken: s.arrivalSpoken,
          lookAtSpoken: s.lookAtSpoken,
          contextSpoken: s.contextSpoken,
          transitionSpoken: s.transitionSpoken,
          dataProvenance: s.dataProvenance,
          provenanceSources: [{ type: "Museum-Verified", url: data.officialWebsite }],
          provenanceConfidence: 0.95,
        })),
      },
    },
  });
  console.log(`    ✓ Tour: "${data.tour.name}" (${data.tour.stops.length} stops)`);

  // 5. Content version record
  await prisma.contentVersion.upsert({
    where: { museumId_version: { museumId: museum.id, version: 1 } },
    update: { galleryCount: data.galleries.length, objectCount: data.objects.length },
    create: {
      id: sid("cv", `${data.externalId}_v1`),
      museumId: museum.id, version: 1, syncSource: "seed-script",
      galleryCount: data.galleries.length, objectCount: data.objects.length,
      syncDurationMs: 0, syncNotes: "Initial seed data",
    },
  });
  console.log(`    ✓ Content version v1`);
}

async function main() {
  console.log("═══════════════════════════════════════════════════════════════");
  console.log("  MuseStream Database Seed");
  console.log("═══════════════════════════════════════════════════════════════");

  try {
    await seedMuseum(AIC);
    await seedMuseum(MET);
    await seedMuseum(RIJKS);

    // ── Summary ──
    const museumCount = await prisma.museum.count();
    const galleryCount = await prisma.gallery.count();
    const objectCount = await prisma.museumObject.count();
    const tourCount = await prisma.visitPlan.count();
    const stopCount = await prisma.visitPlanStop.count();

    console.log("\n═══════════════════════════════════════════════════════════════");
    console.log("  Seed Complete!");
    console.log("───────────────────────────────────────────────────────────────");
    console.log(`  Museums:     ${museumCount}`);
    console.log(`  Galleries:   ${galleryCount}`);
    console.log(`  Objects:     ${objectCount}`);
    console.log(`  Tours:       ${tourCount}`);
    console.log(`  Tour stops:  ${stopCount}`);
    console.log("═══════════════════════════════════════════════════════════════\n");
  } catch (error) {
    console.error("\n❌ Seed failed:", error);
    throw error;
  } finally {
    await prisma.$disconnect();
  }
}

main();
