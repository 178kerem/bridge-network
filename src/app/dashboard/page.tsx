"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Award,
  BookOpen,
  CalendarClock,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Flame,
  HeartHandshake,
  Layers,
  Lightbulb,
  Lock,
  Radio,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Video,
} from "lucide-react";
import { useAppContext } from "@/components/AppProvider";
import { MathText } from "@/components/MathText";
import { QuestionUploadForm } from "@/components/QuestionUploadForm";
import { RouteGuard } from "@/components/RouteGuard";
import {
  DELIVERY_MODE_LABELS,
  DIFFICULTY_LABELS,
  STATUS_LABELS,
  STUCK_CATEGORY_LABELS,
  t,
  TOPIC_LABELS,
} from "@/lib/i18n";
import { dbStore, subscribeDatabase } from "@/lib/store";
import type {
  AssessmentSubmission,
  LiveSessionRecord,
  QuestionItem,
} from "@/types";

const FUTURE_PARTNER_CONCEPTS = [
  {
    name: "Eğitim Vakfı Burs Modeli",
    categoryTr: "Faz 2 • Sürdürülebilirlik Konsepti",
    categoryEn: "Phase 2 • Sustainability Concept",
    descTr:
      "Pilot sonrası ölçekleme aşamasında gönüllü mentorlara mikro-burs sağlamak için tasarlanan vakıf destek modeli.",
    descEn:
      "Post-pilot foundation grant concept designed to fund micro-stipends for volunteer university tutors.",
  },
  {
    name: "Açık Erişim YKS Kaynak Ortaklığı",
    categoryTr: "Faz 2 • Yayınevi Konsepti",
    categoryEn: "Phase 2 • Publisher Concept",
    descTr:
      "MEB OGM uyumlu ücretsiz çalışma föyleri ve basılı test kitapçıkları desteği.",
    descEn:
      "Open-access YKS problem pools and visual formula sheets aligned with MEB OGM.",
  },
];

function StudentDashboardContent() {
  const { lang, currentUser } = useAppContext();
  const [questions, setQuestions] = useState<QuestionItem[]>([]);
  const [liveSessions, setLiveSessions] = useState<LiveSessionRecord[]>([]);
  const [assessments, setAssessments] = useState<AssessmentSubmission[]>([]);
  const [openAsyncCardId, setOpenAsyncCardId] = useState<number | null>(5);

  const loadData = () => {
    setQuestions(dbStore.listQuestions());
    setLiveSessions(dbStore.listActiveLiveSessions());
    setAssessments(dbStore.listAssessments());
  };

  useEffect(() => {
    loadData();
    return subscribeDatabase(loadData);
  }, []);

  const isStudent = currentUser?.role === "student";

  // Per-user scoped questions: students ONLY see their own personal questions
  const scopedQuestions = useMemo(() => {
    if (!currentUser) return [];
    if (isStudent) {
      return questions.filter(
        (q) =>
          q.student_code === currentUser.identifier ||
          q.owner_id === currentUser.id
      );
    }
    return questions;
  }, [questions, currentUser, isStudent]);

  // Active mentor-hosted live rooms relevant to this user
  const visibleLiveRooms = useMemo(() => {
    if (!currentUser) return [];
    if (isStudent) {
      return liveSessions.filter(
        (s) =>
          !s.target_student_code ||
          s.target_student_code === currentUser.identifier
      );
    }
    return liveSessions;
  }, [liveSessions, currentUser, isStudent]);

  // Personal learning progress stats for students
  const personalStats = useMemo(() => {
    if (!currentUser || !isStudent) return null;
    const myAssessments = assessments.filter(
      (a) => a.student_code === currentUser.identifier
    );
    const pretest = myAssessments.find((a) => a.test_type === "pretest");
    const posttest = myAssessments.find((a) => a.test_type === "posttest");
    const solvedCount = scopedQuestions.filter(
      (q) => q.status === "solved"
    ).length;
    return {
      totalQuestions: scopedQuestions.length,
      solvedCount,
      sheetsCompleted: currentUser.completed_sheets.length,
      preScore: pretest ? Math.round((pretest.total_score / pretest.total_questions) * 100) : null,
      postScore: posttest ? Math.round((posttest.total_score / posttest.total_questions) * 100) : null,
      streak: currentUser.streak_days,
    };
  }, [currentUser, isStudent, assessments, scopedQuestions]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-teal-800">
            <Layers className="h-3.5 w-3.5" />
            <span>
              {isStudent
                ? t(
                    lang,
                    `Kişisel Öğrenci Çalışma Alanı • ${currentUser?.identifier} (${currentUser?.grade})`,
                    `Personal Student Workspace • ${currentUser?.identifier} (${currentUser?.grade})`
                  )
                : t(
                    lang,
                    "Mentor Önizleme Modu • Tüm Anonim Soru Havuzu",
                    "Mentor Preview Mode • Full Anonymized Question Pool"
                  )}
            </span>
          </div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
            {isStudent
              ? t(
                  lang,
                  `Hoş Geldin ${currentUser?.identifier} — Kişisel Matematik Panelin`,
                  `Welcome ${currentUser?.identifier} — Personal Math Dashboard`
                )
              : t(
                  lang,
                  "Öğrenci Soru Yükleme ve Ders Paneli",
                  "Student Question-Upload Dashboard"
                )}
          </h1>
          <p className="text-xs text-slate-600">
            {isStudent
              ? t(
                  lang,
                  "Burada yalnızca kendi yüklediğin soruları, sana özel Hint-First kartlarını ve mentorların başlattığı canlı dersleri görürsün. Canlı ders başlatma yetkisi yalnızca mentorlardadır.",
                  "Only your own questions, Hint-First cards, and mentor-hosted live rooms appear here. Live class hosting is mentor-only."
                )
              : t(
                  lang,
                  "Mentor hesabıyla öğrenci deneyimini önizliyorsunuz. Soru eşleştirme ve canlı ders yönetimi için Mentor Panosunu kullanın.",
                  "Previewing student dashboard as a mentor. Use Tutor Hub to claim questions and start live rooms."
                )}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {!isStudent && (
            <Link
              href="/tutor"
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-indigo-800"
            >
              <UserCheck className="h-3.5 w-3.5" />
              {t(lang, "Mentor Panosuna Geç", "Open Tutor Hub")}
            </Link>
          )}
          <Link
            href="/materials"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <BookOpen className="h-3.5 w-3.5 text-teal-700" />
            {t(lang, "Hint-First Föyler", "Hint-First Sheets")}
          </Link>
          {isStudent && (
            <Link
              href="/assessment"
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100"
            >
              <ClipboardCheck className="h-3.5 w-3.5" />
              {personalStats?.preScore !== null &&
              personalStats?.postScore !== null
                ? t(lang, "Gelişim Karnem & Memnuniyet", "Progress & Satisfaction")
                : t(lang, "Testlerim & SUS", "My Tests & SUS")}
            </Link>
          )}
        </div>
      </div>

      {/* Khan-Academy-Style Personal Learning Progress Strip (For Logged-In Students) */}
      {isStudent && personalStats && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4">
            <div className="flex items-center justify-between text-xs font-bold text-emerald-900">
              <span>{t(lang, "Veli Onay Durumu", "Guardian Consent")}</span>
              <ShieldCheck className="h-4 w-4 text-emerald-700" />
            </div>
            <p className="mt-1.5 font-mono text-base font-extrabold text-emerald-950">
              {currentUser?.consent_code}
            </p>
            <p className="mt-0.5 font-mono text-[10px] text-emerald-800">
              {currentUser?.guardian_verified_hash}
            </p>
          </div>

          <div className="rounded-xl border border-teal-200 bg-white p-4 shadow-xs">
            <div className="flex items-center justify-between text-xs font-bold text-slate-700">
              <span>{t(lang, "Kişisel Soru Takibin", "Your Questions")}</span>
              <Sparkles className="h-4 w-4 text-teal-700" />
            </div>
            <p className="mt-1.5 text-2xl font-extrabold text-slate-900">
              {personalStats.solvedCount} / {personalStats.totalQuestions}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500">
              {t(lang, "çözülen / yüklenen soru", "solved / uploaded")}
            </p>
          </div>

          <div className="rounded-xl border border-indigo-200 bg-white p-4 shadow-xs">
            <div className="flex items-center justify-between text-xs font-bold text-slate-700">
              <span>{t(lang, "PDF Föy İlerlemen", "PDF Sheet Mastery")}</span>
              <Award className="h-4 w-4 text-indigo-600" />
            </div>
            <p className="mt-1.5 text-2xl font-extrabold text-slate-900">
              {personalStats.sheetsCompleted} / 3
            </p>
            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-indigo-600 transition-all"
                style={{
                  width: `${Math.round((personalStats.sheetsCompleted / 3) * 100)}%`,
                }}
              />
            </div>
          </div>

          <div className="rounded-xl border border-amber-200 bg-white p-4 shadow-xs">
            <div className="flex items-center justify-between text-xs font-bold text-slate-700">
              <span>{t(lang, "Pre → Post & Seri", "Pre → Post & Streak")}</span>
              <Flame className="h-4 w-4 text-amber-600" />
            </div>
            <p className="mt-1.5 text-lg font-extrabold text-slate-900">
              {personalStats.preScore !== null
                ? `${personalStats.preScore} → ${personalStats.postScore ?? "—"}`
                : t(lang, "Pre-Test Bekliyor", "Pre-Test Pending")}
            </p>
            <p className="mt-0.5 text-[11px] text-amber-800">
              🔥 {personalStats.streak} {t(lang, "gün çalışma serisi", "day streak")}
            </p>
          </div>
        </div>
      )}

      {/* Main Layout */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-8">
          <div className="wf-only w-full items-center justify-between rounded border-2 border-slate-900 bg-slate-100 px-3 py-1.5 font-mono text-[11px] font-bold text-slate-900">
            <span>PRIMARY LEARNING WORKSPACE (FOCUS ZONE • ZERO ADS)</span>
            <span>8 / 12 COLS</span>
          </div>

          <QuestionUploadForm onCreated={loadData} />

          {/* Mentor-Hosted Active Live Rooms Lobby */}
          <div className="wf-card space-y-3 rounded-xl border border-teal-200 bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <Radio className="h-4 w-4 text-rose-600" />
                {t(
                  lang,
                  "Mentorların Açtığı Aktif Canlı Dersler (Katılımcı Lobisi)",
                  "Active Mentor-Hosted Live Lessons (Join Lobby)"
                )}
              </h2>
              <span className="rounded-full bg-rose-50 px-2.5 py-0.5 text-[11px] font-bold text-rose-700">
                {visibleLiveRooms.length} {t(lang, "aktif oda", "live rooms")}
              </span>
            </div>

            {visibleLiveRooms.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-4 text-center text-xs text-slate-600">
                <p className="font-semibold text-slate-700">
                  {t(
                    lang,
                    "Şu an senin için açık bir canlı ders odası bulunmuyor.",
                    "No active mentor-hosted live room for you right now."
                  )}
                </p>
                <p className="mt-1 text-[11px] text-slate-500">
                  {t(
                    lang,
                    "Bir mentor sorunu üstlenip canlı dersi başlattığında burada otomatik görünecek ve üst çubuktaki 🔔 bildirimine düşecektir.",
                    "As soon as a mentor starts a live room for your question, it appears here and triggers a 🔔 notification."
                  )}
                </p>
              </div>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {visibleLiveRooms.map((room) => {
                  const matchedQ = questions.find(
                    (q) => q.id === room.question_id
                  );
                  const joinHref =
                    matchedQ?.session_link &&
                    matchedQ.session_link.includes("key=")
                      ? matchedQ.session_link
                      : `/room?room=${room.room_code}&questionId=${room.question_id}`;
                  return (
                    <div
                      key={room.room_code}
                      className="space-y-2 rounded-xl border border-teal-300 bg-teal-50/50 p-3.5"
                    >
                      <div className="flex items-center justify-between text-[11px] font-bold">
                        <span className="inline-flex items-center gap-1 rounded bg-rose-600 px-2 py-0.5 text-white">
                          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" />
                          CANLI • {room.room_code}
                        </span>
                        <span className="font-mono text-teal-900">
                          #{room.question_id}
                        </span>
                      </div>
                      <div className="line-clamp-2 text-xs font-bold text-slate-900">
                        {room.question_title}
                      </div>
                      <div className="text-[11px] text-slate-600">
                        Mentor: <strong>{room.tutor_name}</strong> •{" "}
                        {TOPIC_LABELS[room.topic]?.[lang]}
                      </div>
                      <Link
                        href={joinHref}
                        className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-xs font-bold text-white hover:bg-slate-800"
                      >
                        <Video className="h-3.5 w-3.5" />
                        {t(lang, "Canlı Derse Katıl", "Join Live Lesson")}
                      </Link>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Personal Scoped Question Pool */}
          <div className="wf-card space-y-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <CalendarClock className="h-4 w-4 text-teal-700" />
                {isStudent
                  ? t(
                      lang,
                      `Kişisel Soru Havuzun (${currentUser?.identifier})`,
                      `Your Personal Question Pool (${currentUser?.identifier})`
                    )
                  : t(
                      lang,
                      "Canlı Soru Havuzu (Tüm Anonim Kodlar)",
                      "Live Question Pool (All Anonymized Codes)"
                    )}
              </h2>
              <span className="text-xs text-slate-500">
                {scopedQuestions.length} {t(lang, "soru", "questions")}
              </span>
            </div>

            {scopedQuestions.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center text-xs text-slate-500">
                {t(
                  lang,
                  "Henüz soru yüklemedin. Yukarıdaki formdan ilk matematik sorunu yükleyerek başla!",
                  "You haven't uploaded any questions yet. Submit your first math question above!"
                )}
              </div>
            ) : (
              <div className="space-y-3">
                {scopedQuestions.map((q) => {
                  const mode = q.delivery_mode ?? "live_45";
                  const cardOpen = openAsyncCardId === q.id;
                  const activeRoomForQ = visibleLiveRooms.find(
                    (r) => r.question_id === q.id
                  );

                  return (
                    <div
                      key={q.id}
                      className="space-y-2.5 rounded-xl border border-slate-200 p-3"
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
                            <span className="rounded border border-teal-200 bg-teal-50 px-2 py-0.5 font-semibold text-teal-800">
                              {TOPIC_LABELS[q.topic]?.[lang] ?? q.topic}
                            </span>
                            <span className="rounded border border-amber-200 bg-amber-50 px-2 py-0.5 font-semibold text-amber-900">
                              {STUCK_CATEGORY_LABELS[q.stuck_category]?.[lang]}
                            </span>
                            {mode !== "live_45" && (
                              <span className="rounded border border-indigo-200 bg-indigo-50 px-2 py-0.5 font-semibold text-indigo-800">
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
                            {q.assigned_tutor
                              ? ` • Mentor: ${q.assigned_tutor}`
                              : ""}
                          </div>
                        </div>
                        <div className="flex shrink-0 flex-col gap-1.5">
                          {activeRoomForQ ? (
                            <Link
                              href={`/room?room=${activeRoomForQ.room_code}&questionId=${q.id}`}
                              className="rounded-lg bg-teal-700 px-3 py-1.5 text-center text-xs font-bold text-white hover:bg-teal-800"
                            >
                              {t(lang, "Canlı Derse Katıl", "Join Live Room")}
                            </Link>
                          ) : (
                            <Link
                              href={`/room?questionId=${q.id}`}
                              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-center text-xs font-semibold text-slate-800 hover:bg-slate-50"
                            >
                              {isStudent
                                ? t(lang, "Tahtayı İncele", "View Board")
                                : t(lang, "Tahtada Aç", "Open on Board")}
                            </Link>
                          )}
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
                        <div className="space-y-2 rounded-xl border border-amber-200 bg-amber-50/50 p-3.5 text-xs">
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
                          <div className="rounded-lg border border-amber-100 bg-white p-2.5">
                            <strong className="text-amber-900">
                              1. İpucu:{" "}
                            </strong>
                            <MathText text={q.async_hint_card.hint1} />
                          </div>
                          <div className="rounded-lg border border-teal-100 bg-white p-2.5">
                            <strong className="text-teal-900">
                              2. İpucu:{" "}
                            </strong>
                            <MathText text={q.async_hint_card.hint2} />
                          </div>
                          <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5">
                            <strong className="mb-1 block text-slate-900">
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
            )}
          </div>
        </div>

        {/* Side Rail */}
        <aside className="space-y-4 lg:col-span-4">
          <div className="wf-card space-y-2.5 rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4">
            <div className="flex items-center gap-2 text-xs font-bold text-emerald-950">
              <Lock className="h-4 w-4 text-emerald-700" />
              {t(
                lang,
                "Çocuk Güvenliği & Rol Koruması",
                "Child Safety & Role Protection"
              )}
            </div>
            <ul className="space-y-1.5 text-[11px] leading-relaxed text-emerald-900">
              <li>
                •{" "}
                {t(
                  lang,
                  "Öğrenci ve veli ad-soyadları veritabanında asla tutulmaz (Zero-PII).",
                  "Student and guardian real names are never stored (Zero-PII)."
                )}
              </li>
              <li>
                •{" "}
                {t(
                  lang,
                  "Her öğrenci yalnızca kendi sorularını ve kendi test sonuçlarını görür.",
                  "Each student only sees their own questions and assessment scores."
                )}
              </li>
              <li>
                •{" "}
                {t(
                  lang,
                  "Canlı ders odalarını yalnızca doğrulanmış üniversiteli mentorlar başlatabilir.",
                  "Only verified university mentors can start live lesson rooms."
                )}
              </li>
            </ul>
          </div>

          <div className="wf-zone space-y-4 rounded-2xl border-2 border-dashed border-amber-300 bg-amber-50/40 p-4">
            <div className="space-y-1 border-b border-amber-200/80 pb-3">
              <div className="inline-flex items-center gap-1.5 rounded bg-amber-100 px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-amber-900">
                <Sparkles className="h-3 w-3" />
                {t(
                  lang,
                  "FAZ 2 • Sürdürülebilirlik Konsept Alanı",
                  "PHASE 2 • Sustainability Concept Rail"
                )}
              </div>
              <h2 className="pt-1 text-sm font-bold text-slate-900">
                {t(
                  lang,
                  "Pilot Sonrası Destekçi Modeli (İzole)",
                  "Post-Pilot Partner Model (Isolated)"
                )}
              </h2>
              <p className="text-[11px] leading-relaxed text-slate-600">
                {t(
                  lang,
                  "8 haftalık pilot %100 gönüllü yürütülür. Vakıf/yayınevi destek kartları ana çalışma akışından ayrı bu yan kolonda konumlandırılmıştır.",
                  "The 8-week pilot runs 100% voluntarily. Partner cards remain strictly isolated from Live Rooms."
                )}
              </p>
            </div>

            <div className="space-y-3">
              {FUTURE_PARTNER_CONCEPTS.map((sp) => (
                <div
                  key={sp.name}
                  className="wf-card space-y-1.5 rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-900">
                      {sp.name}
                    </span>
                    <HeartHandshake className="h-4 w-4 shrink-0 text-teal-700" />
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

            <div className="flex items-start gap-2 rounded-xl border border-slate-200 bg-white p-3 text-[11px] text-slate-600">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" />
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

export default function StudentDashboardPage() {
  return (
    <RouteGuard
      allowedRoles={["student", "tutor"]}
      pageTitleTr="Öğrenci Paneli"
      pageTitleEn="Student Dashboard"
    >
      <StudentDashboardContent />
    </RouteGuard>
  );
}
