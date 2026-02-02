-- AlterTable
ALTER TABLE "QrAnchor" ADD COLUMN "nearestStopSection" TEXT;

-- CreateTable
CREATE TABLE "AnchorEdge" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "fromAnchorId" TEXT NOT NULL,
    "toAnchorId" TEXT NOT NULL,
    "walkingTimeSeconds" INTEGER NOT NULL,
    "distance" REAL,
    "direction" TEXT NOT NULL,
    "bidirectional" BOOLEAN NOT NULL DEFAULT true,
    "reverseDirection" TEXT,
    "edgeType" TEXT NOT NULL DEFAULT 'normal',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "AnchorEdge_fromAnchorId_fkey" FOREIGN KEY ("fromAnchorId") REFERENCES "QrAnchor" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "AnchorEdge_toAnchorId_fkey" FOREIGN KEY ("toAnchorId") REFERENCES "QrAnchor" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "AnchorEdge_fromAnchorId_idx" ON "AnchorEdge"("fromAnchorId");

-- CreateIndex
CREATE INDEX "AnchorEdge_toAnchorId_idx" ON "AnchorEdge"("toAnchorId");

-- CreateIndex
CREATE UNIQUE INDEX "AnchorEdge_fromAnchorId_toAnchorId_key" ON "AnchorEdge"("fromAnchorId", "toAnchorId");

-- CreateIndex
CREATE INDEX "QrAnchor_nearestStopSection_idx" ON "QrAnchor"("nearestStopSection");
