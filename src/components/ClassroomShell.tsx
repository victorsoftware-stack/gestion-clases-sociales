"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AppPreferencesProvider } from "./AppPreferencesContext";
import { LoginView } from "./LoginView";
import { TopNav, type ActiveTab } from "./TopNav";
import { DashboardTab } from "./tabs/DashboardTab";
import { CurriculumTab } from "./tabs/CurriculumTab";
import { SessionsTab } from "./tabs/SessionsTab";
import { ActivitiesTab } from "./tabs/ActivitiesTab";
import { AttendanceTab } from "./tabs/AttendanceTab";
import { AnalyticsTab } from "./tabs/AnalyticsTab";
import type { AuthUser } from "@/lib/auth";
import type { Locale } from "@/lib/i18n";
import type {
  ActivityItem,
  AttendanceRecordItem,
  AuditLogItem,
  AxisItem,
  CriterionScoreItem,
  GlossaryItem,
  GroupItem,
  ObservationItem,
  PeriodItem,
  ResourceItem,
  RubricCriterionItem,
  SessionItem,
  StudentBasic,
  SubmissionItem,
  TimelineItem,
  UnitItem,
} from "./types";

function InnerApp({ initialUser }: { initialUser: AuthUser | null }) {
  const [user, setUser] = useState<AuthUser | null>(initialUser);
  const [activeTab, setActiveTab] = useState<ActiveTab>("dashboard");
  const [loadingData, setLoadingData] = useState(false);

  const [periods, setPeriods] = useState<PeriodItem[]>([]);
  const [axes, setAxes] = useState<AxisItem[]>([]);
  const [groups, setGroups] = useState<GroupItem[]>([]);
  const [units, setUnits] = useState<UnitItem[]>([]);
  const [glossary, setGlossary] = useState<GlossaryItem[]>([]);
  const [sessions, setSessions] = useState<SessionItem[]>([]);
  const [resources, setResources] = useState<ResourceItem[]>([]);
  const [timeline, setTimeline] = useState<TimelineItem[]>([]);
  const [activities, setActivities] = useState<ActivityItem[]>([]);
  const [criteria, setCriteria] = useState<RubricCriterionItem[]>([]);
  const [submissions, setSubmissions] = useState<SubmissionItem[]>([]);
  const [criterionScores, setCriterionScores] = useState<CriterionScoreItem[]>(
    []
  );
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([]);
  const [students, setStudents] = useState<StudentBasic[]>([]);
  const [attRecords, setAttRecords] = useState<AttendanceRecordItem[]>([]);
  const [observations, setObservations] = useState<ObservationItem[]>([]);
  const [summary, setSummary] = useState<{
    overallAverage: string;
    attendanceRate: number;
    complianceRate: number;
    unitProgress: number;
    absenceCount: number;
    pendingActivitiesCount: number;
  } | null>(null);

  const loadAllData = useCallback(async () => {
    if (!user) return;
    try {
      const [currRes, sessRes, actRes, attRes, anaRes] = await Promise.all([
        fetch("/api/curriculum"),
        fetch("/api/sessions"),
        fetch("/api/activities"),
        fetch("/api/attendance"),
        fetch("/api/analytics"),
      ]);

      if (currRes.ok) {
        const c = await currRes.json();
        setPeriods(c.periods ?? []);
        setAxes(c.axes ?? []);
        setGroups(c.groups ?? []);
        setUnits(c.units ?? []);
        setGlossary(c.glossary ?? []);
      }
      if (sessRes.ok) {
        const s = await sessRes.json();
        setSessions(s.sessions ?? []);
        setResources(s.resources ?? []);
        setTimeline(s.timeline ?? []);
      }
      if (actRes.ok) {
        const a = await actRes.json();
        setActivities(a.activities ?? []);
        setCriteria(a.criteria ?? []);
        setSubmissions(a.submissions ?? []);
        setCriterionScores(a.criterionScores ?? []);
        setAuditLogs(a.auditLogs ?? []);
        if ((a.students ?? []).length > 0) setStudents(a.students);
      }
      if (attRes.ok) {
        const at = await attRes.json();
        setAttRecords(at.records ?? []);
        setObservations(at.observations ?? []);
        if ((at.students ?? []).length > 0) setStudents(at.students);
      }
      if (anaRes.ok) {
        const an = await anaRes.json();
        setSummary(an.summary ?? null);
      }
    } finally {
      setLoadingData(false);
    }
  }, [user]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) void loadAllData();
    });
    return () => {
      active = false;
    };
  }, [loadAllData]);

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    setActiveTab("dashboard");
  };

  if (!user) {
    return <LoginView onSuccess={(loggedUser) => setUser(loggedUser)} />;
  }

  const canEdit = user.role === "admin" || user.role === "teacher";

  return (
    <div className="flex min-h-screen flex-col">
      <TopNav
        user={user}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onLogout={handleLogout}
      />

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6">
        {loadingData && units.length === 0 ? (
          <div className="py-12 text-center text-sm text-slate-500">
            Cargando aula...
          </div>
        ) : (
          <>
            {activeTab === "dashboard" && (
              <DashboardTab
                periods={periods}
                groups={groups}
                units={units}
                sessions={sessions}
                activities={activities}
                summary={summary}
              />
            )}
            {activeTab === "curriculum" && (
              <CurriculumTab
                canEdit={canEdit}
                groups={groups}
                periods={periods}
                axes={axes}
                units={units}
                glossary={glossary}
                onCreated={loadAllData}
              />
            )}
            {activeTab === "sessions" && (
              <SessionsTab
                canEdit={canEdit}
                units={units}
                sessions={sessions}
                resources={resources}
                timeline={timeline}
                onCreated={loadAllData}
              />
            )}
            {activeTab === "activities" && (
              <ActivitiesTab
                user={user}
                units={units}
                activities={activities}
                criteria={criteria}
                submissions={submissions}
                criterionScores={criterionScores}
                auditLogs={auditLogs}
                students={students}
                onRefresh={loadAllData}
              />
            )}
            {activeTab === "attendance" && (
              <AttendanceTab
                canEdit={canEdit}
                sessions={sessions}
                groups={groups}
                students={students}
                records={attRecords}
                observations={observations}
                onRefresh={loadAllData}
              />
            )}
            {activeTab === "analytics" && <AnalyticsTab />}
          </>
        )}
      </main>
    </div>
  );
}

export function ClassroomShell({
  initialUser,
  initialLocale,
}: {
  initialUser: AuthUser | null;
  initialLocale: Locale;
}) {
  return (
    <AppPreferencesProvider initialLocale={initialLocale}>
      <InnerApp initialUser={initialUser} />
    </AppPreferencesProvider>
  );
}
