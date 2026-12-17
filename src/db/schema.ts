import {
  pgTable,
  uuid,
  text,
  boolean,
  integer,
  numeric,
  timestamp,
  uniqueIndex,
  index,
  pgEnum,
} from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";

// Enums
export const userRoleEnum = pgEnum("user_role", [
  "admin",
  "teacher",
  "student",
  "guardian",
]);

export const localeEnum = pgEnum("locale", ["es", "en"]);
export const themeEnum = pgEnum("theme_preference", ["light", "dark", "system"]);

export const axisSlugEnum = pgEnum("axis_slug", [
  "history",
  "geography",
  "civics",
  "economics",
  "peace",
]);

export const modalityEnum = pgEnum("modality", [
  "in_person",
  "virtual",
  "hybrid",
]);

export const resourceTypeEnum = pgEnum("resource_type", [
  "reading",
  "map",
  "primary_source",
  "video",
  "presentation",
]);

export const activityTypeEnum = pgEnum("activity_type", [
  "workshop",
  "essay",
  "quiz",
  "presentation",
  "concept_map",
  "debate",
]);

export const submissionStatusEnum = pgEnum("submission_status", [
  "submitted",
  "late",
  "graded",
]);

export const attendanceStatusEnum = pgEnum("attendance_status", [
  "present",
  "absent",
  "late",
  "excused",
]);

export const observationCategoryEnum = pgEnum("observation_category", [
  "support_plan",
  "flexibility",
  "commendation",
  "alert",
]);

// 1. Users & Auth
export const users = pgTable(
  "users",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    email: text("email").notNull().unique(),
    passwordHash: text("password_hash").notNull(),
    fullName: text("full_name").notNull(),
    role: userRoleEnum("role").notNull().default("student"),
    preferredLocale: localeEnum("preferred_locale").notNull().default("es"),
    preferredTheme: themeEnum("preferred_theme").notNull().default("system"),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("idx_users_role").on(t.role)]
);

export const sessions = pgTable(
  "sessions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull().unique(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("idx_sessions_user").on(t.userId)]
);

export const guardianStudents = pgTable(
  "guardian_students",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    guardianId: uuid("guardian_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    studentId: uuid("student_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    relationship: text("relationship").notNull().default("Acudiente"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("uq_guardian_student").on(t.guardianId, t.studentId),
    index("idx_guardian_students_guardian").on(t.guardianId),
  ]
);

// 2. Academic Structure
export const academicPeriods = pgTable("academic_periods", {
  id: uuid("id").defaultRandom().primaryKey(),
  nameEs: text("name_es").notNull(),
  nameEn: text("name_en").notNull(),
  startDate: timestamp("start_date", { withTimezone: true }).notNull(),
  endDate: timestamp("end_date", { withTimezone: true }).notNull(),
  isActive: boolean("is_active").notNull().default(false),
  isClosed: boolean("is_closed").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const groups = pgTable(
  "groups",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    code: text("code").notNull().unique(),
    gradeLevel: text("grade_level").notNull(),
    nameEs: text("name_es").notNull(),
    nameEn: text("name_en").notNull(),
    teacherId: uuid("teacher_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    academicYear: integer("academic_year").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("idx_groups_teacher").on(t.teacherId)]
);

export const groupEnrollments = pgTable(
  "group_enrollments",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    groupId: uuid("group_id")
      .notNull()
      .references(() => groups.id, { onDelete: "cascade" }),
    studentId: uuid("student_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    enrolledAt: timestamp("enrolled_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("uq_group_student").on(t.groupId, t.studentId),
    index("idx_enrollments_student").on(t.studentId),
  ]
);

// 3. Curriculum & Thematic Axes
export const thematicAxes = pgTable("thematic_axes", {
  id: uuid("id").defaultRandom().primaryKey(),
  slug: axisSlugEnum("slug").notNull().unique(),
  nameEs: text("name_es").notNull(),
  nameEn: text("name_en").notNull(),
  colorHex: text("color_hex").notNull(),
  iconName: text("icon_name").notNull(),
});

export const units = pgTable(
  "units",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    groupId: uuid("group_id")
      .notNull()
      .references(() => groups.id, { onDelete: "cascade" }),
    periodId: uuid("period_id")
      .notNull()
      .references(() => academicPeriods.id, { onDelete: "restrict" }),
    axisId: uuid("axis_id")
      .notNull()
      .references(() => thematicAxes.id, { onDelete: "restrict" }),
    titleEs: text("title_es").notNull(),
    titleEn: text("title_en").notNull(),
    competencyEs: text("competency_es").notNull(),
    competencyEn: text("competency_en").notNull(),
    orderIndex: integer("order_index").notNull().default(1),
    isCompleted: boolean("is_completed").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index("idx_units_group_period").on(t.groupId, t.periodId),
    index("idx_units_axis").on(t.axisId),
  ]
);

// 4. Class Sessions, Resources, Timeline & Glossary
export const classSessions = pgTable(
  "class_sessions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    unitId: uuid("unit_id")
      .notNull()
      .references(() => units.id, { onDelete: "cascade" }),
    sessionDate: timestamp("session_date", { withTimezone: true }).notNull(),
    titleEs: text("title_es").notNull(),
    titleEn: text("title_en").notNull(),
    objectivesEs: text("objectives_es").notNull(),
    objectivesEn: text("objectives_en").notNull(),
    readingGuideEs: text("reading_guide_es").notNull(),
    readingGuideEn: text("reading_guide_en").notNull(),
    modality: modalityEnum("modality").notNull().default("in_person"),
    createdBy: uuid("created_by")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index("idx_sessions_unit").on(t.unitId),
    index("idx_sessions_date").on(t.sessionDate),
  ]
);

export const sessionResources = pgTable(
  "session_resources",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    sessionId: uuid("session_id")
      .notNull()
      .references(() => classSessions.id, { onDelete: "cascade" }),
    resourceType: resourceTypeEnum("resource_type").notNull(),
    titleEs: text("title_es").notNull(),
    titleEn: text("title_en").notNull(),
    url: text("url").notNull(),
    sourceExcerpt: text("source_excerpt"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("idx_resources_session").on(t.sessionId)]
);

export const timelineEvents = pgTable(
  "timeline_events",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    sessionId: uuid("session_id")
      .notNull()
      .references(() => classSessions.id, { onDelete: "cascade" }),
    yearLabel: text("year_label").notNull(),
    sortYear: integer("sort_year").notNull(),
    titleEs: text("title_es").notNull(),
    titleEn: text("title_en").notNull(),
    descriptionEs: text("description_es").notNull(),
    descriptionEn: text("description_en").notNull(),
    location: text("location"),
  },
  (t) => [index("idx_timeline_session_year").on(t.sessionId, t.sortYear)]
);

export const glossaryTerms = pgTable(
  "glossary_terms",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    unitId: uuid("unit_id")
      .notNull()
      .references(() => units.id, { onDelete: "cascade" }),
    termEs: text("term_es").notNull(),
    termEn: text("term_en").notNull(),
    definitionEs: text("definition_es").notNull(),
    definitionEn: text("definition_en").notNull(),
  },
  (t) => [index("idx_glossary_unit").on(t.unitId)]
);

// 5. Activities & Rubrics
export const activities = pgTable(
  "activities",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    sessionId: uuid("session_id").references(() => classSessions.id, {
      onDelete: "set null",
    }),
    unitId: uuid("unit_id")
      .notNull()
      .references(() => units.id, { onDelete: "cascade" }),
    groupId: uuid("group_id")
      .notNull()
      .references(() => groups.id, { onDelete: "cascade" }),
    activityType: activityTypeEnum("activity_type").notNull(),
    titleEs: text("title_es").notNull(),
    titleEn: text("title_en").notNull(),
    instructionsEs: text("instructions_es").notNull(),
    instructionsEn: text("instructions_en").notNull(),
    dueDate: timestamp("due_date", { withTimezone: true }).notNull(),
    allowLate: boolean("allow_late").notNull().default(true),
    allowResubmission: boolean("allow_resubmission").notNull().default(true),
    maxScore: numeric("max_score", { precision: 5, scale: 2 })
      .notNull()
      .default("5.00"),
    passingScore: numeric("passing_score", { precision: 5, scale: 2 })
      .notNull()
      .default("3.00"),
    createdBy: uuid("created_by")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index("idx_activities_group").on(t.groupId),
    index("idx_activities_unit").on(t.unitId),
    index("idx_activities_due").on(t.dueDate),
  ]
);

export const rubricCriteria = pgTable(
  "rubric_criteria",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    activityId: uuid("activity_id")
      .notNull()
      .references(() => activities.id, { onDelete: "cascade" }),
    nameEs: text("name_es").notNull(),
    nameEn: text("name_en").notNull(),
    descriptionEs: text("description_es").notNull(),
    descriptionEn: text("description_en").notNull(),
    weightPercent: numeric("weight_percent", { precision: 5, scale: 2 }).notNull(),
    orderIndex: integer("order_index").notNull().default(1),
  },
  (t) => [index("idx_rubric_activity").on(t.activityId)]
);

// 6. Submissions, Grades, Audit & Debates
export const submissions = pgTable(
  "submissions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    activityId: uuid("activity_id")
      .notNull()
      .references(() => activities.id, { onDelete: "cascade" }),
    studentId: uuid("student_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    contentText: text("content_text").notNull(),
    externalUrl: text("external_url"),
    status: submissionStatusEnum("status").notNull().default("submitted"),
    submittedAt: timestamp("submitted_at", { withTimezone: true }).defaultNow().notNull(),
    totalScore: numeric("total_score", { precision: 5, scale: 2 }),
    teacherFeedback: text("teacher_feedback"),
    gradedBy: uuid("graded_by").references(() => users.id, {
      onDelete: "set null",
    }),
    gradedAt: timestamp("graded_at", { withTimezone: true }),
  },
  (t) => [
    uniqueIndex("uq_submission_activity_student").on(t.activityId, t.studentId),
    index("idx_submissions_status").on(t.status),
    index("idx_submissions_student").on(t.studentId),
  ]
);

export const submissionCriterionScores = pgTable(
  "submission_criterion_scores",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    submissionId: uuid("submission_id")
      .notNull()
      .references(() => submissions.id, { onDelete: "cascade" }),
    criterionId: uuid("criterion_id")
      .notNull()
      .references(() => rubricCriteria.id, { onDelete: "cascade" }),
    score: numeric("score", { precision: 5, scale: 2 }).notNull(),
    comment: text("comment"),
  },
  (t) => [
    uniqueIndex("uq_submission_criterion").on(t.submissionId, t.criterionId),
  ]
);

export const gradeAuditLogs = pgTable(
  "grade_audit_logs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    submissionId: uuid("submission_id")
      .notNull()
      .references(() => submissions.id, { onDelete: "cascade" }),
    changedBy: uuid("changed_by")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    previousScore: numeric("previous_score", { precision: 5, scale: 2 }),
    newScore: numeric("new_score", { precision: 5, scale: 2 }).notNull(),
    reason: text("reason").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("idx_audit_submission").on(t.submissionId)]
);

export const debatePosts = pgTable(
  "debate_posts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    activityId: uuid("activity_id")
      .notNull()
      .references(() => activities.id, { onDelete: "cascade" }),
    authorId: uuid("author_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    parentId: uuid("parent_id"),
    content: text("content").notNull(),
    participationPoints: numeric("participation_points", {
      precision: 4,
      scale: 2,
    })
      .notNull()
      .default("0.00"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("idx_debate_activity").on(t.activityId)]
);

// 7. Attendance & Pedagogical Observations
export const attendanceRecords = pgTable(
  "attendance_records",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    sessionId: uuid("session_id")
      .notNull()
      .references(() => classSessions.id, { onDelete: "cascade" }),
    studentId: uuid("student_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    status: attendanceStatusEnum("status").notNull().default("present"),
    participationPoints: numeric("participation_points", {
      precision: 4,
      scale: 2,
    })
      .notNull()
      .default("0.00"),
    notes: text("notes"),
    recordedBy: uuid("recorded_by")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    recordedAt: timestamp("recorded_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("uq_attendance_session_student").on(t.sessionId, t.studentId),
    index("idx_attendance_student").on(t.studentId),
  ]
);

export const pedagogicalObservations = pgTable(
  "pedagogical_observations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    studentId: uuid("student_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    groupId: uuid("group_id")
      .notNull()
      .references(() => groups.id, { onDelete: "cascade" }),
    authorId: uuid("author_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    category: observationCategoryEnum("category").notNull(),
    title: text("title").notNull(),
    description: text("description").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index("idx_observations_student").on(t.studentId),
    index("idx_observations_group").on(t.groupId),
  ]
);

// Relations
export const usersRelations = relations(users, ({ many }) => ({
  sessions: many(sessions),
  taughtGroups: many(groups),
  enrollments: many(groupEnrollments),
  submissions: many(submissions),
}));

export const groupsRelations = relations(groups, ({ one, many }) => ({
  teacher: one(users, { fields: [groups.teacherId], references: [users.id] }),
  enrollments: many(groupEnrollments),
  units: many(units),
  activities: many(activities),
}));

export const unitsRelations = relations(units, ({ one, many }) => ({
  group: one(groups, { fields: [units.groupId], references: [groups.id] }),
  period: one(academicPeriods, {
    fields: [units.periodId],
    references: [academicPeriods.id],
  }),
  axis: one(thematicAxes, {
    fields: [units.axisId],
    references: [thematicAxes.id],
  }),
  sessions: many(classSessions),
  glossaryTerms: many(glossaryTerms),
  activities: many(activities),
}));

export const classSessionsRelations = relations(classSessions, ({ one, many }) => ({
  unit: one(units, { fields: [classSessions.unitId], references: [units.id] }),
  resources: many(sessionResources),
  timelineEvents: many(timelineEvents),
  attendanceRecords: many(attendanceRecords),
}));

export const activitiesRelations = relations(activities, ({ one, many }) => ({
  unit: one(units, { fields: [activities.unitId], references: [units.id] }),
  group: one(groups, { fields: [activities.groupId], references: [groups.id] }),
  session: one(classSessions, {
    fields: [activities.sessionId],
    references: [classSessions.id],
  }),
  criteria: many(rubricCriteria),
  submissions: many(submissions),
  debatePosts: many(debatePosts),
}));
