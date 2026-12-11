"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  BookOpen,
  ClipboardCheck,
  Cloud,
  CloudOff,
  Compass,
  Database,
  FileText,
  Frame,
  Globe,
  LayoutDashboard,
  Menu,
  PenTool,
  Wallet,
  X,
} from "lucide-react";
import { useAppContext } from "./AppProvider";
import { NAV_LABELS, t } from "@/lib/i18n";
import {
  clearSupabaseRuntimeConfig,
  getSupabaseConfig,
  saveSupabaseRuntimeConfig,
} from "@/lib/supabase";

export function Navbar() {
  const pathname = usePathname();
  const {
    lang,
    toggleLang,
    wireframeMode,
    toggleWireframeMode,
    cloudStatus,
    cloudError,
    reconnectCloud,
  } = useAppContext();
  const labels = NAV_LABELS[lang];

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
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

  const links = [
    { href: "/", label: labels.overview, icon: Compass },
    { href: "/dashboard", label: labels.studentDashboard, icon: LayoutDashboard },
    { href: "/room", label: labels.liveRoom, icon: PenTool },
    { href: "/tutor", label: labels.tutorHub, icon: Wallet },
    { href: "/materials", label: labels.materials, icon: BookOpen },
    { href: "/guide", label: labels.guide, icon: FileText },
    { href: "/analytics", label: labels.analytics, icon: BarChart3 },
    { href: "/assessment", label: labels.assessment, icon: ClipboardCheck },
  ];

  return (
    <header className="no-print sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-4 py-2.5">
        {/* Brand */}
        <Link
          href="/"
          onClick={() => setMobileMenuOpen(false)}
          className="flex items-center gap-2.5 shrink-0"
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-teal-700 to-emerald-800 font-bold text-white shadow-sm">
            KA
          </div>
          <div className="leading-tight">
            <div className="flex items-center gap-1.5">
              <span className="text-sm font-bold tracking-tight text-slate-900">
                {labels.brand}
              </span>
              <span className="rounded bg-teal-50 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-teal-800 border border-teal-200">
                v1.5
              </span>
            </div>
            <p className="text-[11px] text-slate-500 hidden sm:block">
              {labels.subtitle}
            </p>
          </div>
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden lg:flex items-center gap-0.5">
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
                className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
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

        {/* Right Controls + Mobile Menu Button */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={openDbModal}
            title="Database Connection Status (Supabase PostgreSQL / Local DB)"
            className={`flex items-center gap-1 rounded-lg border px-2 py-1.5 text-xs font-semibold transition-colors ${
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
                : "Local DB"}
            </span>
          </button>

          <button
            type="button"
            onClick={toggleWireframeMode}
            title="Toggle Low-Fidelity Figma Wireframe Mode"
            className={`flex items-center gap-1 rounded-lg border px-2 py-1.5 text-xs font-semibold transition-colors ${
              wireframeMode
                ? "border-slate-900 bg-slate-900 text-white"
                : "border-slate-300 bg-slate-50 text-slate-700 hover:bg-slate-100"
            }`}
          >
            <Frame className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">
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
            className="lg:hidden flex items-center justify-center rounded-lg border border-slate-300 bg-white p-1.5 text-slate-700 hover:bg-slate-100"
          >
            {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Collapsible Mobile / Tablet Drawer */}
      {mobileMenuOpen && (
        <nav className="lg:hidden border-t border-slate-200 bg-white px-4 py-3 shadow-md">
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
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                {cloudStatus === "connected" ? (
                  <Cloud className="h-4 w-4 text-emerald-700" />
                ) : (
                  <CloudOff className="h-4 w-4 text-slate-500" />
                )}
                <h2 className="text-sm font-bold text-slate-900">
                  {t(lang, "Veritabanı Bağlantısı (Supabase PostgreSQL)", "Database Connection (Supabase PostgreSQL)")}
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

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs space-y-1">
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
                    ? t(lang, "Supabase Bulut PostgreSQL Bağlı (Canlı Realtime)", "Supabase Cloud PostgreSQL Connected (Live Realtime)")
                    : cloudStatus === "error"
                    ? t(lang, "Bağlantı Hatası", "Connection Error")
                    : t(lang, "Yerel Tarayıcı Veritabanı (localStorage)", "Local Browser Database (localStorage)")}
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
