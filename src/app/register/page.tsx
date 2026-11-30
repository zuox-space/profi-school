import { redirect } from "next/navigation";
import { RegisterForm } from "@/components/AuthForms";
import { registerAction } from "@/app/actions/auth";
import { getCurrentUser } from "@/lib/auth";
import { AuthLayout } from "@/components/AuthLayout";

export const dynamic = "force-dynamic";

export default async function RegisterPage({ searchParams }: { searchParams: { max?: string } }) {
  const user = await getCurrentUser();
  if (user) redirect("/dashboard");

  const fromMax = searchParams.max === "1";

  return (
    <AuthLayout
      title="Заявка на регистрацию"
      subtitle={
        fromMax
          ? "Аккаунт MAX определён — заполните данные и отправьте заявку. ID в MAX уже подставлен."
          : "Аккаунт создаётся сразу, но включается после подтверждения куратором или администратором."
      }
      wide
      showMascots={false}
    >
      <RegisterForm action={registerAction} />
    </AuthLayout>
  );
}
