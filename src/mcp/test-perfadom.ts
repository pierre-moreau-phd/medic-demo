import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

type TextContent = { type: "text"; text: string };

function extractText(r: { content: unknown[] }): string {
  return (r.content[0] as TextContent | undefined)?.text ?? "";
}
function parseJson<T>(r: { content: unknown[] }): T {
  return JSON.parse(extractText(r)) as T;
}

async function main() {
  const transport = new StdioClientTransport({
    command: "node_modules/.bin/tsx",
    args: ["src/mcp/server.ts"],
  });
  const client = new Client({ name: "test-perfadom", version: "0.1.0" });
  await client.connect(transport);

  console.log("=== Récupération des entités démo ===");
  const ides = parseJson<{ users: Array<{ id: string; nom: string; prenom: string }> }>(
    await client.callTool({ name: "list_users", arguments: { role: "ide" } }),
  );
  const ide = ides.users[0];
  console.log(`  IDE  : ${ide.prenom} ${ide.nom} (${ide.id})`);

  const medecins = parseJson<{ users: Array<{ id: string; nom: string; prenom: string }> }>(
    await client.callTool({ name: "list_users", arguments: { role: "medecin" } }),
  );
  const medecin = medecins.users[0];
  console.log(`  Méd. : ${medecin.prenom} ${medecin.nom} (${medecin.id})`);

  const lp = parseJson<{ patients: Array<{ id: string; nom: string; prenom: string }> }>(
    await client.callTool({
      name: "list_patients",
      arguments: { query: "KERVAL", limit: 1 },
    }),
  );
  if (lp.patients.length === 0) {
    console.error("❌ Patient KERVAL introuvable — re-seed requis");
    process.exit(1);
  }
  const patient = lp.patients[0];
  console.log(`  Pat. : ${patient.prenom} ${patient.nom} (${patient.id})`);

  console.log("\n=== Création PERFADOM (cas du PDF) ===");
  const r = await client.callTool({
    name: "create_perfadom_ordonnance",
    arguments: {
      patient_id: patient.id,
      demandeur_id: ide.id,
      initiation: true,
      destinataires: ["patient", "pharmacien_ville", "prestataire", "ide_liberal"],
      produits: [
        {
          denomination: "BIONOLYTE G5%, 500 ml",
          voieAbord: "sous_cutanee",
          modeAdmin: "diffuseur",
          dureeAdminHeures: 12,
          frequenceParJour: 2,
          dateDebutCure: "2021-09-23",
          dureeCureJours: 14,
          renouvellements: 1,
        },
      ],
      curePerfNpad: { beneficie26Semaines: false, cureEnCours: false },
    },
  });

  if (r.isError) {
    console.error("❌", extractText(r));
    process.exit(1);
  }
  const created = parseJson<{
    ok: boolean;
    ordonnance: { id: string; status: string; type: string };
    metadata: {
      destinataires: string[];
      produits: Array<{
        denomination: string;
        nbPerfusionsTotal: number;
        voieAbord: string;
        modeAdmin: string;
      }>;
      prescripteur?: { nom: string };
      etablissement?: { raisonSociale: string; finess: string };
    };
  }>(r);

  console.log(`  ✓ ordonnance ${created.ordonnance.id}`);
  console.log(`  ✓ type=${created.ordonnance.type}, status=${created.ordonnance.status}`);
  console.log(
    `  ✓ produit : ${created.metadata.produits[0].denomination} ` +
      `(${created.metadata.produits[0].voieAbord} / ${created.metadata.produits[0].modeAdmin})`,
  );
  console.log(
    `  ✓ nbPerfusionsTotal calculé = ${created.metadata.produits[0].nbPerfusionsTotal} ` +
      `(attendu : 2 × 14 × 2 = 56)`,
  );
  console.log(`  ✓ destinataires : ${created.metadata.destinataires.join(", ")}`);
  console.log(
    `  ✓ prescripteur snapshot : ${created.metadata.prescripteur?.nom ?? "(vide — IDE)"}`,
  );
  console.log(
    `  ✓ établissement snapshot : ${created.metadata.etablissement?.raisonSociale} ` +
      `(FINESS ${created.metadata.etablissement?.finess})`,
  );

  console.log("\n=== Cycle signature (request → sign médecin) ===");
  const reqRes = parseJson<{ ok: boolean; ordonnance: { status: string } }>(
    await client.callTool({
      name: "request_signature",
      arguments: {
        ordonnance_id: created.ordonnance.id,
        signer_id: medecin.id,
        requester_id: ide.id,
      },
    }),
  );
  console.log(`  ✓ status après request : ${reqRes.ordonnance.status}`);

  const signRaw = await client.callTool({
    name: "sign_ordonnance",
    arguments: {
      ordonnance_id: created.ordonnance.id,
      signer_id: medecin.id,
    },
  });
  if (signRaw.isError) {
    console.log(`  ⚠️ sign_ordonnance refusé : ${extractText(signRaw)}`);
  } else {
    const signRes = parseJson<{
      ok: boolean;
      ordonnance: { status: string };
      stockUpdates: Array<{ modele: string; before: number; after: number }>;
    }>(signRaw);
    console.log(`  ✓ status après signature : ${signRes.ordonnance.status}`);
    for (const u of signRes.stockUpdates) {
      console.log(`  ✓ stock ${u.modele}: ${u.before} → ${u.after}`);
    }
  }

  await client.close();
  console.log("\n✅ Test PERFADOM done.");
  process.exit(0);
}

main().catch((e) => {
  console.error("❌", e);
  process.exit(1);
});
