import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

type TextContent = { type: "text"; text: string };
const txt = (r: { content: unknown[] }) =>
  (r.content[0] as TextContent).text;
const json = <T>(r: { content: unknown[] }) => JSON.parse(txt(r)) as T;

async function main() {
  const transport = new StdioClientTransport({
    command: "node_modules/.bin/tsx",
    args: ["src/mcp/server.ts"],
  });
  const client = new Client({ name: "test-safety", version: "0.1.0" });
  await client.connect(transport);

  // Setup
  const medecin = json<{ users: Array<{ id: string; nom: string }> }>(
    await client.callTool({ name: "list_users", arguments: { role: "medecin" } }),
  ).users[0];
  const ide = json<{ users: Array<{ id: string }> }>(
    await client.callTool({ name: "list_users", arguments: { role: "ide" } }),
  ).users[0];

  const lea = json<{ patients: Array<{ id: string; nom: string; prenom: string }> }>(
    await client.callTool({ name: "list_patients", arguments: { query: "MARTIN", limit: 5 } }),
  ).patients.find((p) => p.prenom === "Léa");
  if (!lea) {
    console.error("❌ Patient Léa MARTIN introuvable");
    process.exit(1);
  }

  const adult = json<{ patients: Array<{ id: string; nom: string }> }>(
    await client.callTool({ name: "list_patients", arguments: { query: "KERVAL", limit: 1 } }),
  ).patients[0];

  // Find some meds
  const tramadol = json<{ medications: Array<{ id: string; nomCommercial: string }> }>(
    await client.callTool({ name: "list_medications", arguments: { query: "Tramadol" } }),
  ).medications[0];
  const coumadine = json<{ medications: Array<{ id: string; nomCommercial: string }> }>(
    await client.callTool({ name: "list_medications", arguments: { query: "Coumadine" } }),
  ).medications[0];
  const bactrim = json<{ medications: Array<{ id: string; nomCommercial: string }> }>(
    await client.callTool({ name: "list_medications", arguments: { query: "Bactrim" } }),
  ).medications[0];
  const doliprane = json<{ medications: Array<{ id: string; nomCommercial: string }> }>(
    await client.callTool({ name: "list_medications", arguments: { query: "Doliprane" } }),
  ).medications[0];

  console.log(`\n=== Test 1 : Tramadol chez ${lea.prenom} (8 ans) — doit flag CI critical ===`);
  const r1 = json<{ summary: string; alerts: Array<{ severity: string; rule: string; message: string }> }>(
    await client.callTool({
      name: "check_prescription_safety",
      arguments: {
        patient_id: lea.id,
        candidate_medication_ids: [tramadol.id],
      },
    }),
  );
  console.log(`  → ${r1.summary}`);
  for (const a of r1.alerts) console.log(`  [${a.severity}] ${a.rule}: ${a.message}`);

  console.log(`\n=== Test 2 : Coumadine + Bactrim chez ${adult.nom} — doit flag interaction critical ===`);
  const r2 = json<{ summary: string; alerts: Array<{ severity: string; rule: string; message: string }> }>(
    await client.callTool({
      name: "check_prescription_safety",
      arguments: {
        patient_id: adult.id,
        candidate_medication_ids: [coumadine.id, bactrim.id],
      },
    }),
  );
  console.log(`  → ${r2.summary}`);
  for (const a of r2.alerts) console.log(`  [${a.severity}] ${a.rule}: ${a.message}`);

  console.log(`\n=== Test 3 : Doliprane seul chez ${adult.nom} — doit être 0 alerte ===`);
  const r3 = json<{ summary: string; alerts: Array<unknown> }>(
    await client.callTool({
      name: "check_prescription_safety",
      arguments: {
        patient_id: adult.id,
        candidate_medication_ids: [doliprane.id],
      },
    }),
  );
  console.log(`  → ${r3.summary}`);

  console.log(`\n=== Test 4 : create_ordonnance_draft Coumadine+Bactrim → warningsJson en DB ===`);
  const r4 = json<{
    ok: boolean;
    ordonnance: { id: string };
    safetyCheck: { summary: string; alerts: Array<{ severity: string; rule: string }> };
  }>(
    await client.callTool({
      name: "create_ordonnance_draft",
      arguments: {
        patient_id: adult.id,
        demandeur_id: ide.id,
        items: [
          { type: "medication", medication_id: coumadine.id, quantite: 1, dureeJours: 30, posologie: "1 cp/j" },
          { type: "medication", medication_id: bactrim.id, quantite: 1, dureeJours: 7, posologie: "1 cp matin et soir" },
        ],
        motif: "Test interaction",
      },
    }),
  );
  console.log(`  ✓ ordonnance ${r4.ordonnance.id} créée`);
  console.log(`  ✓ ${r4.safetyCheck.summary}`);
  for (const a of r4.safetyCheck.alerts) console.log(`    [${a.severity}] ${a.rule}`);

  await client.close();
  console.log("\n✅ Test sécurité done.");
  process.exit(0);
}

main().catch((e) => {
  console.error("❌", e);
  process.exit(1);
});
