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
  const client = new Client({ name: "test-oah", version: "0.1.0" });
  await client.connect(transport);

  const medecin = json<{ users: Array<{ id: string; nom: string }> }>(
    await client.callTool({ name: "list_users", arguments: { role: "medecin" } }),
  ).users[0];
  const ide = json<{ users: Array<{ id: string }> }>(
    await client.callTool({ name: "list_users", arguments: { role: "ide" } }),
  ).users[0];
  const lp = json<{ patients: Array<{ id: string; nom: string }> }>(
    await client.callTool({
      name: "list_patients",
      arguments: { query: "KERVAL", limit: 1 },
    }),
  );
  const patient = lp.patients[0];

  console.log(`\n=== Création OAH (concentrateur fixe, OLT 16h/j) ===`);
  const r = json<{
    ok: boolean;
    ordonnance: { id: string; type: string; status: string };
    metadata: { source: string; debit: { repos?: number }; dureeParJourHeures: number };
    materielADispenser: string[];
  }>(
    await client.callTool({
      name: "create_oah_ordonnance",
      arguments: {
        patient_id: patient.id,
        demandeur_id: ide.id,
        initiation: true,
        type: "OLT",
        indications: ["hypoxemie_repos"],
        source: "concentrateur_fixe",
        debit: { repos: 2, sommeil: 3 },
        dureeParJourHeures: 16,
        dureeMois: 3,
        saturationCibleMin: 90,
        saturationCibleMax: 94,
      },
    }),
  );
  console.log(`  ✓ ord ${r.ordonnance.id} type=${r.ordonnance.type}`);
  console.log(`  ✓ source : ${r.metadata.source} · ${r.metadata.dureeParJourHeures}h/j`);
  console.log(`  ✓ matériel à dispenser : ${r.materielADispenser.join(", ")}`);

  console.log(`\n=== Signature → décrément stock concentrateur ===`);
  await client.callTool({
    name: "request_signature",
    arguments: {
      ordonnance_id: r.ordonnance.id,
      signer_id: medecin.id,
      requester_id: ide.id,
    },
  });
  const sign = json<{
    ok: boolean;
    stockUpdates: Array<{ modele: string; before: number; after: number }>;
  }>(
    await client.callTool({
      name: "sign_ordonnance",
      arguments: { ordonnance_id: r.ordonnance.id, signer_id: medecin.id },
    }),
  );
  for (const u of sign.stockUpdates) {
    console.log(`  ✓ stock ${u.modele}: ${u.before} → ${u.after}`);
  }

  await client.close();
  console.log("\n✅ Test OAH done.");
  process.exit(0);
}

main().catch((e) => {
  console.error("❌", e);
  process.exit(1);
});
