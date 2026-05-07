import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export const runtime = "nodejs";

export async function GET() {
  const users = await prisma.user.findMany({
    orderBy: [{ role: "asc" }, { nom: "asc" }],
    select: {
      id: true,
      role: true,
      civilite: true,
      nom: true,
      prenom: true,
      specialite: true,
    },
  });
  return NextResponse.json({ users });
}
