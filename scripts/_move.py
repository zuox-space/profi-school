import io, re
path = r"C:\Users\kiryx\OneDrive\Рабочий стол\NewProject\kurpoints\src\app\tasks\[id]\page.tsx"
src = io.open(path, encoding="utf-8").read()
lines = src.split("\n")

# блок ученика: строки 232..324 (1-based) -> индексы 231..323
start = 231
end = 323
block = lines[start:end + 1]
# проверим границы
assert "отклик ученика" in block[0], block[0]
assert block[-1].strip() == ")}", block[-1]
rest = lines[:start] + lines[end + 1:]

# найдём правую колонку и вставим блок после её открытия
out = "\n".join(rest).split("\n")
idx = next(i for i, l in enumerate(out) if "{/* правая колонка */}" in l)
# вставляем после строки с открытием div правой колонки (idx+1)
insert_at = idx + 2
jsx = "\n".join(block)
new = out[:insert_at] + [jsx] + out[insert_at:]
text = "\n".join(new)

# сетка 2:1 и растяжка колонок
text = text.replace('lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]', 'lg:grid-cols-3')
text = text.replace('        {/* основная карточка задания */}\n        <div className="min-w-0 space-y-5">', '        {/* основная карточка задания */}\n        <div className="min-w-0 space-y-5 lg:col-span-2">')
text = text.replace('        {/* правая колонка */}\n        <div className="min-w-0 space-y-5">', '        {/* правая колонка */}\n        <div className="min-w-0 space-y-5 lg:col-span-1">')
# убрать «за 1 дело»
text = re.sub(r'\s*<span className="[^"]*">за \{task\.quantity\} \{task\.unit\}</span>', '', text)
io.open(path, "w", encoding="utf-8", newline="\n").write(text)
print("moved", len(block), "lines; grid updated:", "lg:grid-cols-3" in text)