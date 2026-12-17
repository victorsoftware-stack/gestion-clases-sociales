import { NextResponse } from "next/server";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import {
  db,
  activities,
  academicPeriods,
  rubricCriteria,
  submissions,
  submissionCriterionScores,
  gradeAuditLogs,
  units,
} from "@/db";
import { requireAuth, canUserManageGroup } from "@/lib/auth";
import { calculateWeightedScore } from "@/lib/rubric";
import { sanitizeText, verifyCsrfOrigin } from "@/lib/security";

const gradeSchema = z.object({
  submissionId: z.string().uuid(),
  teacherFeedback: z.string().min(2).max(4000),
  auditReason: z.string().min(3).max(500),
  criterionScores: z
    .array(
      z.object({
        criterionId: z.string().uuid(),
        score: z.number().min(0).max(5),
        comment: z.string().max(500).optional(),
      })
    )
    .min(1),
});

export async function POST(request: Request) {
  if (!verifyCsrfOrigin(request)) {
    return NextResponse.json({ error: "INVALID_ORIGIN" }, { status: 403 });
  }

  const auth = await requireAuth(["admin", "teacher"]);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const body = await request.json().catch(() => null);
  const parsed = gradeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "INVALID_INPUT" }, { status: 400 });
  }

  const subRows = await db
    .select()
    .from(submissions)
    .where(eq(submissions.id, parsed.data.submissionId))
    .limit(1);
  const submission = subRows[0];
  if (!submission) {
    return NextResponse.json({ error: "SUBMISSION_NOT_FOUND" }, { status: 404 });
  }

  const actRows = await db
    .select()
    .from(activities)
    .where(eq(activities.id, submission.activityId))
    .limit(1);
  const activity = actRows[0];
  if (!activity) {
    return NextResponse.json({ error: "ACTIVITY_NOT_FOUND" }, { status: 404 });
  }

  const canManage = await canUserManageGroup(auth.user, activity.groupId);
  if (!canManage) {
    return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  }

  // Check if academic period is closed
  const unitRows = await db
    .select({ periodId: units.periodId })
    .from(units)
    .where(eq(units.id, activity.unitId))
    .limit(1);
  if (unitRows[0]) {
    const periodRows = await db
      .select({ isClosed: academicPeriods.isClosed })
      .from(academicPeriods)
      .where(eq(academicPeriods.id, unitRows[0].periodId))
      .limit(1);
    if (periodRows[0]?.isClosed) {
      return NextResponse.json({ error: "PERIOD_CLOSED" }, { status: 400 });
    }
  }

  const criteria = await db
    .select()
    .from(rubricCriteria)
    .where(eq(rubricCriteria.activityId, activity.id));

  if (criteria.length === 0) {
    return NextResponse.json({ error: "NO_RUBRIC_CRITERIA" }, { status: 400 });
  }

  const scoreMap = new Map(
    parsed.data.criterionScores.map((c) => [c.criterionId, c])
  );

  // Ensure every rubric criterion is scored
  const itemsToCompute = criteria.map((crit) => {
    const provided = scoreMap.get(crit.id);
    if (!provided) {
      throw new Error("MISSING_CRITERION_SCORE");
    }
    return {
      criterionId: crit.id,
      score: provided.score,
      weightPercent: crit.weightPercent,
      comment: provided.comment ? sanitizeText(provided.comment, 500) : null,
    };
  });

  let totalScoreStr: string;
  try {
    totalScoreStr = calculateWeightedScore(
      itemsToCompute,
      Number(activity.maxScore)
    );
  } catch (err) {
    return NextResponse.json(
      { error: (err as Error).message || "INVALID_SCORES" },
      { status: 400 }
    );
  }

  // Upsert criterion scores
  for (const item of itemsToCompute) {
    const existingScore = await db
      .select()
      .from(submissionCriterionScores)
      .where(
        and(
          eq(submissionCriterionScores.submissionId, submission.id),
          eq(submissionCriterionScores.criterionId, item.criterionId)
        )
      )
      .limit(1);

    if (existingScore[0]) {
      await db
        .update(submissionCriterionScores)
        .set({
          score: item.score.toFixed(2),
          comment: item.comment,
        })
        .where(eq(submissionCriterionScores.id, existingScore[0].id));
    } else {
      await db.insert(submissionCriterionScores).values({
        submissionId: submission.id,
        criterionId: item.criterionId,
        score: item.score.toFixed(2),
        comment: item.comment,
      });
    }
  }

  const previousScore = submission.totalScore;
  const now = new Date();

  const [updatedSubmission] = await db
    .update(submissions)
    .set({
      totalScore: totalScoreStr,
      teacherFeedback: sanitizeText(parsed.data.teacherFeedback, 4000),
      status: "graded",
      gradedBy: auth.user.id,
      gradedAt: now,
    })
    .where(eq(submissions.id, submission.id))
    .returning();

  await db.insert(gradeAuditLogs).values({
    submissionId: submission.id,
    changedBy: auth.user.id,
    previousScore,
    newScore: totalScoreStr,
    reason: sanitizeText(parsed.data.auditReason, 500),
  });

  return NextResponse.json({
    submission: updatedSubmission,
    totalScore: totalScoreStr,
  });
}
