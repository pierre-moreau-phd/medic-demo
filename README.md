# medic-demo

Démo MCP Ordonnance — vertical slice de Medic pour pitcher le wedge IA + MCP en 5 minutes.

**Stack** : Next.js 15 · TypeScript · Prisma + SQLite · Anthropic SDK · MCP SDK · Faker FR · Tailwind 4.

**Statut** : J1 du sprint démo (init + schéma + seed). Voir Notion `Démo MCP Ordonnance — Spec`.

## Quickstart

```bash
npm install
npm run db:migrate    # crée la DB SQLite + applique le schéma
npm run db:seed       # injecte 50 patients, 20 machines, ~50 médicaments, 30 ordonnances
npm run dev
```

## Structure

- `prisma/schema.prisma` — modèle de données démo
- `prisma/seed.ts` — données fictives FR
- `src/app/` — Next.js App Router (UI, J4-J5)
- `src/lib/mcp/` — serveur MCP + tools (J2-J3)

## Notes

- **Données 100 % fictives.** Aucune donnée réelle de patient.
- **Pas de HDS, pas de RGPD, pas d'eCPS** — c'est une démo, pas un produit.
- Vertical slice indépendant : code 100 % à Pierre, intégrable dans Medic plus tard.
