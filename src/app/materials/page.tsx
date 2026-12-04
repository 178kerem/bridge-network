"use client";

import React, { useState } from "react";
import {
  BookOpen,
  ChevronDown,
  ChevronUp,
  Eye,
  Lightbulb,
  Printer,
  Sparkles,
} from "lucide-react";
import { useAppContext } from "@/components/AppProvider";
import { MathText } from "@/components/MathText";
import { LEARNING_SHEETS } from "@/data/learningSheets";
import { DIFFICULTY_LABELS, t } from "@/lib/i18n";

function TopicVisualDiagram({ topicId }: { topicId: "polynomials" | "functions" | "quadratics" }) {
  if (topicId === "functions") {
    return (
      <svg viewBox="0 0 380 150" className="w-full max-w-md rounded-lg border border-slate-200 bg-white p-2">
        <rect x="20" y="20" width="90" height="110" rx="45" fill="#f0fdfa" stroke="#0f766e" strokeWidth="2" />
        <rect x="270" y="20" width="90" height="110" rx="45" fill="#fffbeb" stroke="#d97706" strokeWidth="2" />
        <text x="65" y="15" textAnchor="middle" fontSize="11" fontWeight="700" fill="#0f766e">Domain (A)</text>
        <text x="315" y="15" textAnchor="middle" fontSize="11" fontWeight="700" fill="#b45309">Range (B)</text>
        <circle cx="65" cy="52" r="4" fill="#0f172a" />
        <text x="48" y="56" fontSize="11" fill="#0f172a">a</text>
        <circle cx="315" cy="52" r="4" fill="#0f172a" />
        <text x="328" y="56" fontSize="11" fill="#0f172a">b</text>
        <path d="M 75 48 Q 190 12 304 48" fill="none" stroke="#0f766e" strokeWidth="2" />
        <polygon points="306,48 296,43 298,53" fill="#0f766e" />
        <text x="190" y="26" textAnchor="middle" fontSize="12" fontWeight="700" fill="#0f766e">f(a) = b</text>
        <path d="M 304 102 Q 190 138 75 102" fill="none" stroke="#d97706" strokeWidth="2" strokeDasharray="5 3" />
        <polygon points="73,102 83,97 81,107" fill="#d97706" />
        <text x="190" y="138" textAnchor="middle" fontSize="12" fontWeight="700" fill="#b45309">f⁻¹(b) = a</text>
      </svg>
    );
  }
  if (topicId === "polynomials") {
    return (
      <svg viewBox="0 0 380 150" className="w-full max-w-md rounded-lg border border-slate-200 bg-white p-2">
        <rect x="18" y="26" width="96" height="44" rx="8" fill="#f0fdfa" stroke="#0f766e" strokeWidth="2" />
        <text x="66" y="53" textAnchor="middle" fontSize="14" fontWeight="700" fill="#0f766e">P(x)</text>
        <text x="128" y="53" fontSize="16" fontWeight="700" fill="#0f172a">=</text>
        <rect x="144" y="26" width="112" height="44" rx="8" fill="#f8fafc" stroke="#334155" strokeWidth="2" />
        <text x="200" y="53" textAnchor="middle" fontSize="13" fontWeight="700" fill="#0f172a">B(x) · Q(x)</text>
        <text x="270" y="53" fontSize="16" fontWeight="700" fill="#0f172a">+</text>
        <rect x="286" y="26" width="76" height="44" rx="8" fill="#fffbeb" stroke="#d97706" strokeWidth="2" />
        <text x="324" y="53" textAnchor="middle" fontSize="13" fontWeight="700" fill="#b45309">K(x)</text>
        <text x="190" y="106" textAnchor="middle" fontSize="11" fontWeight="600" fill="#475569">
          Rule: deg(K(x)) &lt; deg(B(x)) • If B(x) = 0 ⇒ P(root) = K(root)
        </text>
        <line x1="20" y1="84" x2="360" y2="84" stroke="#e2e8f0" strokeDasharray="4 4" />
        <text x="190" y="130" textAnchor="middle" fontSize="11" fill="#0f766e">
          Hint-First Strategy: Factor B(x) first to zero out Q(x)!
        </text>
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 380 150" className="w-full max-w-md rounded-lg border border-slate-200 bg-white p-2">
      <line x1="25" y1="110" x2="355" y2="110" stroke="#475569" strokeWidth="1.5" />
      <line x1="190" y1="15" x2="190" y2="140" stroke="#475569" strokeWidth="1.5" />
      <path d="M 95 25 Q 190 195 285 25" fill="none" stroke="#0f766e" strokeWidth="2.5" />
      <circle cx="136" cy="110" r="4" fill="#be123c" />
      <text x="120" y="128" fontSize="11" fontWeight="700" fill="#be123c">x₁</text>
      <circle cx="244" cy="110" r="4" fill="#be123c" />
      <text x="248" y="128" fontSize="11" fontWeight="700" fill="#be123c">x₂</text>
      <circle cx="190" cy="110" r="3" fill="#64748b" />
      <circle cx="190" cy="110" r="0" />
      <text x="275" y="42" fontSize="11" fontWeight="700" fill="#0f766e">f(x) = ax² + bx + c</text>
      <text x="25" y="34" fontSize="11" fill="#334155">Vertex r = -b / 2a</text>
      <text x="25" y="52" fontSize="11" fill="#b45309">Δ &gt; 0 ⇒ 2 Real Roots</text>
    </svg>
  );
}

export default function MaterialsPage() {
  const { lang } = useAppContext();
  const [activeSheetId, setActiveSheetId] = useState<"functions" | "polynomials" | "quadratics">("polynomials");
  // Map of problemId -> revealed step (0: none, 1: hint1, 2: hint2, 3: full solution)
  const [revealMap, setRevealMap] = useState<Record<string, number>>({});
  const [revealAllForPrint, setRevealAllForPrint] = useState(false);

  const sheet =
    LEARNING_SHEETS.find((s) => s.id === activeSheetId) ?? LEARNING_SHEETS[0];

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
                "Görselleştirilmiş & Hint-First Pedagojili YKS Çalışma Föyleri",
                "Visualized & Hint-First Pedagogical YKS Learning Sheets"
              )}
            </span>
          </div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
            {t(lang, "Güncellenmiş Ders Materyalleri (v1)", "Refined Learning Materials (v1)")}
          </h1>
          <p className="text-xs text-slate-600">
            {t(
              lang,
              "Mimarlık (düzen/görselleştirme) ve MBG (Hint-First doğrulama) iş birliğiyle güncellenen föyler. Adım adım ipuçlarını açabilir veya tek tıkla PDF olarak yazdırabilirsiniz.",
              "Refined jointly by Architecture (layout/diagrams) and MBG (Hint-First mathematical accuracy). Reveal progressive hints or print clean PDF sheets."
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setRevealAllForPrint((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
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
              setTimeout(() => window.print(), 150);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
          >
            <Printer className="h-3.5 w-3.5" />
            {t(lang, "PDF / Yazdır", "Print / Save PDF")}
          </button>
        </div>
      </div>

      {/* Topic Selector Tabs */}
      <div className="no-print flex flex-wrap gap-2">
        {LEARNING_SHEETS.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => setActiveSheetId(s.id)}
            className={`rounded-xl border px-4 py-2 text-xs font-bold transition-colors ${
              activeSheetId === s.id
                ? "border-teal-700 bg-teal-700 text-white"
                : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            #{s.priorityRank} {lang === "tr" ? s.titleTr.split(" —")[0] : s.titleEn.split(" —")[0]}
          </button>
        ))}
      </div>

      {/* Sheet Document Container */}
      <article className="wf-card rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-6">
        <header className="border-b border-slate-200 pb-4 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
              <span className="rounded bg-teal-50 px-2 py-0.5 text-teal-800 border border-teal-200">
                Köprü Ağı • GLB300 YKS Pilot
              </span>
              <span className="rounded bg-amber-50 px-2 py-0.5 text-amber-900 border border-amber-200">
                Hint-First Guided-Step Edition
              </span>
            </div>
            <h2 className="text-xl font-bold text-slate-900">
              {lang === "tr" ? sheet.titleTr : sheet.titleEn}
            </h2>
            <p className="text-xs text-slate-600">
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
                className="print-break-avoid rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2"
              >
                <div className="text-xs font-bold text-slate-900">
                  {lang === "tr" ? f.nameTr : f.nameEn}
                </div>
                <div className="rounded-lg bg-white px-2.5 py-2 text-center text-sm border border-slate-200">
                  <MathText text={f.latex} />
                </div>
                <p className="text-[11px] leading-relaxed text-slate-600">
                  <MathText text={lang === "tr" ? f.noteTr : f.noteEn} />
                </p>
              </div>
            ))}
          </div>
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

                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm leading-relaxed text-slate-900">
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
                    <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-3 text-xs text-amber-950">
                      <strong className="block mb-1">
                        {t(lang, "İpucu 1 — Kavramsal Yönlendirme:", "Hint 1 — Conceptual Nudge:")}
                      </strong>
                      <MathText text={lang === "tr" ? prob.hint1Tr : prob.hint1En} />
                    </div>
                  )}
                  {step >= 2 && (
                    <div className="rounded-lg border border-teal-200 bg-teal-50/70 p-3 text-xs text-teal-950">
                      <strong className="block mb-1">
                        {t(lang, "İpucu 2 — Denklem Kurma Adımı:", "Hint 2 — Setup Step:")}
                      </strong>
                      <MathText text={lang === "tr" ? prob.hint2Tr : prob.hint2En} />
                    </div>
                  )}
                  {step >= 3 && (
                    <div className="rounded-lg border border-slate-300 bg-slate-50 p-3.5 text-xs leading-relaxed text-slate-900">
                      <strong className="block mb-1.5 text-teal-800">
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
      </article>
    </div>
  );
}
