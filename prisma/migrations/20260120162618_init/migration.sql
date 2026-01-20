-- CreateTable
CREATE TABLE "VisitPlan" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "museumId" TEXT NOT NULL,
    "museumName" TEXT NOT NULL,
    "estimatedDurationMin" INTEGER NOT NULL,
    "preferences" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "VisitPlanStop" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "visitPlanId" TEXT NOT NULL,
    "order" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "sectionHint" TEXT NOT NULL,
    "durationMin" INTEGER NOT NULL,
    "shortSpokenText" TEXT NOT NULL,
    "walkingInstruction" TEXT NOT NULL,
    "dataProvenance" TEXT NOT NULL,
    CONSTRAINT "VisitPlanStop_visitPlanId_fkey" FOREIGN KEY ("visitPlanId") REFERENCES "VisitPlan" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "VisitSession" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "visitorId" TEXT NOT NULL,
    "visitPlanId" TEXT NOT NULL,
    "currentStopIndex" INTEGER NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'active',
    "startedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastActiveAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" DATETIME,
    CONSTRAINT "VisitSession_visitPlanId_fkey" FOREIGN KEY ("visitPlanId") REFERENCES "VisitPlan" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "VisitPlan_museumId_idx" ON "VisitPlan"("museumId");

-- CreateIndex
CREATE INDEX "VisitPlanStop_visitPlanId_idx" ON "VisitPlanStop"("visitPlanId");

-- CreateIndex
CREATE UNIQUE INDEX "VisitPlanStop_visitPlanId_order_key" ON "VisitPlanStop"("visitPlanId", "order");

-- CreateIndex
CREATE INDEX "VisitSession_visitorId_idx" ON "VisitSession"("visitorId");

-- CreateIndex
CREATE INDEX "VisitSession_visitPlanId_idx" ON "VisitSession"("visitPlanId");

-- CreateIndex
CREATE INDEX "VisitSession_status_idx" ON "VisitSession"("status");
