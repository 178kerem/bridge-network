"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  BarChart3,
  CheckCircle2,
  Download,
  Edit3,
  Printer,
  Save,
  Sparkles,
  TrendingUp,
  Users,
} from "lucide-react";
import { useAppContext } from "@/components/AppProvider";
import { t } from "@/lib/i18n";
import { dbStore, subscribeDatabase } from "@/lib/store";
import type {
  AssessmentSubmission,
  AttendanceRecord,
  SatisfactionResponse,
  SurveyTopic,
} from "@/types";

export default function AnalyticsPage() {
  const { lang } = useAppContext();
  const [topics, setTopics] = useState<SurveyTopic[]>([]);
  const [assessments, setAssessments] = useState<AssessmentSubmission[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [satisfaction, setSatisfaction] = useState<SatisfactionResponse[]>([]);

  const [editMode, setEditMode] = useState(false);
  const [respondentsDraft, setRespondentsDraft] = useState(42);
  const [votesDraft, setVotesDraft] = useState<Record<string, number>>({});
  const [savedBanner, setSavedBanner] = useState("");

  const loadAll = () => {
    const surveyList = dbStore.listSurveyTopics();
    setTopics(surveyList);
    setAssessments(dbStore.listAssessments());
    setAttendance(dbStore.listAttendance());
    setSatisfaction(dbStore.listSatisfaction());
    if (surveyList.length > 0) {
      setRespondentsDraft(surveyList[0].total_respondents);
      const map: Record<string, number> = {};
      surveyList.forEach((item) => {
        map[item.topic_key] = item.difficulty_votes;
      });
      setVotesDraft(map);
    }
  };

  useEffect(() => {
    loadAll();
    return subscribeDatabase(loadAll);
  }, []);

  const totalRespondents = topics[0]?.total_respondents ?? 42;
  const topThree = topics.slice(0, 3);

  // Paired Pre-Test vs Post-Test Metrics (Strictly Anonymized by student_code)
  const pairedData = useMemo(() => {
    const preMap = new Map<string, AssessmentSubmission>();
    const postMap = new Map<string, AssessmentSubmission>();

    assessments.forEach((a) => {
      if (a.test_type === "pretest" && !preMap.has(a.student_code)) {
        preMap.set(a.student_code, a);
      }
      if (a.test_type === "posttest" && !postMap.has(a.student_code)) {
        postMap.set(a.student_code, a);
      }
    });

    const codes = Array.from(new Set([...preMap.keys(), ...postMap.keys()])).sort();
    return codes.map((code) => {
      const pre = preMap.get(code);
      const post = postMap.get(code);
      const prePct = pre
        ? Math.round((pre.total_score / Math.max(1, pre.total_questions)) * 100)
        : null;
      const postPct = post
        ? Math.round((post.total_score / Math.max(1, post.total_questions)) * 100)
        : null;
      return {
        student_code: code,
        grade: pre?.grade ?? post?.grade ?? "",
        prePct,
        postPct,
        gain: prePct !== null && postPct !== null ? postPct - prePct : null,
      };
    });
  }, [assessments]);

  const impactSummary = useMemo(() => {
    const pairedValid = pairedData.filter((d) => d.gain !== null);
    const avgPre =
      pairedValid.length > 0
        ? Math.round(
            pairedValid.reduce((s, d) => s + (d.prePct ?? 0), 0) / pairedValid.length
          )
        : 0;
    const avgPost =
      pairedValid.length > 0
        ? Math.round(
            pairedValid.reduce((s, d) => s + (d.postPct ?? 0), 0) / pairedValid.length
          )
        : 0;
    const avgGain = avgPost - avgPre;

    const totalSlots = attendance.length * 3;
    const attendedSlots = attendance.reduce(
      (s, r) =>
        s +
        (r.week5_attended ? 1 : 0) +
        (r.week6_attended ? 1 : 0) +
        (r.week7_attended ? 1 : 0),
      0
    );
    const attendancePct =
      totalSlots > 0 ? Math.round((attendedSlots / totalSlots) * 100) : 0;

    const avgSatisfaction =
      satisfaction.length > 0
        ? Number(
            (
              satisfaction.reduce((s, r) => s + r.overall_rating, 0) /
              satisfaction.length
            ).toFixed(2)
          )
        : 0;
    const avgSus =
      satisfaction.length > 0
        ? Math.round(
            satisfaction.reduce((s, r) => s + r.sus_score, 0) / satisfaction.length
          )
        : 0;

    return { avgPre, avgPost, avgGain, attendancePct, avgSatisfaction, avgSus };
  }, [pairedData, attendance, satisfaction]);

  const handleSaveSurvey = () => {
    dbStore.updateSurveyTopics(respondentsDraft, votesDraft);
    setEditMode(false);
    setSavedBanner(
      t(
        lang,
        "Week 2 anket verileri güncellendi ve öncelik sırası yeniden hesaplandı!",
        "Week 2 survey counts saved and topic priority rankings recalculated!"
      )
    );
    loadAll();
  };

  const exportWeek8ImpactCsv = () => {
    const header = [
      "Anonymous Student Code",
      "Grade",
      "Pre-Test (%)",
      "Post-Test (%)",
      "Gain (Percentage Points)",
      "Week 5 Attended",
      "Week 6 Attended",
      "Week 7 Attended",
    ];
    const attMap = new Map(attendance.map((a) => [a.student_code, a]));
    const rows = pairedData.map((d) => {
      const att = attMap.get(d.student_code);
      return [
        d.student_code,
        d.grade,
        d.prePct ?? "",
        d.postPct ?? "",
        d.gain ?? "",
        att?.week5_attended ? "Yes" : "No",
        att?.week6_attended ? "Yes" : "No",
        att?.week7_attended ? "Yes" : "No",
      ];
    });
    const csv = [header, ...rows]
      .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(","))
      .join("\n");

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "kopru-agi-week8-anonymized-impact.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="no-print flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="flex items-center gap-1.5 text-xs font-semibold text-teal-800">
            <BarChart3 className="h-3.5 w-3.5" />
            <span>
              {t(
                lang,
                "Week 2 İhtiyaç Analizi & Week 8 İstatistiksel Etki Değerlendirmesi (Anonim)",
                "Week 2 Needs Analysis & Week 8 Statistical Impact Evaluation (Anonymized)"
              )}
            </span>
          </div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
            {t(lang, "Anket Önceliklendirme & Pilot Etki Panosu", "Survey Prioritization & Pilot Impact Dashboard")}
          </h1>
          <p className="text-xs text-slate-600">
            {t(
              lang,
              "Tüm öğrenci kayıtları STD-XX anonim kodlarıyla analiz edilir; proje formundaki 3 temel ölçüt (+15 puan artış, %75 katılım, 4/5 memnuniyet) canlı takip edilir.",
              "All cohort records are analyzed strictly via anonymous STD-XX codes against our 3 impact targets (+15pp gain, ≥75% attendance, ≥4/5 satisfaction)."
            )}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setEditMode((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Edit3 className="h-3.5 w-3.5" />
            {editMode
              ? t(lang, "Düzenlemeyi Kapat", "Close Editor")
              : t(lang, "Anket Sayılarını Düzenle", "Edit Survey Numbers")}
          </button>
          <button
            type="button"
            onClick={exportWeek8ImpactCsv}
            className="inline-flex items-center gap-1.5 rounded-lg border border-teal-300 bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-900 hover:bg-teal-100"
          >
            <Download className="h-3.5 w-3.5" />
            {t(lang, "Week 8 Etki CSV", "Export Impact CSV")}
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
          >
            <Printer className="h-3.5 w-3.5" />
            PDF
          </button>
        </div>
      </div>

      {/* =================================================================
          PART 1: WEEK 8 MEASURABLE IMPACT INDICATORS (3 TARGETS)
         ================================================================= */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <TrendingUp className="h-4 w-4 text-teal-700" />
          <h2 className="text-base font-bold text-slate-900">
            {t(lang, "Week 8 Etki Göstergeleri (3 Hedef Ölçüm)", "Week 8 Expected Impact Indicators (3 Targets)")}
          </h2>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          <div className="wf-card rounded-xl border border-teal-200 bg-white p-5 shadow-sm space-y-1.5">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
              <span>{t(lang, "1. Akademik Gelişim (Pre → Post)", "1. Academic Gain (Pre → Post)")}</span>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                  impactSummary.avgGain >= 15
                    ? "bg-emerald-100 text-emerald-800"
                    : "bg-amber-100 text-amber-800"
                }`}
              >
                {t(lang, "Hedef: ≥ +15 puan", "Target: ≥ +15 pp")}
              </span>
            </div>
            <div className="text-3xl font-bold text-teal-700">
              {impactSummary.avgGain >= 0 ? `+${impactSummary.avgGain}` : impactSummary.avgGain} puan
            </div>
            <p className="text-xs text-slate-600">
              Pre-Test Ort: <strong>%{impactSummary.avgPre}</strong> → Post-Test Ort:{" "}
              <strong>%{impactSummary.avgPost}</strong>
            </p>
          </div>

          <div className="wf-card rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-1.5">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
              <span>{t(lang, "2. Öğrenci Katılım & Devamlılık", "2. Participation & Retention")}</span>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                  impactSummary.attendancePct >= 75
                    ? "bg-emerald-100 text-emerald-800"
                    : "bg-amber-100 text-amber-800"
                }`}
              >
                {t(lang, "Hedef: ≥ %75", "Target: ≥ 75%")}
              </span>
            </div>
            <div className="text-3xl font-bold text-slate-900">
              %{impactSummary.attendancePct}
            </div>
            <p className="text-xs text-slate-600">
              {t(
                lang,
                `Week 5–7 canlı oturumları (${attendance.length} anonim öğrenci)`,
                `Weeks 5–7 live sessions (${attendance.length} anonymized students)`
              )}
            </p>
          </div>

          <div className="wf-card rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-1.5">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
              <span>{t(lang, "3. Memnuniyet & SUS Kullanılabilirlik", "3. Satisfaction & SUS Usability")}</span>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                  impactSummary.avgSatisfaction >= 4
                    ? "bg-emerald-100 text-emerald-800"
                    : "bg-amber-100 text-amber-800"
                }`}
              >
                {t(lang, "Hedef: ≥ 4.0 / 5", "Target: ≥ 4.0 / 5")}
              </span>
            </div>
            <div className="text-3xl font-bold text-slate-900">
              {impactSummary.avgSatisfaction} / 5
            </div>
            <p className="text-xs text-slate-600">
              SUS Ortalaması: <strong>{impactSummary.avgSus} / 100</strong> ({satisfaction.length}{" "}
              {t(lang, "anonim yanıt", "anon responses")})
            </p>
          </div>
        </div>

        {/* Paired Pre vs Post Chart & Interactive Weekly Attendance Table */}
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="wf-card lg:col-span-7 rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
            <h3 className="text-sm font-bold text-slate-900">
              {t(
                lang,
                "Eşleştirilmiş Pre-Test vs. Post-Test Gelişimi (Anonim STD Kodları)",
                "Paired Pre-Test vs. Post-Test Score Gains (Anonymized STD Codes)"
              )}
            </h3>
            <div className="space-y-3">
              {pairedData.map((row) => (
                <div key={row.student_code} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono font-bold text-slate-900">
                      {row.student_code}{" "}
                      <span className="font-sans font-normal text-slate-500">
                        ({row.grade})
                      </span>
                    </span>
                    <span className="font-mono text-xs">
                      Pre: <strong>{row.prePct ?? "—"}%</strong> → Post:{" "}
                      <strong className="text-teal-800">{row.postPct ?? "—"}%</strong>{" "}
                      {row.gain !== null && (
                        <span className="ml-1 rounded bg-emerald-50 px-1.5 py-0.5 font-bold text-emerald-800">
                          {row.gain >= 0 ? `+${row.gain}` : row.gain} pp
                        </span>
                      )}
                    </span>
                  </div>
                  <div className="space-y-1">
                    <div className="h-2 w-full rounded-full bg-slate-100">
                      <div
                        className="h-2 rounded-full bg-slate-400"
                        style={{ width: `${row.prePct ?? 0}%` }}
                      />
                    </div>
                    <div className="h-2.5 w-full rounded-full bg-slate-100">
                      <div
                        className="h-2.5 rounded-full bg-teal-700"
                        style={{ width: `${row.postPct ?? 0}%` }}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="wf-card lg:col-span-5 rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                {t(lang, "Haftalık Canlı Katılım Takibi (Week 5–7)", "Weekly Live Attendance Tracker (Weeks 5–7)")}
              </h3>
              <span className="text-[11px] font-semibold text-teal-800">
                {t(lang, "Tıkla & Güncelle", "Click to toggle")}
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                    <th className="px-2 py-2">STD ID</th>
                    <th className="px-2 py-2 text-center">W5</th>
                    <th className="px-2 py-2 text-center">W6</th>
                    <th className="px-2 py-2 text-center">W7</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {attendance.map((row) => (
                    <tr key={row.student_code}>
                      <td className="px-2 py-2 font-mono font-bold text-slate-900">
                        {row.student_code}
                      </td>
                      {(["week5_attended", "week6_attended", "week7_attended"] as const).map(
                        (weekKey) => (
                          <td key={weekKey} className="px-2 py-2 text-center">
                            <button
                              type="button"
                              onClick={() => {
                                dbStore.toggleAttendance(row.student_code, weekKey);
                                loadAll();
                              }}
                              className={`h-6 w-6 rounded-md text-xs font-bold transition-colors ${
                                row[weekKey]
                                  ? "bg-teal-700 text-white"
                                  : "border border-slate-300 bg-slate-50 text-slate-400"
                              }`}
                            >
                              {row[weekKey] ? "✓" : "–"}
                            </button>
                          </td>
                        )
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>

      {/* =================================================================
          PART 2: WEEK 2 MATH NEEDS SURVEY PRIORITIZATION
         ================================================================= */}
      {savedBanner && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-900">
          <CheckCircle2 className="h-4 w-4" />
          {savedBanner}
        </div>
      )}

      {editMode && (
        <div className="no-print rounded-xl border-2 border-teal-500 bg-teal-50/40 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-slate-900">
              {t(lang, "Week 2 Anket Yanıt Sayılarını Güncelle", "Update Week 2 Survey Response Counts")}
            </h2>
            <div className="flex items-center gap-2 text-xs">
              <label className="font-semibold text-slate-700">
                {t(lang, "Toplam Katılımcı (n):", "Total Respondents (n):")}
              </label>
              <input
                type="number"
                min={1}
                value={respondentsDraft}
                onChange={(e) => setRespondentsDraft(Number(e.target.value))}
                className="w-20 rounded-lg border border-slate-300 bg-white px-2.5 py-1 font-mono text-xs font-bold"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {topics.map((item) => (
              <div
                key={item.topic_key}
                className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white p-3"
              >
                <span className="text-xs font-medium text-slate-800">
                  {lang === "tr" ? item.label_tr : item.label_en}
                </span>
                <input
                  type="number"
                  min={0}
                  max={respondentsDraft}
                  value={votesDraft[item.topic_key] ?? item.difficulty_votes}
                  onChange={(e) =>
                    setVotesDraft((prev) => ({
                      ...prev,
                      [item.topic_key]: Number(e.target.value),
                    }))
                  }
                  className="w-16 rounded border border-slate-300 px-2 py-1 text-right font-mono text-xs font-bold"
                />
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={handleSaveSurvey}
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-xs font-bold text-white hover:bg-teal-800"
          >
            <Save className="h-3.5 w-3.5" />
            {t(lang, "Verileri Kaydet ve Grafiği Güncelle", "Save & Recalculate Chart")}
          </button>
        </div>
      )}

      <section className="space-y-4">
        <h2 className="text-base font-bold text-slate-900">
          {t(lang, "Week 2 Anket Sonuçları: Öncelikli 3 YKS Konusu", "Week 2 Math Needs Survey: Top 3 Prioritized Topics")}
        </h2>

        <div className="grid gap-4 md:grid-cols-3">
          {topThree.map((item, idx) => {
            const pct = Math.round(
              (item.difficulty_votes / Math.max(1, item.total_respondents)) * 100
            );
            return (
              <div
                key={item.topic_key}
                className="wf-card rounded-xl border border-teal-200 bg-white p-5 shadow-sm space-y-2"
              >
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1 rounded-full bg-teal-700 px-2.5 py-0.5 text-[11px] font-bold text-white">
                    <Sparkles className="h-3 w-3" />
                    {t(lang, `Öncelik #${idx + 1}`, `Priority #${idx + 1}`)}
                  </span>
                  <span className="font-mono text-lg font-bold text-teal-800">
                    %{pct}
                  </span>
                </div>
                <h3 className="text-sm font-bold text-slate-900">
                  {lang === "tr" ? item.label_tr : item.label_en}
                </h3>
                <p className="text-xs text-slate-600">
                  {item.difficulty_votes} / {item.total_respondents}{" "}
                  {t(lang, "öğrenci en zorlandığı konular arasında seçti", "students reported high difficulty")}
                </p>
              </div>
            );
          })}
        </div>

        <div className="wf-card rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="text-sm font-bold text-slate-900">
              {t(lang, "Konulara Göre Zorlanma Oranı Dağılımı", "Reported Difficulty Rate by Math Topic")}
            </h3>
            <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-700">
              <Users className="h-3.5 w-3.5" /> n = {totalRespondents}
            </span>
          </div>

          <div className="space-y-3.5">
            {topics.map((item, idx) => {
              const pct = Math.round(
                (item.difficulty_votes / Math.max(1, item.total_respondents)) * 100
              );
              const isTop3 = idx < 3;
              return (
                <div key={item.topic_key} className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2">
                      <span
                        className={`inline-flex h-5 w-5 items-center justify-center rounded font-mono text-[11px] font-bold ${
                          isTop3
                            ? "bg-teal-700 text-white"
                            : "bg-slate-200 text-slate-700"
                        }`}
                      >
                        {idx + 1}
                      </span>
                      <span className="font-semibold text-slate-900">
                        {lang === "tr" ? item.label_tr : item.label_en}
                      </span>
                      {isTop3 && (
                        <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-900">
                          {t(lang, "Pilot Odağı", "Pilot Focus")}
                        </span>
                      )}
                    </div>
                    <span className="font-mono font-bold text-slate-900">
                      {item.difficulty_votes}/{item.total_respondents} ({pct}%)
                    </span>
                  </div>
                  <div className="h-3 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full ${
                        isTop3 ? "bg-teal-700" : "bg-slate-400"
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
