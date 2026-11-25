import io
path = r"C:\Users\kiryx\OneDrive\Рабочий стол\NewProject\kurpoints\src\app\profile\page.tsx"
s = io.open(path, encoding="utf-8").read()

s = s.replace(
  'import { PasswordModal } from "@/components/PasswordModal";',
  'import { PasswordModal } from "@/components/PasswordModal";\nimport { AvatarModal } from "@/components/AvatarModal";'
)
s = s.replace(
  'import { changePasswordAction, updateProfileAction } from "@/app/actions/profile";',
  'import { changePasswordAction, updateAvatarAction, updateProfileAction } from "@/app/actions/profile";'
)

# кружок аватара -> картинка с кнопкой изменения
old_avatar = '''              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-white/15 text-2xl font-bold ring-1 ring-white/25">
                {user.fullName.slice(0, 1)}
              </div>'''
new_avatar = '''              <AvatarModal action={updateAvatarAction} name="avatar">
                <span className="group relative flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-white/15 text-2xl font-bold ring-1 ring-white/25">
                  {user.avatarUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={user.avatarUrl} alt="" className="h-full w-full object-cover" />
                  ) : (
                    user.fullName.slice(0, 1)
                  )}
                  <span className="absolute inset-x-0 bottom-0 bg-brand-900/70 py-0.5 text-center text-[9px] font-semibold text-white opacity-0 transition group-hover:opacity-100">
                    фото
                  </span>
                </span>
              </AvatarModal>'''
assert old_avatar in s
s = s.replace(old_avatar, new_avatar)

# «Быстрый доступ» — под карточку профиля (в левую колонку)
start = s.index('          <section className="card overflow-hidden">\n            <div className="border-b border-brand-50 px-4 py-2.5 text-sm font-semibold text-brand-900">Быстрый доступ</div>')
end = s.index('          <section className="card card-pad space-y-2">', start)
block = s[start:end]
s = s[:start] + s[end:]

# добавляем блок в левую колонку после </section> карточки пользователя
marker = '          </dl>\n        </section>\n'
idx = s.index(marker) + len(marker)
block = block.replace('          <section className="card overflow-hidden">', '          <section className="card overflow-hidden mt-4">', 1)
s = s[:idx] + "\n" + block.rstrip("\n") + "\n" + s[idx:]

io.open(path, "w", encoding="utf-8", newline="\n").write(s)
print("profile updated")