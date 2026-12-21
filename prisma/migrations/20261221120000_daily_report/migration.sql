-- Fechamento diário da comercial. Migration 100% ADITIVA e idempotente.
CREATE TABLE IF NOT EXISTS "DailyReport" (
    "id" TEXT NOT NULL,
    "sellerId" TEXT,
    "sellerName" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "cycleStart" TIMESTAMP(3),
    "cycleEnd" TIMESTAMP(3),
    "cycleGoal" DOUBLE PRECISION,
    "videoPosted" BOOLEAN NOT NULL DEFAULT false,
    "newContacts" INTEGER NOT NULL DEFAULT 0,
    "recoveryCalls" TEXT,
    "broadcastDone" BOOLEAN NOT NULL DEFAULT false,
    "broadcastNotes" TEXT,
    "pendingJson" JSONB,
    "notes" TEXT,
    "summaryJson" JSONB,
    "submittedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "DailyReport_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "DailyReport_sellerName_date_key" ON "DailyReport"("sellerName", "date");
CREATE INDEX IF NOT EXISTS "DailyReport_date_idx" ON "DailyReport"("date");
