"use client";

import React, { useMemo, useState } from "react";
import {
  Award,
  Building2,
  Clock,
  Info,
  Sparkles,
  Wallet,
} from "lucide-react";
import { useAppContext } from "./AppProvider";
import { t, TOPIC_LABELS } from "@/lib/i18n";
import { dbStore } from "@/lib/store";
import type { WalletTransaction } from "@/types";

interface RewardWalletProps {
  transactions: WalletTransaction[];
}

export function RewardWallet({ transactions }: RewardWalletProps) {
  const { lang, currentUser } = useAppContext();
  const [selectedTutor, setSelectedTutor] = useState<string>(
    currentUser?.role === "tutor" ? currentUser.display_name : "all"
  );

  const tutors = useMemo(() => {
    const dbTutors = dbStore
      .listAccounts()
      .filter((a) => a.role === "tutor")
      .map((a) => a.display_name);
    return Array.from(
      new Set([...dbTutors, ...transactions.map((tr) => tr.tutor_name)])
    );
  }, [transactions]);

  const visibleTx = useMemo(() => {
    if (selectedTutor === "all") return transactions;
    return transactions.filter((tr) => tr.tutor_name === selectedTutor);
  }, [transactions, selectedTutor]);

  const stats = useMemo(() => {
    return visibleTx.reduce(
      (acc, tr) => {
        acc.totalTry += tr.amount_try;
        acc.totalPoints += tr.points;
        acc.totalMinutes += tr.duration_mins;
        acc.sessions += 1;
        acc.byCategory[tr.sponsor_category] =
          (acc.byCategory[tr.sponsor_category] ?? 0) + tr.amount_try;
        return acc;
      },
      {
        totalTry: 0,
        totalPoints: 0,
        totalMinutes: 0,
        sessions: 0,
        byCategory: {
          foundation: 0,
          publisher: 0,
          stationery: 0,
        } as Record<string, number>,
      }
    );
  }, [visibleTx]);

  const categoryRows = [
    {
      key: "foundation",
      labelTr: "Eğitim Vakıfları Destek Fonu (Model)",
      labelEn: "Educational Foundation Grants (Modeled)",
      amount: stats.byCategory.foundation,
      barColor: "bg-teal-700",
    },
    {
      key: "publisher",
      labelTr: "Etik Yayınevi Sponsorluğu (Model)",
      labelEn: "Ethical Book Publisher Sponsors (Modeled)",
      amount: stats.byCategory.publisher,
      barColor: "bg-slate-800",
    },
    {
      key: "stationery",
      labelTr: "Kırtasiye Destek Havuzu (Model)",
      labelEn: "Stationery Brand Micro-Pool (Modeled)",
      amount: stats.byCategory.stationery,
      barColor: "bg-amber-600",
    },
  ];

  return (
    <div className="wf-card rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-5">
      {/* Scope Realism Banner (Addresses Instructor Feasibility Feedback) */}
      <div className="flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50/70 p-3.5 text-xs text-amber-950">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
        <div>
          <span className="font-bold">
            {t(
              lang,
              "8 Haftalık Pilot Gerçekçilik Ayrımı (Faz 1 Gönüllü • Faz 2 Sürdürülebilirlik Prototipi):",
              "Realistic 8-Week Scope Separation (Phase 1 Volunteer Pilot • Phase 2 Sustainability Prototype):"
            )}
          </span>{" "}
          {t(
            lang,
            "8 haftalık pilot dönemde 5 üniversiteli mentor %100 gönüllü olarak çalışır ve SDG 4.4 gönüllülük saatleri/sertifikası kazanır. Aşağıdaki Vakıf/Sponsor Teşvik Cüzdanı, pilot sonrası uzun vadeli sürdürülebilirlik için etkileşimli bir gelir modeli prototipidir.",
            "During the 8-week pilot, our 5 university tutors participate 100% voluntarily and earn verified SDG 4.4 volunteering hours. The monetary stipend column below models our post-pilot foundation/publisher sustainability concept."
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <span className="wf-only mb-1 rounded bg-slate-900 px-1.5 py-0.5 text-[10px] font-bold text-white">
            TUTOR IMPACT TRACKER (PHASE 1) &amp; SUSTAINABILITY WALLET PROTOTYPE (PHASE 2)
          </span>
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <Wallet className="h-4 w-4 text-teal-700" />
            {t(
              lang,
              "Mentor Gönüllülük Kaydı & Faz 2 Teşvik Cüzdanı Prototipi",
              "Tutor Volunteering Log & Phase 2 Reward Wallet Prototype"
            )}
          </h2>
        </div>

        <select
          value={selectedTutor}
          onChange={(e) => setSelectedTutor(e.target.value)}
          className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-800"
        >
          <option value="all">
            {t(lang, `Tüm Mentorlar (${tutors.length} Kişi)`, `All Mentors (${tutors.length})`)}
          </option>
          {tutors.map((tutor) => (
            <option key={tutor} value={tutor}>
              {tutor}
            </option>
          ))}
        </select>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-teal-200 bg-teal-50/60 p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-teal-900">
            <span>{t(lang, "Faz 1: Mentorluk Süresi", "Phase 1: Mentoring Hours")}</span>
            <Clock className="h-4 w-4 text-teal-700" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">
            {(stats.totalMinutes / 60).toFixed(1)} {t(lang, "saat", "hrs")}
          </div>
          <div className="mt-1 text-[11px] text-teal-800">
            {stats.totalMinutes} {t(lang, "dk doğrulanmış gönüllülük", "min verified volunteering")}
          </div>
        </div>

        <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-emerald-900">
            <span>{t(lang, "Faz 1: SDG 4.4 Puanı", "Phase 1: SDG 4.4 Points")}</span>
            <Award className="h-4 w-4 text-emerald-700" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">
            {stats.totalPoints} pts
          </div>
          <div className="mt-1 text-[11px] text-emerald-800">
            {t(lang, "Gönüllülük Sertifikası Hedefi: 500", "Certificate Milestone: 500 pts")}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
            <span>{t(lang, "Tamamlanan Oturum", "Completed Sessions")}</span>
            <Building2 className="h-4 w-4 text-slate-500" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">{stats.sessions}</div>
          <div className="mt-1 text-[11px] text-slate-500">
            {t(lang, "45 dk • maks. 12 öğrenci (1:12)", "45 min • max 12 students (1:12)")}
          </div>
        </div>

        <div className="rounded-xl border border-dashed border-amber-400 bg-amber-50/50 p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-amber-900">
            <span>{t(lang, "Faz 2 Simülasyon Bakiyesi", "Phase 2 Modeled Stipend")}</span>
            <Sparkles className="h-4 w-4 text-amber-700" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">
            ₺{stats.totalTry.toLocaleString("tr-TR")}
          </div>
          <div className="mt-1 text-[11px] text-amber-800">
            {t(lang, "Pilot sonrası vakıf modeli (Öğrenci: ₺0)", "Post-pilot grant model (Student: ₺0)")}
          </div>
        </div>
      </div>

      {/* Breakdown & Ledger */}
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wide text-slate-800">
            {t(lang, "Faz 2 Sürdürülebilirlik Kaynak Dağılımı (Simülasyon)", "Phase 2 Sustainability Funding Mix (Simulated)")}
          </h3>
          <div className="space-y-3">
            {categoryRows.map((row) => {
              const pct =
                stats.totalTry > 0
                  ? Math.round((row.amount / stats.totalTry) * 100)
                  : 0;
              return (
                <div key={row.key} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700">
                      {lang === "tr" ? row.labelTr : row.labelEn}
                    </span>
                    <span className="font-mono font-bold text-slate-900">
                      ₺{row.amount} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
                    <div
                      className={`h-full rounded-full ${row.barColor}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-7 overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                <th className="px-3 py-2">{t(lang, "Mentor", "Tutor")}</th>
                <th className="px-3 py-2">{t(lang, "Oturum & Konu", "Session & Topic")}</th>
                <th className="px-3 py-2">{t(lang, "Faz 2 Model Kaynağı", "Phase 2 Model Source")}</th>
                <th className="px-3 py-2 text-right">{t(lang, "Puan / Model", "Pts / Model")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visibleTx.map((tr) => (
                <tr key={tr.id} className="hover:bg-slate-50">
                  <td className="px-3 py-2.5 font-semibold text-slate-900">
                    {tr.tutor_name}
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="font-medium text-slate-800">{tr.session_title}</div>
                    <div className="text-[11px] text-slate-500">
                      {TOPIC_LABELS[tr.topic]?.[lang]} • {tr.duration_mins} dk • {tr.student_count}{" "}
                      {t(lang, "anonim öğrenci", "anon students")}
                    </div>
                  </td>
                  <td className="px-3 py-2.5 text-[11px] text-slate-600">
                    {tr.sponsor_name}
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    <div className="font-mono font-bold text-teal-800">
                      +{tr.points} pts
                    </div>
                    <div className="text-[10px] text-amber-800">~₺{tr.amount_try} sim.</div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
