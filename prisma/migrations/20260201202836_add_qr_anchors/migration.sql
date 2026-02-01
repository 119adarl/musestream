-- CreateTable
CREATE TABLE "QrAnchor" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "museumId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "floor" TEXT NOT NULL,
    "locationName" TEXT NOT NULL,
    "locationHint" TEXT,
    "pinX" REAL,
    "pinY" REAL,
    "nearbyGalleries" TEXT,
    "directions" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "QrAnchor_museumId_fkey" FOREIGN KEY ("museumId") REFERENCES "Museum" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "QrAnchor_museumId_idx" ON "QrAnchor"("museumId");

-- CreateIndex
CREATE INDEX "QrAnchor_code_idx" ON "QrAnchor"("code");

-- CreateIndex
CREATE UNIQUE INDEX "QrAnchor_museumId_code_key" ON "QrAnchor"("museumId", "code");
