import { NextResponse } from "next/server";
import { z } from "zod";
import { asc, eq } from "drizzle-orm";
import { db, activities, debatePosts, users } from "@/db";
import { requireAuth, canUserAccessGroup } from "@/lib/auth";
import { checkRateLimit, sanitizeText, verifyCsrfOrigin } from "@/lib/security";

export async function GET(request: Request) {
  const auth = await requireAuth();
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { searchParams } = new URL(request.url);
  const activityId = searchParams.get("activityId");
  if (!activityId) {
    return NextResponse.json({ error: "MISSING_ACTIVITY_ID" }, { status: 400 });
  }

  const actRows = await db
    .select()
    .from(activities)
    .where(eq(activities.id, activityId))
    .limit(1);
  if (!actRows[0]) {
    return NextResponse.json({ error: "ACTIVITY_NOT_FOUND" }, { status: 404 });
  }

  const canAccess = await canUserAccessGroup(auth.user, actRows[0].groupId);
  if (!canAccess) {
    return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  }

  const posts = await db
    .select({
      id: debatePosts.id,
      activityId: debatePosts.activityId,
      authorId: debatePosts.authorId,
      authorName: users.fullName,
      authorRole: users.role,
      parentId: debatePosts.parentId,
      content: debatePosts.content,
      participationPoints: debatePosts.participationPoints,
      createdAt: debatePosts.createdAt,
    })
    .from(debatePosts)
    .innerJoin(users, eq(debatePosts.authorId, users.id))
    .where(eq(debatePosts.activityId, activityId))
    .orderBy(asc(debatePosts.createdAt));

  return NextResponse.json({ posts });
}

const postSchema = z.object({
  activityId: z.string().uuid(),
  parentId: z.string().uuid().optional().nullable(),
  content: z.string().min(5).max(4000),
});

export async function POST(request: Request) {
  if (!verifyCsrfOrigin(request)) {
    return NextResponse.json({ error: "INVALID_ORIGIN" }, { status: 403 });
  }

  const auth = await requireAuth(["admin", "teacher", "student"]);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const rl = checkRateLimit(`debate:${auth.user.id}`, 15, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "RATE_LIMITED" }, { status: 429 });
  }

  const body = await request.json().catch(() => null);
  const parsed = postSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "INVALID_INPUT" }, { status: 400 });
  }

  const actRows = await db
    .select()
    .from(activities)
    .where(eq(activities.id, parsed.data.activityId))
    .limit(1);
  if (!actRows[0]) {
    return NextResponse.json({ error: "ACTIVITY_NOT_FOUND" }, { status: 404 });
  }

  const canAccess = await canUserAccessGroup(auth.user, actRows[0].groupId);
  if (!canAccess) {
    return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  }

  const [created] = await db
    .insert(debatePosts)
    .values({
      activityId: parsed.data.activityId,
      authorId: auth.user.id,
      parentId: parsed.data.parentId ?? null,
      content: sanitizeText(parsed.data.content, 4000),
      participationPoints: auth.user.role === "student" ? "0.50" : "0.00",
    })
    .returning();

  return NextResponse.json({ post: created }, { status: 201 });
}
