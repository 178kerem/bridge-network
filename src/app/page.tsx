"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Frame,
  LayoutDashboard,
  Lock,
  PenTool,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Users,
  Wallet,
} from "lucide-react";
import { useAppContext } from "@/components/AppProvider";
import { SystemFlowDiagram } from "@/components/SystemFlowDiagram";
import { t } from "@/lib/i18n";
import { dbStore, subscribeDatabase } from "@/lib/store";

const TEAM_MEMBERS = [
  {
    name: "Kerem Anıl Kol",
    deptTr: "Bilgisayar Mühendisliği",
    deptEn: "Computer Engineering",
    roleTr: "Sistem Mimarisi, İnteraktif Matematik Tahtası, Anonim Veri Yapısı & GitHub Canlı Yayın",
    roleEn: "System Architecture, Interactive Math Whiteboard, Anonymized Data Layer & Deployment",
  },
  {
    name: "Azra Helvacı",
    deptTr: "Mimarlık",
    deptEn: "Architecture",
    roleTr: "İhtiyaç Analizi, Bilgi Hiyerarşisi & Bilişsel Yükü Azaltan Öğrenme Arayüzü Tasarımı",
    roleEn: "Needs Analysis, Information Hierarchy & Low-Cognitive-Load Learning Environment Design",
  },
  {
    name: "Merve Yılmaz",
    deptTr: "Mimarlık",
    deptEn: "Architecture",
    roleTr: "Görsel Ergonomi, Koordinat/Grafik Görselleştirme Standartları & Hint-First Föy Tasarımı",
    roleEn: "Visual Ergonomics, Coordinate/Graph Visualization Standards & Hint-First Sheet Layout",
  },
  {
    name: "Ayça Gökmen",
    deptTr: "Moleküler Biyoloji ve Genetik",
    deptEn: "Molecular Biology and Genetics",
    roleTr: "Deneysel Tasarım (Pre/Post-Test Protokolü), YKS Soru Setleri & Week 8 İstatistik Analizi",
    roleEn: "Experimental Design (Pre/Post-Test Protocol), YKS Sets & Week 8 Statistical Analysis",
  },
  {
    name: "Şerife Sude Avanoğlu",
    deptTr: "Moleküler Biyoloji ve Genetik",
    deptEn: "Molecular Biology and Genetics",
    roleTr: "PISA/ERG Veri Okuryazarlığı, Çocuk Güvenliği / Anonim Veli Onay Akışı & Hint-First Doğrulama",
    roleEn: "PISA/ERG Data Literacy, Child Safety / Anonymous Consent Flow & Hint-First Review",
  },
];

const COMPARISON_ROWS = [
  {
    featureTr: "Öğrenci Maliyeti",
    featureEn: "Cost for High School Students",
    kunduz: "Ücretli Abonelik / Paid",
    eodev: "Freemium / Reklamlı",
    kopru: "%100 Ücretsiz / 100% Free",
  },
  {
    featureTr: "Çözüm Biçimi",
    featureEn: "Solution Format",
    kunduz: "Statik Fotoğraf Yanıtı",
    eodev: "Metin / Pasif Cevap",
    kopru: "Canlı Etkileşimli Beyaz Tahta + Grafik Çizici",
  },
  {
    featureTr: "Pedagojik Yaklaşım",
    featureEn: "Pedagogical Method",
    kunduz: "Doğrudan Çözüm",
    eodev: "Doğrudan Cevap",
    kopru: "Hint-First + Takılma Türü Teşhisi",
  },
  {
    featureTr: "Çocuk Güvenliği & Gizlilik",
    featureEn: "Child Safety & Privacy",
    kunduz: "Standart Hesap",
    eodev: "Açık Profil",
    kopru: "Tam Anonim Kod (STD-XX) + Gizli Veli Onayı",
  },
];

export default function HomePage() {
  const { lang, setWireframeMode } = useAppContext();
  const [kpi, setKpi] = useState({
    gainPoints: 20,
    attendanceRate: 83,
    avgSatisfaction: "4.8",
    questionCount: 6,
    consentCount: 6,
  });

  const refreshKpis = () => {
    const state = dbStore.getState();
    const pre = state.assessments.filter((a) => a.test_type === "pretest");
    const post = state.assessments.filter((a) => a.test_type === "posttest");
    const preAvg =
      pre.length > 0
        ? (pre.reduce((s, a) => s + a.total_score / a.total_questions, 0) / pre.length) * 100
        : 0;
    const postAvg =
      post.length > 0
        ? (post.reduce((s, a) => s + a.total_score / a.total_questions, 0) / post.length) * 100
        : 0;

    const totalSlots = state.attendance.length * 3;
    const attendedSlots = state.attendance.reduce(
      (sum, r) =>
        sum +
        (r.week5_attended ? 1 : 0) +
        (r.week6_attended ? 1 : 0) +
        (r.week7_attended ? 1 : 0),
      0
    );

    const avgSat =
      state.satisfaction.length > 0
        ? (
            state.satisfaction.reduce((s, r) => s + r.overall_rating, 0) /
            state.satisfaction.length
          ).toFixed(1)
        : "4.8";

    setKpi({
      gainPoints: Math.round(postAvg - preAvg),
      attendanceRate: totalSlots > 0 ? Math.round((attendedSlots / totalSlots) * 100) : 0,
      avgSatisfaction: avgSat,
      questionCount: state.questions.length,
      consentCount: state.parental_consents.length,
    });
  };

  useEffect(() => {
    refreshKpis();
    return subscribeDatabase(refreshKpis);
  }, []);

  const modules = [
    {
      num: "01",
      title: t(lang, "Öğrenci Paneli & Teşhisli Soru Hub'ı", "Student Dashboard & Diagnostic Hub"),
      desc: t(
        lang,
        "Anonim kod (STD-XX) ile soru yükleme, takılma türü seçimi ve öğrenme alanından ayrılmış bilgi hiyerarşisi.",
        "Anonymous (STD-XX) question upload, stuck-point diagnostic tagging, and clutter-free visual hierarchy."
      ),
      href: "/dashboard",
      wireframeHint: true,
      icon: LayoutDashboard,
    },
    {
      num: "02",
      title: t(lang, "Canlı Soru Çözüm Odası + Grafik Çizici", "Live Math Room + Graph Plotter"),
      desc: t(
        lang,
        "%100 reklamsız kareli/Kartezyen tahta, canlı parabol/fonksiyon grafik çizici, LaTeX denklemler ve Hint-First protokolü.",
        "100% ad-free Cartesian whiteboard with live parabola/function plotter, LaTeX equations, and Hint-First protocol."
      ),
      href: "/room",
      wireframeHint: true,
      icon: PenTool,
    },
    {
      num: "03",
      title: t(lang, "Mentor Panosu & Sürdürülebilirlik Modeli", "Tutor Board & Sustainability Model"),
      desc: t(
        lang,
        "Notion tarzı Kanban eşleştirme panosu + Faz 1 gönüllülük saatleri ve Faz 2 vakıf/sponsor teşvik prototipi.",
        "Notion-style Kanban board + Phase 1 volunteering tracker and clearly labeled Phase 2 sustainability prototype."
      ),
      href: "/tutor",
      wireframeHint: true,
      icon: Wallet,
    },
    {
      num: "04",
      title: t(lang, "Hint-First YKS Çalışma Föyleri", "Hint-First YKS Learning Sheets"),
      desc: t(
        lang,
        "Fonksiyonlar, Polinomlar ve 2. Dereceden Denklemler için SVG diyagramlı, kademeli ipuçlu ve PDF yazdırılabilir föyler.",
        "Visualized SVG diagrams, progressive hints, and PDF-printable sheets for the top 3 YKS topics."
      ),
      href: "/materials",
      wireframeHint: false,
      icon: BookOpen,
    },
    {
      num: "05",
      title: t(lang, "Week 2 Anketi & Week 8 Etki Analizi", "Week 2 Survey & Week 8 Impact"),
      desc: t(
        lang,
        "Konu önceliklendirme grafiği, Pre→Post (+15 puan hedefi), haftalık katılım (%75 hedefi) ve memnuniyet (4/5 hedefi) panosu.",
        "Topic prioritization chart plus live Pre→Post (+15pp), attendance (≥75%), and satisfaction (≥4/5) indicators."
      ),
      href: "/analytics",
      wireframeHint: false,
      icon: BarChart3,
    },
    {
      num: "06",
      title: t(lang, "Anonim Veli İzni, Pre/Post-Test & SUS", "Anonymous Consent, Pre/Post-Test & SUS"),
      desc: t(
        lang,
        "Öğrenci ve veli adı açık tutulmadan tek yönlü doğrulama koduyla veli izni, 15 soruluk Pre/Post-Test ve SUS anketi.",
        "Zero-PII parental consent code verification, auto-graded 15-Q Pre/Post-Tests, SUS survey, and CSV export."
      ),
      href: "/assessment",
      wireframeHint: false,
      icon: ClipboardCheck,
    },
  ];

  return (
    <div className="space-y-8">
      {/* Hero Section */}
      <section className="wf-card rounded-2xl border border-slate-200 bg-white p-6 shadow-sm md:p-8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
            <span className="rounded-full bg-teal-50 px-3 py-1 text-teal-800 border border-teal-200">
              GLB300 • Section 7 (Group 1)
            </span>
            <span className="rounded-full bg-amber-50 px-3 py-1 text-amber-800 border border-amber-200">
              SDG 4.1 &amp; SDG 4.4 • Quality Education
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-emerald-800 border border-emerald-200">
              <Lock className="h-3 w-3" />
              {t(lang, "KVKK • Öğrenci & Veli Adı Gizli", "Zero-PII • Anonymous Codes")}
            </span>
          </div>

          <button
            type="button"
            onClick={() => dbStore.resetDemoData()}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-100"
            title="Reset browser database to clean demo state"
          >
            <RotateCcw className="h-3 w-3" />
            {t(lang, "Demo Verisini Sıfırla", "Reset Demo DB")}
          </button>
        </div>

        <div className="mt-4 grid gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2 space-y-3">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 md:text-3xl">
              {t(
                lang,
                "Köprü Ağı: Ücretsiz Canlı Matematik Soru Çözüm ve Hint-First Akran Mentorluğu Platformu",
                "Bridge Network: Free Live Mathematics Question-Solving & Hint-First Peer-Tutoring Platform"
              )}
            </h1>
            <p className="text-sm leading-relaxed text-slate-600">
              {t(
                lang,
                "OECD PISA 2022 (%40 düşük matematik yeterliliği, 82 puanlık sosyoekonomik fark) ve ERG 2023 bulgularından yola çıkarak geliştirilen Köprü Ağı; pasif soru-cevap uygulamalarını takılma teşhisli, canlı grafik çizicili, %100 reklamsız ve tam anonim (KVKK uyumlu) akran mentorluğuna dönüştürür.",
                "Grounded in OECD PISA 2022 (40% low math performers, 82-point socioeconomic gap) and ERG 2023 findings, Bridge Network upgrades passive Q&A apps into diagnostic, graph-enabled, 100% ad-free and privacy-preserving live Hint-First peer tutoring."
              )}
            </p>
            <div className="flex flex-wrap gap-2.5 pt-2">
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 transition-colors"
              >
                <LayoutDashboard className="h-4 w-4" />
                {t(lang, "Öğrenci Panelini Aç", "Open Student Dashboard")}
              </Link>
              <Link
                href="/room"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50 transition-colors"
              >
                <PenTool className="h-4 w-4" />
                {t(lang, "Canlı Grafik Tahtası", "Live Graph Whiteboard")}
              </Link>
              <Link
                href="/assessment"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50 transition-colors"
              >
                <ClipboardCheck className="h-4 w-4" />
                {t(lang, "Pre/Post-Test & SUS", "Pre/Post-Test & SUS")}
              </Link>
              <Link
                href="/guide"
                className="inline-flex items-center gap-2 rounded-xl border border-teal-300 bg-teal-50 px-4 py-2.5 text-sm font-semibold text-teal-900 hover:bg-teal-100 transition-colors"
              >
                <BookOpen className="h-4 w-4" />
                {t(lang, "1 Sayfalık Quick-Start", "1-Page Quick-Start")}
              </Link>
            </div>
          </div>

          {/* Live Measurable Impact KPIs */}
          <div className="wf-zone rounded-xl border border-teal-200 bg-teal-50/50 p-4 space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-teal-900">
              <Sparkles className="h-4 w-4" />
              {t(lang, "Canlı Pilot Etki Göstergeleri", "Live Pilot Impact Indicators")}
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-lg bg-white p-2.5 border border-teal-100">
                <div className="text-lg font-bold text-teal-700">+{kpi.gainPoints} puan</div>
                <div className="text-[11px] text-slate-600">
                  {t(lang, "Pre → Post (Hedef ≥+15)", "Pre → Post (Target ≥+15)")}
                </div>
              </div>
              <div className="rounded-lg bg-white p-2.5 border border-teal-100">
                <div className="text-lg font-bold text-slate-900">%{kpi.attendanceRate}</div>
                <div className="text-[11px] text-slate-600">
                  {t(lang, "Katılım (Hedef ≥%75)", "Attendance (Target ≥75%)")}
                </div>
              </div>
              <div className="rounded-lg bg-white p-2.5 border border-teal-100">
                <div className="text-lg font-bold text-slate-900">{kpi.avgSatisfaction} / 5</div>
                <div className="text-[11px] text-slate-600">
                  {t(lang, "Memnuniyet (Hedef ≥4)", "Satisfaction (Target ≥4)")}
                </div>
              </div>
              <div className="rounded-lg bg-white p-2.5 border border-teal-100">
                <div className="text-lg font-bold text-emerald-700">
                  {kpi.consentCount} / {kpi.questionCount}
                </div>
                <div className="text-[11px] text-slate-600">
                  {t(lang, "Anonim Onay / Soru", "Anon Consents / Qs")}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Week 5 Before -> After UX Improvements Showcase */}
      <section className="wf-card rounded-2xl border border-teal-200 bg-gradient-to-br from-white via-teal-50/30 to-emerald-50/30 p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="inline-block rounded-full bg-teal-700 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
              Week 5 • Before → After
            </span>
            <h2 className="mt-1 text-base font-bold text-slate-900">
              {t(
                lang,
                "5. Hafta İyileştirmeleri ve Yeni Materyaller",
                "Week 5 UX Improvements & New Deliverables"
              )}
            </h2>
          </div>
          <Link
            href="/guide"
            className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
          >
            {t(lang, "Quick-Start Rehberini Aç", "Open Quick-Start Guide")}
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Link
            href="/room"
            className="rounded-xl border border-slate-200 bg-white p-3.5 hover:border-teal-400 transition-colors space-y-1.5"
          >
            <div className="text-[10px] font-bold uppercase text-teal-800">
              Before → After #1
            </div>
            <div className="text-xs font-bold text-slate-900">
              {t(lang, "LaTeX Boşluk & Sürüklenebilir Formül", "LaTeX Spacing & Draggable Cards")}
            </div>
            <p className="text-[11px] text-slate-600 leading-relaxed">
              {t(
                lang,
                "Sıkışık satırlar düzeltildi; canlı KaTeX önizleme, sürükle-bırak denklem kartları ve tek tıkla hizalama eklendi.",
                "Fixed tight inline spacing; added live KaTeX preview, draggable equation cards, and auto-align."
              )}
            </p>
          </Link>

          <Link
            href="/room"
            className="rounded-xl border border-slate-200 bg-white p-3.5 hover:border-teal-400 transition-colors space-y-1.5"
          >
            <div className="text-[10px] font-bold uppercase text-teal-800">
              Before → After #2
            </div>
            <div className="text-xs font-bold text-slate-900">
              {t(lang, "Açılır-Kapanır Panel & Mobil Uyum", "Collapsible Panels & Mobile UI")}
            </div>
            <p className="text-[11px] text-slate-600 leading-relaxed">
              {t(
                lang,
                "Masaüstünde Tam Tahta Odak Modu ve açılır-kapanır yan paneller; mobilde hamburger menü ve 3'lü dokunmatik sekme.",
                "Desktop Focus Mode & collapsible sidebars; mobile hamburger menu & touch-first 3-tab studio."
              )}
            </p>
          </Link>

          <Link
            href="/guide"
            className="rounded-xl border border-slate-200 bg-white p-3.5 hover:border-teal-400 transition-colors space-y-1.5"
          >
            <div className="text-[10px] font-bold uppercase text-amber-800">
              {t(lang, "Yeni Materyal #1", "New Material #1")}
            </div>
            <div className="text-xs font-bold text-slate-900">
              {t(lang, "1 Sayfalık A4 Quick-Start Rehberi", "1-Page A4 Quick-Start Guide")}
            </div>
            <p className="text-[11px] text-slate-600 leading-relaxed">
              {t(
                lang,
                "Öğrenci ve mentor için 4'er adımlı görsel kullanım + Zero-PII güvenlik kuralları tek A4 PDF sayfasında.",
                "4-step Student & Tutor onboarding + Zero-PII safety rules formatted for single-page A4 PDF."
              )}
            </p>
          </Link>

          <Link
            href="/materials"
            className="rounded-xl border border-slate-200 bg-white p-3.5 hover:border-teal-400 transition-colors space-y-1.5"
          >
            <div className="text-[10px] font-bold uppercase text-amber-800">
              {t(lang, "Yeni Materyal #2", "New Material #2")}
            </div>
            <div className="text-xs font-bold text-slate-900">
              {t(lang, "Fonksiyonlar & Parabol PDF Föyleri", "Functions & Parabola PDF Sheets")}
            </div>
            <p className="text-[11px] text-slate-600 leading-relaxed">
              {t(
                lang,
                "Simetri eksenli vektör parabol diyagramı, sık yapılan hatalar kutusu ve Hint-First A4 PDF baskı düzeni.",
                "Vector parabola/function diagrams, common-pitfalls callouts, and A4 PDF Hint-First sheets."
              )}
            </p>
          </Link>
        </div>
      </section>

      {/* REAL Visual System Flow Diagram (Addresses Instructor Visual Feedback) */}
      <SystemFlowDiagram />

      {/* Originality Comparison: Kunduz vs Eodev vs Kopru Agi */}
      <section className="wf-card rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-teal-700" />
          <h2 className="text-sm font-bold text-slate-900">
            {t(
              lang,
              "Neden Özgün? Mevcut Çözümlerle Karşılaştırma (Kunduz & Eodev vs. Köprü Ağı)",
              "Why It Is Original: Differentiation vs. Kunduz & Eodev"
            )}
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold text-slate-700">
                <th className="px-3 py-2.5">{t(lang, "Ölçüt", "Criterion")}</th>
                <th className="px-3 py-2.5">Kunduz</th>
                <th className="px-3 py-2.5">Eodev</th>
                <th className="px-3 py-2.5 bg-teal-50 text-teal-900">
                  Köprü Ağı (Bridge Network)
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {COMPARISON_ROWS.map((row) => (
                <tr key={row.featureEn}>
                  <td className="px-3 py-2.5 font-semibold text-slate-900">
                    {lang === "tr" ? row.featureTr : row.featureEn}
                  </td>
                  <td className="px-3 py-2.5 text-slate-600">{row.kunduz}</td>
                  <td className="px-3 py-2.5 text-slate-600">{row.eodev}</td>
                  <td className="px-3 py-2.5 bg-teal-50/50 font-bold text-teal-900">
                    {row.kopru}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Complete Platform Modules */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              {t(lang, "Tamamlanan Platform Modülleri & Prototip Ekranları", "Completed Platform Modules & Prototype Screens")}
            </h2>
            <p className="text-xs text-slate-600">
              {t(
                lang,
                "Tüm modüller tarayıcı içi kalıcı veritabanıyla GitHub Pages üzerinde sunucusuz çalışır; Wireframe anahtarıyla Low-Fi tasarım sunumuna geçilebilir.",
                "Every module persists client-side for zero-backend GitHub Pages deployment; switch between Hi-Fi and Low-Fi Wireframe anytime."
              )}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setWireframeMode(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100"
            >
              <Frame className="h-3.5 w-3.5" />
              {t(lang, "Low-Fi Wireframe Aç", "Low-Fi Wireframe")}
            </button>
            <button
              type="button"
              onClick={() => setWireframeMode(false)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
            >
              {t(lang, "Hi-Fi Modu", "Hi-Fi Mode")}
            </button>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {modules.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.num}
                className="wf-card flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-sm hover:border-teal-400 transition-colors"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-bold text-slate-700">
                      <CheckCircle2 className="h-3.5 w-3.5 text-teal-700" />
                      {t(lang, "Modül", "Module")} {item.num}
                    </span>
                    <Icon className="h-4 w-4 text-teal-700" />
                  </div>
                  <h3 className="text-sm font-bold text-slate-900">{item.title}</h3>
                  <p className="text-xs leading-relaxed text-slate-600">{item.desc}</p>
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-2 pt-3 border-t border-slate-100">
                  <Link
                    href={item.href}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-900"
                  >
                    {t(lang, "Ekranı Aç", "Open Module")}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                  {item.wireframeHint && (
                    <Link
                      href={item.href}
                      onClick={() => setWireframeMode(true)}
                      className="ml-auto rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-600 hover:bg-slate-200"
                    >
                      {t(lang, "Wireframe", "Wireframe")}
                    </Link>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Interdisciplinary Team & Scope Realism */}
      <section className="grid gap-6 lg:grid-cols-2">
        <div className="wf-card rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-teal-700" />
            <h2 className="text-sm font-bold text-slate-900">
              {t(lang, "Disiplinler Arası Katkılar (Güncellenmiş)", "Interdisciplinary Contributions (Refined)")}
            </h2>
          </div>
          <div className="divide-y divide-slate-100">
            {TEAM_MEMBERS.map((member) => (
              <div key={member.name} className="py-2.5 first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-center justify-between gap-1">
                  <span className="text-xs font-bold text-slate-900">{member.name}</span>
                  <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
                    {lang === "tr" ? member.deptTr : member.deptEn}
                  </span>
                </div>
                <p className="mt-0.5 text-[11px] text-slate-600">
                  {lang === "tr" ? member.roleTr : member.roleEn}
                </p>
              </div>
            ))}
          </div>
        </div>

        <div className="wf-card rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-teal-700" />
            <h2 className="text-sm font-bold text-slate-900">
              {t(lang, "8 Haftalık Gerçekçi Kapsam & Gizlilik Güvencesi", "Realistic 8-Week Scope & Privacy Architecture")}
            </h2>
          </div>
          <div className="space-y-2.5 text-xs text-slate-600 leading-relaxed">
            <div className="rounded-lg border border-teal-200 bg-teal-50/50 p-3">
              <div className="font-bold text-teal-950">
                {t(lang, "Faz 1 — 8 Haftalık Pilot Çekirdeği (Aktif)", "Phase 1 — 8-Week Pilot Core (Active)")}
              </div>
              <p className="mt-1 text-[11px]">
                {t(
                  lang,
                  "5 gönüllü üniversiteli mentor ile 12–15 lise öğrencisine %100 ücretsiz canlı matematik oturumları, Hint-First föyler, Pre/Post-Test ve SUS kullanılabilirlik ölçümü.",
                  "100% volunteer-run live math sessions with 5 university tutors and 12–15 high school students, Hint-First sheets, Pre/Post-Tests, and SUS usability evaluation."
                )}
              </p>
            </div>
            <div className="rounded-lg border border-amber-200 bg-amber-50/50 p-3">
              <div className="font-bold text-amber-950">
                {t(lang, "Faz 2 — Pilot Sonrası Sürdürülebilirlik Modeli (Prototip)", "Phase 2 — Post-Pilot Sustainability Model (Prototype)")}
              </div>
              <p className="mt-1 text-[11px]">
                {t(
                  lang,
                  "Vakıf ve etik yayınevi destekli Mentor Teşvik Cüzdanı 8 haftalık pilotta gerçek finansal ödeme taahhüdü değildir; uzun vadeli ölçekleme için etkileşimli bir prototip olarak modellenmiştir.",
                  "The foundation/publisher Tutor Reward Wallet is explicitly scoped as an interactive post-pilot sustainability prototype rather than a live financial disbursement in the 8-week pilot."
                )}
              </p>
            </div>
            <div className="rounded-lg border border-emerald-200 bg-emerald-50/50 p-3">
              <div className="font-bold text-emerald-950">
                {t(lang, "Sıfır Açık Kişisel Veri (Zero-PII)", "Zero Exposed Personal Data (Zero-PII)")}
              </div>
              <p className="mt-1 text-[11px]">
                {t(
                  lang,
                  "Platformun hiçbir ekranında veya dışa aktarılan CSV tablolarında öğrenci ya da velilerin gerçek ad-soyad ve iletişim bilgileri açık olarak görünmez; yalnızca anonim STD-XX ve CNS-2026-XXX kodları kullanılır.",
                  "No student or parent real names or contact details are displayed publicly anywhere in the UI or CSV exports; only anonymized STD-XX and CNS-2026-XXX codes are used."
                )}
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
