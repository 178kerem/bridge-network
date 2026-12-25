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
  Cloud,
  CloudOff,
  Compass,
  Database,
  FileText,
  Frame,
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
import {
  clearSupabaseRuntimeConfig,
  getSupabaseConfig,
  saveSupabaseRuntimeConfig,
} from "@/lib/supabase";

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const {
    lang,
    toggleLang,
    wireframeMode,
    toggleWireframeMode,
    cloudStatus,
    cloudError,
    reconnectCloud,
    currentUser,
    notifications,
    unreadCount,
    logout,
    refreshUser,
  } = useAppContext();
  const labels = NAV_LABELS[lang];

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [dbModalOpen, setDbModalOpen] = useState(false);
  const [sbUrl, setSbUrl] = useState("");
  const [sbKey, setSbKey] = useState("");

  const openDbModal = () => {
    const cfg = getSupabaseConfig();
    setSbUrl(cfg.url);
    setSbKey(cfg.anonKey);
    setDbModalOpen(true);
  };

  const handleSaveSupabase = async (e: React.FormEvent) => {
    e.preventDefault();
    saveSupabaseRuntimeConfig(sbUrl, sbKey);
    await reconnectCloud();
  };

  const handleDisconnectSupabase = async () => {
    clearSupabaseRuntimeConfig();
    setSbUrl("");
    setSbKey("");
    await reconnectCloud();
  };

  const handleLogout = () => {
    setNotifOpen(false);
    setMobileMenuOpen(false);
    logout();
    router.push("/login");
  };

  const allLinks = [
    { href: "/", label: labels.overview, icon: Compass, tutorOnly: false },
    {
      href: "/dashboard",
      label: labels.studentDashboard,
      icon: LayoutDashboard,
      tutorOnly: false,
    },
    { href: "/room", label: labels.liveRoom, icon: PenTool, tutorOnly: false },
    { href: "/tutor", label: labels.tutorHub, icon: Wallet, tutorOnly: true },
    {
      href: "/materials",
      label: labels.materials,
      icon: BookOpen,
      tutorOnly: false,
    },
    { href: "/guide", label: labels.guide, icon: FileText, tutorOnly: false },
    {
      href: "/analytics",
      label: labels.analytics,
      icon: BarChart3,
      tutorOnly: true,
    },
    {
      href: "/assessment",
      label: labels.assessment,
      icon: ClipboardCheck,
      tutorOnly: false,
    },
  ];

  // Hide mentor-only routes when signed in as a student
  const links =
    currentUser?.role === "student"
      ? allLinks.filter((l) => !l.tutorOnly)
      : allLinks;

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
            onClick={openDbModal}
            title="Database Connection Status (Supabase PostgreSQL / Local DB)"
            className={`hidden sm:flex items-center gap-1 rounded-lg border px-2 py-1.5 text-xs font-semibold transition-colors ${
              cloudStatus === "connected"
                ? "border-emerald-300 bg-emerald-50 text-emerald-900"
                : cloudStatus === "error"
                ? "border-rose-300 bg-rose-50 text-rose-800"
                : "border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
            }`}
          >
            {cloudStatus === "connected" ? (
              <Cloud className="h-3.5 w-3.5 text-emerald-700" />
            ) : (
              <Database className="h-3.5 w-3.5 text-slate-600" />
            )}
            <span className="hidden xl:inline">
              {cloudStatus === "connected"
                ? "Supabase"
                : cloudStatus === "connecting"
                ? "DB..."
                : "DB"}
            </span>
          </button>

          <button
            type="button"
            onClick={toggleWireframeMode}
            title="Toggle Low-Fidelity Figma Wireframe Mode"
            className={`hidden md:flex items-center gap-1 rounded-lg border px-2 py-1.5 text-xs font-semibold transition-colors ${
              wireframeMode
                ? "border-slate-900 bg-slate-900 text-white"
                : "border-slate-300 bg-slate-50 text-slate-700 hover:bg-slate-100"
            }`}
          >
            <Frame className="h-3.5 w-3.5" />
            <span className="hidden xl:inline">
              {wireframeMode ? labels.wireframeOn : labels.wireframeOff}
            </span>
          </button>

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

      {wireframeMode && (
        <div className="border-t border-dashed border-slate-500 bg-slate-100 px-4 py-1 text-center font-mono text-[11px] font-semibold text-slate-700">
          FIGMA LOW-FIDELITY WIREFRAME MODE ACTIVE • MONOCHROME STRUCTURAL LAYOUT VIEW
        </div>
      )}

      {/* Supabase Cloud DB Connection Modal */}
      {dbModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                {cloudStatus === "connected" ? (
                  <Cloud className="h-4 w-4 text-emerald-700" />
                ) : (
                  <CloudOff className="h-4 w-4 text-slate-500" />
                )}
                <h2 className="text-sm font-bold text-slate-900">
                  {t(
                    lang,
                    "Veritabanı Bağlantısı (Supabase PostgreSQL)",
                    "Database Connection (Supabase PostgreSQL)"
                  )}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setDbModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-1 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
              <div className="font-bold text-slate-800">
                {t(lang, "Mevcut Durum:", "Current Status:")}{" "}
                <span
                  className={
                    cloudStatus === "connected"
                      ? "text-emerald-700"
                      : cloudStatus === "error"
                      ? "text-rose-700"
                      : "text-amber-700"
                  }
                >
                  {cloudStatus === "connected"
                    ? t(
                        lang,
                        "Supabase Bulut PostgreSQL Bağlı (Canlı Realtime)",
                        "Supabase Cloud PostgreSQL Connected (Live Realtime)"
                      )
                    : cloudStatus === "error"
                    ? t(lang, "Bağlantı Hatası", "Connection Error")
                    : t(
                        lang,
                        "Yerel Tarayıcı Veritabanı (localStorage v5)",
                        "Local Browser Database (localStorage v5)"
                      )}
                </span>
              </div>
              {cloudError && (
                <p className="text-[11px] text-rose-700">{cloudError}</p>
              )}
              <p className="text-[11px] text-slate-600">
                {t(
                  lang,
                  "Tüm cihazlar arası ortak bulut veritabanı için ücretsiz Supabase projenizde supabase/schema.sql dosyasını çalıştırıp Project URL ve Anon Key bilgilerini buraya veya GitHub Secrets'a ekleyin.",
                  "For shared multi-device PostgreSQL, run supabase/schema.sql in your free Supabase project and enter your Project URL + Anon Key here or in GitHub Secrets."
                )}
              </p>
            </div>

            <form onSubmit={handleSaveSupabase} className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Supabase Project URL
                </label>
                <input
                  type="url"
                  required
                  value={sbUrl}
                  onChange={(e) => setSbUrl(e.target.value)}
                  placeholder="https://xxxxx.supabase.co"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs focus:border-teal-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Supabase Publishable / Anon Key
                </label>
                <input
                  type="text"
                  required
                  value={sbKey}
                  onChange={(e) => setSbKey(e.target.value)}
                  placeholder="eyJhbGciOi..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs focus:border-teal-600 focus:outline-none"
                />
              </div>

              <div className="flex gap-2 pt-1">
                <button
                  type="submit"
                  className="flex-1 rounded-xl bg-teal-700 px-3 py-2 text-xs font-bold text-white hover:bg-teal-800"
                >
                  {t(lang, "Bulut DB'ye Bağlan", "Connect Cloud DB")}
                </button>
                {cloudStatus === "connected" && (
                  <button
                    type="button"
                    onClick={handleDisconnectSupabase}
                    className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    {t(lang, "Yerel Moda Dön", "Use Local DB")}
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>
      )}
    </header>
  );
}
