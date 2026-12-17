import { NextResponse } from "next/server";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { db, activities, submissions, groupEnrollments } from "@/db";
import { requireAuth } from "@/lib/auth";
import { computeSubmissionStatus } from "@/lib/rubric";
import {
  checkRateLimit,
  sanitizeExternalUrl,
  sanitizeText,
  verifyCsrfOrigin,
} from "@/lib/security";

const submitSchema = z.object({
  activityId: z.string().uuid(),
  contentText: z.string().min(10).max(15000),
  externalUrl: z.string().max(1000).optional().nullable(),
});

export async function POST(request: Request) {
  if (!verifyCsrfOrigin(request)) {
    return NextResponse.json({ error: "INVALID_ORIGIN" }, { status: 403 });
  }

  const auth = await requireAuth(["student"]);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const rl = checkRateLimit(`submit:${auth.user.id}`, 20, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "RATE_LIMITED" }, { status: 429 });
  }

  const body = await request.json().catch(() => null);
  const parsed = submitSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "INVALID_INPUT" }, { status: 400 });
  }

  let safeUrl: string | null = null;
  if (parsed.data.externalUrl && parsed.data.externalUrl.trim()) {
    safeUrl = sanitizeExternalUrl(parsed.data.externalUrl);
    if (!safeUrl) {
      return NextResponse.json({ error: "INVALID_URL" }, { status: 400 });
    }
  }

  const activityRows = await db
    .select()
    .from(activities)
    .where(eq(activities.id, parsed.data.activityId))
    .limit(1);
  const activity = activityRows[0];
  if (!activity) {
    return NextResponse.json({ error: "ACTIVITY_NOT_FOUND" }, { status: 404 });
  }

  // Verify student is enrolled in the activity's group (Anti-IDOR)
  const enrolled = await db
    .select({ id: groupEnrollments.id })
    .from(groupEnrollments)
    .where(
      and(
        eq(groupEnrollments.groupId, activity.groupId),
        eq(groupEnrollments.studentId, auth.user.id)
      )
    )
    .limit(1);
  if (enrolled.length === 0) {
    return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  }

  // Server-side timestamp and deadline enforcement
  const now = new Date();
  let computedStatus: "submitted" | "late";
  try {
    computedStatus = computeSubmissionStatus(
      now,
      new Date(activity.dueDate),
      activity.allowLate
    );
  } catch {
    return NextResponse.json({ error: "DEADLINE_PASSED" }, { status: 400 });
  }

  const existing = await db
    .select()
    .from(submissions)
    .where(
      and(
        eq(submissions.activityId, activity.id),
        eq(submissions.studentId, auth.user.id)
      )
    )
    .limit(1);

  const cleanContent = sanitizeText(parsed.data.contentText, 15000);

  if (existing[0]) {
    if (existing[0].status === "graded" || !activity.allowResubmission) {
      return NextResponse.json(
        { error: "RESUBMISSION_NOT_ALLOWED" },
        { status: 400 }
      );
    }

    const [updated] = await db
      .update(submissions)
      .set({
        contentText: cleanContent,
        externalUrl: safeUrl,
        status: computedStatus,
        submittedAt: now,
      })
      .where(eq(submissions.id, existing[0].id))
      .returning();

    return NextResponse.json({ submission: updated });
  }

  const [created] = await db
    .insert(submissions)
    .values({
      activityId: activity.id,
      studentId: auth.user.id,
      contentText: cleanContent,
      externalUrl: safeUrl,
      status: computedStatus,
      submittedAt: now,
    })
    .returning();

  return NextResponse.json({ submission: created }, { status: 201 });
}
