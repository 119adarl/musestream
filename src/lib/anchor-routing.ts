import type { Language } from "./i18n/languages";
import { getLocalizedTemplate } from "./i18n/languages";
/**
 * =============================================================================
 * ANCHOR-GRAPH ROUTING
 * =============================================================================
 * 
 * Simple graph-based routing between QR anchors.
 * Only works when anchor data with edges exists.
 * 
 * ALGORITHM: Dijkstra's shortest path
 * WEIGHT: Walking time in seconds
 */

// =============================================================================
// TYPES
// =============================================================================

export interface AnchorNode {
  id: string;
  code: string;
  floor: string;
  locationName: string;
  locationHint?: string;
  nearestStopSection?: string;
  pinX?: number;
  pinY?: number;
}

export interface AnchorEdge {
  id: string;
  fromAnchorId: string;
  toAnchorId: string;
  walkingTimeSeconds: number;
  distance?: number;
  direction: string;
  reverseDirection?: string;
  bidirectional: boolean;
  edgeType: "normal" | "stairs" | "elevator" | "ramp";
}

export interface RouteStep {
  anchorId: string;
  anchorCode: string;
  locationName: string;
  floor: string;
  direction: string;
  walkingTimeSeconds: number;
  cumulativeTimeSeconds: number;
  edgeType: string;
  isFirstStep: boolean;
  isLastStep: boolean;
}

export interface RoutingResult {
  success: boolean;
  route?: RouteStep[];
  totalTimeSeconds?: number;
  totalDistance?: number;
  stepCount?: number;
  error?: string;
  noRouteReason?: "no_graph" | "no_path" | "same_location" | "anchor_not_found";
}

export interface AnchorGraph {
  nodes: Map<string, AnchorNode>;
  edges: Map<string, AnchorEdge[]>; // anchorId -> outgoing edges
}

// =============================================================================
// GRAPH BUILDING
// =============================================================================

/**
 * Build a graph from anchor nodes and edges
 */
export function buildAnchorGraph(
  anchors: AnchorNode[],
  edges: AnchorEdge[]
): AnchorGraph {
  const nodes = new Map<string, AnchorNode>();
  const edgeMap = new Map<string, AnchorEdge[]>();
  
  // Add all nodes
  for (const anchor of anchors) {
    nodes.set(anchor.id, anchor);
    edgeMap.set(anchor.id, []);
  }
  
  // Add edges (including reverse for bidirectional)
  for (const edge of edges) {
    // Forward edge
    const fromEdges = edgeMap.get(edge.fromAnchorId) || [];
    fromEdges.push(edge);
    edgeMap.set(edge.fromAnchorId, fromEdges);
    
    // Reverse edge if bidirectional
    if (edge.bidirectional) {
      const reverseEdge: AnchorEdge = {
        ...edge,
        id: `${edge.id}_reverse`,
        fromAnchorId: edge.toAnchorId,
        toAnchorId: edge.fromAnchorId,
        direction: edge.reverseDirection || `Go back to ${nodes.get(edge.fromAnchorId)?.locationName || "previous location"}`,
      };
      const toEdges = edgeMap.get(edge.toAnchorId) || [];
      toEdges.push(reverseEdge);
      edgeMap.set(edge.toAnchorId, toEdges);
    }
  }
  
  return { nodes, edges: edgeMap };
}

/**
 * Check if graph has enough data for routing
 */
export function hasRoutingData(graph: AnchorGraph): boolean {
  // Need at least 2 nodes and 1 edge
  if (graph.nodes.size < 2) return false;
  
  let edgeCount = 0;
  for (const edges of graph.edges.values()) {
    edgeCount += edges.length;
  }
  
  return edgeCount >= 1;
}

// =============================================================================
// SHORTEST PATH (DIJKSTRA)
// =============================================================================

interface DijkstraNode {
  anchorId: string;
  distance: number;
  previous: string | null;
  previousEdge: AnchorEdge | null;
}

/**
 * Find shortest path between two anchors using Dijkstra's algorithm
 */
export function findShortestPath(
  graph: AnchorGraph,
  fromAnchorId: string,
  toAnchorId: string
): RoutingResult {
  // Validate inputs
  if (!graph.nodes.has(fromAnchorId)) {
    return {
      success: false,
      error: `Start anchor not found: ${fromAnchorId}`,
      noRouteReason: "anchor_not_found",
    };
  }
  
  if (!graph.nodes.has(toAnchorId)) {
    return {
      success: false,
      error: `End anchor not found: ${toAnchorId}`,
      noRouteReason: "anchor_not_found",
    };
  }
  
  if (fromAnchorId === toAnchorId) {
    return {
      success: true,
      route: [],
      totalTimeSeconds: 0,
      stepCount: 0,
      noRouteReason: "same_location",
    };
  }
  
  if (!hasRoutingData(graph)) {
    return {
      success: false,
      error: "No routing data available",
      noRouteReason: "no_graph",
    };
  }
  
  // Initialize Dijkstra
  const distances = new Map<string, DijkstraNode>();
  const unvisited = new Set<string>();
  
  for (const nodeId of graph.nodes.keys()) {
    distances.set(nodeId, {
      anchorId: nodeId,
      distance: nodeId === fromAnchorId ? 0 : Infinity,
      previous: null,
      previousEdge: null,
    });
    unvisited.add(nodeId);
  }
  
  // Main loop
  while (unvisited.size > 0) {
    // Find unvisited node with smallest distance
    let current: string | null = null;
    let minDistance = Infinity;
    
    for (const nodeId of unvisited) {
      const node = distances.get(nodeId)!;
      if (node.distance < minDistance) {
        minDistance = node.distance;
        current = nodeId;
      }
    }
    
    // No path exists
    if (current === null || minDistance === Infinity) {
      break;
    }
    
    // Found target
    if (current === toAnchorId) {
      break;
    }
    
    unvisited.delete(current);
    
    // Update neighbors
    const edges = graph.edges.get(current) || [];
    for (const edge of edges) {
      const neighbor = edge.toAnchorId;
      if (!unvisited.has(neighbor)) continue;
      
      const newDistance = distances.get(current)!.distance + edge.walkingTimeSeconds;
      const neighborNode = distances.get(neighbor)!;
      
      if (newDistance < neighborNode.distance) {
        neighborNode.distance = newDistance;
        neighborNode.previous = current;
        neighborNode.previousEdge = edge;
      }
    }
  }
  
  // Reconstruct path
  const targetNode = distances.get(toAnchorId)!;
  if (targetNode.distance === Infinity) {
    return {
      success: false,
      error: "No path found between anchors",
      noRouteReason: "no_path",
    };
  }
  
  // Build route from end to start
  const reversePath: RouteStep[] = [];
  let currentId: string | null = toAnchorId;
  let cumulativeTime = targetNode.distance;
  
  while (currentId !== null) {
    const node: DijkstraNode = distances.get(currentId)!;
    const anchor = graph.nodes.get(currentId)!;
    
    if (node.previousEdge) {
      reversePath.push({
        anchorId: currentId,
        anchorCode: anchor.code,
        locationName: anchor.locationName,
        floor: anchor.floor,
        direction: node.previousEdge.direction,
        walkingTimeSeconds: node.previousEdge.walkingTimeSeconds,
        cumulativeTimeSeconds: cumulativeTime,
        edgeType: node.previousEdge.edgeType,
        isFirstStep: false,
        isLastStep: currentId === toAnchorId,
      });
      cumulativeTime -= node.previousEdge.walkingTimeSeconds;
    }
    
    currentId = node.previous;
  }
  
  // Reverse to get path from start to end
  const route = reversePath.reverse();
  
  // Mark first step
  if (route.length > 0) {
    route[0].isFirstStep = true;
  }
  
  // Calculate total distance if available
  let totalDistance: number | undefined;
  const edgeDistances = route
    .map((step) => {
      const edges = graph.edges.get(step.anchorId) || [];
      const edge = edges.find((e) => e.direction === step.direction);
      return edge?.distance;
    })
    .filter((d): d is number => d !== undefined);
  
  if (edgeDistances.length === route.length) {
    totalDistance = edgeDistances.reduce((sum, d) => sum + d, 0);
  }
  
  return {
    success: true,
    route,
    totalTimeSeconds: targetNode.distance,
    totalDistance,
    stepCount: route.length,
  };
}

// =============================================================================
// FIND NEAREST ANCHOR TO STOP
// =============================================================================

/**
 * Find the anchor nearest to a tour stop based on sectionHint matching
 */
export function findAnchorForStop(
  graph: AnchorGraph,
  sectionHint: string
): AnchorNode | null {
  const normalizedHint = sectionHint.toLowerCase().trim();
  
  // First try exact match on nearestStopSection
  for (const anchor of graph.nodes.values()) {
    if (anchor.nearestStopSection?.toLowerCase().trim() === normalizedHint) {
      return anchor;
    }
  }
  
  // Try partial match on nearestStopSection
  for (const anchor of graph.nodes.values()) {
    if (anchor.nearestStopSection && 
        normalizedHint.includes(anchor.nearestStopSection.toLowerCase())) {
      return anchor;
    }
  }
  
  // Try match on locationName
  for (const anchor of graph.nodes.values()) {
    if (anchor.locationName.toLowerCase().includes(normalizedHint) ||
        normalizedHint.includes(anchor.locationName.toLowerCase())) {
      return anchor;
    }
  }
  
  // Try gallery number extraction
  const galleryMatch = sectionHint.match(/gallery\s*(\d+)/i);
  if (galleryMatch) {
    const galleryNum = galleryMatch[1];
    for (const anchor of graph.nodes.values()) {
      if (anchor.locationName.includes(galleryNum) ||
          anchor.nearestStopSection?.includes(galleryNum)) {
        return anchor;
      }
    }
  }
  
  return null;
}

// =============================================================================
// ROUTE TO STOP
// =============================================================================

export interface RouteToStopResult extends RoutingResult {
  fromAnchor?: AnchorNode;
  toAnchor?: AnchorNode;
  stopSectionHint?: string;
}

/**
 * Find route from current anchor to the anchor nearest to a tour stop
 */
export function findRouteToStop(
  graph: AnchorGraph,
  currentAnchorId: string,
  stopSectionHint: string
): RouteToStopResult {
  const fromAnchor = graph.nodes.get(currentAnchorId);
  if (!fromAnchor) {
    return {
      success: false,
      error: "Current anchor not found",
      noRouteReason: "anchor_not_found",
    };
  }
  
  const toAnchor = findAnchorForStop(graph, stopSectionHint);
  if (!toAnchor) {
    return {
      success: false,
      error: `No anchor found near stop: ${stopSectionHint}`,
      noRouteReason: "anchor_not_found",
      fromAnchor,
      stopSectionHint,
    };
  }
  
  const routeResult = findShortestPath(graph, currentAnchorId, toAnchor.id);
  
  return {
    ...routeResult,
    fromAnchor,
    toAnchor,
    stopSectionHint,
  };
}

// =============================================================================
// SPOKEN DIRECTIONS
// =============================================================================

/**
 * Convert route to spoken step-by-step directions
 */
export function routeToSpokenDirections(
  route: RouteStep[],
  language: Language = "en"
): string {
  if (!route || route.length === 0) {
    const messages = {
      en: "You're already at your destination.",
      es: "Ya estás en tu destino.",
      he: "אתה כבר ביעד.",
    };
    return getLocalizedTemplate(messages, language);
  }
  
  const intros = {
    en: "Here's how to get there.",
    es: "Así llegas.",
    he: "ככה מגיעים.",
  };
  
  const stepPrefixes = {
    en: ["First,", "Then,", "Next,", "After that,", "Finally,"],
    es: ["Primero,", "Luego,", "Después,", "Entonces,", "Finalmente,"],
    he: ["ראשית,", "אז,", "אחר כך,", "לאחר מכן,", "לבסוף,"],
  };
  
  const timeFormats = {
    en: (seconds: number) => seconds < 60 ? `about ${seconds} seconds` : `about ${Math.ceil(seconds / 60)} minute${seconds >= 120 ? "s" : ""}`,
    es: (seconds: number) => seconds < 60 ? `unos ${seconds} segundos` : `unos ${Math.ceil(seconds / 60)} minuto${seconds >= 120 ? "s" : ""}`,
    he: (seconds: number) => seconds < 60 ? `כ-${seconds} שניות` : `כ-${Math.ceil(seconds / 60)} דקות`,
  };
  
  const prefixes = getLocalizedTemplate(stepPrefixes, language);
  const formatTime = getLocalizedTemplate(timeFormats, language);
  
  const parts: string[] = [getLocalizedTemplate(intros, language)];
  
  route.forEach((step, index) => {
    const prefix = prefixes[Math.min(index, prefixes.length - 1)];
    const timeNote = step.walkingTimeSeconds > 30 
      ? ` (${formatTime(step.walkingTimeSeconds)})` 
      : "";
    
    parts.push(`${prefix} ${step.direction}${timeNote}.`);
  });
  
  // Add arrival note
  const lastStep = route[route.length - 1];
  const arrivals = {
    en: `You'll arrive at ${lastStep.locationName}.`,
    es: `Llegarás a ${lastStep.locationName}.`,
    he: `תגיע ל-${lastStep.locationName}.`,
  };
  parts.push(getLocalizedTemplate(arrivals, language));
  
  return parts.join(" ");
}

/**
 * Get a single direction for the current step
 */
export function getCurrentStepDirection(
  route: RouteStep[],
  stepIndex: number,
  language: Language = "en"
): string | null {
  if (!route || stepIndex >= route.length) {
    return null;
  }
  
  const step = route[stepIndex];
  const remaining = route.length - stepIndex;
  
  const remainingText = {
    en: remaining === 1 ? "Last step:" : `Step ${stepIndex + 1} of ${route.length}:`,
    es: remaining === 1 ? "Último paso:" : `Paso ${stepIndex + 1} de ${route.length}:`,
    he: remaining === 1 ? "צעד אחרון:" : `צעד ${stepIndex + 1} מתוך ${route.length}:`,
  };
  
  return `${getLocalizedTemplate(remainingText, language)} ${step.direction}`;
}

export default {
  buildAnchorGraph,
  hasRoutingData,
  findShortestPath,
  findAnchorForStop,
  findRouteToStop,
  routeToSpokenDirections,
  getCurrentStepDirection,
};
