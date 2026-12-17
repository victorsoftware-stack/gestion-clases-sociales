"use client";

import React from "react";
import {
  AlertTriangle,
  Award,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  Clock,
  Users,
} from "lucide-react";
import { usePreferences } from "../AppPreferencesContext";
import type {
  PeriodItem,
  GroupItem,
  UnitItem,
  SessionItem,
  ActivityItem,
} from "../types";

export function DashboardTab({
  periods,
  groups,
  units,
  sessions,
  activities,
  summary,
}: {
  periods: PeriodItem[];
  groups: GroupItem[];
  units: UnitItem[];
  sessions: SessionItem[];
  activities: ActivityItem[];
  summary: {
    overallAverage: string;
    attendanceRate: number;
    complianceRate: number;
    unitProgress: number;
    absenceCount: number;
    pendingActivitiesCount: number;
  } | null;
}) {
  const { locale, t } = usePreferences();
  const activePeriod = periods.find((p) => p.isActive) ?? periods[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            {t.dashboard.title}
          </h1>
          {activePeriod && (
            <p className="text-sm text-amber-800 dark:text-amber-300">
              {t.dashboard.activePeriod}:{" "}
              {locale === "es" ? activePeriod.nameEs : activePeriod.nameEn}
            </p>
          )}
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] p-5 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-xs font-semibold uppercase tracking-wide">
              {t.dashboard.averageScore}
            </span>
            <Award className="h-5 w-5 text-amber-600 dark:text-amber-400" />
          </div>
          <div className="mt-2 text-3xl font-extrabold text-slate-900 dark:text-white">
            {summary?.overallAverage ?? "0.00"}
            <span className="ml-1 text-sm font-normal text-slate-400">
              / 5.00
            </span>
          </div>
        </div>

        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] p-5 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-xs font-semibold uppercase tracking-wide">
              {t.dashboard.attendanceRate}
            </span>
            <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="mt-2 text-3xl font-extrabold text-slate-900 dark:text-white">
            {summary?.attendanceRate ?? 100}%
          </div>
        </div>

        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] p-5 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-xs font-semibold uppercase tracking-wide">
              {t.dashboard.complianceRate}
            </span>
            <Clock className="h-5 w-5 text-blue-600 dark:text-blue-400" />
          </div>
          <div className="mt-2 text-3xl font-extrabold text-slate-900 dark:text-white">
            {summary?.complianceRate ?? 100}%
          </div>
        </div>

        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] p-5 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-xs font-semibold uppercase tracking-wide">
              {t.dashboard.unitProgress}
            </span>
            <BookOpen className="h-5 w-5 text-purple-600 dark:text-purple-400" />
          </div>
          <div className="mt-2 text-3xl font-extrabold text-slate-900 dark:text-white">
            {summary?.unitProgress ?? 0}%
          </div>
          <p className="mt-1 text-xs text-slate-500">
            {units.length} {locale === "es" ? "unidades" : "units"}
          </p>
        </div>
      </div>

      {/* Alerts + Groups */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] p-5 shadow-sm">
          <h2 className="mb-3 flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
            <AlertTriangle className="h-4 w-4 text-amber-600" />
            {t.dashboard.alerts}
          </h2>
          {summary &&
          (summary.absenceCount >= 2 || summary.pendingActivitiesCount > 0) ? (
            <ul className="space-y-2.5 text-sm">
              {summary.absenceCount >= 2 && (
                <li className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-200">
                  <strong>{t.dashboard.attendanceAlert}:</strong>{" "}
                  {summary.absenceCount}
                </li>
              )}
              {summary.pendingActivitiesCount > 0 && (
                <li className="rounded-xl border border-blue-200 bg-blue-50 p-3 text-blue-900 dark:border-blue-900/50 dark:bg-blue-950/40 dark:text-blue-200">
                  <strong>{t.dashboard.overdueAlert}:</strong>{" "}
                  {summary.pendingActivitiesCount}
                </li>
              )}
            </ul>
          ) : (
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {t.dashboard.noAlerts}
            </p>
          )}
        </div>

        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] p-5 shadow-sm">
          <h2 className="mb-3 flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
            <Users className="h-4 w-4 text-blue-600" />
            {t.dashboard.myGroups}
          </h2>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {groups.map((g) => (
              <div
                key={g.id}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] p-3"
              >
                <div className="text-xs font-bold text-blue-700 dark:text-blue-400">
                  {g.code} · {g.academicYear}
                </div>
                <div className="text-sm font-semibold text-slate-900 dark:text-white">
                  {locale === "es" ? g.nameEs : g.nameEn}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Recent Sessions & Pending Activities */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] p-5 shadow-sm">
          <h2 className="mb-3 flex items-center gap-2 text-base font-bold">
            <CalendarDays className="h-4 w-4 text-emerald-600" />
            {t.dashboard.upcomingSessions}
          </h2>
          <div className="space-y-2.5">
            {sessions.slice(0, 4).map((s) => (
              <div
                key={s.id}
                className="rounded-xl border border-[var(--border-subtle)] p-3"
              >
                <div className="text-xs text-slate-500">
                  {new Date(s.sessionDate).toLocaleDateString(
                    locale === "es" ? "es-CO" : "en-US"
                  )}{" "}
                  · {t.sessions[s.modality]}
                </div>
                <div className="font-semibold text-slate-900 dark:text-white">
                  {locale === "es" ? s.titleEs : s.titleEn}
                </div>
              </div>
            ))}
            {sessions.length === 0 && (
              <p className="text-sm text-slate-500">{t.common.noData}</p>
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] p-5 shadow-sm">
          <h2 className="mb-3 text-base font-bold">
            {t.dashboard.pendingActivities}
          </h2>
          <div className="space-y-2.5">
            {activities.slice(0, 4).map((a) => (
              <div
                key={a.id}
                className="rounded-xl border border-[var(--border-subtle)] p-3"
              >
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span className="font-semibold text-amber-700 dark:text-amber-400">
                    {t.activities.types[a.activityType]}
                  </span>
                  <span>
                    {new Date(a.dueDate).toLocaleDateString(
                      locale === "es" ? "es-CO" : "en-US"
                    )}
                  </span>
                </div>
                <div className="font-semibold text-slate-900 dark:text-white">
                  {locale === "es" ? a.titleEs : a.titleEn}
                </div>
              </div>
            ))}
            {activities.length === 0 && (
              <p className="text-sm text-slate-500">{t.common.noData}</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
