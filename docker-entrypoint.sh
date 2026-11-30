#!/bin/sh
set -e

echo "→ Применяю схему БД (prisma db push)…"
until prisma db push --schema prisma/schema.prisma --skip-generate --accept-data-loss=false; do
  echo "  база ещё недоступна, повтор через 5 секунд"
  sleep 5
done

echo "→ Применяю ограничения целостности (CHECK/UNIQUE)…"
prisma db execute --file prisma/constraints.sql --schema prisma/schema.prisma || \
  echo "  ограничения уже на месте или не применились — продолжаю"

echo "→ Запускаю приложение на ${HOSTNAME}:${PORT}"
exec node server.js
