import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "@/db";

export async function GET() {
  try {
    await db.execute(sql`SELECT 1`);
    return NextResponse.json({ ok: true, database: "connected" });
  } catch (err) {
    console.error("Health check DB error:", err);
    return NextResponse.json(
      { ok: false, database: "disconnected" },
      { status: 503 }
    );
  }
}
