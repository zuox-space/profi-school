/**
 * Генерирует SQL для добавления демонстрационных заданий на прод (там нет tsx).
 * Источник данных тот же, что и у локального сида: prisma/demo-tasks.ts.
 *
 *   node --import tsx scripts/demo-tasks-sql.mjs > /tmp/demo-tasks.sql
 */
import { DEMO_TASKS } from "../prisma/demo-tasks.ts";

const q = (value) => `'${value.replace(/'/g, "''")}'`;

const statements = DEMO_TASKS.map((task) => {
  const links = task.links ? `${q(JSON.stringify(task.links))}::jsonb` : "NULL";
  const parallels = task.audienceParallels.length
    ? `ARRAY[${task.audienceParallels.join(",")}]::integer[]`
    : "'{}'::integer[]";

  return `-- ${task.title}
INSERT INTO "Task" (
  id, title, description, "categoryId", points, quantity, unit, slots, location, "eventDate",
  status, links, hot, "photoPolicy", "needsApproval", "audienceParallels", "minTotalEarned",
  "createdById", "createdAt", "updatedAt"
)
SELECT
  ${q(task.id)}, ${q(task.title)}, ${q(task.description)},
  (SELECT id FROM "Category" WHERE code = ${q(task.categoryCode)} LIMIT 1),
  ${task.points}, 1, 'дело', ${task.slots}, ${q(task.location)},
  date_trunc('day', now()) + interval '9 hours' + interval '${task.inDays} days',
  ${q(task.status)}::"TaskStatus", ${links}, ${task.hot},
  ${q(task.photoPolicy)}::"PhotoPolicy", ${task.needsApproval}, ${parallels}, ${task.minTotalEarned},
  (SELECT id FROM "User" WHERE role = 'ADMIN' ORDER BY "createdAt" ASC LIMIT 1),
  now(), now()
WHERE NOT EXISTS (SELECT 1 FROM "Task" WHERE title = ${q(task.title)})
ON CONFLICT (id) DO NOTHING;`;
});

console.log(statements.join("\n\n"));
