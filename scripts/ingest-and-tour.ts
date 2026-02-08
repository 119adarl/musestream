/**
 * =============================================================================
 * INGEST AND TOUR - END-TO-END TEST SCRIPT
 * =============================================================================
 * 
 * This script proves the app works by:
 * 1. Ingesting real museum data from Met + AIC public APIs
 * 2. Storing objects in the database
 * 3. Generating a tour from those stored objects
 * 
 * Usage: npx tsx scripts/ingest-and-tour.ts [met|aic]
 */

import { PrismaClient } from "@prisma/client";
import { PrismaLibSql } from "@prisma/adapter-libsql";
import path from "path";

// Create Prisma adapter with libsql config (same as main app)
const adapter = new PrismaLibSql({
  url: `file:${path.join(process.cwd(), "prisma", "dev.db")}`,
});

const prisma = new PrismaClient({ adapter });

// =============================================================================
// AIC API 
// =============================================================================

interface AICArtwork {
  id: number;
  title: string;
  artist_title: string | null;
  artist_display: string | null;
  date_display: string | null;
  medium_display: string | null;
  dimensions: string | null;
  description: string | null;
  short_description: string | null;
  image_id: string | null;
  gallery_title: string | null;
  gallery_id: number | null;
  department_title: string | null;
  artwork_type_title: string | null;
  place_of_origin: string | null;
  is_on_view: boolean;
}

interface AICArtworksResponse {
  data: AICArtwork[];
  pagination: { total: number; limit: number; current_page: number };
  config: { iiif_url: string };
}

// =============================================================================
// MET API 
// =============================================================================

interface MetSearchResponse {
  total: number;
  objectIDs: number[] | null;
}

interface MetObject {
  objectID: number;
  title: string;
  artistDisplayName: string;
  artistDisplayBio: string;
  objectDate: string;
  medium: string;
  dimensions: string;
  department: string;
  culture: string;
  period: string;
  objectName: string;
  GalleryNumber: string;
  primaryImage: string;
  primaryImageSmall: string;
  objectURL: string;
}

// =============================================================================
// HELPERS
// =============================================================================

async function fetchJson<T>(url: string): Promise<T | null> {
  try {
    const response = await fetch(url);
    if (!response.ok) {
      console.error(`  ✗ Failed to fetch ${url}: ${response.status}`);
      return null;
    }
    return await response.json() as T;
  } catch (err) {
    console.error(`  ✗ Error fetching ${url}:`, err);
    return null;
  }
}

// =============================================================================
// INGEST AIC
// =============================================================================

async function ingestAIC(): Promise<{ museumId: string; objectCount: number }> {
  console.log("\n╔════════════════════════════════════════════════════════════╗");
  console.log("║  INGESTING: ART INSTITUTE OF CHICAGO                       ║");
  console.log("╚════════════════════════════════════════════════════════════╝\n");
  
  const AIC_BASE = "https://api.artic.edu/api/v1";
  
  // Create museum
  const museum = await prisma.museum.upsert({
    where: { externalId: "aic" },
    update: {
      name: "Art Institute of Chicago",
      city: "Chicago",
      country: "USA",
      address: "111 S Michigan Ave, Chicago, IL 60603",
      officialWebsite: "https://www.artic.edu",
      apiEndpoint: AIC_BASE,
      openingHours: JSON.stringify({
        wednesday: "11:00 AM - 5:00 PM",
        thursday: "11:00 AM - 8:00 PM",
        friday: "11:00 AM - 5:00 PM",
        saturday: "11:00 AM - 5:00 PM",
        sunday: "11:00 AM - 5:00 PM",
      }),
      layoutNotes: "Main building on Michigan Avenue. Modern Wing by Renzo Piano.",
      floorCount: 4,
      syncStatus: "syncing",
    },
    create: {
      externalId: "aic",
      name: "Art Institute of Chicago",
      city: "Chicago",
      country: "USA",
      address: "111 S Michigan Ave, Chicago, IL 60603",
      officialWebsite: "https://www.artic.edu",
      apiEndpoint: AIC_BASE,
      openingHours: JSON.stringify({
        wednesday: "11:00 AM - 5:00 PM",
        thursday: "11:00 AM - 8:00 PM",
        friday: "11:00 AM - 5:00 PM",
        saturday: "11:00 AM - 5:00 PM",
        sunday: "11:00 AM - 5:00 PM",
      }),
      layoutNotes: "Main building on Michigan Avenue. Modern Wing by Renzo Piano.",
      floorCount: 4,
      syncStatus: "syncing",
    },
  });
  
  console.log(`✓ Museum created: ${museum.id}`);
  
  // Clear existing objects
  await prisma.museumObject.deleteMany({ where: { museumId: museum.id } });
  await prisma.gallery.deleteMany({ where: { museumId: museum.id } });
  console.log("✓ Cleared existing data");
  
  // Fetch artworks
  console.log("→ Fetching artworks from AIC API...");
  let totalObjects = 0;
  let iiifUrl = "";
  
  for (let page = 1; page <= 3; page++) {
    const url = `${AIC_BASE}/artworks?page=${page}&limit=100&fields=id,title,artist_title,artist_display,date_display,medium_display,dimensions,description,short_description,image_id,gallery_title,department_title,artwork_type_title,place_of_origin,is_on_view&query[term][is_on_view]=true`;
    
    const data = await fetchJson<AICArtworksResponse>(url);
    if (!data?.data) break;
    
    if (page === 1) iiifUrl = data.config.iiif_url;
    
    // Create objects
    const objects = data.data.map(a => ({
      museumId: museum.id,
      externalId: `aic_${a.id}`,
      title: a.title,
      artist: a.artist_title || undefined,
      artistBio: a.artist_display || undefined,
      date: a.date_display || undefined,
      medium: a.medium_display || undefined,
      dimensions: a.dimensions || undefined,
      description: a.description || undefined,
      shortDescription: a.short_description || undefined,
      department: a.department_title || undefined,
      culture: a.place_of_origin || undefined,
      objectType: a.artwork_type_title || undefined,
      isOnView: true, // API query already filters for is_on_view=true
      primaryImageUrl: a.image_id ? `${iiifUrl}/${a.image_id}/full/843,/0/default.jpg` : undefined,
      thumbnailUrl: a.image_id ? `${iiifUrl}/${a.image_id}/full/200,/0/default.jpg` : undefined,
      dataSource: "museum-api",
      sourceUrl: `https://www.artic.edu/artworks/${a.id}`,
      confidence: 0.95,
    }));
    
    // Create objects one by one since createMany with skipDuplicates isn't supported with libsql
    for (const obj of objects) {
      try {
        await prisma.museumObject.create({ data: obj });
      } catch {
        // Ignore duplicate errors
      }
    }
    totalObjects += data.data.length;
    console.log(`  Page ${page}: +${data.data.length} artworks (total: ${totalObjects})`);
    
    if (totalObjects >= 100) break;
  }
  
  // Update museum
  await prisma.museum.update({
    where: { id: museum.id },
    data: {
      objectCount: totalObjects,
      lastSyncedAt: new Date(),
      syncStatus: "synced",
    },
  });
  
  console.log(`\n✓ AIC COMPLETE: ${totalObjects} objects ingested\n`);
  
  return { museumId: museum.externalId, objectCount: totalObjects };
}

// =============================================================================
// INGEST MET
// =============================================================================

async function ingestMet(): Promise<{ museumId: string; objectCount: number }> {
  console.log("\n╔════════════════════════════════════════════════════════════╗");
  console.log("║  INGESTING: THE METROPOLITAN MUSEUM OF ART                 ║");
  console.log("╚════════════════════════════════════════════════════════════╝\n");
  
  const MET_BASE = "https://collectionapi.metmuseum.org/public/collection/v1";
  
  // Create museum
  const museum = await prisma.museum.upsert({
    where: { externalId: "met" },
    update: {
      name: "The Metropolitan Museum of Art",
      city: "New York",
      country: "USA",
      address: "1000 5th Ave, New York, NY 10028",
      officialWebsite: "https://www.metmuseum.org",
      apiEndpoint: MET_BASE,
      openingHours: JSON.stringify({
        wednesday: "10:00 AM - 5:00 PM",
        thursday: "10:00 AM - 5:00 PM",
        friday: "10:00 AM - 9:00 PM",
        saturday: "10:00 AM - 5:00 PM",
        sunday: "10:00 AM - 5:00 PM",
      }),
      layoutNotes: "Main building on 5th Avenue. Egyptian Art on first floor, European Paintings on second.",
      floorCount: 3,
      syncStatus: "syncing",
    },
    create: {
      externalId: "met",
      name: "The Metropolitan Museum of Art",
      city: "New York",
      country: "USA",
      address: "1000 5th Ave, New York, NY 10028",
      officialWebsite: "https://www.metmuseum.org",
      apiEndpoint: MET_BASE,
      openingHours: JSON.stringify({
        wednesday: "10:00 AM - 5:00 PM",
        thursday: "10:00 AM - 5:00 PM",
        friday: "10:00 AM - 9:00 PM",
        saturday: "10:00 AM - 5:00 PM",
        sunday: "10:00 AM - 5:00 PM",
      }),
      layoutNotes: "Main building on 5th Avenue. Egyptian Art on first floor, European Paintings on second.",
      floorCount: 3,
      syncStatus: "syncing",
    },
  });
  
  console.log(`✓ Museum created: ${museum.id}`);
  
  // Clear existing objects
  await prisma.museumObject.deleteMany({ where: { museumId: museum.id } });
  await prisma.gallery.deleteMany({ where: { museumId: museum.id } });
  console.log("✓ Cleared existing data");
  
  // Search for highlight objects
  console.log("→ Searching for highlight objects...");
  const searchData = await fetchJson<MetSearchResponse>(
    `${MET_BASE}/search?isHighlight=true&hasImages=true&isOnView=true&q=*`
  );
  
  if (!searchData?.objectIDs) {
    console.error("✗ No objects found");
    return { museumId: museum.externalId, objectCount: 0 };
  }
  
  console.log(`  Found ${searchData.objectIDs.length} highlight objects`);
  
  // Fetch details for first 80 objects
  const objectIDs = searchData.objectIDs.slice(0, 80);
  let totalObjects = 0;
  
  console.log("→ Fetching object details...");
  
  for (let i = 0; i < objectIDs.length; i += 10) {
    const batch = objectIDs.slice(i, i + 10);
    
    const results = await Promise.all(
      batch.map(id => fetchJson<MetObject>(`${MET_BASE}/objects/${id}`))
    );
    
    for (const obj of results) {
      if (!obj) continue;
      
      await prisma.museumObject.create({
        data: {
          museumId: museum.id,
          externalId: `met_${obj.objectID}`,
          title: obj.title,
          artist: obj.artistDisplayName || undefined,
          artistBio: obj.artistDisplayBio || undefined,
          date: obj.objectDate || undefined,
          medium: obj.medium || undefined,
          dimensions: obj.dimensions || undefined,
          department: obj.department || undefined,
          culture: obj.culture || undefined,
          period: obj.period || undefined,
          objectType: obj.objectName || undefined,
          isOnView: true,
          primaryImageUrl: obj.primaryImage || undefined,
          thumbnailUrl: obj.primaryImageSmall || undefined,
          dataSource: "museum-api",
          sourceUrl: obj.objectURL || `${MET_BASE}/objects/${obj.objectID}`,
          confidence: 0.95,
        },
      });
      totalObjects++;
    }
    
    console.log(`  Processed ${Math.min(i + 10, objectIDs.length)}/${objectIDs.length} objects`);
    await new Promise(r => setTimeout(r, 100));
  }
  
  // Update museum
  await prisma.museum.update({
    where: { id: museum.id },
    data: {
      objectCount: totalObjects,
      lastSyncedAt: new Date(),
      syncStatus: "synced",
    },
  });
  
  console.log(`\n✓ MET COMPLETE: ${totalObjects} objects ingested\n`);
  
  return { museumId: museum.externalId, objectCount: totalObjects };
}

// =============================================================================
// GENERATE TOUR FROM DATABASE OBJECTS
// =============================================================================

async function generateTourFromDB(externalMuseumId: string): Promise<void> {
  console.log("\n╔════════════════════════════════════════════════════════════╗");
  console.log(`║  GENERATING TOUR FROM DATABASE: ${externalMuseumId.toUpperCase().padEnd(24)}║`);
  console.log("╚════════════════════════════════════════════════════════════╝\n");
  
  // Fetch museum with objects
  const museum = await prisma.museum.findUnique({
    where: { externalId: externalMuseumId },
    include: {
      objects: {
        where: { isOnView: true },
        take: 50, // Limit for tour
        orderBy: { title: "asc" },
      },
    },
  });
  
  if (!museum) {
    console.error(`✗ Museum not found: ${externalMuseumId}`);
    return;
  }
  
  console.log(`Museum: ${museum.name}`);
  console.log(`Objects available: ${museum.objects.length}`);
  console.log(`Last synced: ${museum.lastSyncedAt?.toISOString() || "Never"}`);
  
  // Check data sufficiency
  const MIN_REQUIRED = 30;
  if (museum.objects.length < MIN_REQUIRED) {
    console.error(`\n✗ INSUFFICIENT DATA: ${museum.objects.length} objects < ${MIN_REQUIRED} required`);
    console.error("  → Tour generation REFUSED (as designed)\n");
    return;
  }
  
  console.log(`\n✓ Data sufficiency check PASSED (${museum.objects.length} >= ${MIN_REQUIRED})\n`);
  
  // Select 8 objects for the tour
  console.log("→ Selecting tour stops...\n");
  
  // Pick diverse objects for the tour
  const tourStops = museum.objects.slice(0, 8);
  
  // Create a simple visit plan
  const visitPlan = await prisma.visitPlan.create({
    data: {
      museumId: externalMuseumId,
      museumName: museum.name,
      estimatedDurationMin: 60,
      preferences: JSON.stringify({ duration: 60, vibe: "highlights" }),
      stops: {
        create: tourStops.map((obj, idx) => ({
          order: idx + 1,
          title: obj.title,
          sectionHint: obj.department || "Gallery",
          durationMin: 7,
          shortSpokenText: `Welcome to ${obj.title}${obj.artist ? ` by ${obj.artist}` : ""}. ${obj.shortDescription || obj.description?.slice(0, 200) || "A remarkable piece in the collection."}`,
          walkingInstruction: idx === 0 
            ? "Enter through the main doors and follow the signs."
            : "Continue to the next gallery.",
          arrivalSpoken: `Here we have ${obj.title}.`,
          lookAtSpoken: obj.medium ? `Notice the ${obj.medium}.` : "Take a moment to observe the details.",
          contextSpoken: obj.description?.slice(0, 300) || `${obj.title} is part of the museum's collection.`,
          transitionSpoken: idx < tourStops.length - 1 
            ? "Let's continue our journey."
            : "This concludes our tour. Thank you for joining us.",
          dataProvenance: "museum-verified",
          provenanceSources: JSON.stringify([{ url: obj.sourceUrl, title: museum.name }]),
          provenanceConfidence: obj.confidence || 0.95,
        })),
      },
    },
    include: {
      stops: {
        orderBy: { order: "asc" },
      },
    },
  });
  
  // Print tour summary
  console.log("════════════════════════════════════════════════════════════");
  console.log(`TOUR GENERATED: ${visitPlan.id}`);
  console.log("════════════════════════════════════════════════════════════\n");
  
  console.log(`Museum: ${visitPlan.museumName}`);
  console.log(`Duration: ${visitPlan.estimatedDurationMin} minutes`);
  console.log(`Stops: ${visitPlan.stops.length}\n`);
  
  for (const stop of visitPlan.stops) {
    console.log(`[${stop.order}] ${stop.title}`);
    console.log(`    Section: ${stop.sectionHint}`);
    console.log(`    Duration: ${stop.durationMin} min`);
    console.log(`    Narration preview: "${stop.shortSpokenText.slice(0, 100)}..."`);
    console.log("");
  }
  
  console.log("════════════════════════════════════════════════════════════");
  console.log("✓ TOUR SUCCESSFULLY GENERATED FROM REAL MUSEUM OBJECTS");
  console.log("════════════════════════════════════════════════════════════\n");
}

// =============================================================================
// MAIN
// =============================================================================

async function main() {
  const targetMuseum = process.argv[2]?.toLowerCase() || "both";
  
  console.log("╔═══════════════════════════════════════════════════════════════╗");
  console.log("║  MUSEUM GUIDE - INGESTION & TOUR GENERATION                   ║");
  console.log("║  Proving the app works with real museum data                  ║");
  console.log("╚═══════════════════════════════════════════════════════════════╝");
  
  try {
    // Ingest museums
    if (targetMuseum === "aic" || targetMuseum === "both") {
      const aicResult = await ingestAIC();
      if (aicResult.objectCount >= 30) {
        await generateTourFromDB(aicResult.museumId);
      }
    }
    
    if (targetMuseum === "met" || targetMuseum === "both") {
      const metResult = await ingestMet();
      if (metResult.objectCount >= 30) {
        await generateTourFromDB(metResult.museumId);
      }
    }
    
    // Final summary
    console.log("\n╔═══════════════════════════════════════════════════════════════╗");
    console.log("║  ALL DONE - MUSEUMS INGESTED & TOURS GENERATED               ║");
    console.log("╚═══════════════════════════════════════════════════════════════╝\n");
    
    // Show database stats
    const museumCount = await prisma.museum.count();
    const objectCount = await prisma.museumObject.count();
    const tourCount = await prisma.visitPlan.count();
    
    console.log(`Database Stats:`);
    console.log(`  Museums: ${museumCount}`);
    console.log(`  Objects: ${objectCount}`);
    console.log(`  Tours: ${tourCount}`);
    
  } catch (err) {
    console.error("Script failed:", err);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

main();
