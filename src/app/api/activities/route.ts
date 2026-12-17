import { NextResponse } from "next/server";
import { z } from "zod";
import { asc, desc, eq, inArray } from "drizzle-orm";
import {
  db,
  activities,
  rubricCriteria,
  submissions,
  submissionCriterionScores,
  gradeAuditLogs,
  groups,
  groupEnrollments,
  guardianStudents,
  units,
  users,
} from "@/db";
import { requireAuth, canUserManageGroup } from "@/lib/auth";
import { validateRubricWeights } from "@/lib/rubric";
import { sanitizeText, verifyCsrfOrigin } from "@/lib/security";

export async function GET() {
  const auth = await requireAuth();
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const { user } = auth;

  let groupIds: string[] = [];
  let guardianStudentIds: string[] = [];

  if (user.role === "admin") {
    groupIds = (await db.select({ id: groups.id }).from(groups)).map((g) => g.id);
  } else if (user.role === "teacher") {
    groupIds = (
      await db
        .select({ id: groups.id })
        .from(groups)
        .where(eq(groups.teacherId, user.id))
    ).map((g) => g.id);
  } else if (user.role === "student") {
    groupIds = (
      await db
        .select({ groupId: groupEnrollments.groupId })
        .from(groupEnrollments)
        .where(eq(groupEnrollments.studentId, user.id))
    ).map((e) => e.groupId);
  } else {
    const linked = await db
      .select({
        studentId: guardianStudents.studentId,
        groupId: groupEnrollments.groupId,
      })
      .from(guardianStudents)
      .innerJoin(
        groupEnrollments,
        eq(guardianStudents.studentId, groupEnrollments.studentId)
      )
      .where(eq(guardianStudents.guardianId, user.id));
    groupIds = Array.from(new Set(linked.map((l) => l.groupId)));
    guardianStudentIds = Array.from(new Set(linked.map((l) => l.studentId)));
  }

  if (groupIds.length === 0) {
    return NextResponse.json({
      activities: [],
      criteria: [],
      submissions: [],
      criterionScores: [],
      auditLogs: [],
      students: [],
    });
  }

  const activityRows = await db
    .select()
    .from(activities)
    .where(inArray(activities.groupId, groupIds))
    .orderBy(desc(activities.dueDate));

  const activityIds = activityRows.map((a) => a.id);
  if (activityIds.length === 0) {
    return NextResponse.json({
      activities: [],
      criteria: [],
      submissions: [],
      criterionScores: [],
      auditLogs: [],
      students: [],
    });
  }

  const criteriaRows = await db
    .select()
    .from(rubricCriteria)
    .where(inArray(rubricCriteria.activityId, activityIds))
    .orderBy(asc(rubricCriteria.orderIndex));

  // Filter submissions strictly by role (Anti-IDOR!)
  let submissionRows = await db
    .select()
    .from(submissions)
    .where(inArray(submissions.activityId, activityIds));

  if (user.role === "student") {
    submissionRows = submissionRows.filter((s) => s.studentId === user.id);
  } else if (user.role === "guardian") {
    submissionRows = submissionRows.filter((s) =>
      guardianStudentIds.includes(s.studentId)
    );
  }

  const submissionIds = submissionRows.map((s) => s.id);
  const [criterionScores, auditLogs] =
    submissionIds.length > 0
      ? await Promise.all([
          db
            .select()
            .from(submissionCriterionScores)
            .where(inArray(submissionCriterionScores.submissionId, submissionIds)),
          db
            .select()
            .from(gradeAuditLogs)
            .where(inArray(gradeAuditLogs.submissionId, submissionIds))
            .orderBy(desc(gradeAuditLogs.createdAt)),
        ])
      : [[], []];

  // Student directory for teachers/admins
  const enrolledStudents =
    user.role === "admin" || user.role === "teacher"
      ? await db
          .select({
            id: users.id,
            fullName: users.fullName,
            email: users.email,
            groupId: groupEnrollments.groupId,
          })
          .from(groupEnrollments)
          .innerJoin(users, eq(groupEnrollments.studentId, users.id))
          .where(inArray(groupEnrollments.groupId, groupIds))
      : [];

  return NextResponse.json({
    activities: activityRows,
    criteria: criteriaRows,
    submissions: submissionRows,
    criterionScores,
    auditLogs,
    students: enrolledStudents,
  });
}

const createActivitySchema = z.object({
  unitId: z.string().uuid(),
  sessionId: z.string().uuid().optional().nullable(),
  activityType: z.enum([
    "workshop",
    "essay",
    "quiz",
    "presentation",
    "concept_map",
    "debate",
  ]),
  titleEs: z.string().min(3).max(200),
  titleEn: z.string().min(3).max(200),
  instructionsEs: z.string().min(5).max(5000),
  instructionsEn: z.string().min(5).max(5000),
  dueDate: z.string().datetime(),
  allowLate: z.boolean().default(true),
  allowResubmission: z.boolean().default(true),
  criteria: z
    .array(
      z.object({
        nameEs: z.string().min(2).max(150),
        nameEn: z.string().min(2).max(150),
        descriptionEs: z.string().min(2).max(500),
        descriptionEn: z.string().min(2).max(500),
        weightPercent: z.number().positive().max(100),
      })
    )
    .min(1)
    .max(10),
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
  const parsed = createActivitySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "INVALID_INPUT" }, { status: 400 });
  }

  const weightCheck = validateRubricWeights(parsed.data.criteria, true);
  if (!weightCheck.valid) {
    return NextResponse.json(
      { error: weightCheck.error ?? "WEIGHTS_MUST_EQUAL_100" },
      { status: 400 }
    );
  }

  const unitRow = await db
    .select()
    .from(units)
    .where(eq(units.id, parsed.data.unitId))
    .limit(1);
  if (!unitRow[0]) {
    return NextResponse.json({ error: "UNIT_NOT_FOUND" }, { status: 404 });
  }

  const canManage = await canUserManageGroup(auth.user, unitRow[0].groupId);
  if (!canManage) {
    return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  }

  const [createdActivity] = await db
    .insert(activities)
    .values({
      unitId: parsed.data.unitId,
      groupId: unitRow[0].groupId,
      sessionId: parsed.data.sessionId ?? null,
      activityType: parsed.data.activityType,
      titleEs: sanitizeText(parsed.data.titleEs, 200),
      titleEn: sanitizeText(parsed.data.titleEn, 200),
      instructionsEs: sanitizeText(parsed.data.instructionsEs, 5000),
      instructionsEn: sanitizeText(parsed.data.instructionsEn, 5000),
      dueDate: new Date(parsed.data.dueDate),
      allowLate: parsed.data.allowLate,
      allowResubmission: parsed.data.allowResubmission,
      createdBy: auth.user.id,
    })
    .returning();

  const createdCriteria = await db
    .insert(rubricCriteria)
    .values(
      parsed.data.criteria.map((c, idx) => ({
        activityId: createdActivity.id,
        nameEs: sanitizeText(c.nameEs, 150),
        nameEn: sanitizeText(c.nameEn, 150),
        descriptionEs: sanitizeText(c.descriptionEs, 500),
        descriptionEn: sanitizeText(c.descriptionEn, 500),
        weightPercent: c.weightPercent.toFixed(2),
        orderIndex: idx + 1,
      }))
    )
    .returning();

  return NextResponse.json(
    { activity: createdActivity, criteria: createdCriteria },
    { status: 201 }
  );
}
