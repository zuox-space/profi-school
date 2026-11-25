import { redirect } from "next/navigation";

/** Каталог наград объединён с маркетплейсом — редактирование и добавление там же. */
export default function AwardsRedirectPage() {
  redirect("/marketplace");
}
