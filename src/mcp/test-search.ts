import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

type TextContent = { type: "text"; text: string };
type Med = { nomCommercial: string; dci: string; dosageDefault: string | null };

async function main() {
  const transport = new StdioClientTransport({
    command: "node_modules/.bin/tsx",
    args: ["src/mcp/server.ts"],
  });
  const client = new Client({ name: "search-test", version: "0.1.0" });
  await client.connect(transport);

  const queries = [
    "Doliprane",
    "Doliprane 1g",
    "Doliprane 1000mg",
    "doliprane 1 g",
    "paracetamol 500",
    "1g paracetamol",
    "Ventoline",
    "Ventoline 100µg",
    "100mcg ventoline",
    "ventoline 100 ug",
    "R03AC02",
    "lovenox 4000",
    "0.5g paracetamol",
    "patch fentanyl",
    "salbutamol aérosol",
    "Doliprane 2g", // ne devrait rien trouver
  ];

  for (const q of queries) {
    const r = await client.callTool({
      name: "list_medications",
      arguments: { query: q, limit: 5 },
    });
    const text = (r.content[0] as TextContent).text;
    const data = JSON.parse(text) as { count: number; medications: Med[] };
    const summary = data.medications
      .map((m) => `${m.nomCommercial} (${m.dci}, ${m.dosageDefault ?? "?"})`)
      .join("; ");
    console.log(
      `${q.padEnd(28)} → ${data.count} hit${data.count > 1 ? "s" : ""}  ${summary || "(aucun)"}`,
    );
  }

  await client.close();
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
