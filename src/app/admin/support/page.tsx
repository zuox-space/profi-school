import { redirect } from "next/navigation";

/** Поддержка живёт на /support: там же выбирается вид по роли. */
export default function AdminSupportRedirect() {
  redirect("/support");
}
