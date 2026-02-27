/**
 * =============================================================================
 * TRUST UX COPY — Visitor-facing labels, explanations, and descriptions
 * =============================================================================
 *
 * All copy is designed to:
 *   1. INCREASE TRUST without overwhelming casual visitors
 *   2. Use PROGRESSIVE DISCLOSURE (simple label → short explanation → full detail)
 *   3. Avoid jargon — write as if explaining to a smart friend
 *   4. Be HONEST about limitations without being apologetic
 *   5. Support multiple languages (en, es, he, fr)
 *
 * THREE LAYERS OF DISCLOSURE:
 *
 *   Layer 1  BADGE        1-2 words visible inline (e.g., "Verified")
 *   Layer 2  TOOLTIP      1 sentence on hover/tap (e.g., "Verified by the Met's curatorial team")
 *   Layer 3  PANEL        Full "Why trust this?" panel with source list, freshness, review status
 *
 * =============================================================================
 */

import type { Language, FullLanguageRecord } from "../i18n/languages";
import { langRecord } from "../i18n/languages";
import type { TrustLevel, CuratorReviewStatus } from "./trust-types";

// =============================================================================
// TYPES
// =============================================================================

export type TrustLanguage = Language;

export interface TrustCopySet {
  /** Panel title */
  panelTitle: string;
  /** Panel subtitle */
  panelSubtitle: string;

  /** Trust level labels */
  trustLevels: Record<TrustLevel, {
    badge: string;
    tooltip: string;
    description: string;
    color: "emerald" | "blue" | "sky" | "amber" | "gray";
  }>;

  /** Curator review labels */
  curatorStatus: Record<CuratorReviewStatus, {
    badge: string;
    tooltip: string;
  }>;

  /** Freshness labels */
  freshness: {
    fresh: string;
    recent: string;
    aging: string;
    stale: string;
    lastChecked: string;
  };

  /** Section headers in the trust panel */
  sections: {
    sources: string;
    confidence: string;
    freshness: string;
    curatorReview: string;
    whatThisMeans: string;
    howWeWork: string;
  };

  /** "How we work" explainer text (shown at bottom of panel) */
  howWeWork: string[];

  /** Confidence meter labels */
  confidenceMeter: {
    label: string;
    high: string;
    medium: string;
    low: string;
  };

  /** Generic labels */
  close: string;
  learnMore: string;
  reportIssue: string;
  viewSources: string;
  noSourcesAvailable: string;
  accessedOn: string;
}

// =============================================================================
// ENGLISH
// =============================================================================

const EN: TrustCopySet = {
  panelTitle: "Why trust this narration?",
  panelSubtitle: "We believe transparency builds trust. Here's how we know what we're telling you.",

  trustLevels: {
    verified: {
      badge: "Verified",
      tooltip: "Confirmed by multiple authoritative sources and curator-approved",
      description: "This information has been verified by the museum's own records and reviewed by their curatorial team. You can rely on it.",
      color: "emerald",
    },
    high: {
      badge: "Well-sourced",
      tooltip: "Based on authoritative museum or scholarly sources",
      description: "This comes from reliable sources like museum records, academic publications, or exhibition catalogs. It hasn't been individually curator-reviewed yet, but the sources are strong.",
      color: "blue",
    },
    standard: {
      badge: "Sourced",
      tooltip: "Drawn from published references",
      description: "This is based on published references and reputable sources. It's likely accurate, but hasn't been verified by the museum's curators yet.",
      color: "sky",
    },
    provisional: {
      badge: "Provisional",
      tooltip: "Based on limited sources — verification in progress",
      description: "We have some source support for this, but it needs additional verification. We've used careful language to reflect this uncertainty.",
      color: "amber",
    },
    low: {
      badge: "Interpretive",
      tooltip: "AI-generated interpretation — treat as context, not fact",
      description: "This is our AI's interpretation based on art historical patterns. It's meant to add context and spark curiosity, not state definitive facts. If accuracy matters to you here, we'd suggest checking with museum staff.",
      color: "gray",
    },
  },

  curatorStatus: {
    approved: {
      badge: "Curator-approved",
      tooltip: "A museum curator has reviewed and confirmed this information",
    },
    pending_review: {
      badge: "Review pending",
      tooltip: "Submitted for curator review — awaiting confirmation",
    },
    unreviewed: {
      badge: "Not yet reviewed",
      tooltip: "This hasn't been reviewed by a curator yet",
    },
    flagged: {
      badge: "Under revision",
      tooltip: "A curator has flagged this for correction",
    },
    rejected: {
      badge: "Being corrected",
      tooltip: "This is being revised based on curator feedback",
    },
  },

  freshness: {
    fresh: "Recently verified",
    recent: "Verified this quarter",
    aging: "Verified over 6 months ago",
    stale: "May need a refresh",
    lastChecked: "Last checked",
  },

  sections: {
    sources: "Sources",
    confidence: "How confident are we?",
    freshness: "How recent is this?",
    curatorReview: "Curator review",
    whatThisMeans: "What this means",
    howWeWork: "How we build these tours",
  },

  howWeWork: [
    "Every narration starts with the museum's own collection data — titles, dates, artists, and gallery locations come directly from their records.",
    "Our AI adds art historical context from academic sources, then weaves it into a story that's engaging to listen to.",
    "Before you hear it, every tour runs through automated quality checks for factual accuracy, narrative quality, and accessibility.",
    "For partner museums, curators review and approve the content. You'll see a \"Curator-approved\" badge when they have.",
    "If you spot something that seems wrong, the report button sends your feedback directly to our content team. We take every report seriously.",
  ],

  confidenceMeter: {
    label: "Confidence",
    high: "High",
    medium: "Medium",
    low: "Low",
  },

  close: "Close",
  learnMore: "Learn more",
  reportIssue: "Report an issue",
  viewSources: "View sources",
  noSourcesAvailable: "No specific sources listed for this claim.",
  accessedOn: "Accessed",
};

// =============================================================================
// SPANISH
// =============================================================================

const ES: TrustCopySet = {
  panelTitle: "Por que confiar en esta narracion?",
  panelSubtitle: "Creemos que la transparencia genera confianza. Asi es como sabemos lo que te contamos.",

  trustLevels: {
    verified: {
      badge: "Verificado",
      tooltip: "Confirmado por multiples fuentes autorizadas y aprobado por curador",
      description: "Esta informacion ha sido verificada por los registros del museo y revisada por su equipo curatorial.",
      color: "emerald",
    },
    high: {
      badge: "Bien documentado",
      tooltip: "Basado en fuentes autorizadas del museo o academicas",
      description: "Proviene de fuentes confiables como registros del museo o publicaciones academicas.",
      color: "blue",
    },
    standard: {
      badge: "Documentado",
      tooltip: "Basado en referencias publicadas",
      description: "Se basa en referencias publicadas y fuentes acreditadas.",
      color: "sky",
    },
    provisional: {
      badge: "Provisional",
      tooltip: "Fuentes limitadas — verificacion en curso",
      description: "Tenemos algo de respaldo, pero necesita verificacion adicional.",
      color: "amber",
    },
    low: {
      badge: "Interpretativo",
      tooltip: "Interpretacion generada por IA — tratar como contexto",
      description: "Esta es la interpretacion de nuestra IA basada en patrones historicos del arte.",
      color: "gray",
    },
  },

  curatorStatus: {
    approved: { badge: "Aprobado por curador", tooltip: "Un curador del museo ha revisado y confirmado esta informacion" },
    pending_review: { badge: "Revision pendiente", tooltip: "Enviado para revision curatorial" },
    unreviewed: { badge: "Sin revisar", tooltip: "Aun no ha sido revisado por un curador" },
    flagged: { badge: "En revision", tooltip: "Un curador ha marcado esto para correccion" },
    rejected: { badge: "En correccion", tooltip: "Se esta revisando basado en comentarios del curador" },
  },

  freshness: {
    fresh: "Verificado recientemente",
    recent: "Verificado este trimestre",
    aging: "Verificado hace mas de 6 meses",
    stale: "Puede necesitar actualizacion",
    lastChecked: "Ultima verificacion",
  },

  sections: {
    sources: "Fuentes",
    confidence: "Que tan seguros estamos?",
    freshness: "Que tan reciente es esto?",
    curatorReview: "Revision curatorial",
    whatThisMeans: "Que significa esto",
    howWeWork: "Como creamos estos recorridos",
  },

  howWeWork: [
    "Cada narracion comienza con los datos de la coleccion del museo.",
    "Nuestra IA anade contexto historico de fuentes academicas.",
    "Antes de que lo escuches, cada recorrido pasa por verificaciones de calidad.",
    "Para museos asociados, los curadores revisan y aprueban el contenido.",
    "Si detectas algo incorrecto, el boton de reporte envia tus comentarios a nuestro equipo.",
  ],

  confidenceMeter: { label: "Confianza", high: "Alta", medium: "Media", low: "Baja" },

  close: "Cerrar",
  learnMore: "Mas informacion",
  reportIssue: "Reportar un problema",
  viewSources: "Ver fuentes",
  noSourcesAvailable: "No hay fuentes especificas listadas para esta afirmacion.",
  accessedOn: "Consultado",
};

// =============================================================================
// HEBREW
// =============================================================================

const HE: TrustCopySet = {
  panelTitle: "\u05DC\u05DE\u05D4 \u05DC\u05E1\u05DE\u05D5\u05DA \u05E2\u05DC \u05D4\u05E1\u05D9\u05E4\u05D5\u05E8 \u05D4\u05D6\u05D4?",
  panelSubtitle: "\u05D0\u05E0\u05D7\u05E0\u05D5 \u05DE\u05D0\u05DE\u05D9\u05E0\u05D9\u05DD \u05E9\u05E9\u05E7\u05D9\u05E4\u05D5\u05EA \u05D1\u05D5\u05E0\u05D4 \u05D0\u05DE\u05D5\u05DF. \u05D4\u05E0\u05D4 \u05D0\u05D9\u05DA \u05D0\u05E0\u05D7\u05E0\u05D5 \u05D9\u05D5\u05D3\u05E2\u05D9\u05DD \u05DE\u05D4 \u05E9\u05D0\u05E0\u05D7\u05E0\u05D5 \u05DE\u05E1\u05E4\u05E8\u05D9\u05DD.",

  trustLevels: {
    verified: { badge: "\u05DE\u05D0\u05D5\u05DE\u05EA", tooltip: "\u05D0\u05D5\u05E9\u05E8 \u05E2\u05DC \u05D9\u05D3\u05D9 \u05DE\u05E7\u05D5\u05E8\u05D5\u05EA \u05E1\u05DE\u05DB\u05D5\u05EA\u05D9\u05D9\u05DD \u05D5\u05D0\u05D5\u05E9\u05E8 \u05E2\u05DC \u05D9\u05D3\u05D9 \u05D0\u05D5\u05E6\u05E8", description: "\u05DE\u05D9\u05D3\u05E2 \u05D6\u05D4 \u05D0\u05D5\u05DE\u05EA \u05E2\u05DC \u05D9\u05D3\u05D9 \u05E8\u05E9\u05D5\u05DE\u05D5\u05EA \u05D4\u05DE\u05D5\u05D6\u05D9\u05D0\u05D5\u05DF \u05D5\u05E0\u05D1\u05D3\u05E7 \u05E2\u05DC \u05D9\u05D3\u05D9 \u05E6\u05D5\u05D5\u05EA \u05D4\u05D0\u05D5\u05E6\u05E8\u05D9\u05DD.", color: "emerald" },
    high: { badge: "\u05DE\u05EA\u05D5\u05E2\u05D3 \u05D4\u05D9\u05D8\u05D1", tooltip: "\u05DE\u05D1\u05D5\u05E1\u05E1 \u05E2\u05DC \u05DE\u05E7\u05D5\u05E8\u05D5\u05EA \u05E1\u05DE\u05DB\u05D5\u05EA\u05D9\u05D9\u05DD", description: "\u05DE\u05D2\u05D9\u05E2 \u05DE\u05DE\u05E7\u05D5\u05E8\u05D5\u05EA \u05D0\u05DE\u05D9\u05E0\u05D9\u05DD \u05DB\u05DE\u05D5 \u05E8\u05E9\u05D5\u05DE\u05D5\u05EA \u05DE\u05D5\u05D6\u05D9\u05D0\u05D5\u05DF \u05D0\u05D5 \u05E4\u05E8\u05E1\u05D5\u05DE\u05D9\u05DD \u05D0\u05E7\u05D3\u05DE\u05D9\u05D9\u05DD.", color: "blue" },
    standard: { badge: "\u05DE\u05EA\u05D5\u05E2\u05D3", tooltip: "\u05DE\u05D1\u05D5\u05E1\u05E1 \u05E2\u05DC \u05D4\u05E4\u05E0\u05D9\u05D5\u05EA \u05DE\u05E4\u05D5\u05E8\u05E1\u05DE\u05D5\u05EA", description: "\u05DE\u05D1\u05D5\u05E1\u05E1 \u05E2\u05DC \u05D4\u05E4\u05E0\u05D9\u05D5\u05EA \u05D5\u05DE\u05E7\u05D5\u05E8\u05D5\u05EA \u05DE\u05D5\u05DB\u05E8\u05D9\u05DD.", color: "sky" },
    provisional: { badge: "\u05D6\u05DE\u05E0\u05D9", tooltip: "\u05DE\u05E7\u05D5\u05E8\u05D5\u05EA \u05DE\u05D5\u05D2\u05D1\u05DC\u05D9\u05DD \u2014 \u05D0\u05D9\u05DE\u05D5\u05EA \u05D1\u05EA\u05D4\u05DC\u05D9\u05DA", description: "\u05D9\u05E9 \u05DC\u05E0\u05D5 \u05E7\u05E6\u05EA \u05EA\u05DE\u05D9\u05DB\u05D4, \u05D0\u05D1\u05DC \u05E0\u05D3\u05E8\u05E9 \u05D0\u05D9\u05DE\u05D5\u05EA \u05E0\u05D5\u05E1\u05E3.", color: "amber" },
    low: { badge: "\u05E4\u05E8\u05E9\u05E0\u05D9", tooltip: "\u05E4\u05E8\u05E9\u05E0\u05D5\u05EA \u05E9\u05E0\u05D5\u05E6\u05E8\u05D4 \u05E2\u05DC \u05D9\u05D3\u05D9 AI", description: "\u05D6\u05D5\u05D4\u05D9 \u05E4\u05E8\u05E9\u05E0\u05D5\u05EA \u05E9\u05DC \u05D4-AI \u05E9\u05DC\u05E0\u05D5 \u05D4\u05DE\u05D1\u05D5\u05E1\u05E1\u05EA \u05E2\u05DC \u05D3\u05E4\u05D5\u05E1\u05D9\u05DD \u05D4\u05D9\u05E1\u05D8\u05D5\u05E8\u05D9\u05D9\u05DD.", color: "gray" },
  },

  curatorStatus: {
    approved: { badge: "\u05D0\u05D5\u05E9\u05E8 \u05E2\u05DC \u05D9\u05D3\u05D9 \u05D0\u05D5\u05E6\u05E8", tooltip: "\u05D0\u05D5\u05E6\u05E8 \u05DE\u05D5\u05D6\u05D9\u05D0\u05D5\u05DF \u05D1\u05D3\u05E7 \u05D5\u05D0\u05D9\u05E9\u05E8 \u05DE\u05D9\u05D3\u05E2 \u05D6\u05D4" },
    pending_review: { badge: "\u05DE\u05DE\u05EA\u05D9\u05DF \u05DC\u05D1\u05D3\u05D9\u05E7\u05D4", tooltip: "\u05E0\u05E9\u05DC\u05D7 \u05DC\u05D1\u05D3\u05D9\u05E7\u05EA \u05D0\u05D5\u05E6\u05E8" },
    unreviewed: { badge: "\u05DC\u05D0 \u05E0\u05D1\u05D3\u05E7", tooltip: "\u05E2\u05D3\u05D9\u05D9\u05DF \u05DC\u05D0 \u05E0\u05D1\u05D3\u05E7 \u05E2\u05DC \u05D9\u05D3\u05D9 \u05D0\u05D5\u05E6\u05E8" },
    flagged: { badge: "\u05D1\u05EA\u05D9\u05E7\u05D5\u05DF", tooltip: "\u05D0\u05D5\u05E6\u05E8 \u05E1\u05D9\u05DE\u05DF \u05D6\u05D0\u05EA \u05DC\u05EA\u05D9\u05E7\u05D5\u05DF" },
    rejected: { badge: "\u05D1\u05EA\u05D9\u05E7\u05D5\u05DF", tooltip: "\u05E0\u05DE\u05E6\u05D0 \u05D1\u05EA\u05D9\u05E7\u05D5\u05DF \u05E2\u05DC \u05E4\u05D9 \u05DE\u05E9\u05D5\u05D1 \u05D0\u05D5\u05E6\u05E8" },
  },

  freshness: {
    fresh: "\u05D0\u05D5\u05DE\u05EA \u05DC\u05D0\u05D7\u05E8\u05D5\u05E0\u05D4",
    recent: "\u05D0\u05D5\u05DE\u05EA \u05D1\u05E8\u05D1\u05E2\u05D5\u05DF \u05D4\u05D0\u05D7\u05E8\u05D5\u05DF",
    aging: "\u05D0\u05D5\u05DE\u05EA \u05DC\u05E4\u05E0\u05D9 \u05D9\u05D5\u05EA\u05E8 \u05DE-6 \u05D7\u05D5\u05D3\u05E9\u05D9\u05DD",
    stale: "\u05D9\u05D9\u05EA\u05DB\u05DF \u05E9\u05E6\u05E8\u05D9\u05DA \u05E8\u05E2\u05E0\u05D5\u05DF",
    lastChecked: "\u05E0\u05D1\u05D3\u05E7 \u05DC\u05D0\u05D7\u05E8\u05D5\u05E0\u05D4",
  },

  sections: {
    sources: "\u05DE\u05E7\u05D5\u05E8\u05D5\u05EA",
    confidence: "\u05DB\u05DE\u05D4 \u05D0\u05E0\u05D7\u05E0\u05D5 \u05D1\u05D8\u05D5\u05D7\u05D9\u05DD?",
    freshness: "\u05DB\u05DE\u05D4 \u05D6\u05D4 \u05E2\u05D3\u05DB\u05E0\u05D9?",
    curatorReview: "\u05D1\u05D3\u05D9\u05E7\u05EA \u05D0\u05D5\u05E6\u05E8",
    whatThisMeans: "\u05DE\u05D4 \u05D6\u05D4 \u05D0\u05D5\u05DE\u05E8",
    howWeWork: "\u05D0\u05D9\u05DA \u05D0\u05E0\u05D7\u05E0\u05D5 \u05D1\u05D5\u05E0\u05D9\u05DD \u05E1\u05D9\u05D5\u05E8\u05D9\u05DD",
  },

  howWeWork: [
    "\u05DB\u05DC \u05E1\u05D9\u05E4\u05D5\u05E8 \u05DE\u05EA\u05D7\u05D9\u05DC \u05DE\u05E0\u05EA\u05D5\u05E0\u05D9 \u05D4\u05D0\u05D5\u05E1\u05E3 \u05E9\u05DC \u05D4\u05DE\u05D5\u05D6\u05D9\u05D0\u05D5\u05DF.",
    "\u05D4-AI \u05E9\u05DC\u05E0\u05D5 \u05DE\u05D5\u05E1\u05D9\u05E3 \u05D4\u05E7\u05E9\u05E8 \u05D4\u05D9\u05E1\u05D8\u05D5\u05E8\u05D9 \u05DE\u05DE\u05E7\u05D5\u05E8\u05D5\u05EA \u05D0\u05E7\u05D3\u05DE\u05D9\u05D9\u05DD.",
    "\u05DC\u05E4\u05E0\u05D9 \u05E9\u05EA\u05E9\u05DE\u05E2, \u05DB\u05DC \u05E1\u05D9\u05D5\u05E8 \u05E2\u05D5\u05D1\u05E8 \u05D1\u05D3\u05D9\u05E7\u05D5\u05EA \u05D0\u05D9\u05DB\u05D5\u05EA \u05D0\u05D5\u05D8\u05D5\u05DE\u05D8\u05D9\u05D5\u05EA.",
    "\u05DC\u05DE\u05D5\u05D6\u05D9\u05D0\u05D5\u05E0\u05D9\u05DD \u05E9\u05D5\u05EA\u05E4\u05D9\u05DD, \u05D0\u05D5\u05E6\u05E8\u05D9\u05DD \u05D1\u05D5\u05D3\u05E7\u05D9\u05DD \u05D5\u05DE\u05D0\u05E9\u05E8\u05D9\u05DD \u05D0\u05EA \u05D4\u05EA\u05D5\u05DB\u05DF.",
    "\u05D0\u05DD \u05DE\u05E9\u05D4\u05D5 \u05E0\u05E8\u05D0\u05D4 \u05E9\u05D2\u05D5\u05D9, \u05DB\u05E4\u05EA\u05D5\u05E8 \u05D4\u05D3\u05D9\u05D5\u05D5\u05D7 \u05E9\u05D5\u05DC\u05D7 \u05D0\u05EA \u05D4\u05DE\u05E9\u05D5\u05D1 \u05D9\u05E9\u05D9\u05E8\u05D5\u05EA \u05DC\u05E6\u05D5\u05D5\u05EA \u05E9\u05DC\u05E0\u05D5.",
  ],

  confidenceMeter: { label: "\u05E8\u05DE\u05EA \u05D1\u05D9\u05D8\u05D7\u05D5\u05DF", high: "\u05D2\u05D1\u05D5\u05D4\u05D4", medium: "\u05D1\u05D9\u05E0\u05D5\u05E0\u05D9\u05EA", low: "\u05E0\u05DE\u05D5\u05DB\u05D4" },

  close: "\u05E1\u05D2\u05D5\u05E8",
  learnMore: "\u05DC\u05DE\u05D3 \u05E2\u05D5\u05D3",
  reportIssue: "\u05D3\u05D5\u05D5\u05D7 \u05E2\u05DC \u05D1\u05E2\u05D9\u05D4",
  viewSources: "\u05E6\u05E4\u05D4 \u05D1\u05DE\u05E7\u05D5\u05E8\u05D5\u05EA",
  noSourcesAvailable: "\u05D0\u05D9\u05DF \u05DE\u05E7\u05D5\u05E8\u05D5\u05EA \u05E1\u05E4\u05E6\u05D9\u05E4\u05D9\u05D9\u05DD \u05DC\u05D8\u05E2\u05E0\u05D4 \u05D6\u05D5.",
  accessedOn: "\u05E0\u05E6\u05E4\u05D4",
};

// =============================================================================
// FRENCH
// =============================================================================

const FR: TrustCopySet = {
  panelTitle: "Pourquoi faire confiance a cette narration ?",
  panelSubtitle: "Nous croyons que la transparence construit la confiance. Voici comment nous savons ce que nous vous racontons.",

  trustLevels: {
    verified: { badge: "Verifie", tooltip: "Confirme par plusieurs sources autorisees et approuve par un conservateur", description: "Cette information a ete verifiee par les archives du musee et examinee par leur equipe de conservation.", color: "emerald" },
    high: { badge: "Bien documente", tooltip: "Base sur des sources autorisees du musee ou academiques", description: "Provient de sources fiables comme les archives du musee ou des publications academiques.", color: "blue" },
    standard: { badge: "Documente", tooltip: "Base sur des references publiees", description: "Base sur des references publiees et des sources reputees.", color: "sky" },
    provisional: { badge: "Provisoire", tooltip: "Sources limitees — verification en cours", description: "Nous avons un certain soutien de sources, mais une verification supplementaire est necessaire.", color: "amber" },
    low: { badge: "Interpretatif", tooltip: "Interpretation generee par IA — a traiter comme contexte", description: "C'est l'interpretation de notre IA basee sur des modeles d'histoire de l'art.", color: "gray" },
  },

  curatorStatus: {
    approved: { badge: "Approuve par conservateur", tooltip: "Un conservateur du musee a examine et confirme cette information" },
    pending_review: { badge: "Examen en attente", tooltip: "Soumis pour examen par un conservateur" },
    unreviewed: { badge: "Non examine", tooltip: "Pas encore examine par un conservateur" },
    flagged: { badge: "En revision", tooltip: "Un conservateur a signale ceci pour correction" },
    rejected: { badge: "En correction", tooltip: "En cours de revision suite aux commentaires du conservateur" },
  },

  freshness: {
    fresh: "Verifie recemment",
    recent: "Verifie ce trimestre",
    aging: "Verifie il y a plus de 6 mois",
    stale: "Peut necessiter une mise a jour",
    lastChecked: "Derniere verification",
  },

  sections: {
    sources: "Sources",
    confidence: "Quel est notre niveau de confiance ?",
    freshness: "A quel point est-ce recent ?",
    curatorReview: "Examen par le conservateur",
    whatThisMeans: "Ce que cela signifie",
    howWeWork: "Comment nous creons ces visites",
  },

  howWeWork: [
    "Chaque narration commence par les donnees de collection du musee.",
    "Notre IA ajoute le contexte historique de sources academiques.",
    "Avant que vous l'entendiez, chaque visite passe des controles de qualite automatises.",
    "Pour les musees partenaires, les conservateurs examinent et approuvent le contenu.",
    "Si vous repez une erreur, le bouton de signalement envoie votre retour a notre equipe.",
  ],

  confidenceMeter: { label: "Confiance", high: "Haute", medium: "Moyenne", low: "Basse" },

  close: "Fermer",
  learnMore: "En savoir plus",
  reportIssue: "Signaler un probleme",
  viewSources: "Voir les sources",
  noSourcesAvailable: "Aucune source specifique listee pour cette affirmation.",
  accessedOn: "Consulte",
};

// =============================================================================
// COPY REGISTRY
// =============================================================================

export const TRUST_COPY: FullLanguageRecord<TrustCopySet> = langRecord({
  en: EN,
  es: ES,
  he: HE,
  fr: FR,
});

/** Get copy for a language (falls back to English) */
export function getTrustCopy(language: string): TrustCopySet {
  return TRUST_COPY[language as TrustLanguage] ?? TRUST_COPY.en;
}

/** Get the color classes for a trust level */
export function getTrustLevelColors(level: TrustLevel): {
  bg: string;
  text: string;
  border: string;
  ring: string;
  meterColor: string;
} {
  const map: Record<TrustLevel, ReturnType<typeof getTrustLevelColors>> = {
    verified: {
      bg: "bg-emerald-500/10",
      text: "text-emerald-700 dark:text-emerald-400",
      border: "border-emerald-500/30",
      ring: "ring-emerald-500/20",
      meterColor: "bg-emerald-500",
    },
    high: {
      bg: "bg-blue-500/10",
      text: "text-blue-700 dark:text-blue-400",
      border: "border-blue-500/30",
      ring: "ring-blue-500/20",
      meterColor: "bg-blue-500",
    },
    standard: {
      bg: "bg-sky-500/10",
      text: "text-sky-700 dark:text-sky-400",
      border: "border-sky-500/30",
      ring: "ring-sky-500/20",
      meterColor: "bg-sky-500",
    },
    provisional: {
      bg: "bg-amber-500/10",
      text: "text-amber-700 dark:text-amber-400",
      border: "border-amber-500/30",
      ring: "ring-amber-500/20",
      meterColor: "bg-amber-500",
    },
    low: {
      bg: "bg-gray-500/10",
      text: "text-gray-600 dark:text-gray-400",
      border: "border-gray-500/30",
      ring: "ring-gray-500/20",
      meterColor: "bg-gray-400",
    },
  };
  return map[level];
}

/** Get the freshness label for a given number of days */
export function getFreshnessLabel(daysSinceVerification: number, language: string = "en"): string {
  const copy = getTrustCopy(language);
  if (daysSinceVerification <= 30) return copy.freshness.fresh;
  if (daysSinceVerification <= 90) return copy.freshness.recent;
  if (daysSinceVerification <= 180) return copy.freshness.aging;
  return copy.freshness.stale;
}
