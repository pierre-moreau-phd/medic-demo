# medic-demo — image de déploiement pour le serveur (derrière Tailscale serve)
# Next.js 15 + Prisma SQLite + MCP server + Anthropic SDK.
# Données 100% fictives, démo commerciale.

FROM node:20-alpine

# openssl: requis par Prisma sur Alpine
# libc6-compat: compat glibc pour binaires natifs
# ffmpeg: requis par /api/transcribe (spawn ffmpeg pour décodage audio)
RUN apk add --no-cache openssl libc6-compat ffmpeg

WORKDIR /app

COPY package.json package-lock.json ./
# Playwright ne sert qu'aux tests UI locaux (ui-smoke.mjs) : ne pas télécharger
# les navigateurs dans l'image de prod.
ENV PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1
RUN npm ci

COPY . .

# DATABASE_URL factice pour build/generate uniquement.
# La vraie URL (file:/app/data/dev.db) est injectée au runtime par docker-compose.
ENV DATABASE_URL="file:/tmp/build.db"
RUN npx prisma generate
RUN npm run build

ENV NODE_ENV=production
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

RUN chmod +x /app/docker-entrypoint.sh

EXPOSE 3000
ENTRYPOINT ["/app/docker-entrypoint.sh"]
CMD ["npx", "next", "start", "-H", "0.0.0.0", "-p", "3000"]
