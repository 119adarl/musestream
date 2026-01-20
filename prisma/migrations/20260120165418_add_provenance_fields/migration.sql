-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_VisitPlanStop" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "visitPlanId" TEXT NOT NULL,
    "order" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "sectionHint" TEXT NOT NULL,
    "durationMin" INTEGER NOT NULL,
    "shortSpokenText" TEXT NOT NULL,
    "walkingInstruction" TEXT NOT NULL,
    "dataProvenance" TEXT NOT NULL DEFAULT 'placeholder',
    "provenanceSources" TEXT NOT NULL DEFAULT '[]',
    "provenanceConfidence" REAL NOT NULL DEFAULT 0.5,
    "provenanceNote" TEXT,
    CONSTRAINT "VisitPlanStop_visitPlanId_fkey" FOREIGN KEY ("visitPlanId") REFERENCES "VisitPlan" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_VisitPlanStop" ("dataProvenance", "durationMin", "id", "order", "sectionHint", "shortSpokenText", "title", "visitPlanId", "walkingInstruction") SELECT "dataProvenance", "durationMin", "id", "order", "sectionHint", "shortSpokenText", "title", "visitPlanId", "walkingInstruction" FROM "VisitPlanStop";
DROP TABLE "VisitPlanStop";
ALTER TABLE "new_VisitPlanStop" RENAME TO "VisitPlanStop";
CREATE INDEX "VisitPlanStop_visitPlanId_idx" ON "VisitPlanStop"("visitPlanId");
CREATE UNIQUE INDEX "VisitPlanStop_visitPlanId_order_key" ON "VisitPlanStop"("visitPlanId", "order");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
