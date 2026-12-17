"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  BookOpen,
  CalendarClock,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  ExternalLink,
  HeartHandshake,
  Layers,
  Lightbulb,
  Lock,
  ShieldCheck,
  Sparkles,
  Video,
} from "lucide-react";
import { useAppContext } from "@/components/AppProvider";
import { MathText } from "@/components/MathText";
import { QuestionUploadForm } from "@/components/QuestionUploadForm";
import {
  DELIVERY_MODE_LABELS,
  DIFFICULTY_LABELS,
  STATUS_LABELS,
  STUCK_CATEGORY_LABELS,
  t,
  TOPIC_LABELS,
} from "@/lib/i18n";
import { dbStore, subscribeDatabase } from "@/lib/store";
import type { QuestionItem } from "@/types";

const FUTURE_PARTNER_CONCEPTS = [
  {
    name: "Eğitim Vakfı Burs Modeli",
    categoryTr: "Faz 2 • Sürdürülebilirlik Konsepti",
    categoryEn: "Phase 2 • Sustainability Concept",
    descTr: "Pilot sonrası ölçekleme aşamasında gönüllü mentorlara mikro-burs sağlamak için tasarlanan vakıf destek modeli.",
    descEn: "Post-pilot foundation grant concept designed to fund micro-stipends for volunteer university tutors.",
  },
  {
    name: "Açık Erişim YKS Kaynak Ortaklığı",
    categoryTr: "Faz 2 • Yayınevi Konsepti",
    categoryEn: "Phase 2 • Publisher Concept",
    descTr: "MEB OGM uyumlu ücretsiz çalışma föyleri ve basılı test kitapçıkları desteği.",
    descEn: "Open-access YKS problem pools and visual formula sheets aligned with MEB OGM.",
  },
];

export default function StudentDashboardPage() {
  const { lang } = useAppContext();
  const [questions, setQuestions] = useState<QuestionItem[]>([]);
  const [openAsyncCardId, setOpenAsyncCardId] = useState<number | null>(5);

  const loadQuestions = () => {
    setQuestions(dbStore.listQuestions());
  };

  useEffect(() => {
    loadQuestions();
    return subscribeDatabase(loadQuestions);
  }, []);

  // Dynamically derive active/scheduled live sessions directly from the database!
  const activeSessions = useMemo(() => {
    return questions
      .filter((q) => q.status === "in_session" || q.status === "matched")
      .slice(0, 4);
  }, [questions]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-teal-800">
            <Layers className="h-3.5 w-3.5" />
            <span>
              {t(
                lang,
                "Görsel Bilgi Hiyerarşisi & Bilişsel Odak Tasarımı • Anonim Öğrenci Paneli",
                "Visual Information Hierarchy & Focus-First Ergonomics • Anonymized Student Dashboard"
              )}
            </span>
          </div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
            {t(lang, "Öğrenci Soru Yükleme ve Ders Paneli", "Student Question-Upload Dashboard")}
          </h1>
          <p className="text-xs text-slate-600">
            {t(
              lang,
              "Her sorunun kendine özel bağımsız beyaz tahtası vardır. Öğrenci ad-soyadı hiçbir alanda açık olarak gösterilmez; tüm sorular STD-XX anonim kodlarıyla takip edilir.",
              "Every question has its own independent persistent whiteboard. Student real names are never displayed publicly; all records use anonymous STD-XX codes."
            )}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            href="/materials"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <BookOpen className="h-3.5 w-3.5 text-teal-700" />
            {t(lang, "Hint-First Föyler", "Hint-First Sheets")}
          </Link>
          <Link
            href="/assessment"
            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100"
          >
            <ClipboardCheck className="h-3.5 w-3.5" />
            {t(lang, "Anonim Veli İzni & Testler", "Anon Consent & Tests")}
          </Link>
        </div>
      </div>

      {/* Main Layout */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-8 space-y-6">
          <div className="wf-only w-full items-center justify-between rounded border-2 border-slate-900 bg-slate-100 px-3 py-1.5 font-mono text-[11px] font-bold text-slate-900">
            <span>PRIMARY LEARNING WORKSPACE (FOCUS ZONE • ZERO ADS)</span>
            <span>8 / 12 COLS</span>
          </div>

          <QuestionUploadForm onCreated={loadQuestions} />

          {/* Dynamic Small-Group Live Sessions from DB */}
          <div className="wf-card rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <CalendarClock className="h-4 w-4 text-teal-700" />
                {t(
                  lang,
                  "Aktif & Planlı Küçük Grup Canlı Oturumları (Veritabanından Canlı)",
                  "Active & Scheduled Small-Group Live Sessions (Live from DB)"
                )}
              </h2>
              <span className="text-[11px] font-semibold text-slate-500">
                {activeSessions.length} {t(lang, "oturum", "sessions")}
              </span>
            </div>

            {activeSessions.length === 0 ? (
              <p className="py-4 text-center text-xs text-slate-500">
                {t(
                  lang,
                  "Şu an aktif eşleştirilmiş oturum yok. Mentor Panosundan bir soru üstlenildiğinde burada otomatik görünür.",
                  "No matched sessions yet. Once a tutor claims a question on the Tutor Board, it appears here automatically."
                )}
              </p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {activeSessions.map((session) => {
                  const isLive = session.status === "in_session";
                  return (
                    <div
                      key={session.id}
                      className={`rounded-xl border p-3.5 space-y-2 ${
                        isLive
                          ? "border-teal-200 bg-teal-50/40"
                          : "border-slate-200 bg-slate-50"
                      }`}
                    >
                      <div className="flex items-center justify-between text-[11px] font-semibold">
                        <span
                          className={`rounded px-2 py-0.5 ${
                            isLive
                              ? "bg-teal-700 text-white"
                              : "bg-slate-200 text-slate-700"
                          }`}
                        >
                          {isLive
                            ? t(lang, "Şimdi Canlı", "Live Now")
                            : t(lang, "Mentor Atandı", "Tutor Matched")}
                        </span>
                        <span className="font-mono text-slate-600">
                          #{session.id} • {session.student_code}
                        </span>
                      </div>
                      <div className="text-xs font-bold text-slate-900 line-clamp-2">
                        {session.title}
                      </div>
                      <div className="text-[11px] text-slate-600">
                        Mentor: {session.assigned_tutor ?? "Atanıyor"} •{" "}
                        {TOPIC_LABELS[session.topic]?.[lang]}
                      </div>
                      <Link
                        href={`/room?questionId=${session.id}`}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                          isLive
                            ? "bg-slate-900 text-white hover:bg-slate-800"
                            : "border border-slate-300 bg-white text-slate-800 hover:bg-slate-100"
                        }`}
                      >
                        {isLive ? (
                          <Video className="h-3.5 w-3.5" />
                        ) : (
                          <ExternalLink className="h-3.5 w-3.5" />
                        )}
                        {isLive
                          ? t(lang, "Bu Sorunun Tahtasına Gir", "Open Question Board")
                          : t(lang, "Tahtada Önizle", "Preview Question Board")}
                      </Link>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Anonymized Live Question Pool */}
          <div className="wf-card rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">
                {t(lang, "Canlı Soru Havuzu (Anonim Kodlu)", "Live Question Pool (Anonymized)")}
              </h2>
              <span className="text-xs text-slate-500">
                {questions.length} {t(lang, "soru", "questions")}
              </span>
            </div>

            <div className="space-y-3">
              {questions.map((q) => {
                const mode = q.delivery_mode ?? "live_45";
                const cardOpen = openAsyncCardId === q.id;
                return (
                  <div
                    key={q.id}
                    className="rounded-xl border border-slate-200 p-3 space-y-2.5"
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                      <img
                        src={q.image_data}
                        alt={q.title}
                        className="h-20 w-32 shrink-0 rounded-lg border border-slate-200 bg-slate-50 object-cover"
                      />
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                          <span className="rounded bg-slate-900 px-1.5 py-0.5 font-mono font-bold text-white">
                            {q.student_code}
                          </span>
                          <span className="rounded bg-teal-50 px-2 py-0.5 font-semibold text-teal-800 border border-teal-200">
                            {TOPIC_LABELS[q.topic]?.[lang] ?? q.topic}
                          </span>
                          <span className="rounded bg-amber-50 px-2 py-0.5 font-semibold text-amber-900 border border-amber-200">
                            {STUCK_CATEGORY_LABELS[q.stuck_category]?.[lang]}
                          </span>
                          {mode !== "live_45" && (
                            <span className="rounded bg-indigo-50 px-2 py-0.5 font-semibold text-indigo-800 border border-indigo-200">
                              {DELIVERY_MODE_LABELS[mode][lang]}
                            </span>
                          )}
                          <span className="rounded bg-slate-100 px-2 py-0.5 font-medium text-slate-700">
                            {STATUS_LABELS[q.status]?.[lang] ?? q.status}
                          </span>
                        </div>
                        <div className="truncate text-xs font-bold text-slate-900">
                          #{q.id} — {q.title}
                        </div>
                        <p className="line-clamp-2 text-[11px] text-slate-600">
                          <strong className="text-slate-700">
                            {t(lang, "Takıldığı yer:", "Stuck point:")}
                          </strong>{" "}
                          {q.stuck_point}
                        </p>
                        <div className="text-[11px] text-slate-500">
                          {q.grade} • {DIFFICULTY_LABELS[q.difficulty]?.[lang]}
                          {q.assigned_tutor ? ` • Mentor: ${q.assigned_tutor}` : ""}
                        </div>
                      </div>
                      <div className="flex shrink-0 flex-col gap-1.5">
                        <Link
                          href={`/room?questionId=${q.id}`}
                          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-center text-xs font-semibold text-slate-800 hover:bg-slate-50"
                        >
                          {t(lang, "Tahtada Aç", "Open on Board")}
                        </Link>
                        {q.async_hint_card && (
                          <button
                            type="button"
                            onClick={() =>
                              setOpenAsyncCardId(cardOpen ? null : q.id)
                            }
                            className="inline-flex items-center justify-center gap-1 rounded-lg bg-amber-100 px-2.5 py-1.5 text-[11px] font-bold text-amber-950 hover:bg-amber-200"
                          >
                            <Lightbulb className="h-3.5 w-3.5" />
                            {t(lang, "Hint-First Kartı", "Hint Card")}
                            {cardOpen ? (
                              <ChevronUp className="h-3 w-3" />
                            ) : (
                              <ChevronDown className="h-3 w-3" />
                            )}
                          </button>
                        )}
                      </div>
                    </div>

                    {q.async_hint_card && cardOpen && (
                      <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-3.5 text-xs space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] font-bold text-amber-950">
                          <span className="inline-flex items-center gap-1">
                            <Lightbulb className="h-3.5 w-3.5 text-amber-600" />
                            {t(
                              lang,
                              "B Planı — Aynı Gün Asenkron Hint-First Çözüm Kartı",
                              "Fallback Plan — Same-Day Async Hint-First Solution Card"
                            )}
                          </span>
                          <span className="font-normal text-amber-800">
                            Mentor: {q.async_hint_card.tutor_name}
                          </span>
                        </div>
                        <div className="rounded-lg bg-white p-2.5 border border-amber-100">
                          <strong className="text-amber-900">1. İpucu: </strong>
                          <MathText text={q.async_hint_card.hint1} />
                        </div>
                        <div className="rounded-lg bg-white p-2.5 border border-teal-100">
                          <strong className="text-teal-900">2. İpucu: </strong>
                          <MathText text={q.async_hint_card.hint2} />
                        </div>
                        <div className="rounded-lg bg-slate-50 p-2.5 border border-slate-200">
                          <strong className="block mb-1 text-slate-900">
                            {t(lang, "Adım Adım Çözüm:", "Step-by-Step Solution:")}
                          </strong>
                          <MathText text={q.async_hint_card.solution} />
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Side Rail */}
        <aside className="lg:col-span-4 space-y-4">
          <div className="wf-card rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4 space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-bold text-emerald-950">
              <Lock className="h-4 w-4 text-emerald-700" />
              {t(lang, "Çocuk Güvenliği & Anonimlik Garantisi", "Child Safety & Anonymity Guarantee")}
            </div>
            <ul className="space-y-1.5 text-[11px] text-emerald-900 leading-relaxed">
              <li>• {t(lang, "Öğrenci ve veli ad-soyadları ekranda asla açık yayınlanmaz.", "Student and guardian real names are never displayed publicly.")}</li>
              <li>• {t(lang, "Tüm etkileşimler 1 Mentor : 2–3 Öğrenci küçük grup formatındadır.", "All sessions run in moderated 1 Tutor : 2–3 Student groups.")}</li>
              <li>• {t(lang, "Kişisel telefon veya sosyal medya paylaşımı otomatik engellenir.", "Personal phone or social media sharing is automatically blocked.")}</li>
            </ul>
          </div>

          <div className="wf-zone rounded-2xl border-2 border-dashed border-amber-300 bg-amber-50/40 p-4 space-y-4">
            <div className="space-y-1 border-b border-amber-200/80 pb-3">
              <div className="inline-flex items-center gap-1.5 rounded bg-amber-100 px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-amber-900">
                <Sparkles className="h-3 w-3" />
                {t(lang, "FAZ 2 • Sürdürülebilirlik Konsept Alanı", "PHASE 2 • Sustainability Concept Rail")}
              </div>
              <h2 className="text-sm font-bold text-slate-900 pt-1">
                {t(lang, "Pilot Sonrası Destekçi Modeli (İzole)", "Post-Pilot Partner Model (Isolated)")}
              </h2>
              <p className="text-[11px] leading-relaxed text-slate-600">
                {t(
                  lang,
                  "8 haftalık pilot %100 gönüllü yürütülür. Uzun vadeli sürdürülebilirlik için vakıf/yayınevi destek kartları ana çalışma akışından ayrı bu yan kolonda konumlandırılmıştır.",
                  "The 8-week pilot runs 100% on volunteer effort. For post-pilot sustainability, verified educational partner cards are isolated here and never enter Live Rooms."
                )}
              </p>
            </div>

            <div className="space-y-3">
              {FUTURE_PARTNER_CONCEPTS.map((sp) => (
                <div
                  key={sp.name}
                  className="wf-card rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-900">{sp.name}</span>
                    <HeartHandshake className="h-4 w-4 text-teal-700 shrink-0" />
                  </div>
                  <div className="inline-block rounded bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                    {lang === "tr" ? sp.categoryTr : sp.categoryEn}
                  </div>
                  <p className="text-[11px] leading-relaxed text-slate-600">
                    {lang === "tr" ? sp.descTr : sp.descEn}
                  </p>
                </div>
              ))}
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-3 text-[11px] text-slate-600 flex items-start gap-2">
              <ShieldCheck className="h-4 w-4 text-teal-700 shrink-0 mt-0.5" />
              <span>
                {t(
                  lang,
                  "Canlı Soru Çözüm Odasında sıfır sponsor alanı bulunur — bilişsel odak önceliğimizdir.",
                  "Zero partner banners ever appear inside Live Question-Solving Rooms."
                )}
              </span>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
