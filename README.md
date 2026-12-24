# Medic — ordonnances rédigées par un agent IA

Preuve de concept : un soignant dicte sa demande, un agent Claude pilote un serveur d'outils MCP et prépare une ordonnance structurée, prête à être signée.

> ⛔ **Projet arrêté (15-07-2026).** Preuve de concept archivée, non maintenue. Toutes les données (patients, soignants, établissements) sont fictives.

![Écran de l'assistant : suggestions de demandes et liste des ordonnances](docs/captures/assistant.png)

## Ce que ça fait

- **Dictée vocale** transcrite en local par whisper.cpp (modèle large-v3), ou saisie au clavier.
- **Agent Claude** (API Anthropic, réponses en streaming) qui choisit et enchaîne les 30 outils d'un serveur **MCP** : patients, médicaments, matériel, ordonnances, signature, stock, tournée infirmière, suivi patient.
- **Ordonnances structurées** : formulaires réglementés PERFADOM (perfusion à domicile, S3327) et OAH (oxygénothérapie à domicile, S3326), ordonnance classique, renouvellement, export PDF.
- **Contrôle des droits par rôle (RBAC)** appliqué par le serveur d'outils : médecin, infirmier·ère, secrétariat, administrateur du prestataire. Seul un médecin peut signer.
- **Vérification des interactions** et contre-indications à chaque brouillon (moteur de démonstration à 7 règles).
- **Journal d'audit** de chaque action.

![Formulaire PERFADOM d'un patient fictif, ouvert depuis son dossier](docs/captures/formulaire-perfadom.png)

## Architecture

```
Navigateur (Next.js / React)
  │ texte ou audio
  ▼
API Next.js ── /api/transcribe ─► ffmpeg + whisper.cpp (local)
  │ /api/chat
  ▼
Boucle agent (SDK Anthropic, streaming) ⇄ client MCP (stdio)
                                              │
                                              ▼
                         Serveur MCP : 30 outils, RBAC, audit
                                              │
                                              ▼
                              Prisma + SQLite (données fictives)
```

## Lancer en local

Prérequis : Node.js 20 ou plus, une clé API Anthropic (nécessaire pour le chat). Pour la dictée : `brew install whisper-cpp ffmpeg` et le modèle `ggml-large-v3.bin` dans `whisper-models/`.

```bash
cp .env.example .env     # puis renseigner ANTHROPIC_API_KEY
npm install
npm run db:migrate       # crée la base SQLite et injecte les données fictives
npm run dev              # http://localhost:3000
```

- `npm run db:seed` : réinitialise les données de démonstration.
- `npm run test:mcp` : tests d'intégration des outils MCP (sans clé API).

Un `Dockerfile` et un `docker-compose.yml` (application + reverse-proxy nginx avec Basic Auth) sont fournis, non revérifiés depuis l'arrêt du projet ; l'image n'inclut pas whisper.cpp.

Ce n'est pas un produit : ni hébergement HDS, ni authentification réelle (l'utilisateur se choisit dans un menu), ni base médicamenteuse certifiée.

## Technologies

Next.js 15 · React 19 · TypeScript · Tailwind CSS 4 · shadcn/ui · Prisma + SQLite · SDK Anthropic · SDK Model Context Protocol · whisper.cpp · @react-pdf/renderer · Faker · Playwright

## Licence

MIT, voir [LICENSE](LICENSE).

---

Projet de Pierre Moreau — https://pierre-moreau-phd.github.io/CV/
