-- AlterTable
ALTER TABLE "VisitPlanStop" ADD COLUMN "arrivalSpoken" TEXT;
ALTER TABLE "VisitPlanStop" ADD COLUMN "contextSpoken" TEXT;
ALTER TABLE "VisitPlanStop" ADD COLUMN "deeperSpoken" TEXT;
ALTER TABLE "VisitPlanStop" ADD COLUMN "lookAtSpoken" TEXT;
ALTER TABLE "VisitPlanStop" ADD COLUMN "transitionSpoken" TEXT;

-- CreateTable
CREATE TABLE "VisitorPreferences" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "visitorId" TEXT NOT NULL,
    "topics" TEXT NOT NULL DEFAULT '[]',
    "interests" TEXT NOT NULL DEFAULT '{}',
    "preferredDuration" INTEGER,
    "preferredPacing" TEXT,
    "skippedTopics" TEXT NOT NULL DEFAULT '[]',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "VisitBehavior" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "visitorId" TEXT NOT NULL,
    "visitSessionId" TEXT NOT NULL,
    "stopId" TEXT,
    "behaviorType" TEXT NOT NULL,
    "topic" TEXT,
    "durationSeconds" INTEGER,
    "questionText" TEXT,
    "metadata" TEXT NOT NULL DEFAULT '{}',
    "timestamp" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "VisitBehavior_visitSessionId_fkey" FOREIGN KEY ("visitSessionId") REFERENCES "VisitSession" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "VisitorPreferences_visitorId_key" ON "VisitorPreferences"("visitorId");

-- CreateIndex
CREATE INDEX "VisitorPreferences_visitorId_idx" ON "VisitorPreferences"("visitorId");

-- CreateIndex
CREATE INDEX "VisitBehavior_visitorId_idx" ON "VisitBehavior"("visitorId");

-- CreateIndex
CREATE INDEX "VisitBehavior_visitSessionId_idx" ON "VisitBehavior"("visitSessionId");

-- CreateIndex
CREATE INDEX "VisitBehavior_behaviorType_idx" ON "VisitBehavior"("behaviorType");

-- CreateIndex
CREATE INDEX "VisitBehavior_timestamp_idx" ON "VisitBehavior"("timestamp");
