import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const [ordonnances, machines, audit] = await Promise.all([
    prisma.ordonnance.findMany({
      orderBy: { createdAt: "desc" },
      take: 30,
      select: {
        id: true,
        status: true,
        type: true,
        metadataJson: true,
        warningsJson: true,
        motif: true,
        notes: true,
        createdAt: true,
        signedAt: true,
        patient: {
          select: {
            id: true,
            civilite: true,
            nom: true,
            prenom: true,
            dateNaissance: true,
          },
        },
        demandeur: {
          select: {
            id: true,
            civilite: true,
            nom: true,
            prenom: true,
            role: true,
            specialite: true,
            rppsFictif: true,
            telephone: true,
            etablissement: {
              select: {
                raisonSociale: true,
                adresse: true,
                ville: true,
                codePostal: true,
                finess: true,
              },
            },
          },
        },
        signer: {
          select: {
            id: true,
            civilite: true,
            nom: true,
            prenom: true,
            role: true,
            specialite: true,
            rppsFictif: true,
            telephone: true,
            etablissement: {
              select: {
                raisonSociale: true,
                adresse: true,
                ville: true,
                codePostal: true,
                finess: true,
              },
            },
          },
        },
        items: {
          include: {
            machine: {
              select: {
                type: true,
                modele: true,
                marque: true,
                taille: true,
              },
            },
            medication: {
              select: {
                nomCommercial: true,
                dci: true,
                dosageDefault: true,
                formeGalenique: true,
              },
            },
          },
        },
      },
    }),
    prisma.machine.findMany({
      orderBy: [{ type: "asc" }, { modele: "asc" }],
    }),
    prisma.auditLog.findMany({
      orderBy: { timestamp: "desc" },
      take: 50,
      include: {
        user: {
          select: { civilite: true, nom: true, prenom: true, role: true },
        },
      },
    }),
  ]);

  return NextResponse.json({ ordonnances, machines, audit });
}
