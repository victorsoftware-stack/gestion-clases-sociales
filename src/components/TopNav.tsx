"use client";

import React, { useState } from "react";
import {
  Compass,
  Sun,
  Moon,
  Languages,
  LogOut,
  Menu,
  X,
  LayoutDashboard,
  BookOpen,
  CalendarDays,
  ClipboardCheck,
  UserCheck,
  BarChart3,
} from "lucide-react";
import { usePreferences } from "./AppPreferencesContext";
import type { AuthUser } from "@/lib/auth";

export type ActiveTab =
  | "dashboard"
  | "curriculum"
  | "sessions"
  | "activities"
  | "attendance"
  | "analytics";

export function TopNav({
  user,
  activeTab,
  onSelectTab,
  onLogout,
}: {
  user: AuthUser | null;
  activeTab?: ActiveTab;
  onSelectTab?: (tab: ActiveTab) => void;
  onLogout?: () => void;
}) {
  const { locale, setLocale, theme, toggleTheme, t } = usePreferences();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems: Array<{
    id: ActiveTab;
    label: string;
    icon: React.ReactNode;
  }> = [
    {
      id: "dashboard",
      label: t.nav.dashboard,
      icon: <LayoutDashboard className="h-4 w-4" />,
    },
    {
      id: "curriculum",
      label: t.nav.curriculum,
      icon: <BookOpen className="h-4 w-4" />,
    },
    {
      id: "sessions",
      label: t.nav.sessions,
      icon: <CalendarDays className="h-4 w-4" />,
    },
    {
      id: "activities",
      label: t.nav.activities,
      icon: <ClipboardCheck className="h-4 w-4" />,
    },
    {
      id: "attendance",
      label: t.nav.attendance,
      icon: <UserCheck className="h-4 w-4" />,
    },
    {
      id: "analytics",
      label: t.nav.analytics,
      icon: <BarChart3 className="h-4 w-4" />,
    },
  ];

  return (
    <header className="no-print sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--surface)]/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-700/10 text-amber-800 dark:bg-amber-400/15 dark:text-amber-300 border border-amber-700/20">
            <Compass className="h-5 w-5" />
          </div>
          <div>
            <span className="text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100">
              {t.appName}
            </span>
            <p className="hidden text-xs text-slate-500 dark:text-slate-400 sm:block">
              {t.appSubtitle}
            </p>
          </div>
        </div>

        {/* Controls: Language ES/EN + Theme Light/Dark + User */}
        <div className="flex items-center gap-2">
          <div
            className="inline-flex items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-muted)] p-0.5"
            role="group"
            aria-label={t.language.label}
          >
            <Languages className="ml-2 mr-1 h-3.5 w-3.5 text-slate-500 dark:text-slate-400" />
            <button
              type="button"
              data-testid="lang-es"
              onClick={() => setLocale("es")}
              className={`rounded-md px-2 py-1 text-xs font-medium transition ${
                locale === "es"
                  ? "bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-white"
                  : "text-slate-600 hover:text-slate-900 dark:text-slate-300"
              }`}
            >
              ES
            </button>
            <button
              type="button"
              data-testid="lang-en"
              onClick={() => setLocale("en")}
              className={`rounded-md px-2 py-1 text-xs font-medium transition ${
                locale === "en"
                  ? "bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-white"
                  : "text-slate-600 hover:text-slate-900 dark:text-slate-300"
              }`}
            >
              EN
            </button>
          </div>

          <button
            type="button"
            data-testid="theme-toggle"
            onClick={toggleTheme}
            aria-label={t.theme.toggle}
            title={theme === "dark" ? t.theme.light : t.theme.dark}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-200/70 dark:text-slate-200 dark:hover:bg-slate-700/70 transition"
          >
            {theme === "dark" ? (
              <>
                <Sun className="h-4 w-4 text-amber-400" />
                <span className="hidden md:inline">{t.theme.light}</span>
              </>
            ) : (
              <>
                <Moon className="h-4 w-4 text-blue-700" />
                <span className="hidden md:inline">{t.theme.dark}</span>
              </>
            )}
          </button>

          {user && onLogout && (
            <>
              <div className="hidden items-center gap-2 border-l border-[var(--border-subtle)] pl-3 lg:flex">
                <div className="text-right">
                  <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    {user.fullName}
                  </div>
                  <div className="text-[11px] text-amber-700 dark:text-amber-400">
                    {t.roles[user.role]}
                  </div>
                </div>
                <button
                  type="button"
                  data-testid="logout-btn"
                  onClick={onLogout}
                  className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-100 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>{t.nav.logout}</span>
                </button>
              </div>

              <button
                type="button"
                aria-label="Menu"
                onClick={() => setMobileOpen(!mobileOpen)}
                className="inline-flex rounded-lg border border-[var(--border-subtle)] p-2 text-slate-700 dark:text-slate-200 lg:hidden"
              >
                {mobileOpen ? (
                  <X className="h-5 w-5" />
                ) : (
                  <Menu className="h-5 w-5" />
                )}
              </button>
            </>
          )}
        </div>
      </div>

      {/* Desktop Navigation Tabs */}
      {user && onSelectTab && (
        <nav className="hidden border-t border-[var(--border-subtle)] bg-[var(--surface)]/70 lg:block">
          <div className="mx-auto flex max-w-7xl items-center gap-1 px-6 py-1.5">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  data-testid={`nav-${item.id}`}
                  onClick={() => onSelectTab(item.id)}
                  className={`inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition ${
                    active
                      ? "bg-blue-700 text-white shadow-sm dark:bg-blue-600"
                      : "text-slate-600 hover:bg-[var(--surface-muted)] hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </nav>
      )}

      {/* Mobile Drawer */}
      {user && onSelectTab && mobileOpen && (
        <div className="border-t border-[var(--border-subtle)] bg-[var(--surface)] px-4 py-3 lg:hidden">
          <div className="mb-3 flex items-center justify-between border-b border-[var(--border-subtle)] pb-2">
            <div>
              <div className="text-sm font-semibold">{user.fullName}</div>
              <div className="text-xs text-amber-700 dark:text-amber-400">
                {t.roles[user.role]}
              </div>
            </div>
            {onLogout && (
              <button
                type="button"
                onClick={onLogout}
                className="inline-flex items-center gap-1 rounded-lg bg-red-50 px-2.5 py-1.5 text-xs font-medium text-red-700 dark:bg-red-950/50 dark:text-red-300"
              >
                <LogOut className="h-3.5 w-3.5" />
                {t.nav.logout}
              </button>
            )}
          </div>
          <div className="grid grid-cols-2 gap-2">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onSelectTab(item.id);
                    setMobileOpen(false);
                  }}
                  className={`flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium ${
                    active
                      ? "bg-blue-700 text-white"
                      : "bg-[var(--surface-muted)] text-slate-700 dark:text-slate-200"
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </header>
  );
}
