/**
 * Museum Layouts
 * Sample floor plans and layouts for major museums
 */

import type { MuseumLayout, MuseumFloor, StopMapPosition } from "./types";

/**
 * Generate a schematic layout for any museum based on its sections
 */
export function generateSchematicLayout(
  museumId: string,
  museumName: string,
  sections: Array<{ name: string; floor?: string }>
): MuseumLayout {
  // Group sections by floor
  const floorMap = new Map<string, string[]>();
  
  for (const section of sections) {
    const floor = section.floor || "1";
    if (!floorMap.has(floor)) {
      floorMap.set(floor, []);
    }
    floorMap.get(floor)!.push(section.name);
  }
  
  // Create floors
  const floors: MuseumFloor[] = [];
  let floorIndex = 0;
  
  for (const [floorId, sectionNames] of floorMap) {
    const anchors = sectionNames.map((name, i) => ({
      id: `anchor-${floorId}-${i}`,
      name,
      position: {
        // Distribute sections evenly
        x: 15 + (i % 3) * 35,
        y: 20 + Math.floor(i / 3) * 30,
      },
      floor: floorId,
      qrCode: `${museumId}:${floorId}:${name.replace(/\s+/g, "-").toLowerCase()}`,
    }));
    
    floors.push({
      id: floorId,
      name: getFloorName(floorId),
      level: parseInt(floorId) || floorIndex,
      width: 100,
      height: 100,
      anchors,
    });
    
    floorIndex++;
  }
  
  // Sort floors by level
  floors.sort((a, b) => a.level - b.level);
  
  return {
    museumId,
    museumName,
    floors,
    defaultFloor: floors[0]?.id || "1",
  };
}

/**
 * Get human-readable floor name
 */
function getFloorName(floorId: string): string {
  const level = parseInt(floorId);
  if (isNaN(level)) return floorId;
  
  if (level === 0) return "Ground Floor";
  if (level === -1) return "Lower Level";
  if (level === -2) return "Lower Level 2";
  if (level === 1) return "First Floor";
  if (level === 2) return "Second Floor";
  if (level === 3) return "Third Floor";
  
  return `Floor ${level}`;
}

/**
 * Louvre Museum layout
 */
export const LOUVRE_LAYOUT: MuseumLayout = {
  museumId: "louvre",
  museumName: "Musée du Louvre",
  defaultFloor: "0",
  floors: [
    {
      id: "-1",
      name: "Entresol (Lower Level)",
      level: -1,
      width: 100,
      height: 100,
      anchors: [
        { id: "a1", name: "Medieval Louvre", position: { x: 50, y: 50 }, floor: "-1" },
        { id: "a2", name: "Islamic Art", position: { x: 30, y: 70 }, floor: "-1" },
      ],
    },
    {
      id: "0",
      name: "Ground Floor",
      level: 0,
      width: 100,
      height: 100,
      anchors: [
        { id: "a3", name: "Pyramid Entrance", position: { x: 50, y: 90 }, floor: "0", qrCode: "louvre:entrance" },
        { id: "a4", name: "Egyptian Antiquities", position: { x: 25, y: 40 }, floor: "0" },
        { id: "a5", name: "Greek Antiquities", position: { x: 75, y: 40 }, floor: "0" },
        { id: "a6", name: "Mesopotamia", position: { x: 50, y: 30 }, floor: "0" },
      ],
    },
    {
      id: "1",
      name: "First Floor",
      level: 1,
      width: 100,
      height: 100,
      anchors: [
        { id: "a7", name: "Italian Paintings", position: { x: 50, y: 30 }, floor: "1" },
        { id: "a8", name: "Mona Lisa Room", position: { x: 50, y: 50 }, floor: "1", qrCode: "louvre:mona-lisa" },
        { id: "a9", name: "French Paintings", position: { x: 25, y: 50 }, floor: "1" },
        { id: "a10", name: "Spanish Paintings", position: { x: 75, y: 50 }, floor: "1" },
        { id: "a11", name: "Crown Jewels", position: { x: 50, y: 70 }, floor: "1" },
      ],
    },
    {
      id: "2",
      name: "Second Floor",
      level: 2,
      width: 100,
      height: 100,
      anchors: [
        { id: "a12", name: "Northern European Paintings", position: { x: 40, y: 40 }, floor: "2" },
        { id: "a13", name: "Prints and Drawings", position: { x: 60, y: 40 }, floor: "2" },
      ],
    },
  ],
};

/**
 * Metropolitan Museum layout
 */
export const MET_LAYOUT: MuseumLayout = {
  museumId: "met",
  museumName: "The Metropolitan Museum of Art",
  defaultFloor: "1",
  floors: [
    {
      id: "1",
      name: "First Floor",
      level: 1,
      width: 100,
      height: 100,
      anchors: [
        { id: "m1", name: "Great Hall", position: { x: 50, y: 85 }, floor: "1", qrCode: "met:great-hall" },
        { id: "m2", name: "Egyptian Art", position: { x: 15, y: 50 }, floor: "1" },
        { id: "m3", name: "Greek & Roman Art", position: { x: 85, y: 60 }, floor: "1" },
        { id: "m4", name: "Medieval Art", position: { x: 40, y: 40 }, floor: "1" },
        { id: "m5", name: "Arms & Armor", position: { x: 60, y: 40 }, floor: "1" },
        { id: "m6", name: "American Wing", position: { x: 15, y: 20 }, floor: "1" },
        { id: "m7", name: "Temple of Dendur", position: { x: 15, y: 35 }, floor: "1", qrCode: "met:dendur" },
      ],
    },
    {
      id: "2",
      name: "Second Floor",
      level: 2,
      width: 100,
      height: 100,
      anchors: [
        { id: "m8", name: "European Paintings", position: { x: 50, y: 50 }, floor: "2" },
        { id: "m9", name: "Asian Art", position: { x: 85, y: 40 }, floor: "2" },
        { id: "m10", name: "Modern Art", position: { x: 25, y: 30 }, floor: "2" },
        { id: "m11", name: "Musical Instruments", position: { x: 70, y: 70 }, floor: "2" },
        { id: "m12", name: "Impressionist Gallery", position: { x: 40, y: 40 }, floor: "2", qrCode: "met:impressionist" },
      ],
    },
  ],
};

/**
 * Art Institute of Chicago layout
 */
export const AIC_LAYOUT: MuseumLayout = {
  museumId: "aic",
  museumName: "Art Institute of Chicago",
  defaultFloor: "1",
  floors: [
    {
      id: "LL",
      name: "Lower Level",
      level: -1,
      width: 100,
      height: 100,
      anchors: [
        { id: "c1", name: "Thorne Miniature Rooms", position: { x: 50, y: 50 }, floor: "LL" },
      ],
    },
    {
      id: "1",
      name: "First Floor",
      level: 1,
      width: 100,
      height: 100,
      anchors: [
        { id: "c2", name: "Michigan Avenue Entrance", position: { x: 50, y: 90 }, floor: "1", qrCode: "aic:entrance" },
        { id: "c3", name: "Griffin Court", position: { x: 50, y: 70 }, floor: "1" },
        { id: "c4", name: "Asian Art", position: { x: 25, y: 50 }, floor: "1" },
        { id: "c5", name: "African Art", position: { x: 75, y: 50 }, floor: "1" },
      ],
    },
    {
      id: "2",
      name: "Second Floor",
      level: 2,
      width: 100,
      height: 100,
      anchors: [
        { id: "c6", name: "European Paintings", position: { x: 30, y: 40 }, floor: "2" },
        { id: "c7", name: "Impressionism", position: { x: 50, y: 30 }, floor: "2", qrCode: "aic:impressionism" },
        { id: "c8", name: "American Art", position: { x: 70, y: 40 }, floor: "2" },
        { id: "c9", name: "Medieval Art", position: { x: 40, y: 60 }, floor: "2" },
      ],
    },
    {
      id: "3",
      name: "Third Floor",
      level: 3,
      width: 100,
      height: 100,
      anchors: [
        { id: "c10", name: "Modern Wing", position: { x: 50, y: 40 }, floor: "3" },
        { id: "c11", name: "Contemporary Art", position: { x: 50, y: 60 }, floor: "3" },
        { id: "c12", name: "Photography", position: { x: 30, y: 50 }, floor: "3" },
      ],
    },
  ],
};

/**
 * Israel Museum layout
 */
export const ISRAEL_MUSEUM_LAYOUT: MuseumLayout = {
  museumId: "israel-museum",
  museumName: "Israel Museum",
  defaultFloor: "1",
  floors: [
    {
      id: "1",
      name: "Main Level",
      level: 1,
      width: 100,
      height: 100,
      anchors: [
        { id: "i1", name: "Entrance Pavilion", position: { x: 50, y: 85 }, floor: "1", qrCode: "israel:entrance" },
        { id: "i2", name: "Shrine of the Book", position: { x: 25, y: 30 }, floor: "1", qrCode: "israel:shrine" },
        { id: "i3", name: "Model of Jerusalem", position: { x: 75, y: 30 }, floor: "1" },
        { id: "i4", name: "Archaeology Wing", position: { x: 30, y: 50 }, floor: "1" },
        { id: "i5", name: "Fine Arts Wing", position: { x: 70, y: 50 }, floor: "1" },
        { id: "i6", name: "Youth Wing", position: { x: 50, y: 20 }, floor: "1" },
        { id: "i7", name: "Jewish Art and Life", position: { x: 50, y: 65 }, floor: "1" },
        { id: "i8", name: "Art Garden", position: { x: 85, y: 70 }, floor: "1" },
      ],
    },
  ],
};

/**
 * Get layout for a museum by ID
 */
export function getMuseumLayout(museumId: string): MuseumLayout | null {
  const layouts: Record<string, MuseumLayout> = {
    louvre: LOUVRE_LAYOUT,
    "louvre-paris": LOUVRE_LAYOUT,
    met: MET_LAYOUT,
    "met-museum": MET_LAYOUT,
    "metropolitan-museum": MET_LAYOUT,
    aic: AIC_LAYOUT,
    "art-institute-chicago": AIC_LAYOUT,
    "israel-museum": ISRAEL_MUSEUM_LAYOUT,
    "israel-museum-jerusalem": ISRAEL_MUSEUM_LAYOUT,
  };
  
  return layouts[museumId.toLowerCase()] || null;
}

/**
 * Estimate stop positions based on section hints
 */
export function estimateStopPositions(
  layout: MuseumLayout,
  stops: Array<{ id: string; title: string; sectionHint: string }>
): StopMapPosition[] {
  const positions: StopMapPosition[] = [];
  
  for (const stop of stops) {
    // Parse section hint for floor info
    const floorMatch = stop.sectionHint.match(/(?:Floor|Level|קומה)\s*(\d+|[A-Z]+)/i);
    const floor = floorMatch ? floorMatch[1] : layout.defaultFloor;
    
    // Find matching anchor
    let position = { x: 50, y: 50 };
    let foundFloor = floor;
    
    for (const floorData of layout.floors) {
      for (const anchor of floorData.anchors) {
        // Check if section hint contains anchor name
        if (
          stop.sectionHint.toLowerCase().includes(anchor.name.toLowerCase()) ||
          anchor.name.toLowerCase().includes(stop.sectionHint.split("•")[0].trim().toLowerCase())
        ) {
          position = { ...anchor.position };
          foundFloor = floorData.id;
          break;
        }
      }
    }
    
    // Add some offset so stops don't overlap exactly
    const offset = (positions.length % 5) * 3;
    position.x = Math.min(95, position.x + offset);
    position.y = Math.min(95, position.y + (offset * 0.5));
    
    positions.push({
      stopId: stop.id,
      stopTitle: stop.title,
      position,
      floor: foundFloor,
      section: stop.sectionHint.split("•")[0].trim(),
    });
  }
  
  return positions;
}
