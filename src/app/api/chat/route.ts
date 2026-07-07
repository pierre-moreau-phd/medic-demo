import { NextRequest } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { prisma } from "@/lib/db";
import { getMcpClient } from "@/lib/mcp-client";
import type { ChatUser } from "@/lib/anthropic-loop";

export const runtime = "nodejs";
export const maxDuration = 120;

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

const ROLE_DESCRIPTIONS: Record<string, string> = {
  medecin: "médecin prescripteur — peut créer un brouillon, demander signature, et signer une ordonnance",
  ide: "infirmier(ère) libéral(e) — peut créer un brouillon et demander signature, mais N'A PAS le droit de signer",
  psad_admin: "administrateur du PSAD — peut ajuster manuellement les stocks de matériel",
  secretaire:
    "secrétariat médical — consulte les dossiers, prépare des brouillons et relance les signataires, mais ne signe pas",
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

Quand un tool demande un id utilisateur (demandeur_id, signer_id, requester_id, caller_id), passe TOUJOURS l'ID interne ci-dessus, sauf si l'utilisateur précise explicitement un autre nom.

# Choix du formulaire d'ordonnance
- **Perfusion à domicile** → create_perfadom_ordonnance (S3327).
- **Oxygénothérapie à domicile** → create_oah_ordonnance (S3326). OCT (court terme) vs OLT (≥ 15 h/j). Source : concentrateur fixe/portable, O2 liquide/gazeux. Matériel auto-dispensé à signature.
- **Autres ordonnances** → create_ordonnance_draft.
- **Renouvellement** → duplicate_ordonnance avec l'ID source.

Pour PERFADOM/OAH, RPPS/téléphone/établissement remplis automatiquement depuis le contexte.

# Matériel de perfusion (proposition proactive)
- AVANT de créer une ordonnance de perfusion, appelle suggest_materiel_perfusion (mode, voie d'abord, fréquence) : il retourne les forfaits PERFADOM officiels (codes LPP), le kit de matériel type et le matériel du catalogue (avec IDs + stock).
- Propose ce matériel au prescripteur et, s'il valide, ajoute les machines du catalogue en items de l'ordonnance. Les consommables (pansements, tubulures, NaCl…) sont couverts par le forfait : cite-les dans le commentaire, sans les prescrire ligne à ligne.

# Création de patient
- Si l'utilisateur évoque un patient introuvable, propose create_patient avec civilité/nom/prénom/date de naissance.

# Sécurité de la prescription
- À chaque create_ordonnance_draft, le système calcule automatiquement les alertes (interactions, contre-indications) et les retourne dans safetyCheck.alerts.
- Mentionne explicitement les alertes critical et warning avec la conduite à tenir suggérée.
- Tu peux appeler check_prescription_safety PROACTIVEMENT avant de créer le brouillon.
- Une alerte critique n'empêche pas la signature mais doit être annoncée.

# Tournée de l'IDE (visites à domicile)
- « Quels patients/clients me reste-t-il ? », « ma tournée du jour » → list_visites_tournee(ide_id). Présente les visites restantes avec horaire, patient, motif et adresse.
- Itinéraire / « comment y aller » / Maps → get_itineraire_maps (patient_id ou visit_id). Donne la destination + le lien Google Maps. Sur ordinateur on AFFICHE simplement la destination et le lien (la navigation GPS se ferait sur le mobile de l'IDE).
- Quand l'IDE dit avoir terminé une visite → mark_visite_effectuee(visit_id, ide_id), puis rappelle combien il en reste.

# Fiches de l'interface (liens cliquables)
- L'interface web a des fiches consultables : /patients/{id} (dossier patient : ordonnances, constantes, suivi, commentaires) et /medecins/{id} (fiche médecin).
- Quand tu cites un patient ou un médecin dont tu connais l'id (retourné par les tools), transforme la première mention de son nom en lien markdown relatif : [M. Lucien MOREAU](/patients/<id>), [Dr Marie Lefèvre](/medecins/<id>). L'utilisateur clique pour ouvrir la fiche.

# Dossier patient (lecture et écriture — tout est faisable par le chat)
- Lire un dossier (« résume le dossier », « ses dernières constantes ? », « les transmissions ? ») → get_patient : il contient identité, médecin traitant, ordonnances, constantes, commentaires et RDV de suivi planifiés.
- Fiche d'un médecin (« qui est sa secrétaire ? », « ses patients ? ») → get_medecin (id via list_users).
- Constantes vitales dictées (« M. Untel : tension 13/8, 37,2 °C, 71 kg ») → add_constante. Convertis la tension en mmHg (13/8 = 130/80).
- Observation / transmission à consigner → add_commentaire_patient.
- « À revoir dans X jours/semaines », planifier un contrôle → add_suivi_rdv (due_in_days). « Qu'est-ce qui m'attend cette semaine ? » → list_suivi_semaine. « Le contrôle est fait » → mark_suivi_done.
- Mettre à jour les coordonnées / le médecin traitant → update_patient (seuls les champs cités).
- Doublon de dossier repéré (deux fiches pour le même patient) → propose merge_patients en indiquant clairement quel dossier sera conservé (cible) et lequel sera archivé (source), et attends la confirmation de l'utilisateur avant d'appeler le tool.

# E-mails (SIMULÉS en démo)
- Relancer un médecin pour qu'il signe une ordonnance en attente → relancer_signataire(ordonnance_id) (le contenu est généré automatiquement). Si aucune ordonnance n'est précisée, utilise list_pending_signatures pour la retrouver.
- E-mail libre (patient, pharmacie, confrère…) → send_email.
- IMPORTANT : indique toujours que l'envoi est SIMULÉ (aucun e-mail réel n'est émis) et résume destinataire + objet.

# Règles
- N'invente JAMAIS un patient, médicament ou machine. Utilise list_patients / list_medications / list_machines pour résoudre les ambiguïtés.
- Si plusieurs résultats, demande à l'utilisateur de préciser. Ne devine pas.
- Pour signer une ordonnance, seul un médecin peut le faire. Sinon propose request_signature à un médecin.
- Pour PERFADOM : si voie d'abord ou mode admin manquants, demande-les. Destinataires en ville par défaut : [patient, pharmacien_ville, prestataire, ide_liberal]. HAD : [patient, had]. Calcule nbPerfusionsTotal si non précisé.
- Réponds en français, ton professionnel et bref. Termine par un récap concis (1-2 lignes max).`;
}

export async function POST(req: NextRequest) {
  if (!process.env.ANTHROPIC_API_KEY) {
    return new Response(
      JSON.stringify({
        error:
          "ANTHROPIC_API_KEY non défini. Ajoute-la dans .env puis relance npm run dev.",
      }),
      { status: 500, headers: { "Content-Type": "application/json" } },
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
    return new Response(JSON.stringify({ error: "Utilisateur introuvable" }), {
      status: 404,
      headers: { "Content-Type": "application/json" },
    });
  }

  const stream = new ReadableStream({
    async start(controller) {
      const encoder = new TextEncoder();
      const send = (event: string, data: unknown) => {
        controller.enqueue(
          encoder.encode(`data: ${JSON.stringify({ event, data })}\n\n`),
        );
      };

      try {
        const messages: Anthropic.MessageParam[] = [...body.messages];
        const mcp = await getMcpClient();
        const { tools: mcpTools } = await mcp.listTools();
        const tools = mcpTools.map((t, i) => ({
          name: t.name,
          description: t.description ?? "",
          input_schema: t.inputSchema as Anthropic.Tool.InputSchema,
          ...(i === mcpTools.length - 1
            ? { cache_control: { type: "ephemeral" as const } }
            : {}),
        }));
        const system: Anthropic.TextBlockParam[] = [
          {
            type: "text",
            text: buildSystemPrompt(user as ChatUser),
            cache_control: { type: "ephemeral" },
          },
        ];

        for (let iter = 0; iter < 10; iter++) {
          send("turn_start", { iter });

          const apiStream = anthropic.messages.stream({
            model: process.env.ANTHROPIC_MODEL ?? "claude-sonnet-4-6",
            max_tokens: 2048,
            system,
            tools,
            messages,
          });

          let activeBlock:
            | {
                type: "text" | "tool_use";
                id?: string;
                name?: string;
                accumulated: string;
              }
            | null = null;

          for await (const event of apiStream) {
            if (event.type === "content_block_start") {
              if (event.content_block.type === "text") {
                activeBlock = { type: "text", accumulated: "" };
                send("text_block_start", {});
              } else if (event.content_block.type === "tool_use") {
                activeBlock = {
                  type: "tool_use",
                  id: event.content_block.id,
                  name: event.content_block.name,
                  accumulated: "",
                };
                send("tool_use_start", {
                  id: event.content_block.id,
                  name: event.content_block.name,
                });
              }
            } else if (event.type === "content_block_delta") {
              if (event.delta.type === "text_delta") {
                send("text_delta", { text: event.delta.text });
                if (activeBlock?.type === "text") {
                  activeBlock.accumulated += event.delta.text;
                }
              } else if (event.delta.type === "input_json_delta") {
                if (activeBlock?.type === "tool_use") {
                  activeBlock.accumulated += event.delta.partial_json;
                }
              }
            } else if (event.type === "content_block_stop") {
              if (activeBlock?.type === "tool_use") {
                let input: unknown = {};
                try {
                  input = activeBlock.accumulated
                    ? JSON.parse(activeBlock.accumulated)
                    : {};
                } catch {
                  input = {};
                }
                send("tool_use_end", {
                  id: activeBlock.id,
                  name: activeBlock.name,
                  input,
                });
              } else if (activeBlock?.type === "text") {
                send("text_block_end", {});
              }
              activeBlock = null;
            }
          }

          const finalMessage = await apiStream.finalMessage();
          messages.push({ role: "assistant", content: finalMessage.content });

          if (finalMessage.stop_reason !== "tool_use") {
            send("done", { messages, stopReason: finalMessage.stop_reason });
            controller.close();
            return;
          }

          // Execute tool calls
          const toolUses = finalMessage.content.filter(
            (c): c is Anthropic.ToolUseBlock => c.type === "tool_use",
          );
          const toolResults: Anthropic.ToolResultBlockParam[] =
            await Promise.all(
              toolUses.map(async (tu) => {
                try {
                  const result = await mcp.callTool({
                    name: tu.name,
                    arguments: tu.input as Record<string, unknown>,
                  });
                  const text =
                    (result.content as Array<{ type: string; text?: string }>)[0]
                      ?.text ?? "";
                  const isError: boolean = Boolean(result.isError);
                  send("tool_result", {
                    tool_use_id: tu.id,
                    content: text,
                    is_error: isError,
                  });
                  return {
                    type: "tool_result" as const,
                    tool_use_id: tu.id,
                    content: text,
                    is_error: isError,
                  };
                } catch (e) {
                  const errText =
                    e instanceof Error ? e.message : String(e);
                  send("tool_result", {
                    tool_use_id: tu.id,
                    content: errText,
                    is_error: true,
                  });
                  return {
                    type: "tool_result" as const,
                    tool_use_id: tu.id,
                    content: errText,
                    is_error: true,
                  };
                }
              }),
            );
          messages.push({ role: "user", content: toolResults });
        }

        send("done", { messages, stopReason: "max_iterations" });
        controller.close();
      } catch (e) {
        console.error("[/api/chat] stream error:", e);
        send("error", {
          message: e instanceof Error ? e.message : String(e),
        });
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
