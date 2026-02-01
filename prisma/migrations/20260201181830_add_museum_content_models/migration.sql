-- CreateTable
CREATE TABLE "Museum" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "externalId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "city" TEXT NOT NULL,
    "country" TEXT,
    "address" TEXT,
    "officialWebsite" TEXT,
    "apiEndpoint" TEXT,
    "iiifManifest" TEXT,
    "openingHours" TEXT,
    "layoutNotes" TEXT,
    "floorCount" INTEGER,
    "entranceInfo" TEXT,
    "galleryCount" INTEGER NOT NULL DEFAULT 0,
    "objectCount" INTEGER NOT NULL DEFAULT 0,
    "lastSyncedAt" DATETIME,
    "syncStatus" TEXT NOT NULL DEFAULT 'pending',
    "syncError" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "Gallery" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "museumId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "galleryNumber" TEXT,
    "floor" TEXT,
    "wing" TEXT,
    "description" TEXT,
    "theme" TEXT,
    "nearbyGalleries" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Gallery_museumId_fkey" FOREIGN KEY ("museumId") REFERENCES "Museum" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "MuseumObject" (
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

-- CreateTable
CREATE TABLE "ContentVersion" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "museumId" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "syncSource" TEXT NOT NULL,
    "galleryCount" INTEGER NOT NULL,
    "objectCount" INTEGER NOT NULL,
    "objectsAdded" INTEGER NOT NULL DEFAULT 0,
    "objectsUpdated" INTEGER NOT NULL DEFAULT 0,
    "objectsRemoved" INTEGER NOT NULL DEFAULT 0,
    "syncDurationMs" INTEGER,
    "syncNotes" TEXT,
    "syncedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ContentVersion_museumId_fkey" FOREIGN KEY ("museumId") REFERENCES "Museum" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "Museum_externalId_key" ON "Museum"("externalId");

-- CreateIndex
CREATE INDEX "Museum_externalId_idx" ON "Museum"("externalId");

-- CreateIndex
CREATE INDEX "Museum_syncStatus_idx" ON "Museum"("syncStatus");

-- CreateIndex
CREATE INDEX "Gallery_museumId_idx" ON "Gallery"("museumId");

-- CreateIndex
CREATE INDEX "Gallery_theme_idx" ON "Gallery"("theme");

-- CreateIndex
CREATE UNIQUE INDEX "Gallery_museumId_galleryNumber_key" ON "Gallery"("museumId", "galleryNumber");

-- CreateIndex
CREATE INDEX "MuseumObject_museumId_idx" ON "MuseumObject"("museumId");

-- CreateIndex
CREATE INDEX "MuseumObject_galleryId_idx" ON "MuseumObject"("galleryId");

-- CreateIndex
CREATE INDEX "MuseumObject_isOnView_idx" ON "MuseumObject"("isOnView");

-- CreateIndex
CREATE INDEX "MuseumObject_dataSource_idx" ON "MuseumObject"("dataSource");

-- CreateIndex
CREATE UNIQUE INDEX "MuseumObject_museumId_externalId_key" ON "MuseumObject"("museumId", "externalId");

-- CreateIndex
CREATE UNIQUE INDEX "MuseumObject_museumId_accessionNumber_key" ON "MuseumObject"("museumId", "accessionNumber");

-- CreateIndex
CREATE INDEX "ContentVersion_museumId_idx" ON "ContentVersion"("museumId");

-- CreateIndex
CREATE INDEX "ContentVersion_syncedAt_idx" ON "ContentVersion"("syncedAt");

-- CreateIndex
CREATE UNIQUE INDEX "ContentVersion_museumId_version_key" ON "ContentVersion"("museumId", "version");
