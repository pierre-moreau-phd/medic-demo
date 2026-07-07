// Test d'intégration des tools "dossier patient" (session 2026-07-06) :
// recherche multi-termes, constantes, commentaires, RDV de suivi,
// suggestion de matériel PERFADOM, fusion de doublons + RBAC.
// Usage : npx tsx src/mcp/test-suivi-patient.ts   (puis npm run db:seed pour
// restaurer le jeu de démo)

import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import {
  StdioClientTransport,
  getDefaultEnvironment,
} from "@modelcontextprotocol/sdk/client/stdio.js";

type TextContent = { type: "text"; text: string };
function extractText(result: { content: unknown[] }): string {
  return (result.content[0] as TextContent | undefined)?.text ?? "(no text)";
}
function parseJson<T = unknown>(result: { content: unknown[] }): T {
  return JSON.parse(extractText(result)) as T;
}
function header(title: string) {
  console.log(`\n${"━".repeat(70)}\n${title}\n${"━".repeat(70)}`);
}
function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(`ASSERTION: ${msg}`);
}

async function main() {
  const transport = new StdioClientTransport({
    command: "node_modules/.bin/tsx",
    args: ["src/mcp/server.ts"],
    env: {
      ...getDefaultEnvironment(),
      DATABASE_URL: process.env.DATABASE_URL ?? "file:./dev.db",
      NODE_ENV: "test",
    },
  });
  const client = new Client({ name: "test-suivi-patient", version: "0.1.0" });
  await client.connect(transport);

  // --- Acteurs ---
  const ides = parseJson<{ users: Array<{ id: string; nom: string }> }>(
    await client.callTool({ name: "list_users", arguments: { role: "ide" } }),
  );
  const sophie = ides.users.find((u) => u.nom === "Dubois") ?? ides.users[0];
  const medecins = parseJson<{ users: Array<{ id: string; nom: string }> }>(
    await client.callTool({ name: "list_users", arguments: { role: "medecin" } }),
  );
  const marie = medecins.users.find((u) => u.nom === "Lefèvre") ?? medecins.users[0];
  const admins = parseJson<{ users: Array<{ id: string; nom: string }> }>(
    await client.callTool({ name: "list_users", arguments: { role: "psad_admin" } }),
  );
  const garcia = admins.users[0];

  // --- 1. Recherche multi-termes ---
  header("1. list_patients — recherche multi-termes « MOREAU Lucien »");
  const found = parseJson<{ count: number; patients: Array<{ id: string; nom: string; prenom: string }> }>(
    await client.callTool({ name: "list_patients", arguments: { query: "MOREAU Lucien" } }),
  );
  console.log(`  count=${found.count}`);
  assert(found.count >= 1, "« MOREAU Lucien » doit matcher (nom + prénom)");
  const moreau = found.patients[0];

  // --- 2. add_constante (IDE) ---
  header("2. add_constante — Sophie mesure MOREAU");
  const cst = parseJson<{ ok: boolean; constante: { id: string; tensionSystolique: number } }>(
    await client.callTool({
      name: "add_constante",
      arguments: {
        caller_id: sophie.id,
        patient_id: moreau.id,
        poids_kg: 70.5,
        temperature_c: 36.9,
        tension_systolique: 138,
        tension_diastolique: 82,
        spo2: 96,
        note: "[test] mesure d'intégration",
      },
    }),
  );
  assert(cst.ok && cst.constante.tensionSystolique === 138, "constante créée");
  console.log(`  ok, id=${cst.constante.id}`);

  // RBAC : un psad_admin ne peut pas saisir de constante
  const denied = extractText(
    await client.callTool({
      name: "add_constante",
      arguments: { caller_id: garcia.id, patient_id: moreau.id, poids_kg: 70 },
    }),
  );
  assert(/refusée|rôle/i.test(denied), `RBAC attendu pour psad_admin, reçu : ${denied}`);
  console.log("  RBAC ok : psad_admin refusé");

  // Garde-fou : aucune valeur
  const empty = extractText(
    await client.callTool({
      name: "add_constante",
      arguments: { caller_id: sophie.id, patient_id: moreau.id },
    }),
  );
  assert(/Aucune valeur/i.test(empty), "constante vide refusée");
  console.log("  garde-fou ok : mesure vide refusée");

  // --- 3. add_commentaire_patient ---
  header("3. add_commentaire_patient — Dr Lefèvre commente");
  const com = parseJson<{ ok: boolean; commentaire: { id: string } }>(
    await client.callTool({
      name: "add_commentaire_patient",
      arguments: {
        caller_id: marie.id,
        patient_id: moreau.id,
        texte: "[test] commentaire d'intégration",
      },
    }),
  );
  assert(com.ok, "commentaire créé");
  console.log(`  ok, id=${com.commentaire.id}`);

  // --- 4. add_suivi_rdv + list_suivi_semaine ---
  header("4. add_suivi_rdv (J+3) + list_suivi_semaine");
  const rdv = parseJson<{ ok: boolean; rdv: { id: string } }>(
    await client.callTool({
      name: "add_suivi_rdv",
      arguments: {
        caller_id: sophie.id,
        patient_id: moreau.id,
        motif: "[test] contrôle d'intégration",
        due_in_days: 3,
      },
    }),
  );
  assert(rdv.ok, "RDV créé");
  const semaine = parseJson<{
    enRetard: number;
    cetteSemaine: number;
    rdvs: Array<{ id: string; motif: string }>;
  }>(
    await client.callTool({
      name: "list_suivi_semaine",
      arguments: { assigne_id: sophie.id },
    }),
  );
  console.log(`  enRetard=${semaine.enRetard}, cetteSemaine=${semaine.cetteSemaine}`);
  assert(
    semaine.rdvs.some((r) => r.id === rdv.rdv.id),
    "le RDV créé doit apparaître dans la semaine de Sophie",
  );
  console.log("  RDV retrouvé dans la vue semaine");

  // --- 4bis. get_patient enrichi + mark_suivi_done + update_patient + get_medecin ---
  header("4bis. get_patient enrichi (constantes/commentaires/suivis)");
  const dossier = parseJson<{
    constantes: unknown[];
    commentaires: unknown[];
    suiviRdvs: Array<{ id: string }>;
    medecinTraitant: { nom: string } | null;
  }>(await client.callTool({ name: "get_patient", arguments: { id: moreau.id } }));
  assert(dossier.constantes.length >= 1, "get_patient doit inclure les constantes");
  assert(dossier.commentaires.length >= 1, "get_patient doit inclure les commentaires");
  assert(dossier.suiviRdvs.length >= 1, "get_patient doit inclure les suivis planifiés");
  assert(dossier.medecinTraitant?.nom, "get_patient doit inclure le médecin traitant");
  console.log(
    `  constantes=${dossier.constantes.length}, commentaires=${dossier.commentaires.length}, suivis=${dossier.suiviRdvs.length}, traitant=${dossier.medecinTraitant?.nom}`,
  );

  header("4ter. mark_suivi_done");
  const done = parseJson<{ ok: boolean; suivisRestants: number }>(
    await client.callTool({
      name: "mark_suivi_done",
      arguments: { caller_id: sophie.id, rdv_id: rdv.rdv.id },
    }),
  );
  assert(done.ok, "RDV marqué fait");
  const dejaFait = extractText(
    await client.callTool({
      name: "mark_suivi_done",
      arguments: { caller_id: sophie.id, rdv_id: rdv.rdv.id },
    }),
  );
  assert(/déjà/i.test(dejaFait), "re-marquer un RDV fait doit être refusé");
  console.log(`  ok, restants=${done.suivisRestants}, garde-fou double-clic ok`);

  header("4quater. update_patient (téléphone + médecin traitant)");
  const upd = parseJson<{
    ok: boolean;
    champsModifies: string[];
    patient: { telephoneFixe: string | null; medecinTraitant: { nom: string } | null };
  }>(
    await client.callTool({
      name: "update_patient",
      arguments: {
        caller_id: sophie.id,
        patient_id: moreau.id,
        telephoneFixe: "0353013456",
        medecin_traitant_id:
          medecins.users.find((m) => m.nom === "Petit")?.id ?? marie.id,
      },
    }),
  );
  assert(upd.ok && upd.patient.telephoneFixe === "0353013456", "téléphone mis à jour");
  assert(upd.patient.medecinTraitant?.nom === "Petit", "médecin traitant mis à jour");
  const badMed = extractText(
    await client.callTool({
      name: "update_patient",
      arguments: {
        caller_id: sophie.id,
        patient_id: moreau.id,
        medecin_traitant_id: sophie.id,
      },
    }),
  );
  assert(/pas un médecin/i.test(badMed), "IDE refusée comme médecin traitant");
  console.log(`  ok (${upd.champsModifies.join(", ")}), garde-fou rôle ok`);

  header("4quinquies. get_medecin");
  const fiche = parseJson<{
    secretaires: Array<{ nom: string }>;
    nbPatientsTraites: number;
    enAttenteDeSignature: number;
  }>(
    await client.callTool({
      name: "get_medecin",
      arguments: { id: marie.id },
    }),
  );
  assert(fiche.secretaires.length >= 1, "le médecin doit avoir son secrétariat");
  assert(fiche.nbPatientsTraites >= 1, "patients rattachés attendus");
  console.log(
    `  secrétaires=${fiche.secretaires.map((s) => s.nom).join(",")}, patients=${fiche.nbPatientsTraites}, à signer=${fiche.enAttenteDeSignature}`,
  );

  // --- 5. suggest_materiel_perfusion ---
  header("5. suggest_materiel_perfusion — diffuseur / PICC / 2 par jour");
  const plan = parseJson<{
    forfaits: Array<{ nom: string; codeLPP: string }>;
    materiel: string[];
    materielCatalogue: Array<{ id: string; modele: string; stock: number }>;
  }>(
    await client.callTool({
      name: "suggest_materiel_perfusion",
      arguments: {
        mode: "diffuseur",
        voie_abord: "vc_picc",
        perfusions_par_jour: 2,
        initiation: true,
      },
    }),
  );
  const noms = plan.forfaits.map((f) => f.nom);
  console.log(`  forfaits: ${noms.join(", ")}`);
  console.log(`  matériel: ${plan.materiel.length} items, catalogue: ${plan.materielCatalogue.map((m) => m.modele).join(" | ")}`);
  assert(noms.includes("PERFADOM 4"), "installation diffuseur = PERFADOM 4");
  assert(noms.includes("PERFADOM 8"), "suivi diffuseur = PERFADOM 8");
  assert(noms.includes("PERFADOM 38"), "2/j diffuseur = PERFADOM 38");
  assert(
    plan.materielCatalogue.some((m) => /Diffuseur/i.test(m.modele)),
    "le catalogue doit remonter les diffuseurs en stock",
  );

  // --- 6. merge_patients (doublon IA) ---
  header("6. merge_patients — doublon créé par l'IA puis fusionné");
  const doublon = parseJson<{ ok: boolean; patient: { id: string } }>(
    await client.callTool({
      name: "create_patient",
      arguments: {
        caller_id: marie.id,
        civilite: "M.",
        nom: "MOREAU",
        prenom: "Lucien",
        dateNaissance: "1942-07-18",
        telephoneMobile: "0699999999",
      },
    }),
  );
  assert(doublon.ok, "doublon créé");
  await client.callTool({
    name: "add_commentaire_patient",
    arguments: {
      caller_id: sophie.id,
      patient_id: doublon.patient.id,
      texte: "[test] commentaire sur le doublon",
    },
  });
  const merge = parseJson<{
    ok: boolean;
    moved: { commentaires: number };
    filledFields: string[];
  }>(
    await client.callTool({
      name: "merge_patients",
      arguments: {
        caller_id: garcia.id,
        source_patient_id: doublon.patient.id,
        target_patient_id: moreau.id,
      },
    }),
  );
  assert(merge.ok, "fusion ok");
  assert(merge.moved.commentaires >= 1, "le commentaire du doublon doit suivre");
  console.log(`  moved=${JSON.stringify(merge.moved)} filled=${merge.filledFields.join(",") || "(aucun)"}`);

  const after = parseJson<{ count: number }>(
    await client.callTool({ name: "list_patients", arguments: { query: "MOREAU Lucien" } }),
  );
  assert(after.count === 1, `le doublon archivé ne doit plus apparaître (count=${after.count})`);
  console.log("  doublon archivé, un seul MOREAU visible");

  // Fusion avec soi-même → erreur propre
  const selfMerge = extractText(
    await client.callTool({
      name: "merge_patients",
      arguments: {
        caller_id: garcia.id,
        source_patient_id: moreau.id,
        target_patient_id: moreau.id,
      },
    }),
  );
  assert(/lui-même/i.test(selfMerge), "fusion avec soi-même refusée");
  console.log("  garde-fou ok : fusion avec soi-même refusée");

  header("✅ test-suivi-patient : tous les tests passent");
  await client.close();
  process.exit(0);
}

main().catch((e) => {
  console.error("\n❌ ÉCHEC:", e);
  process.exit(1);
});
