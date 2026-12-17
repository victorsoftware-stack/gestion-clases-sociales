import { NextResponse } from "next/server";
import { eq, inArray } from "drizzle-orm";
import {
  db,
  activities,
  attendanceRecords,
  groupEnrollments,
  groups,
  guardianStudents,
  submissions,
  thematicAxes,
  units,
  users,
} from "@/db";
import { requireAuth, canUserAccessStudent } from "@/lib/auth";
import { calculateSimpleAverage } from "@/lib/rubric";

export async function GET(request: Request) {
  const auth = await requireAuth();
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const { user } = auth;

  const { searchParams } = new URL(request.url);
  const requestedStudentId = searchParams.get("studentId");

  if (requestedStudentId) {
    const allowed = await canUserAccessStudent(user, requestedStudentId);
    if (!allowed) {
      return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
    }
  }

  let groupIds: string[] = [];
  let targetStudentIds: string[] = [];

  if (user.role === "admin") {
    groupIds = (await db.select({ id: groups.id }).from(groups)).map((g) => g.id);
    targetStudentIds = (
      await db
        .select({ id: users.id })
        .from(users)
        .where(eq(users.role, "student"))
    ).map((u) => u.id);
  } else if (user.role === "teacher") {
    groupIds = (
      await db
        .select({ id: groups.id })
        .from(groups)
        .where(eq(groups.teacherId, user.id))
    ).map((g) => g.id);
    if (groupIds.length > 0) {
      targetStudentIds = Array.from(
        new Set(
          (
            await db
              .select({ studentId: groupEnrollments.studentId })
              .from(groupEnrollments)
              .where(inArray(groupEnrollments.groupId, groupIds))
          ).map((e) => e.studentId)
        )
      );
    }
  } else if (user.role === "student") {
    targetStudentIds = [user.id];
    groupIds = (
      await db
        .select({ groupId: groupEnrollments.groupId })
        .from(groupEnrollments)
        .where(eq(groupEnrollments.studentId, user.id))
    ).map((e) => e.groupId);
  } else {
    const linked = await db
      .select({ studentId: guardianStudents.studentId })
      .from(guardianStudents)
      .where(eq(guardianStudents.guardianId, user.id));
    targetStudentIds = linked.map((l) => l.studentId);
    if (targetStudentIds.length > 0) {
      groupIds = Array.from(
        new Set(
          (
            await db
              .select({ groupId: groupEnrollments.groupId })
              .from(groupEnrollments)
              .where(inArray(groupEnrollments.studentId, targetStudentIds))
          ).map((e) => e.groupId)
        )
      );
    }
  }

  const filterStudentIds = requestedStudentId
    ? [requestedStudentId]
    : targetStudentIds;

  const [axes, unitRows, activityRows, studentList] = await Promise.all([
    db.select().from(thematicAxes),
    groupIds.length > 0
      ? db.select().from(units).where(inArray(units.groupId, groupIds))
      : Promise.resolve([]),
    groupIds.length > 0
      ? db.select().from(activities).where(inArray(activities.groupId, groupIds))
      : Promise.resolve([]),
    targetStudentIds.length > 0
      ? db
          .select({ id: users.id, fullName: users.fullName, email: users.email })
          .from(users)
          .where(inArray(users.id, targetStudentIds))
      : Promise.resolve([]),
  ]);

  const activityIds = activityRows.map((a) => a.id);
  const [subRows, attRows] = await Promise.all([
    activityIds.length > 0 && filterStudentIds.length > 0
      ? db
          .select()
          .from(submissions)
          .where(inArray(submissions.studentId, filterStudentIds))
      : Promise.resolve([]),
    filterStudentIds.length > 0
      ? db
          .select()
          .from(attendanceRecords)
          .where(inArray(attendanceRecords.studentId, filterStudentIds))
      : Promise.resolve([]),
  ]);

  const unitMap = new Map(unitRows.map((u) => [u.id, u]));
  const actMap = new Map(activityRows.map((a) => [a.id, a]));

  const axisPerformance = axes.map((axis) => {
    const gradedScores = subRows
      .filter((s) => {
        if (s.status !== "graded" || s.totalScore === null) return false;
        const act = actMap.get(s.activityId);
        if (!act) return false;
        const unit = unitMap.get(act.unitId);
        return unit?.axisId === axis.id;
      })
      .map((s) => s.totalScore as string);

    return {
      axisId: axis.id,
      slug: axis.slug,
      nameEs: axis.nameEs,
      nameEn: axis.nameEn,
      colorHex: axis.colorHex,
      gradedCount: gradedScores.length,
      average: gradedScores.length > 0 ? calculateSimpleAverage(gradedScores) : null,
    };
  });

  const allGradedScores = subRows
    .filter((s) => s.status === "graded" && s.totalScore !== null)
    .map((s) => s.totalScore as string);

  const overallAverage =
    allGradedScores.length > 0 ? calculateSimpleAverage(allGradedScores) : "0.00";

  const presentOrExcused = attRows.filter(
    (a) => a.status === "present" || a.status === "excused" || a.status === "late"
  ).length;
  const attendanceRate =
    attRows.length > 0
      ? Math.round((presentOrExcused / attRows.length) * 100)
      : 100;

  const expectedSubmissions = activityRows.length * Math.max(filterStudentIds.length, 1);
  const complianceRate =
    expectedSubmissions > 0
      ? Math.min(100, Math.round((subRows.length / expectedSubmissions) * 100))
      : 100;

  const completedUnits = unitRows.filter((u) => u.isCompleted).length;
  const unitProgress =
    unitRows.length > 0 ? Math.round((completedUnits / unitRows.length) * 100) : 0;

  // Alerts: absences >= 2 or pending activities
  const absenceCount = attRows.filter((a) => a.status === "absent").length;
  const submittedActivityIds = new Set(subRows.map((s) => s.activityId));
  const pendingActivitiesCount = activityRows.filter(
    (a) => !submittedActivityIds.has(a.id)
  ).length;

  return NextResponse.json({
    summary: {
      overallAverage,
      attendanceRate,
      complianceRate,
      unitProgress,
      totalUnits: unitRows.length,
      completedUnits,
      gradedCount: allGradedScores.length,
      absenceCount,
      pendingActivitiesCount,
    },
    axisPerformance,
    students: studentList,
    reportItems: subRows.map((s) => {
      const act = actMap.get(s.activityId);
      const unit = act ? unitMap.get(act.unitId) : undefined;
      return {
        submissionId: s.id,
        activityTitleEs: act?.titleEs ?? "",
        activityTitleEn: act?.titleEn ?? "",
        activityType: act?.activityType ?? "workshop",
        unitTitleEs: unit?.titleEs ?? "",
        unitTitleEn: unit?.titleEn ?? "",
        status: s.status,
        totalScore: s.totalScore,
        teacherFeedback: s.teacherFeedback,
        submittedAt: s.submittedAt,
      };
    }),
  });
}
