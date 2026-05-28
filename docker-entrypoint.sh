#!/bin/sh
set -e

# Volume Docker monté sur /app/data — y stocke la SQLite + flag de seed.
mkdir -p /app/data

echo "[entrypoint] prisma migrate deploy"
npx prisma migrate deploy

# Seed une seule fois (idempotent via flag file).
# Pour reseed : supprimer le volume `medic-demo-data` ou le fichier `.seeded`.
if [ ! -f /app/data/.seeded ]; then
  echo "[entrypoint] seeding DB (premier boot)"
  npm run db:seed
  touch /app/data/.seeded
else
  echo "[entrypoint] DB déjà seedée, skip"
fi

echo "[entrypoint] starting Next.js"
exec "$@"
