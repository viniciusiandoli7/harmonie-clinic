import { redirect } from "next/navigation";

/** Tela antiga substituída pelo Relatório do período. */
export default function FinancialReportRedirect() {
  redirect("/reports/monthly");
}
