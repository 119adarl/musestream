-- AlterTable
ALTER TABLE "VisitPlanStop" ADD COLUMN "pinFloor" TEXT;
ALTER TABLE "VisitPlanStop" ADD COLUMN "pinX" REAL;
ALTER TABLE "VisitPlanStop" ADD COLUMN "pinY" REAL;

-- CreateTable
CREATE TABLE "FloorplanImage" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "museumId" TEXT NOT NULL,
    "floor" TEXT NOT NULL,
    "floorLabel" TEXT,
    "floorOrder" INTEGER NOT NULL DEFAULT 0,
    "imageUrl" TEXT NOT NULL,
    "imageWidth" INTEGER NOT NULL,
    "imageHeight" INTEGER NOT NULL,
    "wingName" TEXT,
    "description" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "FloorplanImage_museumId_fkey" FOREIGN KEY ("museumId") REFERENCES "Museum" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_MuseumObject" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "museumId" TEXT NOT NULL,
    "galleryId" TEXT,
    "externalId" TEXT,
    "accessionNumber" TEXT,
    "title" TEXT NOT NULL,
    "artist" TEXT,
    "artistBio" TEXT,
    "date" TEXT,
    "medium" TEXT,
    "dimensions" TEXT,
    "description" TEXT,
    "shortDescription" TEXT,
    "significance" TEXT,
    "visualDetails" TEXT,
    "department" TEXT,
    "culture" TEXT,
    "period" TEXT,
    "objectType" TEXT,
    "isOnView" BOOLEAN NOT NULL DEFAULT true,
    "galleryLocation" TEXT,
    "pinFloor" TEXT,
    "pinX" REAL,
    "pinY" REAL,
    "pinVerified" BOOLEAN NOT NULL DEFAULT false,
    "primaryImageUrl" TEXT,
    "thumbnailUrl" TEXT,
    "dataSource" TEXT NOT NULL DEFAULT 'placeholder',
    "sourceUrl" TEXT,
    "confidence" REAL NOT NULL DEFAULT 0.5,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "MuseumObject_museumId_fkey" FOREIGN KEY ("museumId") REFERENCES "Museum" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "MuseumObject_galleryId_fkey" FOREIGN KEY ("galleryId") REFERENCES "Gallery" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_MuseumObject" ("accessionNumber", "artist", "artistBio", "confidence", "createdAt", "culture", "dataSource", "date", "department", "description", "dimensions", "externalId", "galleryId", "galleryLocation", "id", "isOnView", "medium", "museumId", "objectType", "period", "primaryImageUrl", "shortDescription", "significance", "sourceUrl", "thumbnailUrl", "title", "updatedAt", "visualDetails") SELECT "accessionNumber", "artist", "artistBio", "confidence", "createdAt", "culture", "dataSource", "date", "department", "description", "dimensions", "externalId", "galleryId", "galleryLocation", "id", "isOnView", "medium", "museumId", "objectType", "period", "primaryImageUrl", "shortDescription", "significance", "sourceUrl", "thumbnailUrl", "title", "updatedAt", "visualDetails" FROM "MuseumObject";
DROP TABLE "MuseumObject";
ALTER TABLE "new_MuseumObject" RENAME TO "MuseumObject";
CREATE INDEX "MuseumObject_museumId_idx" ON "MuseumObject"("museumId");
CREATE INDEX "MuseumObject_galleryId_idx" ON "MuseumObject"("galleryId");
CREATE INDEX "MuseumObject_isOnView_idx" ON "MuseumObject"("isOnView");
CREATE INDEX "MuseumObject_dataSource_idx" ON "MuseumObject"("dataSource");
CREATE UNIQUE INDEX "MuseumObject_museumId_externalId_key" ON "MuseumObject"("museumId", "externalId");
CREATE UNIQUE INDEX "MuseumObject_museumId_accessionNumber_key" ON "MuseumObject"("museumId", "accessionNumber");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE INDEX "FloorplanImage_museumId_idx" ON "FloorplanImage"("museumId");

-- CreateIndex
CREATE UNIQUE INDEX "FloorplanImage_museumId_floor_key" ON "FloorplanImage"("museumId", "floor");
