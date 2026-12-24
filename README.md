# medic-demo

> ⛔ **Projet arrêté (15-07-2026).** Preuve de concept archivée, non maintenue. Toutes les données (patients, soignants, établissements) sont fictives.

Démo MCP Ordonnance — vertical slice de Medic pour pitcher le wedge IA + MCP en 5 minutes.

**Stack** : Next.js 15 · TypeScript · Prisma + SQLite · Anthropic SDK · MCP SDK · Faker FR · Tailwind 4.

**Statut** : ⛔ arrêté (voir bandeau ci-dessus).

## Quickstart

```bash
npm install
npm run db:migrate                # crée la DB SQLite + applique le schéma
npm run db:seed                   # injecte 50 patients, 20 machines, ~50 médicaments, 30 ordonnances
echo 'ANTHROPIC_API_KEY=sk-ant-…' >> .env   # requis pour le chat
npm run dev                       # http://localhost:3000
```

## Scripts

- `npm run dev` — Next.js dev (UI + API)
- `npm run db:seed` · `npm run db:reset` · `npm run db:studio`
- `npm run mcp:server` — lance le serveur MCP stdio en standalone (test Claude Desktop)
- `npm run mcp:test` — script de validation end-to-end des 11 tools

## Structure

- `prisma/schema.prisma` — modèle de données démo
- `prisma/seed.ts` — données fictives FR
- `src/mcp/server.ts` — serveur MCP stdio (11 tools, RBAC, audit log)
- `src/mcp/test-client.ts` — validation end-to-end
- `src/lib/db.ts` · `rbac.ts` · `audit.ts` — helpers
- `src/lib/mcp-client.ts` — singleton MCP client (utilisé par l'API Next.js)
- `src/lib/anthropic-loop.ts` — orchestration Claude + MCP tools
- `src/app/api/chat/route.ts` · `users/route.ts` — endpoints
- `src/app/page.tsx` · `src/components/Chat.tsx` — UI chat

## Notes

- **Données 100 % fictives.** Aucune donnée réelle de patient.
- **Pas de HDS, pas de RGPD, pas d'eCPS** — c'est une démo, pas un produit.
- Vertical slice indépendant : code 100 % à Pierre, intégrable dans Medic plus tard.
