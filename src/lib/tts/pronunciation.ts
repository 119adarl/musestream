/**
 * Pronunciation Enhancement System
 * 
 * Handles proper pronunciation of museum terms, artist names,
 * and unusual words using phonetic hints and SSML.
 */

/**
 * Phonetic pronunciation hints for common mispronounced terms
 * Format: [original] -> [pronunciation hint for TTS]
 */
const PRONUNCIATION_MAP: Record<string, string> = {
  // === ARTIST NAMES ===
  // French artists
  "Monet": "Mo-nay",
  "Manet": "Ma-nay",
  "Renoir": "Ren-wahr",
  "Degas": "Day-gah",
  "Cézanne": "Say-zahn",
  "Gauguin": "Go-gan",
  "Toulouse-Lautrec": "Too-looz Lo-trek",
  "Seurat": "Suh-rah",
  "Matisse": "Ma-tees",
  "Duchamp": "Doo-shamp",
  "Rodin": "Ro-dan",
  
  // Dutch/Flemish artists
  "Van Gogh": "Van Go", // American pronunciation
  "Vermeer": "Ver-meer",
  "Rembrandt": "Rem-brant",
  "Bruegel": "Broy-gul",
  "Bosch": "Boss",
  
  // Italian artists
  "Michelangelo": "My-kel-an-jel-oh",
  "Caravaggio": "Ka-ra-vah-joh",
  "Botticelli": "Bot-ti-chel-ee",
  "Titian": "Tish-an",
  "Giotto": "Jot-oh",
  "Bernini": "Ber-nee-nee",
  "Donatello": "Don-a-tel-oh",
  
  // Spanish artists
  "Velázquez": "Ve-las-kez",
  "Goya": "Goy-ah",
  "Picasso": "Pi-cah-so",
  "Dalí": "Dah-lee",
  "El Greco": "El Gre-ko",
  "Miró": "Mee-roh",
  
  // German/Austrian artists
  "Dürer": "Doo-rer",
  "Klimt": "Klimt",
  "Schiele": "Shee-leh",
  
  // Other artists
  "Warhol": "War-hall",
  "Pollock": "Pol-luck",
  "O'Keeffe": "Oh-keef",
  "Hokusai": "Hoh-koo-sigh",
  "Hiroshige": "Hee-ro-shee-gay",
  
  // === MUSEUM NAMES ===
  "Louvre": "Loov",
  "Musée d'Orsay": "Moo-zay Dor-say",
  "Uffizi": "Oo-feet-zee",
  "Prado": "Prah-doh",
  "Rijksmuseum": "Rikes-moo-zay-um",
  "Guggenheim": "Goo-gen-hime",
  "Hermitage": "Her-mi-tahzh",
  "Tate": "Tayt",
  "Getty": "Get-ee",
  "MoMA": "Mo-mah",
  "LACMA": "Lack-mah",
  
  // === ART TERMS ===
  "chiaroscuro": "kee-ar-oh-skoo-roh",
  "trompe l'oeil": "tromp loy",
  "impasto": "im-pah-stoh",
  "sfumato": "sfoo-mah-toh",
  "fresco": "fres-koh",
  "gouache": "gwash",
  "grisaille": "gri-zigh",
  "plein air": "plain air",
  "en plein air": "on plain air",
  "fauvism": "fohv-izm",
  "cubism": "kyoo-bizm",
  "baroque": "bah-rohk",
  "rococo": "roh-koh-koh",
  "Renaissance": "Ren-ah-sahns",
  "Impressionism": "Im-presh-un-izm",
  "Expressionism": "Ex-presh-un-izm",
  "Surrealism": "Sir-real-izm",
  "Post-Impressionism": "Post Im-presh-un-izm",
  "Pre-Raphaelite": "Pre-Raf-ay-lite",
  
  // === LOCATIONS ===
  "Giverny": "Zhee-vair-nee",
  "Montmartre": "Mont-mart",
  "Arles": "Arl",
  "Auvers-sur-Oise": "Oh-vair sur Wahz",
  "Florence": "Flor-ens",
  "Tuscany": "Tus-kuh-nee",
  "Provence": "Pro-vahns",
  "Versailles": "Ver-sigh",
  
  // === COMMON MUSEUM TERMS ===
  "docent": "doh-sent",
  "provenance": "prov-uh-nuhns",
  "catalogue raisonné": "cat-a-log ray-zoh-nay",
  "atelier": "at-el-yay",
  "oeuvre": "oov-ruh",
  "avant-garde": "ah-vahnt gard",
};

/**
 * Pre-process text for better TTS pronunciation
 * Replaces known problematic words with phonetic hints
 */
export function enhancePronunciation(text: string): string {
  let enhanced = text;
  
  // Replace known problematic words with pronunciation hints
  for (const [word, pronunciation] of Object.entries(PRONUNCIATION_MAP)) {
    // Create case-insensitive pattern that matches whole words
    const pattern = new RegExp(`\\b${escapeRegex(word)}\\b`, "gi");
    enhanced = enhanced.replace(pattern, pronunciation);
  }
  
  return enhanced;
}

/**
 * Escape special regex characters
 */
function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Add SSML markup for better speech synthesis
 * Works with ElevenLabs and other SSML-supporting providers
 */
export function addSSMLEnhancements(text: string): string {
  let ssml = text;
  
  // Add pauses after sentences for natural rhythm
  ssml = ssml.replace(/\. /g, ". <break time=\"300ms\"/> ");
  
  // Add slight pause after colons
  ssml = ssml.replace(/: /g, ": <break time=\"200ms\"/> ");
  
  // Add emphasis on key phrases (artwork titles in quotes)
  ssml = ssml.replace(/"([^"]+)"/g, "<emphasis level=\"moderate\">\"$1\"</emphasis>");
  
  return ssml;
}

/**
 * Optimize text pacing for natural speech
 * Adjusts timing and adds breath markers
 */
export function optimizePacing(text: string): string {
  const optimized = text;
  
  // Ensure sentences aren't too long (break at natural points)
  const sentences = optimized.match(/[^.!?]+[.!?]+/g) || [];
  
  const processedSentences = sentences.map(sentence => {
    const words = sentence.trim().split(/\s+/);
    
    // If sentence is very long (> 30 words), add natural pauses
    if (words.length > 30) {
      // Find natural break points (at commas, semicolons, or after ~15 words)
      let result = "";
      let wordCount = 0;
      
      for (const word of words) {
        result += word + " ";
        wordCount++;
        
        // Add a breath pause every ~15 words at natural break points
        if (wordCount >= 15 && (word.includes(",") || word.includes(";"))) {
          result += "... "; // Ellipsis creates natural pause in TTS
          wordCount = 0;
        }
      }
      
      return result.trim();
    }
    
    return sentence;
  });
  
  return processedSentences.join(" ");
}

/**
 * Full text preprocessing pipeline for optimal TTS
 */
export function prepareTextForTTS(
  text: string,
  options: {
    enhancePronunciation?: boolean;
    optimizePacing?: boolean;
    useSSML?: boolean;
  } = {}
): string {
  const {
    enhancePronunciation: doPronunciation = true,
    optimizePacing: doPacing = true,
    useSSML = false, // SSML is optional, not all providers support it
  } = options;
  
  let processed = text;
  
  // 1. Clean up text
  processed = processed
    .replace(/\s+/g, " ") // Normalize whitespace
    .replace(/\.{3,}/g, "...") // Normalize ellipses
    .trim();
  
  // 2. Enhance pronunciation
  if (doPronunciation) {
    processed = enhancePronunciation(processed);
  }
  
  // 3. Optimize pacing
  if (doPacing) {
    processed = optimizePacing(processed);
  }
  
  // 4. Add SSML if supported
  if (useSSML) {
    processed = addSSMLEnhancements(processed);
  }
  
  return processed;
}

/**
 * Test sentences for TTS quality validation
 * Cover museum names, artist names, compound nouns, locations
 */
export const TTS_TEST_SENTENCES = [
  // Museum names
  "Welcome to the Musée d'Orsay, home to the world's largest collection of Impressionist art.",
  "The Rijksmuseum in Amsterdam houses masterpieces by Rembrandt and Vermeer.",
  "LACMA and the Getty are two of Los Angeles's premier art institutions.",
  
  // Artist names
  "This painting by Toulouse-Lautrec captures the vibrant nightlife of Montmartre.",
  "Caravaggio's dramatic use of chiaroscuro revolutionized Baroque painting.",
  "Van Gogh spent his final years in Auvers-sur-Oise, where he painted over seventy works.",
  
  // Art terms and techniques
  "Notice the sfumato technique Leonardo da Vinci employed to create soft, hazy edges.",
  "This fresco demonstrates the plein air approach popular among Impressionists.",
  
  // Compound descriptions
  "The Pre-Raphaelite Brotherhood sought to return to the detail and color of Quattrocento Italian art.",
  "This avant-garde sculpture challenges our understanding of form and space.",
  
  // Location and context
  "Monet's water lilies were inspired by his garden in Giverny, where he spent his final decades.",
];

/**
 * Get a subset of test sentences for quick validation
 */
export function getTestSentences(count: number = 5): string[] {
  return TTS_TEST_SENTENCES.slice(0, count);
}
