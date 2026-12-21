import { redirect } from "next/navigation";

/** Link antigo de assinatura: o visto da evolução agora é feito em /visto/[token]. */
export default async function LegacySignRedirect({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  redirect(`/visto/${encodeURIComponent(token)}`);
}
