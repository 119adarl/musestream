/**
 * Art Connections Intelligence
 *
 * Plans cross-stop connections during tour generation so the guide
 * can explicitly draw threads between artworks. Not improvised —
 * these are deliberate pedagogical links computed at planning time.
 *
 * Connection types:
 *   - Same technique, different century
 *   - Same subject, different culture
 *   - Teacher and student (artistic lineage)
 *   - Same palette, different emotion
 *   - Same concept, different approach
 */

// =============================================================================
// TYPES
// =============================================================================

export type ConnectionType =
  | "technique"   // same technique, different era
  | "subject"     // same subject, different culture/era
  | "lineage"     // teacher-student or influence chain
  | "palette"     // similar colors, different mood
  | "concept"     // same art concept, different approach
  | "contrast"    // deliberate opposition
  | "material"    // same medium, different use
  | "theme";      // recurring thematic thread

export interface ArtConnection {
  id: string;
  type: ConnectionType;
  /** Index of the first stop in the pair */
  stopA: number;
  /** Index of the second stop in the pair */
  stopB: number;
  /** Title of stop A */
  stopATitle: string;
  /** Title of stop B */
  stopBTitle: string;
  /** The shared element that forms the connection */
  sharedElement: string;
  /** Spoken script the guide uses to draw the connection */
  spokenScript: string;
  /** When this should be spoken: at stop B or as a synthesis moment */
  deliveryPoint: "at_stop_b" | "synthesis";
}

export interface ConnectionPlanState {
  connections: ArtConnection[];
  /** Set of stop indices that participate in at least one connection */
  connectedStops: Set<number>;
}

/** Minimal stop info needed for connection detection */
export interface StopInfo {
  index: number;
  title: string;
  artist?: string;
  medium?: string;
  date?: string;
  period?: string;
  description?: string;
  concepts?: string[];
  keywords?: string[];
}

// =============================================================================
// CONNECTION DETECTION
// =============================================================================

/**
 * Detect connections between all pairs of stops.
 * Called during tour generation to pre-plan cross-stop links.
 */
export function detectConnections(stops: StopInfo[]): ConnectionPlanState {
  const connections: ArtConnection[] = [];
  const connectedStops = new Set<number>();
  let connId = 0;

  for (let i = 0; i < stops.length; i++) {
    for (let j = i + 1; j < stops.length; j++) {
      const a = stops[i];
      const b = stops[j];

      // Technique connection
      const techConn = detectTechniqueConnection(a, b);
      if (techConn) {
        connections.push(buildConnection(connId++, "technique", a, b, techConn));
        connectedStops.add(i).add(j);
      }

      // Subject connection
      const subjConn = detectSubjectConnection(a, b);
      if (subjConn) {
        connections.push(buildConnection(connId++, "subject", a, b, subjConn));
        connectedStops.add(i).add(j);
      }

      // Material connection
      const matConn = detectMaterialConnection(a, b);
      if (matConn) {
        connections.push(buildConnection(connId++, "material", a, b, matConn));
        connectedStops.add(i).add(j);
      }

      // Concept connection
      const concConn = detectConceptConnection(a, b);
      if (concConn) {
        connections.push(buildConnection(connId++, "concept", a, b, concConn));
        connectedStops.add(i).add(j);
      }

      // Contrast connection
      const contrConn = detectContrastConnection(a, b);
      if (contrConn) {
        connections.push(buildConnection(connId++, "contrast", a, b, contrConn));
        connectedStops.add(i).add(j);
      }
    }
  }

  return { connections, connectedStops };
}

// =============================================================================
// DETECTION HELPERS
// =============================================================================

const TECHNIQUE_KEYWORDS = [
  "impasto", "chiaroscuro", "sfumato", "glazing", "pointillism",
  "fresco", "woodcut", "etching", "lithograph", "watercolor",
  "collage", "encaustic", "trompe-l'oeil", "intaglio",
];

function detectTechniqueConnection(a: StopInfo, b: StopInfo): string | null {
  const aText = buildSearchText(a);
  const bText = buildSearchText(b);

  for (const tech of TECHNIQUE_KEYWORDS) {
    if (aText.includes(tech) && bText.includes(tech)) {
      return tech;
    }
  }
  return null;
}

const SUBJECT_KEYWORDS = [
  "portrait", "landscape", "still life", "madonna", "crucifixion",
  "battle", "mythology", "self-portrait", "nude", "mother and child",
  "city", "sea", "garden", "death", "love", "war",
];

function detectSubjectConnection(a: StopInfo, b: StopInfo): string | null {
  const aText = buildSearchText(a);
  const bText = buildSearchText(b);

  for (const subj of SUBJECT_KEYWORDS) {
    if (aText.includes(subj) && bText.includes(subj)) {
      return subj;
    }
  }
  return null;
}

function detectMaterialConnection(a: StopInfo, b: StopInfo): string | null {
  if (!a.medium || !b.medium) return null;
  const aMed = a.medium.toLowerCase();
  const bMed = b.medium.toLowerCase();

  const materials = ["oil", "marble", "bronze", "watercolor", "pastel", "ink", "terracotta", "wood"];
  for (const mat of materials) {
    if (aMed.includes(mat) && bMed.includes(mat)) {
      return mat;
    }
  }
  return null;
}

function detectConceptConnection(a: StopInfo, b: StopInfo): string | null {
  if (!a.concepts || !b.concepts) return null;
  const shared = a.concepts.filter((c) => b.concepts!.includes(c));
  return shared.length > 0 ? shared[0] : null;
}

function detectContrastConnection(a: StopInfo, b: StopInfo): string | null {
  const contrasts: Array<[string, string, string]> = [
    ["abstract", "realistic", "abstraction vs. realism"],
    ["monumental", "miniature", "scale"],
    ["sacred", "secular", "purpose"],
    ["ancient", "modern", "time"],
    ["dark", "bright", "light treatment"],
    ["formal", "informal", "approach"],
  ];

  const aText = buildSearchText(a);
  const bText = buildSearchText(b);

  for (const [kwA, kwB, label] of contrasts) {
    if (
      (aText.includes(kwA) && bText.includes(kwB)) ||
      (aText.includes(kwB) && bText.includes(kwA))
    ) {
      return label;
    }
  }
  return null;
}

function buildSearchText(stop: StopInfo): string {
  return [
    stop.title,
    stop.artist,
    stop.medium,
    stop.description,
    stop.period,
    ...(stop.keywords || []),
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
}

// =============================================================================
// CONNECTION SCRIPT GENERATION
// =============================================================================

const TECHNIQUE_SCRIPTS = [
  `We've now seen {sharedElement} used twice — first at "{stopA}" and now here at "{stopB}". Same technique, completely different result. That's what's fascinating about art.`,
  `Remember the {sharedElement} at "{stopA}"? Here it is again in "{stopB}" — but notice how differently it's used. Same tool, different hand.`,
  `Let me connect some dots. "{stopA}" and "{stopB}" both use {sharedElement}, but look how the effect changes across centuries and styles.`,
];

const SUBJECT_SCRIPTS = [
  `Here's something interesting — both "{stopA}" and "{stopB}" tackle the same subject: {sharedElement}. But the approaches couldn't be more different.`,
  `We've come full circle. "{stopA}" showed us {sharedElement} one way. Now "{stopB}" gives us a completely different perspective on the same theme.`,
  `Same subject — {sharedElement} — but two artists in different times saw it through completely different eyes. Compare "{stopA}" and "{stopB}".`,
];

const MATERIAL_SCRIPTS = [
  `Both "{stopA}" and "{stopB}" are made with {sharedElement}, but the artists pushed the material in opposite directions.`,
  `Same material — {sharedElement} — in both "{stopA}" and "{stopB}". But the results show how much an artist's vision transforms their medium.`,
];

const CONCEPT_SCRIPTS = [
  `We've been building up our understanding of {sharedElement}. First at "{stopA}", and now "{stopB}" takes it further.`,
  `The concept of {sharedElement} keeps appearing. "{stopA}" introduced it; "{stopB}" deepens it. See the thread?`,
];

const CONTRAST_SCRIPTS = [
  `"{stopA}" and "{stopB}" are deliberate opposites — {sharedElement}. Putting them in conversation reveals what each one is really doing.`,
  `Notice the contrast: "{stopA}" and "{stopB}" represent opposite ends of {sharedElement}. That tension is educational — it shows you the full range.`,
];

const SYNTHESIS_SCRIPTS = [
  `Let me connect some dots. We've now seen three different approaches to {sharedElement} — "{stopA}", "{stopB}", and more. See the thread running through the tour?`,
  `Looking back, the thread of {sharedElement} runs through several pieces today. Each artist took it somewhere different.`,
];

function buildConnection(
  id: number,
  type: ConnectionType,
  a: StopInfo,
  b: StopInfo,
  sharedElement: string,
): ArtConnection {
  let scripts: string[];
  switch (type) {
    case "technique": scripts = TECHNIQUE_SCRIPTS; break;
    case "subject": scripts = SUBJECT_SCRIPTS; break;
    case "material": scripts = MATERIAL_SCRIPTS; break;
    case "concept": scripts = CONCEPT_SCRIPTS; break;
    case "contrast": scripts = CONTRAST_SCRIPTS; break;
    default: scripts = SYNTHESIS_SCRIPTS;
  }

  const template = scripts[id % scripts.length];
  const spoken = template
    .replace(/\{stopA\}/g, a.title)
    .replace(/\{stopB\}/g, b.title)
    .replace(/\{sharedElement\}/g, sharedElement);

  return {
    id: `conn_${id}`,
    type,
    stopA: a.index,
    stopB: b.index,
    stopATitle: a.title,
    stopBTitle: b.title,
    sharedElement,
    spokenScript: spoken,
    deliveryPoint: b.index - a.index <= 3 ? "at_stop_b" : "synthesis",
  };
}

// =============================================================================
// CONNECTION RETRIEVAL
// =============================================================================

/**
 * Get all connections that should be spoken at a specific stop.
 */
export function getConnectionsAtStop(
  state: ConnectionPlanState,
  stopIndex: number,
): ArtConnection[] {
  return state.connections.filter(
    (c) => c.stopB === stopIndex && c.deliveryPoint === "at_stop_b",
  );
}

/**
 * Get synthesis connections (spoken as mid-tour summaries).
 */
export function getSynthesisConnections(
  state: ConnectionPlanState,
): ArtConnection[] {
  return state.connections.filter((c) => c.deliveryPoint === "synthesis");
}

/**
 * Generate a synthesis summary that ties multiple connections together.
 * Called every 3-4 stops to weave a coherent narrative thread.
 */
export function generateSynthesisSummary(
  state: ConnectionPlanState,
  upToStopIndex: number,
): string | null {
  const relevant = state.connections.filter(
    (c) => c.stopB <= upToStopIndex,
  );

  if (relevant.length < 2) return null;

  const themes = [...new Set(relevant.map((c) => c.sharedElement))];
  if (themes.length === 0) return null;

  const topTheme = themes[0];
  const artworks = relevant
    .filter((c) => c.sharedElement === topTheme)
    .flatMap((c) => [c.stopATitle, c.stopBTitle]);
  const unique = [...new Set(artworks)].slice(0, 3);

  return `Let me connect some dots. We've now seen ${unique.length} different approaches to ${topTheme} — ${unique.map((t) => `"${t}"`).join(", ")}. See the thread running through the tour?`;
}
