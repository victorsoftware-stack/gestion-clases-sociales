"use client";

import React, { useState } from "react";
import { BookOpen, Plus, Sparkles } from "lucide-react";
import { usePreferences } from "../AppPreferencesContext";
import type {
  AxisItem,
  GlossaryItem,
  GroupItem,
  PeriodItem,
  UnitItem,
} from "../types";

export function CurriculumTab({
  canEdit,
  groups,
  periods,
  axes,
  units,
  glossary,
  onCreated,
}: {
  canEdit: boolean;
  groups: GroupItem[];
  periods: PeriodItem[];
  axes: AxisItem[];
  units: UnitItem[];
  glossary: GlossaryItem[];
  onCreated: () => void;
}) {
  const { locale, t } = usePreferences();
  const [showForm, setShowForm] = useState(false);
  const [groupId, setGroupId] = useState(groups[0]?.id ?? "");
  const [periodId, setPeriodId] = useState(periods[0]?.id ?? "");
  const [axisId, setAxisId] = useState(axes[0]?.id ?? "");
  const [titleEs, setTitleEs] = useState("");
  const [titleEn, setTitleEn] = useState("");
  const [competencyEs, setCompetencyEs] = useState("");
  const [competencyEn, setCompetencyEn] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const axisMap = new Map(axes.map((a) => [a.id, a]));
  const groupMap = new Map(groups.map((g) => [g.id, g]));

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setMsg(null);
    try {
      const res = await fetch("/api/curriculum", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          groupId: groupId || groups[0]?.id,
          periodId: periodId || periods[0]?.id,
          axisId: axisId || axes[0]?.id,
          titleEs,
          titleEn: titleEn || titleEs,
          competencyEs,
          competencyEn: competencyEn || competencyEs,
          orderIndex: units.length + 1,
        }),
      });
      if (!res.ok) {
        setMsg(t.common.error);
        return;
      }
      setTitleEs("");
      setTitleEn("");
      setCompetencyEs("");
      setCompetencyEn("");
      setShowForm(false);
      onCreated();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
          {t.curriculum.title}
        </h1>
        {canEdit && (
          <button
            type="button"
            onClick={() => setShowForm(!showForm)}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800"
          >
            <Plus className="h-4 w-4" />
            {t.curriculum.newUnit}
          </button>
        )}
      </div>

      {/* Thematic Axes Legend */}
      <div className="flex flex-wrap gap-2">
        {axes.map((ax) => (
          <span
            key={ax.id}
            className="inline-flex items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--surface)] px-3 py-1 text-xs font-semibold"
          >
            <span
              className="h-2.5 w-2.5 rounded-full"
              style={{ backgroundColor: ax.colorHex }}
            />
            {locale === "es" ? ax.nameEs : ax.nameEn}
          </span>
        ))}
      </div>

      {showForm && canEdit && (
        <form
          onSubmit={handleCreate}
          className="space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] p-5 shadow-sm"
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold">
                {t.curriculum.group}
              </label>
              <select
                value={groupId || groups[0]?.id}
                onChange={(e) => setGroupId(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--background)] px-3 py-2 text-sm"
              >
                {groups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.code} · {locale === "es" ? g.nameEs : g.nameEn}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">
                {t.curriculum.period}
              </label>
              <select
                value={periodId || periods[0]?.id}
                onChange={(e) => setPeriodId(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--background)] px-3 py-2 text-sm"
              >
                {periods.map((p) => (
                  <option key={p.id} value={p.id}>
                    {locale === "es" ? p.nameEs : p.nameEn}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">
                {t.curriculum.axis}
              </label>
              <select
                value={axisId || axes[0]?.id}
                onChange={(e) => setAxisId(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--background)] px-3 py-2 text-sm"
              >
                {axes.map((a) => (
                  <option key={a.id} value={a.id}>
                    {locale === "es" ? a.nameEs : a.nameEn}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <input
              required
              placeholder={t.curriculum.titleEs}
              value={titleEs}
              onChange={(e) => setTitleEs(e.target.value)}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--background)] px-3 py-2 text-sm"
            />
            <input
              required
              placeholder={t.curriculum.titleEn}
              value={titleEn}
              onChange={(e) => setTitleEn(e.target.value)}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--background)] px-3 py-2 text-sm"
            />
            <textarea
              required
              rows={2}
              placeholder={t.curriculum.competencyEs}
              value={competencyEs}
              onChange={(e) => setCompetencyEs(e.target.value)}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--background)] px-3 py-2 text-sm"
            />
            <textarea
              required
              rows={2}
              placeholder={t.curriculum.competencyEn}
              value={competencyEn}
              onChange={(e) => setCompetencyEn(e.target.value)}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--background)] px-3 py-2 text-sm"
            />
          </div>

          {msg && <p className="text-xs text-red-600">{msg}</p>}

          <button
            type="submit"
            disabled={submitting}
            className="rounded-xl bg-blue-700 px-4 py-2 text-sm font-semibold text-white"
          >
            {submitting ? t.common.loading : t.curriculum.createUnit}
          </button>
        </form>
      )}

      {/* Units Grid */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {units.map((u) => {
          const ax = axisMap.get(u.axisId);
          const grp = groupMap.get(u.groupId);
          return (
            <article
              key={u.id}
              className="flex flex-col justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] p-5 shadow-sm"
            >
              <div>
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span
                    className="rounded-full px-2.5 py-0.5 text-[11px] font-bold text-white"
                    style={{ backgroundColor: ax?.colorHex ?? "#1d4ed8" }}
                  >
                    {ax ? (locale === "es" ? ax.nameEs : ax.nameEn) : ""}
                  </span>
                  <span className="text-xs font-semibold text-slate-500">
                    {grp?.code}
                  </span>
                </div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {locale === "es" ? u.titleEs : u.titleEn}
                </h3>
                <p className="mt-2 text-xs font-semibold uppercase tracking-wide text-slate-400">
                  {t.curriculum.competency}
                </p>
                <p className="mt-1 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  {locale === "es" ? u.competencyEs : u.competencyEn}
                </p>
              </div>
              <div className="mt-4 border-t border-[var(--border-subtle)] pt-3 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                {u.isCompleted
                  ? t.curriculum.completed
                  : t.curriculum.inProgress}
              </div>
            </article>
          );
        })}
      </div>

      {/* Glossary */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] p-5 shadow-sm">
        <h2 className="mb-4 flex items-center gap-2 text-lg font-bold">
          <Sparkles className="h-4 w-4 text-amber-600" />
          {t.curriculum.glossary}
        </h2>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {glossary.map((g) => (
            <div
              key={g.id}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] p-3.5"
            >
              <div className="flex items-center gap-1.5 font-bold text-slate-900 dark:text-white">
                <BookOpen className="h-3.5 w-3.5 text-amber-700 dark:text-amber-400" />
                {locale === "es" ? g.termEs : g.termEn}
              </div>
              <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                {locale === "es" ? g.definitionEs : g.definitionEn}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
