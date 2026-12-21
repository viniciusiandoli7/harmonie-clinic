// Regras de comissão do contrato comercial (Anexo I). Rodar com: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { commissionRate, computeCommissions } from "../src/lib/commission.ts";

const seller = (name, overrides = {}) => ({
  sellerName: name,
  eligible: 0,
  answeredCalls: 0,
  attendances: 0,
  opportunities: 0,
  conversions: 0,
  paidConsultations: 0,
  feedbacks: 0,
  ...overrides,
});

const bonus = (result, name, key) => result.sellers.find((s) => s.sellerName === name).bonuses.filter((b) => b.key === key);

test("faixa de comissão pelo total do mês (não progressiva)", () => {
  assert.equal(commissionRate(0), 0.06);
  assert.equal(commissionRate(19999.99), 0.06);
  assert.equal(commissionRate(20000), 0.07);
  assert.equal(commissionRate(30000), 0.08);
  assert.equal(commissionRate(40000), 0.09);
  assert.equal(commissionRate(50000), 0.1);
  assert.equal(commissionRate(-500), 0.06);
});

test("comissão = total elegível x faixa atingida", () => {
  const result = computeCommissions([seller("Vanessa", { eligible: 35000 })]);
  assert.equal(result.sellers[0].rate, 0.08);
  assert.equal(result.sellers[0].commission, 2800);
  assert.deepEqual(result.sellers[0].nextTier, { min: 40000, rate: 0.09, missing: 5000 });
});

test("prêmios de R$ 1.000 não se acumulam", () => {
  const result = computeCommissions([
    seller("Vinicius", { eligible: 50000 }),
    seller("Vanessa", { eligible: 40000 }),
  ]);
  assert.equal(result.collective, 90000);
  assert.equal(bonus(result, "Vinicius", "desempenhoExcepcional").length, 1);
  assert.equal(bonus(result, "Vinicius", "supermetaColetiva").length, 0);
  assert.equal(bonus(result, "Vanessa", "supermetaColetiva").length, 1);
  assert.equal(bonus(result, "Vanessa", "desempenhoExcepcional").length, 0);
});

test("empate positivo divide o prêmio; zero não premia", () => {
  const tie = computeCommissions([
    seller("Vinicius", { answeredCalls: 10 }),
    seller("Vanessa", { answeredCalls: 10 }),
  ]);
  assert.equal(bonus(tie, "Vinicius", "ligacoes")[0].value, 25);
  assert.equal(bonus(tie, "Vanessa", "ligacoes")[0].value, 25);

  const zero = computeCommissions([seller("Vinicius"), seller("Vanessa")]);
  assert.equal(bonus(zero, "Vinicius", "ligacoes").length, 0);
});

test("conversão só conta com 15 oportunidades ou mais", () => {
  const result = computeCommissions([
    seller("Vinicius", { opportunities: 14, conversions: 14 }),
    seller("Vanessa", { opportunities: 15, conversions: 5 }),
  ]);
  assert.equal(bonus(result, "Vinicius", "conversao").length, 0);
  assert.equal(bonus(result, "Vanessa", "conversao")[0].value, 100);
});

test("feedbacks: R$ 50 a cada 6 válidos", () => {
  const result = computeCommissions([seller("Vanessa", { feedbacks: 13 })]);
  assert.equal(bonus(result, "Vanessa", "feedbacks")[0].value, 100);
});
