import io, re
p = r"C:\Users\kiryx\OneDrive\Рабочий стол\NewProject\kurpoints\src\app\actions\tasks.ts"
s = io.open(p, encoding="utf-8").read()

# импорт приватного сохранения
if "saveProofImage" not in s:
    s = s.replace('import { getLevels, levelForWith } from "@/lib/levels";',
                  'import { getLevels, levelForWith } from "@/lib/levels";\nimport { saveProofImage } from "@/lib/uploads";')

# uploadProofAction: писать в storage через saveProofImage
old_block = re.search(
    r"  const file = formData\.get\(\"file\"\);\n  if \(!\(file instanceof File\) \|\| file\.size === 0\) redirect\(`/tasks/\$\{app\.taskId\}\?error=proof-needed`\);\n(?:.*\n)*?  revalidatePath\(`/tasks/\$\{app\.taskId\}`\);\n  redirect\(`/tasks/\$\{app\.taskId\}\?ok=proof`\);",
    s,
)
new_block = '''  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) redirect(`/tasks/${app.taskId}?error=proof-needed`);

  const proofUrl = await saveProofImage(file);
  if (!proofUrl) redirect(`/tasks/${app.taskId}?error=proof-bad-url`);

  await prisma.taskApplication.update({
    where: { id: applicationId },
    data: { proofUrl, proofAt: new Date() },
  });

  revalidatePath(`/tasks/${app.taskId}`);
  redirect(`/tasks/${app.taskId}?ok=proof`);'''
if old_block:
    s = s[:old_block.start()] + new_block + s[old_block.end():]
    print("uploadProofAction -> storage")

# submitForReviewAction: файл тоже в приватное хранилище
old_submit = re.search(
    r"  const file = formData\.get\(\"file\"\);\n  let proofUrl = app\.proofUrl;\n  if \(file instanceof File && file\.size > 0\) \{\n(?:.*\n)*?  \}\n",
    s,
)
new_submit = '''  const file = formData.get("file");
  let proofUrl = app.proofUrl;
  if (file instanceof File && file.size > 0) {
    const saved = await saveProofImage(file);
    if (!saved) redirect(`/tasks/${app.taskId}?error=proof-bad-url`);
    proofUrl = saved;
  }
'''
if old_submit:
    s = s[:old_submit.start()] + new_submit + s[old_submit.end():]
    print("submitForReviewAction -> storage")

io.open(p, "w", encoding="utf-8", newline="\n").write(s)