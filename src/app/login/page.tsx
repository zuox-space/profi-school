import { redirect } from "next/navigation";
import Link from "next/link";
import { LoginForm } from "@/components/AuthForms";
import { loginAction } from "@/app/actions/auth";
import { getCurrentUser } from "@/lib/auth";
import { ensureBootstrapAdmin } from "@/lib/bootstrap";
import { AuthLayout } from "@/components/AuthLayout";

export const dynamic = "force-dynamic";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: { registered?: string; error?: string };
}) {
  await ensureBootstrapAdmin();
  const user = await getCurrentUser();
  if (user) redirect("/dashboard");

  return (
    <AuthLayout
      title="Вход в систему"
      subtitle="Используйте школьную почту и пароль, указанный при регистрации."
    >
      <LoginForm
        action={loginAction}
        notice={
          searchParams.registered
            ? "Заявка отправлена. Администратор школы подтвердит аккаунт — после этого можно войти."
            : undefined
        }
      />

      <p className="mt-4 text-center text-[13px] text-brand-500">
        Нет аккаунта?{" "}
        <Link
          href="/register"
          className="font-semibold text-brand-700 underline decoration-brand-300 underline-offset-2 hover:decoration-brand-600"
        >
          Зарегистрироваться
        </Link>
      </p>
    </AuthLayout>
  );
}
