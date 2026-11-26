import io
base = r"C:\Users\kiryx\OneDrive\Рабочий стол\NewProject\kurpoints\src"

# 1) levels: добавим id в LevelRow (опционально), чтобы искать фото по уровню
p = base + r"\lib\levels-core.ts"
s = io.open(p, encoding="utf-8").read()
s = s.replace("export type LevelRow = { name: string; icon: string; min: number; next: number | null };",
              "export type LevelRow = { id?: string; name: string; icon: string; min: number; next: number | null };")
io.open(p, "w", encoding="utf-8", newline="\n").write(s)

p = base + r"\lib\levels.ts"
s = io.open(p, encoding="utf-8").read()
s = s.replace("  return rows.map((r, i) => ({\n    name: r.name,",
              "  return rows.map((r, i) => ({\n    id: r.id,\n    name: r.name,")
io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("levels: id in LevelRow")

# 2) дашборд: фото из настроек, иначе встроенное
p = base + r"\app\dashboard\page.tsx"
s = io.open(p, encoding="utf-8").read()
s = s.replace('import { characterImage } from "@/lib/characters";',
              'import { characterImage } from "@/lib/characters";\nimport { characterForUser } from "@/lib/level-characters";')
s = s.replace('  const hero = characterImage(user.className, levelIndex);',
              '  const configuredHero = await characterForUser(progress.level.id, user.className);\n  const hero = configuredHero ?? characterImage(user.className, levelIndex);')
io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("dashboard: configured characters")

# 3) модалка уровней: фото из настроек для каждой строки
p = base + r"\components\LevelsModal.tsx"
s = io.open(p, encoding="utf-8").read()
s = s.replace('import { characterImage } from "@/lib/characters";',
              'import { characterImage, pickLevelCharacter, type LevelCharacterRow } from "@/lib/characters";')
s = s.replace('type Level = { name: string; icon: string; min: number; next: number | null };',
              'type Level = { id?: string; name: string; icon: string; min: number; next: number | null };')
s = s.replace('export function LevelsModal({ levels, current, className }: { levels: Level[]; current: string; className?: string | null }) {',
              'export function LevelsModal({\n  levels,\n  current,\n  className,\n  characters = [],\n}: {\n  levels: Level[];\n  current: string;\n  className?: string | null;\n  characters?: LevelCharacterRow[];\n}) {')
s = s.replace('                    ) : characterImage(className, i) ? (',
              '                    ) : (pickLevelCharacter(characters, l.id, className) ?? characterImage(className, i)) ? (')
s = s.replace('<img src={characterImage(className, i) as string} alt="" className="h-[62px] w-[62px] object-contain sm:h-[78px] sm:w-[78px]" />',
              '<img\n                          src={(pickLevelCharacter(characters, l.id, className) ?? characterImage(className, i)) as string}\n                          alt=""\n                          className="h-[62px] w-[62px] object-contain sm:h-[78px] sm:w-[78px]"\n                        />')
s = s.replace('onClick={() => setPreview(characterImage(className, i) as string)}',
              'onClick={() => setPreview((pickLevelCharacter(characters, l.id, className) ?? characterImage(className, i)) as string)}')
io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("modal: configured characters")