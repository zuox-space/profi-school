import io
p = r"C:\Users\kiryx\OneDrive\Рабочий стол\NewProject\kurpoints\src\app\actions\admin.ts"
s = io.open(p, encoding="utf-8").read()

if "saveLevelCharacterAction" not in s:
    add = '''

/** Привязка фото персонажа к уровню и диапазону классов (1–11). */
export async function saveLevelCharacterAction(formData: FormData) {
  await guardAdmin();

  const id = String(formData.get("characterId") || "");
  const levelId = String(formData.get("levelId") || "");
  const classFrom = Number.parseInt(String(formData.get("classFrom") || ""), 10);
  const classTo = Number.parseInt(String(formData.get("classTo") || ""), 10);
  const keepImage = String(formData.get("currentImage") || "");

  if (!levelId) redirect("/admin/levels?error=level-name");
  if (!Number.isFinite(classFrom) || classFrom < 1 || classFrom > 11) redirect("/admin/levels?error=class-format");
  if (!Number.isFinite(classTo) || classTo < classFrom || classTo > 11) redirect("/admin/levels?error=class-format");

  const file = formData.get("image");
  const uploaded = file instanceof File && file.size > 0 ? await saveUploadedImage(file) : null;
  const imageUrl = uploaded ?? keepImage;
  if (!imageUrl) redirect("/admin/levels?error=no-image");

  if (id) {
    await prisma.levelCharacter.update({ where: { id }, data: { levelId, classFrom, classTo, imageUrl } });
  } else {
    await prisma.levelCharacter.create({ data: { levelId, classFrom, classTo, imageUrl } });
  }

  revalidatePath("/admin/levels");
  revalidatePath("/dashboard");
  redirect("/admin/levels?ok=level");
}

/** Удаление привязки фото персонажа. */
export async function deleteLevelCharacterAction(formData: FormData) {
  await guardAdmin();
  const id = String(formData.get("characterId") || "");
  if (id) await prisma.levelCharacter.delete({ where: { id } }).catch(() => null);
  revalidatePath("/admin/levels");
  revalidatePath("/dashboard");
  redirect("/admin/levels?ok=level");
}
'''
    # вставляем перед последним export или в конец
    s = s.rstrip() + "\n" + add
    io.open(p, "w", encoding="utf-8", newline="\n").write(s)
    print("admin actions: level characters")