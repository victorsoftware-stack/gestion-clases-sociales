"use client";

import React, { useState } from "react";
import {
  CheckCircle2,
  ExternalLink,
  History,
  MessageSquare,
  Plus,
  Send,
  Trash2,
} from "lucide-react";
import { usePreferences } from "../AppPreferencesContext";
import type { AuthUser } from "@/lib/auth";
import type {
  ActivityItem,
  AuditLogItem,
  CriterionScoreItem,
  RubricCriterionItem,
  StudentBasic,
  SubmissionItem,
  UnitItem,
} from "../types";

interface DebatePostItem {
  id: string;
  authorName: string;
  authorRole: string;
  parentId: string | null;
  content: string;
  participationPoints: string;
  createdAt: string;
}

export function ActivitiesTab({
  user,
  units,
  activities,
  criteria,
  submissions,
  criterionScores,
  auditLogs,
  students,
  onRefresh,
}: {
  user: AuthUser;
  units: UnitItem[];
  activities: ActivityItem[];
  criteria: RubricCriterionItem[];
  submissions: SubmissionItem[];
  criterionScores: CriterionScoreItem[];
  auditLogs: AuditLogItem[];
  students: StudentBasic[];
  onRefresh: () => void;
}) {
  const { locale, t } = usePreferences();
  const canManage = user.role === "admin" || user.role === "teacher";

  // Create Activity Form
  const [showCreate, setShowCreate] = useState(false);
  const [unitId, setUnitId] = useState(units[0]?.id ?? "");
  const [actType, setActType] =
    useState<ActivityItem["activityType"]>("workshop");
  const [titleEs, setTitleEs] = useState("");
  const [titleEn, setTitleEn] = useState("");
  const [instructionsEs, setInstructionsEs] = useState("");
  const [dueDate, setDueDate] = useState("2026-12-30T23:59");
  const [newCriteria, setNewCriteria] = useState([
    { nameEs: "Argumentación", nameEn: "Argumentation", weightPercent: 50 },
    { nameEs: "Manejo de fuentes", nameEn: "Source analysis", weightPercent: 50 },
  ]);
  const [createError, setCreateError] = useState<string | null>(null);

  // Student Submission State
  const [subText, setSubText] = useState<Record<string, string>>({});
  const [subUrl, setSubUrl] = useState<Record<string, string>>({});
  const [subMsg, setSubMsg] = useState<Record<string, string>>({});

  // Teacher Grading State
  const [gradingSubId, setGradingSubId] = useState<string | null>(null);
  const [critInputs, setCritInputs] = useState<Record<string, number>>({});
  const [feedback, setFeedback] = useState("");
  const [auditReason, setAuditReason] = useState(
    "Evaluación por rúbrica ponderada"
  );

  // Debate State
  const [openDebateId, setOpenDebateId] = useState<string | null>(null);
  const [debatePosts, setDebatePosts] = useState<DebatePostItem[]>([]);
  const [debateInput, setDebateInput] = useState("");

  const studentMap = new Map(students.map((s) => [s.id, s]));

  const handleCreateActivity = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError(null);
    const sum = newCriteria.reduce((acc, c) => acc + Number(c.weightPercent), 0);
    if (Math.abs(sum - 100) > 0.01) {
      setCreateError(t.activities.weightsMustSum100);
      return;
    }

    const res = await fetch("/api/activities", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        unitId: unitId || units[0]?.id,
        activityType: actType,
        titleEs,
        titleEn: titleEn || titleEs,
        instructionsEs,
        instructionsEn: instructionsEs,
        dueDate: new Date(dueDate).toISOString(),
        allowLate: true,
        allowResubmission: true,
        criteria: newCriteria.map((c) => ({
          nameEs: c.nameEs,
          nameEn: c.nameEn || c.nameEs,
          descriptionEs: c.nameEs,
          descriptionEn: c.nameEn || c.nameEs,
          weightPercent: Number(c.weightPercent),
        })),
      }),
    });

    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setCreateError(data.error || t.common.error);
      return;
    }

    setShowCreate(false);
    setTitleEs("");
    setTitleEn("");
    setInstructionsEs("");
    onRefresh();
  };

  const handleStudentSubmit = async (activityId: string) => {
    setSubMsg((prev) => ({ ...prev, [activityId]: "" }));
    const res = await fetch("/api/submissions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        activityId,
        contentText: subText[activityId] ?? "",
        externalUrl: subUrl[activityId] ?? "",
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setSubMsg((prev) => ({
        ...prev,
        [activityId]:
          data.error === "INVALID_URL" ? t.sessions.invalidUrl : t.common.error,
      }));
      return;
    }
    setSubMsg((prev) => ({ ...prev, [activityId]: t.common.success }));
    onRefresh();
  };

  const startGrading = (sub: SubmissionItem, actCriteria: RubricCriterionItem[]) => {
    setGradingSubId(sub.id);
    const initial: Record<string, number> = {};
    for (const c of actCriteria) {
      const existing = criterionScores.find(
        (cs) => cs.submissionId === sub.id && cs.criterionId === c.id
      );
      initial[c.id] = existing ? Number(existing.score) : 4.0;
    }
    setCritInputs(initial);
    setFeedback(sub.teacherFeedback ?? "");
  };

  const handleSaveGrade = async (actCriteria: RubricCriterionItem[]) => {
    if (!gradingSubId) return;
    const res = await fetch("/api/grades", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        submissionId: gradingSubId,
        teacherFeedback: feedback || "Buen trabajo.",
        auditReason: auditReason || "Evaluación por rúbrica",
        criterionScores: actCriteria.map((c) => ({
          criterionId: c.id,
          score: Number(critInputs[c.id] ?? 0),
        })),
      }),
    });
    if (res.ok) {
      setGradingSubId(null);
      onRefresh();
    }
  };

  const loadDebate = async (activityId: string) => {
    if (openDebateId === activityId) {
      setOpenDebateId(null);
      return;
    }
    setOpenDebateId(activityId);
    const res = await fetch(`/api/debates?activityId=${activityId}`);
    if (res.ok) {
      const data = await res.json();
      setDebatePosts(data.posts ?? []);
    }
  };

  const handlePostDebate = async (activityId: string) => {
    if (!debateInput.trim()) return;
    const res = await fetch("/api/debates", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ activityId, content: debateInput }),
    });
    if (res.ok) {
      setDebateInput("");
      const reload = await fetch(`/api/debates?activityId=${activityId}`);
      if (reload.ok) {
        const data = await reload.json();
        setDebatePosts(data.posts ?? []);
      }
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
          {t.activities.title}
        </h1>
        {canManage && (
          <button
            type="button"
            data-testid="new-activity-btn"
            onClick={() => setShowCreate(!showCreate)}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800"
          >
            <Plus className="h-4 w-4" />
            {t.activities.newActivity}
          </button>
        )}
      </div>

      {showCreate && canManage && (
        <form
          onSubmit={handleCreateActivity}
          className="space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] p-5 shadow-sm"
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <select
              value={unitId || units[0]?.id}
              onChange={(e) => setUnitId(e.target.value)}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--background)] px-3 py-2 text-sm"
            >
              {units.map((u) => (
                <option key={u.id} value={u.id}>
                  {locale === "es" ? u.titleEs : u.titleEn}
                </option>
              ))}
            </select>
            <select
              value={actType}
              onChange={(e) =>
                setActType(e.target.value as ActivityItem["activityType"])
              }
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--background)] px-3 py-2 text-sm"
            >
              {Object.entries(t.activities.types).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
            <input
              type="datetime-local"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--background)] px-3 py-2 text-sm"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <input
              required
              data-testid="activity-title-es"
              placeholder={t.curriculum.titleEs}
              value={titleEs}
              onChange={(e) => setTitleEs(e.target.value)}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--background)] px-3 py-2 text-sm"
            />
            <input
              placeholder={t.curriculum.titleEn}
              value={titleEn}
              onChange={(e) => setTitleEn(e.target.value)}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--background)] px-3 py-2 text-sm"
            />
          </div>

          <textarea
            required
            rows={2}
            data-testid="activity-instructions-es"
            placeholder="Instrucciones de la actividad..."
            value={instructionsEs}
            onChange={(e) => setInstructionsEs(e.target.value)}
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--background)] px-3 py-2 text-sm"
          />

          <div className="space-y-2 border-t border-[var(--border-subtle)] pt-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wide">
                {t.activities.rubric}
              </span>
              <button
                type="button"
                onClick={() =>
                  setNewCriteria([
                    ...newCriteria,
                    { nameEs: "", nameEn: "", weightPercent: 0 },
                  ])
                }
                className="text-xs font-semibold text-blue-700 hover:underline dark:text-blue-400"
              >
                + {t.activities.addCriterion}
              </button>
            </div>
            {newCriteria.map((c, i) => (
              <div key={i} className="flex items-center gap-2">
                <input
                  required
                  placeholder="Criterio (ES)"
                  value={c.nameEs}
                  onChange={(e) => {
                    const next = [...newCriteria];
                    next[i].nameEs = e.target.value;
                    setNewCriteria(next);
                  }}
                  className="flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--background)] px-3 py-1.5 text-sm"
                />
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={c.weightPercent}
                  onChange={(e) => {
                    const next = [...newCriteria];
                    next[i].weightPercent = Number(e.target.value);
                    setNewCriteria(next);
                  }}
                  className="w-24 rounded-lg border border-[var(--border-subtle)] bg-[var(--background)] px-3 py-1.5 text-sm"
                />
                {newCriteria.length > 1 && (
                  <button
                    type="button"
                    onClick={() =>
                      setNewCriteria(newCriteria.filter((_, idx) => idx !== i))
                    }
                    className="p-1.5 text-red-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            ))}
          </div>

          {createError && (
            <p className="text-xs font-semibold text-red-600">{createError}</p>
          )}

          <button
            type="submit"
            data-testid="save-activity-btn"
            className="rounded-xl bg-blue-700 px-4 py-2 text-sm font-semibold text-white"
          >
            {t.activities.createActivity}
          </button>
        </form>
      )}

      {/* Activities Cards */}
      <div className="space-y-5">
        {activities.map((act) => {
          const actCriteria = criteria.filter((c) => c.activityId === act.id);
          const actSubmissions = submissions.filter(
            (s) => s.activityId === act.id
          );
          const mySubmission = actSubmissions.find(
            (s) => s.studentId === user.id
          );

          return (
            <article
              key={act.id}
              className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] p-5 shadow-sm sm:p-6"
            >
              <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
                <div>
                  <span className="inline-block rounded-full bg-amber-700/10 px-2.5 py-0.5 text-xs font-bold text-amber-800 dark:bg-amber-400/15 dark:text-amber-300">
                    {t.activities.types[act.activityType]}
                  </span>
                  <h2 className="mt-1 text-lg font-bold text-slate-900 dark:text-white">
                    {locale === "es" ? act.titleEs : act.titleEn}
                  </h2>
                </div>
                <span className="text-xs text-slate-500">
                  {t.activities.dueDate}:{" "}
                  {new Date(act.dueDate).toLocaleDateString(
                    locale === "es" ? "es-CO" : "en-US"
                  )}
                </span>
              </div>

              <p className="mt-3 text-sm leading-relaxed text-slate-700 dark:text-slate-200">
                {locale === "es" ? act.instructionsEs : act.instructionsEn}
              </p>

              {/* Rubric Breakdown */}
              {actCriteria.length > 0 && (
                <div className="mt-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] p-3.5">
                  <div className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">
                    {t.activities.rubric}
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    {actCriteria.map((c) => (
                      <div
                        key={c.id}
                        className="rounded-lg bg-[var(--surface)] p-2.5 text-xs"
                      >
                        <div className="flex items-center justify-between font-bold">
                          <span>{locale === "es" ? c.nameEs : c.nameEn}</span>
                          <span className="text-blue-700 dark:text-blue-400">
                            {c.weightPercent}%
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] text-slate-500">
                          {locale === "es" ? c.descriptionEs : c.descriptionEn}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Student Submission View */}
              {user.role === "student" && (
                <div className="mt-4 border-t border-[var(--border-subtle)] pt-4">
                  {mySubmission ? (
                    <div className="space-y-2 rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 dark:border-emerald-900/50 dark:bg-emerald-950/30">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-800 dark:text-emerald-300">
                          <CheckCircle2 className="h-4 w-4" />
                          {t.activities.status[mySubmission.status]}
                        </span>
                        {mySubmission.totalScore && (
                          <span className="rounded-lg bg-emerald-700 px-2.5 py-1 text-xs font-bold text-white">
                            {mySubmission.totalScore} / 5.00
                          </span>
                        )}
                      </div>
                      <p className="text-sm">{mySubmission.contentText}</p>
                      {mySubmission.externalUrl && (
                        <a
                          href={mySubmission.externalUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline dark:text-blue-400"
                        >
                          {mySubmission.externalUrl}
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                      {mySubmission.teacherFeedback && (
                        <div className="mt-2 border-t border-emerald-200 pt-2 text-xs dark:border-emerald-800">
                          <strong>{t.activities.teacherFeedback}:</strong>{" "}
                          {mySubmission.teacherFeedback}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <textarea
                        rows={3}
                        data-testid={`submit-text-${act.id}`}
                        placeholder={t.activities.contentText}
                        value={subText[act.id] ?? ""}
                        onChange={(e) =>
                          setSubText((p) => ({ ...p, [act.id]: e.target.value }))
                        }
                        className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--background)] px-3 py-2 text-sm"
                      />
                      <div className="flex flex-col gap-2 sm:flex-row">
                        <input
                          placeholder={t.activities.externalUrl}
                          value={subUrl[act.id] ?? ""}
                          onChange={(e) =>
                            setSubUrl((p) => ({ ...p, [act.id]: e.target.value }))
                          }
                          className="flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--background)] px-3 py-2 text-sm"
                        />
                        <button
                          type="button"
                          data-testid={`submit-btn-${act.id}`}
                          onClick={() => handleStudentSubmit(act.id)}
                          className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800"
                        >
                          <Send className="h-4 w-4" />
                          {t.activities.submitWork}
                        </button>
                      </div>
                      {subMsg[act.id] && (
                        <p className="text-xs font-semibold text-blue-700 dark:text-blue-400">
                          {subMsg[act.id]}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Teacher/Admin Submissions & Rubric Grading */}
              {canManage && (
                <div className="mt-4 space-y-3 border-t border-[var(--border-subtle)] pt-4">
                  <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">
                    {t.dashboard.pendingActivities} ({actSubmissions.length})
                  </h3>
                  {actSubmissions.length === 0 && (
                    <p className="text-xs text-slate-500">
                      {t.activities.noSubmissionsYet}
                    </p>
                  )}
                  {actSubmissions.map((sub) => {
                    const st = studentMap.get(sub.studentId);
                    const subLogs = auditLogs.filter(
                      (l) => l.submissionId === sub.id
                    );
                    const isGradingThis = gradingSubId === sub.id;

                    return (
                      <div
                        key={sub.id}
                        className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] p-4"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <span className="font-bold text-sm">
                              {st?.fullName ?? sub.studentId}
                            </span>{" "}
                            <span className="ml-2 rounded-full bg-slate-200 px-2 py-0.5 text-[11px] font-semibold dark:bg-slate-700">
                              {t.activities.status[sub.status]}
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            {sub.totalScore && (
                              <span className="rounded-lg bg-emerald-700 px-2.5 py-1 text-xs font-bold text-white">
                                {sub.totalScore} / 5.00
                              </span>
                            )}
                            <button
                              type="button"
                              data-testid={`grade-btn-${sub.id}`}
                              onClick={() => startGrading(sub, actCriteria)}
                              className="rounded-lg bg-blue-700 px-3 py-1 text-xs font-semibold text-white hover:bg-blue-800"
                            >
                              {t.activities.gradeSubmission}
                            </button>
                          </div>
                        </div>

                        <p className="mt-2 text-sm text-slate-700 dark:text-slate-200">
                          {sub.contentText}
                        </p>

                        {isGradingThis && (
                          <div className="mt-3 space-y-3 rounded-xl border border-blue-300 bg-[var(--surface)] p-4 dark:border-blue-800">
                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                              {actCriteria.map((c) => (
                                <div key={c.id}>
                                  <label className="mb-1 block text-xs font-semibold">
                                    {locale === "es" ? c.nameEs : c.nameEn} (
                                    {c.weightPercent}%)
                                  </label>
                                  <input
                                    type="number"
                                    step="0.1"
                                    min="0"
                                    max="5"
                                    value={critInputs[c.id] ?? 4}
                                    onChange={(e) =>
                                      setCritInputs((p) => ({
                                        ...p,
                                        [c.id]: Number(e.target.value),
                                      }))
                                    }
                                    className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--background)] px-2.5 py-1.5 text-sm"
                                  />
                                </div>
                              ))}
                            </div>
                            <input
                              placeholder={t.activities.teacherFeedback}
                              value={feedback}
                              onChange={(e) => setFeedback(e.target.value)}
                              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--background)] px-3 py-1.5 text-sm"
                            />
                            <input
                              placeholder={t.activities.auditReason}
                              value={auditReason}
                              onChange={(e) => setAuditReason(e.target.value)}
                              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--background)] px-3 py-1.5 text-sm"
                            />
                            <div className="flex gap-2">
                              <button
                                type="button"
                                data-testid="save-grade-btn"
                                onClick={() => handleSaveGrade(actCriteria)}
                                className="rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white"
                              >
                                {t.activities.saveGrade}
                              </button>
                              <button
                                type="button"
                                onClick={() => setGradingSubId(null)}
                                className="rounded-lg border border-[var(--border-subtle)] px-3 py-1.5 text-xs"
                              >
                                {t.common.cancel}
                              </button>
                            </div>
                          </div>
                        )}

                        {subLogs.length > 0 && (
                          <div className="mt-2 border-t border-[var(--border-subtle)] pt-2 text-[11px] text-slate-500">
                            <span className="inline-flex items-center gap-1 font-semibold">
                              <History className="h-3 w-3" />
                              {t.activities.auditHistory}:
                            </span>{" "}
                            {subLogs[0].previousScore ?? "—"} →{" "}
                            <strong>{subLogs[0].newScore}</strong> (
                            {subLogs[0].reason})
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Debate Forum Toggle */}
              <div className="mt-4 border-t border-[var(--border-subtle)] pt-3">
                <button
                  type="button"
                  onClick={() => loadDebate(act.id)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:underline dark:text-blue-400"
                >
                  <MessageSquare className="h-4 w-4" />
                  {t.activities.debateForum}
                </button>

                {openDebateId === act.id && (
                  <div className="mt-3 space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] p-4">
                    {debatePosts.map((p) => (
                      <div
                        key={p.id}
                        className={`rounded-lg bg-[var(--surface)] p-3 text-sm ${
                          p.parentId ? "ml-6 border-l-2 border-blue-600" : ""
                        }`}
                      >
                        <div className="flex items-center justify-between text-xs text-slate-500">
                          <span className="font-bold text-slate-800 dark:text-slate-100">
                            {p.authorName}
                          </span>
                          <span>+{p.participationPoints} pts</span>
                        </div>
                        <p className="mt-1">{p.content}</p>
                      </div>
                    ))}
                    {user.role !== "guardian" && (
                      <div className="flex gap-2">
                        <input
                          placeholder={t.activities.postArgument}
                          value={debateInput}
                          onChange={(e) => setDebateInput(e.target.value)}
                          className="flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--background)] px-3 py-1.5 text-sm"
                        />
                        <button
                          type="button"
                          onClick={() => handlePostDebate(act.id)}
                          className="rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white"
                        >
                          {t.activities.postArgument}
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
