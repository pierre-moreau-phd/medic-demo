import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

type TextContent = { type: "text"; text: string };

function extractText(result: { content: unknown[] }): string {
  const first = result.content[0] as TextContent | undefined;
  return first?.text ?? "(no text content)";
}

function parseJson<T = unknown>(result: { content: unknown[] }): T {
  return JSON.parse(extractText(result)) as T;
}

function truncate(s: string, max = 1500): string {
  return s.length > max
    ? `${s.slice(0, max)}\n…(truncated, ${s.length} chars total)`
    : s;
}

function header(title: string) {
  console.log(`\n${"━".repeat(70)}\n${title}\n${"━".repeat(70)}`);
}

function step(title: string) {
  console.log(`\n→ ${title}`);
}

async function main() {
  const transport = new StdioClientTransport({
    command: "tsx",
    args: ["src/mcp/server.ts"],
  });
  const client = new Client({
    name: "medic-demo-test-client",
    version: "0.1.0",
  });

  console.log("→ Connect to MCP server (stdio)");
  await client.connect(transport);

  header("Tools available");
  const { tools } = await client.listTools();
  for (const t of tools) console.log(`  • ${t.name} — ${t.description}`);

  // ---------------- Setup: pick demo entities ----------------
  header("Setup — pick demo entities");

  step("list_users role=medecin");
  const medecins = parseJson<{ users: Array<{ id: string; civilite: string; nom: string; prenom: string }> }>(
    await client.callTool({ name: "list_users", arguments: { role: "medecin" } }),
  );
  const medecin = medecins.users[0];
  console.log(`  ✓ ${medecin.civilite} ${medecin.prenom} ${medecin.nom} (${medecin.id})`);

  step("list_users role=ide");
  const ides = parseJson<{ users: Array<{ id: string; civilite: string; nom: string; prenom: string }> }>(
    await client.callTool({ name: "list_users", arguments: { role: "ide" } }),
  );
  const ide = ides.users[0];
  console.log(`  ✓ ${ide.civilite} ${ide.prenom} ${ide.nom} (${ide.id})`);

  step("list_users role=psad_admin");
  const admins = parseJson<{ users: Array<{ id: string; civilite: string; nom: string; prenom: string }> }>(
    await client.callTool({ name: "list_users", arguments: { role: "psad_admin" } }),
  );
  const admin = admins.users[0];
  console.log(`  ✓ ${admin.civilite} ${admin.prenom} ${admin.nom} (${admin.id})`);

  step("list_patients limit=1");
  const patients = parseJson<{ patients: Array<{ id: string; civilite: string; nom: string; prenom: string }> }>(
    await client.callTool({ name: "list_patients", arguments: { limit: 1 } }),
  );
  const patient = patients.patients[0];
  console.log(`  ✓ ${patient.civilite} ${patient.prenom} ${patient.nom} (${patient.id})`);

  step("list_machines type=CPAP onlyInStock");
  const cpaps = parseJson<{ machines: Array<{ id: string; modele: string; taille: string | null; stock: number }> }>(
    await client.callTool({
      name: "list_machines",
      arguments: { type: "CPAP", onlyInStock: true },
    }),
  );
  const machine = cpaps.machines[0];
  console.log(`  ✓ ${machine.modele} ${machine.taille ?? ""} — stock initial: ${machine.stock}`);
  const stockBefore = machine.stock;

  step("list_medications query=Doliprane");
  const meds = parseJson<{ medications: Array<{ id: string; nomCommercial: string; dosageDefault: string | null }> }>(
    await client.callTool({ name: "list_medications", arguments: { query: "Doliprane" } }),
  );
  const med = meds.medications[0];
  console.log(`  ✓ ${med.nomCommercial} ${med.dosageDefault ?? ""}`);

  // ---------------- Workflow: create draft → request → sign ----------------
  header("Workflow ordonnance");

  step("create_ordonnance_draft (demandeur=IDE) → 1 machine + 1 médicament");
  const draftResult = await client.callTool({
    name: "create_ordonnance_draft",
    arguments: {
      patient_id: patient.id,
      demandeur_id: ide.id,
      motif: "Renouvellement matériel CPAP + antalgie",
      items: [
        { type: "machine", machine_id: machine.id, quantite: 1, dureeJours: 180 },
        {
          type: "medication",
          medication_id: med.id,
          quantite: 1,
          dureeJours: 30,
          posologie: "1 comprimé matin et soir si douleur",
        },
      ],
    },
  });
  const draft = parseJson<{ ok: boolean; ordonnance: { id: string; status: string } }>(draftResult);
  console.log(`  ✓ ordonnance ${draft.ordonnance.id} créée (status=${draft.ordonnance.status})`);
  const ordId = draft.ordonnance.id;

  step("request_signature (requester=IDE, signer=médecin)");
  const reqResult = await client.callTool({
    name: "request_signature",
    arguments: {
      ordonnance_id: ordId,
      signer_id: medecin.id,
      requester_id: ide.id,
    },
  });
  const reqData = parseJson<{ ok: boolean; ordonnance: { status: string } }>(reqResult);
  console.log(`  ✓ status → ${reqData.ordonnance.status}`);

  step(`list_pending_signatures (signer=${medecin.nom})`);
  const pending = parseJson<{ count: number; ordonnances: Array<{ id: string }> }>(
    await client.callTool({
      name: "list_pending_signatures",
      arguments: { signer_id: medecin.id },
    }),
  );
  const isInQueue = pending.ordonnances.some((o) => o.id === ordId);
  console.log(`  ✓ ${pending.count} en attente, notre ordonnance dans la file: ${isInQueue}`);

  // ---------------- RBAC: attempts ----------------
  header("RBAC — wow factor");

  step(`sign_ordonnance par ${ide.nom} (IDE) → DOIT être DENIED`);
  const denied = await client.callTool({
    name: "sign_ordonnance",
    arguments: { ordonnance_id: ordId, signer_id: ide.id },
  });
  console.log(`  ${denied.isError ? "✓ refusé" : "✗ aurait dû refuser"} :`, extractText(denied));

  step(`sign_ordonnance par ${medecin.nom} (médecin) → SUCCESS + décrémente stock`);
  const signed = parseJson<{
    ok: boolean;
    ordonnance: { status: string; signedAt: string };
    stockUpdates: Array<{ modele: string; before: number; after: number }>;
    message: string;
  }>(
    await client.callTool({
      name: "sign_ordonnance",
      arguments: { ordonnance_id: ordId, signer_id: medecin.id },
    }),
  );
  console.log(`  ✓ ${signed.message}`);
  console.log(`  ✓ status=${signed.ordonnance.status}, signedAt=${signed.ordonnance.signedAt}`);
  for (const u of signed.stockUpdates) {
    console.log(`  ✓ stock ${u.modele}: ${u.before} → ${u.after}`);
  }

  step("Vérification stock via list_machines");
  const cpapsAfter = parseJson<{ machines: Array<{ id: string; modele: string; stock: number }> }>(
    await client.callTool({
      name: "list_machines",
      arguments: { type: "CPAP" },
    }),
  );
  const machineAfter = cpapsAfter.machines.find((m) => m.id === machine.id);
  console.log(`  ✓ stock confirmé: ${stockBefore} → ${machineAfter?.stock} (delta -1)`);

  step(`sign_ordonnance à nouveau (déjà signée) → DOIT être ERROR`);
  const reSign = await client.callTool({
    name: "sign_ordonnance",
    arguments: { ordonnance_id: ordId, signer_id: medecin.id },
  });
  console.log(`  ${reSign.isError ? "✓ refusé" : "✗ aurait dû refuser"} :`, extractText(reSign));

  // ---------------- update_stock RBAC ----------------
  header("update_stock — RBAC PSAD admin");

  step(`update_stock par ${ide.nom} (IDE, delta +5) → DOIT être DENIED`);
  const updIde = await client.callTool({
    name: "update_stock",
    arguments: {
      machine_id: machine.id,
      delta: 5,
      caller_id: ide.id,
      reason: "test refus IDE",
    },
  });
  console.log(`  ${updIde.isError ? "✓ refusé" : "✗ aurait dû refuser"} :`, extractText(updIde));

  step(`update_stock par ${admin.nom} (PSAD admin, delta +5) → SUCCESS`);
  const updAdmin = parseJson<{ ok: boolean; before: number; after: number }>(
    await client.callTool({
      name: "update_stock",
      arguments: {
        machine_id: machine.id,
        delta: 5,
        caller_id: admin.id,
        reason: "Réception fournisseur",
      },
    }),
  );
  console.log(`  ✓ stock ${updAdmin.before} → ${updAdmin.after}`);

  // ---------------- Audit trail ----------------
  header("Audit trail (10 dernières entrées)");
  const audit = parseJson<{
    count: number;
    entries: Array<{
      timestamp: string;
      tool: string;
      status: string;
      role: string | null;
      user: { civilite: string; nom: string; prenom: string } | null;
      errorMsg: string | null;
    }>;
  }>(
    await client.callTool({
      name: "get_audit_log",
      arguments: { limit: 10 },
    }),
  );
  for (const e of audit.entries) {
    const who = e.user ? `${e.user.civilite} ${e.user.nom}` : "—";
    const flag = e.status === "denied" ? "🚫" : e.status === "error" ? "⚠️ " : "✓";
    const err = e.errorMsg ? ` — ${e.errorMsg}` : "";
    console.log(`  ${flag} [${e.timestamp.slice(11, 19)}] ${e.tool} (${e.role ?? "?"}) by ${who}${err}`);
  }

  await client.close();
  console.log("\n✅ Test client done.");
  process.exit(0);
}

main().catch((e) => {
  console.error("❌ Test client failed:", e);
  process.exit(1);
});
