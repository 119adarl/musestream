/**
 * Credibility and Authority System
 * Establishes trust by explaining sources and verification
 */

import type { Language } from "./i18n/languages";

export interface CredibilityIntro {
  howWeKnow: string;
  sources: string;
  updates: string;
}

/**
 * Generate credibility introduction for tour start
 */
export function generateCredibilityIntro(
  museumName: string,
  language: Language = "en"
): CredibilityIntro {
  const intros: Record<Language, CredibilityIntro> = {
    en: {
      howWeKnow: `I have access to ${museumName}'s official collection database, which includes detailed information about each piece, its history, and the curators' notes.`,
      sources: `My information comes from multiple trusted sources: the museum's own records, verified art historical databases, and insights from the curatorial team. When I'm not certain about something, I'll let you know.`,
      updates: `I stay current by regularly syncing with ${museumName}'s latest collection updates and exhibition changes. This ensures the information I share reflects the most current state of the museum.`,
    },
    es: {
      howWeKnow: `Tengo acceso a la base de datos oficial de la colección de ${museumName}, que incluye información detallada sobre cada pieza, su historia y las notas de los curadores.`,
      sources: `Mi información proviene de múltiples fuentes confiables: los registros propios del museo, bases de datos de historia del arte verificadas e información del equipo curatorial. Cuando no estoy seguro de algo, te lo haré saber.`,
      updates: `Me mantengo actualizado sincronizando regularmente con las últimas actualizaciones de la colección y cambios de exposiciones de ${museumName}. Esto asegura que la información que comparto refleje el estado más actual del museo.`,
    },
  };

  return intros[language];
}

/**
 * Format credibility introduction as spoken script
 */
export function formatCredibilityIntro(
  intro: CredibilityIntro,
  language: Language = "en"
): string {
  const opener = language === "es"
    ? "Antes de comenzar, déjame contarte cómo conozco este museo."
    : "Before we begin, let me tell you how I know this museum.";

  return `${opener} ${intro.howWeKnow} ${intro.sources} ${intro.updates}`;
}

/**
 * Get authoritative phrases for Q&A responses
 */
export function getAuthoritativePhrase(
  provenance: "museum-verified" | "web-sourced" | "general-context" | "placeholder",
  language: Language = "en"
): string {
  const phrases: Record<
    "museum-verified" | "web-sourced" | "general-context" | "placeholder",
    Record<Language, string[]>
  > = {
    "museum-verified": {
      en: [
        "According to the museum's own records,",
        "The museum's curators note that",
        "Based on the museum's documentation,",
        "The museum's collection database shows that",
        "Curators believe that",
      ],
      es: [
        "Según los registros propios del museo,",
        "Los curadores del museo señalan que",
        "Basado en la documentación del museo,",
        "La base de datos de la colección del museo muestra que",
        "Los curadores creen que",
      ],
    },
    "web-sourced": {
      en: [
        "According to art historical sources,",
        "Research indicates that",
        "Art historians note that",
        "Scholarly sources suggest that",
      ],
      es: [
        "Según fuentes de historia del arte,",
        "La investigación indica que",
        "Los historiadores del arte señalan que",
        "Fuentes académicas sugieren que",
      ],
    },
    "general-context": {
      en: [
        "Generally speaking,",
        "In the context of art history,",
        "It's commonly understood that",
      ],
      es: [
        "En general,",
        "En el contexto de la historia del arte,",
        "Es comúnmente entendido que",
      ],
    },
    placeholder: {
      en: [
        "Based on what I know,",
        "From my understanding,",
      ],
      es: [
        "Basado en lo que sé,",
        "Según mi comprensión,",
      ],
    },
  };

  const availablePhrases = phrases[provenance][language];
  return availablePhrases[Math.floor(Math.random() * availablePhrases.length)];
}

/**
 * Check if we should add an authoritative phrase (probabilistic)
 */
export function shouldAddAuthoritativePhrase(
  provenance: "museum-verified" | "web-sourced" | "general-context" | "placeholder"
): boolean {
  // Higher probability for museum-verified (more authoritative)
  const probabilities: Record<
    "museum-verified" | "web-sourced" | "general-context" | "placeholder",
    number
  > = {
    "museum-verified": 0.4, // 40% chance
    "web-sourced": 0.25, // 25% chance
    "general-context": 0.15, // 15% chance
    placeholder: 0.1, // 10% chance
  };

  return Math.random() < probabilities[provenance];
}
