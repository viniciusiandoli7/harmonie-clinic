import { randomUUID } from "crypto";
import { safeExecute, safeQuery } from "@/lib/safeSql";
import { contractMetadataColumnsAvailable } from "@/lib/contractStorage";
import { normalizeTreatmentUnit } from "@/lib/treatmentUnits";

export type RawSaleItem = {
  description: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  observation?: string;
  /** Unidade do saldo (SESSAO, UI, ML...) */
  unit?: string;
  /** Quantidade contratada na unidade (ex.: 150 UI). Padrão: quantity. */
  amount?: number;
};

export type NormalizedPayment = {
  method: string;
  originalMethod: string;
  amount: number;
  installments: number;
};

type PrismaLike = {
  $executeRawUnsafe: (query: string, ...values: any[]) => Promise<any>;
  $queryRawUnsafe: (query: string, ...values: any[]) => Promise<any>;
};

async function strictExecute(client: PrismaLike, query: string, ...values: any[]) {
  return client.$executeRawUnsafe(query, ...values);
}

async function cleanupFailedSaleCore(client: PrismaLike, saleId: string, financialTransactionId: string) {
  // Limpeza compensatória para impedir venda/financeiro órfãos quando uma
  // etapa crítica do fechamento falha antes da criação do contrato.
  await safeExecute(client, `DELETE FROM "FinancialInstallment" WHERE "saleId" = $1 OR "transactionId" = $2`, saleId, financialTransactionId);
  await safeExecute(client, `DELETE FROM "FinancialTransaction" WHERE "id" = $1 OR "saleId" = $2`, financialTransactionId, saleId);
  await safeExecute(client, `DELETE FROM "SalePayment" WHERE "saleId" = $1`, saleId);
  await safeExecute(client, `DELETE FROM "SaleItem" WHERE "saleId" = $1`, saleId);
  await safeExecute(client, `DELETE FROM "Sale" WHERE "id" = $1`, saleId);
}

async function getOrCreateProfessional(client: PrismaLike, commissionPct: number) {
  const id = "mariana_id";
  const existing = await safeQuery<{ id: string }>(client, `SELECT "id" FROM "Professional" WHERE "id" = $1 LIMIT 1`, id);
  if (!existing[0]) {
    await safeExecute(
      client,
      `INSERT INTO "Professional" ("id", "name", "commission", "isActive", "createdAt", "updatedAt") VALUES ($1, $2, $3, true, NOW(), NOW())`,
      id,
      "Dra. Mariana Carmona",
      commissionPct / 100
    );
  } else {
    await safeExecute(
      client,
      `UPDATE "Professional" SET "name" = $2, "commission" = $3, "isActive" = true, "updatedAt" = NOW() WHERE "id" = $1`,
      id,
      "Dra. Mariana Carmona",
      commissionPct / 100
    );
  }
  return { id };
}

async function getOrCreateTreatment(client: PrismaLike) {
  const name = "Procedimentos Estéticos";
  const rows = await safeQuery<{ id: string }>(client, `SELECT "id" FROM "Treatment" WHERE "name" = $1 ORDER BY "createdAt" ASC LIMIT 1`, name);
  if (rows[0]?.id) return rows[0];

  const id = randomUUID();
  await safeExecute(client, `INSERT INTO "Treatment" ("id", "name", "template", "standardPrice", "averageCost", "averageDurationMinutes", "requiresTerm", "isActive", "createdAt", "updatedAt") VALUES ($1, $2, $3, 0, 0, 60, true, true, NOW(), NOW())`, id, name, "Contrato de prestação de serviços estéticos.");

  const created = await safeQuery<{ id: string }>(client, `SELECT "id" FROM "Treatment" WHERE "id" = $1 LIMIT 1`, id);
  return created[0] || { id };
}


async function createSaleFinancialTransaction(client: PrismaLike, input: {
  financialTransactionId: string;
  saleId: string;
  patientId: string;
  generalTreatmentName: string;
  finalTotal: number;
  subtotal: number;
  commissionValue: number;
  operationalCost: number;
  professionalValue: number;
  clinicProfit: number;
  pendingAmount: number;
  payments: NormalizedPayment[];
  bodyNotes?: string | null;
}) {
  const status = input.pendingAmount <= 0.01 ? "PAID" : "PENDING";
  const paidAt = input.pendingAmount <= 0.01 ? new Date() : null;
  const paymentMethod = input.payments.length ? input.payments.map((p) => p.method).join(" + ") : null;
  const description = `Venda: ${input.generalTreatmentName}`;

  try {
    await strictExecute(
      client,
      `INSERT INTO "FinancialTransaction" ("id", "type", "category", "description", "amount", "grossAmount", "feeAmount", "netAmount", "commissionAmount", "operationalCost", "professionalValue", "clinicProfit", "profit", "patientId", "saleId", "date", "status", "paidAt", "paymentMethod", "notes", "createdAt", "updatedAt") VALUES ($1, 'INCOME', 'Procedimento', $2, $3, $4, 0, $5, $6, $7, $8, $9, $10, $11, $12, NOW(), $13, $14, $15, $16, NOW(), NOW())`,
      input.financialTransactionId,
      description,
      input.finalTotal,
      input.subtotal,
      input.finalTotal,
      input.commissionValue,
      input.operationalCost,
      input.professionalValue,
      input.clinicProfit,
      input.clinicProfit,
      input.patientId,
      input.saleId,
      status,
      paidAt,
      paymentMethod,
      input.bodyNotes || null
    );
    return;
  } catch (fullError) {
    console.warn("Inserção financeira completa falhou; tentando fallback mínimo:", fullError);
  }

  await strictExecute(
    client,
    `INSERT INTO "FinancialTransaction" ("id", "type", "category", "description", "amount", "patientId", "saleId", "date", "status", "paidAt", "paymentMethod", "notes", "createdAt", "updatedAt") VALUES ($1, 'INCOME', 'Procedimento', $2, $3, $4, $5, NOW(), $6, $7, $8, $9, NOW(), NOW())`,
    input.financialTransactionId,
    description,
    input.finalTotal,
    input.patientId,
    input.saleId,
    status,
    paidAt,
    paymentMethod,
    input.bodyNotes || null
  );
}


export async function closeSaleRaw(client: PrismaLike, input: {
  patientId: string;
  subtotal: number;
  discount: number;
  finalTotal: number;
  payments: NormalizedPayment[];
  normalizedItems: RawSaleItem[];
  clinicCommissionPct: number;
  commissionValue: number;
  operationalCost: number;
  clinicProfit: number;
  professionalValue: number;
  pendingAmount: number;
  generalTreatmentName: string;
  contractToken: string;
  contractNumber: string;
  validUntil: Date;
  contractHtml: string;
  bodyNotes?: string | null;
  goals?: string | null;
  actor?: { id: string | null; name: string } | null;
  // Vendedor(a) responsável pela venda (comissão). Padrão: quem fechou.
  seller?: { id: string | null; name: string } | null;
}) {
  const actorId = input.actor?.id ?? null;
  const actorName = input.actor?.name ?? null;

  const professional = await getOrCreateProfessional(client, input.clinicCommissionPct);
  const treatment = await getOrCreateTreatment(client);

  const saleId = randomUUID();
  await strictExecute(
    client,
    `INSERT INTO "Sale" ("id", "patientId", "professionalId", "serviceId", "price", "discount", "finalPrice", "createdAt", "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, $7, NOW(), NOW())`,
    saleId,
    input.patientId,
    professional.id,
    treatment.id,
    input.subtotal,
    input.discount,
    input.finalTotal
  );

  for (const payment of input.payments) {
    await safeExecute(
      client,
      `INSERT INTO "SalePayment" ("id", "saleId", "amount", "method", "createdAt") VALUES ($1, $2, $3, $4, NOW())`,
      randomUUID(),
      saleId,
      payment.amount,
      payment.method
    );
  }

  for (const item of input.normalizedItems) {
    await safeExecute(
      client,
      `INSERT INTO "SaleItem" ("id", "saleId", "professionalId", "productName", "quantity", "unitPrice", "totalPrice", "commission") VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      randomUUID(),
      saleId,
      professional.id,
      `${item.description}${item.observation ? ` (${item.observation})` : ""}`,
      item.quantity,
      item.unitPrice,
      item.totalPrice,
      Math.round(item.totalPrice * (input.clinicCommissionPct / 100) * 100) / 100
    );
  }

  const financialTransactionId = randomUUID();
  await createSaleFinancialTransaction(client, {
    financialTransactionId,
    saleId,
    patientId: input.patientId,
    generalTreatmentName: input.generalTreatmentName,
    finalTotal: input.finalTotal,
    subtotal: input.subtotal,
    commissionValue: input.commissionValue,
    operationalCost: input.operationalCost,
    professionalValue: input.professionalValue,
    clinicProfit: input.clinicProfit,
    pendingAmount: input.pendingAmount,
    payments: input.payments,
    bodyNotes: input.bodyNotes || null,
  });

  for (let index = 0; index < input.payments.length; index += 1) {
    const payment = input.payments[index];
    await safeExecute(
      client,
      `INSERT INTO "FinancialInstallment" ("id", "transactionId", "saleId", "patientId", "description", "installmentNumber", "totalInstallments", "amount", "feeAmount", "netAmount", "dueDate", "status", "paidAt", "paymentMethod", "createdAt", "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 0, $9, NOW(), 'PAID', NOW(), $10, NOW(), NOW())`,
      randomUUID(),
      financialTransactionId,
      saleId,
      input.patientId,
      `Venda: ${input.generalTreatmentName} (${index + 1}/${input.payments.length})`,
      index + 1,
      input.payments.length,
      payment.amount,
      payment.amount,
      payment.method
    );
  }

  if (input.pendingAmount > 0.01) {
    await safeExecute(
      client,
      `INSERT INTO "FinancialInstallment" ("id", "transactionId", "saleId", "patientId", "description", "installmentNumber", "totalInstallments", "amount", "feeAmount", "netAmount", "dueDate", "status", "paymentMethod", "createdAt", "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 0, $9, NOW(), 'PENDING', NULL, NOW(), NOW())`,
      randomUUID(),
      financialTransactionId,
      saleId,
      input.patientId,
      `Saldo pendente: ${input.generalTreatmentName}`,
      input.payments.length + 1,
      input.payments.length + 1,
      input.pendingAmount,
      input.pendingAmount
    );
  }

  const contractId = randomUUID();
  const hasContractMetadataColumns = await contractMetadataColumnsAvailable(client);

  try {
    if (hasContractMetadataColumns) {
      await strictExecute(
        client,
        `INSERT INTO "PatientContract" ("id", "patientId", "title", "content", "total", "token", "contractNumber", "validUntil", "itemsJson", "status", "signatureName", "signatureImage", "createdAt", "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, 'PENDING', NULL, NULL, NOW(), NOW())`,
        contractId,
        input.patientId,
        `Contrato - ${new Date().toLocaleDateString("pt-BR")}`,
        input.contractHtml,
        input.finalTotal,
        input.contractToken,
        input.contractNumber,
        input.validUntil,
        JSON.stringify(input.normalizedItems)
      );
    } else {
      // Compatibilidade com produção ainda sem a migration de contractNumber/validUntil.
      // O número e a validade continuam incorporados ao HTML e são reconstruídos
      // deterministicamente nas APIs de leitura.
      await strictExecute(
        client,
        `INSERT INTO "PatientContract" ("id", "patientId", "title", "content", "total", "token", "itemsJson", "status", "signatureName", "signatureImage", "createdAt", "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, 'PENDING', NULL, NULL, NOW(), NOW())`,
        contractId,
        input.patientId,
        `Contrato - ${new Date().toLocaleDateString("pt-BR")}`,
        input.contractHtml,
        input.finalTotal,
        input.contractToken,
        JSON.stringify(input.normalizedItems)
      );
    }
  } catch (contractError) {
    await cleanupFailedSaleCore(client, saleId, financialTransactionId);
    throw contractError;
  }

  for (const item of input.normalizedItems) {
    const unit = normalizeTreatmentUnit(item.unit);
    const totalAmount = Number(item.amount ?? item.quantity) || item.quantity || 1;
    await safeExecute(
      client,
      `INSERT INTO "ClinicalEvolutionPlan" ("id", "patientId", "treatmentName", "packageName", "totalSessions", "completedSessions", "status", "goals", "notes", "unit", "totalAmount", "usedAmount", "createdById", "createdByName", "createdAt", "updatedAt") VALUES ($1, $2, $3, $4, $5, 0, 'ACTIVE', $6, $7, $8, $9, 0, $10, $11, NOW(), NOW())`,
      randomUUID(),
      input.patientId,
      item.description,
      item.observation || "Sessão avulsa",
      unit === "SESSAO" ? Math.max(1, Math.round(totalAmount)) : item.quantity,
      input.goals || "Definido no fechamento da venda.",
      input.bodyNotes || null,
      unit,
      totalAmount,
      actorId,
      actorName
    );
  }

  await safeExecute(
    client,
    `INSERT INTO "ClinicalEvolution" ("id", "patientId", "content", "type", "important", "createdById", "createdByName", "createdAt", "updatedAt") VALUES ($1, $2, $3, 'SALE_RECORD', true, $4, $5, NOW(), NOW())`,
    randomUUID(),
    input.patientId,
    `VENDA FECHADA: ${input.generalTreatmentName}. Total: R$ ${input.finalTotal.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}.`,
    actorId,
    actorName
  );

  // Autoria: vincula a venda, o contrato e o financeiro à conta que fechou a venda.
  const seller = input.seller?.name ? input.seller : actorName ? { id: actorId, name: actorName } : null;
  if (seller) {
    await safeExecute(client, `UPDATE "Sale" SET "sellerId" = $2, "sellerName" = $3 WHERE "id" = $1`, saleId, seller.id, seller.name);
  }

  if (actorName) {
    await safeExecute(client, `UPDATE "Sale" SET "createdById" = $2, "createdByName" = $3 WHERE "id" = $1`, saleId, actorId, actorName);
    await safeExecute(client, `UPDATE "PatientContract" SET "createdById" = $2, "createdByName" = $3 WHERE "id" = $1`, contractId, actorId, actorName);
    await safeExecute(client, `UPDATE "FinancialTransaction" SET "createdById" = $2, "createdByName" = $3 WHERE "saleId" = $1`, saleId, actorId, actorName);
  }

  await safeExecute(
    client,
    `INSERT INTO "AuditLog" ("id", "action", "entity", "entityId", "description", "userName", "userId", "afterJson", "createdAt") VALUES ($1, 'CREATE', 'Sale', $2, $3, $4, $5, $6::jsonb, NOW())`,
    randomUUID(),
    saleId,
    `Venda fechada: ${input.generalTreatmentName}`,
    actorName || "Sistema",
    actorId,
    JSON.stringify({ saleId, patientId: input.patientId, finalTotal: input.finalTotal, payments: input.payments, items: input.normalizedItems })
  );

  return {
    sale: { id: saleId },
    contract: { id: contractId, token: input.contractToken, contractNumber: input.contractNumber, validUntil: input.validUntil },
    financialTransaction: { id: financialTransactionId },
  };
}
