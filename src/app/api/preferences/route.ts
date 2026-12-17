import { NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { db, users } from "@/db";
import { getCurrentUser } from "@/lib/auth";
import { verifyCsrfOrigin } from "@/lib/security";

const prefSchema = z.object({
  locale: z.enum(["es", "en"]).optional(),
  theme: z.enum(["light", "dark", "system"]).optional(),
});

export async function POST(request: Request) {
  if (!verifyCsrfOrigin(request)) {
    return NextResponse.json({ error: "INVALID_ORIGIN" }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const parsed = prefSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "INVALID_INPUT" }, { status: 400 });
  }

  const cookieStore = await cookies();
  if (parsed.data.locale) {
    cookieStore.set("agora_locale", parsed.data.locale, {
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
      sameSite: "lax",
    });
  }
  if (parsed.data.theme) {
    cookieStore.set("agora_theme", parsed.data.theme, {
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
      sameSite: "lax",
    });
  }

  const user = await getCurrentUser();
  if (user) {
    const updates: Partial<typeof users.$inferInsert> = {
      updatedAt: new Date(),
    };
    if (parsed.data.locale) updates.preferredLocale = parsed.data.locale;
    if (parsed.data.theme) updates.preferredTheme = parsed.data.theme;
    await db.update(users).set(updates).where(eq(users.id, user.id));
  }

  return NextResponse.json({ ok: true });
}
