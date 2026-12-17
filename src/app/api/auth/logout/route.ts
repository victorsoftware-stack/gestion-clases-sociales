import { NextResponse } from "next/server";
import { clearSessionCookie } from "@/lib/auth";
import { verifyCsrfOrigin } from "@/lib/security";

export async function POST(request: Request) {
  if (!verifyCsrfOrigin(request)) {
    return NextResponse.json({ error: "INVALID_ORIGIN" }, { status: 403 });
  }
  await clearSessionCookie();
  return NextResponse.json({ ok: true });
}
