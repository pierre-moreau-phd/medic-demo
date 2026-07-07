// Vérification du système de stock : lecture, ajustement manuel (PSAD admin,
// RBAC, refus du négatif) et décrément atomique à la signature d'une
// ordonnance (dont refus si stock insuffisant).
// Usage : npx tsx src/mcp/test-stock.ts   (puis npm run db:seed pour restaurer)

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
function header(t: string) {
  console.log(`\n${"━".repeat(66)}\n${t}\n${"━".repeat(66)}`);
}
function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(`ASSERTION: ${msg}`);
}

type Machine = { id: string; type: string; modele: string; stock: number };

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
  const client = new Client({ name: "test-stock", version: "0.1.0" });
  await client.connect(transport);

  const users = parseJson<{
    users: Array<{ id: string; role: string; nom: string }>;
  }>(await client.callTool({ name: "list_users", arguments: {} }));
  const garcia = users.users.find((u) => u.role === "psad_admin")!;
  const marie = users.users.find((u) => u.role === "medecin")!;
  const sophie = users.users.find((u) => u.role === "ide")!;
  const patients = parseJson<{ patients: Array<{ id: string }> }>(
    await client.callTool({ name: "list_patients", arguments: { query: "MOREAU" } }),
  );
  const patientId = patients.patients[0].id;

  const readMachine = async (id: string): Promise<Machine> => {
    const r = parseJson<{ machines: Machine[] }>(
      await client.callTool({ name: "list_machines", arguments: {} }),
    );
    return r.machines.find((m) => m.id === id)!;
  };

  // --- 1. Lecture du catalogue ---
  header("1. list_machines — lecture du stock");
  const cat = parseJson<{ count: number; machines: Machine[] }>(
    await client.callTool({ name: "list_machines", arguments: {} }),
  );
  assert(cat.count > 0, "le catalogue doit contenir des machines");
  const m = cat.machines.find((x) => x.stock >= 3) ?? cat.machines[0];
  console.log(`  ${cat.count} machines · cible : ${m.modele} (stock ${m.stock})`);

  // --- 2. Ajustement manuel (PSAD admin) ---
  header("2. update_stock — ajustement PSAD admin (+5)");
  const adj = parseJson<{ ok: boolean; before: number; after: number }>(
    await client.callTool({
      name: "update_stock",
      arguments: { machine_id: m.id, delta: 5, caller_id: garcia.id, reason: "[test] réception" },
    }),
  );
  assert(adj.ok && adj.after === adj.before + 5, "stock +5 attendu");
  const afterAdj = await readMachine(m.id);
  assert(afterAdj.stock === adj.after, "la lecture doit refléter le nouveau stock");
  console.log(`  ${adj.before} → ${adj.after} (persisté ✓)`);

  // --- 3. Refus du stock négatif ---
  header("3. update_stock — refus du passage en négatif");
  const neg = extractText(
    await client.callTool({
      name: "update_stock",
      arguments: { machine_id: m.id, delta: -(afterAdj.stock + 50), caller_id: garcia.id },
    }),
  );
  assert(/négatif/i.test(neg), `refus attendu, reçu : ${neg}`);
  const afterNeg = await readMachine(m.id);
  assert(afterNeg.stock === afterAdj.stock, "le stock ne doit pas avoir bougé");
  console.log("  refusé, stock inchangé ✓");

  // --- 4. RBAC : une IDE ne peut pas ajuster ---
  header("4. update_stock — RBAC (IDE refusée)");
  const denied = extractText(
    await client.callTool({
      name: "update_stock",
      arguments: { machine_id: m.id, delta: 1, caller_id: sophie.id },
    }),
  );
  assert(/refusée|rôle/i.test(denied), `RBAC attendu, reçu : ${denied}`);
  console.log("  IDE refusée ✓");

  // --- 5. Décrément atomique à la signature ---
  header("5. sign_ordonnance — décrément du stock (qté 2)");
  const stockAvant = (await readMachine(m.id)).stock;
  const draft = parseJson<{ ok: boolean; ordonnance: { id: string } }>(
    await client.callTool({
      name: "create_ordonnance_draft",
      arguments: {
        patient_id: patientId,
        demandeur_id: marie.id,
        items: [{ type: "machine", machine_id: m.id, quantite: 2 }],
        motif: "[test] décrément stock",
      },
    }),
  );
  assert(draft.ok, "brouillon créé");
  await client.callTool({
    name: "request_signature",
    arguments: { ordonnance_id: draft.ordonnance.id, signer_id: marie.id },
  });
  const signed = parseJson<{ ok: boolean }>(
    await client.callTool({
      name: "sign_ordonnance",
      arguments: { ordonnance_id: draft.ordonnance.id, signer_id: marie.id },
    }),
  );
  assert(signed.ok, "signature ok");
  const stockApres = (await readMachine(m.id)).stock;
  assert(
    stockApres === stockAvant - 2,
    `stock attendu ${stockAvant - 2}, obtenu ${stockApres}`,
  );
  console.log(`  ${stockAvant} → ${stockApres} après signature (−2 ✓)`);

  // --- 6. Signature refusée si stock insuffisant ---
  header("6. sign_ordonnance — refus si stock insuffisant");
  const cur = await readMachine(m.id);
  // Ramène le stock à 1 exactement.
  await client.callTool({
    name: "update_stock",
    arguments: { machine_id: m.id, delta: 1 - cur.stock, caller_id: garcia.id },
  });
  const draft2 = parseJson<{ ok: boolean; ordonnance: { id: string } }>(
    await client.callTool({
      name: "create_ordonnance_draft",
      arguments: {
        patient_id: patientId,
        demandeur_id: marie.id,
        items: [{ type: "machine", machine_id: m.id, quantite: 3 }],
        motif: "[test] stock insuffisant",
      },
    }),
  );
  await client.callTool({
    name: "request_signature",
    arguments: { ordonnance_id: draft2.ordonnance.id, signer_id: marie.id },
  });
  const refus = extractText(
    await client.callTool({
      name: "sign_ordonnance",
      arguments: { ordonnance_id: draft2.ordonnance.id, signer_id: marie.id },
    }),
  );
  assert(/insuffisant/i.test(refus), `refus attendu, reçu : ${refus}`);
  const stockFinal = (await readMachine(m.id)).stock;
  assert(stockFinal === 1, "le stock ne doit pas avoir été décrémenté");
  console.log("  refusée, stock préservé (1) ✓");

  header("✅ test-stock : le système de stock fonctionne");
  await client.close();
  process.exit(0);
}

main().catch((e) => {
  console.error("\n❌ ÉCHEC:", e);
  process.exit(1);
});
