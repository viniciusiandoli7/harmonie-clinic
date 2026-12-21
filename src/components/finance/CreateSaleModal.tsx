"use client";

import { ptLabel } from "@/lib/labels";
import { useState, useEffect } from "react";
import { X, ShoppingCart, Plus, Trash2, Smartphone } from "lucide-react";
import { useRouter } from "next/navigation";
import { buildContractHtml } from "@/lib/contracts";
import { generateContractPdf } from "@/lib/contractPdf";
import { CONTRACTOR_INFO } from "@/lib/contractLegalCore";
import { TREATMENT_UNITS, guessUnitFromName, unitShort } from "@/lib/treatmentUnits";
import { useSellers } from "@/hooks/useSellers";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { CLINIC_PROCEDURES } from "@/constants/procedures";

interface Props { open: boolean; onClose: () => void; patient: any; }

const TREATMENTS = CLINIC_PROCEDURES;
const PROFESSIONALS = ["Dra. Mariana Carmona"];

export default function CreateSaleModal({ open, onClose, patient }: Props) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  const [cart, setCart] = useState<any[]>([]);
  const [treatment, setTreatment] = useState("");
  const [professional, setProfessional] = useState(PROFESSIONALS[0]);
  const [price, setPrice] = useState<number | "">("");
  const [qty, setQty] = useState<number | "">(1);
  const [observation, setObservation] = useState("");
  // Saldo que a paciente terá para usar (ex.: Botox 150 UI). Sessões = quantidade.
  const [unit, setUnit] = useState("SESSAO");
  const [amount, setAmount] = useState<number | "">("");

  const [discount, setDiscount] = useState<number | "">("");
  const sellers = useSellers();
  const currentUser = useCurrentUser();
  const [sellerId, setSellerId] = useState("");
  // Comercial vende em nome próprio por padrão; a Dra. escolhe a comercial (ou nenhuma).
  const sellerValue = sellerId || (!currentUser.isAdmin && currentUser.id ? currentUser.id : "");
  
  const [paymentsList, setPaymentsList] = useState<Array<{method: string, amount: number, installments: number}>>([]);
  const [currentMethod, setCurrentMethod] = useState("PIX");
  const [currentAmount, setCurrentAmount] = useState<number | "">("");

  const subtotal = cart.reduce((acc, item) => acc + (item.price * item.quantity), 0);
  const numDiscount = Number(discount) || 0;
  const finalTotal = Math.max(0, subtotal - numDiscount);
  
  const totalPaid = paymentsList.reduce((acc, p) => acc + p.amount, 0);
  const remaining = Math.max(0, finalTotal - totalPaid);

  // Variável de controle para o botão "Ficar Verde"
  const canFinalize = cart.length > 0 && remaining <= 0.01 && finalTotal > 0;

  useEffect(() => { setCurrentAmount(remaining > 0 ? remaining : ""); }, [remaining]);

  const handleAddItem = () => {
    if (!treatment || !price) return alert("Selecione o procedimento e insira o preço.");
    if (unit !== "SESSAO" && !(Number(amount) > 0)) return alert(`Informe a quantidade contratada em ${unitShort(unit)} (ex.: 150).`);
    setCart([...cart, { 
      description: treatment, 
      professional, 
      price: Number(price), 
      quantity: Number(qty) || 1, 
      observation,
      unit,
      amount: unit === "SESSAO" ? Number(qty) || 1 : Number(amount) || undefined,
    }]);
    setTreatment(""); setPrice(""); setQty(1); setObservation(""); setUnit("SESSAO"); setAmount("");
  };

  const handleRemoveItem = (index: number) => setCart(cart.filter((_, i) => i !== index));

  const handleAddPayment = () => {
    const amt = Number(currentAmount);
    if (!amt || amt <= 0) return alert("Insira um valor válido.");
    if (amt > (remaining + 0.01)) return alert(`O valor não pode ser maior que o restante (R$ ${remaining.toFixed(2)}).`);

    setPaymentsList([...paymentsList, { method: currentMethod, amount: amt, installments: 1 }]);
    setCurrentMethod("PIX");
  };

  const handleRemovePayment = (index: number) => setPaymentsList(paymentsList.filter((_, i) => i !== index));

  const handleSaveAndGenerateContract = async () => {
    if (!canFinalize) return;

    setLoading(true);
    try {
      const contractToken = `CTR-${Math.random().toString(36).substring(2, 11).toUpperCase()}`;

      const response = await fetch("/api/sales/close", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          patientId: patient.id,
          patientName: patient.name,
          items: cart,
          sellerId: sellerValue || undefined,
          subtotal,
          discount: numDiscount,
          total: finalTotal,
          payments: paymentsList,
          contractToken,
        }),
      });

      const responseData = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(responseData?.error || "Erro ao salvar a venda.");
      }

      const authoritativeSubtotal = Number(responseData?.finance?.subtotal ?? subtotal);
      const authoritativeDiscount = Number(responseData?.finance?.discount ?? numDiscount);
      const authoritativeTotal = Number(responseData?.finance?.total ?? responseData?.finance?.grossAmount ?? finalTotal);
      const authoritativeContractNumber = responseData?.contractNumber || undefined;
      const authoritativeValidUntil = responseData?.validUntil || undefined;

      const contractItems = cart.map(item => ({
        description: item.description, 
        quantity: item.quantity,
        unitPrice: item.price, 
        total: item.price * item.quantity, 
        observation: item.observation
      }));

      const paymentLabels: Record<string, string> = {
        CREDIT_CARD: "Cartão de crédito",
        DEBIT_CARD: "Cartão de débito",
        PIX: "Pix",
        CASH: "Dinheiro",
        BANK_SLIP: "Boleto",
        BANK_TRANSFER: "Transferência",
      };
      const paymentMethodLabel = paymentsList.length > 0 
        ? paymentsList.map(p => `${paymentLabels[p.method] || p.method.replace("_", " ")} (R$ ${p.amount.toFixed(2)})`).join(" | ") 
        : "Bonificação";

      const htmlContent = buildContractHtml({
        patient: {
          name: patient.name, cpf: patient.cpf, rg: patient.rg, phone: patient.phone, birthDate: patient.birthDate, email: patient.email,
          address: patient.address, addressNumber: patient.addressNumber, addressComplement: patient.addressComplement,
          neighborhood: patient.neighborhood, city: patient.city, state: patient.state, zipCode: patient.zipCode,
        },
        clinic: CONTRACTOR_INFO,
        items: contractItems, subtotal: authoritativeSubtotal, discount: authoritativeDiscount, total: authoritativeTotal,
        paymentMethodLabel,
        contractDate: new Date(),
        contractToken,
        contractNumber: authoritativeContractNumber,
        validUntil: authoritativeValidUntil,
      }); 

      await generateContractPdf({
        filename: `Contrato_${patient.name.replace(/\s/g, "_")}.pdf`,
        title: "Contrato de Prestação de Serviços Estéticos",
        patient: {
          name: patient.name, cpf: patient.cpf, rg: patient.rg, phone: patient.phone, birthDate: patient.birthDate, email: patient.email,
          address: patient.address, addressNumber: patient.addressNumber, addressComplement: patient.addressComplement,
          neighborhood: patient.neighborhood, city: patient.city, state: patient.state, zipCode: patient.zipCode,
        },
        clinic: CONTRACTOR_INFO,
        items: contractItems,
        subtotal: authoritativeSubtotal,
        discount: authoritativeDiscount,
        total: authoritativeTotal,
        paymentMethodLabel,
        paymentDetails: "Pagamento registrado na data de fechamento da venda.",
        contentHtml: htmlContent,
        contractDate: new Date(),
        contractToken,
        contractNumber: authoritativeContractNumber,
        validUntil: authoritativeValidUntil,
      });

      const link = `${window.location.origin}/assinar-contrato/${contractToken}`;
      const phone = patient.phone ? patient.phone.replace(/\D/g, '') : '';
      
      // 🛡️ REFINAMENTO: Mensagem de WhatsApp atualizada e dinâmica
      const message = `Olá, ${patient.name.split(' ')[0]}! 🌟\n\nSeu procedimento com a *Dra. Mariana Carmona* foi registrado com sucesso.\n\nPor favor, utilize o link abaixo para assinar o seu contrato digital de forma segura:\n\n${link}`;
      
      if (phone) {
        window.open(`https://api.whatsapp.com/send?phone=55${phone}&text=${encodeURIComponent(message)}`, '_blank');
      } else {
        alert("Contrato gerado. O paciente não possui telefone cadastrado.");
      }

      onClose();
      router.refresh();
      
    } catch (err) {
      console.error(err);
      alert(err instanceof Error ? err.message : "Ocorreu um erro ao finalizar a venda.");
    } finally {
      setLoading(false);
    }
  };

  if (!open) return null;

  return (
    <div className="modal-overlay">
      <div className="modal-panel flex max-w-6xl flex-col overflow-hidden sm:h-[90dvh]">
        
        <div className="modal-head items-center">
          <div className="flex items-center gap-3">
            <ShoppingCart size={20} className="text-brand-primary" />
            <h2 className="text-[24px] leading-tight">Fechar venda</h2>
          </div>
          <button onClick={onClose} className="rounded p-1.5 text-brand-taupe transition-colors hover:text-brand-primary" aria-label="Fechar">
            <X size={22} />
          </button>
        </div>

        <div className="flex flex-1 flex-col lg:flex-row lg:overflow-hidden">
          <div className="flex w-full flex-col bg-brand-background/60 p-4 sm:p-6 lg:w-2/3 lg:overflow-y-auto lg:border-r lg:border-brand-champagne/60 lg:p-8">
            <div className="mb-6">
              <span className="micro-label text-brand-taupe">Paciente</span>
              <h3 className="text-2xl font-serif text-brand-strong mt-1">{patient?.name}</h3>
            </div>

            <div className="bg-brand-surface border border-brand-champagne/60 p-6 rounded-sm shadow-sm mb-8">
              <h4 className="micro-label text-brand-primary mb-6">Adicionar serviço</h4>
              <div className="mb-4 grid grid-cols-2 gap-4 sm:grid-cols-12">
                <div className="col-span-2 sm:col-span-5">
                  <label className="mb-1">Tratamento</label>
                  <select value={treatment} onChange={(e) => { setTreatment(e.target.value); setUnit(guessUnitFromName(e.target.value)); }} className="w-full border-b border-brand-champagne py-2 text-sm outline-none focus:border-brand-primary bg-transparent text-brand-strong">
                    <option value="">Selecione o procedimento...</option>
                    {TREATMENTS.map(t => <option key={t} value={t} className="text-brand-strong">{t}</option>)}
                  </select>
                </div>
                <div className="col-span-2 sm:col-span-4">
                  <label className="mb-1">Profissional</label>
                  <select value={professional} onChange={(e) => setProfessional(e.target.value)} className="w-full border-b border-brand-champagne py-2 text-sm outline-none focus:border-brand-primary bg-transparent text-brand-strong">
                    {PROFESSIONALS.map(p => <option key={p} value={p} className="text-brand-strong">{p}</option>)}
                  </select>
                </div>
                <div className="col-span-1 sm:col-span-2">
                  <label className="mb-1">Preço (R$)</label>
                  <input type="number" value={price} onChange={(e) => setPrice(e.target.value === "" ? "" : Number(e.target.value))} className="w-full border-b border-brand-champagne py-2 text-sm outline-none focus:border-brand-primary placeholder:text-brand-taupe text-brand-strong font-sans font-semibold tabular-nums" placeholder="0,00" />
                </div>
                <div className="col-span-1 sm:col-span-1">
                  <label className="mb-1">Qtd</label>
                  <input type="number" min="1" value={qty} onChange={(e) => setQty(e.target.value === "" ? "" : Number(e.target.value))} className="w-full border-b border-brand-champagne py-2 text-sm outline-none text-center text-brand-strong font-sans font-semibold tabular-nums" />
                </div>
              </div>
              <div className="flex flex-wrap items-end gap-4">
                <div className="w-full sm:w-40">
                  <label className="mb-1">Saldo em</label>
                  <select value={unit} onChange={(e) => setUnit(e.target.value)} className="w-full border-b border-brand-champagne py-2 text-sm outline-none focus:border-brand-primary bg-transparent text-brand-strong">
                    {TREATMENT_UNITS.map((u) => <option key={u.value} value={u.value}>{u.label}</option>)}
                  </select>
                </div>
                {unit !== "SESSAO" && (
                  <div className="w-28">
                    <label className="mb-1">Total ({unitShort(unit)})</label>
                    <input type="number" min="0" step="any" value={amount} onChange={(e) => setAmount(e.target.value === "" ? "" : Number(e.target.value))} className="w-full border-b border-brand-champagne py-2 text-sm outline-none text-center text-brand-strong font-sans font-semibold tabular-nums" placeholder="150" />
                  </div>
                )}
                <div className="flex-1">
                  <label className="mb-1">Observação (ex: Glabela, 40 unidades)</label>
                  <input type="text" value={observation} onChange={(e) => setObservation(e.target.value)} className="w-full border-b border-brand-champagne py-2 text-sm outline-none focus:border-brand-primary placeholder:text-brand-taupe text-brand-strong" placeholder="Detalhes opcionais..." />
                </div>
                <button onClick={handleAddItem} className="btn-primary">
                  <Plus size={14} /> Incluir
                </button>
              </div>
            </div>

            <h4 className="micro-label text-brand-taupe mb-4">Itens da Venda</h4>
            <div className="table-scroll flex-1 rounded-md border border-brand-champagne/60 bg-brand-surface">
              <table className="w-full min-w-[520px] text-left text-sm">
                <thead className="micro-label bg-brand-surface border-b border-brand-champagne/60 text-brand-strong">
                  <tr>
                    <th className="p-4">Serviço / Detalhes</th>
                    <th className="p-4 text-center">Qtd</th>
                    <th className="p-4 text-right">Total</th>
                    <th className="p-4 text-center">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-brand-champagne/60">
                  {cart.length === 0 ? (
                    <tr><td colSpan={4} className="p-12 text-center text-brand-taupe italic">Carrinho vazio.</td></tr>
                  ) : (
                    cart.map((item, index) => (
                      <tr key={index} className="hover:bg-brand-surface transition-colors">
                        <td className="p-4">
                          <p className="font-semibold text-brand-strong">{item.description}</p>
                          <p className="micro-label text-brand-primary">{item.observation}</p>
                          {item.unit && item.unit !== "SESSAO" && item.amount ? (
                            <p className="text-[11px] text-brand-text">Saldo: {item.amount} {unitShort(item.unit)}</p>
                          ) : null}
                        </td>
                        <td className="p-4 text-center text-brand-strong font-sans tabular-nums">{item.quantity}</td>
                        <td className="p-4 text-right font-sans font-semibold text-brand-strong tabular-nums">R$ {(item.price * item.quantity).toFixed(2)}</td>
                        <td className="p-4 text-center">
                          <button onClick={() => handleRemoveItem(index)} className="text-brand-ruby/60 hover:text-brand-ruby transition-colors"><Trash2 size={18} /></button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="flex w-full flex-col justify-between gap-6 border-t border-brand-champagne/60 bg-brand-surface p-4 sm:p-6 lg:w-1/3 lg:overflow-y-auto lg:border-l lg:border-t-0 lg:p-8">
            <div>
              <h4 className="micro-label text-brand-primary mb-8 border-b border-brand-champagne/60 pb-3">Resumo</h4>
              <div className="mb-6">
                <label className="mb-1">Vendedor(a)</label>
                <select value={sellerValue} onChange={(e) => setSellerId(e.target.value)} className="h-11 w-full border px-3 text-[14px]">
                  {currentUser.isAdmin && <option value="">Sem comercial (venda da Dra.)</option>}
                  {sellers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </div>
              <div className="flex justify-between items-center mb-4 text-brand-text text-sm">
                <span>Subtotal:</span>
                <span className="font-sans font-semibold text-brand-strong tabular-nums">R$ {subtotal.toFixed(2)}</span>
              </div>
              <div className="flex justify-between items-center mb-8 text-brand-text text-sm">
                <span>Desconto (R$):</span>
                <input type="number" value={discount} onChange={(e) => setDiscount(e.target.value === "" ? "" : Number(e.target.value))} className="w-24 text-right border-b border-brand-champagne outline-none focus:border-brand-primary font-sans font-semibold tabular-nums text-brand-strong" placeholder="0,00" />
              </div>
              
              <div className="bg-brand-surface p-6 border border-brand-champagne/70 rounded-sm text-center mb-8">
                <span className="micro-label text-brand-taupe">Total Final</span>
                <h2 className="text-4xl font-sans font-semibold text-brand-strong mt-2 tabular-nums">R$ {finalTotal.toFixed(2)}</h2>
              </div>

              <div className="mb-8 space-y-3">
                <h4 className="micro-label text-brand-taupe">Pagamentos</h4>
                {paymentsList.map((p, i) => (
                  <div key={i} className="flex justify-between items-center text-xs border border-brand-champagne/60 p-3 rounded-sm bg-brand-surface-muted">
                    <span className="font-medium text-brand-strong">{ptLabel(p.method)}</span>
                    <div className="flex items-center gap-3">
                      <span className="font-sans font-semibold text-brand-strong tabular-nums">R$ {p.amount.toFixed(2)}</span>
                      <button onClick={() => handleRemovePayment(i)} className="text-brand-ruby/60 hover:text-brand-ruby"><Trash2 size={14} /></button>
                    </div>
                  </div>
                ))}
                
                {remaining > 0.01 && (
                  <div className="micro-label p-3 bg-brand-ruby/5 border border-brand-ruby/10 rounded-sm flex justify-between items-center text-brand-ruby">
                    <span>Faltando:</span>
                    <span className="font-sans font-semibold tabular-nums">R$ {remaining.toFixed(2)}</span>
                  </div>
                )}
              </div>

              {remaining > 0.01 && (
                <div className="border border-brand-champagne/60 p-5 rounded-sm bg-brand-surface-muted mb-6 shadow-inner">
                  <div className="grid grid-cols-2 gap-4 mb-4">
                    <div>
                      <label className="mb-1">Método</label>
                      <select value={currentMethod} onChange={(e) => setCurrentMethod(e.target.value)} className="w-full border border-brand-champagne rounded-sm p-2 text-xs outline-none focus:border-brand-primary text-brand-strong">
                        <option value="PIX">PIX</option>
                        <option value="CARTAO_CREDITO">Cartão de crédito</option>
                        <option value="CARTAO_DEBITO">Cartão de débito</option>
                        <option value="DINHEIRO">Dinheiro</option>
                      </select>
                    </div>
                    <div>
                      <label className="mb-1">Valor</label>
                      <input type="number" value={currentAmount} onChange={(e) => setCurrentAmount(e.target.value === "" ? "" : Number(e.target.value))} className="w-full border border-brand-champagne rounded-sm p-2 text-xs outline-none focus:border-brand-primary font-sans font-semibold tabular-nums text-brand-strong" placeholder="0,00" />
                    </div>
                  </div>
                  <button onClick={handleAddPayment} className="btn-secondary h-10 w-full transition-all">
                    Confirmar parcela
                  </button>
                </div>
              )}
            </div>
            
            <div className="pt-6">
              <button 
                onClick={handleSaveAndGenerateContract} 
                disabled={loading || !canFinalize} 
                className={`btn-primary h-12 w-full gap-3 text-[13px] ${canFinalize ?"":"cursor-not-allowed opacity-50"}`}
              >
                {loading ? "Processando..." : <><Smartphone size={18} /> Salvar venda e enviar contrato</>}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
