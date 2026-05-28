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
function step(s: string) {
  console.log(`\n→ ${s}`);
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
  const client = new Client({ name: "test-tournee-email", version: "0.1.0" });
  await client.connect(transport);

  header("Tools dispo (filtre tournée/email)");
  const { tools } = await client.listTools();
  for (const t of tools) {
    if (/visite|itineraire|email|relancer/.test(t.name)) {
      console.log(`  • ${t.name}`);
    }
  }

  // --- Acteurs ---
  const ides = parseJson<{ users: Array<{ id: string; nom: string; prenom: string }> }>(
    await client.callTool({ name: "list_users", arguments: { role: "ide" } }),
  );
  const sophie = ides.users.find((u) => u.nom === "Dubois") ?? ides.users[0];
  const medecins = parseJson<{ users: Array<{ id: string; nom: string }> }>(
    await client.callTool({ name: "list_users", arguments: { role: "medecin" } }),
  );
  const marie = medecins.users.find((u) => u.nom === "Lefèvre") ?? medecins.users[0];
  console.log(`\nIDE: ${sophie.prenom} ${sophie.nom} (${sophie.id})`);

  // --- 1. Tournée ---
  header("1. list_visites_tournee");
  const tournee = parseJson<{
    remaining: number;
    total: number;
    visites: Array<{ visit_id: string; status: string; heure: string; patient: string; destination: string; mapsUrl: string }>;
  }>(await client.callTool({ name: "list_visites_tournee", arguments: { ide_id: sophie.id } }));
  console.log(`  remaining=${tournee.remaining}, total=${tournee.total}`);
  for (const v of tournee.visites) {
    console.log(`  ${v.heure} · ${v.patient} → ${v.destination}`);
  }
  if (tournee.remaining < 1) throw new Error("attendu ≥1 visite restante");
  const nextVisit = tournee.visites[0];

  // --- 2. Itinéraire ---
  header("2. get_itineraire_maps (prochaine visite)");
  const itin = parseJson<{ destination: string; origin: string; mapsDirectionsUrl: string }>(
    await client.callTool({ name: "get_itineraire_maps", arguments: { visit_id: nextVisit.visit_id } }),
  );
  console.log(`  destination: ${itin.destination}`);
  console.log(`  origin     : ${itin.origin}`);
  console.log(`  maps dir   : ${itin.mapsDirectionsUrl}`);
  if (!itin.mapsDirectionsUrl.startsWith("https://www.google.com/maps")) {
    throw new Error("URL Maps invalide");
  }

  // --- 3. Relance signataire ---
  header("3. relancer_signataire (ordonnance pending de M. Moreau)");
  const moreau = parseJson<{ patients: Array<{ id: string }> }>(
    await client.callTool({ name: "list_patients", arguments: { query: "MOREAU" } }),
  ).patients[0];
  const moreauDetail = parseJson<{ ordonnances: Array<{ id: string; status: string }> }>(
    await client.callTool({ name: "get_patient", arguments: { id: moreau.id } }),
  );
  const pendingOrd = moreauDetail.ordonnances.find((o) => o.status === "pending_signature");
  if (!pendingOrd) throw new Error("aucune ordonnance pending pour Moreau");
  const relance = parseJson<{ simulated: boolean; email: { to: string; subject: string; body: string } }>(
    await client.callTool({
      name: "relancer_signataire",
      arguments: { ordonnance_id: pendingOrd.id, caller_id: sophie.id, message: "Le patient s'impatiente, merci d'avance." },
    }),
  );
  console.log(`  simulated=${relance.simulated}  to=${relance.email.to}`);
  console.log(`  subject: ${relance.email.subject}`);
  console.log("  --- corps ---");
  console.log(relance.email.body.split("\n").map((l) => `  | ${l}`).join("\n"));
  if (!relance.simulated || relance.email.to !== marie.id && !relance.email.to.includes("lefevre")) {
    console.log("  (note: destinataire =", relance.email.to, ")");
  }

  // --- 4. send_email générique ---
  header("4. send_email (générique)");
  const mail = parseJson<{ simulated: boolean; email: { from: string; to: string } }>(
    await client.callTool({
      name: "send_email",
      arguments: {
        caller_id: sophie.id,
        to: "patient@example.com",
        subject: "Confirmation de passage",
        body: "Bonjour, je passe demain à 9h pour vos soins. Cordialement.",
      },
    }),
  );
  console.log(`  simulated=${mail.simulated}  from=${mail.email.from} → ${mail.email.to}`);

  // --- 5. mark_visite_effectuee ---
  header("5. mark_visite_effectuee (décrémente le restant)");
  const done = parseJson<{ remaining: number; message: string }>(
    await client.callTool({
      name: "mark_visite_effectuee",
      arguments: { visit_id: nextVisit.visit_id, ide_id: sophie.id, notes: "RAS" },
    }),
  );
  console.log(`  ${done.message} (remaining=${done.remaining})`);
  if (done.remaining !== tournee.remaining - 1) throw new Error("le restant aurait dû baisser de 1");

  // --- 6. RBAC : un médecin ne peut pas lister une tournée IDE ---
  header("6. RBAC : list_visites_tournee par un médecin → DENIED");
  const denied = await client.callTool({
    name: "list_visites_tournee",
    arguments: { ide_id: marie.id },
  });
  console.log(`  ${denied.isError ? "✓ refusé" : "✗ aurait dû refuser"} : ${extractText(denied)}`);
  if (!denied.isError) throw new Error("RBAC: aurait dû refuser");

  await client.close();
  console.log("\n✅ Test tournée + email OK.");
  process.exit(0);
}

main().catch((e) => {
  console.error("❌ Test failed:", e);
  process.exit(1);
});
