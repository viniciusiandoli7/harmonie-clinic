-- Comercial (comissões, ligações, feedbacks), lembretes e visto por link.
-- Migration 100% ADITIVA e idempotente.

ALTER TABLE "Sale" ADD COLUMN IF NOT EXISTS "sellerId" TEXT, ADD COLUMN IF NOT EXISTS "sellerName" TEXT;
CREATE INDEX IF NOT EXISTS "Sale_sellerId_idx" ON "Sale"("sellerId");
-- Vendas já existentes: o vendedor é quem criou (quando houver autoria)
UPDATE "Sale" SET "sellerId" = "createdById", "sellerName" = "createdByName" WHERE "sellerName" IS NULL AND "createdByName" IS NOT NULL;

ALTER TABLE "Appointment" ADD COLUMN IF NOT EXISTS "reminderSentAt" TIMESTAMP(3);

ALTER TABLE "ClinicalEvolutionSession" ADD COLUMN IF NOT EXISTS "signToken" TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS "ClinicalEvolutionSession_signToken_key" ON "ClinicalEvolutionSession"("signToken");

ALTER TABLE "EvaluationConversion" ADD COLUMN IF NOT EXISTS "sellerId" TEXT, ADD COLUMN IF NOT EXISTS "sellerName" TEXT;

CREATE TABLE IF NOT EXISTS "CommercialCall" (
    "id" TEXT NOT NULL,
    "sellerId" TEXT,
    "sellerName" TEXT NOT NULL,
    "patientId" TEXT,
    "contactName" TEXT,
    "phone" TEXT,
    "answered" BOOLEAN NOT NULL DEFAULT true,
    "outcome" TEXT,
    "notes" TEXT,
    "calledAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CommercialCall_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "CommercialCall_sellerName_calledAt_idx" ON "CommercialCall"("sellerName", "calledAt");
CREATE INDEX IF NOT EXISTS "CommercialCall_patientId_idx" ON "CommercialCall"("patientId");

CREATE TABLE IF NOT EXISTS "InternalFeedback" (
    "id" TEXT NOT NULL,
    "sellerId" TEXT,
    "sellerName" TEXT NOT NULL,
    "patientId" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "rating" INTEGER,
    "approved" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "InternalFeedback_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "InternalFeedback_sellerName_createdAt_idx" ON "InternalFeedback"("sellerName", "createdAt");
CREATE INDEX IF NOT EXISTS "InternalFeedback_patientId_idx" ON "InternalFeedback"("patientId");

CREATE TABLE IF NOT EXISTS "CommissionClosing" (
    "id" TEXT NOT NULL,
    "month" TEXT NOT NULL,
    "sellerName" TEXT NOT NULL,
    "sellerId" TEXT,
    "eligible" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "rate" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "commission" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "bonus" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "total" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "detailsJson" JSONB,
    "status" TEXT NOT NULL DEFAULT 'APPROVED',
    "approvedBy" TEXT,
    "approvedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "notes" TEXT,
    CONSTRAINT "CommissionClosing_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "CommissionClosing_month_sellerName_key" ON "CommissionClosing"("month", "sellerName");
CREATE INDEX IF NOT EXISTS "CommissionClosing_month_idx" ON "CommissionClosing"("month");
