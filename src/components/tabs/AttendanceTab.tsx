"use client";

import React, { useState } from "react";
import { UserCheck, ClipboardList } from "lucide-react";
import { usePreferences } from "../AppPreferencesContext";
import type {
  AttendanceRecordItem,
  GroupItem,
  ObservationItem,
  SessionItem,
  StudentBasic,
} from "../types";

export function AttendanceTab({
  canEdit,
  sessions,
  groups,
  students,
  records,
  observations,
  onRefresh,
}: {
  canEdit: boolean;
  sessions: SessionItem[];
  groups: GroupItem[];
  students: StudentBasic[];
  records: AttendanceRecordItem[];
  observations: ObservationItem[];
  onRefresh: () => void;
}) {
  const { locale, t } = usePreferences();
  const [selectedSessionId, setSelectedSessionId] = useState(
    sessions[0]?.id ?? ""
  );
  const [draftStatus, setDraftStatus] = useState<
    Record<string, "present" | "absent" | "late" | "excused">
  >({});
  const [draftPoints, setDraftPoints] = useState<Record<string, number>>({});
  const [savingAtt, setSavingAtt] = useState(false);

  const [obsStudentId, setObsStudentId] = useState(students[0]?.id ?? "");
  const [obsGroupId, setObsGroupId] = useState(groups[0]?.id ?? "");
  const [obsCategory, setObsCategory] =
    useState<ObservationItem["category"]>("support_plan");
  const [obsTitle, setObsTitle] = useState("");
  const [obsDesc, setObsDesc] = useState("");

  const activeSessionId = selectedSessionId || sessions[0]?.id || "";
  const studentMap = new Map(students.map((s) => [s.id, s]));

  const handleSaveAttendance = async () => {
    if (!activeSessionId || students.length === 0) return;
    setSavingAtt(true);
    try {
      const payload = {
        type: "attendance",
        sessionId: activeSessionId,
        records: students.map((st) => ({
          studentId: st.id,
          status: draftStatus[st.id] ?? "present",
          participationPoints: Number(draftPoints[st.id] ?? 0.5),
        })),
      };
      const res = await fetch("/api/attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.ok) onRefresh();
    } finally {
      setSavingAtt(false);
    }
  };

  const handleCreateObservation = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/attendance", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "observation",
        studentId: obsStudentId || students[0]?.id,
        groupId: obsGroupId || groups[0]?.id,
        category: obsCategory,
        title: obsTitle,
        description: obsDesc,
      }),
    });
    if (res.ok) {
      setObsTitle("");
      setObsDesc("");
      onRefresh();
    }
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
        {t.attendance.title}
      </h1>

      {/* Attendance Section */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] p-5 shadow-sm">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-base font-bold">
            <UserCheck className="h-4 w-4 text-emerald-600" />
            {t.attendance.selectSession}
          </h2>
          {canEdit && sessions.length > 0 && (
            <select
              value={activeSessionId}
              onChange={(e) => setSelectedSessionId(e.target.value)}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--background)] px-3 py-2 text-sm"
            >
              {sessions.map((s) => (
                <option key={s.id} value={s.id}>
                  {locale === "es" ? s.titleEs : s.titleEn}
                </option>
              ))}
            </select>
          )}
        </div>

        {canEdit && students.length > 0 ? (
          <div className="space-y-3">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)] text-xs uppercase text-slate-500">
                    <th className="py-2 pr-3">{t.attendance.student}</th>
                    <th className="py-2 pr-3">{t.attendance.status}</th>
                    <th className="py-2">{t.attendance.participation}</th>
                  </tr>
                </thead>
                <tbody>
                  {students.map((st) => {
                    const existing = records.find(
                      (r) =>
                        r.sessionId === activeSessionId &&
                        r.studentId === st.id
                    );
                    const val =
                      draftStatus[st.id] ?? existing?.status ?? "present";
                    const pts =
                      draftPoints[st.id] ??
                      Number(existing?.participationPoints ?? 0.5);

                    return (
                      <tr
                        key={st.id}
                        className="border-b border-[var(--border-subtle)]/60"
                      >
                        <td className="py-2.5 pr-3 font-medium">
                          {st.fullName}
                        </td>
                        <td className="py-2.5 pr-3">
                          <select
                            value={val}
                            onChange={(e) =>
                              setDraftStatus((p) => ({
                                ...p,
                                [st.id]: e.target.value as
                                  | "present"
                                  | "absent"
                                  | "late"
                                  | "excused",
                              }))
                            }
                            className="rounded-lg border border-[var(--border-subtle)] bg-[var(--background)] px-2.5 py-1 text-xs"
                          >
                            {Object.entries(t.attendance.statuses).map(
                              ([k, lbl]) => (
                                <option key={k} value={k}>
                                  {lbl}
                                </option>
                              )
                            )}
                          </select>
                        </td>
                        <td className="py-2.5">
                          <input
                            type="number"
                            step="0.1"
                            min="0"
                            max="5"
                            value={pts}
                            onChange={(e) =>
                              setDraftPoints((p) => ({
                                ...p,
                                [st.id]: Number(e.target.value),
                              }))
                            }
                            className="w-20 rounded-lg border border-[var(--border-subtle)] bg-[var(--background)] px-2 py-1 text-xs"
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <button
              type="button"
              data-testid="save-attendance-btn"
              disabled={savingAtt}
              onClick={handleSaveAttendance}
              className="rounded-xl bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800"
            >
              {savingAtt ? t.common.loading : t.attendance.saveAttendance}
            </button>
          </div>
        ) : (
          <div className="space-y-2">
            {records.map((r) => (
              <div
                key={r.id}
                className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] p-3 text-sm"
              >
                <div>
                  <span className="font-semibold">
                    {studentMap.get(r.studentId)?.fullName ?? ""}
                  </span>
                  <span className="ml-2 text-xs text-slate-500">
                    {new Date(r.recordedAt).toLocaleDateString(
                      locale === "es" ? "es-CO" : "en-US"
                    )}
                  </span>
                </div>
                <div className="flex items-center gap-3 text-xs">
                  <span className="rounded-full bg-[var(--surface-muted)] px-2.5 py-0.5 font-semibold">
                    {t.attendance.statuses[r.status]}
                  </span>
                  <span>+{r.participationPoints} pts</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Pedagogical Observations */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] p-5 shadow-sm">
        <h2 className="mb-4 flex items-center gap-2 text-base font-bold">
          <ClipboardList className="h-4 w-4 text-blue-600" />
          {t.attendance.observationsTitle}
        </h2>

        {canEdit && students.length > 0 && (
          <form
            onSubmit={handleCreateObservation}
            className="mb-5 space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] p-4"
          >
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <select
                value={obsStudentId || students[0]?.id}
                onChange={(e) => setObsStudentId(e.target.value)}
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--background)] px-3 py-1.5 text-sm"
              >
                {students.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.fullName}
                  </option>
                ))}
              </select>
              <select
                value={obsGroupId || groups[0]?.id}
                onChange={(e) => setObsGroupId(e.target.value)}
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--background)] px-3 py-1.5 text-sm"
              >
                {groups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.code}
                  </option>
                ))}
              </select>
              <select
                value={obsCategory}
                onChange={(e) =>
                  setObsCategory(e.target.value as ObservationItem["category"])
                }
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--background)] px-3 py-1.5 text-sm"
              >
                {Object.entries(t.attendance.categories).map(([k, lbl]) => (
                  <option key={k} value={k}>
                    {lbl}
                  </option>
                ))}
              </select>
            </div>
            <input
              required
              placeholder={t.attendance.newObservation}
              value={obsTitle}
              onChange={(e) => setObsTitle(e.target.value)}
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--background)] px-3 py-1.5 text-sm"
            />
            <textarea
              required
              rows={2}
              placeholder="..."
              value={obsDesc}
              onChange={(e) => setObsDesc(e.target.value)}
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--background)] px-3 py-1.5 text-sm"
            />
            <button
              type="submit"
              className="rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white"
            >
              {t.attendance.saveObservation}
            </button>
          </form>
        )}

        <div className="space-y-2.5">
          {observations.map((o) => (
            <div
              key={o.id}
              className="rounded-xl border border-[var(--border-subtle)] p-3.5"
            >
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-amber-700 dark:text-amber-400">
                  {t.attendance.categories[o.category]}
                </span>
                <span className="text-slate-500">
                  {studentMap.get(o.studentId)?.fullName ?? ""}
                </span>
              </div>
              <div className="mt-1 font-semibold">{o.title}</div>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                {o.description}
              </p>
            </div>
          ))}
          {observations.length === 0 && (
            <p className="text-sm text-slate-500">{t.common.noData}</p>
          )}
        </div>
      </section>
    </div>
  );
}
