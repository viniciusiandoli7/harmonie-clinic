import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hydrateContractMetadata } from "@/lib/contractStorage";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(req: Request, ctx: Ctx) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Não autorizado" }, { status: 401 });

  try {
    const { id } = await ctx.params;

    // ?summary=1 : só status (usado pelo prontuário), sem o HTML e a assinatura em base64.
    if (new URL(req.url).searchParams.get("summary") === "1") {
      const summary = await prisma.patientContract.findMany({
        where: { patientId: id },
        orderBy: { createdAt: "desc" },
        select: { id: true, title: true, status: true, signedAt: true, createdAt: true },
      });
      return NextResponse.json(summary);
    }

    const contracts = await prisma.patientContract.findMany({
      where: { patientId: id },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        token: true,
        patientId: true,
        title: true,
        content: true,
        total: true,
        status: true,
        itemsJson: true,
        signatureName: true,
        signatureImage: true,
        signatureIp: true,
        signedAt: true,
        createdAt: true,
        updatedAt: true,
      },
    });
    return NextResponse.json(contracts.map((contract) => hydrateContractMetadata(contract)));
  } catch (error) {
    console.error("Erro ao buscar contratos:", error);
    return NextResponse.json({ error: "Erro ao buscar contratos" }, { status: 500 });
  }
}
