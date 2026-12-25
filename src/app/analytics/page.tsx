"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  BarChart3,
  CheckCircle2,
  Clock,
  Download,
  Edit3,
  FileSpreadsheet,
  Info,
  Layers,
  Lightbulb,
  MessageSquareQuote,
  Printer,
  Save,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Users,
  X,
} from "lucide-react";
import { useAppContext } from "@/components/AppProvider";
import { RouteGuard } from "@/components/RouteGuard";
import { t } from "@/lib/i18n";
import { dbStore, subscribeDatabase } from "@/lib/store";
import type {
  AssessmentSubmission,
  AttendanceRecord,
  QuestionItem,
  SatisfactionResponse,
  SurveyTopic,
} from "@/types";

function AnalyticsContent() {
  const { lang } = useAppContext();
  const [topics, setTopics] = useState<SurveyTopic[]>([]);
  const [questions, setQuestions] = useState<QuestionItem[]>([]);
  const [assessments, setAssessments] = useState<AssessmentSubmission[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [satisfaction, setSatisfaction] = useState<SatisfactionResponse[]>([]);

  const [editMode, setEditMode] = useState(false);
  const [csvPreviewOpen, setCsvPreviewOpen] = useState(false);
  const [respondentsDraft, setRespondentsDraft] = useState(0);
  const [votesDraft, setVotesDraft] = useState<Record<string, number>>({});
  const [savedBanner, setSavedBanner] = useState("");

  const loadAll = () => {
    const surveyList = dbStore.listSurveyTopics();
    setTopics(surveyList);
    setQuestions(dbStore.listQuestions());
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

  const totalRespondents = topics[0]?.total_respondents ?? 0;
  const topThree = topics.slice(0, 3);

  // Unified Anonymized Cohort Matrix (Scores + Attendance + SUS/Satisfaction)
  const unifiedRows = useMemo(() => {
    const preMap = new Map<string, AssessmentSubmission>();
    const postMap = new Map<string, AssessmentSubmission>();
    const attMap = new Map(attendance.map((a) => [a.student_code, a]));
    const satMap = new Map<string, SatisfactionResponse>();

    assessments.forEach((a) => {
      if (a.test_type === "pretest" && !preMap.has(a.student_code)) {
        preMap.set(a.student_code, a);
      }
      if (a.test_type === "posttest" && !postMap.has(a.student_code)) {
        postMap.set(a.student_code, a);
      }
    });

    satisfaction.forEach((s) => {
      if (s.respondent_role === "student" && !satMap.has(s.participant_code)) {
        satMap.set(s.participant_code, s);
      }
    });

    const codes = Array.from(
      new Set([...preMap.keys(), ...postMap.keys(), ...attMap.keys()])
    ).sort();

    return codes.map((code) => {
      const pre = preMap.get(code);
      const post = postMap.get(code);
      const att = attMap.get(code);
      const sat = satMap.get(code);

      const prePct = pre
        ? Math.round((pre.total_score / Math.max(1, pre.total_questions)) * 100)
        : null;
      const postPct = post
        ? Math.round((post.total_score / Math.max(1, post.total_questions)) * 100)
        : null;

      const w5 = att?.week5_attended ?? false;
      const w6 = att?.week6_attended ?? false;
      const w7 = att?.week7_attended ?? false;
      const w56Rate = Math.round((((w5 ? 1 : 0) + (w6 ? 1 : 0)) / 2) * 100);

      return {
        student_code: code,
        grade: pre?.grade ?? post?.grade ?? att?.grade ?? "",
        preRaw: pre ? `${pre.total_score}/${pre.total_questions}` : "—",
        postRaw: post ? `${post.total_score}/${post.total_questions}` : "—",
        prePct,
        postPct,
        gain: prePct !== null && postPct !== null ? postPct - prePct : null,
        fnGain:
          pre && post ? post.functions_score - pre.functions_score : null,
        polyGain:
          pre && post ? post.polynomials_score - pre.polynomials_score : null,
        quadGain:
          pre && post ? post.quadratics_score - pre.quadratics_score : null,
        w5,
        w6,
        w7,
        w56Rate,
        overallRating: sat?.overall_rating ?? null,
        susScore: sat?.sus_score ?? null,
      };
    });
  }, [assessments, attendance, satisfaction]);

  const impactSummary = useMemo(() => {
    const pairedValid = unifiedRows.filter((d) => d.gain !== null);
    const avgPre =
      pairedValid.length > 0
        ? Number(
            (
              pairedValid.reduce((s, d) => s + (d.prePct ?? 0), 0) /
              pairedValid.length
            ).toFixed(1)
          )
        : 0;
    const avgPost =
      pairedValid.length > 0
        ? Number(
            (
              pairedValid.reduce((s, d) => s + (d.postPct ?? 0), 0) /
              pairedValid.length
            ).toFixed(1)
          )
        : 0;
    const avgGain =
      pairedValid.length > 0
        ? Number(
            (
              pairedValid.reduce((s, d) => s + (d.gain ?? 0), 0) /
              pairedValid.length
            ).toFixed(1)
          )
        : 0;

    // Week 5 + Week 6 completed attendance rate (Week 7 pending as of Dec 18)
    const w56Slots = attendance.length * 2;
    const w56Attended = attendance.reduce(
      (s, r) => s + (r.week5_attended ? 1 : 0) + (r.week6_attended ? 1 : 0),
      0
    );
    const w56AttendancePct =
      w56Slots > 0 ? Math.round((w56Attended / w56Slots) * 100) : 0;

    const avgSatisfaction =
      satisfaction.length > 0
        ? Number(
            (
              satisfaction.reduce((s, r) => s + r.overall_rating, 0) /
              satisfaction.length
            ).toFixed(2)
          )
        : 0;
    const avgConfidence =
      satisfaction.length > 0
        ? Number(
            (
              satisfaction.reduce((s, r) => s + r.confidence_rating, 0) /
              satisfaction.length
            ).toFixed(2)
          )
        : 0;
    const avgClarity =
      satisfaction.length > 0
        ? Number(
            (
              satisfaction.reduce((s, r) => s + r.clarity_rating, 0) /
              satisfaction.length
            ).toFixed(2)
          )
        : 0;
    const avgWhiteboard =
      satisfaction.length > 0
        ? Number(
            (
              satisfaction.reduce((s, r) => s + r.whiteboard_rating, 0) /
              satisfaction.length
            ).toFixed(2)
          )
        : 0;
    const avgSus =
      satisfaction.length > 0
        ? Number(
            (
              satisfaction.reduce((s, r) => s + r.sus_score, 0) /
              satisfaction.length
            ).toFixed(1)
          )
        : 0;

    const microSlotCount = questions.filter(
      (q) => q.delivery_mode === "micro_weekend"
    ).length;
    const asyncCardCount = questions.filter(
      (q) => q.delivery_mode === "async_hint" || Boolean(q.async_hint_card)
    ).length;

    return {
      pairedCount: pairedValid.length,
      avgPre,
      avgPost,
      avgGain,
      w56Attended,
      w56Slots,
      w56AttendancePct,
      avgSatisfaction,
      avgConfidence,
      avgClarity,
      avgWhiteboard,
      avgSus,
      microSlotCount,
      asyncCardCount,
    };
  }, [unifiedRows, attendance, satisfaction, questions]);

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

  const buildUnifiedCsvContent = () => {
    const header = [
      "Anonymous Student Code",
      "Grade",
      "Pre-Test Score",
      "Pre-Test (%)",
      "Week 6 Mid/Post Score",
      "Week 6 Mid/Post (%)",
      "Gain (pp)",
      "W5 Attended",
      "W6 Attended",
      "W5-W6 Attendance (%)",
      "Satisfaction (/5)",
      "SUS Score (/100)",
      "Privacy Compliance",
    ];
    const rows = unifiedRows.map((d) => [
      d.student_code,
      d.grade,
      d.preRaw,
      d.prePct ?? "",
      d.postRaw,
      d.postPct ?? "",
      d.gain !== null ? `+${d.gain}` : "",
      d.w5 ? "Yes" : "No",
      d.w6 ? "Yes" : "No",
      `${d.w56Rate}%`,
      d.overallRating ?? "",
      d.susScore ?? "",
      "Zero-PII (KVKK-Aligned)",
    ]);
    return [header, ...rows]
      .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(","))
      .join("\n");
  };

  const downloadUnifiedCsv = () => {
    const csv = buildUnifiedCsvContent();
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "kopru-agi-week6-zero-pii-impact.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const downloadSusItemLevelCsv = () => {
    const header = [
      "Response ID",
      "Anonymous Participant Code",
      "Role",
      "Submitted At (UTC)",
      "Item 1: Problem-Solving Confidence (1-5)",
      "Item 2: Hint-First Clarity (1-5)",
      "Item 3: Whiteboard & Graph Ergonomics (1-5)",
      "Item 4: Overall Satisfaction (1-5)",
      "Composite SUS Score (0-100)",
      "Anonymized Qualitative Comment",
      "Privacy Compliance",
    ];
    const rows = satisfaction.map((item) => [
      item.id,
      item.participant_code,
      item.respondent_role.toUpperCase(),
      item.submitted_at,
      item.confidence_rating,
      item.clarity_rating,
      item.whiteboard_rating,
      item.overall_rating,
      item.sus_score,
      item.feedback_note,
      "Zero-PII (Designed in line with KVKK principles)",
    ]);
    const csv = [header, ...rows]
      .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "kopru-agi-sus-item-level-export.csv";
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
                "Week 6 Etki Ölçümü (Measuring Impact) • Zero-PII (KVKK İlkeleriyle Uyumlu)",
                "Week 6 Measuring Impact • Zero-PII (Designed in Line with KVKK Principles)"
              )}
            </span>
          </div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
            {t(
              lang,
              "Anket Önceliklendirme, İlk Etki Verileri & B Planı Panosu",
              "Survey Prioritization, Week 6 Impact & Fallback Plan Dashboard"
            )}
          </h1>
          <p className="text-xs text-slate-600">
            {t(
              lang,
              "Aktif çekirdek anonim kohort (STD-01–STD-07+) için Pre-Test → Ara/Post-Test puan artışı, 5–6. hafta katılımı, SUS/memnuniyet skorları ve tek tıkla Zero-PII CSV dışa aktarımı.",
              "Tracks Pre-Test → Mid/Post-Test gains, Weeks 5–6 attendance, SUS/satisfaction metrics, and one-click Zero-PII CSV export for the active anonymized cohort (STD-01–STD-07+)."
            )}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setCsvPreviewOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-teal-300 bg-teal-50 px-3 py-1.5 text-xs font-bold text-teal-900 hover:bg-teal-100"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            {t(lang, "Zero-PII CSV Önizle & İndir", "Preview & Export Zero-PII CSV")}
          </button>
          <button
            type="button"
            onClick={() => setEditMode((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Edit3 className="h-3.5 w-3.5" />
            {editMode
              ? t(lang, "Düzenlemeyi Kapat", "Close Editor")
              : t(lang, "Anket Sayılarını Düzenle", "Edit Survey Numbers")}
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
          >
            <Printer className="h-3.5 w-3.5" />
            PDF
          </button>
        </div>
      </div>

      {/* =================================================================
          PART 1: WEEK 6 CORE IMPACT INDICATORS (3 TARGETS)
         ================================================================= */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-teal-700" />
            <h2 className="text-base font-bold text-slate-900">
              {t(
                lang,
                "3 Temel Etki Göstergesi — Week 6 İlk Bulgular",
                "3 Core Impact Indicators — Week 6 Initial Evidence"
              )}
            </h2>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-900 border border-emerald-200">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-700" />
            {t(
              lang,
              `${impactSummary.pairedCount}/${unifiedRows.length} Anonim Öğrencide %100 Eşleştirilmiş Veri`,
              `${impactSummary.pairedCount}/${unifiedRows.length} Anonymized Students with Complete Paired Data`
            )}
          </span>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          <div className="wf-card rounded-2xl border border-teal-200 bg-white p-5 shadow-sm space-y-1.5">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
              <span>{t(lang, "1. Ön Gözlem: Pre → Ara/Post", "1. Preliminary Observation: Pre → Mid/Post")}</span>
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
              Pre-Test Ort: <strong>%{impactSummary.avgPre}</strong> → Week 6 Ort:{" "}
              <strong>%{impactSummary.avgPost}</strong> (n = {impactSummary.pairedCount} •{" "}
              {t(lang, "kontrol grubu yok", "no comparison group")})
            </p>
          </div>

          <div className="wf-card rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-1.5">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
              <span>{t(lang, "2. Katılım Oranı (Tamamlanan W5–6)", "2. Attendance Rate (Completed W5–6)")}</span>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                  impactSummary.w56AttendancePct >= 75
                    ? "bg-emerald-100 text-emerald-800"
                    : "bg-amber-100 text-amber-800"
                }`}
              >
                {t(lang, "Hedef: ≥ %75", "Target: ≥ 75%")}
              </span>
            </div>
            <div className="text-3xl font-bold text-slate-900">
              %{impactSummary.w56AttendancePct}
            </div>
            <p className="text-xs text-slate-600">
              {t(
                lang,
                `${impactSummary.w56Attended}/${impactSummary.w56Slots} tamamlanan oturum (${attendance.length} öğrenci • W7 henüz planlandı)`,
                `${impactSummary.w56Attended}/${impactSummary.w56Slots} completed sessions (${attendance.length} students • W7 pending)`
              )}
            </p>
          </div>

          <div className="wf-card rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-1.5">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
              <span>{t(lang, "3. Memnuniyet & SUS (v1.5)", "3. Satisfaction & SUS (v1.5)")}</span>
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
          <div className="wf-card lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900">
                {t(
                  lang,
                  "Eşleştirilmiş Pre-Test → Week 6 Ara/Post-Test Gelişimi (STD-01–STD-07)",
                  "Paired Pre-Test → Week 6 Mid/Post-Test Gains (STD-01–STD-07)"
                )}
              </h3>
              <div className="flex items-center gap-3 text-[10px] font-semibold">
                <span className="inline-flex items-center gap-1 text-slate-500">
                  <span className="h-2 w-2 rounded-full bg-slate-400" /> Pre-Test
                </span>
                <span className="inline-flex items-center gap-1 text-teal-800">
                  <span className="h-2 w-2 rounded-full bg-teal-700" /> Week 6 Ara/Post
                </span>
              </div>
            </div>
            <div className="space-y-3">
              {unifiedRows.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center text-xs text-slate-500">
                  {t(
                    lang,
                    "Veritabanında henüz Pre/Post-Test kaydı yok. Öğrenciler /assessment üzerinden test çözdükçe burada canlı görünecektir.",
                    "No Pre/Post-Test records in the database yet. Submissions from /assessment appear here live."
                  )}
                </div>
              ) : (
                unifiedRows.map((row) => (
                <div key={row.student_code} className="space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-1 text-xs">
                    <span className="font-mono font-bold text-slate-900">
                      {row.student_code}{" "}
                      <span className="font-sans font-normal text-slate-500">
                        ({row.grade})
                      </span>
                    </span>
                    <span className="font-mono text-xs">
                      Pre: <strong>{row.preRaw}</strong> ({row.prePct ?? "—"}%) → W6:{" "}
                      <strong className="text-teal-800">{row.postRaw}</strong> ({row.postPct ?? "—"}%){" "}
                      {row.gain !== null && (
                        <span className="ml-1 rounded bg-emerald-50 px-1.5 py-0.5 font-bold text-emerald-800 border border-emerald-200">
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
              ))
              )}
            </div>
            {/* Methodological Limitation & Non-Causal Interpretation Box */}
            <div className="flex items-start gap-2.5 rounded-xl border border-indigo-200 bg-indigo-50/70 p-3 text-[11px] leading-relaxed text-indigo-950">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-indigo-700" />
              <div>
                <strong className="font-bold">
                  {t(
                    lang,
                    "Yöntemsel Sınırlılık & Yorumlama Notu (Ön Gözlem — Nedensellik İddiası Yoktur):",
                    "Methodological Limitation & Interpretation (Preliminary Observation — Non-Causal):"
                  )}
                </strong>{" "}
                {t(
                  lang,
                  `n = ${impactSummary.pairedCount} öğrencilik küçük pilot örneklemde ve kontrol/karşılaştırma grubu bulunmadığı için gözlemlenen +${impactSummary.avgGain} puanlık fark yalnızca erken dönem bir ön gözlemdir; bu artışın doğrudan platformdan kaynaklandığını (nedensellik / causation) henüz kanıtlamaz. Okul dersleri, bireysel YKS çalışma tekrarı, test aşinalığı (testing effect) ve gönüllü katılım yanlılığı gibi dış etkenler bu değişime katkıda bulunmuş olabilir.`,
                  `With a small pilot sample (n = ${impactSummary.pairedCount}) and no comparison/control group, the observed +${impactSummary.avgGain} pp change represents an early preliminary observation only—it does not establish that the platform caused the gain. School instruction, independent YKS exam practice, testing familiarity, and volunteer self-selection may also contribute.`
                )}
              </div>
            </div>
          </div>

          <div className="wf-card lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                {t(
                  lang,
                  "Haftalık Canlı Katılım Çizelgesi (W5–W6 Tamamlandı)",
                  "Weekly Attendance Log (W5–W6 Completed)"
                )}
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
                    <th className="px-2 py-2 text-center text-amber-800">
                      {t(lang, "W7 (Planlandı)", "W7 (Pending)")}
                    </th>
                    <th className="px-2 py-2 text-right">W5–6</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {attendance.length === 0 ? (
                    <tr>
                      <td
                        colSpan={5}
                        className="px-3 py-6 text-center text-xs text-slate-500"
                      >
                        {t(
                          lang,
                          "Henüz veli onaylı öğrenci kaydı yok.",
                          "No consented student records yet."
                        )}
                      </td>
                    </tr>
                  ) : (
                    attendance.map((row) => {
                    const rate = Math.round(
                      (((row.week5_attended ? 1 : 0) +
                        (row.week6_attended ? 1 : 0)) /
                        2) *
                        100
                    );
                    return (
                      <tr key={row.student_code}>
                        <td className="px-2 py-2 font-mono font-bold text-slate-900">
                          {row.student_code}
                        </td>
                        {(["week5_attended", "week6_attended"] as const).map(
                          (weekKey) => (
                            <td key={weekKey} className="px-2 py-2 text-center">
                              <button
                                type="button"
                                onClick={() => {
                                  dbStore.toggleAttendance(
                                    row.student_code,
                                    weekKey
                                  );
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
                        <td className="px-2 py-2 text-center">
                          <button
                            type="button"
                            onClick={() => {
                              dbStore.toggleAttendance(
                                row.student_code,
                                "week7_attended"
                              );
                              loadAll();
                            }}
                            title={t(
                              lang,
                              "Week 7 (25 Aralık) — gerçekleştiğinde işaretlenir",
                              "Week 7 (Dec 25) — mark once session takes place"
                            )}
                            className={`rounded-md px-2 py-1 text-[10px] font-bold transition-colors ${
                              row.week7_attended
                                ? "bg-teal-700 text-white"
                                : "border border-dashed border-amber-300 bg-amber-50/70 text-amber-800 hover:bg-amber-100"
                            }`}
                          >
                            {row.week7_attended
                              ? "✓"
                              : t(lang, "Bekliyor", "Pending")}
                          </button>
                        </td>
                        <td className="px-2 py-2 text-right font-mono text-[11px] font-bold text-slate-700">
                          %{rate}
                        </td>
                      </tr>
                    );
                  })
                  )}
                </tbody>
              </table>
            </div>

            {/* Attendance Audit & Correction Note (Addresses Instructor Figure 2 Feedback) */}
            <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50/70 p-2.5 text-[11px] leading-relaxed text-amber-950">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
              <div>
                <strong>{t(lang, "Kayıt Denetim Notu:", "Attendance Audit Note:")}</strong>{" "}
                {t(
                  lang,
                  "18 Aralık (6. Hafta) itibarıyla yalnızca W5 ve W6 oturumları tamamlanmıştır (12/14 = %86). Önceki taslak ekran görüntüsünde görünen W7 işaretlemeleri arayüz test verisinden kaynaklıydı; kayıt gerçek takvime göre düzeltilmiş ve W7 'Bekliyor' durumuna alınmıştır.",
                  "As of 18 December (Week 6), only W5 and W6 sessions had taken place (12/14 = 86%). Prior W7 marks in the draft screenshot came from UI test seed placeholders and have been cleared to 'Pending'."
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =================================================================
          PART 2: FALLBACK PLAN (B PLANI — MOCK EXAM CONTINGENCY)
         ================================================================= */}
      <section className="wf-card rounded-2xl border border-amber-300 bg-gradient-to-br from-amber-50/60 via-white to-teal-50/40 p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="inline-block rounded-full bg-amber-600 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
              Week 6 Revision • Fallback Plan (B Planı)
            </span>
            <h2 className="mt-1 text-base font-bold text-slate-900">
              {t(
                lang,
                "YKS Deneme Sınavı Riskine Karşı 3 Ayaklı B Planı",
                "3-Pillar Fallback Plan for Mock-Exam Scheduling Risks"
              )}
            </h2>
            <p className="text-xs text-slate-600">
              {t(
                lang,
                "Deneme sınavı yoğunluğu nedeniyle 12–15 öğrenci hedefine ulaşılamaması riskine karşı canlı sistemde devreye alınan somut mekanizmalar:",
                "Concrete mechanisms active inside the platform to protect learning impact and data rigor if mock exams constrain the 12–15 student target:"
              )}
            </p>
          </div>
        </div>

        <div className="grid gap-3 md:grid-cols-3">
          <div className="rounded-xl border border-indigo-200 bg-white p-4 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-950">
                <Clock className="h-4 w-4 text-indigo-700" />
                {t(lang, "1. Esnek Hafta Sonu Mikro-Slotlar", "1. Weekend Micro-Slots (20–30m)")}
              </span>
              <span className="rounded-full bg-indigo-50 px-2 py-0.5 font-mono text-[10px] font-bold text-indigo-800 border border-indigo-200">
                {impactSummary.microSlotCount} {t(lang, "talep", "active")}
              </span>
            </div>
            <p className="text-[11px] leading-relaxed text-slate-600">
              {t(
                lang,
                "Hafta içi deneme sınavı çakışan öğrenciler için hafta sonu akşam saatlerine 20–30 dakikalık hedefli küçük oturum slotları açılır.",
                "Students facing weekday mock-exam conflicts book focused 20–30 minute weekend evening micro-sessions."
              )}
            </p>
          </div>

          <div className="rounded-xl border border-amber-200 bg-white p-4 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-950">
                <Lightbulb className="h-4 w-4 text-amber-600" />
                {t(lang, "2. Asenkron Hint-First Kuyruğu", "2. Same-Day Async Hint Queue")}
              </span>
              <span className="rounded-full bg-amber-50 px-2 py-0.5 font-mono text-[10px] font-bold text-amber-900 border border-amber-200">
                {impactSummary.asyncCardCount} {t(lang, "kart", "cards")}
              </span>
            </div>
            <p className="text-[11px] leading-relaxed text-slate-600">
              {t(
                lang,
                "Canlı derse giremeyen öğrenciler soru yükler; mentorlar aynı gün içinde adım adım Hint-First çözüm kartı/PDF'i yayınlar.",
                "Students who miss live slots upload questions and receive same-day step-by-step Hint-First solution cards."
              )}
            </p>
          </div>

          <div className="rounded-xl border border-teal-200 bg-white p-4 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-teal-950">
                <Layers className="h-4 w-4 text-teal-700" />
                {t(lang, "3. Çekirdek Kohortta %100 Derinlik", "3. 100% Depth in Core Cohort")}
              </span>
              <span className="rounded-full bg-teal-50 px-2 py-0.5 font-mono text-[10px] font-bold text-teal-800 border border-teal-200">
                {impactSummary.pairedCount} STD
              </span>
            </div>
            <p className="text-[11px] leading-relaxed text-slate-600">
              {t(
                lang,
                "Katılımcı sayısı 12'nin altında kalırsa (7–10 öğrenci), mevcut çekirdek anonim grupta eksiksiz eşleştirilmiş Pre→Post, katılım ve SUS verisiyle istatistiksel tutarlılık korunur.",
                "If recruitment stays at 7–10 students, 100% paired Pre→Post, attendance, and SUS completeness guarantees statistical rigor."
              )}
            </p>
          </div>
        </div>
      </section>

      {/* =================================================================
          PART 3: ANONYMIZED ITEM-LEVEL SATISFACTION & SUS RESPONSES (FIGURE 3 EVIDENCE)
         ================================================================= */}
      <section className="wf-card rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <MessageSquareQuote className="h-4 w-4 text-teal-700" />
              {t(
                lang,
                "Anonim Madde Bazlı (Item-Level) Memnuniyet & SUS Yanıtları",
                "Anonymized Item-Level Satisfaction & SUS Responses (Form Export)"
              )}
            </h2>
            <p className="mt-0.5 text-[11px] text-slate-500">
              {t(
                lang,
                "Yalnızca özet kart yerine her anonim katılımcının 4 alt ölçek (1–5) puanı, SUS skoru (/100), zaman damgası ve nitel yorumu eksiksiz listelenir.",
                "Complete participant-level breakdown across all 4 Likert items (1–5), SUS score (/100), timestamp, and qualitative note—exportable as CSV."
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-lg border border-teal-200 bg-teal-50 px-2.5 py-1 text-xs font-bold text-teal-900">
              SUS Ort: {impactSummary.avgSus}/100 • ★ {impactSummary.avgSatisfaction}/5 (n = {satisfaction.length})
            </span>
            <button
              type="button"
              onClick={downloadSusItemLevelCsv}
              className="no-print inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-slate-800"
            >
              <Download className="h-3.5 w-3.5" />
              {t(lang, "Item-Level SUS CSV İndir", "Export Item-Level SUS CSV")}
            </button>
          </div>
        </div>

        {/* Full Anonymized Item-Level Response Table */}
        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[10px] font-bold uppercase tracking-wide text-slate-600">
                <th className="px-3 py-2.5">{t(lang, "Kod & Rol", "Code & Role")}</th>
                <th className="px-2.5 py-2.5 text-center">{t(lang, "Özgüven (/5)", "Confidence (/5)")}</th>
                <th className="px-2.5 py-2.5 text-center">{t(lang, "Hint Netlik (/5)", "Hint Clarity (/5)")}</th>
                <th className="px-2.5 py-2.5 text-center">{t(lang, "Tahta (/5)", "Board (/5)")}</th>
                <th className="px-2.5 py-2.5 text-center">{t(lang, "Genel (/5)", "Overall (/5)")}</th>
                <th className="px-2.5 py-2.5 text-center">SUS (/100)</th>
                <th className="px-3 py-2.5">{t(lang, "Tarih", "Date")}</th>
                <th className="px-3 py-2.5">{t(lang, "Nitel Yorum (Anonim)", "Qualitative Note (Anon)")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-[11px]">
              {satisfaction.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="px-3 py-6 text-center text-xs text-slate-500"
                  >
                    {t(
                      lang,
                      "Henüz memnuniyet & SUS anketi yanıtı kaydedilmedi. Yanıtlar /assessment üzerinden geldikçe burada canlı listelenir.",
                      "No satisfaction & SUS responses yet. Responses submitted on /assessment appear here live."
                    )}
                  </td>
                </tr>
              ) : (
                satisfaction.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50/80">
                  <td className="px-3 py-2.5 whitespace-nowrap">
                    <span className="font-mono font-bold text-slate-900">
                      {item.participant_code}
                    </span>{" "}
                    <span className="rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[9px] font-bold text-slate-600">
                      {item.respondent_role === "student"
                        ? t(lang, "ÖĞR", "STD")
                        : t(lang, "MNT", "TUT")}
                    </span>
                  </td>
                  <td className="px-2.5 py-2.5 text-center font-mono font-semibold text-slate-800">
                    {item.confidence_rating}
                  </td>
                  <td className="px-2.5 py-2.5 text-center font-mono font-semibold text-slate-800">
                    {item.clarity_rating}
                  </td>
                  <td className="px-2.5 py-2.5 text-center font-mono font-semibold text-slate-800">
                    {item.whiteboard_rating}
                  </td>
                  <td className="px-2.5 py-2.5 text-center font-mono font-bold text-teal-800">
                    {item.overall_rating}
                  </td>
                  <td className="px-2.5 py-2.5 text-center font-mono font-bold text-slate-900">
                    {item.sus_score}
                  </td>
                  <td className="px-3 py-2.5 whitespace-nowrap font-mono text-[10px] text-slate-500">
                    {item.submitted_at.slice(0, 10)}
                  </td>
                  <td className="px-3 py-2.5 text-slate-700 leading-snug max-w-xs">
                    &ldquo;{item.feedback_note}&rdquo;
                  </td>
                </tr>
              ))
              )}
              {/* Summary Mean Row */}
              <tr className="border-t-2 border-slate-200 bg-teal-50/50 font-bold text-slate-900">
                <td className="px-3 py-2.5">
                  {t(lang, `Ortalama (n = ${satisfaction.length})`, `Mean (n = ${satisfaction.length})`)}
                </td>
                <td className="px-2.5 py-2.5 text-center font-mono">
                  {impactSummary.avgConfidence}
                </td>
                <td className="px-2.5 py-2.5 text-center font-mono">
                  {impactSummary.avgClarity}
                </td>
                <td className="px-2.5 py-2.5 text-center font-mono">
                  {impactSummary.avgWhiteboard}
                </td>
                <td className="px-2.5 py-2.5 text-center font-mono text-teal-800">
                  {impactSummary.avgSatisfaction}
                </td>
                <td className="px-2.5 py-2.5 text-center font-mono text-teal-900">
                  {impactSummary.avgSus}
                </td>
                <td colSpan={2} className="px-3 py-2.5 text-[10px] font-semibold text-emerald-800">
                  Zero-PII • Designed in line with KVKK principles
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* =================================================================
          PART 4: WEEK 2 MATH NEEDS SURVEY PRIORITIZATION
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

      {/* =================================================================
          ZERO-PII WEEK 6 UNIFIED CSV PREVIEW & EXPORT MODAL
         ================================================================= */}
      {csvPreviewOpen && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-xs">
          <div className="w-full max-w-4xl rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 font-mono text-[10px] font-bold text-emerald-900 border border-emerald-300">
                    ZERO-PII • DESIGNED IN LINE WITH KVKK PRINCIPLES
                  </span>
                </div>
                <h2 className="mt-1 text-base font-bold text-slate-900">
                  {t(
                    lang,
                    "Week 6 Birleşik Anonim Etki Tablosu (Skorlar + Katılım + SUS CSV)",
                    "Week 6 Unified Zero-PII Impact Export (Scores + Attendance + SUS CSV)"
                  )}
                </h2>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={downloadUnifiedCsv}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-3.5 py-2 text-xs font-bold text-white hover:bg-teal-800"
                >
                  <Download className="h-3.5 w-3.5" />
                  kopru-agi-week6-zero-pii-impact.csv
                </button>
                <button
                  type="button"
                  onClick={() => setCsvPreviewOpen(false)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 font-mono text-[10px] font-bold text-slate-600">
                    <th className="px-2.5 py-2">STD_CODE</th>
                    <th className="px-2.5 py-2">GRADE</th>
                    <th className="px-2.5 py-2 text-center">PRE</th>
                    <th className="px-2.5 py-2 text-center">W6_POST</th>
                    <th className="px-2.5 py-2 text-center">GAIN</th>
                    <th className="px-2.5 py-2 text-center">W5</th>
                    <th className="px-2.5 py-2 text-center">W6</th>
                    <th className="px-2.5 py-2 text-center">SAT (/5)</th>
                    <th className="px-2.5 py-2 text-center">SUS</th>
                    <th className="px-2.5 py-2">PRIVACY</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono text-[11px]">
                  {unifiedRows.map((row) => (
                    <tr key={row.student_code} className="hover:bg-slate-50">
                      <td className="px-2.5 py-2 font-bold text-slate-900">
                        {row.student_code}
                      </td>
                      <td className="px-2.5 py-2 font-sans text-slate-600">
                        {row.grade}
                      </td>
                      <td className="px-2.5 py-2 text-center">
                        {row.preRaw} ({row.prePct ?? "—"}%)
                      </td>
                      <td className="px-2.5 py-2 text-center font-bold text-teal-800">
                        {row.postRaw} ({row.postPct ?? "—"}%)
                      </td>
                      <td className="px-2.5 py-2 text-center font-bold text-emerald-700">
                        {row.gain !== null ? `+${row.gain} pp` : "—"}
                      </td>
                      <td className="px-2.5 py-2 text-center">
                        {row.w5 ? "✓" : "–"}
                      </td>
                      <td className="px-2.5 py-2 text-center">
                        {row.w6 ? "✓" : "–"}
                      </td>
                      <td className="px-2.5 py-2 text-center">
                        {row.overallRating ?? "—"}
                      </td>
                      <td className="px-2.5 py-2 text-center">
                        {row.susScore ?? "—"}
                      </td>
                      <td className="px-2.5 py-2 text-[10px] text-emerald-800">
                        Zero-PII
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function AnalyticsPage() {
  return (
    <RouteGuard
      allowedRoles={["tutor"]}
      pageTitleTr="Anket & Etki Analitiği"
      pageTitleEn="Survey & Impact Analytics"
    >
      <AnalyticsContent />
    </RouteGuard>
  );
}
