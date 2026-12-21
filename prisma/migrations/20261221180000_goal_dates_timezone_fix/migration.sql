-- Correção de dados (não altera estrutura, não apaga nada).
-- Metas gravadas por SQL com o banco em America/Sao_Paulo ficaram 3h antes:
-- meia-noite virou 21:00 do dia anterior. Só linhas com exatamente 21:00:00
-- (a marca do bug) são ajustadas; datas criadas pela tela nunca têm esse horário.
UPDATE "BusinessGoal" SET "startDate" = "startDate" + interval '3 hours' WHERE "startDate"::time = '21:00:00';
UPDATE "BusinessGoal" SET "endDate" = "endDate" + interval '3 hours' WHERE "endDate"::time = '21:00:00';
