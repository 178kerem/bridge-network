"use client";

import React, { useEffect, useState } from "react";
import {
  CheckCircle2,
  ClipboardCheck,
  Download,
  Lock,
  MessageSquareHeart,
  Printer,
  ShieldCheck,
  Unlock,
} from "lucide-react";
import { useAppContext } from "@/components/AppProvider";
import { MathText } from "@/components/MathText";
import { RouteGuard } from "@/components/RouteGuard";
import { PRETEST_QUESTIONS } from "@/data/pretestQuestions";
import { t, TOPIC_LABELS } from "@/lib/i18n";
import { dbStore, subscribeDatabase } from "@/lib/store";
import type {
  AssessmentSubmission,
  ParentalConsent,
  SatisfactionResponse,
  SurveyTopic,
} from "@/types";

function AssessmentContent() {
  const { lang, currentUser } = useAppContext();
  const isStudent = currentUser?.role === "student";
  const [activeTab, setActiveTab] = useState<
    "consent" | "exam" | "sus" | "results"
  >(isStudent ? "exam" : "consent");

  // Strictly Anonymized Parental Consent Gate (Zero plaintext PII stored or displayed)
  const [studentCodeInput, setStudentCodeInput] = useState("");
  const [grade, setGrade] = useState("12. Sınıf / YKS");
  const [guardianPin, setGuardianPin] = useState("");
  const [acceptSafety, setAcceptSafety] = useState(false);
  const [acceptSmallGroup, setAcceptSmallGroup] = useState(false);
  const [acceptPrivacy, setAcceptPrivacy] = useState(false);

  const [verifiedConsent, setVerifiedConsent] = useState<ParentalConsent | null>(
    null
  );
  const [consentError, setConsentError] = useState("");

  // Pre-Test / Post-Test state
  const [testType, setTestType] = useState<"pretest" | "posttest">("pretest");
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [lastResult, setLastResult] = useState<AssessmentSubmission | null>(
    null
  );

  // SUS & Satisfaction state
  const [susRole, setSusRole] = useState<"student" | "tutor">("student");
  const [susCode, setSusCode] = useState("STD-01");
  const [confidenceRating, setConfidenceRating] = useState(5);
  const [clarityRating, setClarityRating] = useState(5);
  const [whiteboardRating, setWhiteboardRating] = useState(5);
  const [overallRating, setOverallRating] = useState(5);
  const [susScore, setSusScore] = useState(85);
  const [feedbackNote, setFeedbackNote] = useState("");
  const [susSavedMsg, setSusSavedMsg] = useState("");

  // Topic Needs Survey state (Live DB-backed)
  const [surveyTopics, setSurveyTopics] = useState<SurveyTopic[]>([]);
  const [selectedSurveyKeys, setSelectedSurveyKeys] = useState<string[]>([]);
  const [topicSurveySavedMsg, setTopicSurveySavedMsg] = useState("");

  // Database records
  const [consents, setConsents] = useState<ParentalConsent[]>([]);
  const [assessments, setAssessments] = useState<AssessmentSubmission[]>([]);
  const [satisfaction, setSatisfaction] = useState<SatisfactionResponse[]>([]);

  const loadAll = () => {
    const allConsents = dbStore.listConsents();
    setConsents(allConsents);
    setAssessments(dbStore.listAssessments());
    setSatisfaction(dbStore.listSatisfaction());
    setSurveyTopics(dbStore.listSurveyTopics());

    if (currentUser?.role === "student") {
      setSusRole("student");
      setSusCode(currentUser.identifier);
      const myConsent = allConsents.find(
        (c) => c.student_code === currentUser.identifier
      );
      if (myConsent) {
        setVerifiedConsent(myConsent);
      } else if (currentUser.consent_code) {
        setVerifiedConsent({
          id: 0,
          consent_code: currentUser.consent_code,
          student_code: currentUser.identifier,
          grade: currentUser.grade ?? "12. Sınıf / YKS",
          guardian_verified_hash:
            currentUser.guardian_verified_hash ?? "VERIFIED (PII Gizli)",
          accepted_safety_rules: true,
          accepted_small_group: true,
          accepted_privacy: true,
          signed_at: currentUser.created_at,
        });
      }
    }
  };

  useEffect(() => {
    loadAll();
    return subscribeDatabase(loadAll);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser]);

  const scopedConsents = isStudent && currentUser
    ? consents.filter((c) => c.student_code === currentUser.identifier)
    : consents;
  const scopedAssessments = isStudent && currentUser
    ? assessments.filter((a) => a.student_code === currentUser.identifier)
    : assessments;
  const scopedSatisfaction = isStudent && currentUser
    ? satisfaction.filter((s) => s.participant_code === currentUser.identifier)
    : satisfaction;

  const handleConsentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setConsentError("");

    if (!guardianPin.trim() || !acceptSafety || !acceptSmallGroup || !acceptPrivacy) {
      setConsentError(
        t(
          lang,
          "Lütfen tüm Çocuk Güvenliği onay kutularını işaretleyin ve tek kullanımlık veli onay kodunu girin.",
          "Please check all Child Safety commitments and enter a guardian verification phrase."
        )
      );
      return;
    }

    const created = dbStore.addConsent({
      student_code: studentCodeInput,
      grade,
      verification_seed: guardianPin,
    });

    setVerifiedConsent(created);
    setGuardianPin("");
    setStudentCodeInput("");
    loadAll();
    setActiveTab("exam");
  };

  const handleExamSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!verifiedConsent) return;

    let functionsScore = 0;
    let polynomialsScore = 0;
    let quadraticsScore = 0;

    PRETEST_QUESTIONS.forEach((q) => {
      if (answers[q.id] === q.correctKey) {
        if (q.topic === "functions") functionsScore += 1;
        if (q.topic === "polynomials") polynomialsScore += 1;
        if (q.topic === "quadratics") quadraticsScore += 1;
      }
    });

    const totalScore = functionsScore + polynomialsScore + quadraticsScore;
    const saved = dbStore.addAssessment({
      consent_id: verifiedConsent.id,
      student_code: verifiedConsent.student_code,
      grade: verifiedConsent.grade,
      test_type: testType,
      total_score: totalScore,
      total_questions: PRETEST_QUESTIONS.length,
      functions_score: functionsScore,
      polynomials_score: polynomialsScore,
      quadratics_score: quadraticsScore,
      answers,
    });

    setLastResult(saved);
    setAnswers({});
    loadAll();
    setActiveTab("results");
  };

  const handleSusSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    dbStore.addSatisfaction({
      respondent_role: susRole,
      participant_code: susCode,
      confidence_rating: confidenceRating,
      clarity_rating: clarityRating,
      whiteboard_rating: whiteboardRating,
      overall_rating: overallRating,
      sus_score: susScore,
      feedback_note: feedbackNote.trim() || "—",
    });
    setFeedbackNote("");
    setSusSavedMsg(
      t(
        lang,
        "Anonim memnuniyet & SUS değerlendirmeniz kaydedildi!",
        "Your anonymized satisfaction & SUS response has been recorded!"
      )
    );
    loadAll();
  };

  const toggleSurveyKey = (topicKey: string) => {
    setSelectedSurveyKeys((prev) =>
      prev.includes(topicKey)
        ? prev.filter((k) => k !== topicKey)
        : [...prev, topicKey]
    );
  };

  const handleTopicSurveySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedSurveyKeys.length === 0) return;
    dbStore.submitTopicSurveyVote(selectedSurveyKeys);
    setSelectedSurveyKeys([]);
    setTopicSurveySavedMsg(
      t(
        lang,
        "Konu ihtiyaç anketi oylarınız veritabanına kaydedildi! Analitik grafikleri anlık güncellendi.",
        "Your math topic survey votes were saved to the database!"
      )
    );
    loadAll();
  };

  const exportAssessmentsCsv = () => {
    const header = [
      "ID",
      "Anonymous Student Code",
      "Grade",
      "Test Type",
      "Total Score (/15)",
      "Percentage (%)",
      "Functions (/5)",
      "Polynomials (/5)",
      "Quadratics (/5)",
      "Submitted At",
    ];
    const rows = assessments.map((s) => [
      s.id,
      s.student_code,
      s.grade,
      s.test_type.toUpperCase(),
      s.total_score,
      Math.round((s.total_score / Math.max(1, s.total_questions)) * 100),
      s.functions_score,
      s.polynomials_score,
      s.quadratics_score,
      s.submitted_at,
    ]);
    const csv = [header, ...rows]
      .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(","))
      .join("\n");

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "kopru-agi-anonymized-pre-post-results.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const answeredCount = Object.keys(answers).length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="no-print flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="flex items-center gap-1.5 text-xs font-semibold text-teal-800">
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>
              {t(
                lang,
                "Sıfır Açık Kişisel Veri (Zero-PII) • Çocuk Güvenliği & Ölçme-Değerlendirme",
                "Zero-PII Architecture • Child Safety, Pre/Post-Test & SUS Usability"
              )}
            </span>
          </div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
            {t(
              lang,
              "Anonim Veli İzni, 15 Soruluk Pre/Post-Test ve SUS Anketi",
              "Anonymous Parental Consent, 15-Q Pre/Post-Test & SUS Survey"
            )}
          </h1>
          <p className="text-xs text-slate-600">
            {t(
              lang,
              "Öğrenci ve veli adları kesinlikle açık gösterilmez ve düz metin olarak saklanmaz; onay yalnızca tek yönlü maskelenmiş doğrulama koduyla kaydedilir.",
              "Student and parent names are never stored in plaintext or displayed publicly; approvals generate a one-way masked verification hash + STD-XX code."
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!isStudent && (
            <button
              type="button"
              onClick={exportAssessmentsCsv}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" />
              {t(lang, "Anonim CSV İndir", "Export Anon CSV")}
            </button>
          )}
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

      {/* Navigation Tabs */}
      <div className="no-print flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setActiveTab("consent")}
          className={`inline-flex items-center gap-1.5 rounded-xl border px-4 py-2 text-xs font-bold ${
            activeTab === "consent"
              ? "border-teal-700 bg-teal-700 text-white"
              : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
          }`}
        >
          <ShieldCheck className="h-3.5 w-3.5" />
          {t(lang, "1. Anonim Veli İzni", "1. Anonymous Consent")}
          {verifiedConsent && <CheckCircle2 className="h-3.5 w-3.5" />}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("exam")}
          className={`inline-flex items-center gap-1.5 rounded-xl border px-4 py-2 text-xs font-bold ${
            activeTab === "exam"
              ? "border-teal-700 bg-teal-700 text-white"
              : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
          }`}
        >
          {verifiedConsent ? <Unlock className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
          {t(lang, "2. 15 Soruluk Pre / Post-Test", "2. 15-Q Pre / Post-Test")}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("sus")}
          className={`inline-flex items-center gap-1.5 rounded-xl border px-4 py-2 text-xs font-bold ${
            activeTab === "sus"
              ? "border-teal-700 bg-teal-700 text-white"
              : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
          }`}
        >
          <MessageSquareHeart className="h-3.5 w-3.5" />
          {t(lang, "3. Memnuniyet & SUS (Week 7–8)", "3. Satisfaction & SUS")}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("results")}
          className={`inline-flex items-center gap-1.5 rounded-xl border px-4 py-2 text-xs font-bold ${
            activeTab === "results"
              ? "border-teal-700 bg-teal-700 text-white"
              : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
          }`}
        >
          <ClipboardCheck className="h-3.5 w-3.5" />
          {isStudent
            ? t(
                lang,
                `4. Kişisel Sonuçlarım (${scopedAssessments.length})`,
                `4. My Results (${scopedAssessments.length})`
              )
            : t(
                lang,
                `4. Anonim Sonuçlar (${scopedAssessments.length})`,
                `4. Anon Results (${scopedAssessments.length})`
              )}
        </button>
      </div>

      {/* TAB 1: ZERO-PII ANONYMOUS PARENTAL CONSENT */}
      {activeTab === "consent" && (
        <div className="grid gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleConsentSubmit}
            className="wf-card lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4"
          >
            <div className="border-b border-slate-100 pb-3 space-y-1">
              <span className="inline-flex items-center gap-1 rounded bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-800 border border-emerald-200">
                <Lock className="h-3 w-3" />
                {t(lang, "ZERO-PII • ANONİM VELİ ONAY KAPISI", "ZERO-PII • ANONYMOUS CONSENT GATE")}
              </span>
              <h2 className="text-base font-bold text-slate-900">
                {t(lang, "Kişisel Veri İfşa Etmeyen Dijital Veli İzin Akışı", "Privacy-Preserving Digital Parental Consent")}
              </h2>
              <p className="text-xs text-slate-600">
                {t(
                  lang,
                  "Öğrenci ve veli ad-soyadı veya telefon/e-posta bilgisi platformda açık tutulmaz. Veli onay ifadesi anında tek yönlü maskelenmiş doğrulama koduna (VERIFIED-XXXX) dönüştürülür.",
                  "No student or guardian names/contacts are ever shown publicly. The guardian approval phrase is immediately hashed into an anonymous VERIFIED-XXXX token."
                )}
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {t(lang, "Anonim Öğrenci Kodu (Boşsa otomatik atanır)", "Anonymous Student Code (Auto if blank)")}
                </label>
                <input
                  type="text"
                  value={studentCodeInput}
                  onChange={(e) => setStudentCodeInput(e.target.value)}
                  placeholder="Örn: STD-07"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs focus:border-teal-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {t(lang, "Sınıf Düzeyi", "Grade Level")}
                </label>
                <select
                  value={grade}
                  onChange={(e) => setGrade(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                >
                  <option value="9. Sınıf">9. Sınıf</option>
                  <option value="10. Sınıf">10. Sınıf</option>
                  <option value="11. Sınıf">11. Sınıf</option>
                  <option value="12. Sınıf / YKS">12. Sınıf / YKS</option>
                </select>
              </div>
            </div>

            <div className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs">
              <div className="font-bold text-slate-900">
                {t(lang, "Zorunlu Çocuk Güvenliği ve Gizlilik Taahhütleri:", "Mandatory Child Safety & Privacy Commitments:")}
              </div>

              <label className="flex cursor-pointer items-start gap-2.5">
                <input
                  type="checkbox"
                  required
                  checked={acceptSmallGroup}
                  onChange={(e) => setAcceptSmallGroup(e.target.checked)}
                  className="mt-0.5 accent-teal-700"
                />
                <span className="text-slate-700">
                  {t(
                    lang,
                    "Tüm canlı oturumların 1 mentor : 2–3 öğrenci küçük grup formatında ve denetlenen kurumsal bağlantılarla yürütüleceğini onaylıyorum.",
                    "I approve participation in moderated small-group live sessions (1 tutor : 2–3 students) via institutional links."
                  )}
                </span>
              </label>

              <label className="flex cursor-pointer items-start gap-2.5">
                <input
                  type="checkbox"
                  required
                  checked={acceptSafety}
                  onChange={(e) => setAcceptSafety(e.target.checked)}
                  className="mt-0.5 accent-teal-700"
                />
                <span className="text-slate-700">
                  {t(
                    lang,
                    "Kişisel telefon, sosyal medya veya ad-soyad paylaşımının kesinlikle yasak olduğunu ve çocuğumun yalnızca anonim STD koduyla katılacağını onaylıyorum.",
                    "I acknowledge personal contact sharing is strictly forbidden and my child participates solely under an anonymous STD code."
                  )}
                </span>
              </label>

              <label className="flex cursor-pointer items-start gap-2.5">
                <input
                  type="checkbox"
                  required
                  checked={acceptPrivacy}
                  onChange={(e) => setAcceptPrivacy(e.target.checked)}
                  className="mt-0.5 accent-teal-700"
                />
                <span className="text-slate-700">
                  {t(
                    lang,
                    "Pre-Test ve Post-Test skorlarının yalnızca anonimleştirilmiş istatistiksel değerlendirme (GLB300) amacıyla kullanılmasını kabul ediyorum.",
                    "I consent to fully anonymized Pre-Test and Post-Test score evaluation for GLB300 educational impact analysis."
                  )}
                </span>
              </label>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                {t(
                  lang,
                  "Veli Onay Parolası / Kodu (Gizli tutulur, ekranda yalnız maskelenmiş hash görünür)",
                  "Guardian Approval Phrase / Code (Never stored in plaintext; masked into a hash)"
                )}{" "}
                *
              </label>
              <input
                type="password"
                required
                value={guardianPin}
                onChange={(e) => setGuardianPin(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs focus:border-teal-600 focus:outline-none"
              />
            </div>

            {consentError && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {consentError}
              </div>
            )}

            <button
              type="submit"
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-xs font-bold text-white hover:bg-teal-800"
            >
              <ShieldCheck className="h-4 w-4" />
              {t(lang, "Anonim Veli Onayını Doğrula ve Testi Aç", "Verify Anonymized Consent & Unlock Exam")}
            </button>
          </form>

          {/* Verified Anonymized Consent Registry */}
          <div className="wf-card lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">
                {t(lang, "Doğrulanmış Anonim İzin Kayıtları", "Verified Anonymized Consent Registry")}
              </h2>
              <span className="rounded bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-900">
                PII REDACTED
              </span>
            </div>
            <p className="text-[11px] text-slate-500">
              {t(
                lang,
                "Hiçbir öğrenci veya veli adı bu listede açık değildir; yalnızca anonim katılım kodları ve doğrulama token'ları görünür:",
                "Zero student or guardian names appear here; only anonymous participant IDs and masked verification tokens:"
              )}
            </p>
            <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
              {scopedConsents.map((c) => (
                <div
                  key={c.id}
                  className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-3 text-xs space-y-1"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-bold text-slate-900">
                      {c.student_code}{" "}
                      <span className="font-sans font-normal text-slate-600">
                        ({c.grade})
                      </span>
                    </span>
                    <span className="rounded bg-emerald-700 px-2 py-0.5 font-mono text-[10px] font-bold text-white">
                      {c.consent_code}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-600">
                    <span>
                      {t(lang, "Veli Onayı:", "Guardian Proof:")}{" "}
                      <strong className="font-mono text-emerald-900">
                        {c.guardian_verified_hash}
                      </strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setVerifiedConsent(c);
                        setActiveTab("exam");
                      }}
                      className="font-semibold text-teal-700 hover:underline"
                    >
                      {t(lang, "Bu kodla teste geç →", "Take test →")}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: 15-QUESTION PRE-TEST / POST-TEST */}
      {activeTab === "exam" && (
        <div className="space-y-4">
          {!verifiedConsent && (
            <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950">
              <div className="flex items-center gap-2">
                <Lock className="h-4 w-4 shrink-0 text-amber-700" />
                <span>
                  {t(
                    lang,
                    "Güvenlik Kilidi Aktif: Soruları inceleyebilirsiniz ancak göndermek için 1. adımdan anonim veli onayını doğrulayın veya mevcut bir STD kodunu seçin.",
                    "Consent Gate Active: Preview all 15 questions below, or verify/select an anonymous STD consent record in Step 1 to submit."
                  )}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab("consent")}
                className="rounded-lg bg-amber-900 px-3 py-1.5 font-bold text-white hover:bg-amber-950"
              >
                {t(lang, "Veli İznine Git", "Go to Consent")}
              </button>
            </div>
          )}

          <form onSubmit={handleExamSubmit} className="space-y-4">
            <div className="wf-card flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-5 py-3 shadow-xs">
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-xs font-bold text-slate-900">
                  {t(lang, "Test Türü:", "Assessment Phase:")}
                </span>
                <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setTestType("pretest")}
                    className={`rounded-md px-3 py-1 font-semibold ${
                      testType === "pretest" ? "bg-slate-900 text-white" : "text-slate-600"
                    }`}
                  >
                    Week 4 Pre-Test
                  </button>
                  <button
                    type="button"
                    onClick={() => setTestType("posttest")}
                    className={`rounded-md px-3 py-1 font-semibold ${
                      testType === "posttest" ? "bg-teal-700 text-white" : "text-slate-600"
                    }`}
                  >
                    Week 6 Ara / Post-Test
                  </button>
                </div>
                {verifiedConsent && (
                  <span className="rounded bg-slate-900 px-2 py-0.5 font-mono text-[11px] font-bold text-white">
                    {verifiedConsent.student_code}
                  </span>
                )}
              </div>

              <div className="font-mono text-xs font-bold text-teal-800">
                {answeredCount} / {PRETEST_QUESTIONS.length}{" "}
                {t(lang, "yanıtlandı", "answered")}
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              {PRETEST_QUESTIONS.map((q) => (
                <div
                  key={q.id}
                  className="print-break-avoid wf-card rounded-xl border border-slate-200 bg-white p-4 shadow-xs space-y-3"
                >
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-mono font-bold text-slate-700">
                      {t(lang, `Soru ${q.id}`, `Question ${q.id}`)}
                    </span>
                    <span className="rounded bg-teal-50 px-2 py-0.5 font-semibold text-teal-800 border border-teal-200">
                      {TOPIC_LABELS[q.topic][lang]}
                    </span>
                  </div>

                  <div className="text-xs leading-relaxed text-slate-900 font-medium">
                    <MathText text={lang === "tr" ? q.promptTr : q.promptEn} />
                  </div>

                  <div className="grid grid-cols-5 gap-1.5">
                    {q.options.map((opt) => {
                      const selected = answers[q.id] === opt.key;
                      return (
                        <button
                          key={opt.key}
                          type="button"
                          onClick={() =>
                            setAnswers((prev) => ({ ...prev, [q.id]: opt.key }))
                          }
                          className={`rounded-lg border px-2 py-1.5 text-center text-xs transition-colors ${
                            selected
                              ? "border-teal-700 bg-teal-700 font-bold text-white"
                              : "border-slate-200 bg-slate-50 text-slate-800 hover:border-teal-400"
                          }`}
                        >
                          <div className="text-[10px] opacity-75">{opt.key}</div>
                          <div>
                            <MathText text={opt.text} />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            <button
              type="submit"
              disabled={!verifiedConsent}
              className="no-print inline-flex w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 py-3 text-sm font-bold text-white hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <ClipboardCheck className="h-4 w-4" />
              {verifiedConsent
                ? t(
                    lang,
                    `${testType === "pretest" ? "Pre-Testi" : "Post-Testi"} Tamamla (${verifiedConsent.student_code})`,
                    `Submit ${testType === "pretest" ? "Pre-Test" : "Post-Test"} (${verifiedConsent.student_code})`
                  )
                : t(
                    lang,
                    "Göndermek için Önce 1. Adımda Anonim Veli İznini Doğrulayın",
                    "Verify Anonymized Consent in Step 1 to Submit"
                  )}
            </button>
          </form>
        </div>
      )}

      {/* TAB 3: WEEK 7-8 SUS USABILITY & SATISFACTION SURVEY */}
      {activeTab === "sus" && (
        <div className="grid gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleSusSubmit}
            className="wf-card lg:col-span-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4"
          >
            <div>
              <span className="rounded bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-900 border border-amber-200">
                WEEK 7–8 • TARGET ≥ 4.0 / 5.0 &amp; SUS USABILITY
              </span>
              <h2 className="mt-1.5 text-base font-bold text-slate-900">
                {t(lang, "Anonim Memnuniyet & SUS Kullanılabilirlik Formu", "Anonymous Satisfaction & SUS Usability Form")}
              </h2>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {t(lang, "Katılımcı Rolü", "Role")}
                </label>
                <select
                  value={susRole}
                  disabled={isStudent}
                  onChange={(e) => setSusRole(e.target.value as "student" | "tutor")}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs disabled:bg-slate-100"
                >
                  <option value="student">{t(lang, "Lise Öğrencisi (Anonim)", "High School Student (Anon)")}</option>
                  <option value="tutor">{t(lang, "Üniversiteli Mentor", "University Tutor")}</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {t(lang, "Anonim Kod", "Anonymous Code")}
                </label>
                <input
                  type="text"
                  value={susCode}
                  readOnly={isStudent}
                  onChange={(e) => setSusCode(e.target.value)}
                  placeholder="STD-07 / TUT-02"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs read-only:bg-slate-100"
                />
              </div>
            </div>

            {(
              [
                [
                  t(lang, "Problem Çözme Özgüveni Artışı (1–5)", "Problem-Solving Confidence Gain (1–5)"),
                  confidenceRating,
                  setConfidenceRating,
                ],
                [
                  t(lang, "Hint-First Mentor Anlatım Netliği (1–5)", "Hint-First Tutoring Clarity (1–5)"),
                  clarityRating,
                  setClarityRating,
                ],
                [
                  t(lang, "Canlı Beyaz Tahta & Grafik Ergonomisi (1–5)", "Whiteboard & Graph Ergonomics (1–5)"),
                  whiteboardRating,
                  setWhiteboardRating,
                ],
                [
                  t(lang, "Genel Memnuniyet Puanı (1–5)", "Overall Satisfaction (1–5)"),
                  overallRating,
                  setOverallRating,
                ],
              ] as const
            ).map(([label, value, setter]) => (
              <div key={label} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="font-medium text-slate-700">{label}</span>
                  <span className="font-mono font-bold text-teal-800">{value} / 5</span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={5}
                  value={value}
                  onChange={(e) => setter(Number(e.target.value))}
                  className="w-full accent-teal-700"
                />
              </div>
            ))}

            <div className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="font-medium text-slate-700">
                  {t(lang, "Sistem Kullanılabilirlik Skoru (SUS, 0–100)", "System Usability Scale (SUS, 0–100)")}
                </span>
                <span className="font-mono font-bold text-slate-900">{susScore} / 100</span>
              </div>
              <input
                type="range"
                min={40}
                max={100}
                step={2}
                value={susScore}
                onChange={(e) => setSusScore(Number(e.target.value))}
                className="w-full accent-slate-900"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                {t(lang, "Kısa Geri Bildirim (Ad-soyad yazmayınız)", "Brief Feedback (No personal names)")}
              </label>
              <textarea
                rows={2}
                value={feedbackNote}
                onChange={(e) => setFeedbackNote(e.target.value)}
                placeholder={t(
                  lang,
                  "En faydalı bulduğun özellik veya geliştirme önerin...",
                  "What helped you most or what should we improve?"
                )}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
            </div>

            {susSavedMsg && (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-900">
                {susSavedMsg}
              </div>
            )}

            <button
              type="submit"
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-xs font-bold text-white hover:bg-teal-800"
            >
              <MessageSquareHeart className="h-4 w-4" />
              {t(lang, "Anonim Değerlendirmeyi Kaydet", "Save Anonymized Feedback")}
            </button>
          </form>

          <div className="lg:col-span-6 space-y-5">
            {/* Live DB-Backed Math Needs Topic Survey */}
            <form
              onSubmit={handleTopicSurveySubmit}
              className="wf-card rounded-2xl border border-teal-200 bg-white p-5 shadow-sm space-y-3"
            >
              <div>
                <span className="rounded border border-teal-200 bg-teal-50 px-2 py-0.5 text-[10px] font-bold text-teal-900">
                  CANLI VERİTABANI ANKETİ • SUPABASE
                </span>
                <h2 className="mt-1.5 text-sm font-bold text-slate-900">
                  {t(
                    lang,
                    "En Çok Zorlandığın Matematik Konuları Anketi",
                    "Most Challenging Math Topics Survey"
                  )}
                </h2>
                <p className="text-[11px] text-slate-500">
                  {t(
                    lang,
                    "En çok zorlandığın 1–3 konuyu seçip gönder; sonuçlar doğrudan veritabanına işlenir.",
                    "Select 1–3 topics you find hardest; votes sync live to the database."
                  )}
                </p>
              </div>

              <div className="grid gap-2 sm:grid-cols-2">
                {surveyTopics.map((topic) => {
                  const checked = selectedSurveyKeys.includes(topic.topic_key);
                  return (
                    <button
                      key={topic.topic_key}
                      type="button"
                      onClick={() => toggleSurveyKey(topic.topic_key)}
                      className={`rounded-xl border px-3 py-2 text-left text-xs font-semibold transition ${
                        checked
                          ? "border-teal-700 bg-teal-50 text-teal-950 ring-1 ring-teal-600"
                          : "border-slate-200 bg-slate-50/70 text-slate-700 hover:border-teal-300"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span>{lang === "tr" ? topic.label_tr : topic.label_en}</span>
                        <span className="font-mono text-[10px] text-slate-500">
                          {topic.difficulty_votes} oy
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>

              {topicSurveySavedMsg && (
                <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-900">
                  {topicSurveySavedMsg}
                </div>
              )}

              <button
                type="submit"
                disabled={selectedSurveyKeys.length === 0}
                className="w-full rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {t(
                  lang,
                  `Konu Anketi Oyumu Gönder (${selectedSurveyKeys.length} seçili)`,
                  `Submit Topic Survey Vote (${selectedSurveyKeys.length} selected)`
                )}
              </button>
            </form>

            <div className="wf-card rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
              <h2 className="text-sm font-bold text-slate-900">
                {t(lang, "Kayıtlı Anonim Memnuniyet & SUS Yanıtları", "Recorded Anonymized Satisfaction & SUS Responses")}
              </h2>
              <div className="space-y-3">
                {scopedSatisfaction.length === 0 ? (
                  <p className="py-4 text-center text-xs text-slate-500">
                    {t(lang, "Henüz kayıtlı değerlendirme yok.", "No recorded feedback yet.")}
                  </p>
                ) : (
                  scopedSatisfaction.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-xs space-y-1.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono font-bold text-slate-900">
                          {item.participant_code}{" "}
                          <span className="rounded bg-white px-1.5 py-0.5 text-[10px] font-sans font-semibold text-slate-600 border border-slate-200">
                            {item.respondent_role.toUpperCase()}
                          </span>
                        </span>
                        <span className="font-mono font-bold text-teal-800">
                          ★ {item.overall_rating}/5 • SUS {item.sus_score}
                        </span>
                      </div>
                      <p className="text-slate-700">&ldquo;{item.feedback_note}&rdquo;</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: ANONYMIZED PRE & POST RESULTS */}
      {activeTab === "results" && (
        <div className="space-y-4">
          {lastResult && (
            <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-4 space-y-1">
              <div className="flex items-center gap-2 text-sm font-bold text-emerald-950">
                <CheckCircle2 className="h-4 w-4 text-emerald-700" />
                {lastResult.test_type.toUpperCase()} — {lastResult.student_code}:{" "}
                {lastResult.total_score}/{lastResult.total_questions} (%
                {Math.round((lastResult.total_score / lastResult.total_questions) * 100)})
              </div>
              <p className="text-xs text-emerald-900">
                {t(lang, "Fonksiyonlar", "Functions")}: {lastResult.functions_score}/5 •{" "}
                {t(lang, "Polinomlar", "Polynomials")}: {lastResult.polynomials_score}/5 •{" "}
                {t(lang, "2. Dereceden", "Quadratics")}: {lastResult.quadratics_score}/5
              </p>
            </div>
          )}

          <div className="wf-card rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  {t(lang, "Anonim Pre-Test & Post-Test Veritabanı", "Anonymized Pre-Test & Post-Test Records")}
                </h2>
                <p className="text-xs text-slate-500">
                  {t(
                    lang,
                    "Hiçbir öğrenci adı açık değildir; tüm istatistikler STD-XX kodlarıyla Excel/CSV olarak indirilebilir.",
                    "Zero real names exposed; export anonymized STD-XX rows directly to CSV/Excel."
                  )}
                </p>
              </div>
              {!isStudent && (
                <button
                  type="button"
                  onClick={exportAssessmentsCsv}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  <Download className="h-3.5 w-3.5" />
                  CSV / Excel
                </button>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                    <th className="px-3 py-2">{t(lang, "Anonim Kod", "Student ID")}</th>
                    <th className="px-3 py-2">{t(lang, "Aşama", "Phase")}</th>
                    <th className="px-3 py-2 text-center">{t(lang, "Fonksiyon", "Functions")}</th>
                    <th className="px-3 py-2 text-center">{t(lang, "Polinom", "Polynomials")}</th>
                    <th className="px-3 py-2 text-center">{t(lang, "2. Derece", "Quadratics")}</th>
                    <th className="px-3 py-2 text-right">{t(lang, "Toplam", "Total")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {scopedAssessments.map((s) => (
                    <tr key={s.id} className="hover:bg-slate-50">
                      <td className="px-3 py-2.5 font-mono font-bold text-slate-900">
                        {s.student_code}{" "}
                        <span className="font-sans font-normal text-slate-500">
                          ({s.grade})
                        </span>
                      </td>
                      <td className="px-3 py-2.5">
                        <span
                          className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                            s.test_type === "posttest"
                              ? "bg-teal-100 text-teal-900"
                              : "bg-slate-100 text-slate-700"
                          }`}
                        >
                          {s.test_type === "posttest" ? "Week 8 Post-Test" : "Week 4 Pre-Test"}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-center font-mono">
                        {s.functions_score}/5
                      </td>
                      <td className="px-3 py-2.5 text-center font-mono">
                        {s.polynomials_score}/5
                      </td>
                      <td className="px-3 py-2.5 text-center font-mono">
                        {s.quadratics_score}/5
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono font-bold text-teal-800">
                        {s.total_score}/{s.total_questions} (%
                        {Math.round((s.total_score / Math.max(1, s.total_questions)) * 100)})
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

export default function AssessmentPage() {
  return (
    <RouteGuard
      allowedRoles={["student", "tutor"]}
      pageTitleTr="Veli İzni, Pre/Post-Test ve SUS"
      pageTitleEn="Consent, Pre/Post-Test & SUS"
    >
      <AssessmentContent />
    </RouteGuard>
  );
}
