-- Usuários, permissões, autoria e saldo de tratamentos.
-- Migration 100% ADITIVA e idempotente: não remove nem altera colunas/dados existentes.

DO $$ BEGIN
  CREATE TYPE "UserRole" AS ENUM ('ADMIN', 'COMERCIAL');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS "User" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "username" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "role" "UserRole" NOT NULL DEFAULT 'COMERCIAL',
    "jobTitle" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "lastLoginAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "User_username_key" ON "User"("username");
CREATE INDEX IF NOT EXISTS "User_isActive_idx" ON "User"("isActive");

-- Autoria (quem criou cada registro)
ALTER TABLE "Appointment" ADD COLUMN IF NOT EXISTS "createdById" TEXT, ADD COLUMN IF NOT EXISTS "createdByName" TEXT;
ALTER TABLE "BlockedTime" ADD COLUMN IF NOT EXISTS "createdById" TEXT, ADD COLUMN IF NOT EXISTS "createdByName" TEXT;
ALTER TABLE "ClinicalEvolution" ADD COLUMN IF NOT EXISTS "createdById" TEXT, ADD COLUMN IF NOT EXISTS "createdByName" TEXT;
ALTER TABLE "ClinicalEvolutionPlan" ADD COLUMN IF NOT EXISTS "createdById" TEXT, ADD COLUMN IF NOT EXISTS "createdByName" TEXT;
ALTER TABLE "ClinicalEvolutionSession" ADD COLUMN IF NOT EXISTS "createdById" TEXT, ADD COLUMN IF NOT EXISTS "createdByName" TEXT;
ALTER TABLE "EvaluationConversion" ADD COLUMN IF NOT EXISTS "createdById" TEXT, ADD COLUMN IF NOT EXISTS "createdByName" TEXT;
ALTER TABLE "FinancialTransaction" ADD COLUMN IF NOT EXISTS "createdById" TEXT, ADD COLUMN IF NOT EXISTS "createdByName" TEXT;
ALTER TABLE "InventoryMovement" ADD COLUMN IF NOT EXISTS "createdById" TEXT, ADD COLUMN IF NOT EXISTS "createdByName" TEXT;
ALTER TABLE "Patient" ADD COLUMN IF NOT EXISTS "createdById" TEXT, ADD COLUMN IF NOT EXISTS "createdByName" TEXT;
ALTER TABLE "PatientConsentDocument" ADD COLUMN IF NOT EXISTS "createdById" TEXT, ADD COLUMN IF NOT EXISTS "createdByName" TEXT;
ALTER TABLE "PatientContract" ADD COLUMN IF NOT EXISTS "createdById" TEXT, ADD COLUMN IF NOT EXISTS "createdByName" TEXT;
ALTER TABLE "PatientImageAuthorization" ADD COLUMN IF NOT EXISTS "createdById" TEXT, ADD COLUMN IF NOT EXISTS "createdByName" TEXT;
ALTER TABLE "PatientPhoto" ADD COLUMN IF NOT EXISTS "createdById" TEXT, ADD COLUMN IF NOT EXISTS "createdByName" TEXT;
ALTER TABLE "PostProcedureTask" ADD COLUMN IF NOT EXISTS "createdById" TEXT, ADD COLUMN IF NOT EXISTS "createdByName" TEXT;
ALTER TABLE "Sale" ADD COLUMN IF NOT EXISTS "createdById" TEXT, ADD COLUMN IF NOT EXISTS "createdByName" TEXT;
ALTER TABLE "StructuredClinicalEvolution" ADD COLUMN IF NOT EXISTS "createdById" TEXT, ADD COLUMN IF NOT EXISTS "createdByName" TEXT;
ALTER TABLE "TreatmentPlan" ADD COLUMN IF NOT EXISTS "createdById" TEXT, ADD COLUMN IF NOT EXISTS "createdByName" TEXT;

-- Auditoria por usuário
ALTER TABLE "AuditLog" ADD COLUMN IF NOT EXISTS "userId" TEXT;
CREATE INDEX IF NOT EXISTS "AuditLog_userName_createdAt_idx" ON "AuditLog"("userName", "createdAt");

-- Saldo de tratamento (sessões, UI, ml...)
ALTER TABLE "ClinicalEvolutionPlan"
  ADD COLUMN IF NOT EXISTS "unit" TEXT NOT NULL DEFAULT 'SESSAO',
  ADD COLUMN IF NOT EXISTS "totalAmount" DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS "usedAmount" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "ClinicalEvolutionSession" ADD COLUMN IF NOT EXISTS "amountUsed" DOUBLE PRECISION;

-- Preenche o saldo dos tratamentos já existentes a partir das sessões (sem alterar as sessões)
UPDATE "ClinicalEvolutionPlan"
   SET "totalAmount" = "totalSessions",
       "usedAmount"  = "completedSessions"
 WHERE "totalAmount" IS NULL;

CREATE INDEX IF NOT EXISTS "PostProcedureTask_status_dueDate_idx" ON "PostProcedureTask"("status", "dueDate");
