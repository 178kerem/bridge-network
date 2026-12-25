"use client";

import React from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  GraduationCap,
  Lightbulb,
  Lock,
  PenTool,
  Printer,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import { useAppContext } from "@/components/AppProvider";
import { t } from "@/lib/i18n";

export default function QuickStartGuidePage() {
  const { lang } = useAppContext();

  const studentSteps = [
    {
      num: "1",
      titleTr: "Anonim Veli Onayı & STD Kodu Al",
      titleEn: "Complete Anonymous Parental Consent",
      descTr:
        "İzin, Test & SUS ekranından veli onay kodunu gir. Gerçek ad-soyad istenmez; sistem sana STD-XX anonim kodu verir.",
      descEn:
        "Enter the guardian approval phrase on the Consent page. Zero real names stored; you receive an anonymous STD-XX code.",
      href: "/assessment",
    },
    {
      num: "2",
      titleTr: "15 Soruluk Başlangıç Pre-Testini Çöz",
      titleEn: "Take the 15-Question Math Pre-Test",
      descTr:
        "Fonksiyonlar, Polinomlar ve Parabol/2. Dereceden Denklemler konularında başlangıç düzeyini ölç (~15 dk).",
      descEn:
        "Establish your baseline across Functions, Polynomials, and Parabolas/Quadratics (~15 min).",
      href: "/assessment",
    },
    {
      num: "3",
      titleTr: "Fotoğraf + Takılma Teşhisiyle Soru Yükle",
      titleEn: "Upload Question + Stuck-Point Tag",
      descTr:
        "Öğrenci Panelinden sorunun fotoğrafını ekle, konuyu ve nerede takıldığını (Kavram / Formül / İşlem / Grafik) işaretle.",
      descEn:
        "Upload your question photo on Student Hub, select topic, and tag why you got stuck (Concept / Formula / Algebra / Graph).",
      href: "/dashboard",
    },
    {
      num: "4",
      titleTr: "Reklamsız Canlı Odaya Katıl & Not Al",
      titleEn: "Join Ad-Free Live Room & Save Notes",
      descTr:
        "Mentorun gönderdiği davet linkine tıkla, kamera kapalı anonim sesli derste Hint-First ipuçlarıyla çöz ve tahtayı PNG indir.",
      descEn:
        "Open your tutor's invite link, join the camera-off voice lesson, solve via Hint-First, and export PNG board notes.",
      href: "/room",
    },
  ];

  const tutorSteps = [
    {
      num: "1",
      titleTr: "Kanban Panosundan Soru Üstlen",
      titleEn: "Claim a Question on the Kanban Board",
      descTr:
        "Mentor Panosunda 'Bekliyor' sütunundaki sorunun takılma teşhisini oku ve 'Soruyu Üstlen' ile eşleş.",
      descEn:
        "Review the student's stuck-point tag in Queue on the Tutor Board and click 'Claim Question'.",
      href: "/tutor",
    },
    {
      num: "2",
      titleTr: "Soruya Özel Tahtada Canlı Oda Başlat",
      titleEn: "Start Live Room on Question's Board",
      descTr:
        "'Tahtaya Gir' de, 'Canlı Ders Başlat (Mentor)' ile KOPRU-XXXX oda kodunu aç ve davet linkini veya bildirimini gruba (1 Mentor : maks. 12 Öğrenci) ilet.",
      descEn:
        "Open the question's dedicated board, start a KOPRU-XXXX live room, and share the invite link or notification (1 Tutor : max 12 Students).",
      href: "/room",
    },
    {
      num: "3",
      titleTr: "Hint-First + Grafik Çiziciyle Yönet",
      titleEn: "Guide with Hint-First & Graph Plotter",
      descTr:
        "Cevabı doğrudan verme! 4 adımlı Hint-First listesini izle, parabol/doğru grafiği çiz, sürüklenebilir LaTeX denklemleri ekle.",
      descEn:
        "Follow the 4-step Hint-First checklist, plot live curves (y = ax²+bx+c), and pin draggable LaTeX equations.",
      href: "/room",
    },
    {
      num: "4",
      titleTr: "Oturumu Kaydet & Föy Öner",
      titleEn: "Log Session & Assign PDF Practice Sheet",
      descTr:
        "'Oturumu Tamamla & Kaydet' ile gönüllülük saatini işle; öğrenciye ilgili Hint-First PDF föyünü ve Week 8 SUS formunu paylaş.",
      descEn:
        "Click 'Complete Session' to log volunteering hours and share the matching Hint-First PDF sheet & SUS survey.",
      href: "/materials",
    },
  ];

  return (
    <div className="space-y-5">
      {/* Top Action Bar (Hidden in Print) */}
      <div className="no-print flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="flex items-center gap-1.5 text-xs font-semibold text-teal-800">
            <FileText className="h-3.5 w-3.5" />
            <span>
              {t(
                lang,
                "Week 5 Yeni Materyal • Tek Sayfa A4 Kullanım Kılavuzu",
                "Week 5 Deliverable • Single-Page A4 Onboarding Guide"
              )}
            </span>
          </div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
            {t(lang, "1 Sayfalık Quick-Start Rehberi", "1-Page Quick-Start Guide")}
          </h1>
          <p className="text-xs text-slate-600">
            {t(
              lang,
              "Lise öğrencileri ve üniversiteli mentorlar için tek A4 sayfaya sığacak şekilde tasarlanmış hızlı başlangıç ve güvenlik rehberi.",
              "Designed to fit cleanly on a single A4 PDF page for rapid onboarding of both high school students and university mentors."
            )}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            href="/materials"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <BookOpen className="h-3.5 w-3.5 text-teal-700" />
            {t(lang, "PDF Föylere Git", "Open PDF Sheets")}
          </Link>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800 shadow-xs"
          >
            <Printer className="h-3.5 w-3.5" />
            {t(lang, "1 Sayfa PDF / Yazdır", "Print 1-Page A4 PDF")}
          </button>
        </div>
      </div>

      {/* Printable Single-Page A4 Sheet */}
      <article className="print-one-page wf-card mx-auto max-w-4xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-5">
        {/* Editorial Banner Header */}
        <header className="rounded-xl bg-gradient-to-r from-slate-900 via-teal-900 to-emerald-900 p-5 text-white">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 font-bold text-white border border-white/25">
                KA
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase tracking-widest text-teal-200">
                  GLB300 • SDG 4 QUALITY EDUCATION • QUICK-START GUIDE
                </div>
                <h2 className="text-lg font-bold tracking-tight">
                  {t(
                    lang,
                    "Köprü Ağı (Bridge Network) — 3 Dakikada Hızlı Başlangıç",
                    "Bridge Network (Köprü Ağı) — 3-Minute Quick-Start"
                  )}
                </h2>
              </div>
            </div>
            <div className="rounded-lg bg-white/10 px-3 py-1.5 text-right text-[11px] border border-white/20">
              <div className="font-bold text-emerald-200">%100 Ücretsiz • Reklamsız</div>
              <div className="font-mono text-[10px] text-white/80">
                178kerem.github.io/bridge-network
              </div>
            </div>
          </div>
        </header>

        {/* Two-Column Role Guides */}
        <div className="grid gap-5 md:grid-cols-2">
          {/* Student Column */}
          <section className="rounded-xl border border-teal-200 bg-teal-50/35 p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-teal-200/70 pb-2">
              <h3 className="flex items-center gap-2 text-sm font-bold text-teal-950">
                <GraduationCap className="h-4 w-4 text-teal-700" />
                {t(lang, "Lise Öğrencisi İçin (4 Adım)", "For High School Students (4 Steps)")}
              </h3>
              <span className="rounded-full bg-teal-700 px-2 py-0.5 text-[10px] font-bold text-white">
                9–12 / YKS
              </span>
            </div>

            <div className="space-y-2.5">
              {studentSteps.map((step) => (
                <div
                  key={step.num}
                  className="print-break-avoid flex items-start gap-2.5 rounded-lg border border-teal-100 bg-white p-2.5"
                >
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-teal-700 font-mono text-xs font-bold text-white">
                    {step.num}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <h4 className="text-xs font-bold text-slate-900">
                        {lang === "tr" ? step.titleTr : step.titleEn}
                      </h4>
                      <Link
                        href={step.href}
                        className="no-print text-teal-700 hover:text-teal-900"
                      >
                        <ArrowRight className="h-3 w-3" />
                      </Link>
                    </div>
                    <p className="mt-0.5 text-[11px] leading-snug text-slate-600">
                      {lang === "tr" ? step.descTr : step.descEn}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Tutor Column */}
          <section className="rounded-xl border border-amber-200 bg-amber-50/35 p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-amber-200/70 pb-2">
              <h3 className="flex items-center gap-2 text-sm font-bold text-amber-950">
                <Users className="h-4 w-4 text-amber-700" />
                {t(lang, "Üniversiteli Mentor İçin (4 Adım)", "For University Tutors (4 Steps)")}
              </h3>
              <span className="rounded-full bg-amber-600 px-2 py-0.5 text-[10px] font-bold text-white">
                Hint-First
              </span>
            </div>

            <div className="space-y-2.5">
              {tutorSteps.map((step) => (
                <div
                  key={step.num}
                  className="print-break-avoid flex items-start gap-2.5 rounded-lg border border-amber-100 bg-white p-2.5"
                >
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-amber-600 font-mono text-xs font-bold text-white">
                    {step.num}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <h4 className="text-xs font-bold text-slate-900">
                        {lang === "tr" ? step.titleTr : step.titleEn}
                      </h4>
                      <Link
                        href={step.href}
                        className="no-print text-amber-700 hover:text-amber-900"
                      >
                        <ArrowRight className="h-3 w-3" />
                      </Link>
                    </div>
                    <p className="mt-0.5 text-[11px] leading-snug text-slate-600">
                      {lang === "tr" ? step.descTr : step.descEn}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Bottom Reference Row: Child Safety + Whiteboard Tips */}
        <div className="grid gap-4 md:grid-cols-2">
          <div className="print-break-avoid rounded-xl border border-emerald-200 bg-emerald-50/50 p-4 space-y-2">
            <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-emerald-950">
              <ShieldCheck className="h-4 w-4 text-emerald-700" />
              {t(lang, "Çocuk Güvenliği & Zero-PII Altın Kuralları", "Child Safety & Zero-PII Golden Rules")}
            </h3>
            <ul className="space-y-1 text-[11px] text-emerald-950">
              <li className="flex items-start gap-1.5">
                <Lock className="mt-0.5 h-3 w-3 shrink-0 text-emerald-700" />
                <span>
                  {t(
                    lang,
                    "Gerçek ad-soyad kullanılmaz; tüm sistemde yalnızca STD-XX ve CNS-2026-XXX kodları görünür.",
                    "Zero real names used; only STD-XX and CNS-2026-XXX anonymous codes appear."
                  )}
                </span>
              </li>
              <li className="flex items-start gap-1.5">
                <CheckCircle2 className="mt-0.5 h-3 w-3 shrink-0 text-emerald-700" />
                <span>
                  {t(
                    lang,
                    "Her canlı oda maks. 1 Mentor : 3 Öğrenci ile sınırlıdır; kamera varsayılan kapalı başlar.",
                    "Every live room is capped at 1 Tutor : 3 Students; cameras start muted by default."
                  )}
                </span>
              </li>
              <li className="flex items-start gap-1.5">
                <CheckCircle2 className="mt-0.5 h-3 w-3 shrink-0 text-emerald-700" />
                <span>
                  {t(
                    lang,
                    "Sohbet kutusundaki PII Guard telefon, e-posta ve @sosyalmedya paylaşımını otomatik engeller.",
                    "Built-in PII Guard automatically blocks phone numbers, emails, and @social handles in chat."
                  )}
                </span>
              </li>
            </ul>
          </div>

          <div className="print-break-avoid rounded-xl border border-slate-200 bg-slate-50/80 p-4 space-y-2">
            <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-800">
              <PenTool className="h-4 w-4 text-teal-700" />
              {t(lang, "Canlı Beyaz Tahta & Mobil İpuçları", "Live Whiteboard & Mobile Tips")}
            </h3>
            <ul className="space-y-1 text-[11px] text-slate-700">
              <li className="flex items-start gap-1.5">
                <Sparkles className="mt-0.5 h-3 w-3 shrink-0 text-teal-700" />
                <span>
                  {t(
                    lang,
                    "Geniş çalışma alanı için üstteki 'Odak' düğmesiyle yan panelleri kapatıp tam tahta çizebilirsin.",
                    "Use 'Focus' mode to collapse side panels for a full-width canvas; use tabs on mobile."
                  )}
                </span>
              </li>
              <li className="flex items-start gap-1.5">
                <Lightbulb className="mt-0.5 h-3 w-3 shrink-0 text-amber-600" />
                <span>
                  {t(
                    lang,
                    "Tahtaya eklenen LaTeX denklemleri sürükleyerek taşıyabilir, 'Düzenli Hizala' ile toplayabilirsin.",
                    "Drag pinned LaTeX cards anywhere on the board or click Auto-Align to stack them neatly."
                  )}
                </span>
              </li>
              <li className="flex items-start gap-1.5">
                <ClipboardCheck className="mt-0.5 h-3 w-3 shrink-0 text-teal-700" />
                <span>
                  {t(
                    lang,
                    "Oturum sonunda 'PNG' ile tahtayı ders notu olarak indir ve SUS memnuniyet formunu doldur.",
                    "Export board notes as PNG after class and complete the 1-minute SUS usability form."
                  )}
                </span>
              </li>
            </ul>
          </div>
        </div>

        {/* Footer */}
        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3 text-[10px] text-slate-500">
          <span>Köprü Ağı ("Bridge Network") • GLB300 Section 7 — Group 1 (Week 5 Edition)</span>
          <span>Zero-PII • Hint-First Pedagogy • 100% Free for High School Students</span>
        </footer>
      </article>
    </div>
  );
}
