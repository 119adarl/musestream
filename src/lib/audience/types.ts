/**
 * Audience Types and Profiles
 * Defines visitor audience types and their characteristics for personalized content
 */

import type { Language, FullLanguageRecord } from "../i18n/languages";
import { langRecord, getLocalizedTemplate } from "../i18n/languages";

/**
 * Primary audience types
 */
export type AudienceType = 
  | "family"      // Family with children
  | "expert"      // Scholar, art historian, enthusiast
  | "casual"      // General visitor, tourist
  | "group"       // Multilingual or tour group
  | "student"     // Student or educational group
  | "accessible"; // Visitor needing accessibility accommodations

/**
 * Age range for children (when applicable)
 */
export type ChildAgeRange = "toddler" | "young" | "tween" | "teen";

/**
 * Expert specialization areas
 */
export type ExpertArea = 
  | "art-history"
  | "archaeology"
  | "conservation"
  | "cultural-studies"
  | "architecture"
  | "general";

/**
 * Audience profile with detailed characteristics
 */
export interface AudienceProfile {
  type: AudienceType;
  
  /** Display name for the audience type */
  displayName: FullLanguageRecord<string>;
  
  /** Short description */
  description: FullLanguageRecord<string>;
  
  /** Icon name (for UI) */
  icon: string;
  
  /** Content characteristics */
  content: {
    /** Complexity level (1-5, 1=simplest) */
    complexity: number;
    /** Include source references */
    includeReferences: boolean;
    /** Include dates and technical details */
    includeTechnicalDetails: boolean;
    /** Include interactive questions */
    includeQuestions: boolean;
    /** Include fun facts and stories */
    includeFunFacts: boolean;
    /** Include hands-on suggestions */
    includeInteractive: boolean;
    /** Segment length preference (short, medium, long) */
    segmentLength: "short" | "medium" | "long";
  };
  
  /** Tone characteristics */
  tone: {
    /** Formality (1-5, 1=casual, 5=formal) */
    formality: number;
    /** Energy level (1-5, 1=calm, 5=enthusiastic) */
    energy: number;
    /** Use playful language */
    playful: boolean;
    /** Use storytelling approach */
    storytelling: boolean;
    /** Use academic language */
    academic: boolean;
  };
  
  /** Pacing preferences */
  pacing: {
    /** Speaking rate (slow, normal, fast) */
    rate: "slow" | "normal" | "fast";
    /** Pause frequency */
    pauseFrequency: "frequent" | "moderate" | "minimal";
    /** Time at each stop multiplier */
    stopTimeMultiplier: number;
  };
}

/**
 * Family-specific options
 */
export interface FamilyOptions {
  childAgeRanges: ChildAgeRange[];
  hasStroller: boolean;
  seekingEducational: boolean;
}

/**
 * Expert-specific options
 */
export interface ExpertOptions {
  specialization: ExpertArea;
  academicBackground: boolean;
  interestedInProvenance: boolean;
  interestedInTechnique: boolean;
}

/**
 * Group-specific options
 */
export interface GroupOptions {
  groupSize: number;
  languages: Language[];
  hasGuide: boolean;
}

/**
 * Extended audience configuration
 */
export interface AudienceConfig {
  type: AudienceType;
  familyOptions?: FamilyOptions;
  expertOptions?: ExpertOptions;
  groupOptions?: GroupOptions;
}

/**
 * Predefined audience profiles
 */
export const AUDIENCE_PROFILES: Record<AudienceType, AudienceProfile> = {
  family: {
    type: "family",
    displayName: langRecord({
      en: "Family with Kids",
      es: "Familia con Niños",
      he: "משפחה עם ילדים",
    }),
    description: langRecord({
      en: "Interactive, engaging content for all ages",
      es: "Contenido interactivo y atractivo para todas las edades",
      he: "תוכן אינטראקטיבי ומעניין לכל הגילאים",
    }),
    icon: "Users",
    content: {
      complexity: 2,
      includeReferences: false,
      includeTechnicalDetails: false,
      includeQuestions: true,
      includeFunFacts: true,
      includeInteractive: true,
      segmentLength: "short",
    },
    tone: {
      formality: 1,
      energy: 4,
      playful: true,
      storytelling: true,
      academic: false,
    },
    pacing: {
      rate: "normal",
      pauseFrequency: "frequent",
      stopTimeMultiplier: 0.8,
    },
  },
  
  expert: {
    type: "expert",
    displayName: langRecord({
      en: "Art Enthusiast / Scholar",
      es: "Entusiasta del Arte / Académico",
      he: "חובב אמנות / חוקר",
    }),
    description: langRecord({
      en: "In-depth analysis with scholarly context",
      es: "Análisis profundo con contexto académico",
      he: "ניתוח מעמיק עם הקשר אקדמי",
    }),
    icon: "GraduationCap",
    content: {
      complexity: 5,
      includeReferences: true,
      includeTechnicalDetails: true,
      includeQuestions: false,
      includeFunFacts: false,
      includeInteractive: false,
      segmentLength: "long",
    },
    tone: {
      formality: 4,
      energy: 2,
      playful: false,
      storytelling: false,
      academic: true,
    },
    pacing: {
      rate: "slow",
      pauseFrequency: "minimal",
      stopTimeMultiplier: 1.5,
    },
  },
  
  casual: {
    type: "casual",
    displayName: langRecord({
      en: "Casual Visitor",
      es: "Visitante Casual",
      he: "מבקר כללי",
    }),
    description: langRecord({
      en: "Relaxed tour with highlights and stories",
      es: "Tour relajado con destacados e historias",
      he: "סיור נינוח עם נקודות עניין וסיפורים",
    }),
    icon: "Smile",
    content: {
      complexity: 3,
      includeReferences: false,
      includeTechnicalDetails: false,
      includeQuestions: true,
      includeFunFacts: true,
      includeInteractive: false,
      segmentLength: "medium",
    },
    tone: {
      formality: 2,
      energy: 3,
      playful: false,
      storytelling: true,
      academic: false,
    },
    pacing: {
      rate: "normal",
      pauseFrequency: "moderate",
      stopTimeMultiplier: 1.0,
    },
  },
  
  group: {
    type: "group",
    displayName: langRecord({
      en: "Group / Multilingual",
      es: "Grupo / Multilingüe",
      he: "קבוצה / רב-לשוני",
    }),
    description: langRecord({
      en: "Clear, inclusive content for diverse groups",
      es: "Contenido claro e inclusivo para grupos diversos",
      he: "תוכן ברור ומכיל לקבוצות מגוונות",
    }),
    icon: "Globe",
    content: {
      complexity: 2,
      includeReferences: false,
      includeTechnicalDetails: false,
      includeQuestions: true,
      includeFunFacts: true,
      includeInteractive: true,
      segmentLength: "medium",
    },
    tone: {
      formality: 2,
      energy: 3,
      playful: false,
      storytelling: true,
      academic: false,
    },
    pacing: {
      rate: "slow",
      pauseFrequency: "frequent",
      stopTimeMultiplier: 1.2,
    },
  },
  
  student: {
    type: "student",
    displayName: langRecord({
      en: "Student / Educational",
      es: "Estudiante / Educativo",
      he: "תלמיד / חינוכי",
    }),
    description: langRecord({
      en: "Educational focus with learning activities",
      es: "Enfoque educativo con actividades de aprendizaje",
      he: "דגש חינוכי עם פעילויות למידה",
    }),
    icon: "BookOpen",
    content: {
      complexity: 3,
      includeReferences: true,
      includeTechnicalDetails: true,
      includeQuestions: true,
      includeFunFacts: true,
      includeInteractive: true,
      segmentLength: "medium",
    },
    tone: {
      formality: 2,
      energy: 3,
      playful: true,
      storytelling: true,
      academic: true,
    },
    pacing: {
      rate: "normal",
      pauseFrequency: "moderate",
      stopTimeMultiplier: 1.3,
    },
  },
  
  accessible: {
    type: "accessible",
    displayName: langRecord({
      en: "Sensory-First Tour",
      es: "Tour Sensorial",
      he: "סיור חושי",
    }),
    description: langRecord({
      en: "Rich descriptions of shape, texture, material, and scale. Clear step-by-step navigation. No vision required.",
      es: "Descripciones ricas de forma, textura, material y escala. Navegación paso a paso. No se requiere visión.",
      he: "תיאורים עשירים של צורה, מרקם, חומר וגודל. ניווט צעד אחר צעד. לא נדרשת ראייה.",
    }),
    icon: "Accessibility",
    content: {
      complexity: 3,
      includeReferences: false,
      includeTechnicalDetails: false,
      includeQuestions: true,     // "Can you picture that?" check-ins
      includeFunFacts: true,
      includeInteractive: false,  // no visual interactive elements
      segmentLength: "short",     // shorter segments for mental image construction
    },
    tone: {
      formality: 2,
      energy: 2,
      playful: false,
      storytelling: true,         // story-first, not fact-first
      academic: false,            // never academic
    },
    pacing: {
      rate: "slow",               // slower than standard — visitor builds mental images
      pauseFrequency: "frequent", // frequent pauses between description phases
      stopTimeMultiplier: 1.8,    // 80% more time per stop for rich descriptions
    },
  },
};

/**
 * Get audience profile by type
 */
export function getAudienceProfile(type: AudienceType): AudienceProfile {
  return AUDIENCE_PROFILES[type];
}

/**
 * Get display name for audience type
 */
export function getAudienceDisplayName(type: AudienceType, language: Language): string {
  return AUDIENCE_PROFILES[type].displayName[language];
}

/**
 * Get all audience types for selection UI
 */
export function getAllAudienceTypes(): AudienceType[] {
  return Object.keys(AUDIENCE_PROFILES) as AudienceType[];
}
