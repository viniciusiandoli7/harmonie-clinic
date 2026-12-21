/**
 * Rótulos em português para os valores internos (enums, códigos) que chegam do banco.
 * Use `ptLabel(valor)` sempre que um desses códigos for aparecer na tela.
 */
const LABELS: Record<string, string> = {
  // Agenda
  SCHEDULED: "Agendado",
  CONFIRMED: "Confirmado",
  COMPLETED: "Realizado",
  NO_SHOW: "Faltou",
  RESCHEDULED: "Remarcado",
  CANCELED: "Cancelado",
  CANCELLED: "Cancelado",
  RETURN: "Retorno",
  FIT_IN: "Encaixe",
  // Pagamentos e financeiro
  PENDING: "Pendente",
  PAID: "Pago",
  PARTIAL: "Parcial",
  OVERDUE: "Vencido",
  INCOME: "Entrada",
  EXPENSE: "Saída",
  CREDIT_CARD: "Cartão de crédito",
  DEBIT_CARD: "Cartão de débito",
  PIX: "Pix",
  CASH: "Dinheiro",
  BANK_SLIP: "Boleto",
  BANK_TRANSFER: "Transferência",
  CARTAO_CREDITO: "Cartão de crédito",
  CARTAO_DEBITO: "Cartão de débito",
  DINHEIRO: "Dinheiro",
  // Documentos
  SIGNED: "Assinado",
  REVOKED: "Revogado",
  EXPIRED: "Expirado",
  DRAFT: "Rascunho",
  SENT: "Enviado",
  // Planos, tarefas e histórico
  ACTIVE: "Ativo",
  INACTIVE: "Inativo",
  OPEN: "Em aberto",
  CLOSED: "Encerrado",
  DONE: "Concluído",
  TODO: "A fazer",
  IN_PROGRESS: "Em andamento",
  PLANNED: "Planejado",
  SKIPPED: "Pulado",
  FOLLOW_UP: "Acompanhamento",
  SUCCESS: "Concluído",
  FAILED: "Falhou",
  DISPONIVEL: "Disponível",
  LOCAL: "Neste computador",
  CLOUD: "Nuvem",
  // Tipos de registro na linha do tempo
  APPOINTMENT: "Consulta",
  SALE: "Venda",
  EVOLUTION: "Evolução",
  CONTRACT: "Contrato",
  CONSENT: "Termo",
  PAYMENT: "Pagamento",
  NOTE: "Anotação",
  PHOTO: "Foto",
  ANAMNESIS: "Anamnese",
  // Papéis
  ADMIN: "Administração",
  COMERCIAL: "Comercial",
  // CRM (valor gravado antigo → texto da tela)
  "Novo Lead": "Novo contato",
};

export function ptLabel(value?: string | null, fallback = "—") {
  if (!value) return fallback;
  return LABELS[value] ?? LABELS[value.toUpperCase()] ?? value;
}
