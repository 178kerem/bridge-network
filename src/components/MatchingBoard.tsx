"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Download,
  Kanban,
  Table2,
  UserCheck,
  Video,
} from "lucide-react";
import { useAppContext } from "./AppProvider";
import {
  DIFFICULTY_LABELS,
  STATUS_LABELS,
  STUCK_CATEGORY_LABELS,
  t,
  TOPIC_LABELS,
} from "@/lib/i18n";
import { dbStore } from "@/lib/store";
import type { QuestionItem, QuestionStatus, TopicKey } from "@/types";

interface MatchingBoardProps {
  questions: QuestionItem[];
  onUpdated: () => void;
}

const TUTORS = [
  "Kerem Anıl Kol",
  "Ayça Gökmen",
  "Şerife Sude Avanoğlu",
  "Pilot Mentor #4",
  "Pilot Mentor #5",
];

const COLUMNS: QuestionStatus[] = ["queue", "matched", "in_session", "solved"];

export function MatchingBoard({ questions, onUpdated }: MatchingBoardProps) {
  const { lang } = useAppContext();
  const [viewMode, setViewMode] = useState<"kanban" | "table">("kanban");
  const [topicFilter, setTopicFilter] = useState<TopicKey | "all">("all");
  const [activeTutor, setActiveTutor] = useState(TUTORS[0]);

  const filtered =
    topicFilter === "all"
      ? questions
      : questions.filter((q) => q.topic === topicFilter);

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
          <select
            value={activeTutor}
            onChange={(e) => setActiveTutor(e.target.value)}
            className="rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs font-medium"
            title="Active Tutor Profile"
          >
            {TUTORS.map((name) => (
              <option key={name} value={name}>
                {t(lang, "Aktif Mentor:", "Acting Tutor:")} {name}
              </option>
            ))}
          </select>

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

                      <div className="inline-block rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-900 border border-amber-200">
                        {STUCK_CATEGORY_LABELS[q.stuck_category]?.[lang]}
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
                          <button
                            type="button"
                            onClick={() => updateQuestion(q.id, "matched", activeTutor)}
                            className="inline-flex w-full items-center justify-center gap-1 rounded-md bg-slate-900 px-2 py-1.5 text-[11px] font-semibold text-white hover:bg-slate-800"
                          >
                            <UserCheck className="h-3 w-3" />
                            {t(lang, "Soruyu Üstlen", "Claim Question")}
                          </button>
                        )}

                        {col === "matched" && (
                          <button
                            type="button"
                            onClick={() =>
                              updateQuestion(
                                q.id,
                                "in_session",
                                q.assigned_tutor ?? activeTutor
                              )
                            }
                            className="inline-flex w-full items-center justify-center gap-1 rounded-md bg-teal-700 px-2 py-1.5 text-[11px] font-semibold text-white hover:bg-teal-800"
                          >
                            <Video className="h-3 w-3" />
                            {t(lang, "Canlı Oturumu Başlat", "Start Live Session")}
                          </button>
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
    </div>
  );
}
