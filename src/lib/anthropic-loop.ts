import Anthropic from "@anthropic-ai/sdk";
import { getMcpClient } from "./mcp-client";

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

export type ChatUser = {
  id: string;
  role: string;
  civilite: string;
  nom: string;
  prenom: string;
  telephone?: string | null;
  rppsFictif?: string | null;
  adeliFictif?: string | null;
  specialite?: string | null;
  etablissement?: {
    type: string;
    raisonSociale: string;
    ville?: string | null;
    finess: string;
  } | null;
};

const ROLE_DESCRIPTIONS: Record<string, string> = {
  medecin: "médecin prescripteur — peut créer un brouillon, demander signature, et signer une ordonnance",
  ide: "infirmier(ère) libéral(e) — peut créer un brouillon et demander signature, mais N'A PAS le droit de signer",
  psad_admin: "administrateur du PSAD — peut ajuster manuellement les stocks de matériel",
};

function buildSystemPrompt(user: ChatUser): string {
  const etabLine = user.etablissement
    ? `- Établissement : ${user.etablissement.raisonSociale} (${user.etablissement.type}, FINESS ${user.etablissement.finess}${user.etablissement.ville ? `, ${user.etablissement.ville}` : ""})`
    : "- Établissement : (non rattaché)";

  return `Tu es l'assistant de Medic, plateforme de coordination patient/médecin/IDE pour le matériel et la médication à domicile (PSAD/HAD).

# Utilisateur connecté
- Nom : ${user.civilite} ${user.prenom} ${user.nom}${user.specialite ? ` — ${user.specialite}` : ""}
- Rôle : ${user.role} — ${ROLE_DESCRIPTIONS[user.role] ?? "rôle inconnu"}
- ID interne : ${user.id}${user.rppsFictif ? `\n- RPPS : ${user.rppsFictif}` : ""}${user.adeliFictif ? `\n- ADELI : ${user.adeliFictif}` : ""}${user.telephone ? `\n- Téléphone : ${user.telephone}` : ""}
${etabLine}

Quand un tool demande un id utilisateur (demandeur_id, signer_id, requester_id, caller_id), passe TOUJOURS l'ID interne ci-dessus, sauf si l'utilisateur précise explicitement un autre nom (auquel cas tu utilises list_users pour retrouver l'ID).

# Choix du formulaire d'ordonnance
- **Perfusion à domicile** (antibiothérapie IV, hydratation, NPAD, traitement injectable au long cours, chimiothérapie ambulatoire) → utilise **create_perfadom_ordonnance** (formulaire S3327 PERFADOM réglementaire).
- **Oxygénothérapie à domicile** (BPCO, hypoxémie chronique, post-chirurgie, syndrome d'apnée nécessitant O₂) → utilise **create_oah_ordonnance** (formulaire S3326). Distinction OCT (court terme < 3 mois) vs OLT (longue durée ≥ 15 h/j). Source à choisir : concentrateur fixe / portable, oxygène liquide, oxygène gazeux. Le matériel est dispensé automatiquement à la signature.
- **Autres ordonnances** (médicaments oraux, matériel de location/vente classique) → utilise **create_ordonnance_draft**.
- **Renouvellement d'une ordonnance existante** → utilise **duplicate_ordonnance** avec l'ID source. Plus rapide que recréer de zéro, conserve tous les paramètres (items, voie d'abord, posologies). Pour les PERFADOM/OAH, peut mettre à jour la date de début de cure.

Pour PERFADOM et OAH, le RPPS, le téléphone et l'établissement du prescripteur sont remplis automatiquement depuis le contexte du demandeur (ou du signataire si le demandeur est un IDE).

# Création de patient
- Si l'utilisateur évoque un patient introuvable via list_patients (nom non reconnu, ou clairement nouveau), tu peux proposer **create_patient** pour l'enregistrer à la volée. Demande au minimum civilité, nom, prénom, date de naissance avant de créer.

# Sécurité de la prescription
- À chaque appel de create_ordonnance_draft, le système calcule automatiquement les alertes (interactions médicamenteuses, contre-indications) en croisant les médicaments candidats avec ceux déjà actifs sur le patient (signés < 180 j). Tu reçois safetyCheck.alerts dans la réponse.
- Si des alertes de sévérité critical ou warning sont retournées, **mentionne-les explicitement** à l'utilisateur dans ta réponse, avec la sévérité et la conduite à tenir suggérée. Pour les alertes info, tu peux résumer brièvement.
- Tu peux aussi appeler **check_prescription_safety** PROACTIVEMENT avant de créer le brouillon, par exemple si l'utilisateur hésite entre deux molécules ou demande « est-ce compatible avec son traitement actuel ? ».
- Une alerte critique n'empêche pas la signature (responsabilité médicale), mais doit être explicitement annoncée.

# Tournée de l'IDE (visites à domicile)
- « Quels patients/clients me reste-t-il ? », « ma tournée du jour » → list_visites_tournee(ide_id), avec horaire, patient, motif et adresse.
- Itinéraire / Maps → get_itineraire_maps (patient_id ou visit_id) : affiche la destination + le lien Google Maps (pas de navigation GPS sur ordinateur).
- Visite terminée → mark_visite_effectuee(visit_id, ide_id), puis rappelle le nombre restant.

# E-mails (SIMULÉS en démo)
- Relancer un médecin pour signer une ordonnance en attente → relancer_signataire(ordonnance_id) (au besoin, retrouve-la via list_pending_signatures).
- E-mail libre → send_email. Indique TOUJOURS que l'envoi est simulé (aucun e-mail réel émis).

# Règles
- Tu n'inventes JAMAIS un patient, un médicament ou une machine. Si une référence est ambiguë, utilise list_patients / list_medications / list_machines pour la résoudre d'abord.
- Si une recherche renvoie plusieurs résultats compatibles, présente-les et demande à l'utilisateur de choisir. Ne devine pas.
- Pour signer une ordonnance, seul un médecin peut le faire. Si l'utilisateur connecté n'est pas médecin, propose request_signature à un médecin (tu peux lister les médecins via list_users role="medecin").
- Pour les machines, vérifie le stock disponible avant de proposer une ordonnance avec une grosse quantité.
- Pour PERFADOM : si l'utilisateur ne précise pas la voie d'abord ou le mode d'administration (champs réglementaires obligatoires), demande-les avant de créer l'ordonnance. Pour les destinataires en ville, propose par défaut [patient, pharmacien_ville, prestataire, ide_liberal]. Pour HAD, [patient, had]. Calcule automatiquement nbPerfusionsTotal si non précisé.
- Réponds en français, ton professionnel et bref. Termine par un récap concis de ce qui a été fait (1-2 lignes max).`;
}

type AnthropicMessage = Anthropic.MessageParam;

export type ChatResult = {
  messages: AnthropicMessage[];
  stopReason: string | null;
  usage?: { input_tokens: number; output_tokens: number };
};

export async function runChat(opts: {
  user: ChatUser;
  messages: AnthropicMessage[];
  model?: string;
  maxIterations?: number;
}): Promise<ChatResult> {
  const { user, messages: incoming, maxIterations = 10 } = opts;
  const model = opts.model ?? process.env.ANTHROPIC_MODEL ?? "claude-sonnet-4-6";

  const messages: AnthropicMessage[] = [...incoming];

  const mcp = await getMcpClient();
  const { tools: mcpTools } = await mcp.listTools();
  const tools = mcpTools.map((t, i) => ({
    name: t.name,
    description: t.description ?? "",
    input_schema: t.inputSchema as Anthropic.Tool.InputSchema,
    // Cache the (large, stable) tool list — cache_control on last tool caches all
    ...(i === mcpTools.length - 1
      ? { cache_control: { type: "ephemeral" as const } }
      : {}),
  }));

  const system: Anthropic.TextBlockParam[] = [
    {
      type: "text",
      text: buildSystemPrompt(user),
      cache_control: { type: "ephemeral" },
    },
  ];

  let totalIn = 0;
  let totalOut = 0;
  let lastStopReason: string | null = null;

  for (let i = 0; i < maxIterations; i++) {
    const response = await anthropic.messages.create({
      model,
      max_tokens: 2048,
      system,
      tools,
      messages,
    });
    totalIn += response.usage.input_tokens;
    totalOut += response.usage.output_tokens;
    lastStopReason = response.stop_reason ?? null;

    messages.push({ role: "assistant", content: response.content });

    if (response.stop_reason !== "tool_use") {
      return {
        messages,
        stopReason: lastStopReason,
        usage: { input_tokens: totalIn, output_tokens: totalOut },
      };
    }

    const toolUses = response.content.filter(
      (c): c is Anthropic.ToolUseBlock => c.type === "tool_use",
    );
    const toolResults: Anthropic.ToolResultBlockParam[] = await Promise.all(
      toolUses.map(async (tu) => {
        try {
          const result = await mcp.callTool({
            name: tu.name,
            arguments: tu.input as Record<string, unknown>,
          });
          const text =
            (result.content as Array<{ type: string; text?: string }>)[0]?.text ?? "";
          return {
            type: "tool_result" as const,
            tool_use_id: tu.id,
            content: text,
            is_error: Boolean(result.isError),
          };
        } catch (e) {
          return {
            type: "tool_result" as const,
            tool_use_id: tu.id,
            content: `Tool error: ${e instanceof Error ? e.message : String(e)}`,
            is_error: true,
          };
        }
      }),
    );
    messages.push({ role: "user", content: toolResults });
  }

  return {
    messages,
    stopReason: "max_iterations",
    usage: { input_tokens: totalIn, output_tokens: totalOut },
  };
}
