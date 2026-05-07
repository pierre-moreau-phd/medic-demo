import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

type TextContent = { type: "text"; text: string };

function extractText(result: { content: unknown[] }): string {
  const first = result.content[0] as TextContent | undefined;
  return first?.text ?? "(no text content)";
}

function truncate(s: string, max = 1800): string {
  return s.length > max ? `${s.slice(0, max)}\n…(truncated, ${s.length} chars total)` : s;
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

  console.log("→ Connect to MCP server (stdio, tsx src/mcp/server.ts)");
  await client.connect(transport);

  console.log("\n=== Tools available ===");
  const { tools } = await client.listTools();
  for (const t of tools) {
    console.log(`  • ${t.name} — ${t.description}`);
  }

  const cases: Array<{ tool: string; args: Record<string, unknown> }> = [
    { tool: "list_patients", args: { query: "Mart", limit: 5 } },
    { tool: "list_patients", args: { limit: 3 } },
    { tool: "list_machines", args: { type: "CPAP", onlyInStock: true } },
    { tool: "list_machines", args: { type: "oxygene" } },
    { tool: "list_medications", args: { query: "parac" } },
    { tool: "list_medications", args: { query: "salbut" } },
    { tool: "list_medications", args: { query: "R03AC" } }, // ATC
  ];

  for (const c of cases) {
    console.log(`\n=== ${c.tool}(${JSON.stringify(c.args)}) ===`);
    const r = await client.callTool({ name: c.tool, arguments: c.args });
    console.log(truncate(extractText(r)));
  }

  // get_patient: récupère un id via list_patients puis appelle
  console.log(`\n=== get_patient (1er patient disponible) ===`);
  const lp = await client.callTool({
    name: "list_patients",
    arguments: { limit: 1 },
  });
  const lpData = JSON.parse(extractText(lp));
  if (lpData.patients?.[0]?.id) {
    const pid = lpData.patients[0].id;
    const r = await client.callTool({
      name: "get_patient",
      arguments: { id: pid },
    });
    console.log(truncate(extractText(r), 2500));
  }

  // Cas d'erreur volontaire
  console.log(`\n=== get_patient (id invalide) → doit renvoyer error ===`);
  const r = await client.callTool({
    name: "get_patient",
    arguments: { id: "ckxxx_invalid_id" },
  });
  console.log(extractText(r), `isError=${r.isError}`);

  await client.close();
  console.log("\n✅ Test client done.");
  process.exit(0);
}

main().catch((e) => {
  console.error("❌ Test client failed:", e);
  process.exit(1);
});
