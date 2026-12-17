import { describe, it, expect, afterAll } from "vitest";
import { eq } from "drizzle-orm";
import {
  calculateWeightedScore,
  validateRubricWeights,
  computeSubmissionStatus,
  calculateSimpleAverage,
} from "@/lib/rubric";
import { db, closeDb, users, rubricCriteria, submissions, gradeAuditLogs } from "@/db";

describe("Academic Rubric & Deadline Logic", () => {
  it("validates rubric weights must sum to exactly 100%", () => {
    expect(
      validateRubricWeights([
        { weightPercent: 40 },
        { weightPercent: 35 },
        { weightPercent: 25 },
      ]).valid
    ).toBe(true);

    expect(
      validateRubricWeights([
        { weightPercent: 60 },
        { weightPercent: 50 },
      ])
    ).toMatchObject({ valid: false, error: "WEIGHTS_EXCEED_100" });

    expect(
      validateRubricWeights([
        { weightPercent: 40 },
        { weightPercent: 40 },
      ])
    ).toMatchObject({ valid: false, error: "WEIGHTS_MUST_EQUAL_100" });

    expect(
      validateRubricWeights([{ weightPercent: 0 }])
    ).toMatchObject({ valid: false, error: "INVALID_CRITERION_WEIGHT" });
  });

  it("calculates exact weighted rubric score without float drift", () => {
    const score = calculateWeightedScore(
      [
        { score: 4.5, weightPercent: 40 },
        { score: 4.3, weightPercent: 35 },
        { score: 4.6, weightPercent: 25 },
      ],
      5.0
    );
    expect(score).toBe("4.46"); // 1.80 + 1.505 + 1.15 = 4.455 -> 4.46

    expect(() =>
      calculateWeightedScore([{ score: 5.5, weightPercent: 100 }], 5.0)
    ).toThrow("SCORE_OUT_OF_RANGE");
  });

  it("enforces submission deadlines strictly on server", () => {
    const due = new Date("2026-05-01T23:59:59Z");
    const onTime = new Date("2026-05-01T20:00:00Z");
    const late = new Date("2026-05-02T01:00:00Z");

    expect(computeSubmissionStatus(onTime, due, false)).toBe("submitted");
    expect(computeSubmissionStatus(late, due, true)).toBe("late");
    expect(() => computeSubmissionStatus(late, due, false)).toThrow(
      "DEADLINE_PASSED"
    );
  });

  it("calculates simple average accurately", () => {
    expect(calculateSimpleAverage(["4.45", "3.55", "4.00"])).toBe("4.00");
    expect(calculateSimpleAverage([])).toBe("0.00");
  });
});

describe("PostgreSQL Integration (Seeded Data & Audit Trail)", () => {
  afterAll(async () => {
    await closeDb();
  });

  it("verifies seeded users, rubric weights, and grade audit logs in Postgres", async () => {
    const teacherRows = await db
      .select()
      .from(users)
      .where(eq(users.email, "docente@agora-sociales.edu"))
      .limit(1);
    expect(teacherRows[0]?.role).toBe("teacher");

    const criteria = await db.select().from(rubricCriteria);
    expect(criteria.length).toBeGreaterThanOrEqual(3);

    const gradedSubs = await db
      .select()
      .from(submissions)
      .where(eq(submissions.status, "graded"));
    expect(gradedSubs.length).toBeGreaterThanOrEqual(1);

    const logs = await db
      .select()
      .from(gradeAuditLogs)
      .where(eq(gradeAuditLogs.submissionId, gradedSubs[0].id));
    expect(logs.length).toBeGreaterThanOrEqual(1);
    expect(logs[0].newScore).toBe(gradedSubs[0].totalScore);
  });
});
