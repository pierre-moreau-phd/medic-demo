import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { runChat, type ChatUser } from "@/lib/anthropic-loop";
import type Anthropic from "@anthropic-ai/sdk";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  if (!process.env.ANTHROPIC_API_KEY) {
    return NextResponse.json(
      {
        error:
          "ANTHROPIC_API_KEY non défini. Ajoute-la dans .env puis relance npm run dev.",
      },
      { status: 500 },
    );
  }

  const body = (await req.json()) as {
    user_id: string;
    messages: Anthropic.MessageParam[];
  };

  const user = await prisma.user.findUnique({
    where: { id: body.user_id },
    select: {
      id: true,
      role: true,
      civilite: true,
      nom: true,
      prenom: true,
      telephone: true,
      rppsFictif: true,
      adeliFictif: true,
      specialite: true,
      etablissement: {
        select: {
          type: true,
          raisonSociale: true,
          ville: true,
          finess: true,
        },
      },
    },
  });
  if (!user) {
    return NextResponse.json(
      { error: "Utilisateur introuvable" },
      { status: 404 },
    );
  }

  try {
    const result = await runChat({
      user: user as ChatUser,
      messages: body.messages,
    });
    return NextResponse.json(result);
  } catch (e) {
    console.error("[/api/chat] error:", e);
    return NextResponse.json(
      { error: e instanceof Error ? e.message : String(e) },
      { status: 500 },
    );
  }
}
