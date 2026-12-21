-- Ligações atendidas passam a ser informadas no fechamento do dia. Migration ADITIVA.
ALTER TABLE "DailyReport" ADD COLUMN IF NOT EXISTS "answeredCalls" INTEGER NOT NULL DEFAULT 0;
