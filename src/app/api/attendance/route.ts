import { NextResponse } from "next/server";
import { z } from "zod";
import { and, desc, eq, inArray } from "drizzle-orm";
import {
  db,
  attendanceRecords,
  pedagogicalObservations,
  classSessions,
  units,
  groups,
  groupEnrollments,
  guardianStudents,
  users,
} from "@/db";
import {
  requireAuth,
  canUserManageGroup,
  canUserAccessStudent,
} from "@/lib/auth";
import { sanitizeText, verifyCsrfOrigin } from "@/lib/security";

export async function GET() {
  const auth = await requireAuth();
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const { user } = auth;

  let studentIds: string[] = [];
  let groupIds: string[] = [];

  if (user.role === "admin") {
    groupIds = (await db.select({ id: groups.id }).from(groups)).map((g) => g.id);
    studentIds = (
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
      studentIds = Array.from(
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
    studentIds = [user.id];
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
    studentIds = linked.map((l) => l.studentId);
    if (studentIds.length > 0) {
      groupIds = Array.from(
        new Set(
          (
            await db
              .select({ groupId: groupEnrollments.groupId })
              .from(groupEnrollments)
              .where(inArray(groupEnrollments.studentId, studentIds))
          ).map((e) => e.groupId)
        )
      );
    }
  }

  if (studentIds.length === 0) {
    return NextResponse.json({
      records: [],
      observations: [],
      students: [],
    });
  }

  const [records, observations, studentUsers] = await Promise.all([
    db
      .select()
      .from(attendanceRecords)
      .where(inArray(attendanceRecords.studentId, studentIds))
      .orderBy(desc(attendanceRecords.recordedAt)),
    db
      .select()
      .from(pedagogicalObservations)
      .where(inArray(pedagogicalObservations.studentId, studentIds))
      .orderBy(desc(pedagogicalObservations.createdAt)),
    db
      .select({
        id: users.id,
        fullName: users.fullName,
        email: users.email,
      })
      .from(users)
      .where(inArray(users.id, studentIds)),
  ]);

  return NextResponse.json({
    records,
    observations,
    students: studentUsers,
  });
}

const attendanceSchema = z.object({
  type: z.literal("attendance"),
  sessionId: z.string().uuid(),
  records: z
    .array(
      z.object({
        studentId: z.string().uuid(),
        status: z.enum(["present", "absent", "late", "excused"]),
        participationPoints: z.number().min(0).max(5).default(0),
        notes: z.string().max(500).optional(),
      })
    )
    .min(1),
});

const observationSchema = z.object({
  type: z.literal("observation"),
  studentId: z.string().uuid(),
  groupId: z.string().uuid(),
  category: z.enum(["support_plan", "flexibility", "commendation", "alert"]),
  title: z.string().min(3).max(200),
  description: z.string().min(5).max(2000),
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
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "INVALID_INPUT" }, { status: 400 });
  }

  if (body.type === "observation") {
    const parsed = observationSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "INVALID_INPUT" }, { status: 400 });
    }
    const canManage = await canUserManageGroup(auth.user, parsed.data.groupId);
    const canStudent = await canUserAccessStudent(
      auth.user,
      parsed.data.studentId
    );
    if (!canManage || !canStudent) {
      return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
    }

    const [created] = await db
      .insert(pedagogicalObservations)
      .values({
        studentId: parsed.data.studentId,
        groupId: parsed.data.groupId,
        authorId: auth.user.id,
        category: parsed.data.category,
        title: sanitizeText(parsed.data.title, 200),
        description: sanitizeText(parsed.data.description, 2000),
      })
      .returning();

    return NextResponse.json({ observation: created }, { status: 201 });
  }

  const parsed = attendanceSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "INVALID_INPUT" }, { status: 400 });
  }

  const sessionRows = await db
    .select({
      sessionId: classSessions.id,
      groupId: units.groupId,
    })
    .from(classSessions)
    .innerJoin(units, eq(classSessions.unitId, units.id))
    .where(eq(classSessions.id, parsed.data.sessionId))
    .limit(1);

  if (!sessionRows[0]) {
    return NextResponse.json({ error: "SESSION_NOT_FOUND" }, { status: 404 });
  }

  const canManage = await canUserManageGroup(
    auth.user,
    sessionRows[0].groupId
  );
  if (!canManage) {
    return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  }

  for (const rec of parsed.data.records) {
    const existing = await db
      .select()
      .from(attendanceRecords)
      .where(
        and(
          eq(attendanceRecords.sessionId, parsed.data.sessionId),
          eq(attendanceRecords.studentId, rec.studentId)
        )
      )
      .limit(1);

    if (existing[0]) {
      await db
        .update(attendanceRecords)
        .set({
          status: rec.status,
          participationPoints: rec.participationPoints.toFixed(2),
          notes: rec.notes ? sanitizeText(rec.notes, 500) : null,
          recordedBy: auth.user.id,
          recordedAt: new Date(),
        })
        .where(eq(attendanceRecords.id, existing[0].id));
    } else {
      await db.insert(attendanceRecords).values({
        sessionId: parsed.data.sessionId,
        studentId: rec.studentId,
        status: rec.status,
        participationPoints: rec.participationPoints.toFixed(2),
        notes: rec.notes ? sanitizeText(rec.notes, 500) : null,
        recordedBy: auth.user.id,
      });
    }
  }

  return NextResponse.json({ ok: true });
}
