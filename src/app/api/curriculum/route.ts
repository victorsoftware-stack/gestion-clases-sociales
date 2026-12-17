import { NextResponse } from "next/server";
import { z } from "zod";
import { asc, eq, inArray } from "drizzle-orm";
import {
  db,
  academicPeriods,
  groups,
  groupEnrollments,
  guardianStudents,
  thematicAxes,
  units,
  glossaryTerms,
} from "@/db";
import { requireAuth, canUserManageGroup } from "@/lib/auth";
import { sanitizeText, verifyCsrfOrigin } from "@/lib/security";

export async function GET() {
  const auth = await requireAuth();
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const { user } = auth;

  // Determine accessible groups based on role
  let accessibleGroupIds: string[] = [];
  if (user.role === "admin") {
    const all = await db.select({ id: groups.id }).from(groups);
    accessibleGroupIds = all.map((g) => g.id);
  } else if (user.role === "teacher") {
    const owned = await db
      .select({ id: groups.id })
      .from(groups)
      .where(eq(groups.teacherId, user.id));
    accessibleGroupIds = owned.map((g) => g.id);
  } else if (user.role === "student") {
    const enrolled = await db
      .select({ groupId: groupEnrollments.groupId })
      .from(groupEnrollments)
      .where(eq(groupEnrollments.studentId, user.id));
    accessibleGroupIds = enrolled.map((e) => e.groupId);
  } else if (user.role === "guardian") {
    const linked = await db
      .select({ groupId: groupEnrollments.groupId })
      .from(guardianStudents)
      .innerJoin(
        groupEnrollments,
        eq(guardianStudents.studentId, groupEnrollments.studentId)
      )
      .where(eq(guardianStudents.guardianId, user.id));
    accessibleGroupIds = Array.from(new Set(linked.map((l) => l.groupId)));
  }

  const [periods, axes, userGroups] = await Promise.all([
    db.select().from(academicPeriods).orderBy(asc(academicPeriods.startDate)),
    db.select().from(thematicAxes),
    accessibleGroupIds.length > 0
      ? db
          .select()
          .from(groups)
          .where(inArray(groups.id, accessibleGroupIds))
          .orderBy(asc(groups.code))
      : Promise.resolve([]),
  ]);

  const groupUnits =
    accessibleGroupIds.length > 0
      ? await db
          .select()
          .from(units)
          .where(inArray(units.groupId, accessibleGroupIds))
          .orderBy(asc(units.orderIndex))
      : [];

  const unitIds = groupUnits.map((u) => u.id);
  const glossary =
    unitIds.length > 0
      ? await db
          .select()
          .from(glossaryTerms)
          .where(inArray(glossaryTerms.unitId, unitIds))
      : [];

  return NextResponse.json({
    periods,
    axes,
    groups: userGroups,
    units: groupUnits,
    glossary,
  });
}

const createUnitSchema = z.object({
  groupId: z.string().uuid(),
  periodId: z.string().uuid(),
  axisId: z.string().uuid(),
  titleEs: z.string().min(3).max(200),
  titleEn: z.string().min(3).max(200),
  competencyEs: z.string().min(5).max(1000),
  competencyEn: z.string().min(5).max(1000),
  orderIndex: z.number().int().min(1).max(50).optional(),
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
  const parsed = createUnitSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "INVALID_INPUT" }, { status: 400 });
  }

  const canManage = await canUserManageGroup(auth.user, parsed.data.groupId);
  if (!canManage) {
    return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  }

  const [created] = await db
    .insert(units)
    .values({
      groupId: parsed.data.groupId,
      periodId: parsed.data.periodId,
      axisId: parsed.data.axisId,
      titleEs: sanitizeText(parsed.data.titleEs, 200),
      titleEn: sanitizeText(parsed.data.titleEn, 200),
      competencyEs: sanitizeText(parsed.data.competencyEs, 1000),
      competencyEn: sanitizeText(parsed.data.competencyEn, 1000),
      orderIndex: parsed.data.orderIndex ?? 1,
    })
    .returning();

  return NextResponse.json({ unit: created }, { status: 201 });
}
