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

const WEEKLY_PROGRESS = [
  {
    week: "Week 1",
    status: "done" as const,
    titleTr: "Topluluk Erişimi & İhtiyaç Anketi",
    titleEn: "Community Outreach & Math Needs Survey",
    summaryTr: "Üniversite gönüllü kulüpleri ve YKS gruplarıyla anket yayınlandı; en zorlanılan 3 konu belirlendi.",
    summaryEn: "Published needs survey across university clubs & YKS groups; identified top 3 hard topics.",
  },
  {
    week: "Week 2",
    status: "done" as const,
    titleTr: "Pedagoji, Güvenlik & İlk Ders Föyleri",
    titleEn: "Pedagogy, Child Safety & Initial Sheets",
    summaryTr: "Hint-First rehberi, Çocuk Güvenliği kuralları ve ilk Polinomlar/Fonksiyonlar çalışma föyleri hazırlandı.",
    summaryEn: "Drafted Hint-First guide, Child Safety rules, and initial Polynomials & Functions sheets.",
  },
  {
    week: "Week 3",
    status: "done" as const,
    titleTr: "v1 Wireframe, Soru Hub'ı & Canlı Tahta",
    titleEn: "v1 Wireframes, Question Hub & Live Board",
    summaryTr: "Low-Fi Wireframe / Hi-Fi geçişli web platformu, soru yükleme hub'ı ve 15 soruluk Pre-Test kuruldu.",
    summaryEn: "Built Low-Fi/Hi-Fi web platform, Question-Upload Hub, and 15-question Math Pre-Test.",
  },
  {
    week: "Week 4",
    status: "done" as const,
    titleTr: "Anonim Veli Onayı, Canlı P2P & Supabase",
    titleEn: "Zero-PII Consent, Live P2P & Supabase DB",
    summaryTr: "Zero-PII anonim STD-XX kodları, soru bazlı beyaz tahta, WebRTC canlı oda ve Supabase şeması eklendi.",
    summaryEn: "Added Zero-PII STD-XX codes, per-question whiteboards, WebRTC live sync, and Supabase schema.",
  },
  {
    week: "Week 5",
    status: "done" as const,
    titleTr: "v1.5 UX Polish: Odak Modu, Mobil & Quick-Start",
    titleEn: "v1.5 UX Polish: Focus Mode, Mobile & Quick-Start",
    summaryTr: "LaTeX boşluk düzeltmesi, açılır-kapanır yan paneller, mobil sekme/menü, 1 sayfa Quick-Start ve Parabol/Fonksiyon PDF föyleri.",
    summaryEn: "LaTeX spacing polish, collapsible Focus Mode, mobile UI, 1-page Quick-Start, and PDF sheets.",
  },
  {
    week: "Week 6",
    status: "done" as const,
    titleTr: "v1.6 Etki Ölçümü, Otomatik \\text{} & B Planı",
    titleEn: "v1.6 Measuring Impact, Auto \\text{} & Fallback Plan",
    summaryTr: "Türkçe LaTeX otomatik \\text{} sarmalayıcı, Hafta Sonu 20–30 dk Mikro-Slot, Asenkron Hint-First Kartları, STD-01–STD-07 ilk etki verileri ve Zero-PII CSV.",
    summaryEn: "Auto Turkish LaTeX \\text{} wrapper, Weekend Micro-Slots, Async Hint Cards, STD-01–STD-07 metrics & Zero-PII CSV.",
  },
  {
    week: "Week 7",
    status: "current" as const,
    titleTr: "v2.0 Final Ürün: Rol Bazlı Giriş, Veli Onay Kilidi & Kişiye Özel DB",
    titleEn: "v2.0 Final Release: Role-Based Auth, Consent Gate & Personal DB",
    summaryTr: "Öğrenci/Mentor girişi (/login), 2 aşamalı zorunlu Veli Onay OTP kilidi, kişiye özel soru/test/bildirim veritabanı ve yalnızca Mentorların canlı ders başlatabildiği güvenli Canlı Oda.",
    summaryEn: "Student/Mentor auth (/login), hard-enforced 2-step Guardian OTP consent gate, per-user DB scoping & Mentor-only live class hosting.",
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
  const { lang, setWireframeMode, currentUser } = useAppContext();
  const isTutor = currentUser?.role === "tutor";
  const [kpi, setKpi] = useState({
    gainPoints: "—",
    attendanceRate: 0,
    avgSatisfaction: "—",
    questionCount: 0,
    consentCount: 0,
    pairedCount: 0,
  });

  const refreshKpis = () => {
    const state = dbStore.getState();
    const preMap = new Map(
      state.assessments
        .filter((a) => a.test_type === "pretest")
        .map((a) => [a.student_code, Math.round((a.total_score / Math.max(1, a.total_questions)) * 100)])
    );
    const postMap = new Map(
      state.assessments
        .filter((a) => a.test_type === "posttest")
        .map((a) => [a.student_code, Math.round((a.total_score / Math.max(1, a.total_questions)) * 100)])
    );
    const pairedGains: number[] = [];
    preMap.forEach((prePct, code) => {
      const postPct = postMap.get(code);
      if (postPct !== undefined) {
        pairedGains.push(postPct - prePct);
      }
    });
    const avgGainStr =
      pairedGains.length > 0
        ? `+${(pairedGains.reduce((s, g) => s + g, 0) / pairedGains.length).toFixed(1)}`
        : "—";

    const totalSlots = state.attendance.length * 2;
    const attendedSlots = state.attendance.reduce(
      (sum, r) =>
        sum +
        (r.week5_attended ? 1 : 0) +
        (r.week6_attended ? 1 : 0),
      0
    );

    const avgSat =
      state.satisfaction.length > 0
        ? (
            state.satisfaction.reduce((s, r) => s + r.overall_rating, 0) /
            state.satisfaction.length
          ).toFixed(1)
        : "—";

    setKpi({
      gainPoints: avgGainStr,
      attendanceRate: totalSlots > 0 ? Math.round((attendedSlots / totalSlots) * 100) : 0,
      avgSatisfaction: avgSat,
      questionCount: state.questions.length,
      consentCount: state.parental_consents.length,
      pairedCount: pairedGains.length,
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
      title: isTutor
        ? t(lang, "Kohort Test, Veli İzni & SUS Raporu", "Cohort Test, Consent & SUS Report")
        : t(lang, "Anonim Veli İzni, Pre/Post-Test & SUS", "Anonymous Consent, Pre/Post-Test & SUS"),
      desc: isTutor
        ? t(
            lang,
            "Öğrencilerin tamamladığı Pre/Post-Test, veli onayı ve memnuniyet/SUS verilerini Zero-PII analitik panelinde inceleyin.",
            "Review student Pre/Post-Tests, consent records, and SUS ratings in the Zero-PII analytics panel."
          )
        : t(
            lang,
            "Öğrenci ve veli adı açık tutulmadan tek yönlü doğrulama koduyla veli izni, 15 soruluk Pre/Post-Test ve SUS anketi.",
            "Zero-PII parental consent code verification, auto-graded 15-Q Pre/Post-Tests, and SUS survey."
          ),
      href: isTutor ? "/analytics" : "/assessment",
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
              {t(lang, "KVKK İlkeleriyle Uyumlu • Zero-PII", "Designed in Line with KVKK Principles • Zero-PII")}
            </span>
          </div>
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
                href="/login"
                className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-bold text-white shadow-xs transition-colors hover:bg-teal-800"
              >
                <ShieldCheck className="h-4 w-4" />
                {t(lang, "Giriş Yap / Veli Onaylı Kayıt", "Sign In / Consented Sign Up")}
              </Link>
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-50"
              >
                <LayoutDashboard className="h-4 w-4" />
                {t(lang, "Öğrenci Paneli", "Student Dashboard")}
              </Link>
              <Link
                href="/room"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-50"
              >
                <PenTool className="h-4 w-4" />
                {t(lang, "Canlı Grafik Tahtası", "Live Graph Whiteboard")}
              </Link>
              <Link
                href="/guide"
                className="inline-flex items-center gap-2 rounded-xl border border-teal-300 bg-teal-50 px-4 py-2.5 text-sm font-semibold text-teal-900 transition-colors hover:bg-teal-100"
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
                <div className="text-lg font-bold text-teal-700">
                  {kpi.gainPoints === "—" ? "—" : `${kpi.gainPoints} puan`}
                </div>
                <div className="text-[11px] text-slate-600">
                  {t(
                    lang,
                    `Ön Gözlem (n=${kpi.pairedCount})`,
                    `First Obs. (n=${kpi.pairedCount})`
                  )}
                </div>
              </div>
              <div className="rounded-lg bg-white p-2.5 border border-teal-100">
                <div className="text-lg font-bold text-slate-900">%{kpi.attendanceRate}</div>
                <div className="text-[11px] text-slate-600">
                  {t(lang, "W5–6 Katılım", "W5–6 Attendance")}
                </div>
              </div>
              <div className="rounded-lg bg-white p-2.5 border border-teal-100">
                <div className="text-lg font-bold text-slate-900">
                  {kpi.avgSatisfaction === "—" ? "—" : `${kpi.avgSatisfaction} / 5`}
                </div>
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

      {/* Week 6 (v1.6) Measuring Impact & Fallback Plan Highlights */}
      <section className="wf-card rounded-2xl border border-teal-200 bg-gradient-to-br from-white via-teal-50/35 to-amber-50/25 p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="inline-block rounded-full bg-teal-700 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
              Week 6 • v1.6 Measuring Impact &amp; Fallback Plan
            </span>
            <h2 className="mt-1 text-base font-bold text-slate-900">
              {t(
                lang,
                "6. Hafta Geliştirmeleri, B Planı ve İlk Etki Bulguları",
                "Week 6 Releases, Fallback Plan & Initial Impact Evidence"
              )}
            </h2>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href="/analytics"
              className="inline-flex items-center gap-1 rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800"
            >
              {t(lang, "Week 6 Etki & CSV Panosu", "Week 6 Impact & CSV")}
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <Link
              href="/guide"
              className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
            >
              {t(lang, "Quick-Start Rehberi", "Quick-Start Guide")}
            </Link>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Link
            href="/room"
            className="rounded-xl border border-slate-200 bg-white p-3.5 hover:border-teal-400 transition-colors space-y-1.5"
          >
            <div className="text-[10px] font-bold uppercase text-teal-800">
              Week 6 Fix #1
            </div>
            <div className="text-xs font-bold text-slate-900">
              {t(lang, "Otomatik Türkçe LaTeX \\text{}", "Auto Turkish LaTeX \\text{}")}
            </div>
            <p className="text-[11px] text-slate-600 leading-relaxed">
              {t(
                lang,
                "x = 2 yazarsak gibi ifadelerdeki yapışma hatası otomatik \\text{} sarmalayıcısı ve canlı önizlemeyle çözüldü.",
                "Free Turkish prose inside LaTeX (e.g., x = 2 yazarsak) is auto-wrapped in \\text{} with live preview."
              )}
            </p>
          </Link>

          <Link
            href="/dashboard"
            className="rounded-xl border border-slate-200 bg-white p-3.5 hover:border-amber-400 transition-colors space-y-1.5"
          >
            <div className="text-[10px] font-bold uppercase text-amber-800">
              Fallback Plan (B Planı)
            </div>
            <div className="text-xs font-bold text-slate-900">
              {t(lang, "Mikro-Slot & Asenkron Hint Kartı", "Micro-Slots & Async Hint Cards")}
            </div>
            <p className="text-[11px] text-slate-600 leading-relaxed">
              {t(
                lang,
                "Deneme sınavı çakışmaları için hafta sonu 20–30 dk mikro-oturum ve aynı gün asenkron Hint-First çözüm kartı eklendi.",
                "Added 20–30m weekend micro-slots and same-day async Hint-First solution cards for mock-exam conflicts."
              )}
            </p>
          </Link>

          <Link
            href="/analytics"
            className="rounded-xl border border-slate-200 bg-white p-3.5 hover:border-teal-400 transition-colors space-y-1.5"
          >
            <div className="text-[10px] font-bold uppercase text-teal-800">
              {t(lang, "İlk Etki Verileri", "Initial Impact Data")}
            </div>
            <div className="text-xs font-bold text-slate-900">
              {t(lang, "STD-01–STD-07 Skor, Katılım & SUS", "STD-01–STD-07 Scores, Attendance & SUS")}
            </div>
            <p className="text-[11px] text-slate-600 leading-relaxed">
              {t(
                lang,
                "Eşleştirilmiş Pre→Ara/Post puan artışı, 5–6. hafta katılım çizelgesi ve v1.5 nitel öğrenci yorumları eklendi.",
                "Paired Pre→Mid/Post gains, Weeks 5–6 attendance roster, and qualitative v1.5 student feedback live."
              )}
            </p>
          </Link>

          <Link
            href="/analytics"
            className="rounded-xl border border-slate-200 bg-white p-3.5 hover:border-emerald-400 transition-colors space-y-1.5"
          >
            <div className="text-[10px] font-bold uppercase text-emerald-800">
              Zero-PII • KVKK
            </div>
            <div className="text-xs font-bold text-slate-900">
              {t(lang, "Birleşik Week 6 CSV Önizle & İndir", "Unified Week 6 CSV Preview & Export")}
            </div>
            <p className="text-[11px] text-slate-600 leading-relaxed">
              {t(
                lang,
                "Skorlar, katılım ve SUS metrikleri kişisel veri olmadan tek tabloda önizlenip CSV olarak dışa aktarılır.",
                "Preview and export scores, attendance, and SUS in one anonymized CSV designed in line with KVKK principles."
              )}
            </p>
          </Link>
        </div>

        {/* Full Weekly Progress Timeline (Week 1 -> Week 7 Project Fair) */}
        <div className="border-t border-slate-200/80 pt-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wide text-slate-700">
              {t(
                lang,
                "Haftalık Proje İlerleme Günlüğü (Week 1 → Week 7 Project Fair)",
                "Weekly Project Progress Log (Week 1 → Week 7 Project Fair)"
              )}
            </h3>
            <span className="font-mono text-[11px] font-semibold text-teal-800">
              6 / 7 {t(lang, "Hafta Tamamlandı", "Weeks Completed")}
            </span>
          </div>
          <div className="grid gap-2 md:grid-cols-2 lg:grid-cols-4">
            {WEEKLY_PROGRESS.map((item) => (
              <div
                key={item.week}
                className={`rounded-xl border p-3 text-xs space-y-1 ${
                  item.status === "current"
                    ? "border-teal-500 bg-teal-50/70 ring-1 ring-teal-500/30"
                    : item.status === "done"
                    ? "border-slate-200 bg-white"
                    : "border-dashed border-amber-300 bg-amber-50/40"
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="font-mono text-[11px] font-bold text-slate-900">
                    {item.week}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      item.status === "current"
                        ? "bg-teal-700 text-white"
                        : item.status === "done"
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-amber-100 text-amber-900"
                    }`}
                  >
                    {item.status === "current"
                      ? t(lang, "Aktif", "Active")
                      : item.status === "done"
                      ? t(lang, "Tamamlandı", "Done")
                      : t(lang, "Sıradaki", "Next")}
                  </span>
                </div>
                <div className="font-bold text-slate-900 leading-snug">
                  {lang === "tr" ? item.titleTr : item.titleEn}
                </div>
                <p className="text-[11px] leading-snug text-slate-600">
                  {lang === "tr" ? item.summaryTr : item.summaryEn}
                </p>
              </div>
            ))}
          </div>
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
