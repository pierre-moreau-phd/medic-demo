import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import {
  StdioClientTransport,
  getDefaultEnvironment,
} from "@modelcontextprotocol/sdk/client/stdio.js";

type GlobalForMcp = {
  mcpClient?: Client;
  mcpClientPromise?: Promise<Client>;
};

const g = globalThis as unknown as GlobalForMcp;

/**
 * Lazy-init singleton MCP client. Spawns the local stdio server
 * (tsx src/mcp/server.ts) on first call and reuses the connection.
 */
export async function getMcpClient(): Promise<Client> {
  if (g.mcpClient) return g.mcpClient;
  if (g.mcpClientPromise) return g.mcpClientPromise;

  g.mcpClientPromise = (async () => {
    const transport = new StdioClientTransport({
      command: "node_modules/.bin/tsx",
      args: ["src/mcp/server.ts"],
      // StdioClientTransport ne propage pas l'env parent par défaut.
      // Le sous-process MCP utilise Prisma -> il lui faut DATABASE_URL.
      env: {
        ...getDefaultEnvironment(),
        ...(process.env.DATABASE_URL && {
          DATABASE_URL: process.env.DATABASE_URL,
        }),
        ...(process.env.ANTHROPIC_API_KEY && {
          ANTHROPIC_API_KEY: process.env.ANTHROPIC_API_KEY,
        }),
        ...(process.env.NODE_ENV && { NODE_ENV: process.env.NODE_ENV }),
      },
    });
    const client = new Client({
      name: "medic-demo-chat",
      version: "0.1.0",
    });
    await client.connect(transport);
    g.mcpClient = client;
    return client;
  })();

  return g.mcpClientPromise;
}
