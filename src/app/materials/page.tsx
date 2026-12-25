"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Eye,
  FileText,
  Lightbulb,
  Printer,
  Sparkles,
} from "lucide-react";
import { useAppContext } from "@/components/AppProvider";
import { MathText } from "@/components/MathText";
import { LEARNING_SHEETS } from "@/data/learningSheets";
import { DIFFICULTY_LABELS, t } from "@/lib/i18n";
import { dbStore } from "@/lib/store";

function TopicVisualDiagram({
  topicId,
}: {
  topicId: "polynomials" | "functions" | "quadratics";
}) {
  if (topicId === "functions") {
    return (
      <svg
        viewBox="0 0 400 170"
        className="w-full max-w-md rounded-xl border border-teal-200 bg-white p-2 shadow-2xs"
      >
        <defs>
          <pattern id="fnGrid" width="16" height="16" patternUnits="userSpaceOnUse">
            <path d="M 16 0 L 0 0 0 16" fill="none" stroke="#f1f5f9" strokeWidth="1" />
          </pattern>
        </defs>
        <rect width="400" height="170" rx="8" fill="url(#fnGrid)" />
        <rect x="26" y="30" width="96" height="114" rx="48" fill="#f0fdfa" stroke="#0f766e" strokeWidth="2" />
        <rect x="278" y="30" width="96" height="114" rx="48" fill="#fffbeb" stroke="#d97706" strokeWidth="2" />
        <text x="74" y="20" textAnchor="middle" fontSize="11" fontWeight="700" fill="#0f766e">
          Tanım Kümesi (A)
        </text>
        <text x="326" y="20" textAnchor="middle" fontSize="11" fontWeight="700" fill="#b45309">
          Görüntü Kümesi (B)
        </text>
        <circle cx="74" cy="64" r="4.5" fill="#0f172a" />
        <text x="54" y="68" fontSize="12" fontWeight="700" fill="#0f172a">a</text>
        <circle cx="326" cy="64" r="4.5" fill="#0f172a" />
        <text x="339" y="68" fontSize="12" fontWeight="700" fill="#0f172a">b</text>
        <circle cx="74" cy="112" r="4" fill="#64748b" />
        <text x="52" y="116" fontSize="11" fill="#475569">x</text>
        <circle cx="326" cy="112" r="4" fill="#64748b" />
        <text x="338" y="116" fontSize="11" fill="#475569">f(x)</text>
        <path d="M 86 58 Q 200 18 314 58" fill="none" stroke="#0f766e" strokeWidth="2.2" />
        <polygon points="316,58 306,52 308,63" fill="#0f766e" />
        <rect x="160" y="22" width="80" height="20" rx="10" fill="#f0fdfa" stroke="#99f6e4" />
        <text x="200" y="36" textAnchor="middle" fontSize="11" fontWeight="700" fill="#0f766e">
          f(a) = b
        </text>
        <path d="M 314 118 Q 200 156 86 118" fill="none" stroke="#d97706" strokeWidth="2.2" strokeDasharray="5 3" />
        <polygon points="84,118 94,112 92,123" fill="#d97706" />
        <rect x="155" y="138" width="90" height="20" rx="10" fill="#fffbeb" stroke="#fde68a" />
        <text x="200" y="152" textAnchor="middle" fontSize="11" fontWeight="700" fill="#b45309">
          f⁻¹(b) = a
        </text>
      </svg>
    );
  }
  if (topicId === "polynomials") {
    return (
      <svg
        viewBox="0 0 400 170"
        className="w-full max-w-md rounded-xl border border-teal-200 bg-white p-2 shadow-2xs"
      >
        <rect x="16" y="26" width="96" height="46" rx="10" fill="#f0fdfa" stroke="#0f766e" strokeWidth="2" />
        <text x="64" y="54" textAnchor="middle" fontSize="14" fontWeight="700" fill="#0f766e">
          P(x)
        </text>
        <text x="126" y="55" fontSize="17" fontWeight="700" fill="#0f172a">=</text>
        <rect x="146" y="26" width="120" height="46" rx="10" fill="#f8fafc" stroke="#334155" strokeWidth="2" />
        <text x="206" y="54" textAnchor="middle" fontSize="13" fontWeight="700" fill="#0f172a">
          B(x) · Q(x)
        </text>
        <text x="278" y="55" fontSize="17" fontWeight="700" fill="#0f172a">+</text>
        <rect x="296" y="26" width="88" height="46" rx="10" fill="#fffbeb" stroke="#d97706" strokeWidth="2" />
        <text x="340" y="54" textAnchor="middle" fontSize="13" fontWeight="700" fill="#b45309">
          K(x)
        </text>
        <line x1="20" y1="92" x2="380" y2="92" stroke="#e2e8f0" strokeDasharray="5 4" />
        <text x="200" y="116" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="#334155">
          Kural: der(K) &lt; der(B) • B(kök) = 0 ⇒ P(kök) = K(kök)
        </text>
        <rect x="38" y="128" width="324" height="26" rx="8" fill="#f0fdfa" stroke="#99f6e4" />
        <text x="200" y="145" textAnchor="middle" fontSize="11" fontWeight="600" fill="#0f766e">
          Hint-First Stratejisi: Önce B(x) çarpanlarına ayrılır, Q(x) sıfırlanır!
        </text>
      </svg>
    );
  }
  return (
    <svg
      viewBox="0 0 400 170"
      className="w-full max-w-md rounded-xl border border-teal-200 bg-white p-2 shadow-2xs"
    >
      <defs>
        <pattern id="paraGrid" width="18" height="18" patternUnits="userSpaceOnUse">
          <path d="M 18 0 L 0 0 0 18" fill="none" stroke="#f1f5f9" strokeWidth="1" />
        </pattern>
      </defs>
      <rect width="400" height="170" rx="8" fill="url(#paraGrid)" />
      {/* Axes */}
      <line x1="24" y1="112" x2="376" y2="112" stroke="#475569" strokeWidth="1.6" />
      <line x1="126" y1="14" x2="126" y2="158" stroke="#475569" strokeWidth="1.6" />
      <text x="368" y="106" fontSize="11" fontWeight="700" fill="#334155">x</text>
      <text x="132" y="24" fontSize="11" fontWeight="700" fill="#334155">y</text>
      {/* Symmetry Axis x = r */}
      <line x1="226" y1="18" x2="226" y2="156" stroke="#d97706" strokeWidth="1.5" strokeDasharray="5 4" />
      <text x="232" y="28" fontSize="10.5" fontWeight="700" fill="#b45309">
        Simetri Ekseni x = r
      </text>
      {/* Parabola curve */}
      <path d="M 132 22 Q 226 240 320 22" fill="none" stroke="#0f766e" strokeWidth="2.8" />
      {/* Roots x1, x2 */}
      <circle cx="170" cy="112" r="4.5" fill="#be123c" />
      <text x="155" y="128" fontSize="11" fontWeight="700" fill="#be123c">x₁</text>
      <circle cx="282" cy="112" r="4.5" fill="#be123c" />
      <text x="288" y="128" fontSize="11" fontWeight="700" fill="#be123c">x₂</text>
      {/* Vertex T(r, k) */}
      <circle cx="226" cy="131" r="5" fill="#0f766e" />
      <rect x="234" y="132" width="66" height="19" rx="6" fill="#f0fdfa" stroke="#0f766e" />
      <text x="267" y="145" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#0f766e">
        T(r, k)
      </text>
      {/* Formula badge */}
      <rect x="18" y="18" width="98" height="44" rx="8" fill="#ffffff" stroke="#cbd5e1" />
      <text x="67" y="36" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#0f172a">
        y = ax² + bx + c
      </text>
      <text x="67" y="52" textAnchor="middle" fontSize="10" fontWeight="600" fill="#0f766e">
        a &gt; 0 • Δ &gt; 0
      </text>
    </svg>
  );
}

export default function MaterialsPage() {
  const { lang, currentUser, refreshUser } = useAppContext();
  const [activeSheetId, setActiveSheetId] = useState<
    "functions" | "quadratics" | "polynomials"
  >("functions");
  const [revealMap, setRevealMap] = useState<Record<string, number>>({});
  const [revealAllForPrint, setRevealAllForPrint] = useState(false);

  const sheet =
    LEARNING_SHEETS.find((s) => s.id === activeSheetId) ?? LEARNING_SHEETS[0];

  const isCompleted = Boolean(
    currentUser?.completed_sheets.includes(sheet.id)
  );

  const handleToggleSheetDone = () => {
    if (!currentUser) return;
    dbStore.toggleCompletedSheet(currentUser.id, sheet.id);
    refreshUser();
  };

  const getStep = (problemId: string) =>
    revealAllForPrint ? 3 : revealMap[problemId] ?? 0;

  const advanceStep = (problemId: string, nextStep: number) => {
    setRevealMap((prev) => ({
      ...prev,
      [problemId]: prev[problemId] === nextStep ? nextStep - 1 : nextStep,
    }));
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="no-print flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="flex items-center gap-1.5 text-xs font-semibold text-teal-800">
            <BookOpen className="h-3.5 w-3.5" />
            <span>
              {t(
                lang,
                "Week 5 Güncellenmiş Baskı • Fonksiyonlar, Parabol ve Polinomlar PDF Föyleri",
                "Week 5 Updated Edition • Functions, Parabola & Polynomials PDF Sheets"
              )}
            </span>
          </div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
            {t(lang, "Hint-First YKS Çalışma Föyleri (PDF)", "Hint-First YKS Learning Sheets (PDF)")}
          </h1>
          <p className="text-xs text-slate-600">
            {t(
              lang,
              "Düzeltilmiş LaTeX tipografisi, vektörel grafik diyagramları ve sık yapılan hata kutularıyla tek tıkla A4 PDF çıktısına hazır.",
              "Refined LaTeX spacing, vector math diagrams, and common-pitfall boxes—ready for crisp A4 PDF export."
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/guide"
            className="inline-flex items-center gap-1.5 rounded-xl border border-teal-300 bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-900 hover:bg-teal-100"
          >
            <FileText className="h-3.5 w-3.5" />
            {t(lang, "1 Sayfalık Quick-Start", "1-Page Quick-Start")}
          </Link>
          <button
            type="button"
            onClick={() => setRevealAllForPrint((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Eye className="h-3.5 w-3.5" />
            {revealAllForPrint
              ? t(lang, "Etkileşimli İpucu Modu", "Interactive Hint Mode")
              : t(lang, "Tüm Çözümleri Aç", "Reveal All Solutions")}
          </button>
          <button
            type="button"
            onClick={() => {
              setRevealAllForPrint(true);
              setTimeout(() => window.print(), 180);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-slate-800 shadow-xs"
          >
            <Printer className="h-3.5 w-3.5" />
            {t(lang, "A4 PDF / Yazdır", "Print / Save PDF")}
          </button>
        </div>
      </div>

      {/* Topic Selector Tabs */}
      <div className="no-print flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2">
          {LEARNING_SHEETS.map((s) => {
            const done = Boolean(currentUser?.completed_sheets.includes(s.id));
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => setActiveSheetId(s.id)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-4 py-2 text-xs font-bold transition-colors ${
                  activeSheetId === s.id
                    ? "border-teal-700 bg-teal-700 text-white shadow-xs"
                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                {done && (
                  <CheckCircle2
                    className={`h-3.5 w-3.5 ${
                      activeSheetId === s.id ? "text-emerald-200" : "text-emerald-600"
                    }`}
                  />
                )}
                #{s.priorityRank}{" "}
                {lang === "tr" ? s.titleTr.split(" —")[0] : s.titleEn.split(" —")[0]}
              </button>
            );
          })}
        </div>

        {currentUser && (
          <button
            type="button"
            onClick={handleToggleSheetDone}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition-colors ${
              isCompleted
                ? "border-emerald-300 bg-emerald-50 text-emerald-900 hover:bg-emerald-100"
                : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            <CheckCircle2
              className={`h-4 w-4 ${
                isCompleted ? "text-emerald-600" : "text-slate-400"
              }`}
            />
            {isCompleted
              ? t(lang, "Tamamlandı (Profiline Kayıtlı)", "Completed (Saved)")
              : t(lang, "Bu Föyü Tamamladım", "Mark Sheet Completed")}
          </button>
        )}
      </div>

      {/* Sheet Document Container */}
      <article className="wf-card rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-6">
        <header className="border-b border-slate-200 pb-5 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
              <span className="rounded-full bg-teal-700 px-2.5 py-0.5 text-white">
                Köprü Ağı • YKS PDF Föyü
              </span>
              <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-amber-900 border border-amber-200">
                Hint-First Guided-Step Edition
              </span>
            </div>
            <h2 className="text-xl font-bold tracking-tight text-slate-900">
              {lang === "tr" ? sheet.titleTr : sheet.titleEn}
            </h2>
            <p className="text-xs leading-relaxed text-slate-600">
              {lang === "tr" ? sheet.subtitleTr : sheet.subtitleEn}
            </p>
          </div>
          <TopicVisualDiagram topicId={sheet.id} />
        </header>

        {/* Key Visual Formula Cards */}
        <section className="space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wide text-slate-700 flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5 text-teal-700" />
            {t(lang, "Temel Kavram ve Formül Özeti", "Core Formula & Concept Cheat-Sheet")}
          </h3>
          <div className="grid gap-3 md:grid-cols-3">
            {sheet.keyFormulas.map((f) => (
              <div
                key={f.nameEn}
                className="print-break-avoid rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2.5"
              >
                <div className="text-xs font-bold text-slate-900">
                  {lang === "tr" ? f.nameTr : f.nameEn}
                </div>
                <div className="overflow-x-auto rounded-lg bg-white px-3 py-2.5 text-center text-sm border border-slate-200">
                  <MathText text={f.latex} />
                </div>
                <p className="text-[11px] text-slate-600">
                  <MathText text={lang === "tr" ? f.noteTr : f.noteEn} />
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Common Pitfalls Box */}
        <section className="print-break-avoid rounded-xl border border-amber-200 bg-amber-50/50 p-4 space-y-2">
          <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-amber-950">
            <AlertCircle className="h-4 w-4 text-amber-700" />
            {t(lang, "YKS'de Sık Yapılan Hatalar (Dikkat!)", "Common YKS Pitfalls (Watch Out!)")}
          </h3>
          <ul className="space-y-1.5 text-xs text-amber-950">
            {(lang === "tr" ? sheet.pitfallsTr : sheet.pitfallsEn).map((tip) => (
              <li key={tip} className="flex items-start gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-600" />
                <MathText text={tip} />
              </li>
            ))}
          </ul>
        </section>

        {/* Tiered Hint-First Practice Problems */}
        <section className="space-y-4">
          <h3 className="text-xs font-bold uppercase tracking-wide text-slate-700 flex items-center gap-1.5">
            <Lightbulb className="h-3.5 w-3.5 text-amber-600" />
            {t(
              lang,
              "Kademeli YKS Soru Çözümü (Hint-First: Önce İpucu, Sonra Çözüm)",
              "Tiered YKS Practice (Hint-First: Progressive Hints Before Full Solution)"
            )}
          </h3>

          {sheet.problems.map((prob) => {
            const step = getStep(prob.id);
            return (
              <div
                key={prob.id}
                className="print-break-avoid rounded-xl border border-slate-200 bg-white p-5 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-sm font-bold text-slate-900">
                    {lang === "tr" ? prob.titleTr : prob.titleEn}
                  </h4>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                    {DIFFICULTY_LABELS[prob.tier][lang]}
                  </span>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-900">
                  <MathText text={lang === "tr" ? prob.promptTr : prob.promptEn} />
                </div>

                {/* Hint-First Progressive Controls */}
                <div className="no-print flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => advanceStep(prob.id, 1)}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                      step >= 1
                        ? "border-amber-400 bg-amber-50 text-amber-900"
                        : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    <Lightbulb className="h-3.5 w-3.5" />
                    {t(lang, "1. İpucu (Verilenleri Gör)", "Hint 1 (Identify Givens)")}
                    {step >= 1 ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                  </button>

                  <button
                    type="button"
                    onClick={() => advanceStep(prob.id, 2)}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                      step >= 2
                        ? "border-teal-500 bg-teal-50 text-teal-900"
                        : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    {t(lang, "2. İpucu (İlk Adım Stratejisi)", "Hint 2 (First-Step Strategy)")}
                    {step >= 2 ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                  </button>

                  <button
                    type="button"
                    onClick={() => advanceStep(prob.id, 3)}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                      step >= 3
                        ? "border-slate-900 bg-slate-900 text-white"
                        : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    {t(lang, "Adım Adım Tam Çözüm", "Full Step-by-Step Solution")}
                    {step >= 3 ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                  </button>
                </div>

                {/* Revealed Progressive Cards */}
                <div className="space-y-2.5">
                  {step >= 1 && (
                    <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-3.5 text-xs text-amber-950">
                      <strong className="block mb-1">
                        {t(lang, "İpucu 1 — Kavramsal Yönlendirme:", "Hint 1 — Conceptual Nudge:")}
                      </strong>
                      <MathText text={lang === "tr" ? prob.hint1Tr : prob.hint1En} />
                    </div>
                  )}
                  {step >= 2 && (
                    <div className="rounded-lg border border-teal-200 bg-teal-50/70 p-3.5 text-xs text-teal-950">
                      <strong className="block mb-1">
                        {t(lang, "İpucu 2 — Denklem Kurma Adımı:", "Hint 2 — Setup Step:")}
                      </strong>
                      <MathText text={lang === "tr" ? prob.hint2Tr : prob.hint2En} />
                    </div>
                  )}
                  {step >= 3 && (
                    <div className="rounded-lg border border-slate-300 bg-slate-50 p-4 text-xs text-slate-900">
                      <strong className="block mb-2 text-teal-800">
                        {t(lang, "Adım Adım Doğrulanmış Çözüm:", "Verified Step-by-Step Solution:")}
                      </strong>
                      <MathText text={lang === "tr" ? prob.solutionTr : prob.solutionEn} />
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </section>

        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3 text-[10px] text-slate-500">
          <span>Köprü Ağı (Bridge Network) • GLB300 Section 7 — Group 1 • %100 Ücretsiz YKS Föyü</span>
          <span>178kerem.github.io/bridge-network/materials</span>
        </footer>
      </article>
    </div>
  );
}
