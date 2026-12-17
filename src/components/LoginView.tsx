"use client";

import React, { useState } from "react";
import { Compass, Globe, Landmark, Scale, ShieldCheck } from "lucide-react";
import { usePreferences } from "./AppPreferencesContext";
import { TopNav } from "./TopNav";
import type { AuthUser } from "@/lib/auth";

const DEMO_ACCOUNTS = [
  {
    role: "admin" as const,
    email: "admin@agora-sociales.edu",
    labelEs: "Coordinadora",
    labelEn: "Coordinator",
  },
  {
    role: "teacher" as const,
    email: "docente@agora-sociales.edu",
    labelEs: "Docente",
    labelEn: "Teacher",
  },
  {
    role: "student" as const,
    email: "estudiante@agora-sociales.edu",
    labelEs: "Estudiante",
    labelEn: "Student",
  },
  {
    role: "guardian" as const,
    email: "acudiente@agora-sociales.edu",
    labelEs: "Acudiente",
    labelEn: "Guardian",
  },
];

export function LoginView({ onSuccess }: { onSuccess: (user: AuthUser) => void }) {
  const { locale, t } = usePreferences();
  const [email, setEmail] = useState("docente@agora-sociales.edu");
  const [password, setPassword] = useState("Sociales2026!");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (res.status === 429) {
          setError(t.auth.rateLimited);
        } else {
          setError(t.auth.invalidCredentials);
        }
        return;
      }
      onSuccess(data.user);
    } catch {
      setError(t.common.error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col">
      <TopNav user={null} />

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col items-center justify-center gap-8 px-4 py-10 lg:flex-row lg:gap-12">
        {/* Left: Humanistic Social Sciences Hero */}
        <section className="max-w-xl space-y-6 text-center lg:text-left">
          <div className="inline-flex items-center gap-2 rounded-full border border-amber-700/20 bg-amber-700/10 px-3.5 py-1 text-xs font-semibold text-amber-800 dark:border-amber-400/25 dark:bg-amber-400/10 dark:text-amber-300">
            <Compass className="h-3.5 w-3.5" />
            <span>{t.appSubtitle}</span>
          </div>

          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-4xl">
            {t.auth.welcome}
          </h1>

          <p className="text-base leading-relaxed text-slate-600 dark:text-slate-300">
            {t.auth.tagline}
          </p>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)]/80 p-3.5 shadow-sm">
              <Landmark className="mb-1.5 h-5 w-5 text-amber-700 dark:text-amber-400" />
              <div className="text-xs font-semibold">{t.axes.history}</div>
            </div>
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)]/80 p-3.5 shadow-sm">
              <Globe className="mb-1.5 h-5 w-5 text-emerald-700 dark:text-emerald-400" />
              <div className="text-xs font-semibold">{t.axes.geography}</div>
            </div>
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)]/80 p-3.5 shadow-sm">
              <Scale className="mb-1.5 h-5 w-5 text-blue-700 dark:text-blue-400" />
              <div className="text-xs font-semibold">{t.axes.civics}</div>
            </div>
          </div>
        </section>

        {/* Right: Login Card */}
        <section className="w-full max-w-md rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] p-6 shadow-xl sm:p-8">
          <div className="mb-6 flex items-center gap-2 text-blue-700 dark:text-blue-400">
            <ShieldCheck className="h-5 w-5" />
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              {t.nav.login}
            </h2>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="login-email"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300"
              >
                {t.auth.email}
              </label>
              <input
                id="login-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--background)] px-3.5 py-2.5 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
              />
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300"
              >
                {t.auth.password}
              </label>
              <input
                id="login-password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--background)] px-3.5 py-2.5 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
              />
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300"
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              data-testid="login-submit"
              disabled={loading}
              className="w-full rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-800 disabled:opacity-50 dark:bg-blue-600 dark:hover:bg-blue-500"
            >
              {loading ? t.common.loading : t.auth.submit}
            </button>
          </form>

          {/* Demo Role Switcher */}
          <div className="mt-6 border-t border-[var(--border-subtle)] pt-4">
            <p className="mb-2.5 text-xs font-medium text-slate-500 dark:text-slate-400">
              {t.auth.demoAccounts}
            </p>
            <div className="grid grid-cols-2 gap-2">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.role}
                  type="button"
                  data-testid={`demo-${acc.role}`}
                  onClick={() => {
                    setEmail(acc.email);
                    setPassword("Sociales2026!");
                  }}
                  className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-2.5 py-1.5 text-left text-xs transition hover:border-blue-500"
                >
                  <div className="font-semibold text-slate-800 dark:text-slate-100">
                    {locale === "es" ? acc.labelEs : acc.labelEn}
                  </div>
                  <div className="truncate text-[10px] text-slate-500 dark:text-slate-400">
                    {acc.email}
                  </div>
                </button>
              ))}
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
