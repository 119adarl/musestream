-- =============================================================================
-- Migration: SQLite → PostgreSQL
-- =============================================================================
-- This migration creates the full schema on PostgreSQL.
-- It consolidates all prior SQLite migrations into a single baseline.
--
-- ROLLBACK: See down.sql in this directory.
-- =============================================================================

-- CreateTable: Museum
CREATE TABLE "Museum" (
    "id" TEXT NOT NULL,
    "externalId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "city" TEXT NOT NULL,
    "country" TEXT,
    "address" TEXT,
    "officialWebsite" TEXT,
    "apiEndpoint" TEXT,
    "iiifManifest" TEXT,
    "openingHours" JSONB,
    "layoutNotes" TEXT,
    "floorCount" INTEGER,
    "entranceInfo" TEXT,
    "galleryCount" INTEGER NOT NULL DEFAULT 0,
    "objectCount" INTEGER NOT NULL DEFAULT 0,
    "lastSyncedAt" TIMESTAMPTZ,
    "syncStatus" TEXT NOT NULL DEFAULT 'pending',
    "syncError" TEXT,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "Museum_pkey" PRIMARY KEY ("id")
);

-- CreateTable: Gallery
CREATE TABLE "Gallery" (
    "id" TEXT NOT NULL,
    "museumId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "galleryNumber" TEXT,
    "floor" TEXT,
    "wing" TEXT,
    "description" TEXT,
    "theme" TEXT,
    "nearbyGalleries" JSONB,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "Gallery_pkey" PRIMARY KEY ("id")
);

-- CreateTable: MuseumObject
CREATE TABLE "MuseumObject" (
    "id" TEXT NOT NULL,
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
    "pinX" DOUBLE PRECISION,
    "pinY" DOUBLE PRECISION,
    "pinVerified" BOOLEAN NOT NULL DEFAULT false,
    "primaryImageUrl" TEXT,
    "thumbnailUrl" TEXT,
    "dataSource" TEXT NOT NULL DEFAULT 'placeholder',
    "sourceUrl" TEXT,
    "confidence" DOUBLE PRECISION NOT NULL DEFAULT 0.5,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "MuseumObject_pkey" PRIMARY KEY ("id")
);

-- CreateTable: FloorplanImage
CREATE TABLE "FloorplanImage" (
    "id" TEXT NOT NULL,
    "museumId" TEXT NOT NULL,
    "floor" TEXT NOT NULL,
    "floorLabel" TEXT,
    "floorOrder" INTEGER NOT NULL DEFAULT 0,
    "imageUrl" TEXT NOT NULL,
    "imageWidth" INTEGER NOT NULL,
    "imageHeight" INTEGER NOT NULL,
    "wingName" TEXT,
    "description" TEXT,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "FloorplanImage_pkey" PRIMARY KEY ("id")
);

-- CreateTable: QrAnchor
CREATE TABLE "QrAnchor" (
    "id" TEXT NOT NULL,
    "museumId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "floor" TEXT NOT NULL,
    "locationName" TEXT NOT NULL,
    "locationHint" TEXT,
    "pinX" DOUBLE PRECISION,
    "pinY" DOUBLE PRECISION,
    "nearbyGalleries" JSONB,
    "directions" JSONB,
    "nearestStopSection" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "QrAnchor_pkey" PRIMARY KEY ("id")
);

-- CreateTable: AnchorEdge
CREATE TABLE "AnchorEdge" (
    "id" TEXT NOT NULL,
    "fromAnchorId" TEXT NOT NULL,
    "toAnchorId" TEXT NOT NULL,
    "walkingTimeSeconds" INTEGER NOT NULL,
    "distance" DOUBLE PRECISION,
    "direction" TEXT NOT NULL,
    "bidirectional" BOOLEAN NOT NULL DEFAULT true,
    "reverseDirection" TEXT,
    "edgeType" TEXT NOT NULL DEFAULT 'normal',
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "AnchorEdge_pkey" PRIMARY KEY ("id")
);

-- CreateTable: ContentVersion
CREATE TABLE "ContentVersion" (
    "id" TEXT NOT NULL,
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
    "syncedAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ContentVersion_pkey" PRIMARY KEY ("id")
);

-- CreateTable: VisitPlan
CREATE TABLE "VisitPlan" (
    "id" TEXT NOT NULL,
    "museumId" TEXT NOT NULL,
    "museumName" TEXT NOT NULL,
    "estimatedDurationMin" INTEGER NOT NULL,
    "preferences" JSONB,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "VisitPlan_pkey" PRIMARY KEY ("id")
);

-- CreateTable: VisitPlanStop
CREATE TABLE "VisitPlanStop" (
    "id" TEXT NOT NULL,
    "visitPlanId" TEXT NOT NULL,
    "order" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "sectionHint" TEXT NOT NULL,
    "durationMin" INTEGER NOT NULL,
    "shortSpokenText" TEXT NOT NULL,
    "walkingInstruction" TEXT NOT NULL,
    "arrivalSpoken" TEXT,
    "lookAtSpoken" TEXT,
    "contextSpoken" TEXT,
    "transitionSpoken" TEXT,
    "deeperSpoken" TEXT,
    "dataProvenance" TEXT NOT NULL DEFAULT 'placeholder',
    "provenanceSources" JSONB NOT NULL DEFAULT '[]',
    "provenanceConfidence" DOUBLE PRECISION NOT NULL DEFAULT 0.5,
    "provenanceNote" TEXT,
    "pinFloor" TEXT,
    "pinX" DOUBLE PRECISION,
    "pinY" DOUBLE PRECISION,

    CONSTRAINT "VisitPlanStop_pkey" PRIMARY KEY ("id")
);

-- CreateTable: VisitSession
CREATE TABLE "VisitSession" (
    "id" TEXT NOT NULL,
    "visitorId" TEXT NOT NULL,
    "visitPlanId" TEXT NOT NULL,
    "currentStopIndex" INTEGER NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'active',
    "startedAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastActiveAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMPTZ,

    CONSTRAINT "VisitSession_pkey" PRIMARY KEY ("id")
);

-- CreateTable: VisitorPreferences
CREATE TABLE "VisitorPreferences" (
    "id" TEXT NOT NULL,
    "visitorId" TEXT NOT NULL,
    "topics" JSONB NOT NULL DEFAULT '[]',
    "interests" JSONB NOT NULL DEFAULT '{}',
    "preferredDuration" INTEGER,
    "preferredPacing" TEXT,
    "skippedTopics" JSONB NOT NULL DEFAULT '[]',
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "VisitorPreferences_pkey" PRIMARY KEY ("id")
);

-- CreateTable: VisitBehavior
CREATE TABLE "VisitBehavior" (
    "id" TEXT NOT NULL,
    "visitorId" TEXT NOT NULL,
    "visitSessionId" TEXT NOT NULL,
    "stopId" TEXT,
    "behaviorType" TEXT NOT NULL,
    "topic" TEXT,
    "durationSeconds" INTEGER,
    "questionText" TEXT,
    "metadata" JSONB NOT NULL DEFAULT '{}',
    "timestamp" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "VisitBehavior_pkey" PRIMARY KEY ("id")
);

-- =============================================================================
-- UNIQUE CONSTRAINTS
-- =============================================================================

CREATE UNIQUE INDEX "Museum_externalId_key" ON "Museum"("externalId");
CREATE UNIQUE INDEX "Gallery_museumId_galleryNumber_key" ON "Gallery"("museumId", "galleryNumber");
CREATE UNIQUE INDEX "MuseumObject_museumId_externalId_key" ON "MuseumObject"("museumId", "externalId");
CREATE UNIQUE INDEX "MuseumObject_museumId_accessionNumber_key" ON "MuseumObject"("museumId", "accessionNumber");
CREATE UNIQUE INDEX "FloorplanImage_museumId_floor_key" ON "FloorplanImage"("museumId", "floor");
CREATE UNIQUE INDEX "QrAnchor_museumId_code_key" ON "QrAnchor"("museumId", "code");
CREATE UNIQUE INDEX "AnchorEdge_fromAnchorId_toAnchorId_key" ON "AnchorEdge"("fromAnchorId", "toAnchorId");
CREATE UNIQUE INDEX "ContentVersion_museumId_version_key" ON "ContentVersion"("museumId", "version");
CREATE UNIQUE INDEX "VisitPlanStop_visitPlanId_order_key" ON "VisitPlanStop"("visitPlanId", "order");
CREATE UNIQUE INDEX "VisitorPreferences_visitorId_key" ON "VisitorPreferences"("visitorId");

-- =============================================================================
-- INDEXES — Optimized for sub-50ms query performance
-- =============================================================================

-- Museum indexes
CREATE INDEX "Museum_externalId_idx" ON "Museum"("externalId");
CREATE INDEX "Museum_syncStatus_idx" ON "Museum"("syncStatus");
CREATE INDEX "Museum_city_country_idx" ON "Museum"("city", "country");
CREATE INDEX "Museum_lastSyncedAt_idx" ON "Museum"("lastSyncedAt");

-- Gallery indexes
CREATE INDEX "Gallery_museumId_idx" ON "Gallery"("museumId");
CREATE INDEX "Gallery_theme_idx" ON "Gallery"("theme");
CREATE INDEX "Gallery_museumId_floor_idx" ON "Gallery"("museumId", "floor");

-- MuseumObject indexes (hot path: objects for a museum)
CREATE INDEX "MuseumObject_museumId_idx" ON "MuseumObject"("museumId");
CREATE INDEX "MuseumObject_galleryId_idx" ON "MuseumObject"("galleryId");
CREATE INDEX "MuseumObject_isOnView_idx" ON "MuseumObject"("isOnView");
CREATE INDEX "MuseumObject_dataSource_idx" ON "MuseumObject"("dataSource");
CREATE INDEX "MuseumObject_museumId_isOnView_idx" ON "MuseumObject"("museumId", "isOnView");
CREATE INDEX "MuseumObject_museumId_department_idx" ON "MuseumObject"("museumId", "department");
CREATE INDEX "MuseumObject_museumId_period_idx" ON "MuseumObject"("museumId", "period");
CREATE INDEX "MuseumObject_museumId_galleryId_isOnView_idx" ON "MuseumObject"("museumId", "galleryId", "isOnView");

-- FloorplanImage indexes
CREATE INDEX "FloorplanImage_museumId_idx" ON "FloorplanImage"("museumId");
CREATE INDEX "FloorplanImage_museumId_floorOrder_idx" ON "FloorplanImage"("museumId", "floorOrder");

-- QrAnchor indexes
CREATE INDEX "QrAnchor_museumId_idx" ON "QrAnchor"("museumId");
CREATE INDEX "QrAnchor_code_idx" ON "QrAnchor"("code");
CREATE INDEX "QrAnchor_nearestStopSection_idx" ON "QrAnchor"("nearestStopSection");
CREATE INDEX "QrAnchor_museumId_isActive_idx" ON "QrAnchor"("museumId", "isActive");

-- AnchorEdge indexes
CREATE INDEX "AnchorEdge_fromAnchorId_idx" ON "AnchorEdge"("fromAnchorId");
CREATE INDEX "AnchorEdge_toAnchorId_idx" ON "AnchorEdge"("toAnchorId");
CREATE INDEX "AnchorEdge_edgeType_idx" ON "AnchorEdge"("edgeType");

-- ContentVersion indexes
CREATE INDEX "ContentVersion_museumId_idx" ON "ContentVersion"("museumId");
CREATE INDEX "ContentVersion_syncedAt_idx" ON "ContentVersion"("syncedAt");
CREATE INDEX "ContentVersion_museumId_syncedAt_idx" ON "ContentVersion"("museumId", "syncedAt");

-- VisitPlan indexes
CREATE INDEX "VisitPlan_museumId_idx" ON "VisitPlan"("museumId");
CREATE INDEX "VisitPlan_createdAt_idx" ON "VisitPlan"("createdAt");
CREATE INDEX "VisitPlan_museumId_createdAt_idx" ON "VisitPlan"("museumId", "createdAt");

-- VisitPlanStop indexes
CREATE INDEX "VisitPlanStop_visitPlanId_idx" ON "VisitPlanStop"("visitPlanId");

-- VisitSession indexes (hot path: active sessions)
CREATE INDEX "VisitSession_visitorId_idx" ON "VisitSession"("visitorId");
CREATE INDEX "VisitSession_visitPlanId_idx" ON "VisitSession"("visitPlanId");
CREATE INDEX "VisitSession_status_idx" ON "VisitSession"("status");
CREATE INDEX "VisitSession_visitorId_status_idx" ON "VisitSession"("visitorId", "status");
CREATE INDEX "VisitSession_visitorId_lastActiveAt_idx" ON "VisitSession"("visitorId", "lastActiveAt");
CREATE INDEX "VisitSession_status_lastActiveAt_idx" ON "VisitSession"("status", "lastActiveAt");

-- VisitorPreferences indexes
CREATE INDEX "VisitorPreferences_visitorId_idx" ON "VisitorPreferences"("visitorId");

-- VisitBehavior indexes (analytics hot path)
CREATE INDEX "VisitBehavior_visitorId_idx" ON "VisitBehavior"("visitorId");
CREATE INDEX "VisitBehavior_visitSessionId_idx" ON "VisitBehavior"("visitSessionId");
CREATE INDEX "VisitBehavior_behaviorType_idx" ON "VisitBehavior"("behaviorType");
CREATE INDEX "VisitBehavior_timestamp_idx" ON "VisitBehavior"("timestamp");
CREATE INDEX "VisitBehavior_visitorId_behaviorType_idx" ON "VisitBehavior"("visitorId", "behaviorType");
CREATE INDEX "VisitBehavior_visitSessionId_timestamp_idx" ON "VisitBehavior"("visitSessionId", "timestamp");

-- =============================================================================
-- FOREIGN KEYS
-- =============================================================================

ALTER TABLE "Gallery" ADD CONSTRAINT "Gallery_museumId_fkey"
    FOREIGN KEY ("museumId") REFERENCES "Museum"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "MuseumObject" ADD CONSTRAINT "MuseumObject_museumId_fkey"
    FOREIGN KEY ("museumId") REFERENCES "Museum"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "MuseumObject" ADD CONSTRAINT "MuseumObject_galleryId_fkey"
    FOREIGN KEY ("galleryId") REFERENCES "Gallery"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "FloorplanImage" ADD CONSTRAINT "FloorplanImage_museumId_fkey"
    FOREIGN KEY ("museumId") REFERENCES "Museum"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "QrAnchor" ADD CONSTRAINT "QrAnchor_museumId_fkey"
    FOREIGN KEY ("museumId") REFERENCES "Museum"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "AnchorEdge" ADD CONSTRAINT "AnchorEdge_fromAnchorId_fkey"
    FOREIGN KEY ("fromAnchorId") REFERENCES "QrAnchor"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "AnchorEdge" ADD CONSTRAINT "AnchorEdge_toAnchorId_fkey"
    FOREIGN KEY ("toAnchorId") REFERENCES "QrAnchor"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "ContentVersion" ADD CONSTRAINT "ContentVersion_museumId_fkey"
    FOREIGN KEY ("museumId") REFERENCES "Museum"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "VisitPlanStop" ADD CONSTRAINT "VisitPlanStop_visitPlanId_fkey"
    FOREIGN KEY ("visitPlanId") REFERENCES "VisitPlan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "VisitSession" ADD CONSTRAINT "VisitSession_visitPlanId_fkey"
    FOREIGN KEY ("visitPlanId") REFERENCES "VisitPlan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "VisitBehavior" ADD CONSTRAINT "VisitBehavior_visitSessionId_fkey"
    FOREIGN KEY ("visitSessionId") REFERENCES "VisitSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;
