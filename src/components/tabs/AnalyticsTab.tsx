"use client";

import React, { useEffect, useState } from "react";
import { BarChart3, Download, Printer } from "lucide-react";
import { usePreferences } from "../AppPreferencesContext";

interface AxisPerf {
  axisId: string;
  slug: string;
  nameEs: string;
  nameEn: string;
  colorHex: string;
  gradedCount: number;
  average: string | null;
}

interface ReportItem {
  submissionId: string;
  activityTitleEs: string;
  activityTitleEn: string;
  activityType: string;
  unitTitleEs: string;
  unitTitleEn: string;
  status: string;
  totalScore: string | null;
  teacherFeedback: string | null;
  submittedAt: string;
}

export function AnalyticsTab() {
  const { locale, t } = usePreferences();
  const [selectedStudentId, setSelectedStudentId] = useState("");
  const [data, setData] = useState<{
    summary: {
      overallAverage: string;
      attendanceRate: number;
      complianceRate: number;
      unitProgress: number;
      gradedCount: number;
    };
    axisPerformance: AxisPerf[];
    students: Array<{ id: string; fullName: string; email: string }>;
    reportItems: ReportItem[];
  } | null>(null);

  useEffect(() => {
    const query = selectedStudentId
      ? `?studentId=${encodeURIComponent(selectedStudentId)}`
      : "";
    fetch(`/api/analytics${query}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) setData(d);
      })
      .catch(() => {});
  }, [selectedStudentId]);

  const handleExportCsv = () => {
    if (!data) return;
    const rows = [
      ["Activity", "Unit", "Status", "Score", "Feedback"],
      ...data.reportItems.map((item) => [
        locale === "es" ? item.activityTitleEs : item.activityTitleEn,
        locale === "es" ? item.unitTitleEs : item.unitTitleEn,
        item.status,
        item.totalScore ?? "",
        (item.teacherFeedback ?? "").replace(/[\r\n,]+/g, " "),
      ]),
    ];
    const csv = rows.map((r) => r.map((c) => `"${c}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "boletin-sociales.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!data) {
    return <p className="text-sm text-slate-500">{t.common.loading}</p>;
  }

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            {t.analytics.title}
          </h1>
          <p className="text-xs text-slate-500">{t.analytics.passingNote}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {data.students.length > 1 && (
            <select
              value={selectedStudentId}
              onChange={(e) => setSelectedStudentId(e.target.value)}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)] px-3 py-2 text-xs font-medium"
            >
              <option value="">{t.analytics.studentSelect} (Todos)</option>
              {data.students.map((st) => (
                <option key={st.id} value={st.id}>
                  {st.fullName}
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)] px-3 py-2 text-xs font-semibold hover:bg-[var(--surface-muted)]"
          >
            <Download className="h-3.5 w-3.5" />
            {t.analytics.exportCsv}
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-700 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-800"
          >
            <Printer className="h-3.5 w-3.5" />
            {t.analytics.printReport}
          </button>
        </div>
      </div>

      {/* Axis Comparative Chart */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] p-5 shadow-sm">
        <h2 className="mb-4 flex items-center gap-2 text-base font-bold">
          <BarChart3 className="h-4 w-4 text-blue-600" />
          {t.analytics.byAxis}
        </h2>
        <div className="space-y-3">
          {data.axisPerformance.map((ax) => {
            const num = ax.average ? Number(ax.average) : 0;
            const pct = Math.min(100, Math.round((num / 5) * 100));
            return (
              <div key={ax.axisId} className="space-y-1">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span>{locale === "es" ? ax.nameEs : ax.nameEn}</span>
                  <span>
                    {ax.average ?? "—"} / 5.00 ({ax.gradedCount}{" "}
                    {t.analytics.totalActivities.toLowerCase()})
                  </span>
                </div>
                <div className="h-3 w-full overflow-hidden rounded-full bg-[var(--surface-muted)]">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{
                      width: `${pct}%`,
                      backgroundColor: ax.colorHex,
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Printable Report Card */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] p-5 shadow-sm">
        <div className="mb-4 flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
          <div>
            <h2 className="text-lg font-bold">{t.analytics.reportCard}</h2>
            <p className="text-xs text-slate-500">
              {t.analytics.average}: <strong>{data.summary.overallAverage}</strong>{" "}
              · {t.dashboard.attendanceRate}:{" "}
              <strong>{data.summary.attendanceRate}%</strong>
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-[var(--border-subtle)] text-xs uppercase text-slate-500">
                <th className="py-2 pr-3">{t.nav.activities}</th>
                <th className="py-2 pr-3">{t.sessions.unit}</th>
                <th className="py-2 pr-3">{t.attendance.status}</th>
                <th className="py-2 pr-3">{t.analytics.average}</th>
                <th className="py-2">{t.activities.teacherFeedback}</th>
              </tr>
            </thead>
            <tbody>
              {data.reportItems.map((item) => (
                <tr
                  key={item.submissionId}
                  className="border-b border-[var(--border-subtle)]/60"
                >
                  <td className="py-2.5 pr-3 font-medium">
                    {locale === "es"
                      ? item.activityTitleEs
                      : item.activityTitleEn}
                  </td>
                  <td className="py-2.5 pr-3 text-xs text-slate-500">
                    {locale === "es" ? item.unitTitleEs : item.unitTitleEn}
                  </td>
                  <td className="py-2.5 pr-3 text-xs">{item.status}</td>
                  <td className="py-2.5 pr-3 font-bold">
                    {item.totalScore ?? "—"}
                  </td>
                  <td className="py-2.5 text-xs text-slate-600 dark:text-slate-300">
                    {item.teacherFeedback ?? "—"}
                  </td>
                </tr>
              ))}
              {data.reportItems.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-4 text-center text-slate-500">
                    {t.common.noData}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
