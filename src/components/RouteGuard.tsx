"use client";

import React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  GraduationCap,
  Lock,
  LogIn,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import { useAppContext } from "@/components/AppProvider";
import type { UserRole } from "@/types";

interface RouteGuardProps {
  allowedRoles: UserRole[];
  children: React.ReactNode;
  pageTitleTr?: string;
  pageTitleEn?: string;
}

export function RouteGuard({
  allowedRoles,
  children,
  pageTitleTr = "Bu Sayfa",
  pageTitleEn = "This Page",
}: RouteGuardProps) {
  const { currentUser, authReady, lang, quickDemoLogin } = useAppContext();
  const router = useRouter();
  const tr = lang === "tr";

  if (!authReady) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        <div className="h-44 animate-pulse rounded-2xl border border-slate-200 bg-white" />
      </div>
    );
  }

  // Case 1: Not logged in
  if (!currentUser) {
    const allowsStudent = allowedRoles.includes("student");
    const allowsTutor = allowedRoles.includes("tutor");

    return (
      <div className="mx-auto max-w-2xl px-4 py-12">
        <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-sm">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-teal-50 text-teal-700">
            <Lock className="h-7 w-7" />
          </div>

          <h1 className="mt-5 text-center text-2xl font-extrabold text-slate-900">
            {tr
              ? `${pageTitleTr} İçin Giriş Yapmanız Gerekiyor`
              : `Sign In Required for ${pageTitleEn}`}
          </h1>
          <p className="mt-2 text-center text-sm leading-relaxed text-slate-600">
            {tr
              ? "Köprü Ağı v2.0 sürümünde her öğrenci (STD-XX) ve her üniversiteli mentor kendi kişisel veritabanı ve rol yetkisiyle çalışır. Öğrenci kayıtları Veli Onay Kilidi ile korunur."
              : "In Bridge Network v2.0, every student (STD-XX) and university mentor operates with a personal scoped database and role-based permissions."}
          </p>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/login"
              className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-5 py-3 text-sm font-bold text-white shadow-sm hover:bg-teal-800"
            >
              <LogIn className="h-4 w-4" />
              {tr ? "Giriş Yap / Veli Onaylı Kayıt" : "Sign In / Consented Sign Up"}
            </Link>
          </div>

          <div className="mt-7 border-t border-slate-100 pt-5">
            <p className="mb-3 text-center text-xs font-bold uppercase tracking-wider text-slate-500">
              {tr ? "Tek Tıkla Hızlı Demo Girişi" : "1-Click Quick Demo Sign In"}
            </p>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {allowsStudent && (
                <button
                  type="button"
                  onClick={() => quickDemoLogin("student-STD-01")}
                  className="flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-left transition hover:bg-emerald-100/70"
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-600 text-white">
                    <GraduationCap className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-xs font-extrabold text-emerald-950">
                      STD-01 ({tr ? "Öğrenci • Veli Onaylı" : "Student • Consented"})
                    </p>
                    <p className="text-[11px] text-emerald-800">
                      12. Sınıf / YKS • CNS-2026-001
                    </p>
                  </div>
                </button>
              )}
              {allowsTutor && (
                <button
                  type="button"
                  onClick={() => quickDemoLogin("tutor-kerem")}
                  className="flex items-center gap-3 rounded-xl border border-indigo-200 bg-indigo-50/70 p-3 text-left transition hover:bg-indigo-100/70"
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-indigo-600 text-white">
                    <UserCheck className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-xs font-extrabold text-indigo-950">
                      Kerem Anıl Kol ({tr ? "Mentor" : "Tutor"})
                    </p>
                    <p className="text-[11px] text-indigo-800">
                      {tr
                        ? "Canlı Ders & Mentor Yetkisi"
                        : "Live Hosting & Mentor Access"}
                    </p>
                  </div>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Case 2: Logged in, but insufficient role permission
  if (!allowedRoles.includes(currentUser.role)) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12">
        <div className="rounded-3xl border border-rose-200 bg-white p-8 shadow-sm">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
            <ShieldAlert className="h-7 w-7" />
          </div>
          <h1 className="mt-5 text-center text-2xl font-extrabold text-slate-900">
            {tr
              ? "Bu Alan Yalnızca Mentor Yetkisine Açıktır"
              : "Mentor-Only Restricted Area"}
          </h1>
          <p className="mt-2 text-center text-sm leading-relaxed text-slate-600">
            {tr
              ? `Şu anda Öğrenci hesabı (${currentUser.display_name}) ile oturum açtınız. Mentor eşleştirme, canlı ders başlatma ve kohort analitiği yalnızca üniversiteli Mentor hesaplarına açıktır.`
              : `You are currently signed in as Student (${currentUser.display_name}). Tutor matching, live lesson hosting, and cohort analytics are restricted to verified university Mentors.`}
          </p>

          <div className="mt-5 flex items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-900">
            <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-700" />
            {tr
              ? "Rol Bazlı Erişim Kontrolü (RBAC) aktif — öğrenci gizliliği ve sınıf düzeni korunuyor."
              : "Role-Based Access Control (RBAC) active — protecting student privacy and classroom order."}
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/dashboard"
              className="rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-bold text-white hover:bg-teal-800"
            >
              {tr ? "Öğrenci Panelime Dön" : "Return to My Student Dashboard"}
            </Link>
            <button
              type="button"
              onClick={() => router.push("/login")}
              className="rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              {tr ? "Mentor Hesabıyla Giriş Yap" : "Switch to Mentor Account"}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
