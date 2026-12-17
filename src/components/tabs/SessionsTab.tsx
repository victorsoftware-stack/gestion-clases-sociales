"use client";

import React, { useState } from "react";
import {
  Clock,
  ExternalLink,
  FileText,
  MapPin,
  Plus,
  Quote,
} from "lucide-react";
import { usePreferences } from "../AppPreferencesContext";
import type {
  ResourceItem,
  SessionItem,
  TimelineItem,
  UnitItem,
} from "../types";

export function SessionsTab({
  canEdit,
  units,
  sessions,
  resources,
  timeline,
  onCreated,
}: {
  canEdit: boolean;
  units: UnitItem[];
  sessions: SessionItem[];
  resources: ResourceItem[];
  timeline: TimelineItem[];
  onCreated: () => void;
}) {
  const { locale, t } = usePreferences();
  const [showForm, setShowForm] = useState(false);
  const [unitId, setUnitId] = useState(units[0]?.id ?? "");
  const [sessionDate, setSessionDate] = useState("2026-03-10T14:00");
  const [modality, setModality] = useState<"in_person" | "virtual" | "hybrid">(
    "in_person"
  );
  const [titleEs, setTitleEs] = useState("");
  const [titleEn, setTitleEn] = useState("");
  const [objectivesEs, setObjectivesEs] = useState("");
  const [objectivesEn] = useState("");
  const [readingGuideEs, setReadingGuideEs] = useState("");
  const [readingGuideEn] = useState("");
  const [resTitle, setResTitle] = useState("");
  const [resUrl, setResUrl] = useState("");
  const [resType, setResType] = useState<
    "reading" | "map" | "primary_source" | "video" | "presentation"
  >("primary_source");
  const [evYear, setEvYear] = useState("1886");
  const [evTitle, setEvTitle] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const payload = {
        unitId: unitId || units[0]?.id,
        sessionDate: new Date(sessionDate).toISOString(),
        modality,
        titleEs,
        titleEn: titleEn || titleEs,
        objectivesEs,
        objectivesEn: objectivesEn || objectivesEs,
        readingGuideEs,
        readingGuideEn: readingGuideEn || readingGuideEs,
        resources:
          resTitle && resUrl
            ? [
                {
                  resourceType: resType,
                  titleEs: resTitle,
                  titleEn: resTitle,
                  url: resUrl,
                },
              ]
            : [],
        timelineEvents:
          evYear && evTitle
            ? [
                {
                  yearLabel: evYear,
                  sortYear: parseInt(evYear, 10) || 1800,
                  titleEs: evTitle,
                  titleEn: evTitle,
                  descriptionEs: evTitle,
                  descriptionEn: evTitle,
                },
              ]
            : [],
      };
      const res = await fetch("/api/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(
          data.error === "INVALID_URL"
            ? t.sessions.invalidUrl
            : `${t.common.error} (${data.error ?? res.status}${data.field ? `: ${data.field}` : ""})`
        );
        return;
      }
      setShowForm(false);
      setTitleEs("");
      setTitleEn("");
      setObjectivesEs("");
      setReadingGuideEs("");
      setResTitle("");
      setResUrl("");
      setEvTitle("");
      onCreated();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
          {t.sessions.title}
        </h1>
        {canEdit && (
          <button
            type="button"
            data-testid="new-session-btn"
            onClick={() => setShowForm(!showForm)}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800"
          >
            <Plus className="h-4 w-4" />
            {t.sessions.newSession}
          </button>
        )}
      </div>

      {showForm && canEdit && (
        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] p-5 shadow-sm"
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold">
                {t.sessions.unit}
              </label>
              <select
                value={unitId || units[0]?.id}
                onChange={(e) => setUnitId(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--background)] px-3 py-2 text-sm"
              >
                {units.map((u) => (
                  <option key={u.id} value={u.id}>
                    {locale === "es" ? u.titleEs : u.titleEn}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">
                {t.sessions.date}
              </label>
              <input
                type="datetime-local"
                value={sessionDate}
                onChange={(e) => setSessionDate(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--background)] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">
                {t.sessions.modality}
              </label>
              <select
                value={modality}
                onChange={(e) =>
                  setModality(
                    e.target.value as "in_person" | "virtual" | "hybrid"
                  )
                }
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--background)] px-3 py-2 text-sm"
              >
                <option value="in_person">{t.sessions.in_person}</option>
                <option value="virtual">{t.sessions.virtual}</option>
                <option value="hybrid">{t.sessions.hybrid}</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <input
              required
              data-testid="session-title-es"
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
            <textarea
              required
              rows={2}
              data-testid="session-objectives-es"
              placeholder={t.sessions.objectives}
              value={objectivesEs}
              onChange={(e) => setObjectivesEs(e.target.value)}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--background)] px-3 py-2 text-sm"
            />
            <textarea
              required
              rows={2}
              data-testid="session-guide-es"
              placeholder={t.sessions.readingGuide}
              value={readingGuideEs}
              onChange={(e) => setReadingGuideEs(e.target.value)}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--background)] px-3 py-2 text-sm"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 border-t border-[var(--border-subtle)] pt-3 sm:grid-cols-3">
            <select
              value={resType}
              onChange={(e) =>
                setResType(
                  e.target.value as
                    | "reading"
                    | "map"
                    | "primary_source"
                    | "video"
                    | "presentation"
                )
              }
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--background)] px-3 py-2 text-sm"
            >
              <option value="primary_source">
                {t.sessions.resourceTypes.primary_source}
              </option>
              <option value="map">{t.sessions.resourceTypes.map}</option>
              <option value="reading">{t.sessions.resourceTypes.reading}</option>
              <option value="video">{t.sessions.resourceTypes.video}</option>
              <option value="presentation">
                {t.sessions.resourceTypes.presentation}
              </option>
            </select>
            <input
              placeholder={t.sessions.addResource}
              value={resTitle}
              onChange={(e) => setResTitle(e.target.value)}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--background)] px-3 py-2 text-sm"
            />
            <input
              placeholder="https://..."
              value={resUrl}
              onChange={(e) => setResUrl(e.target.value)}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--background)] px-3 py-2 text-sm"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <input
              placeholder="1886"
              value={evYear}
              onChange={(e) => setEvYear(e.target.value)}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--background)] px-3 py-2 text-sm"
            />
            <input
              placeholder={t.sessions.addTimeline}
              value={evTitle}
              onChange={(e) => setEvTitle(e.target.value)}
              className="sm:col-span-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--background)] px-3 py-2 text-sm"
            />
          </div>

          {error && <p className="text-xs font-semibold text-red-600">{error}</p>}

          <button
            type="submit"
            data-testid="save-session-btn"
            disabled={saving}
            className="rounded-xl bg-blue-700 px-4 py-2 text-sm font-semibold text-white"
          >
            {saving ? t.common.loading : t.sessions.createSession}
          </button>
        </form>
      )}

      {/* Sessions List */}
      <div className="space-y-6">
        {sessions.map((s) => {
          const sResources = resources.filter((r) => r.sessionId === s.id);
          const sTimeline = timeline.filter((ev) => ev.sessionId === s.id);

          return (
            <article
              key={s.id}
              className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] p-5 shadow-sm sm:p-6"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
                <div>
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 dark:text-amber-400">
                    <Clock className="h-3.5 w-3.5" />
                    {new Date(s.sessionDate).toLocaleDateString(
                      locale === "es" ? "es-CO" : "en-US"
                    )}{" "}
                    · {t.sessions[s.modality]}
                  </span>
                  <h2 className="mt-1 text-xl font-bold text-slate-900 dark:text-white">
                    {locale === "es" ? s.titleEs : s.titleEn}
                  </h2>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-6 lg:grid-cols-2">
                <div className="space-y-3">
                  <div>
                    <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">
                      {t.sessions.objectives}
                    </h3>
                    <p className="mt-1 text-sm leading-relaxed">
                      {locale === "es" ? s.objectivesEs : s.objectivesEn}
                    </p>
                  </div>
                  <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] p-4">
                    <h3 className="mb-1.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-blue-700 dark:text-blue-400">
                      <FileText className="h-3.5 w-3.5" />
                      {t.sessions.readingGuide}
                    </h3>
                    <p className="whitespace-pre-line text-sm leading-relaxed text-slate-700 dark:text-slate-200">
                      {locale === "es" ? s.readingGuideEs : s.readingGuideEn}
                    </p>
                  </div>
                </div>

                <div className="space-y-4">
                  {/* Resources */}
                  <div>
                    <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">
                      {t.sessions.resources}
                    </h3>
                    <div className="space-y-2">
                      {sResources.map((r) => (
                        <div
                          key={r.id}
                          className="rounded-xl border border-[var(--border-subtle)] p-3"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-semibold uppercase text-emerald-700 dark:text-emerald-400">
                              {t.sessions.resourceTypes[r.resourceType]}
                            </span>
                            <a
                              href={r.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline dark:text-blue-400"
                            >
                              {locale === "es" ? r.titleEs : r.titleEn}
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          </div>
                          {r.sourceExcerpt && (
                            <blockquote className="mt-2 flex gap-2 border-l-2 border-amber-600 pl-2.5 text-xs italic text-slate-600 dark:text-slate-300">
                              <Quote className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                              <span>{r.sourceExcerpt}</span>
                            </blockquote>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Historical Timeline */}
                  {sTimeline.length > 0 && (
                    <div>
                      <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">
                        {t.sessions.timeline}
                      </h3>
                      <ol className="relative space-y-3 border-l-2 border-amber-600/40 pl-4">
                        {sTimeline.map((ev) => (
                          <li key={ev.id} className="relative">
                            <span className="absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full bg-amber-600" />
                            <div className="flex items-center gap-2 text-xs font-bold text-amber-800 dark:text-amber-300">
                              <span>{ev.yearLabel}</span>
                              {ev.location && (
                                <span className="inline-flex items-center gap-0.5 font-normal text-slate-500">
                                  <MapPin className="h-3 w-3" />
                                  {ev.location}
                                </span>
                              )}
                            </div>
                            <div className="text-sm font-semibold">
                              {locale === "es" ? ev.titleEs : ev.titleEn}
                            </div>
                            <p className="text-xs text-slate-600 dark:text-slate-300">
                              {locale === "es"
                                ? ev.descriptionEs
                                : ev.descriptionEn}
                            </p>
                          </li>
                        ))}
                      </ol>
                    </div>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
