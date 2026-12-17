import { cookies } from "next/headers";
import { getCurrentUser } from "@/lib/auth";
import { ClassroomShell } from "@/components/ClassroomShell";
import type { Locale } from "@/lib/i18n";

export default async function HomePage() {
  const [user, cookieStore] = await Promise.all([getCurrentUser(), cookies()]);
  const cookieLocale = cookieStore.get("agora_locale")?.value;
  const initialLocale: Locale =
    cookieLocale === "en" || cookieLocale === "es"
      ? cookieLocale
      : user?.preferredLocale ?? "es";

  return <ClassroomShell initialUser={user} initialLocale={initialLocale} />;
}
