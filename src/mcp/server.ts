import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { prisma } from "../lib/db.js";

const server = new McpServer({
  name: "medic-demo",
  version: "0.1.0",
});

// ---------------------------------------------------------------------------
// list_patients
// ---------------------------------------------------------------------------
server.registerTool(
  "list_patients",
  {
    title: "Lister les patients",
    description:
      "Liste les patients (non archivés). Filtre optionnel sur nom/prénom partiel.",
    inputSchema: {
      query: z
        .string()
        .optional()
        .describe("Texte à chercher dans le nom ou le prénom (insensible à la casse)"),
      limit: z
        .number()
        .int()
        .min(1)
        .max(100)
        .optional()
        .describe("Nombre maximum de résultats (défaut 20)"),
    },
  },
  async ({ query, limit }) => {
    const take = limit ?? 20;
    const where = {
      archivedAt: null,
      ...(query && {
        OR: [{ nom: { contains: query } }, { prenom: { contains: query } }],
      }),
    };
    const patients = await prisma.patient.findMany({
      where,
      take,
      orderBy: [{ nom: "asc" }, { prenom: "asc" }],
      select: {
        id: true,
        civilite: true,
        nom: true,
        prenom: true,
        dateNaissance: true,
        telephoneMobile: true,
        ville: true,
        codePostal: true,
      },
    });
    return {
      content: [
        {
          type: "text",
          text: JSON.stringify({ count: patients.length, patients }, null, 2),
        },
      ],
    };
  },
);

// ---------------------------------------------------------------------------
// get_patient
// ---------------------------------------------------------------------------
server.registerTool(
  "get_patient",
  {
    title: "Détail d'un patient",
    description:
      "Récupère le détail complet d'un patient par son id, avec ses 10 dernières ordonnances.",
    inputSchema: {
      id: z.string().describe("ID du patient (cuid)"),
    },
  },
  async ({ id }) => {
    const patient = await prisma.patient.findUnique({
      where: { id },
      include: {
        ordonnances: {
          orderBy: { createdAt: "desc" },
          take: 10,
          select: {
            id: true,
            status: true,
            motif: true,
            createdAt: true,
            signedAt: true,
            demandeur: {
              select: { civilite: true, nom: true, prenom: true, role: true },
            },
            signer: {
              select: { civilite: true, nom: true, prenom: true },
            },
            items: {
              select: {
                type: true,
                quantite: true,
                dureeJours: true,
                posologie: true,
                machine: { select: { type: true, modele: true, marque: true } },
                medication: {
                  select: { nomCommercial: true, dci: true, dosageDefault: true },
                },
              },
            },
          },
        },
      },
    });
    if (!patient) {
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify({ error: `Patient ${id} introuvable` }),
          },
        ],
        isError: true,
      };
    }
    return {
      content: [{ type: "text", text: JSON.stringify(patient, null, 2) }],
    };
  },
);

// ---------------------------------------------------------------------------
// list_machines
// ---------------------------------------------------------------------------
server.registerTool(
  "list_machines",
  {
    title: "Lister les machines (stock)",
    description:
      "Liste les machines avec leur stock courant. Filtre optionnel par type et par critère textuel (modèle, marque, taille).",
    inputSchema: {
      type: z
        .enum(["CPAP", "oxygene", "perfusion", "dialyse", "nutrition_enterale"])
        .optional()
        .describe("Type de matériel à filtrer"),
      criteria: z
        .string()
        .optional()
        .describe("Texte à chercher dans modèle, marque ou taille"),
      onlyInStock: z
        .boolean()
        .optional()
        .describe("Si vrai, ne retourne que les machines avec stock > 0"),
    },
  },
  async ({ type, criteria, onlyInStock }) => {
    const where: Record<string, unknown> = {};
    if (type) where.type = type;
    if (onlyInStock) where.stock = { gt: 0 };
    if (criteria) {
      where.OR = [
        { modele: { contains: criteria } },
        { marque: { contains: criteria } },
        { taille: { contains: criteria } },
      ];
    }
    const machines = await prisma.machine.findMany({
      where,
      orderBy: [{ type: "asc" }, { modele: "asc" }],
    });
    return {
      content: [
        {
          type: "text",
          text: JSON.stringify({ count: machines.length, machines }, null, 2),
        },
      ],
    };
  },
);

// ---------------------------------------------------------------------------
// list_medications
// ---------------------------------------------------------------------------
server.registerTool(
  "list_medications",
  {
    title: "Rechercher dans le référentiel médicament",
    description:
      "Recherche dans le référentiel médicament par nom commercial, DCI ou code ATC.",
    inputSchema: {
      query: z
        .string()
        .describe("Texte à chercher (nom commercial, DCI ou code ATC)"),
      limit: z
        .number()
        .int()
        .min(1)
        .max(50)
        .optional()
        .describe("Nombre maximum de résultats (défaut 20)"),
    },
  },
  async ({ query, limit }) => {
    const meds = await prisma.medication.findMany({
      where: {
        OR: [
          { nomCommercial: { contains: query } },
          { dci: { contains: query } },
          { atc: { contains: query } },
        ],
      },
      take: limit ?? 20,
      orderBy: { nomCommercial: "asc" },
    });
    return {
      content: [
        {
          type: "text",
          text: JSON.stringify({ count: meds.length, medications: meds }, null, 2),
        },
      ],
    };
  },
);

// ---------------------------------------------------------------------------
// Connect (stdio)
// ---------------------------------------------------------------------------
const transport = new StdioServerTransport();
await server.connect(transport);
// stdout est réservé au protocole MCP — tout log doit aller sur stderr.
console.error("[medic-demo MCP] server ready (stdio)");
