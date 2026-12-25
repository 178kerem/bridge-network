"use client";

import React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Lock,
  LogIn,
  ShieldAlert,
  ShieldCheck,
  UserPlus,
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
  const { currentUser, authReady, lang } = useAppContext();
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

    return (
      <div className="mx-auto max-w-xl px-4 py-12">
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
              ? "Her öğrenci (STD-XX) ve her üniversiteli mentor yalnızca kendi hesabıyla ve rol yetkisiyle erişim sağlar. Yeni öğrenci kayıtları gerçek e-posta veli onayı gerektirir."
              : "Every student (STD-XX) and university mentor accesses their personal database with role-based permissions."}
          </p>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/login"
              className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-5 py-3 text-sm font-bold text-white shadow-sm hover:bg-teal-800"
            >
              <LogIn className="h-4 w-4" />
              {tr ? "Giriş Yap" : "Sign In"}
            </Link>
            {allowsStudent && (
              <Link
                href="/login?tab=student"
                className="inline-flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-5 py-3 text-sm font-bold text-emerald-900 hover:bg-emerald-100"
              >
                <UserPlus className="h-4 w-4" />
                {tr ? "Veli Onaylı Öğrenci Kaydı" : "Guardian-Verified Sign Up"}
              </Link>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Case 2: Logged in, but insufficient role permission
  if (!allowedRoles.includes(currentUser.role)) {
    const isStudentOnlyPage =
      allowedRoles.length === 1 && allowedRoles[0] === "student";

    return (
      <div className="mx-auto max-w-2xl px-4 py-12">
        <div className="rounded-3xl border border-amber-200 bg-white p-8 shadow-sm">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-50 text-amber-700">
            <ShieldAlert className="h-7 w-7" />
          </div>
          <h1 className="mt-5 text-center text-2xl font-extrabold text-slate-900">
            {isStudentOnlyPage
              ? tr
                ? "Bu Alan Yalnızca Öğrenciler İçindir"
                : "Student-Only Assessment Area"
              : tr
              ? "Bu Alan Yalnızca Mentor Yetkisine Açıktır"
              : "Mentor-Only Restricted Area"}
          </h1>
          <p className="mt-2 text-center text-sm leading-relaxed text-slate-600">
            {isStudentOnlyPage
              ? tr
                ? `Şu anda Mentor hesabı (${currentUser.display_name}) ile oturum açtınız. Dijital veli izni, 15 soruluk Pre/Post-Test ve öğrenci memnuniyet anketi yalnızca lise öğrencileri (STD-XX) tarafından doldurulur. Tüm öğrencilerin anonim test, katılım ve SUS sonuçlarını Anket & Etki panelinden inceleyebilirsiniz.`
                : `You are currently signed in as Mentor (${currentUser.display_name}). Parental consent, 15-question Pre/Post-Tests, and student satisfaction surveys are completed by high school students (STD-XX) only. Review all anonymized cohort results in the Survey & Impact dashboard.`
              : tr
              ? `Şu anda Öğrenci hesabı (${currentUser.display_name}) ile oturum açtınız. Mentor eşleştirme, canlı ders başlatma ve kohort analitiği yalnızca üniversiteli Mentor hesaplarına açıktır.`
              : `You are currently signed in as Student (${currentUser.display_name}). Tutor matching, live lesson hosting, and cohort analytics are restricted to verified university Mentors.`}
          </p>

          <div className="mt-5 flex items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-900">
            <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-700" />
            {tr
              ? "Rol Bazlı Erişim Kontrolü (RBAC) aktif — her rol yalnızca kendi araçlarını görür."
              : "Role-Based Access Control (RBAC) active — each role accesses its dedicated tools."}
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            {isStudentOnlyPage ? (
              <>
                <Link
                  href="/analytics"
                  className="rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-bold text-white hover:bg-teal-800"
                >
                  {tr ? "Anket & Etki Sonuçlarına Git" : "Open Survey & Impact"}
                </Link>
                <Link
                  href="/tutor"
                  className="rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  {tr ? "Mentor Panosuna Dön" : "Return to Tutor Hub"}
                </Link>
              </>
            ) : (
              <>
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
              </>
            )}
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
