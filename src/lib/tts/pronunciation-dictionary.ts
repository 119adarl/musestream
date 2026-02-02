/**
 * =============================================================================
 * PRONUNCIATION DICTIONARY
 * =============================================================================
 * 
 * Custom pronunciations for museum-specific terms using SSML <sub> tags.
 * 
 * Features:
 * - Museum names with proper pronunciation
 * - Artist names (French, Dutch, Italian, Spanish, etc.)
 * - Art terms and techniques
 * - Artwork titles
 * - Location names
 * - Custom replacement rules
 * 
 * Uses SSML <sub> tags:
 *   <sub alias="pronunciation">original</sub>
 * 
 * For providers that don't support SSML, phonetic replacements are used.
 */

// =============================================================================
// TYPES
// =============================================================================

export interface PronunciationEntry {
  /** Original text to match (case-insensitive) */
  original: string;
  /** IPA pronunciation (for reference) */
  ipa?: string;
  /** Phonetic spelling for TTS (readable) */
  phonetic: string;
  /** Category for organization */
  category: "museum" | "artist" | "artwork" | "term" | "location" | "other";
  /** Language origin */
  language?: string;
  /** Notes for maintainers */
  notes?: string;
}

// =============================================================================
// PRONUNCIATION DATABASE
// =============================================================================

/**
 * Comprehensive pronunciation dictionary for museum terms
 */
export const pronunciationDictionary: PronunciationEntry[] = [
  // =========================================================================
  // MUSEUM NAMES
  // =========================================================================
  {
    original: "Metropolitan Museum of Art",
    phonetic: "Metro-politan Moo-zee-um of Art",
    category: "museum",
    notes: "The Met, NYC",
  },
  {
    original: "The Met",
    phonetic: "The Met",
    category: "museum",
    notes: "Short form",
  },
  {
    original: "Art Institute of Chicago",
    phonetic: "Art In-sti-toot of Shi-kah-go",
    category: "museum",
    notes: "AIC",
  },
  {
    original: "Musée d'Orsay",
    ipa: "/myze dɔʁsɛ/",
    phonetic: "Moo-zay dor-say",
    category: "museum",
    language: "French",
  },
  {
    original: "Louvre",
    ipa: "/luvʁ/",
    phonetic: "Loov",
    category: "museum",
    language: "French",
  },
  {
    original: "Musée du Louvre",
    phonetic: "Moo-zay doo Loov",
    category: "museum",
    language: "French",
  },
  {
    original: "Uffizi",
    ipa: "/ufˈfitsi/",
    phonetic: "Oo-feet-zee",
    category: "museum",
    language: "Italian",
  },
  {
    original: "Galleria degli Uffizi",
    phonetic: "Gal-leh-ree-ah del-yee Oo-feet-zee",
    category: "museum",
    language: "Italian",
  },
  {
    original: "Prado",
    ipa: "/ˈpɾaðo/",
    phonetic: "Prah-doh",
    category: "museum",
    language: "Spanish",
  },
  {
    original: "Museo del Prado",
    phonetic: "Moo-say-oh del Prah-doh",
    category: "museum",
    language: "Spanish",
  },
  {
    original: "Rijksmuseum",
    ipa: "/ˈrɛi̯ksmyˌzeːjəm/",
    phonetic: "Rikes-moo-zay-um",
    category: "museum",
    language: "Dutch",
  },
  {
    original: "Van Gogh Museum",
    phonetic: "Van Go Moo-zee-um",
    category: "museum",
    language: "Dutch",
    notes: "American pronunciation of Van Gogh",
  },
  {
    original: "Guggenheim",
    ipa: "/ˈɡʊɡənhaɪm/",
    phonetic: "Goo-gen-hime",
    category: "museum",
  },
  {
    original: "Hermitage",
    ipa: "/ˈhɜːrmɪtɪdʒ/",
    phonetic: "Her-mi-tahzh",
    category: "museum",
    language: "French/Russian",
  },
  {
    original: "Tate Modern",
    phonetic: "Tayt Modern",
    category: "museum",
    language: "English",
  },
  {
    original: "Tate Britain",
    phonetic: "Tayt Britain",
    category: "museum",
    language: "English",
  },
  {
    original: "Getty",
    phonetic: "Get-ee",
    category: "museum",
  },
  {
    original: "MoMA",
    phonetic: "Mo-mah",
    category: "museum",
    notes: "Museum of Modern Art",
  },
  {
    original: "LACMA",
    phonetic: "Lack-mah",
    category: "museum",
    notes: "Los Angeles County Museum of Art",
  },
  {
    original: "National Gallery",
    phonetic: "National Gallery",
    category: "museum",
    language: "English",
  },
  {
    original: "Smithsonian",
    phonetic: "Smith-soh-nee-an",
    category: "museum",
  },
  {
    original: "Whitney",
    phonetic: "Whit-nee",
    category: "museum",
    notes: "Whitney Museum",
  },
  {
    original: "Frick",
    phonetic: "Frik",
    category: "museum",
    notes: "The Frick Collection",
  },
  {
    original: "Museum of Fine Arts",
    phonetic: "Moo-zee-um of Fine Arts",
    category: "museum",
    notes: "MFA Boston",
  },
  {
    original: "Cleveland Museum of Art",
    phonetic: "Cleev-land Moo-zee-um of Art",
    category: "museum",
    notes: "CMA",
  },

  // =========================================================================
  // FRENCH ARTISTS
  // =========================================================================
  {
    original: "Monet",
    ipa: "/mɔnɛ/",
    phonetic: "Mo-nay",
    category: "artist",
    language: "French",
  },
  {
    original: "Claude Monet",
    phonetic: "Clode Mo-nay",
    category: "artist",
    language: "French",
  },
  {
    original: "Manet",
    ipa: "/manɛ/",
    phonetic: "Ma-nay",
    category: "artist",
    language: "French",
  },
  {
    original: "Édouard Manet",
    phonetic: "Ay-doo-ar Ma-nay",
    category: "artist",
    language: "French",
  },
  {
    original: "Renoir",
    ipa: "/ʁənwaʁ/",
    phonetic: "Ren-wahr",
    category: "artist",
    language: "French",
  },
  {
    original: "Pierre-Auguste Renoir",
    phonetic: "Pee-air Oh-goost Ren-wahr",
    category: "artist",
    language: "French",
  },
  {
    original: "Degas",
    ipa: "/dəɡa/",
    phonetic: "Day-gah",
    category: "artist",
    language: "French",
  },
  {
    original: "Edgar Degas",
    phonetic: "Ed-gar Day-gah",
    category: "artist",
    language: "French",
  },
  {
    original: "Cézanne",
    ipa: "/sezan/",
    phonetic: "Say-zahn",
    category: "artist",
    language: "French",
  },
  {
    original: "Paul Cézanne",
    phonetic: "Pole Say-zahn",
    category: "artist",
    language: "French",
  },
  {
    original: "Gauguin",
    ipa: "/ɡoɡɛ̃/",
    phonetic: "Go-gan",
    category: "artist",
    language: "French",
  },
  {
    original: "Paul Gauguin",
    phonetic: "Pole Go-gan",
    category: "artist",
    language: "French",
  },
  {
    original: "Toulouse-Lautrec",
    ipa: "/tuluz lotʁɛk/",
    phonetic: "Too-looz Lo-trek",
    category: "artist",
    language: "French",
  },
  {
    original: "Henri de Toulouse-Lautrec",
    phonetic: "On-ree duh Too-looz Lo-trek",
    category: "artist",
    language: "French",
  },
  {
    original: "Seurat",
    ipa: "/søʁa/",
    phonetic: "Suh-rah",
    category: "artist",
    language: "French",
  },
  {
    original: "Georges Seurat",
    phonetic: "Zhorzh Suh-rah",
    category: "artist",
    language: "French",
  },
  {
    original: "Matisse",
    ipa: "/matis/",
    phonetic: "Ma-tees",
    category: "artist",
    language: "French",
  },
  {
    original: "Henri Matisse",
    phonetic: "On-ree Ma-tees",
    category: "artist",
    language: "French",
  },
  {
    original: "Duchamp",
    ipa: "/dyʃɑ̃/",
    phonetic: "Doo-shamp",
    category: "artist",
    language: "French",
  },
  {
    original: "Marcel Duchamp",
    phonetic: "Mar-sell Doo-shamp",
    category: "artist",
    language: "French",
  },
  {
    original: "Rodin",
    ipa: "/ʁɔdɛ̃/",
    phonetic: "Ro-dan",
    category: "artist",
    language: "French",
  },
  {
    original: "Auguste Rodin",
    phonetic: "Oh-goost Ro-dan",
    category: "artist",
    language: "French",
  },
  {
    original: "Delacroix",
    ipa: "/dəlakʁwa/",
    phonetic: "Del-a-kwah",
    category: "artist",
    language: "French",
  },
  {
    original: "Courbet",
    ipa: "/kuʁbɛ/",
    phonetic: "Koor-bay",
    category: "artist",
    language: "French",
  },

  // =========================================================================
  // DUTCH/FLEMISH ARTISTS
  // =========================================================================
  {
    original: "Van Gogh",
    ipa: "/vɑn ˈxɔx/",
    phonetic: "Van Go",
    category: "artist",
    language: "Dutch",
    notes: "American pronunciation",
  },
  {
    original: "Vincent van Gogh",
    phonetic: "Vincent van Go",
    category: "artist",
    language: "Dutch",
  },
  {
    original: "Vermeer",
    ipa: "/vərˈmɪər/",
    phonetic: "Ver-meer",
    category: "artist",
    language: "Dutch",
  },
  {
    original: "Johannes Vermeer",
    phonetic: "Yo-han-es Ver-meer",
    category: "artist",
    language: "Dutch",
  },
  {
    original: "Rembrandt",
    ipa: "/ˈrɛmbrɑnt/",
    phonetic: "Rem-brant",
    category: "artist",
    language: "Dutch",
  },
  {
    original: "Rembrandt van Rijn",
    phonetic: "Rem-brant van Rine",
    category: "artist",
    language: "Dutch",
  },
  {
    original: "Bruegel",
    ipa: "/ˈbrœyɣəl/",
    phonetic: "Broy-gul",
    category: "artist",
    language: "Flemish",
  },
  {
    original: "Pieter Bruegel",
    phonetic: "Pee-ter Broy-gul",
    category: "artist",
    language: "Flemish",
  },
  {
    original: "Bosch",
    ipa: "/bɔs/",
    phonetic: "Boss",
    category: "artist",
    language: "Dutch",
  },
  {
    original: "Hieronymus Bosch",
    phonetic: "Hye-ron-i-mus Boss",
    category: "artist",
    language: "Dutch",
  },
  {
    original: "Rubens",
    phonetic: "Roo-bens",
    category: "artist",
    language: "Flemish",
  },
  {
    original: "Peter Paul Rubens",
    phonetic: "Peter Paul Roo-bens",
    category: "artist",
    language: "Flemish",
  },

  // =========================================================================
  // ITALIAN ARTISTS
  // =========================================================================
  {
    original: "Leonardo da Vinci",
    ipa: "/leoˈnardo da ˈvintʃi/",
    phonetic: "Lay-oh-nar-doh dah Vin-chee",
    category: "artist",
    language: "Italian",
  },
  {
    original: "Michelangelo",
    ipa: "/ˌmaikəlˈændʒəloʊ/",
    phonetic: "My-kel-an-jel-oh",
    category: "artist",
    language: "Italian",
  },
  {
    original: "Michelangelo Buonarroti",
    phonetic: "My-kel-an-jel-oh Bwon-ah-row-tee",
    category: "artist",
    language: "Italian",
  },
  {
    original: "Caravaggio",
    ipa: "/ˌkarəˈvadʒo/",
    phonetic: "Ka-ra-vah-joh",
    category: "artist",
    language: "Italian",
  },
  {
    original: "Botticelli",
    ipa: "/ˌbɒtɪˈtʃɛli/",
    phonetic: "Bot-ti-chel-ee",
    category: "artist",
    language: "Italian",
  },
  {
    original: "Sandro Botticelli",
    phonetic: "San-droh Bot-ti-chel-ee",
    category: "artist",
    language: "Italian",
  },
  {
    original: "Titian",
    ipa: "/ˈtɪʃən/",
    phonetic: "Tish-an",
    category: "artist",
    language: "Italian",
  },
  {
    original: "Giotto",
    ipa: "/ˈdʒɔtto/",
    phonetic: "Jot-oh",
    category: "artist",
    language: "Italian",
  },
  {
    original: "Bernini",
    ipa: "/berˈniːni/",
    phonetic: "Ber-nee-nee",
    category: "artist",
    language: "Italian",
  },
  {
    original: "Gian Lorenzo Bernini",
    phonetic: "Jahn Lo-ren-zoh Ber-nee-nee",
    category: "artist",
    language: "Italian",
  },
  {
    original: "Donatello",
    ipa: "/ˌdɒnəˈtɛloʊ/",
    phonetic: "Don-a-tel-oh",
    category: "artist",
    language: "Italian",
  },
  {
    original: "Raphael",
    ipa: "/ˈræfeɪəl/",
    phonetic: "Raf-ay-el",
    category: "artist",
    language: "Italian",
  },
  {
    original: "Tintoretto",
    phonetic: "Tin-toh-ret-oh",
    category: "artist",
    language: "Italian",
  },
  {
    original: "Modigliani",
    ipa: "/ˌmoʊdiːlˈjɑːni/",
    phonetic: "Moh-deel-yah-nee",
    category: "artist",
    language: "Italian",
  },

  // =========================================================================
  // SPANISH ARTISTS
  // =========================================================================
  {
    original: "Velázquez",
    ipa: "/beˈlaθkeθ/",
    phonetic: "Ve-las-kez",
    category: "artist",
    language: "Spanish",
  },
  {
    original: "Diego Velázquez",
    phonetic: "Dee-ay-go Ve-las-kez",
    category: "artist",
    language: "Spanish",
  },
  {
    original: "Goya",
    ipa: "/ˈɡɔɪə/",
    phonetic: "Goy-ah",
    category: "artist",
    language: "Spanish",
  },
  {
    original: "Francisco Goya",
    phonetic: "Fran-sis-ko Goy-ah",
    category: "artist",
    language: "Spanish",
  },
  {
    original: "Picasso",
    ipa: "/pɪˈkɑːsoʊ/",
    phonetic: "Pi-cah-so",
    category: "artist",
    language: "Spanish",
  },
  {
    original: "Pablo Picasso",
    phonetic: "Pah-bloh Pi-cah-so",
    category: "artist",
    language: "Spanish",
  },
  {
    original: "Dalí",
    ipa: "/ˈdɑːli/",
    phonetic: "Dah-lee",
    category: "artist",
    language: "Spanish",
  },
  {
    original: "Salvador Dalí",
    phonetic: "Sal-vah-dor Dah-lee",
    category: "artist",
    language: "Spanish",
  },
  {
    original: "El Greco",
    ipa: "/ɛl ˈɡrɛkoʊ/",
    phonetic: "El Gre-ko",
    category: "artist",
    language: "Spanish/Greek",
  },
  {
    original: "Miró",
    ipa: "/miˈɾo/",
    phonetic: "Mee-roh",
    category: "artist",
    language: "Spanish",
  },
  {
    original: "Joan Miró",
    phonetic: "Zhoo-ahn Mee-roh",
    category: "artist",
    language: "Catalan",
  },

  // =========================================================================
  // GERMAN/AUSTRIAN ARTISTS
  // =========================================================================
  {
    original: "Dürer",
    ipa: "/ˈdyːʁɐ/",
    phonetic: "Doo-rer",
    category: "artist",
    language: "German",
  },
  {
    original: "Albrecht Dürer",
    phonetic: "Al-brekt Doo-rer",
    category: "artist",
    language: "German",
  },
  {
    original: "Klimt",
    ipa: "/klɪmt/",
    phonetic: "Klimt",
    category: "artist",
    language: "Austrian",
  },
  {
    original: "Gustav Klimt",
    phonetic: "Goo-stahv Klimt",
    category: "artist",
    language: "Austrian",
  },
  {
    original: "Schiele",
    ipa: "/ˈʃiːlə/",
    phonetic: "Shee-leh",
    category: "artist",
    language: "Austrian",
  },
  {
    original: "Egon Schiele",
    phonetic: "Ay-gon Shee-leh",
    category: "artist",
    language: "Austrian",
  },
  {
    original: "Kandinsky",
    phonetic: "Kan-din-skee",
    category: "artist",
    language: "Russian/German",
  },
  {
    original: "Wassily Kandinsky",
    phonetic: "Vah-see-lee Kan-din-skee",
    category: "artist",
    language: "Russian",
  },

  // =========================================================================
  // OTHER ARTISTS
  // =========================================================================
  {
    original: "Warhol",
    phonetic: "War-hall",
    category: "artist",
    language: "American",
  },
  {
    original: "Andy Warhol",
    phonetic: "An-dee War-hall",
    category: "artist",
    language: "American",
  },
  {
    original: "Pollock",
    phonetic: "Pol-luck",
    category: "artist",
    language: "American",
  },
  {
    original: "Jackson Pollock",
    phonetic: "Jack-son Pol-luck",
    category: "artist",
    language: "American",
  },
  {
    original: "O'Keeffe",
    phonetic: "Oh-keef",
    category: "artist",
    language: "American",
  },
  {
    original: "Georgia O'Keeffe",
    phonetic: "Jor-jah Oh-keef",
    category: "artist",
    language: "American",
  },
  {
    original: "Hokusai",
    ipa: "/hoˈkusai/",
    phonetic: "Hoh-koo-sigh",
    category: "artist",
    language: "Japanese",
  },
  {
    original: "Katsushika Hokusai",
    phonetic: "Kaht-soo-shee-kah Hoh-koo-sigh",
    category: "artist",
    language: "Japanese",
  },
  {
    original: "Hiroshige",
    ipa: "/hiɾoɕiɡe/",
    phonetic: "Hee-ro-shee-gay",
    category: "artist",
    language: "Japanese",
  },
  {
    original: "Basquiat",
    phonetic: "Bas-kee-aht",
    category: "artist",
    language: "American",
  },
  {
    original: "Jean-Michel Basquiat",
    phonetic: "Zhon Mee-shell Bas-kee-aht",
    category: "artist",
    language: "American",
  },

  // =========================================================================
  // ART TERMS & TECHNIQUES
  // =========================================================================
  {
    original: "chiaroscuro",
    ipa: "/kjɑːrəˈskʊəroʊ/",
    phonetic: "kee-ar-oh-skoo-roh",
    category: "term",
    language: "Italian",
    notes: "Light/dark contrast technique",
  },
  {
    original: "trompe l'oeil",
    ipa: "/trɒmp ˈlɔɪ/",
    phonetic: "tromp loy",
    category: "term",
    language: "French",
    notes: "Optical illusion technique",
  },
  {
    original: "impasto",
    ipa: "/ɪmˈpæstoʊ/",
    phonetic: "im-pah-stoh",
    category: "term",
    language: "Italian",
    notes: "Thick paint application",
  },
  {
    original: "sfumato",
    ipa: "/sfuˈmɑːtoʊ/",
    phonetic: "sfoo-mah-toh",
    category: "term",
    language: "Italian",
    notes: "Soft, hazy edges technique",
  },
  {
    original: "fresco",
    ipa: "/ˈfrɛskoʊ/",
    phonetic: "fres-koh",
    category: "term",
    language: "Italian",
  },
  {
    original: "gouache",
    ipa: "/ɡuˈɑːʃ/",
    phonetic: "gwash",
    category: "term",
    language: "French",
  },
  {
    original: "grisaille",
    ipa: "/ɡriˈzaɪ/",
    phonetic: "gri-zigh",
    category: "term",
    language: "French",
  },
  {
    original: "plein air",
    ipa: "/plɛn ɛər/",
    phonetic: "plain air",
    category: "term",
    language: "French",
    notes: "Outdoor painting",
  },
  {
    original: "en plein air",
    phonetic: "on plain air",
    category: "term",
    language: "French",
  },
  {
    original: "fauvism",
    ipa: "/ˈfoʊvɪzəm/",
    phonetic: "fohv-izm",
    category: "term",
    language: "French",
  },
  {
    original: "cubism",
    phonetic: "kyoo-bizm",
    category: "term",
  },
  {
    original: "baroque",
    ipa: "/bəˈroʊk/",
    phonetic: "bah-rohk",
    category: "term",
  },
  {
    original: "rococo",
    ipa: "/rəˈkoʊkoʊ/",
    phonetic: "roh-koh-koh",
    category: "term",
  },
  {
    original: "Renaissance",
    ipa: "/ˈrɛnəsɑːns/",
    phonetic: "Ren-ah-sahns",
    category: "term",
  },
  {
    original: "Impressionism",
    phonetic: "Im-presh-un-izm",
    category: "term",
  },
  {
    original: "Expressionism",
    phonetic: "Ex-presh-un-izm",
    category: "term",
  },
  {
    original: "Surrealism",
    phonetic: "Sir-real-izm",
    category: "term",
  },
  {
    original: "Post-Impressionism",
    phonetic: "Post Im-presh-un-izm",
    category: "term",
  },
  {
    original: "Pre-Raphaelite",
    phonetic: "Pre-Raf-ay-lite",
    category: "term",
  },
  {
    original: "docent",
    ipa: "/ˈdoʊsənt/",
    phonetic: "doh-sent",
    category: "term",
    notes: "Museum guide",
  },
  {
    original: "provenance",
    ipa: "/ˈprɑːvənəns/",
    phonetic: "prov-uh-nuhns",
    category: "term",
    notes: "Ownership history",
  },
  {
    original: "catalogue raisonné",
    ipa: "/katəlɒɡ ʁɛzɔne/",
    phonetic: "cat-a-log ray-zoh-nay",
    category: "term",
    language: "French",
  },
  {
    original: "atelier",
    ipa: "/ˌætəlˈjeɪ/",
    phonetic: "at-el-yay",
    category: "term",
    language: "French",
    notes: "Artist's workshop",
  },
  {
    original: "oeuvre",
    ipa: "/ˈɜːvrə/",
    phonetic: "oov-ruh",
    category: "term",
    language: "French",
    notes: "Body of work",
  },
  {
    original: "avant-garde",
    ipa: "/ˌævɒ̃ˈɡɑːd/",
    phonetic: "ah-vahnt gard",
    category: "term",
    language: "French",
  },
  {
    original: "patina",
    phonetic: "pah-tee-nah",
    category: "term",
    language: "Italian",
  },
  {
    original: "pentimento",
    phonetic: "pen-tee-men-toh",
    category: "term",
    language: "Italian",
    notes: "Visible earlier painting beneath",
  },

  // =========================================================================
  // LOCATIONS
  // =========================================================================
  {
    original: "Giverny",
    ipa: "/ʒivɛʁni/",
    phonetic: "Zhee-vair-nee",
    category: "location",
    language: "French",
    notes: "Monet's garden",
  },
  {
    original: "Montmartre",
    ipa: "/mɔ̃maʁtʁ/",
    phonetic: "Mont-mart",
    category: "location",
    language: "French",
  },
  {
    original: "Arles",
    ipa: "/aʁl/",
    phonetic: "Arl",
    category: "location",
    language: "French",
    notes: "Van Gogh's time in southern France",
  },
  {
    original: "Auvers-sur-Oise",
    ipa: "/ovɛʁ syʁ waz/",
    phonetic: "Oh-vair sur Wahz",
    category: "location",
    language: "French",
    notes: "Van Gogh's final home",
  },
  {
    original: "Florence",
    phonetic: "Flor-ens",
    category: "location",
    language: "Italian",
  },
  {
    original: "Firenze",
    phonetic: "Fee-ren-zay",
    category: "location",
    language: "Italian",
    notes: "Italian name for Florence",
  },
  {
    original: "Tuscany",
    phonetic: "Tus-kuh-nee",
    category: "location",
    language: "Italian",
  },
  {
    original: "Provence",
    ipa: "/pʁɔvɑ̃s/",
    phonetic: "Pro-vahns",
    category: "location",
    language: "French",
  },
  {
    original: "Versailles",
    ipa: "/vɛʁsaj/",
    phonetic: "Ver-sigh",
    category: "location",
    language: "French",
  },
  {
    original: "Île de la Cité",
    phonetic: "Eel duh la See-tay",
    category: "location",
    language: "French",
  },
  {
    original: "Fontainebleau",
    phonetic: "Fon-ten-blow",
    category: "location",
    language: "French",
  },
];

// =============================================================================
// LOOKUP FUNCTIONS
// =============================================================================

/**
 * Build a Map for fast lookups
 */
const pronunciationMap = new Map<string, PronunciationEntry>(
  pronunciationDictionary.map(entry => [entry.original.toLowerCase(), entry])
);

/**
 * Look up pronunciation for a word
 */
export function lookupPronunciation(word: string): PronunciationEntry | undefined {
  return pronunciationMap.get(word.toLowerCase());
}

/**
 * Get all entries for a category
 */
export function getEntriesByCategory(category: PronunciationEntry["category"]): PronunciationEntry[] {
  return pronunciationDictionary.filter(entry => entry.category === category);
}

/**
 * Get all entries for a language
 */
export function getEntriesByLanguage(language: string): PronunciationEntry[] {
  return pronunciationDictionary.filter(entry => entry.language === language);
}

// =============================================================================
// TEXT PROCESSING
// =============================================================================

/**
 * Apply pronunciation rules to text using SSML <sub> tags
 */
export function applyPronunciationRules(text: string, useSSML: boolean = true): string {
  let processed = text;

  // Sort entries by length (longest first) to avoid partial matches
  const sortedEntries = [...pronunciationDictionary].sort(
    (a, b) => b.original.length - a.original.length
  );

  for (const entry of sortedEntries) {
    // Create case-insensitive pattern that matches whole words
    const pattern = new RegExp(
      `\\b${escapeRegex(entry.original)}\\b`,
      "gi"
    );

    if (useSSML) {
      // Use SSML <sub> tag for proper pronunciation
      processed = processed.replace(
        pattern,
        `<sub alias="${entry.phonetic}">${entry.original}</sub>`
      );
    } else {
      // Direct phonetic replacement (for providers without SSML)
      processed = processed.replace(pattern, entry.phonetic);
    }
  }

  return processed;
}

/**
 * Apply pronunciation rules WITHOUT SSML (plain phonetic replacement)
 */
export function applyPronunciationRulesPlain(text: string): string {
  return applyPronunciationRules(text, false);
}

/**
 * Escape special regex characters
 */
function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// =============================================================================
// DICTIONARY MANAGEMENT
// =============================================================================

/**
 * Add a custom pronunciation entry (at runtime)
 */
export function addPronunciation(entry: PronunciationEntry): void {
  pronunciationDictionary.push(entry);
  pronunciationMap.set(entry.original.toLowerCase(), entry);
}

/**
 * Get dictionary statistics
 */
export function getDictionaryStats(): {
  total: number;
  byCategory: Record<string, number>;
  byLanguage: Record<string, number>;
} {
  const byCategory: Record<string, number> = {};
  const byLanguage: Record<string, number> = {};

  for (const entry of pronunciationDictionary) {
    byCategory[entry.category] = (byCategory[entry.category] || 0) + 1;
    if (entry.language) {
      byLanguage[entry.language] = (byLanguage[entry.language] || 0) + 1;
    }
  }

  return {
    total: pronunciationDictionary.length,
    byCategory,
    byLanguage,
  };
}

// =============================================================================
// EXPORT
// =============================================================================

export default {
  pronunciationDictionary,
  lookupPronunciation,
  getEntriesByCategory,
  getEntriesByLanguage,
  applyPronunciationRules,
  applyPronunciationRulesPlain,
  addPronunciation,
  getDictionaryStats,
};
