"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  Bell,
  BookOpen,
  CheckCheck,
  ClipboardCheck,
  Compass,
  FileText,
  Globe,
  GraduationCap,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  PenTool,
  UserCheck,
  Wallet,
  X,
} from "lucide-react";
import { useAppContext } from "./AppProvider";
import { NAV_LABELS, t } from "@/lib/i18n";
import { dbStore } from "@/lib/store";

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const {
    lang,
    toggleLang,
    currentUser,
    notifications,
    unreadCount,
    logout,
    refreshUser,
  } = useAppContext();
  const labels = NAV_LABELS[lang];

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const handleLogout = () => {
    setNotifOpen(false);
    setMobileMenuOpen(false);
    logout();
    router.push("/login");
  };

  const allLinks = [
    {
      href: "/",
      label: labels.overview,
      icon: Compass,
      tutorOnly: false,
      studentOnly: false,
    },
    {
      href: "/dashboard",
      label: labels.studentDashboard,
      icon: LayoutDashboard,
      tutorOnly: false,
      studentOnly: false,
    },
    {
      href: "/room",
      label: labels.liveRoom,
      icon: PenTool,
      tutorOnly: false,
      studentOnly: false,
    },
    {
      href: "/tutor",
      label: labels.tutorHub,
      icon: Wallet,
      tutorOnly: true,
      studentOnly: false,
    },
    {
      href: "/materials",
      label: labels.materials,
      icon: BookOpen,
      tutorOnly: false,
      studentOnly: false,
    },
    {
      href: "/guide",
      label: labels.guide,
      icon: FileText,
      tutorOnly: false,
      studentOnly: false,
    },
    {
      href: "/analytics",
      label: labels.analytics,
      icon: BarChart3,
      tutorOnly: true,
      studentOnly: false,
    },
    {
      href: "/assessment",
      label: labels.assessment,
      icon: ClipboardCheck,
      tutorOnly: false,
      studentOnly: true,
    },
  ];

  // Role-based navigation: hide mentor-only links from students and student-only tests/surveys from mentors
  const links = allLinks.filter((l) => {
    if (currentUser?.role === "student" && l.tutorOnly) return false;
    if (currentUser?.role === "tutor" && l.studentOnly) return false;
    return true;
  });

  return (
    <header className="no-print sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-4 py-2.5">
        {/* Brand */}
        <Link
          href="/"
          onClick={() => setMobileMenuOpen(false)}
          className="flex shrink-0 items-center gap-2.5"
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-teal-700 to-emerald-800 font-bold text-white shadow-sm">
            KA
          </div>
          <div className="leading-tight">
            <div className="flex items-center gap-1.5">
              <span className="text-sm font-bold tracking-tight text-slate-900">
                {labels.brand}
              </span>
              <span className="rounded border border-teal-200 bg-teal-50 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-teal-800">
                v2.0
              </span>
            </div>
            <p className="hidden text-[11px] text-slate-500 sm:block">
              {labels.subtitle}
            </p>
          </div>
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden items-center gap-0.5 lg:flex">
          {links.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? "bg-slate-900 text-white shadow-xs"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Right Controls: Notifications + Auth Profile + DB + Wireframe + Lang */}
        <div className="flex items-center gap-1.5">
          {/* Real-Time Notification Bell */}
          {currentUser && (
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((v) => !v)}
                title={t(lang, "Bildirimler", "Notifications")}
                className="relative flex items-center justify-center rounded-lg border border-slate-300 bg-white p-1.5 text-slate-700 hover:bg-slate-100"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-600 px-1 text-[9px] font-extrabold text-white">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
                  <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-3.5 py-2.5">
                    <span className="text-xs font-extrabold text-slate-800">
                      {t(lang, "Kişisel Bildirimler", "Notifications")} (
                      {unreadCount})
                    </span>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          dbStore.markAllNotificationsRead(currentUser);
                          refreshUser();
                        }}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-teal-700 hover:text-teal-900"
                      >
                        <CheckCheck className="h-3.5 w-3.5" />
                        {t(lang, "Tümünü Oku", "Mark all read")}
                      </button>
                    )}
                  </div>
                  <div className="max-h-72 divide-y divide-slate-100 overflow-y-auto">
                    {notifications.length === 0 ? (
                      <p className="p-4 text-center text-xs text-slate-500">
                        {t(lang, "Henüz bildirim yok.", "No notifications yet.")}
                      </p>
                    ) : (
                      notifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => {
                            dbStore.markNotificationRead(n.id);
                            refreshUser();
                            setNotifOpen(false);
                            router.push(n.href);
                          }}
                          className={`block w-full px-3.5 py-2.5 text-left transition hover:bg-slate-50 ${
                            n.read ? "bg-white opacity-75" : "bg-teal-50/40"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-xs font-bold text-slate-900">
                              {lang === "tr" ? n.title_tr : n.title_en}
                            </p>
                            {!n.read && (
                              <span className="h-2 w-2 shrink-0 rounded-full bg-teal-600" />
                            )}
                          </div>
                          <p className="mt-0.5 text-[11px] leading-snug text-slate-600">
                            {lang === "tr" ? n.body_tr : n.body_en}
                          </p>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Auth User Pill or Login Button */}
          {currentUser ? (
            <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 p-0.5">
              <Link
                href={currentUser.role === "tutor" ? "/tutor" : "/dashboard"}
                className={`flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-bold ${
                  currentUser.role === "tutor"
                    ? "bg-indigo-600 text-white"
                    : "bg-emerald-600 text-white"
                }`}
              >
                {currentUser.role === "tutor" ? (
                  <UserCheck className="h-3.5 w-3.5" />
                ) : (
                  <GraduationCap className="h-3.5 w-3.5" />
                )}
                <span className="max-w-[92px] truncate">
                  {currentUser.display_name}
                </span>
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                title={t(lang, "Çıkış Yap", "Sign Out")}
                className="rounded-md p-1 text-slate-500 hover:bg-rose-50 hover:text-rose-700"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <Link
              href="/login"
              className="flex items-center gap-1.5 rounded-lg bg-teal-700 px-2.5 py-1.5 text-xs font-bold text-white shadow-xs transition hover:bg-teal-800"
            >
              <LogIn className="h-3.5 w-3.5" />
              <span>{t(lang, "Giriş / Kayıt", "Sign In")}</span>
            </Link>
          )}

          <button
            type="button"
            onClick={toggleLang}
            title="Switch Language TR / EN"
            className="flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            <Globe className="h-3.5 w-3.5" />
            <span>{lang.toUpperCase()}</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="Toggle Navigation Menu"
            className="flex items-center justify-center rounded-lg border border-slate-300 bg-white p-1.5 text-slate-700 hover:bg-slate-100 lg:hidden"
          >
            {mobileMenuOpen ? (
              <X className="h-4 w-4" />
            ) : (
              <Menu className="h-4 w-4" />
            )}
          </button>
        </div>
      </div>

      {/* Collapsible Mobile / Tablet Drawer */}
      {mobileMenuOpen && (
        <nav className="border-t border-slate-200 bg-white px-4 py-3 shadow-md lg:hidden">
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
            {links.map((item) => {
              const Icon = item.icon;
              const active =
                item.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center gap-2 rounded-xl px-3 py-2.5 text-xs font-semibold transition-colors ${
                    active
                      ? "bg-slate-900 text-white"
                      : "border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </Link>
              );
            })}
          </div>
        </nav>
      )}
    </header>
  );
}
