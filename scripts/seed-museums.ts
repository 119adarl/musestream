/**
 * =============================================================================
 * SEED MUSEUMS SCRIPT
 * =============================================================================
 * 
 * Ingests real museum data from public APIs and stores in the database.
 * 
 * Gold Standard Museums:
 * - The Metropolitan Museum of Art (NYC) - Met Collection API
 * - Art Institute of Chicago - AIC API
 * 
 * Usage: npx tsx scripts/seed-museums.ts
 */

import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

// =============================================================================
// AIC API TYPES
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
  main_reference_number: string | null;
}

interface AICArtworksResponse {
  data: AICArtwork[];
  pagination: { total: number; limit: number; current_page: number };
  config: { iiif_url: string };
}

interface AICGallery {
  id: number;
  title: string;
  number: string | null;
  floor: string | null;
}

interface AICGalleriesResponse {
  data: AICGallery[];
}

// =============================================================================
// MET API TYPES
// =============================================================================

interface MetSearchResponse {
  total: number;
  objectIDs: number[] | null;
}

interface MetObject {
  objectID: number;
  isHighlight: boolean;
  accessionNumber: string;
  primaryImage: string;
  primaryImageSmall: string;
  department: string;
  objectName: string;
  title: string;
  culture: string;
  period: string;
  artistDisplayName: string;
  artistDisplayBio: string;
  objectDate: string;
  medium: string;
  dimensions: string;
  GalleryNumber: string;
  objectURL: string;
}

// =============================================================================
// FETCH HELPERS
// =============================================================================

async function fetchJson<T>(url: string): Promise<T | null> {
  try {
    const response = await fetch(url);
    if (!response.ok) {
      console.error(`Failed to fetch ${url}: ${response.status}`);
      return null;
    }
    return await response.json() as T;
  } catch (err) {
    console.error(`Error fetching ${url}:`, err);
    return null;
  }
}

// =============================================================================
// AIC INGESTION
// =============================================================================

async function ingestAIC() {
  console.log("\n=== INGESTING ART INSTITUTE OF CHICAGO ===\n");
  
  const AIC_BASE = "https://api.artic.edu/api/v1";
  
  // Create or update museum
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
        monday: "Closed",
        tuesday: "Closed",
        wednesday: "11:00 AM - 5:00 PM",
        thursday: "11:00 AM - 8:00 PM",
        friday: "11:00 AM - 5:00 PM",
        saturday: "11:00 AM - 5:00 PM",
        sunday: "11:00 AM - 5:00 PM",
      }),
      layoutNotes: "Main building on Michigan Avenue. Modern Wing connected via bridge.",
      floorCount: 4,
      entranceInfo: "Main entrance on Michigan Avenue between the lion sculptures.",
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
        monday: "Closed",
        tuesday: "Closed",
        wednesday: "11:00 AM - 5:00 PM",
        thursday: "11:00 AM - 8:00 PM",
        friday: "11:00 AM - 5:00 PM",
        saturday: "11:00 AM - 5:00 PM",
        sunday: "11:00 AM - 5:00 PM",
      }),
      layoutNotes: "Main building on Michigan Avenue. Modern Wing connected via bridge.",
      floorCount: 4,
      entranceInfo: "Main entrance on Michigan Avenue between the lion sculptures.",
      syncStatus: "syncing",
    },
  });
  
  console.log(`✓ Museum record created: ${museum.id}`);
  
  // Clear existing data
  await prisma.museumObject.deleteMany({ where: { museumId: museum.id } });
  await prisma.gallery.deleteMany({ where: { museumId: museum.id } });
  
  // Fetch galleries
  console.log("Fetching galleries...");
  const galleriesData = await fetchJson<AICGalleriesResponse>(
    `${AIC_BASE}/galleries?limit=100&fields=id,title,number,floor`
  );
  
  const galleryMap = new Map<string, string>(); // gallery title/number -> db ID
  
  if (galleriesData?.data) {
    for (const g of galleriesData.data) {
      const gallery = await prisma.gallery.create({
        data: {
          museumId: museum.id,
          name: g.title,
          galleryNumber: g.number || undefined,
          floor: g.floor || undefined,
        },
      });
      galleryMap.set(g.title, gallery.id);
      if (g.number) galleryMap.set(g.number, gallery.id);
    }
    console.log(`✓ Created ${galleriesData.data.length} galleries`);
  }
  
  // Fetch artworks (multiple pages)
  console.log("Fetching artworks...");
  let totalArtworks = 0;
  let iiifUrl = "";
  
  for (let page = 1; page <= 5; page++) {
    const artworksData = await fetchJson<AICArtworksResponse>(
      `${AIC_BASE}/artworks?page=${page}&limit=100&fields=id,title,artist_title,artist_display,date_display,medium_display,dimensions,description,short_description,image_id,gallery_title,gallery_id,department_title,artwork_type_title,place_of_origin,is_on_view,main_reference_number&query[term][is_on_view]=true`
    );
    
    if (!artworksData?.data || artworksData.data.length === 0) break;
    
    if (page === 1) {
      iiifUrl = artworksData.config.iiif_url;
    }
    
    // Batch insert
    const objects = artworksData.data.map(a => ({
      museumId: museum.id,
      galleryId: a.gallery_title ? galleryMap.get(a.gallery_title) : undefined,
      externalId: `aic_${a.id}`,
      accessionNumber: a.main_reference_number || undefined,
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
      isOnView: a.is_on_view,
      primaryImageUrl: a.image_id ? `${iiifUrl}/${a.image_id}/full/843,/0/default.jpg` : undefined,
      thumbnailUrl: a.image_id ? `${iiifUrl}/${a.image_id}/full/200,/0/default.jpg` : undefined,
      dataSource: "museum-api",
      sourceUrl: `${AIC_BASE}/artworks/${a.id}`,
      confidence: 0.95,
    }));
    
    await prisma.museumObject.createMany({ data: objects, skipDuplicates: true });
    totalArtworks += artworksData.data.length;
    console.log(`  Page ${page}: +${artworksData.data.length} artworks (total: ${totalArtworks})`);
    
    if (totalArtworks >= 300) break;
  }
  
  // Update museum stats
  const galleryCount = await prisma.gallery.count({ where: { museumId: museum.id } });
  const objectCount = await prisma.museumObject.count({ where: { museumId: museum.id } });
  
  await prisma.museum.update({
    where: { id: museum.id },
    data: {
      galleryCount,
      objectCount,
      lastSyncedAt: new Date(),
      syncStatus: "synced",
    },
  });
  
  // Create content version
  await prisma.contentVersion.create({
    data: {
      museumId: museum.id,
      version: 1,
      syncSource: "museum-api",
      galleryCount,
      objectCount,
      objectsAdded: objectCount,
    },
  });
  
  console.log(`\n✓ AIC COMPLETE: ${objectCount} objects, ${galleryCount} galleries\n`);
  
  return { objectCount, galleryCount };
}

// =============================================================================
// MET INGESTION
// =============================================================================

async function ingestMet() {
  console.log("\n=== INGESTING METROPOLITAN MUSEUM OF ART ===\n");
  
  const MET_BASE = "https://collectionapi.metmuseum.org/public/collection/v1";
  
  // Create or update museum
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
        monday: "Closed",
        tuesday: "Closed",
        wednesday: "10:00 AM - 5:00 PM",
        thursday: "10:00 AM - 5:00 PM",
        friday: "10:00 AM - 9:00 PM",
        saturday: "10:00 AM - 5:00 PM",
        sunday: "10:00 AM - 5:00 PM",
      }),
      layoutNotes: "Main building on 5th Avenue. Three floors of galleries.",
      floorCount: 3,
      entranceInfo: "Main entrance on 5th Avenue at 82nd Street.",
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
        monday: "Closed",
        tuesday: "Closed",
        wednesday: "10:00 AM - 5:00 PM",
        thursday: "10:00 AM - 5:00 PM",
        friday: "10:00 AM - 9:00 PM",
        saturday: "10:00 AM - 5:00 PM",
        sunday: "10:00 AM - 5:00 PM",
      }),
      layoutNotes: "Main building on 5th Avenue. Three floors of galleries.",
      floorCount: 3,
      entranceInfo: "Main entrance on 5th Avenue at 82nd Street.",
      syncStatus: "syncing",
    },
  });
  
  console.log(`✓ Museum record created: ${museum.id}`);
  
  // Clear existing data
  await prisma.museumObject.deleteMany({ where: { museumId: museum.id } });
  await prisma.gallery.deleteMany({ where: { museumId: museum.id } });
  
  // Search for highlight objects
  console.log("Searching for highlight objects...");
  const searchData = await fetchJson<MetSearchResponse>(
    `${MET_BASE}/search?isHighlight=true&hasImages=true&isOnView=true&q=*`
  );
  
  if (!searchData?.objectIDs) {
    console.error("No objects found");
    return { objectCount: 0, galleryCount: 0 };
  }
  
  console.log(`Found ${searchData.objectIDs.length} highlight objects`);
  
  // Fetch object details (limit to 150 for speed)
  const objectIDs = searchData.objectIDs.slice(0, 150);
  const galleryMap = new Map<string, string>();
  let totalObjects = 0;
  
  console.log("Fetching object details...");
  
  // Process in batches
  const batchSize = 20;
  for (let i = 0; i < objectIDs.length; i += batchSize) {
    const batch = objectIDs.slice(i, i + batchSize);
    
    const results = await Promise.all(
      batch.map(id => fetchJson<MetObject>(`${MET_BASE}/objects/${id}`))
    );
    
    for (const obj of results) {
      if (!obj) continue;
      
      // Create gallery if needed
      let galleryId: string | undefined;
      if (obj.GalleryNumber && !galleryMap.has(obj.GalleryNumber)) {
        const gallery = await prisma.gallery.create({
          data: {
            museumId: museum.id,
            name: `Gallery ${obj.GalleryNumber}`,
            galleryNumber: obj.GalleryNumber,
            theme: obj.department || undefined,
          },
        });
        galleryMap.set(obj.GalleryNumber, gallery.id);
        galleryId = gallery.id;
      } else if (obj.GalleryNumber) {
        galleryId = galleryMap.get(obj.GalleryNumber);
      }
      
      // Create object
      await prisma.museumObject.create({
        data: {
          museumId: museum.id,
          galleryId,
          externalId: `met_${obj.objectID}`,
          accessionNumber: obj.accessionNumber || undefined,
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
    
    console.log(`  Processed ${Math.min(i + batchSize, objectIDs.length)}/${objectIDs.length} objects`);
    
    // Small delay to be respectful
    await new Promise(r => setTimeout(r, 100));
  }
  
  // Update museum stats
  const galleryCount = await prisma.gallery.count({ where: { museumId: museum.id } });
  const objectCount = await prisma.museumObject.count({ where: { museumId: museum.id } });
  
  await prisma.museum.update({
    where: { id: museum.id },
    data: {
      galleryCount,
      objectCount,
      lastSyncedAt: new Date(),
      syncStatus: "synced",
    },
  });
  
  // Create content version
  await prisma.contentVersion.create({
    data: {
      museumId: museum.id,
      version: 1,
      syncSource: "museum-api",
      galleryCount,
      objectCount,
      objectsAdded: objectCount,
    },
  });
  
  console.log(`\n✓ MET COMPLETE: ${objectCount} objects, ${galleryCount} galleries\n`);
  
  return { objectCount, galleryCount };
}

// =============================================================================
// MAIN
// =============================================================================

async function main() {
  console.log("╔═══════════════════════════════════════════════════════════╗");
  console.log("║  MUSEUM CONTENT INGESTION - GOLD STANDARD                 ║");
  console.log("║  Fetching real data from Met + AIC public APIs            ║");
  console.log("╚═══════════════════════════════════════════════════════════╝");
  
  try {
    const aicStats = await ingestAIC();
    const metStats = await ingestMet();
    
    console.log("╔═══════════════════════════════════════════════════════════╗");
    console.log("║  INGESTION COMPLETE                                       ║");
    console.log("╠═══════════════════════════════════════════════════════════╣");
    console.log(`║  AIC: ${aicStats.objectCount} objects, ${aicStats.galleryCount} galleries`.padEnd(60) + "║");
    console.log(`║  Met: ${metStats.objectCount} objects, ${metStats.galleryCount} galleries`.padEnd(60) + "║");
    console.log("╠═══════════════════════════════════════════════════════════╣");
    console.log("║  Both museums now have REAL data for tour generation!    ║");
    console.log("╚═══════════════════════════════════════════════════════════╝");
    
  } catch (err) {
    console.error("Ingestion failed:", err);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

main();
