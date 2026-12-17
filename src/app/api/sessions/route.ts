import { NextResponse } from "next/server";
import { z } from "zod";
import { asc, desc, eq, inArray } from "drizzle-orm";
import {
  db,
  classSessions,
  sessionResources,
  timelineEvents,
  units,
  groups,
  groupEnrollments,
  guardianStudents,
} from "@/db";
import { requireAuth, canUserManageGroup } from "@/lib/auth";
import {
  sanitizeExternalUrl,
  sanitizeText,
  verifyCsrfOrigin,
} from "@/lib/security";

export async function GET() {
  const auth = await requireAuth();
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const { user } = auth;

  let groupIds: string[] = [];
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
    groupIds = (
      await db
        .select({ groupId: groupEnrollments.groupId })
        .from(guardianStudents)
        .innerJoin(
          groupEnrollments,
          eq(guardianStudents.studentId, groupEnrollments.studentId)
        )
        .where(eq(guardianStudents.guardianId, user.id))
    ).map((l) => l.groupId);
  }

  if (groupIds.length === 0) {
    return NextResponse.json({ sessions: [], resources: [], timeline: [] });
  }

  const unitRows = await db
    .select()
    .from(units)
    .where(inArray(units.groupId, groupIds));
  const unitIds = unitRows.map((u) => u.id);
  if (unitIds.length === 0) {
    return NextResponse.json({ sessions: [], resources: [], timeline: [] });
  }

  const sessionRows = await db
    .select()
    .from(classSessions)
    .where(inArray(classSessions.unitId, unitIds))
    .orderBy(desc(classSessions.sessionDate));

  const sessionIds = sessionRows.map((s) => s.id);
  if (sessionIds.length === 0) {
    return NextResponse.json({ sessions: [], resources: [], timeline: [] });
  }

  const [resources, timeline] = await Promise.all([
    db
      .select()
      .from(sessionResources)
      .where(inArray(sessionResources.sessionId, sessionIds)),
    db
      .select()
      .from(timelineEvents)
      .where(inArray(timelineEvents.sessionId, sessionIds))
      .orderBy(asc(timelineEvents.sortYear)),
  ]);

  return NextResponse.json({
    sessions: sessionRows,
    resources,
    timeline,
  });
}

const createSessionSchema = z.object({
  unitId: z.string().uuid(),
  sessionDate: z.string().datetime(),
  titleEs: z.string().min(3).max(200),
  titleEn: z.string().min(3).max(200),
  objectivesEs: z.string().min(5).max(2000),
  objectivesEn: z.string().min(5).max(2000),
  readingGuideEs: z.string().min(5).max(5000),
  readingGuideEn: z.string().min(5).max(5000),
  modality: z.enum(["in_person", "virtual", "hybrid"]).default("in_person"),
  resources: z
    .array(
      z.object({
        resourceType: z.enum([
          "reading",
          "map",
          "primary_source",
          "video",
          "presentation",
        ]),
        titleEs: z.string().min(2).max(200),
        titleEn: z.string().min(2).max(200),
        url: z.string().min(5).max(1000),
        sourceExcerpt: z.string().max(1500).optional(),
      })
    )
    .optional(),
  timelineEvents: z
    .array(
      z.object({
        yearLabel: z.string().min(1).max(30),
        sortYear: z.number().int().min(-5000).max(2100),
        titleEs: z.string().min(2).max(200),
        titleEn: z.string().min(2).max(200),
        descriptionEs: z.string().min(2).max(1000),
        descriptionEn: z.string().min(2).max(1000),
        location: z.string().max(120).optional(),
      })
    )
    .optional(),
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
  const parsed = createSessionSchema.safeParse(body);
  if (!parsed.success) {
    console.error("Session validation error:", parsed.error.issues);
    return NextResponse.json(
      { error: "INVALID_INPUT", field: parsed.error.issues[0]?.path?.join(".") },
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

  // Validate all resource URLs before inserting
  const sanitizedResources: Array<{
    resourceType: "reading" | "map" | "primary_source" | "video" | "presentation";
    titleEs: string;
    titleEn: string;
    url: string;
    sourceExcerpt: string | null;
  }> = [];

  for (const res of parsed.data.resources ?? []) {
    const safeUrl = sanitizeExternalUrl(res.url);
    if (!safeUrl) {
      return NextResponse.json({ error: "INVALID_URL" }, { status: 400 });
    }
    sanitizedResources.push({
      resourceType: res.resourceType,
      titleEs: sanitizeText(res.titleEs, 200),
      titleEn: sanitizeText(res.titleEn, 200),
      url: safeUrl,
      sourceExcerpt: res.sourceExcerpt ? sanitizeText(res.sourceExcerpt, 1500) : null,
    });
  }

  const [createdSession] = await db
    .insert(classSessions)
    .values({
      unitId: parsed.data.unitId,
      sessionDate: new Date(parsed.data.sessionDate),
      titleEs: sanitizeText(parsed.data.titleEs, 200),
      titleEn: sanitizeText(parsed.data.titleEn, 200),
      objectivesEs: sanitizeText(parsed.data.objectivesEs, 2000),
      objectivesEn: sanitizeText(parsed.data.objectivesEn, 2000),
      readingGuideEs: sanitizeText(parsed.data.readingGuideEs, 5000),
      readingGuideEn: sanitizeText(parsed.data.readingGuideEn, 5000),
      modality: parsed.data.modality,
      createdBy: auth.user.id,
    })
    .returning();

  if (sanitizedResources.length > 0) {
    await db.insert(sessionResources).values(
      sanitizedResources.map((r) => ({
        ...r,
        sessionId: createdSession.id,
      }))
    );
  }

  if (parsed.data.timelineEvents && parsed.data.timelineEvents.length > 0) {
    await db.insert(timelineEvents).values(
      parsed.data.timelineEvents.map((ev) => ({
        sessionId: createdSession.id,
        yearLabel: sanitizeText(ev.yearLabel, 30),
        sortYear: ev.sortYear,
        titleEs: sanitizeText(ev.titleEs, 200),
        titleEn: sanitizeText(ev.titleEn, 200),
        descriptionEs: sanitizeText(ev.descriptionEs, 1000),
        descriptionEn: sanitizeText(ev.descriptionEn, 1000),
        location: ev.location ? sanitizeText(ev.location, 120) : null,
      }))
    );
  }

  return NextResponse.json({ session: createdSession }, { status: 201 });
}
