import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { prisma } from "../lib/db.js";
import { requireUserWithRole, RbacError } from "../lib/rbac.js";
import { logAudit } from "../lib/audit.js";
import { mergePatients } from "../lib/merge-patients.js";
import { suggestPerfusionPlan } from "../lib/materiel-kits.js";
import {
  computeNbPerfusionsTotal,
  parsePerfadomMetadata,
  type PerfadomMetadata,
  type PerfadomProduit,
} from "../lib/perfadom.js";
import type { OahMetadata, OahSource } from "../lib/oah.js";
import {
  evaluatePrescriptionSafety,
  summarizeAlerts,
  type MedicationRef,
  type SafetyAlert,
} from "../lib/medical-rules.js";

const server = new McpServer({
  name: "medic-demo",
  version: "0.2.0",
});

// ---------- helpers ----------

function txt(obj: unknown) {
  return {
    content: [{ type: "text" as const, text: JSON.stringify(obj, null, 2) }],
  };
}

function errTxt(message: string, extra?: Record<string, unknown>) {
  return {
    content: [
      {
        type: "text" as const,
        text: JSON.stringify({ error: message, ...(extra ?? {}) }, null, 2),
      },
    ],
    isError: true,
  };
}

// Adresse postale lisible "rue, CP ville" à partir d'un patient/établissement.
function formatAdresse(p: {
  adresse?: string | null;
  codePostal?: string | null;
  ville?: string | null;
}): string {
  return [p.adresse, [p.codePostal, p.ville].filter(Boolean).join(" ")]
    .filter(Boolean)
    .join(", ");
}

function mapsSearchUrl(query: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

function mapsDirectionsUrl(origin: string, destination: string): string {
  const o = origin ? `&origin=${encodeURIComponent(origin)}` : "";
  return `https://www.google.com/maps/dir/?api=1${o}&destination=${encodeURIComponent(
    destination,
  )}&travelmode=driving`;
}

const HHMM = (d: Date | string) =>
  new Date(d).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });

// Simulation d'envoi d'e-mail : RIEN n'est réellement envoyé. On journalise
// dans l'audit log et on renvoie le contenu rendu pour affichage dans la démo.
async function simulateEmailSend(opts: {
  toolName: string;
  callerId: string;
  callerRole: string;
  from: string;
  to: string;
  cc?: string;
  subject: string;
  body: string;
  extra?: Record<string, unknown>;
}) {
  const email = {
    from: opts.from,
    to: opts.to,
    ...(opts.cc ? { cc: opts.cc } : {}),
    subject: opts.subject,
    body: opts.body,
    sentAt: new Date().toISOString(),
  };
  await logAudit({
    userId: opts.callerId,
    role: opts.callerRole,
    tool: opts.toolName,
    args: { to: opts.to, subject: opts.subject, ...(opts.extra ?? {}) },
    result: { simulated: true, to: opts.to, subject: opts.subject },
  });
  return txt({
    ok: true,
    simulated: true,
    email,
    message: `📧 E-mail simulé « envoyé » à ${opts.to} (démo — aucun e-mail réel n'a été émis).`,
  });
}

// =====================================================================
// READ TOOLS
// =====================================================================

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
        .describe("Texte à chercher dans le nom ou le prénom"),
      limit: z
        .number()
        .int()
        .min(1)
        .max(100)
        .optional()
        .describe("Nombre maximum (défaut 20)"),
    },
  },
  async ({ query, limit }) => {
    const take = limit ?? 20;
    // Recherche multi-termes : « MOREAU Lucien » doit matcher nom=MOREAU +
    // prenom=Lucien (chaque terme doit se trouver dans le nom OU le prénom).
    const terms = (query ?? "").split(/\s+/).filter(Boolean);
    const where = {
      archivedAt: null,
      ...(terms.length > 0 && {
        AND: terms.map((t) => ({
          OR: [{ nom: { contains: t } }, { prenom: { contains: t } }],
        })),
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
    return txt({ count: patients.length, patients });
  },
);

server.registerTool(
  "get_patient",
  {
    title: "Détail d'un patient",
    description:
      "Récupère le dossier complet d'un patient : identité, médecin traitant, 10 dernières ordonnances, 10 dernières constantes vitales, 5 derniers commentaires et RDV de suivi planifiés.",
    inputSchema: { id: z.string().describe("ID du patient (cuid)") },
  },
  async ({ id }) => {
    const patient = await prisma.patient.findUnique({
      where: { id },
      include: {
        medecinTraitant: {
          select: {
            id: true,
            civilite: true,
            nom: true,
            prenom: true,
            specialite: true,
            telephone: true,
          },
        },
        constantes: {
          orderBy: { mesureLe: "desc" },
          take: 10,
          select: {
            mesureLe: true,
            poidsKg: true,
            tailleCm: true,
            temperatureC: true,
            tensionSystolique: true,
            tensionDiastolique: true,
            frequenceCardiaque: true,
            spo2: true,
            note: true,
            mesurePar: { select: { civilite: true, nom: true, prenom: true } },
          },
        },
        commentaires: {
          orderBy: { createdAt: "desc" },
          take: 5,
          select: {
            createdAt: true,
            texte: true,
            auteur: {
              select: { civilite: true, nom: true, prenom: true, role: true },
            },
          },
        },
        suiviRdvs: {
          where: { status: "planned" },
          orderBy: { dueAt: "asc" },
          select: {
            id: true,
            motif: true,
            dueAt: true,
            assigne: { select: { civilite: true, nom: true, prenom: true } },
          },
        },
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
                  select: {
                    nomCommercial: true,
                    dci: true,
                    dosageDefault: true,
                  },
                },
              },
            },
          },
        },
      },
    });
    if (!patient) return errTxt(`Patient ${id} introuvable`);
    return txt(patient);
  },
);

server.registerTool(
  "list_users",
  {
    title: "Lister les utilisateurs",
    description:
      "Liste les utilisateurs (médecins, IDE, admins PSAD). Filtre optionnel par rôle.",
    inputSchema: {
      role: z.enum(["medecin", "ide", "psad_admin"]).optional(),
    },
  },
  async ({ role }) => {
    const users = await prisma.user.findMany({
      where: role ? { role } : undefined,
      orderBy: [{ role: "asc" }, { nom: "asc" }],
      select: {
        id: true,
        role: true,
        civilite: true,
        nom: true,
        prenom: true,
        email: true,
        specialite: true,
        rppsFictif: true,
        adeliFictif: true,
      },
    });
    return txt({ count: users.length, users });
  },
);

server.registerTool(
  "list_machines",
  {
    title: "Lister les machines (stock)",
    description:
      "Liste les machines avec leur stock courant. Filtre optionnel par type et critère textuel.",
    inputSchema: {
      type: z
        .enum(["CPAP", "oxygene", "perfusion", "dialyse", "nutrition_enterale"])
        .optional(),
      criteria: z
        .string()
        .optional()
        .describe("Texte à chercher dans modèle, marque ou taille"),
      onlyInStock: z
        .boolean()
        .optional()
        .describe("Si vrai, uniquement les machines avec stock > 0"),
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
    return txt({ count: machines.length, machines });
  },
);

// Lowercase + strip diacritics + collapse µ→u so that "paracétamol" matches
// "paracetamol" and "µg" matches "ug" / "mcg".
function normalize(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/µ/g, "u");
}

// Normalize a token like "1g" / "500mg" / "100µg" / "100mcg" / "1 g"
// into all equivalent textual variants so that "1g" can match "1000 mg".
function dosageVariants(token: string): string[] {
  const m = token.match(/^(\d+(?:[.,]\d+)?)\s*(g|mg|µg|ug|mcg|ml|l|ui)$/i);
  if (!m) return [token];

  const value = parseFloat(m[1].replace(",", "."));
  const unit = m[2].toLowerCase().replace(/^(ug|mcg)$/, "µg");

  const variants = new Set<string>([token]);

  // Mass conversions g <-> mg <-> µg
  if (unit === "g" || unit === "mg" || unit === "µg") {
    const mg = unit === "g" ? value * 1000 : unit === "mg" ? value : value / 1000;
    const fmt = (n: number) => {
      if (n % 1 === 0) return n.toString();
      return n.toFixed(4).replace(/\.?0+$/, "");
    };
    for (const [v, u] of [
      [mg / 1000, "g"],
      [mg, "mg"],
      [mg * 1000, "µg"],
    ] as const) {
      variants.add(`${fmt(v)}${u}`);
      variants.add(`${fmt(v)} ${u}`);
    }
  }

  // Volume conversions ml <-> l
  if (unit === "ml" || unit === "l") {
    const ml = unit === "l" ? value * 1000 : value;
    const fmt = (n: number) => (n % 1 === 0 ? n.toString() : n.toString());
    for (const [v, u] of [
      [ml / 1000, "l"],
      [ml, "ml"],
    ] as const) {
      variants.add(`${fmt(v)}${u}`);
      variants.add(`${fmt(v)} ${u}`);
    }
  }

  return [...variants];
}

server.registerTool(
  "list_medications",
  {
    title: "Rechercher dans le référentiel médicament",
    description:
      "Recherche par nom commercial, DCI, code ATC, dosage ou forme galénique. Tolérante : plusieurs mots (chaque mot doit matcher quelque part), et conversions d'unités automatiques (1g ↔ 1000mg ↔ 1000000µg, 1l ↔ 1000ml).",
    inputSchema: {
      query: z
        .string()
        .describe(
          "Texte libre — ex. 'Doliprane 1g', 'paracetamol 500', 'ventoline', 'R03AC02'.",
        ),
      limit: z.number().int().min(1).max(50).optional(),
    },
  },
  async ({ query, limit }) => {
    const tokens = query
      .toLowerCase()
      .trim()
      .split(/\s+/)
      .filter(Boolean);
    if (tokens.length === 0) {
      return txt({ count: 0, medications: [] });
    }

    // Small referential (~50 entries) — load all then filter in memory
    // for smart token + unit-conversion matching.
    const all = await prisma.medication.findMany({
      orderBy: { nomCommercial: "asc" },
    });

    const matches = all.filter((med) => {
      const blob = normalize(
        [
          med.nomCommercial,
          med.dci,
          med.atc ?? "",
          med.dosageDefault ?? "",
          med.formeGalenique ?? "",
        ].join(" "),
      );

      return tokens.every((token) => {
        const variants = dosageVariants(token);
        return variants.some((v) => blob.includes(normalize(v)));
      });
    });

    return txt({
      count: matches.length,
      medications: matches.slice(0, limit ?? 20),
    });
  },
);

// =====================================================================
// SAFETY HELPERS
// =====================================================================

/**
 * Returns the active medication context of a patient: medications from
 * signed ordonnances in the last 180 days. Used for interaction checks.
 */
async function getActiveMedications(patientId: string): Promise<MedicationRef[]> {
  const since = new Date();
  since.setDate(since.getDate() - 180);
  const ordos = await prisma.ordonnance.findMany({
    where: {
      patientId,
      status: "signed",
      signedAt: { gte: since },
    },
    select: {
      items: {
        where: { type: "medication" },
        select: {
          medication: {
            select: { id: true, dci: true, nomCommercial: true, atc: true },
          },
        },
      },
    },
  });
  const meds: MedicationRef[] = [];
  for (const o of ordos) {
    for (const it of o.items) {
      if (it.medication) meds.push(it.medication);
    }
  }
  return meds;
}

async function checkSafety(
  patientId: string,
  candidateMedicationIds: string[],
): Promise<{ alerts: SafetyAlert[]; summary: string }> {
  const patient = await prisma.patient.findUnique({
    where: { id: patientId },
    select: { dateNaissance: true, poidsKg: true },
  });
  if (!patient) return { alerts: [], summary: "Patient introuvable" };

  const candidates = await prisma.medication.findMany({
    where: { id: { in: candidateMedicationIds } },
    select: { id: true, dci: true, nomCommercial: true, atc: true },
  });
  const existing = await getActiveMedications(patientId);

  const alerts = evaluatePrescriptionSafety(candidates, existing, patient);
  return { alerts, summary: summarizeAlerts(alerts) };
}

// =====================================================================
// WRITE TOOLS — RBAC + audit log
// =====================================================================

// ----- check_prescription_safety -----
server.registerTool(
  "check_prescription_safety",
  {
    title: "Vérifier la sécurité d'une prescription (interactions + CI)",
    description:
      "Évalue les risques d'interactions médicamenteuses et de contre-indications pour un patient et une liste de médicaments candidats. Prend en compte les médicaments des ordonnances signées des 180 derniers jours. Retourne les alertes structurées (critical / warning / info) sans rien créer. Utile avant de proposer une ordonnance.",
    inputSchema: {
      patient_id: z.string(),
      candidate_medication_ids: z
        .array(z.string())
        .describe("IDs des médicaments envisagés pour le brouillon"),
    },
  },
  async ({ patient_id, candidate_medication_ids }) => {
    const { alerts, summary } = await checkSafety(
      patient_id,
      candidate_medication_ids,
    );
    return txt({ summary, alertsCount: alerts.length, alerts });
  },
);


// ----- create_patient -----
server.registerTool(
  "create_patient",
  {
    title: "Créer un nouveau patient",
    description:
      "Crée un dossier patient à la volée pendant le chat. Réservé aux médecins, IDE et admins PSAD. Seuls civilité, nom, prénom et date de naissance sont obligatoires — le reste peut être complété après.",
    inputSchema: {
      caller_id: z.string().describe("ID de l'utilisateur qui crée le patient"),
      civilite: z.enum(["M.", "Mme", "Mx"]),
      nom: z.string().describe("Nom de famille (en majuscules par convention)"),
      prenom: z.string(),
      dateNaissance: z.string().describe("Date ISO YYYY-MM-DD"),
      poidsKg: z.number().optional(),
      tailleCm: z.number().int().optional(),
      telephoneMobile: z.string().optional(),
      email: z.string().optional(),
      adresse: z.string().optional(),
      ville: z.string().optional(),
      codePostal: z.string().optional(),
      groupeSanguin: z.string().optional(),
    },
  },
  async (args) => {
    const { caller_id, ...patientData } = args;
    try {
      const caller = await requireUserWithRole(caller_id, [
        "medecin",
        "ide",
        "psad_admin",
      ]);
      const patient = await prisma.patient.create({
        data: {
          ...patientData,
          dateNaissance: new Date(patientData.dateNaissance),
        },
      });
      await logAudit({
        userId: caller.id,
        role: caller.role,
        tool: "create_patient",
        args,
        result: {
          id: patient.id,
          nom: patient.nom,
          prenom: patient.prenom,
        },
      });
      return txt({ ok: true, patient });
    } catch (e) {
      if (e instanceof RbacError) {
        await logAudit({
          userId: caller_id,
          tool: "create_patient",
          args,
          status: "denied",
          errorMsg: e.message,
        });
        return errTxt(e.message);
      }
      throw e;
    }
  },
);

// ----- duplicate_ordonnance (renouvellement) -----
server.registerTool(
  "duplicate_ordonnance",
  {
    title: "Renouveler / dupliquer une ordonnance",
    description:
      "Crée un nouveau brouillon en dupliquant une ordonnance existante (standard ou PERFADOM). Items et metadata sont copiés à l'identique. Pour PERFADOM, la date de début de cure peut être mise à jour. Le snapshot prescripteur est réinitialisé (sera rempli au prochain signing).",
    inputSchema: {
      source_ordonnance_id: z.string(),
      demandeur_id: z.string().describe("ID du demandeur du renouvellement"),
      new_date_debut_cure: z
        .string()
        .optional()
        .describe(
          "ISO YYYY-MM-DD : nouvelle date de début appliquée à tous les produits PERFADOM. Par défaut : ne change pas.",
        ),
      notes: z.string().optional(),
    },
  },
  async (args) => {
    const { source_ordonnance_id, demandeur_id, new_date_debut_cure, notes } =
      args;
    try {
      const demandeur = await requireUserWithRole(demandeur_id, [
        "medecin",
        "ide",
      ]);
      const source = await prisma.ordonnance.findUnique({
        where: { id: source_ordonnance_id },
        include: { items: true },
      });
      if (!source) return errTxt(`Ordonnance ${source_ordonnance_id} introuvable`);

      let newMetadataJson = source.metadataJson;
      if (source.type === "perfadom" && source.metadataJson) {
        const meta = parsePerfadomMetadata(source.metadataJson);
        if (meta) {
          if (new_date_debut_cure) {
            meta.produits = meta.produits.map((p) => ({
              ...p,
              dateDebutCure: new_date_debut_cure,
            }));
          }
          // Reset prescripteur snapshot — will be filled at next signing
          meta.prescripteur = undefined;
          // Mark as renewal (initiation = false)
          meta.initiation = false;
          newMetadataJson = JSON.stringify(meta);
        }
      }

      const newOrd = await prisma.ordonnance.create({
        data: {
          patientId: source.patientId,
          demandeurId: demandeur_id,
          status: "draft",
          type: source.type,
          metadataJson: newMetadataJson,
          motif: source.motif
            ? `[Renouv.] ${source.motif}`
            : `Renouvellement de ${source.id.slice(-8)}`,
          notes: notes ?? `Renouvellement de l'ordonnance ${source.id.slice(-8)}`,
          items: {
            create: source.items.map((item) => ({
              type: item.type,
              machineId: item.machineId,
              medicationId: item.medicationId,
              quantite: item.quantite,
              dureeJours: item.dureeJours,
              posologie: item.posologie,
              notes: item.notes,
            })),
          },
        },
        include: {
          patient: { select: { civilite: true, nom: true, prenom: true } },
          demandeur: {
            select: { civilite: true, nom: true, prenom: true, role: true },
          },
          items: {
            include: { machine: { select: { modele: true } } },
          },
        },
      });

      await logAudit({
        userId: demandeur.id,
        role: demandeur.role,
        tool: "duplicate_ordonnance",
        args,
        result: {
          id: newOrd.id,
          source_id: source.id,
          type: newOrd.type,
        },
      });
      return txt({
        ok: true,
        ordonnance: newOrd,
        source_id: source.id,
        message: `Brouillon créé à partir de ${source.id.slice(-8)}`,
      });
    } catch (e) {
      if (e instanceof RbacError) {
        await logAudit({
          userId: demandeur_id,
          tool: "duplicate_ordonnance",
          args,
          status: "denied",
          errorMsg: e.message,
        });
        return errTxt(e.message);
      }
      throw e;
    }
  },
);


const itemSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("machine"),
    machine_id: z.string(),
    quantite: z.number().int().min(1).default(1),
    dureeJours: z.number().int().min(1).optional(),
    notes: z.string().optional(),
  }),
  z.object({
    type: z.literal("medication"),
    medication_id: z.string(),
    quantite: z.number().int().min(1).default(1),
    dureeJours: z.number().int().min(1).optional(),
    posologie: z.string().optional(),
    notes: z.string().optional(),
  }),
]);

server.registerTool(
  "create_ordonnance_draft",
  {
    title: "Créer un brouillon d'ordonnance",
    description:
      "Crée une ordonnance en statut 'draft'. Demandeur = médecin OU IDE. Items = machines et/ou médicaments.",
    inputSchema: {
      patient_id: z.string(),
      demandeur_id: z.string().describe("ID du demandeur (médecin ou IDE)"),
      items: z
        .array(itemSchema)
        .min(1)
        .describe("Liste d'items (machine ou médicament)"),
      motif: z.string().optional(),
      notes: z.string().optional(),
    },
  },
  async (args) => {
    const { patient_id, demandeur_id, items, motif, notes } = args;
    try {
      const demandeur = await requireUserWithRole(demandeur_id, [
        "medecin",
        "ide",
      ]);
      const patient = await prisma.patient.findUnique({
        where: { id: patient_id },
      });
      if (!patient) {
        await logAudit({
          userId: demandeur.id,
          role: demandeur.role,
          tool: "create_ordonnance_draft",
          args,
          status: "error",
          errorMsg: "Patient introuvable",
        });
        return errTxt(`Patient ${patient_id} introuvable`);
      }
      if (patient.archivedAt) {
        await logAudit({
          userId: demandeur.id,
          role: demandeur.role,
          tool: "create_ordonnance_draft",
          args,
          status: "error",
          errorMsg: "Patient archivé",
        });
        return errTxt(`Patient ${patient.civilite} ${patient.nom} est archivé`);
      }

      // Validate item references
      for (const item of items) {
        if (item.type === "machine") {
          const m = await prisma.machine.findUnique({
            where: { id: item.machine_id },
          });
          if (!m) return errTxt(`Machine ${item.machine_id} introuvable`);
        } else {
          const med = await prisma.medication.findUnique({
            where: { id: item.medication_id },
          });
          if (!med)
            return errTxt(`Médicament ${item.medication_id} introuvable`);
        }
      }

      // Safety check: compute alerts based on candidate medications + active context
      const candidateMedIds = items
        .filter((it) => it.type === "medication")
        .map((it) => (it as { medication_id: string }).medication_id);
      const { alerts, summary: safetySummary } = await checkSafety(
        patient_id,
        candidateMedIds,
      );

      const ord = await prisma.ordonnance.create({
        data: {
          patientId: patient_id,
          demandeurId: demandeur_id,
          status: "draft",
          motif,
          notes,
          warningsJson: alerts.length > 0 ? JSON.stringify(alerts) : null,
          items: {
            create: items.map((it) =>
              it.type === "machine"
                ? {
                    type: "machine",
                    machineId: it.machine_id,
                    quantite: it.quantite,
                    dureeJours: it.dureeJours,
                    notes: it.notes,
                  }
                : {
                    type: "medication",
                    medicationId: it.medication_id,
                    quantite: it.quantite,
                    dureeJours: it.dureeJours,
                    posologie: it.posologie,
                    notes: it.notes,
                  },
            ),
          },
        },
        include: {
          patient: { select: { civilite: true, nom: true, prenom: true } },
          demandeur: {
            select: { civilite: true, nom: true, prenom: true, role: true },
          },
          items: true,
        },
      });

      await logAudit({
        userId: demandeur.id,
        role: demandeur.role,
        tool: "create_ordonnance_draft",
        args,
        result: {
          id: ord.id,
          status: ord.status,
          itemCount: ord.items.length,
          safetyAlerts: alerts.length,
        },
      });
      return txt({
        ok: true,
        ordonnance: ord,
        safetyCheck: { summary: safetySummary, alerts },
      });
    } catch (e) {
      if (e instanceof RbacError) {
        await logAudit({
          userId: demandeur_id,
          tool: "create_ordonnance_draft",
          args,
          status: "denied",
          errorMsg: e.message,
        });
        return errTxt(e.message);
      }
      throw e;
    }
  },
);

// Mapping mode admin / voie abord → matériel dispensable depuis le stock.
// Permet à la signature de décrémenter automatiquement le matos nécessaire à
// la perfusion à domicile, comme pour une ordonnance standard avec items.
function inferDispensableMachines(produit: PerfadomProduit): Array<{
  searchTerm: string;
  quantity: number;
  reason: string;
}> {
  const out: Array<{ searchTerm: string; quantity: number; reason: string }> = [];

  // Voie d'abord — typiquement 1 unité par cure (durable)
  if (produit.voieAbord === "vc_chambre_implantable") {
    out.push({ searchTerm: "Chambre implantable", quantity: 1, reason: "voie d'abord : chambre implantable" });
  } else if (produit.voieAbord === "vc_picc") {
    out.push({ searchTerm: "PICC", quantity: 1, reason: "voie d'abord : PICC" });
  } else if (produit.voieAbord === "vc_catheter_central") {
    out.push({ searchTerm: "Cathéter veineux central", quantity: 1, reason: "voie d'abord : cathéter central" });
  }

  // Mode d'administration
  if (produit.modeAdmin === "diffuseur") {
    // Consommable jetable, dispensé par cure (le PSAD réapprovisionne aux
    // renouvellements). 1 par perfusion.
    out.push({
      searchTerm: "Diffuseur",
      quantity: produit.frequenceParJour * produit.dureeCureJours,
      reason: "mode : diffuseur (jetable, 1 par perfusion sur la cure)",
    });
  } else if (produit.modeAdmin === "systeme_actif_ambulatoire") {
    out.push({ searchTerm: "Sapphire", quantity: 1, reason: "mode : pompe ambulatoire" });
  } else if (produit.modeAdmin === "systeme_actif_fixe") {
    out.push({ searchTerm: "Bodyguard", quantity: 1, reason: "mode : pompe fixe" });
  }
  // gravité : pas de matériel spécifique tracké

  return out;
}

// ----- create_perfadom_ordonnance -----

const perfadomVoieAbord = z.enum([
  "vc_chambre_implantable",
  "vc_catheter_central",
  "vc_picc",
  "peri_nerveuse",
  "v_peripherique",
  "sous_cutanee",
]);
const perfadomModeAdmin = z.enum([
  "gravite",
  "diffuseur",
  "systeme_actif_ambulatoire",
  "systeme_actif_fixe",
]);
const perfadomDestinataire = z.enum([
  "patient",
  "pharmacien_ville",
  "prestataire",
  "ide_liberal",
  "had",
]);
const perfadomEntretien = z.enum(["vc_sauf_picc", "picc", "aucun"]);

const perfadomProduitSchema = z.object({
  denomination: z
    .string()
    .describe(
      "Texte libre du produit + dosage + posologie (ex: 'BIONOLYTE G5%, 500ml 2 fois par jour')",
    ),
  voieAbord: perfadomVoieAbord.describe("Voie d'abord (cocher une seule)"),
  modeAdmin: perfadomModeAdmin.describe("Mode d'administration (cocher un seul)"),
  remplissageEtablissement: z.boolean().optional(),
  transfuseur: z.boolean().optional(),
  dureeAdminHeures: z
    .number()
    .int()
    .min(0)
    .optional()
    .describe("Durée d'administration d'une perfusion (heures)"),
  dureeAdminMinutes: z.number().int().min(0).max(59).optional(),
  nbPerfusionsTotal: z
    .number()
    .int()
    .min(1)
    .optional()
    .describe(
      "Si non fourni, calculé = frequenceParJour × dureeCureJours × (renouvellements+1)",
    ),
  frequenceParJour: z.number().int().min(1),
  dateDebutCure: z
    .string()
    .describe("Date ISO YYYY-MM-DD de début de cure"),
  dureeCureJours: z.number().int().min(1),
  renouvellements: z
    .number()
    .int()
    .min(0)
    .optional()
    .describe("Nombre de renouvellements (0 = pas de renouvellement)"),
  entretienIntercure: perfadomEntretien.optional(),
  perfuserSeul: z.boolean().optional(),
});

server.registerTool(
  "create_perfadom_ordonnance",
  {
    title: "Créer une ordonnance PERFADOM (perfusion à domicile)",
    description:
      "Crée une ordonnance au format PERFADOM (formulaire S3327). À utiliser pour toute perfusion à domicile : antibiothérapie IV, hydratation, NPAD, traitement injectable, etc. Le prescripteur (RPPS, téléphone) et l'établissement (raison sociale, FINESS, adresse) sont remplis automatiquement depuis le contexte du demandeur. Si nbPerfusionsTotal n'est pas précisé, il est calculé automatiquement.",
    inputSchema: {
      patient_id: z.string(),
      demandeur_id: z.string().describe("ID du demandeur (médecin ou IDE)"),
      initiation: z
        .boolean()
        .describe("true = initiation d'une perfusion, false = renouvellement / modification"),
      destinataires: z
        .array(perfadomDestinataire)
        .min(1)
        .describe(
          "Cocher les destinataires : 'patient' (1), 'pharmacien_ville' (2.1), 'prestataire' (2.2), 'ide_liberal' (2.3), 'had' (3). Pour une perfusion en ville cocher au minimum patient + pharmacien_ville + prestataire + ide_liberal.",
        ),
      produits: z
        .array(perfadomProduitSchema)
        .min(1)
        .describe("Liste des produits à perfuser (1 ou plusieurs cures)"),
      curePerfNpad: z
        .object({
          beneficie26Semaines: z.boolean(),
          cureEnCours: z.boolean(),
        })
        .optional()
        .describe(
          "Cure de perfusion / NPAD dans les 26 dernières semaines + en cours actuellement",
        ),
      notes: z.string().optional(),
    },
  },
  async (args) => {
    const { patient_id, demandeur_id, initiation, destinataires, produits, curePerfNpad, notes } =
      args;
    try {
      const demandeur = await requireUserWithRole(demandeur_id, [
        "medecin",
        "ide",
      ]);
      const patient = await prisma.patient.findUnique({
        where: { id: patient_id },
      });
      if (!patient) {
        await logAudit({
          userId: demandeur.id,
          role: demandeur.role,
          tool: "create_perfadom_ordonnance",
          args,
          status: "error",
          errorMsg: "Patient introuvable",
        });
        return errTxt(`Patient ${patient_id} introuvable`);
      }

      const fullDemandeur = await prisma.user.findUnique({
        where: { id: demandeur.id },
        include: { etablissement: true },
      });

      const prescripteur =
        demandeur.role === "medecin" && fullDemandeur
          ? {
              civilite: fullDemandeur.civilite,
              nom: fullDemandeur.nom,
              prenom: fullDemandeur.prenom,
              rpps: fullDemandeur.rppsFictif,
              telephone: fullDemandeur.telephone,
            }
          : undefined;

      const etablissement = fullDemandeur?.etablissement
        ? {
            raisonSociale: fullDemandeur.etablissement.raisonSociale,
            adresse: fullDemandeur.etablissement.adresse,
            ville: fullDemandeur.etablissement.ville,
            codePostal: fullDemandeur.etablissement.codePostal,
            finess: fullDemandeur.etablissement.finess,
            numAm: fullDemandeur.etablissement.numAm,
          }
        : undefined;

      const enrichedProduits: PerfadomProduit[] = produits.map((p) => ({
        ...p,
        nbPerfusionsTotal:
          p.nbPerfusionsTotal ??
          computeNbPerfusionsTotal(
            p.frequenceParJour,
            p.dureeCureJours,
            p.renouvellements,
          ),
      }));

      // Inferer les machines à dispenser et les transformer en OrdonnanceItems.
      // Le sign_ordonnance les décrémentera automatiquement comme pour une
      // ordonnance standard.
      const machineItemsToCreate: Array<{
        type: "machine";
        machineId: string;
        quantite: number;
        notes: string;
      }> = [];
      const dispenseTrace: string[] = [];
      for (const produit of enrichedProduits) {
        for (const d of inferDispensableMachines(produit)) {
          const machine = await prisma.machine.findFirst({
            where: {
              type: "perfusion",
              OR: [
                { modele: { contains: d.searchTerm } },
                { marque: { contains: d.searchTerm } },
              ],
            },
          });
          if (machine) {
            machineItemsToCreate.push({
              type: "machine",
              machineId: machine.id,
              quantite: d.quantity,
              notes: d.reason,
            });
            dispenseTrace.push(`${machine.modele} ×${d.quantity}`);
          }
        }
      }

      const metadata: PerfadomMetadata = {
        initiation,
        destinataires,
        patient: {
          poidsKg: patient.poidsKg,
          enALD: false,
        },
        produits: enrichedProduits,
        curePerfNpad,
        prescripteur,
        etablissement,
      };

      const ord = await prisma.ordonnance.create({
        data: {
          patientId: patient_id,
          demandeurId: demandeur_id,
          status: "draft",
          type: "perfadom",
          metadataJson: JSON.stringify(metadata),
          motif: enrichedProduits.map((p) => p.denomination).join(" + "),
          notes,
          ...(machineItemsToCreate.length > 0 && {
            items: { create: machineItemsToCreate },
          }),
        },
        include: {
          patient: { select: { civilite: true, nom: true, prenom: true } },
          demandeur: {
            select: { civilite: true, nom: true, prenom: true, role: true },
          },
          items: {
            include: { machine: { select: { modele: true, stock: true } } },
          },
        },
      });

      await logAudit({
        userId: demandeur.id,
        role: demandeur.role,
        tool: "create_perfadom_ordonnance",
        args,
        result: {
          id: ord.id,
          status: ord.status,
          type: ord.type,
          produitsCount: enrichedProduits.length,
          dispenseAtSign: dispenseTrace,
        },
      });
      return txt({
        ok: true,
        ordonnance: ord,
        metadata,
        materielADispenser: dispenseTrace,
      });
    } catch (e) {
      if (e instanceof RbacError) {
        await logAudit({
          userId: demandeur_id,
          tool: "create_perfadom_ordonnance",
          args,
          status: "denied",
          errorMsg: e.message,
        });
        return errTxt(e.message);
      }
      throw e;
    }
  },
);

// ----- create_oah_ordonnance (Oxygénothérapie À Domicile, S3326) -----

function inferOahDispensableMachines(
  source: OahSource,
): Array<{ searchTerm: string; quantity: number; reason: string }> {
  switch (source) {
    case "concentrateur_fixe":
      return [
        { searchTerm: "EverFlo", quantity: 1, reason: "source : concentrateur fixe" },
      ];
    case "concentrateur_portable":
      return [
        { searchTerm: "Inogen", quantity: 1, reason: "source : concentrateur portable" },
      ];
    case "o2_liquide":
      return [
        {
          searchTerm: "Réservoir O2 liquide",
          quantity: 1,
          reason: "source : oxygène liquide",
        },
      ];
    case "o2_gazeux":
      return [
        {
          searchTerm: "Bouteille O2",
          quantity: 1,
          reason: "source : oxygène gazeux",
        },
      ];
  }
}

const oahType = z.enum(["OCT", "OLT"]);
const oahIndication = z.enum([
  "hypoxemie_repos",
  "hypoxemie_effort",
  "syndrome_apnee_sommeil",
  "post_chirurgie",
  "autre",
]);
const oahSource = z.enum([
  "concentrateur_fixe",
  "concentrateur_portable",
  "o2_liquide",
  "o2_gazeux",
]);

server.registerTool(
  "create_oah_ordonnance",
  {
    title: "Créer une ordonnance d'oxygénothérapie à domicile (S3326)",
    description:
      "Crée une ordonnance OAH (Oxygénothérapie À Domicile, formulaire S3326). Réservé médecin ou IDE. Le matériel à dispenser (concentrateur, cuve O2, bouteilles) est inféré automatiquement de la source choisie. Le prescripteur et l'établissement sont remplis depuis le contexte du demandeur.",
    inputSchema: {
      patient_id: z.string(),
      demandeur_id: z.string(),
      initiation: z.boolean(),
      type: oahType.describe(
        "OCT = court terme (post-op, transitoire) ; OLT = longue durée (≥ 15 h/j, BPCO sévère)",
      ),
      indications: z.array(oahIndication).min(1),
      indicationAutre: z.string().optional(),
      source: oahSource,
      debit: z
        .object({
          repos: z.number().min(0).max(15).optional(),
          effort: z.number().min(0).max(15).optional(),
          sommeil: z.number().min(0).max(15).optional(),
        })
        .describe("Débits L/min selon contexte (repos, effort, sommeil)"),
      dureeParJourHeures: z.number().int().min(0).max(24),
      dureeMois: z.number().int().min(1).max(36),
      saturationCibleMin: z.number().min(70).max(100).optional(),
      saturationCibleMax: z.number().min(70).max(100).optional(),
      deambulation: z.boolean().optional(),
      notes: z.string().optional(),
    },
  },
  async (args) => {
    const {
      patient_id,
      demandeur_id,
      initiation,
      type,
      indications,
      indicationAutre,
      source,
      debit,
      dureeParJourHeures,
      dureeMois,
      saturationCibleMin,
      saturationCibleMax,
      deambulation,
      notes,
    } = args;
    try {
      const demandeur = await requireUserWithRole(demandeur_id, [
        "medecin",
        "ide",
      ]);
      const patient = await prisma.patient.findUnique({
        where: { id: patient_id },
      });
      if (!patient) {
        await logAudit({
          userId: demandeur.id,
          role: demandeur.role,
          tool: "create_oah_ordonnance",
          args,
          status: "error",
          errorMsg: "Patient introuvable",
        });
        return errTxt(`Patient ${patient_id} introuvable`);
      }

      const fullDemandeur = await prisma.user.findUnique({
        where: { id: demandeur.id },
        include: { etablissement: true },
      });

      const prescripteur =
        demandeur.role === "medecin" && fullDemandeur
          ? {
              civilite: fullDemandeur.civilite,
              nom: fullDemandeur.nom,
              prenom: fullDemandeur.prenom,
              rpps: fullDemandeur.rppsFictif,
              telephone: fullDemandeur.telephone,
            }
          : undefined;

      const etablissement = fullDemandeur?.etablissement
        ? {
            raisonSociale: fullDemandeur.etablissement.raisonSociale,
            adresse: fullDemandeur.etablissement.adresse,
            ville: fullDemandeur.etablissement.ville,
            codePostal: fullDemandeur.etablissement.codePostal,
            finess: fullDemandeur.etablissement.finess,
            numAm: fullDemandeur.etablissement.numAm,
          }
        : undefined;

      // Inferer le matériel à dispenser
      const machineItemsToCreate: Array<{
        type: "machine";
        machineId: string;
        quantite: number;
        notes: string;
      }> = [];
      const dispenseTrace: string[] = [];
      for (const d of inferOahDispensableMachines(source)) {
        const machine = await prisma.machine.findFirst({
          where: {
            type: "oxygene",
            OR: [
              { modele: { contains: d.searchTerm } },
              { marque: { contains: d.searchTerm } },
            ],
          },
        });
        if (machine) {
          machineItemsToCreate.push({
            type: "machine",
            machineId: machine.id,
            quantite: d.quantity,
            notes: d.reason,
          });
          dispenseTrace.push(`${machine.modele} ×${d.quantity}`);
        }
      }

      const metadata: OahMetadata = {
        initiation,
        type,
        indications,
        indicationAutre,
        source,
        debit,
        dureeParJourHeures,
        dureeMois,
        saturationCibleMin,
        saturationCibleMax,
        deambulation,
        prescripteur,
        etablissement,
      };

      const ord = await prisma.ordonnance.create({
        data: {
          patientId: patient_id,
          demandeurId: demandeur_id,
          status: "draft",
          type: "oah",
          metadataJson: JSON.stringify(metadata),
          motif: `OAH ${type} — ${dureeMois} mois — ${dureeParJourHeures} h/j`,
          notes,
          ...(machineItemsToCreate.length > 0 && {
            items: { create: machineItemsToCreate },
          }),
        },
        include: {
          patient: { select: { civilite: true, nom: true, prenom: true } },
          demandeur: {
            select: { civilite: true, nom: true, prenom: true, role: true },
          },
          items: {
            include: { machine: { select: { modele: true, stock: true } } },
          },
        },
      });

      await logAudit({
        userId: demandeur.id,
        role: demandeur.role,
        tool: "create_oah_ordonnance",
        args,
        result: {
          id: ord.id,
          status: ord.status,
          type: ord.type,
          dispenseAtSign: dispenseTrace,
        },
      });
      return txt({
        ok: true,
        ordonnance: ord,
        metadata,
        materielADispenser: dispenseTrace,
      });
    } catch (e) {
      if (e instanceof RbacError) {
        await logAudit({
          userId: demandeur_id,
          tool: "create_oah_ordonnance",
          args,
          status: "denied",
          errorMsg: e.message,
        });
        return errTxt(e.message);
      }
      throw e;
    }
  },
);

server.registerTool(
  "request_signature",
  {
    title: "Demander la signature d'une ordonnance",
    description:
      "Passe une ordonnance 'draft' en 'pending_signature' et l'attribue à un médecin signataire.",
    inputSchema: {
      ordonnance_id: z.string(),
      signer_id: z.string().describe("ID du médecin qui doit signer"),
      requester_id: z
        .string()
        .describe("ID du demandeur de la signature (médecin ou IDE)"),
    },
  },
  async (args) => {
    const { ordonnance_id, signer_id, requester_id } = args;
    try {
      const requester = await requireUserWithRole(requester_id, [
        "medecin",
        "ide",
      ]);
      const signer = await requireUserWithRole(signer_id, ["medecin"]);
      const ord = await prisma.ordonnance.findUnique({
        where: { id: ordonnance_id },
      });
      if (!ord) return errTxt(`Ordonnance ${ordonnance_id} introuvable`);
      if (ord.status !== "draft") {
        await logAudit({
          userId: requester.id,
          role: requester.role,
          tool: "request_signature",
          args,
          status: "error",
          errorMsg: `statut actuel: ${ord.status}`,
        });
        return errTxt(`Ordonnance non éligible (statut: ${ord.status})`);
      }
      const updated = await prisma.ordonnance.update({
        where: { id: ordonnance_id },
        data: { status: "pending_signature", signerId: signer.id },
      });
      await logAudit({
        userId: requester.id,
        role: requester.role,
        tool: "request_signature",
        args,
        result: {
          id: updated.id,
          status: updated.status,
          signerId: updated.signerId,
        },
      });
      return txt({
        ok: true,
        ordonnance: updated,
        message: `Signature demandée à ${signer.civilite} ${signer.nom}`,
      });
    } catch (e) {
      if (e instanceof RbacError) {
        await logAudit({
          userId: requester_id,
          tool: "request_signature",
          args,
          status: "denied",
          errorMsg: e.message,
        });
        return errTxt(e.message);
      }
      throw e;
    }
  },
);

server.registerTool(
  "list_pending_signatures",
  {
    title: "Mes ordonnances à signer",
    description:
      "Liste les ordonnances en attente de signature pour un médecin donné.",
    inputSchema: {
      signer_id: z.string().describe("ID du médecin"),
    },
  },
  async (args) => {
    try {
      const signer = await requireUserWithRole(args.signer_id, ["medecin"]);
      const list = await prisma.ordonnance.findMany({
        where: { signerId: signer.id, status: "pending_signature" },
        orderBy: { createdAt: "asc" },
        include: {
          patient: {
            select: {
              civilite: true,
              nom: true,
              prenom: true,
              dateNaissance: true,
            },
          },
          demandeur: {
            select: { civilite: true, nom: true, prenom: true, role: true },
          },
          items: {
            include: {
              machine: {
                select: {
                  type: true,
                  modele: true,
                  marque: true,
                  taille: true,
                  stock: true,
                },
              },
              medication: {
                select: { nomCommercial: true, dci: true, dosageDefault: true },
              },
            },
          },
        },
      });
      return txt({ count: list.length, ordonnances: list });
    } catch (e) {
      if (e instanceof RbacError) return errTxt(e.message);
      throw e;
    }
  },
);

server.registerTool(
  "sign_ordonnance",
  {
    title: "Signer une ordonnance (médecin uniquement)",
    description:
      "Signature finale par un médecin. Vérifie le stock disponible, signe l'ordonnance, décrémente atomiquement le stock pour chaque item machine. Refuse si rôle ≠ médecin ou stock insuffisant.",
    inputSchema: {
      ordonnance_id: z.string(),
      signer_id: z.string().describe("ID du médecin qui signe"),
    },
  },
  async (args) => {
    const { ordonnance_id, signer_id } = args;
    try {
      const signer = await requireUserWithRole(signer_id, ["medecin"]);
      const ord = await prisma.ordonnance.findUnique({
        where: { id: ordonnance_id },
        include: { items: { include: { machine: true } } },
      });
      if (!ord) return errTxt(`Ordonnance ${ordonnance_id} introuvable`);
      if (ord.status !== "pending_signature" && ord.status !== "draft") {
        await logAudit({
          userId: signer.id,
          role: signer.role,
          tool: "sign_ordonnance",
          args,
          status: "error",
          errorMsg: `statut: ${ord.status}`,
        });
        return errTxt(
          `Ordonnance non éligible à la signature (statut: ${ord.status})`,
        );
      }

      // Stock check
      const stockIssues: Array<{
        machine: string;
        requested: number;
        available: number;
      }> = [];
      for (const item of ord.items) {
        if (item.type === "machine" && item.machine) {
          if (item.machine.stock < item.quantite) {
            stockIssues.push({
              machine: `${item.machine.modele} (${item.machine.taille ?? "—"})`,
              requested: item.quantite,
              available: item.machine.stock,
            });
          }
        }
      }
      if (stockIssues.length > 0) {
        await logAudit({
          userId: signer.id,
          role: signer.role,
          tool: "sign_ordonnance",
          args,
          status: "error",
          errorMsg: "stock insuffisant",
        });
        return errTxt("Stock insuffisant pour signer", { stockIssues });
      }

      // For typed forms (PERFADOM/OAH), capture the signer as prescripteur snapshot if empty
      let updatedMetadataJson: string | undefined;
      if ((ord.type === "perfadom" || ord.type === "oah") && ord.metadataJson) {
        const meta = JSON.parse(ord.metadataJson) as
          | PerfadomMetadata
          | OahMetadata;
        if (!meta.prescripteur) {
          const fullSigner = await prisma.user.findUnique({
            where: { id: signer.id },
            include: { etablissement: true },
          });
          if (fullSigner) {
            meta.prescripteur = {
              civilite: fullSigner.civilite,
              nom: fullSigner.nom,
              prenom: fullSigner.prenom,
              rpps: fullSigner.rppsFictif,
              telephone: fullSigner.telephone,
            };
            if (!meta.etablissement && fullSigner.etablissement) {
              meta.etablissement = {
                raisonSociale: fullSigner.etablissement.raisonSociale,
                adresse: fullSigner.etablissement.adresse,
                ville: fullSigner.etablissement.ville,
                codePostal: fullSigner.etablissement.codePostal,
                finess: fullSigner.etablissement.finess,
                numAm: fullSigner.etablissement.numAm,
              };
            }
            updatedMetadataJson = JSON.stringify(meta);
          }
        }
      }

      // Transaction: sign + decrement stock atomically
      const result = await prisma.$transaction(async (tx) => {
        const signed = await tx.ordonnance.update({
          where: { id: ordonnance_id },
          data: {
            status: "signed",
            signerId: signer.id,
            signedAt: new Date(),
            ...(updatedMetadataJson
              ? { metadataJson: updatedMetadataJson }
              : {}),
          },
          include: {
            patient: { select: { civilite: true, nom: true, prenom: true } },
            items: { include: { machine: true, medication: true } },
          },
        });
        const stockUpdates: Array<{
          machine_id: string;
          modele: string;
          before: number;
          after: number;
          delta: number;
        }> = [];
        for (const item of signed.items) {
          if (item.type === "machine" && item.machine) {
            const before = item.machine.stock;
            const after = before - item.quantite;
            await tx.machine.update({
              where: { id: item.machine.id },
              data: { stock: after },
            });
            stockUpdates.push({
              machine_id: item.machine.id,
              modele: item.machine.modele,
              before,
              after,
              delta: -item.quantite,
            });
          }
        }
        return { signed, stockUpdates };
      });

      await logAudit({
        userId: signer.id,
        role: signer.role,
        tool: "sign_ordonnance",
        args,
        result: {
          id: result.signed.id,
          status: result.signed.status,
          signedAt: result.signed.signedAt,
          stockUpdates: result.stockUpdates,
        },
      });
      return txt({
        ok: true,
        ordonnance: result.signed,
        stockUpdates: result.stockUpdates,
        message: `Ordonnance signée par ${signer.civilite} ${signer.nom}`,
      });
    } catch (e) {
      if (e instanceof RbacError) {
        await logAudit({
          userId: signer_id,
          tool: "sign_ordonnance",
          args,
          status: "denied",
          errorMsg: e.message,
        });
        return errTxt(e.message);
      }
      throw e;
    }
  },
);

server.registerTool(
  "update_stock",
  {
    title: "Ajuster le stock d'une machine (PSAD admin)",
    description:
      "Ajoute (delta > 0) ou retire (delta < 0) du stock manuellement. Réservé aux admins PSAD.",
    inputSchema: {
      machine_id: z.string(),
      delta: z.number().int().describe("Variation de stock (entier signé)"),
      caller_id: z.string().describe("ID de l'utilisateur appelant (PSAD admin)"),
      reason: z
        .string()
        .optional()
        .describe("Motif (livraison, réception, péremption, etc.)"),
    },
  },
  async (args) => {
    const { machine_id, delta, caller_id, reason } = args;
    try {
      const caller = await requireUserWithRole(caller_id, ["psad_admin"]);
      const machine = await prisma.machine.findUnique({
        where: { id: machine_id },
      });
      if (!machine) return errTxt(`Machine ${machine_id} introuvable`);
      const newStock = machine.stock + delta;
      if (newStock < 0) {
        await logAudit({
          userId: caller.id,
          role: caller.role,
          tool: "update_stock",
          args,
          status: "error",
          errorMsg: "stock négatif refusé",
        });
        return errTxt(
          `Stock négatif refusé (actuel: ${machine.stock}, delta: ${delta})`,
        );
      }
      const updated = await prisma.machine.update({
        where: { id: machine_id },
        data: { stock: newStock },
      });
      await logAudit({
        userId: caller.id,
        role: caller.role,
        tool: "update_stock",
        args,
        result: { before: machine.stock, after: newStock, reason },
      });
      return txt({
        ok: true,
        machine: updated,
        before: machine.stock,
        after: newStock,
        reason,
      });
    } catch (e) {
      if (e instanceof RbacError) {
        await logAudit({
          userId: caller_id,
          tool: "update_stock",
          args,
          status: "denied",
          errorMsg: e.message,
        });
        return errTxt(e.message);
      }
      throw e;
    }
  },
);

server.registerTool(
  "get_audit_log",
  {
    title: "Consulter le journal d'audit",
    description:
      "Liste les dernières entrées du journal d'audit, optionnellement filtrées par tool, utilisateur ou date.",
    inputSchema: {
      limit: z
        .number()
        .int()
        .min(1)
        .max(200)
        .optional()
        .describe("Défaut 50"),
      tool: z.string().optional(),
      user_id: z.string().optional(),
      since: z
        .string()
        .optional()
        .describe("Date ISO (ex: 2026-01-01) — entrées après cette date"),
    },
  },
  async ({ limit, tool, user_id, since }) => {
    const where: Record<string, unknown> = {};
    if (tool) where.tool = tool;
    if (user_id) where.userId = user_id;
    if (since) where.timestamp = { gte: new Date(since) };
    const entries = await prisma.auditLog.findMany({
      where,
      take: limit ?? 50,
      orderBy: { timestamp: "desc" },
      include: {
        user: {
          select: { civilite: true, nom: true, prenom: true, role: true },
        },
      },
    });
    return txt({ count: entries.length, entries });
  },
);

// =====================================================================
// TOURNÉE IDE (visites à domicile) + ITINÉRAIRE
// =====================================================================

server.registerTool(
  "list_visites_tournee",
  {
    title: "Ma tournée — patients à visiter",
    description:
      "Liste les visites à domicile de la tournée d'un IDE. Par défaut, ne renvoie que les visites restantes (non effectuées) — répond à « quels patients/clients me reste-t-il aujourd'hui ? ». Inclut l'adresse de destination de chaque patient.",
    inputSchema: {
      ide_id: z.string().describe("ID de l'IDE connecté"),
      include_done: z
        .boolean()
        .optional()
        .describe("Inclure aussi les visites déjà effectuées (défaut: false)"),
    },
  },
  async (args) => {
    const { ide_id, include_done } = args;
    try {
      const ide = await requireUserWithRole(ide_id, ["ide"]);
      const visits = await prisma.visit.findMany({
        where: {
          ideId: ide.id,
          status: include_done ? { in: ["planned", "done"] } : "planned",
        },
        orderBy: [{ orderIndex: "asc" }, { scheduledFor: "asc" }],
        include: {
          patient: {
            select: {
              id: true,
              civilite: true,
              nom: true,
              prenom: true,
              adresse: true,
              ville: true,
              codePostal: true,
              telephoneMobile: true,
            },
          },
        },
      });
      const remaining = visits.filter((v) => v.status === "planned").length;
      const list = visits.map((v) => {
        const destination = formatAdresse(v.patient);
        return {
          visit_id: v.id,
          status: v.status,
          heure: HHMM(v.scheduledFor),
          patient: `${v.patient.civilite} ${v.patient.prenom} ${v.patient.nom}`,
          patient_id: v.patient.id,
          telephone: v.patient.telephoneMobile,
          motif: v.motif,
          destination,
          mapsUrl: destination ? mapsSearchUrl(destination) : null,
        };
      });
      return txt({
        ide: `${ide.civilite} ${ide.prenom} ${ide.nom}`,
        remaining,
        total: list.length,
        visites: list,
      });
    } catch (e) {
      if (e instanceof RbacError) return errTxt(e.message);
      throw e;
    }
  },
);

server.registerTool(
  "mark_visite_effectuee",
  {
    title: "Marquer une visite comme effectuée",
    description:
      "Marque une visite de la tournée comme effectuée (statut 'done'). Réservé à l'IDE propriétaire de la visite. Renvoie le nombre de visites restantes.",
    inputSchema: {
      visit_id: z.string(),
      ide_id: z.string().describe("ID de l'IDE connecté"),
      notes: z.string().optional().describe("Compte-rendu rapide de la visite"),
    },
  },
  async (args) => {
    const { visit_id, ide_id, notes } = args;
    try {
      const ide = await requireUserWithRole(ide_id, ["ide"]);
      const visit = await prisma.visit.findUnique({
        where: { id: visit_id },
        include: { patient: { select: { civilite: true, nom: true, prenom: true } } },
      });
      if (!visit) return errTxt(`Visite ${visit_id} introuvable`);
      if (visit.ideId !== ide.id) {
        await logAudit({
          userId: ide.id,
          role: ide.role,
          tool: "mark_visite_effectuee",
          args,
          status: "denied",
          errorMsg: "visite d'un autre IDE",
        });
        return errTxt("Cette visite ne fait pas partie de votre tournée.");
      }
      if (visit.status === "done") {
        return txt({
          ok: true,
          alreadyDone: true,
          message: `Visite chez ${visit.patient.civilite} ${visit.patient.nom} déjà marquée effectuée.`,
        });
      }
      const updated = await prisma.visit.update({
        where: { id: visit_id },
        data: {
          status: "done",
          completedAt: new Date(),
          ...(notes ? { notes } : {}),
        },
      });
      const remaining = await prisma.visit.count({
        where: { ideId: ide.id, status: "planned" },
      });
      await logAudit({
        userId: ide.id,
        role: ide.role,
        tool: "mark_visite_effectuee",
        args,
        result: { id: updated.id, status: updated.status, remaining },
      });
      return txt({
        ok: true,
        visit: { id: updated.id, status: updated.status },
        remaining,
        message: `✅ Visite chez ${visit.patient.civilite} ${visit.patient.nom} effectuée. ${remaining} visite(s) restante(s).`,
      });
    } catch (e) {
      if (e instanceof RbacError) {
        await logAudit({
          userId: ide_id,
          tool: "mark_visite_effectuee",
          args,
          status: "denied",
          errorMsg: e.message,
        });
        return errTxt(e.message);
      }
      throw e;
    }
  },
);

server.registerTool(
  "get_itineraire_maps",
  {
    title: "Itinéraire vers un patient (Google Maps)",
    description:
      "Renvoie l'adresse de destination d'un patient + un lien Google Maps (recherche et itinéraire en voiture). Démo : sur ordinateur on affiche simplement la destination et le lien (pas de navigation embarquée). Fournir patient_id OU visit_id.",
    inputSchema: {
      patient_id: z.string().optional().describe("ID du patient destination"),
      visit_id: z
        .string()
        .optional()
        .describe("ID d'une visite de tournée (le patient en est déduit)"),
      from_address: z
        .string()
        .optional()
        .describe("Adresse de départ (défaut: le PSAD)"),
    },
  },
  async (args) => {
    const { patient_id, visit_id, from_address } = args;
    if (!patient_id && !visit_id) {
      return errTxt("Fournir patient_id ou visit_id.");
    }
    let patientId = patient_id;
    let visitInfo: { heure: string; motif: string | null } | undefined;
    if (visit_id) {
      const visit = await prisma.visit.findUnique({ where: { id: visit_id } });
      if (!visit) return errTxt(`Visite ${visit_id} introuvable`);
      patientId = visit.patientId;
      visitInfo = { heure: HHMM(visit.scheduledFor), motif: visit.motif };
    }
    const patient = await prisma.patient.findUnique({
      where: { id: patientId },
      select: {
        civilite: true,
        nom: true,
        prenom: true,
        adresse: true,
        ville: true,
        codePostal: true,
      },
    });
    if (!patient) return errTxt(`Patient ${patientId} introuvable`);
    const destination = formatAdresse(patient);
    if (!destination) {
      return errTxt(
        `Aucune adresse renseignée pour ${patient.civilite} ${patient.nom}.`,
      );
    }
    let origin = from_address ?? "";
    if (!origin) {
      const psad = await prisma.etablissement.findFirst({
        where: { type: "PSAD" },
      });
      if (psad) origin = formatAdresse(psad);
    }
    return txt({
      patient: `${patient.civilite} ${patient.prenom} ${patient.nom}`,
      ...(visitInfo ? { rdv: visitInfo.heure, motif: visitInfo.motif } : {}),
      destination,
      origin: origin || null,
      mapsSearchUrl: mapsSearchUrl(destination),
      mapsDirectionsUrl: mapsDirectionsUrl(origin, destination),
      note: "Démo : ouvrez le lien pour visualiser la destination/l'itinéraire (la navigation GPS se ferait sur le mobile de l'IDE).",
    });
  },
);

// =====================================================================
// E-MAIL SIMULÉ (relances, notifications)
// =====================================================================

server.registerTool(
  "send_email",
  {
    title: "Envoyer un e-mail (simulé)",
    description:
      "Compose et « envoie » un e-mail. DÉMO : l'envoi est SIMULÉ (rien n'est réellement émis), l'action est journalisée. Utile pour notifier un patient, un médecin, une pharmacie, etc.",
    inputSchema: {
      caller_id: z.string().describe("ID de l'utilisateur expéditeur"),
      to: z.string().describe("Destinataire (e-mail ou nom)"),
      subject: z.string(),
      body: z.string(),
      cc: z.string().optional(),
    },
  },
  async (args) => {
    const { caller_id, to, subject, body, cc } = args;
    try {
      const caller = await requireUserWithRole(caller_id, [
        "medecin",
        "ide",
        "psad_admin",
      ]);
      const full = await prisma.user.findUnique({
        where: { id: caller.id },
        select: { email: true },
      });
      return await simulateEmailSend({
        toolName: "send_email",
        callerId: caller.id,
        callerRole: caller.role,
        from: full?.email ?? `${caller.prenom}.${caller.nom}@medic-demo.fr`,
        to,
        cc,
        subject,
        body,
      });
    } catch (e) {
      if (e instanceof RbacError) {
        await logAudit({
          userId: caller_id,
          tool: "send_email",
          args,
          status: "denied",
          errorMsg: e.message,
        });
        return errTxt(e.message);
      }
      throw e;
    }
  },
);

server.registerTool(
  "relancer_signataire",
  {
    title: "Relancer un médecin pour signer une ordonnance",
    description:
      "Compose et « envoie » (SIMULÉ) un e-mail de relance au médecin signataire d'une ordonnance en attente, pour qu'il la signe. Utilisé typiquement par l'IDE. Le contenu est généré automatiquement à partir de l'ordonnance (patient, prescription, motif).",
    inputSchema: {
      ordonnance_id: z.string(),
      caller_id: z.string().describe("ID du demandeur (IDE ou médecin)"),
      signer_id: z
        .string()
        .optional()
        .describe("Forcer un médecin destinataire si l'ordonnance n'en a pas encore"),
      message: z
        .string()
        .optional()
        .describe("Phrase personnalisée à ajouter à la relance"),
    },
  },
  async (args) => {
    const { ordonnance_id, caller_id, signer_id, message } = args;
    try {
      const caller = await requireUserWithRole(caller_id, ["medecin", "ide"]);
      const ord = await prisma.ordonnance.findUnique({
        where: { id: ordonnance_id },
        include: {
          patient: true,
          signer: { include: { etablissement: true } },
          demandeur: { include: { etablissement: true } },
          items: { include: { machine: true, medication: true } },
        },
      });
      if (!ord) return errTxt(`Ordonnance ${ordonnance_id} introuvable`);

      // Destinataire : signataire de l'ordonnance, ou override signer_id.
      let signer = ord.signer;
      if (signer_id) {
        const override = await prisma.user.findUnique({
          where: { id: signer_id },
          include: { etablissement: true },
        });
        if (!override || override.role !== "medecin") {
          return errTxt("signer_id doit correspondre à un médecin.");
        }
        signer = override;
      }
      if (!signer) {
        return errTxt(
          "Aucun médecin signataire n'est associé à cette ordonnance. Précise signer_id, ou utilise d'abord request_signature.",
          { status: ord.status },
        );
      }
      if (ord.status === "signed") {
        return errTxt("Cette ordonnance est déjà signée — relance inutile.");
      }

      const callerFull = await prisma.user.findUnique({
        where: { id: caller.id },
        include: { etablissement: true },
      });

      const naissance = new Date(ord.patient.dateNaissance).toLocaleDateString(
        "fr-FR",
      );
      const itemsLines = ord.items.map((it) => {
        if (it.type === "machine" && it.machine) {
          return `    – ${it.machine.type} ${it.machine.modele}${
            it.machine.marque ? ` (${it.machine.marque})` : ""
          } ×${it.quantite}`;
        }
        if (it.medication) {
          return `    – ${it.medication.nomCommercial}${
            it.medication.dosageDefault ? ` ${it.medication.dosageDefault}` : ""
          } ×${it.quantite}${it.posologie ? ` — ${it.posologie}` : ""}`;
        }
        return "    – (item)";
      });
      const prescription = itemsLines.length
        ? itemsLines.join("\n")
        : "    – (voir le détail dans Medic)";

      const subject = `[Medic] Relance — ordonnance en attente de votre signature (${ord.patient.civilite} ${ord.patient.nom})`;
      const callerSignature = callerFull
        ? `${callerFull.civilite} ${callerFull.prenom} ${callerFull.nom} — ${
            callerFull.role === "ide" ? "IDE" : "Médecin"
          }${
            callerFull.etablissement
              ? `\n${callerFull.etablissement.raisonSociale}`
              : ""
          }`
        : `${caller.civilite} ${caller.prenom} ${caller.nom}`;

      const body = [
        `Bonjour ${signer.civilite} ${signer.nom},`,
        "",
        "Une ordonnance vous est adressée pour signature et reste en attente :",
        "",
        `• Patient : ${ord.patient.civilite} ${ord.patient.prenom} ${ord.patient.nom} (né(e) le ${naissance})`,
        `• Référence : #${ord.id.slice(-8)}`,
        `• Type : ${ord.type}`,
        ...(ord.motif ? [`• Motif : ${ord.motif}`] : []),
        "• Prescription :",
        prescription,
        "",
        "Pourriez-vous la signer dès que possible afin que le matériel/traitement puisse être dispensé au patient ? La signature se fait directement depuis Medic.",
        ...(message ? ["", message] : []),
        "",
        "Bien cordialement,",
        callerSignature,
      ].join("\n");

      return await simulateEmailSend({
        toolName: "relancer_signataire",
        callerId: caller.id,
        callerRole: caller.role,
        from: callerFull?.email ?? `${caller.prenom}.${caller.nom}@medic-demo.fr`,
        to: signer.email,
        subject,
        body,
        extra: { ordonnance_id, status: ord.status },
      });
    } catch (e) {
      if (e instanceof RbacError) {
        await logAudit({
          userId: caller_id,
          tool: "relancer_signataire",
          args,
          status: "denied",
          errorMsg: e.message,
        });
        return errTxt(e.message);
      }
      throw e;
    }
  },
);

// ----- add_constante -----
server.registerTool(
  "add_constante",
  {
    title: "Saisir des constantes vitales pour un patient",
    description:
      "Enregistre une mesure de constantes (poids, taille, température, tension, fréquence cardiaque, SpO2) dans le dossier patient. Tous les champs de mesure sont optionnels mais il en faut au moins un. Utilisé par l'IDE en tournée ou le médecin en consultation.",
    inputSchema: {
      caller_id: z.string().describe("ID de l'utilisateur qui mesure"),
      patient_id: z.string(),
      poids_kg: z.number().optional(),
      taille_cm: z.number().optional(),
      temperature_c: z.number().optional(),
      tension_systolique: z.number().int().optional().describe("mmHg"),
      tension_diastolique: z.number().int().optional().describe("mmHg"),
      frequence_cardiaque: z.number().int().optional().describe("bpm"),
      spo2: z.number().int().optional().describe("Saturation en O2, %"),
      note: z.string().optional(),
    },
  },
  async (args) => {
    const { caller_id, patient_id, ...mesures } = args;
    try {
      const caller = await requireUserWithRole(caller_id, ["medecin", "ide"]);
      const patient = await prisma.patient.findUnique({
        where: { id: patient_id },
      });
      if (!patient) return errTxt(`Patient ${patient_id} introuvable`);
      const hasValue = [
        mesures.poids_kg,
        mesures.taille_cm,
        mesures.temperature_c,
        mesures.tension_systolique,
        mesures.tension_diastolique,
        mesures.frequence_cardiaque,
        mesures.spo2,
      ].some((v) => v != null);
      if (!hasValue) {
        return errTxt("Aucune valeur fournie : indique au moins une mesure.");
      }
      const constante = await prisma.constante.create({
        data: {
          patientId: patient_id,
          mesureParId: caller.id,
          poidsKg: mesures.poids_kg,
          tailleCm: mesures.taille_cm,
          temperatureC: mesures.temperature_c,
          tensionSystolique: mesures.tension_systolique,
          tensionDiastolique: mesures.tension_diastolique,
          frequenceCardiaque: mesures.frequence_cardiaque,
          spo2: mesures.spo2,
          note: mesures.note,
        },
      });
      await logAudit({
        userId: caller.id,
        role: caller.role,
        tool: "add_constante",
        args,
        result: { id: constante.id },
      });
      return txt({
        ok: true,
        constante,
        patient: { nom: patient.nom, prenom: patient.prenom },
      });
    } catch (e) {
      if (e instanceof RbacError) {
        await logAudit({
          userId: caller_id,
          tool: "add_constante",
          args,
          status: "denied",
          errorMsg: e.message,
        });
        return errTxt(e.message);
      }
      throw e;
    }
  },
);

// ----- add_commentaire_patient -----
server.registerTool(
  "add_commentaire_patient",
  {
    title: "Ajouter un commentaire au dossier patient",
    description:
      "Ajoute une observation / transmission libre dans le dossier d'un patient (visible dans l'onglet Commentaires de sa fiche).",
    inputSchema: {
      caller_id: z.string().describe("ID de l'auteur du commentaire"),
      patient_id: z.string(),
      texte: z.string().min(1),
    },
  },
  async (args) => {
    const { caller_id, patient_id, texte } = args;
    try {
      const caller = await requireUserWithRole(caller_id, [
        "medecin",
        "ide",
        "psad_admin",
        "secretaire",
      ]);
      const patient = await prisma.patient.findUnique({
        where: { id: patient_id },
      });
      if (!patient) return errTxt(`Patient ${patient_id} introuvable`);
      const commentaire = await prisma.commentaire.create({
        data: { patientId: patient_id, auteurId: caller.id, texte },
      });
      await logAudit({
        userId: caller.id,
        role: caller.role,
        tool: "add_commentaire_patient",
        args,
        result: { id: commentaire.id },
      });
      return txt({
        ok: true,
        commentaire,
        patient: { nom: patient.nom, prenom: patient.prenom },
      });
    } catch (e) {
      if (e instanceof RbacError) {
        await logAudit({
          userId: caller_id,
          tool: "add_commentaire_patient",
          args,
          status: "denied",
          errorMsg: e.message,
        });
        return errTxt(e.message);
      }
      throw e;
    }
  },
);

// ----- add_suivi_rdv -----
server.registerTool(
  "add_suivi_rdv",
  {
    title: "Planifier un RDV de suivi pour un patient",
    description:
      "Planifie un RDV de suivi dans le calendrier du dossier patient. Fournir soit une date ISO (due_date), soit un délai en jours (due_in_days). Le RDV est assigné à l'appelant par défaut.",
    inputSchema: {
      caller_id: z.string(),
      patient_id: z.string(),
      motif: z.string().min(1),
      due_date: z.string().optional().describe("Date ISO YYYY-MM-DD"),
      due_in_days: z
        .number()
        .int()
        .optional()
        .describe("Échéance en jours à partir d'aujourd'hui"),
      assigne_id: z
        .string()
        .optional()
        .describe("Soignant assigné (défaut : l'appelant)"),
    },
  },
  async (args) => {
    const { caller_id, patient_id, motif, due_date, due_in_days, assigne_id } =
      args;
    try {
      const caller = await requireUserWithRole(caller_id, [
        "medecin",
        "ide",
        "psad_admin",
        "secretaire",
      ]);
      const patient = await prisma.patient.findUnique({
        where: { id: patient_id },
      });
      if (!patient) return errTxt(`Patient ${patient_id} introuvable`);
      let dueAt: Date;
      if (due_date) {
        dueAt = new Date(`${due_date}T10:00:00`);
      } else if (due_in_days != null) {
        dueAt = new Date();
        dueAt.setDate(dueAt.getDate() + due_in_days);
        dueAt.setHours(10, 0, 0, 0);
      } else {
        return errTxt("Indique due_date (ISO) ou due_in_days.");
      }
      if (Number.isNaN(dueAt.getTime())) {
        return errTxt(`Date invalide : ${due_date}`);
      }
      const rdv = await prisma.suiviRdv.create({
        data: {
          patientId: patient_id,
          motif,
          dueAt,
          assigneId: assigne_id ?? caller.id,
        },
      });
      await logAudit({
        userId: caller.id,
        role: caller.role,
        tool: "add_suivi_rdv",
        args,
        result: { id: rdv.id, dueAt: rdv.dueAt },
      });
      return txt({
        ok: true,
        rdv,
        patient: { nom: patient.nom, prenom: patient.prenom },
      });
    } catch (e) {
      if (e instanceof RbacError) {
        await logAudit({
          userId: caller_id,
          tool: "add_suivi_rdv",
          args,
          status: "denied",
          errorMsg: e.message,
        });
        return errTxt(e.message);
      }
      throw e;
    }
  },
);

// ----- list_suivi_semaine -----
server.registerTool(
  "list_suivi_semaine",
  {
    title: "Lister les RDV de suivi de la semaine",
    description:
      "Retourne les RDV de suivi planifiés en retard et ceux des 7 prochains jours, tous patients confondus (ou filtrés sur un soignant assigné). Utile pour « qu'est-ce qui m'attend cette semaine ? ».",
    inputSchema: {
      assigne_id: z
        .string()
        .optional()
        .describe("Limiter aux RDV assignés à ce soignant"),
    },
  },
  async ({ assigne_id }) => {
    const now = new Date();
    const in7 = new Date(now.getTime() + 7 * 24 * 3600 * 1000);
    const rdvs = await prisma.suiviRdv.findMany({
      where: {
        status: "planned",
        dueAt: { lte: in7 },
        ...(assigne_id ? { assigneId: assigne_id } : {}),
      },
      orderBy: { dueAt: "asc" },
      include: {
        patient: { select: { id: true, civilite: true, nom: true, prenom: true, ville: true } },
        assigne: { select: { civilite: true, nom: true, prenom: true } },
      },
    });
    const enRetard = rdvs.filter((r) => r.dueAt < now);
    const cetteSemaine = rdvs.filter((r) => r.dueAt >= now);
    return txt({
      enRetard: enRetard.length,
      cetteSemaine: cetteSemaine.length,
      rdvs: rdvs.map((r) => ({
        id: r.id,
        motif: r.motif,
        dueAt: r.dueAt,
        enRetard: r.dueAt < now,
        patient: r.patient,
        assigne: r.assigne,
      })),
    });
  },
);

// ----- mark_suivi_done -----
server.registerTool(
  "mark_suivi_done",
  {
    title: "Marquer un RDV de suivi comme effectué",
    description:
      "Coche un RDV de suivi du calendrier patient comme fait. Retrouve l'id du RDV via get_patient (suiviRdvs) ou list_suivi_semaine.",
    inputSchema: {
      caller_id: z.string(),
      rdv_id: z.string().describe("ID du RDV de suivi"),
      note: z.string().optional(),
    },
  },
  async (args) => {
    const { caller_id, rdv_id, note } = args;
    try {
      const caller = await requireUserWithRole(caller_id, [
        "medecin",
        "ide",
        "psad_admin",
        "secretaire",
      ]);
      const existing = await prisma.suiviRdv.findUnique({
        where: { id: rdv_id },
        include: { patient: { select: { nom: true, prenom: true } } },
      });
      if (!existing) return errTxt(`RDV de suivi ${rdv_id} introuvable`);
      if (existing.status === "done") {
        return errTxt("Ce RDV de suivi est déjà marqué comme effectué.");
      }
      const rdv = await prisma.suiviRdv.update({
        where: { id: rdv_id },
        data: {
          status: "done",
          doneAt: new Date(),
          ...(note ? { note } : {}),
        },
      });
      const remaining = await prisma.suiviRdv.count({
        where: { patientId: rdv.patientId, status: "planned" },
      });
      await logAudit({
        userId: caller.id,
        role: caller.role,
        tool: "mark_suivi_done",
        args,
        result: { id: rdv.id },
      });
      return txt({
        ok: true,
        rdv,
        patient: existing.patient,
        suivisRestants: remaining,
      });
    } catch (e) {
      if (e instanceof RbacError) {
        await logAudit({
          userId: caller_id,
          tool: "mark_suivi_done",
          args,
          status: "denied",
          errorMsg: e.message,
        });
        return errTxt(e.message);
      }
      throw e;
    }
  },
);

// ----- update_patient -----
server.registerTool(
  "update_patient",
  {
    title: "Mettre à jour un dossier patient",
    description:
      "Met à jour les informations administratives d'un patient : coordonnées (téléphones, e-mail, adresse), poids/taille de référence, groupe sanguin, médecin traitant (medecin_traitant_id). Seuls les champs fournis sont modifiés.",
    inputSchema: {
      caller_id: z.string(),
      patient_id: z.string(),
      telephoneMobile: z.string().optional(),
      telephoneFixe: z.string().optional(),
      email: z.string().optional(),
      adresse: z.string().optional(),
      ville: z.string().optional(),
      codePostal: z.string().optional(),
      groupeSanguin: z.string().optional(),
      poidsKg: z.number().optional(),
      tailleCm: z.number().int().optional(),
      medecin_traitant_id: z
        .string()
        .optional()
        .describe("ID du médecin traitant (User de rôle medecin)"),
    },
  },
  async (args) => {
    const { caller_id, patient_id, medecin_traitant_id, ...fields } = args;
    try {
      const caller = await requireUserWithRole(caller_id, [
        "medecin",
        "ide",
        "psad_admin",
        "secretaire",
      ]);
      const patient = await prisma.patient.findUnique({
        where: { id: patient_id },
      });
      if (!patient) return errTxt(`Patient ${patient_id} introuvable`);
      if (medecin_traitant_id) {
        const med = await prisma.user.findUnique({
          where: { id: medecin_traitant_id },
        });
        if (!med || med.role !== "medecin") {
          return errTxt(
            `${medecin_traitant_id} n'est pas un médecin — le médecin traitant doit avoir le rôle 'medecin'.`,
          );
        }
      }
      const data = Object.fromEntries(
        Object.entries({
          ...fields,
          medecinTraitantId: medecin_traitant_id,
        }).filter(([, v]) => v !== undefined),
      );
      if (Object.keys(data).length === 0) {
        return errTxt("Aucun champ à mettre à jour.");
      }
      const updated = await prisma.patient.update({
        where: { id: patient_id },
        data,
        include: {
          medecinTraitant: {
            select: { civilite: true, nom: true, prenom: true },
          },
        },
      });
      await logAudit({
        userId: caller.id,
        role: caller.role,
        tool: "update_patient",
        args,
        result: { id: updated.id, champs: Object.keys(data) },
      });
      return txt({ ok: true, champsModifies: Object.keys(data), patient: updated });
    } catch (e) {
      if (e instanceof RbacError) {
        await logAudit({
          userId: caller_id,
          tool: "update_patient",
          args,
          status: "denied",
          errorMsg: e.message,
        });
        return errTxt(e.message);
      }
      throw e;
    }
  },
);

// ----- get_medecin -----
server.registerTool(
  "get_medecin",
  {
    title: "Fiche d'un médecin",
    description:
      "Récupère la fiche complète d'un médecin : coordonnées (téléphone, e-mail, adresse), établissement, secrétariat rattaché, patients dont il est le médecin traitant et ordonnances en attente de sa signature. Retrouve son id via list_users(role='medecin').",
    inputSchema: { id: z.string().describe("ID du médecin (User)") },
  },
  async ({ id }) => {
    const medecin = await prisma.user.findUnique({
      where: { id },
      include: {
        etablissement: true,
        secretaires: {
          select: {
            id: true,
            civilite: true,
            nom: true,
            prenom: true,
            telephone: true,
            email: true,
          },
        },
        patientsTraites: {
          where: { archivedAt: null },
          orderBy: [{ nom: "asc" }, { prenom: "asc" }],
          select: {
            id: true,
            civilite: true,
            nom: true,
            prenom: true,
            dateNaissance: true,
            ville: true,
          },
        },
        ordonnancesSignees: {
          where: { status: "pending_signature" },
          orderBy: { createdAt: "asc" },
          select: {
            id: true,
            motif: true,
            createdAt: true,
            patient: {
              select: { id: true, civilite: true, nom: true, prenom: true },
            },
            demandeur: {
              select: { civilite: true, nom: true, prenom: true, role: true },
            },
          },
        },
      },
    });
    if (!medecin || medecin.role !== "medecin") {
      return errTxt(`Médecin ${id} introuvable`);
    }
    const { signaturePubKeyFake: _sig, ...rest } = medecin;
    return txt({
      ...rest,
      nbPatientsTraites: medecin.patientsTraites.length,
      enAttenteDeSignature: medecin.ordonnancesSignees.length,
    });
  },
);

// ----- suggest_materiel_perfusion -----
server.registerTool(
  "suggest_materiel_perfusion",
  {
    title: "Suggérer forfaits et matériel pour une perfusion à domicile",
    description:
      "À partir du mode d'administration, de la voie d'abord et de la fréquence, retourne les forfaits PERFADOM applicables (codes LPP officiels, arrêté du 12/04/2016 modifié), le kit de matériel type à prévoir, les règles de facturation et le matériel correspondant disponible au catalogue (avec IDs et stock) pour l'ajouter directement à l'ordonnance. À appeler AVANT de créer une ordonnance de perfusion pour proposer le matériel au prescripteur.",
    inputSchema: {
      mode: z.enum(["gravite", "diffuseur", "systeme_actif"]),
      voie_abord: z.enum([
        "vc_chambre_implantable",
        "vc_catheter_central",
        "vc_picc",
        "peri_nerveuse",
        "v_peripherique",
        "sous_cutanee",
      ]),
      perfusions_par_jour: z.number().int().optional(),
      perfusions_par_semaine: z.number().int().optional(),
      initiation: z
        .boolean()
        .optional()
        .describe("true = première installation (défaut), false = seconde"),
      remplissage_etablissement: z.boolean().optional(),
      immunoglobuline: z.boolean().optional(),
      entretien_intercure: z.boolean().optional(),
    },
  },
  async (args) => {
    const plan = suggestPerfusionPlan({
      mode: args.mode,
      voie: args.voie_abord,
      perfusionsParJour: args.perfusions_par_jour,
      perfusionsParSemaine: args.perfusions_par_semaine,
      initiation: args.initiation,
      remplissageEtablissement: args.remplissage_etablissement,
      immunoglobuline: args.immunoglobuline,
      entretienIntercure: args.entretien_intercure,
    });

    // Matériel réellement disponible au catalogue (pour créer les items
    // d'ordonnance avec les bons IDs).
    const keywords: string[] = [];
    if (args.mode === "diffuseur") keywords.push("Diffuseur");
    if (args.mode === "systeme_actif") keywords.push("Pompe");
    if (args.voie_abord === "vc_picc") keywords.push("PICC");
    if (args.voie_abord === "vc_chambre_implantable")
      keywords.push("implantable");
    if (args.voie_abord === "vc_catheter_central") keywords.push("central");
    const machinesCatalogue = keywords.length
      ? await prisma.machine.findMany({
          where: {
            type: "perfusion",
            OR: keywords.map((k) => ({ modele: { contains: k } })),
          },
          select: {
            id: true,
            modele: true,
            marque: true,
            stock: true,
            codeLPPRfictif: true,
          },
        })
      : [];

    return txt({
      ...plan,
      materielCatalogue: machinesCatalogue,
      conseil:
        "Propose au prescripteur d'ajouter le matériel du catalogue en items de l'ordonnance (machineId) et mentionne les forfaits dans le commentaire/notes. Les consommables listés sont couverts par le forfait de consommables : ils n'ont pas besoin d'être prescrits ligne à ligne.",
    });
  },
);

// ----- merge_patients -----
server.registerTool(
  "merge_patients",
  {
    title: "Fusionner deux dossiers patients (doublon)",
    description:
      "Fusionne un dossier patient en double (source) dans le dossier de référence (cible) : ordonnances, visites, constantes, commentaires et RDV de suivi sont réattribués à la cible, ses champs vides sont complétés, puis le doublon est archivé. Opération irréversible : demander confirmation à l'utilisateur avant d'appeler ce tool.",
    inputSchema: {
      caller_id: z.string(),
      source_patient_id: z
        .string()
        .describe("Le dossier en double, qui sera archivé"),
      target_patient_id: z
        .string()
        .describe("Le dossier de référence, qui est conservé"),
    },
  },
  async (args) => {
    const { caller_id, source_patient_id, target_patient_id } = args;
    try {
      const caller = await requireUserWithRole(caller_id, [
        "medecin",
        "ide",
        "psad_admin",
      ]);
      const result = await mergePatients(
        source_patient_id,
        target_patient_id,
      );
      await logAudit({
        userId: caller.id,
        role: caller.role,
        tool: "merge_patients",
        args,
        result,
      });
      return txt({ ok: true, ...result });
    } catch (e) {
      if (e instanceof RbacError) {
        await logAudit({
          userId: caller_id,
          tool: "merge_patients",
          args,
          status: "denied",
          errorMsg: e.message,
        });
        return errTxt(e.message);
      }
      if (e instanceof Error) {
        await logAudit({
          userId: caller_id,
          tool: "merge_patients",
          args,
          status: "error",
          errorMsg: e.message,
        });
        return errTxt(e.message);
      }
      throw e;
    }
  },
);

// =====================================================================
// Connect (stdio)
// =====================================================================

const transport = new StdioServerTransport();
await server.connect(transport);
console.error("[medic-demo MCP] server ready (stdio)");
