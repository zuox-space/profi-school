#!/bin/sh
set -e

# ---- каталоги для загруженных файлов (могут быть смонтированы как volume) ----
mkdir -p /app/public/uploads/avatars /app/public/uploads/proofs /app/storage/proofs /app/storage/uploads 2>/dev/null || true

# если volume пустой — добираем демо-картинки из образа (только недостающие файлы)
if [ -d /app/demo-uploads ]; then
  cp -rn /app/demo-uploads/. /app/public/uploads/ 2>/dev/null || true
fi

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
