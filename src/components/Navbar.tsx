"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  BarChart3,
  ClipboardCheck,
  Compass,
  Frame,
  Globe,
  LayoutDashboard,
  PenTool,
  Wallet,
} from "lucide-react";
import { useAppContext } from "./AppProvider";
import { NAV_LABELS } from "@/lib/i18n";

export function Navbar() {
  const pathname = usePathname();
  const { lang, toggleLang, wireframeMode, toggleWireframeMode } = useAppContext();
  const labels = NAV_LABELS[lang];

  const links = [
    { href: "/", label: labels.overview, icon: Compass },
    { href: "/dashboard", label: labels.studentDashboard, icon: LayoutDashboard },
    { href: "/room", label: labels.liveRoom, icon: PenTool },
    { href: "/tutor", label: labels.tutorHub, icon: Wallet },
    { href: "/materials", label: labels.materials, icon: BookOpen },
    { href: "/analytics", label: labels.analytics, icon: BarChart3 },
    { href: "/assessment", label: labels.assessment, icon: ClipboardCheck },
  ];

  return (
    <header className="no-print sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-2.5">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-teal-700 font-bold text-white shadow-sm">
            KA
          </div>
          <div className="leading-tight">
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold tracking-tight text-slate-900">
                {labels.brand}
              </span>
              <span className="rounded bg-teal-50 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-teal-800 border border-teal-200">
                v1 Pilot
              </span>
            </div>
            <p className="text-[11px] text-slate-500">{labels.subtitle}</p>
          </div>
        </Link>

        <nav className="flex flex-wrap items-center gap-1">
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
                className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? "bg-slate-900 text-white"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleWireframeMode}
            title="Toggle Low-Fidelity Figma Wireframe Mode"
            className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
              wireframeMode
                ? "border-slate-900 bg-slate-900 text-white"
                : "border-slate-300 bg-slate-50 text-slate-700 hover:bg-slate-100"
            }`}
          >
            <Frame className="h-3.5 w-3.5" />
            <span>{wireframeMode ? labels.wireframeOn : labels.wireframeOff}</span>
          </button>

          <button
            type="button"
            onClick={toggleLang}
            title="Switch Language TR / EN"
            className="flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            <Globe className="h-3.5 w-3.5" />
            <span>{lang.toUpperCase()}</span>
          </button>
        </div>
      </div>

      {wireframeMode && (
        <div className="border-t border-dashed border-slate-500 bg-slate-100 px-4 py-1 text-center font-mono text-[11px] font-semibold text-slate-700">
          FIGMA LOW-FIDELITY WIREFRAME MODE ACTIVE • MONOCHROME STRUCTURAL LAYOUT & SPATIAL UX ZONING VIEW (WEEK 3 EVIDENCE)
        </div>
      )}
    </header>
  );
}
