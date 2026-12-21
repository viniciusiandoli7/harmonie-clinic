-- Ciclo comercial e meta definidos pela Dra. Migration ADITIVA.
CREATE TABLE IF NOT EXISTS "CommercialCycle" (
    "id" TEXT NOT NULL,
    "start" TIMESTAMP(3) NOT NULL,
    "end" TIMESTAMP(3) NOT NULL,
    "goal" DOUBLE PRECISION NOT NULL,
    "createdByName" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CommercialCycle_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "CommercialCycle_start_end_idx" ON "CommercialCycle"("start", "end");
