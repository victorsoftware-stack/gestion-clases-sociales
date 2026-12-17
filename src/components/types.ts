export interface PeriodItem {
  id: string;
  nameEs: string;
  nameEn: string;
  startDate: string;
  endDate: string;
  isActive: boolean;
  isClosed: boolean;
}

export interface AxisItem {
  id: string;
  slug: "history" | "geography" | "civics" | "economics" | "peace";
  nameEs: string;
  nameEn: string;
  colorHex: string;
  iconName: string;
}

export interface GroupItem {
  id: string;
  code: string;
  gradeLevel: string;
  nameEs: string;
  nameEn: string;
  teacherId: string;
  academicYear: number;
}

export interface UnitItem {
  id: string;
  groupId: string;
  periodId: string;
  axisId: string;
  titleEs: string;
  titleEn: string;
  competencyEs: string;
  competencyEn: string;
  orderIndex: number;
  isCompleted: boolean;
}

export interface GlossaryItem {
  id: string;
  unitId: string;
  termEs: string;
  termEn: string;
  definitionEs: string;
  definitionEn: string;
}

export interface SessionItem {
  id: string;
  unitId: string;
  sessionDate: string;
  titleEs: string;
  titleEn: string;
  objectivesEs: string;
  objectivesEn: string;
  readingGuideEs: string;
  readingGuideEn: string;
  modality: "in_person" | "virtual" | "hybrid";
}

export interface ResourceItem {
  id: string;
  sessionId: string;
  resourceType: "reading" | "map" | "primary_source" | "video" | "presentation";
  titleEs: string;
  titleEn: string;
  url: string;
  sourceExcerpt: string | null;
}

export interface TimelineItem {
  id: string;
  sessionId: string;
  yearLabel: string;
  sortYear: number;
  titleEs: string;
  titleEn: string;
  descriptionEs: string;
  descriptionEn: string;
  location: string | null;
}

export interface ActivityItem {
  id: string;
  sessionId: string | null;
  unitId: string;
  groupId: string;
  activityType:
    | "workshop"
    | "essay"
    | "quiz"
    | "presentation"
    | "concept_map"
    | "debate";
  titleEs: string;
  titleEn: string;
  instructionsEs: string;
  instructionsEn: string;
  dueDate: string;
  allowLate: boolean;
  allowResubmission: boolean;
  maxScore: string;
  passingScore: string;
}

export interface RubricCriterionItem {
  id: string;
  activityId: string;
  nameEs: string;
  nameEn: string;
  descriptionEs: string;
  descriptionEn: string;
  weightPercent: string;
  orderIndex: number;
}

export interface SubmissionItem {
  id: string;
  activityId: string;
  studentId: string;
  contentText: string;
  externalUrl: string | null;
  status: "submitted" | "late" | "graded";
  submittedAt: string;
  totalScore: string | null;
  teacherFeedback: string | null;
  gradedAt: string | null;
}

export interface CriterionScoreItem {
  id: string;
  submissionId: string;
  criterionId: string;
  score: string;
  comment: string | null;
}

export interface AuditLogItem {
  id: string;
  submissionId: string;
  changedBy: string;
  previousScore: string | null;
  newScore: string;
  reason: string;
  createdAt: string;
}

export interface StudentBasic {
  id: string;
  fullName: string;
  email: string;
  groupId?: string;
}

export interface AttendanceRecordItem {
  id: string;
  sessionId: string;
  studentId: string;
  status: "present" | "absent" | "late" | "excused";
  participationPoints: string;
  notes: string | null;
  recordedAt: string;
}

export interface ObservationItem {
  id: string;
  studentId: string;
  groupId: string;
  category: "support_plan" | "flexibility" | "commendation" | "alert";
  title: string;
  description: string;
  createdAt: string;
}
