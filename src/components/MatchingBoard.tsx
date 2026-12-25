"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Download,
  Kanban,
  Lightbulb,
  Table2,
  UserCheck,
  Video,
  X,
} from "lucide-react";
import { useAppContext } from "./AppProvider";
import {
  DELIVERY_MODE_LABELS,
  DIFFICULTY_LABELS,
  STATUS_LABELS,
  STUCK_CATEGORY_LABELS,
  t,
  TOPIC_LABELS,
} from "@/lib/i18n";
import { dbStore } from "@/lib/store";
import { generateRoomKey } from "@/lib/liveSync";
import type { QuestionItem, QuestionStatus, TopicKey } from "@/types";

interface MatchingBoardProps {
  questions: QuestionItem[];
  onUpdated: () => void;
}

const COLUMNS: QuestionStatus[] = ["queue", "matched", "in_session", "solved"];

export function MatchingBoard({ questions, onUpdated }: MatchingBoardProps) {
  const { lang, currentUser } = useAppContext();
  const router = useRouter();
  const [viewMode, setViewMode] = useState<"kanban" | "table">("kanban");
  const [topicFilter, setTopicFilter] = useState<TopicKey | "all">("all");
  const [onlyMine, setOnlyMine] = useState(false);
  const activeTutor = currentUser?.display_name ?? "Kerem Anıl Kol";
  const [asyncDraftQ, setAsyncDraftQ] = useState<QuestionItem | null>(null);
  const [hint1Draft, setHint1Draft] = useState("");
  const [hint2Draft, setHint2Draft] = useState("");
  const [solutionDraft, setSolutionDraft] = useState("");

  // Lesson schedule notification modal state
  const [scheduleDraftQ, setScheduleDraftQ] = useState<QuestionItem | null>(null);
  const [scheduleDate, setScheduleDate] = useState("Bu Akşam 20:30");
  const [scheduleFormat, setScheduleFormat] = useState("45 dk Küçük Grup Canlı Ders");
  const [scheduleNote, setScheduleNote] = useState("");
  const [scheduleFeedback, setScheduleFeedback] = useState("");

  const openScheduleModal = (q: QuestionItem) => {
    setScheduleDraftQ(q);
    setScheduleDate("Bu Akşam 20:30");
    setScheduleFormat(
      q.delivery_mode === "micro_weekend"
        ? "25 dk Hafta Sonu Mikro-Oturum"
        : "45 dk Küçük Grup Canlı Ders"
    );
    setScheduleNote("");
  };

  const handleSaveSchedule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!scheduleDraftQ || !currentUser || !scheduleDate.trim()) return;
    const res = dbStore.scheduleLessonNotification({
      tutor: currentUser,
      question: scheduleDraftQ,
      scheduledTimeLabel: scheduleDate.trim(),
      sessionFormatLabel: scheduleFormat,
      note: scheduleNote,
    });
    if (res.ok) {
      setScheduleFeedback(
        t(
          lang,
          `${scheduleDraftQ.student_code} öğrencisine "${scheduleDate.trim()}" ders planı bildirimi gönderildi!`,
          `Scheduled lesson notification sent to ${scheduleDraftQ.student_code} for "${scheduleDate.trim()}"!`
        )
      );
      setScheduleDraftQ(null);
      onUpdated();
      setTimeout(() => setScheduleFeedback(""), 4500);
    }
  };

  const openAsyncModal = (q: QuestionItem) => {
    setAsyncDraftQ(q);
    setHint1Draft(q.async_hint_card?.hint1 ?? "");
    setHint2Draft(q.async_hint_card?.hint2 ?? "");
    setSolutionDraft(q.async_hint_card?.solution ?? "");
  };

  const handleSaveAsyncCard = (e: React.FormEvent) => {
    e.preventDefault();
    if (!asyncDraftQ || !hint1Draft.trim() || !solutionDraft.trim()) return;
    dbStore.saveAsyncHintCard(asyncDraftQ.id, {
      hint1: hint1Draft.trim(),
      hint2: hint2Draft.trim() || "Verilenleri denklemde yerine koyarak ilk adımı kur.",
      solution: solutionDraft.trim(),
      tutor_name: activeTutor,
      created_at: new Date().toISOString(),
    });
    setAsyncDraftQ(null);
    onUpdated();
  };

  const filtered = questions.filter((q) => {
    const topicOk = topicFilter === "all" || q.topic === topicFilter;
    const ownerOk = !onlyMine || q.assigned_tutor === activeTutor;
    return topicOk && ownerOk;
  });

  const handleStartLiveForQuestion = (q: QuestionItem) => {
    if (!currentUser || currentUser.role !== "tutor") return;
    const roomCode = `KOPRU-Q${q.id}`;
    const roomKey = generateRoomKey();
    dbStore.startHostedLiveSession({
      room_code: roomCode,
      room_key: roomKey,
      question_id: q.id,
      question_title: q.title,
      topic: q.topic,
      tutor: currentUser,
      target_student_code: q.student_code,
      delivery_mode: q.delivery_mode ?? "live_45",
    });
    onUpdated();
    router.push(
      `/room?room=${roomCode}&key=${encodeURIComponent(roomKey)}&questionId=${q.id}`
    );
  };

  const updateQuestion = (
    id: number,
    status: QuestionStatus,
    assignedTutor?: string | null
  ) => {
    dbStore.updateQuestion(id, { status, assigned_tutor: assignedTutor });
    onUpdated();
  };

  const exportNotionCsv = () => {
    const header = [
      "ID",
      "Anonymous Student Code",
      "Grade",
      "Topic",
      "Difficulty",
      "Stuck Category",
      "Title",
      "Stuck Point (Hint-First)",
      "Status",
      "Assigned Tutor",
      "Created At",
    ];
    const rows = filtered.map((q) => [
      q.id,
      q.student_code,
      q.grade,
      TOPIC_LABELS[q.topic]?.en ?? q.topic,
      DIFFICULTY_LABELS[q.difficulty]?.en ?? q.difficulty,
      STUCK_CATEGORY_LABELS[q.stuck_category]?.en ?? q.stuck_category,
      q.title,
      q.stuck_point,
      STATUS_LABELS[q.status]?.en ?? q.status,
      q.assigned_tutor ?? "",
      q.created_at,
    ]);
    const csv = [header, ...rows]
      .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(","))
      .join("\n");

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "kopru-agi-anonymized-tutor-board.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="wf-card rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
        <div>
          <span className="wf-only mb-1 rounded bg-slate-900 px-1.5 py-0.5 text-[10px] font-bold text-white">
            NOTION-STYLE ANONYMIZED TUTOR MATCHING BOARD (KANBAN + TABLE)
          </span>
          <h2 className="text-base font-bold text-slate-900">
            {t(lang, "Mentor Eşleştirme ve Soru Takip Panosu (Anonim)", "Tutor-Matching & Question Tracking Board (Anonymized)")}
          </h2>
          <p className="text-xs text-slate-500">
            {t(
              lang,
              "Öğrenci adları gizlidir; her soru STD-XX kodu ve takılma türü etiketiyle listelenir.",
              "Student identities remain masked; every question displays only an STD-XX code and Hint-First diagnostic tag."
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1.5 text-xs font-bold text-indigo-900">
            <UserCheck className="h-3.5 w-3.5" />
            <span>{activeTutor}</span>
          </div>

          <button
            type="button"
            onClick={() => setOnlyMine((v) => !v)}
            className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
              onlyMine
                ? "border-teal-700 bg-teal-700 text-white"
                : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            {onlyMine
              ? t(lang, "Sadece Üstlendiklerim", "My Claimed Only")
              : t(lang, "Tüm Havuz", "All Pool")}
          </button>

          <select
            value={topicFilter}
            onChange={(e) => setTopicFilter(e.target.value as TopicKey | "all")}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium"
          >
            <option value="all">{t(lang, "Tüm Konular", "All Topics")}</option>
            {(Object.keys(TOPIC_LABELS) as TopicKey[]).map((key) => (
              <option key={key} value={key}>
                {TOPIC_LABELS[key][lang]}
              </option>
            ))}
          </select>

          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
            <button
              type="button"
              onClick={() => setViewMode("kanban")}
              className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold ${
                viewMode === "kanban" ? "bg-slate-900 text-white" : "text-slate-600"
              }`}
            >
              <Kanban className="h-3.5 w-3.5" />
              Kanban
            </button>
            <button
              type="button"
              onClick={() => setViewMode("table")}
              className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold ${
                viewMode === "table" ? "bg-slate-900 text-white" : "text-slate-600"
              }`}
            >
              <Table2 className="h-3.5 w-3.5" />
              {t(lang, "Tablo", "Table")}
            </button>
          </div>

          <button
            type="button"
            onClick={exportNotionCsv}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" />
            Notion CSV
          </button>
        </div>
      </div>

      {scheduleFeedback && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-900">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />
          <span>{scheduleFeedback}</span>
        </div>
      )}

      {viewMode === "kanban" ? (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          {COLUMNS.map((col) => {
            const items = filtered.filter((q) => q.status === col);
            return (
              <div
                key={col}
                className="flex flex-col rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2.5"
              >
                <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                  <span className="text-xs font-bold text-slate-800">
                    {STATUS_LABELS[col][lang]}
                  </span>
                  <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-bold text-slate-700 border border-slate-200">
                    {items.length}
                  </span>
                </div>

                {items.length === 0 ? (
                  <p className="py-4 text-center text-[11px] text-slate-400">
                    {t(lang, "Bu sütunda soru yok", "No questions here")}
                  </p>
                ) : (
                  items.map((q) => (
                    <div
                      key={q.id}
                      className="rounded-lg border border-slate-200 bg-white p-3 shadow-xs space-y-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-1 text-[10px]">
                        <span className="rounded bg-slate-900 px-1.5 py-0.5 font-mono font-bold text-white">
                          {q.student_code}
                        </span>
                        <span className="rounded bg-teal-50 px-1.5 py-0.5 font-semibold text-teal-800 border border-teal-200">
                          {TOPIC_LABELS[q.topic]?.[lang]}
                        </span>
                      </div>

                      <div className="text-xs font-bold text-slate-900 leading-snug">
                        {q.title}
                      </div>

                      <div className="flex flex-wrap gap-1">
                        <span className="inline-block rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-900 border border-amber-200">
                          {STUCK_CATEGORY_LABELS[q.stuck_category]?.[lang]}
                        </span>
                        {q.delivery_mode && q.delivery_mode !== "live_45" && (
                          <span className="inline-block rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-800 border border-indigo-200">
                            {DELIVERY_MODE_LABELS[q.delivery_mode][lang]}
                          </span>
                        )}
                      </div>

                      <p className="line-clamp-2 text-[11px] text-slate-600">
                        {q.stuck_point}
                      </p>

                      <div className="text-[11px] text-slate-500">
                        <div>{q.grade}</div>
                        {q.assigned_tutor && (
                          <div className="font-semibold text-teal-800">
                            Mentor: {q.assigned_tutor}
                          </div>
                        )}
                      </div>

                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {col === "queue" && (
                          <>
                            <button
                              type="button"
                              onClick={() => updateQuestion(q.id, "matched", activeTutor)}
                              className="inline-flex flex-1 items-center justify-center gap-1 rounded-md bg-slate-900 px-2 py-1.5 text-[11px] font-semibold text-white hover:bg-slate-800"
                            >
                              <UserCheck className="h-3 w-3" />
                              {t(lang, "Üstlen", "Claim")}
                            </button>
                            <button
                              type="button"
                              onClick={() => openScheduleModal(q)}
                              className="inline-flex items-center justify-center gap-1 rounded-md border border-indigo-300 bg-indigo-50 px-2 py-1.5 text-[11px] font-semibold text-indigo-900 hover:bg-indigo-100"
                              title={t(lang, "Ders Saati Planla ve Öğrenciye Bildir", "Schedule & Notify Student")}
                            >
                              <CalendarClock className="h-3 w-3" />
                              {t(lang, "Planla", "Plan")}
                            </button>
                            <button
                              type="button"
                              onClick={() => openAsyncModal(q)}
                              className="inline-flex items-center justify-center gap-1 rounded-md border border-amber-300 bg-amber-50 px-2 py-1.5 text-[11px] font-semibold text-amber-900 hover:bg-amber-100"
                              title={t(lang, "Aynı Gün Asenkron Hint-First Kartı Yaz", "Write Same-Day Async Hint Card")}
                            >
                              <Lightbulb className="h-3 w-3" />
                              {t(lang, "Kart", "Card")}
                            </button>
                          </>
                        )}

                        {col === "matched" && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleStartLiveForQuestion(q)}
                              className="inline-flex flex-1 items-center justify-center gap-1 rounded-md bg-teal-700 px-2 py-1.5 text-[11px] font-semibold text-white hover:bg-teal-800"
                            >
                              <Video className="h-3 w-3" />
                              {t(lang, "Canlı Başlat", "Start Live")}
                            </button>
                            <button
                              type="button"
                              onClick={() => openScheduleModal(q)}
                              className="inline-flex items-center justify-center gap-1 rounded-md border border-indigo-300 bg-indigo-50 px-2 py-1.5 text-[11px] font-semibold text-indigo-900 hover:bg-indigo-100"
                              title={t(lang, "Saat Planla & Bildir", "Schedule & Notify")}
                            >
                              <CalendarClock className="h-3 w-3" />
                              {t(lang, "Planla", "Plan")}
                            </button>
                          </>
                        )}

                        {col === "in_session" && (
                          <>
                            <Link
                              href={`/room?questionId=${q.id}`}
                              className="inline-flex flex-1 items-center justify-center gap-1 rounded-md bg-teal-700 px-2 py-1.5 text-[11px] font-semibold text-white hover:bg-teal-800"
                            >
                              {t(lang, "Tahtaya Gir", "Open Room")}
                              <ArrowRight className="h-3 w-3" />
                            </Link>
                            <button
                              type="button"
                              onClick={() =>
                                updateQuestion(q.id, "solved", q.assigned_tutor)
                              }
                              className="inline-flex items-center justify-center gap-1 rounded-md border border-emerald-300 bg-emerald-50 px-2 py-1.5 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100"
                            >
                              <CheckCircle2 className="h-3 w-3" />
                            </button>
                          </>
                        )}

                        {col === "solved" && (
                          <Link
                            href={`/room?questionId=${q.id}`}
                            className="inline-flex w-full items-center justify-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-100"
                          >
                            {t(lang, "Arşivi İncele", "Review Archive")}
                          </Link>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                <th className="px-3 py-2">{t(lang, "Anonim Kod", "Student ID")}</th>
                <th className="px-3 py-2">{t(lang, "Konu & Teşhis", "Topic & Diagnostic")}</th>
                <th className="px-3 py-2">{t(lang, "Soru & Takıldığı Yer", "Question & Stuck Point")}</th>
                <th className="px-3 py-2">{t(lang, "Durum", "Status")}</th>
                <th className="px-3 py-2">{t(lang, "Mentor", "Tutor")}</th>
                <th className="px-3 py-2">{t(lang, "İşlem", "Action")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((q) => (
                <tr key={q.id} className="hover:bg-slate-50">
                  <td className="px-3 py-2.5">
                    <div className="font-mono font-bold text-slate-900">{q.student_code}</div>
                    <div className="text-[11px] text-slate-500">{q.grade}</div>
                  </td>
                  <td className="px-3 py-2.5 space-y-1">
                    <div className="inline-block rounded bg-teal-50 px-2 py-0.5 text-[11px] font-semibold text-teal-800">
                      {TOPIC_LABELS[q.topic]?.[lang]}
                    </div>
                    <div className="text-[10px] text-amber-800 font-semibold">
                      {STUCK_CATEGORY_LABELS[q.stuck_category]?.[lang]}
                    </div>
                  </td>
                  <td className="px-3 py-2.5 max-w-xs">
                    <div className="font-semibold text-slate-900">{q.title}</div>
                    <div className="truncate text-[11px] text-slate-500">{q.stuck_point}</div>
                  </td>
                  <td className="px-3 py-2.5">
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                      {STATUS_LABELS[q.status]?.[lang]}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-slate-700">
                    {q.assigned_tutor ?? "—"}
                  </td>
                  <td className="px-3 py-2.5">
                    <Link
                      href={`/room?questionId=${q.id}`}
                      className="font-semibold text-teal-700 hover:underline"
                    >
                      {t(lang, "Odaya Git →", "Open Room →")}
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Lesson Schedule & Student Notification Modal */}
      {scheduleDraftQ && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleSaveSchedule}
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-xl space-y-3.5"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <div>
                <span className="rounded bg-indigo-100 px-2 py-0.5 text-[10px] font-bold text-indigo-900">
                  📅 DERS PLANLA &amp; ÖĞRENCİYE BİLDİR
                </span>
                <h3 className="mt-1 text-sm font-bold text-slate-900">
                  #{scheduleDraftQ.id} ({scheduleDraftQ.student_code}) — {scheduleDraftQ.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setScheduleDraftQ(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                {t(lang, "Planlanan Gün & Saat *", "Scheduled Date & Time *")}
              </label>
              <input
                type="text"
                required
                value={scheduleDate}
                onChange={(e) => setScheduleDate(e.target.value)}
                placeholder="Örn: Yarın 20:30 veya Cumartesi 19:00"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                {t(lang, "Oturum Formatı", "Session Format")}
              </label>
              <select
                value={scheduleFormat}
                onChange={(e) => setScheduleFormat(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
              >
                <option value="45 dk Küçük Grup Canlı Ders">45 dk Küçük Grup Canlı Ders</option>
                <option value="25 dk Hafta Sonu Mikro-Oturum">25 dk Hafta Sonu Mikro-Oturum</option>
                <option value="15 dk Hızlı Soru Çözümü">15 dk Hızlı Soru Çözümü</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                {t(lang, "Öğrenciye Kısa Not (Opsiyonel)", "Short Note for Student (Optional)")}
              </label>
              <textarea
                rows={2}
                value={scheduleNote}
                onChange={(e) => setScheduleNote(e.target.value)}
                placeholder="Örn: Derse gelmeden Polinomlar PDF föyündeki 1. örneğe göz atabilirsin."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setScheduleDraftQ(null)}
                className="rounded-xl border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700"
              >
                {t(lang, "Vazgeç", "Cancel")}
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-700 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-800"
              >
                <CalendarClock className="h-3.5 w-3.5" />
                {t(lang, "Planla & Bildirim Gönder", "Schedule & Notify")}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Fallback Plan: Same-Day Async Hint-First Card Composer Modal */}
      {asyncDraftQ && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleSaveAsyncCard}
            className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-5 shadow-xl space-y-3"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <div>
                <span className="rounded bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-950">
                  B PLANI • ASENKRON HİNT-FİRST KARTI
                </span>
                <h3 className="mt-1 text-sm font-bold text-slate-900">
                  #{asyncDraftQ.id} ({asyncDraftQ.student_code}) — {asyncDraftQ.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setAsyncDraftQ(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                1. İpucu (Kavramsal Yönlendirme — $LaTeX$ destekli) *
              </label>
              <textarea
                required
                rows={2}
                value={hint1Draft}
                onChange={(e) => setHint1Draft(e.target.value)}
                placeholder="Örn: Önce bölen olan $x^2 - x - 2$ ifadesini çarpanlarına ayır."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                2. İpucu (İlk Adım Stratejisi)
              </label>
              <textarea
                rows={2}
                value={hint2Draft}
                onChange={(e) => setHint2Draft(e.target.value)}
                placeholder="Örn: $x = 2$ yazarsak $2a + b = 5$ elde edilir."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Adım Adım Doğrulanmış Çözüm *
              </label>
              <textarea
                required
                rows={3}
                value={solutionDraft}
                onChange={(e) => setSolutionDraft(e.target.value)}
                placeholder="1. ...&#10;2. ..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setAsyncDraftQ(null)}
                className="rounded-xl border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700"
              >
                {t(lang, "Vazgeç", "Cancel")}
              </button>
              <button
                type="submit"
                className="rounded-xl bg-teal-700 px-4 py-2 text-xs font-bold text-white hover:bg-teal-800"
              >
                {t(lang, "Kartı Öğrenciye Gönder (Çözüldü)", "Publish Async Hint Card")}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
