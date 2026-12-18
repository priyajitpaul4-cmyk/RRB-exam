#!/bin/sh
# RailPrep Nexus container entrypoint.
#   1. Hydrates /app/data (persistent volume) from the baked seed database on
#      first boot, so a fresh volume starts with the full PYQ bank.
#   2. Runs the idempotent seed: adds any missing questions, and creates the
#      admin account ONLY when RAILPREP_ADMIN_PASSWORD is provided (no default
#      password is ever generated silently in production).
#   3. Starts the Next.js production server.
set -e
cd /app

mkdir -p data

if [ ! -f data/railprep.db ]; then
  echo "[entrypoint] First boot: installing the 4,100-question seed database..."
  cp /app/data-seed/railprep.db data/railprep.db
fi
if [ ! -d data/raw ]; then
  cp -r /app/data-seed/raw data/raw
fi

# Idempotent seed + admin bootstrap from environment (safe on every start).
node scripts/seed.mjs

echo "[entrypoint] Starting Next.js on ${HOSTNAME:-0.0.0.0}:${PORT:-3000} ..."
exec node node_modules/next/bin/next start -H "${HOSTNAME:-0.0.0.0}" -p "${PORT:-3000}"
