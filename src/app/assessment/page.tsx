"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Award,
  CheckCircle2,
  ClipboardCheck,
  Edit3,
  Lock,
  MessageSquareHeart,
  Printer,
  ShieldCheck,
  Sparkles,
  Star,
  TrendingUp,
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

function getTopicSurveyStorageKey(studentCode: string): string {
  return `kopru_topic_survey_v1_${studentCode.toUpperCase()}`;
}

function readSavedTopicVote(studentCode: string): string[] | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(getTopicSurveyStorageKey(studentCode));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : null;
  } catch {
    return null;
  }
}

function writeSavedTopicVote(studentCode: string, keys: string[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      getTopicSurveyStorageKey(studentCode),
      JSON.stringify(keys)
    );
  } catch {
    // Ignore storage quota errors
  }
}

function AssessmentContent() {
  const { lang, currentUser } = useAppContext();
  const studentCode = currentUser?.identifier ?? "";

  const [activeTab, setActiveTab] = useState<
    "consent" | "exam" | "sus" | "results"
  >("exam");
  const initialTabChosenRef = useRef(false);

  // Database records
  const [consents, setConsents] = useState<ParentalConsent[]>([]);
  const [assessments, setAssessments] = useState<AssessmentSubmission[]>([]);
  const [satisfaction, setSatisfaction] = useState<SatisfactionResponse[]>([]);
  const [surveyTopics, setSurveyTopics] = useState<SurveyTopic[]>([]);

  // Consent form state (only used if a legacy account lacks consent)
  const [grade, setGrade] = useState(currentUser?.grade ?? "12. Sınıf / YKS");
  const [guardianPin, setGuardianPin] = useState("");
  const [acceptSafety, setAcceptSafety] = useState(false);
  const [acceptSmallGroup, setAcceptSmallGroup] = useState(false);
  const [acceptPrivacy, setAcceptPrivacy] = useState(false);
  const [consentError, setConsentError] = useState("");

  // Exam state
  const [testType, setTestType] = useState<"pretest" | "posttest">("pretest");
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [lastResult, setLastResult] = useState<AssessmentSubmission | null>(
    null
  );

  // SUS & Satisfaction state (supports view summary + update existing record)
  const [editingSus, setEditingSus] = useState(false);
  const [confidenceRating, setConfidenceRating] = useState(5);
  const [clarityRating, setClarityRating] = useState(5);
  const [whiteboardRating, setWhiteboardRating] = useState(5);
  const [overallRating, setOverallRating] = useState(5);
  const [susScore, setSusScore] = useState(86);
  const [feedbackNote, setFeedbackNote] = useState("");
  const [susSavedMsg, setSusSavedMsg] = useState("");

  // Topic Needs Survey state (supports view summary + update)
  const [savedTopicVote, setSavedTopicVote] = useState<string[] | null>(null);
  const [editingTopicSurvey, setEditingTopicSurvey] = useState(false);
  const [selectedSurveyKeys, setSelectedSurveyKeys] = useState<string[]>([]);
  const [topicSurveySavedMsg, setTopicSurveySavedMsg] = useState("");

  const loadAll = () => {
    setConsents(dbStore.listConsents());
    setAssessments(dbStore.listAssessments());
    setSatisfaction(dbStore.listSatisfaction());
    setSurveyTopics(dbStore.listSurveyTopics());
  };

  useEffect(() => {
    loadAll();
    return subscribeDatabase(loadAll);
  }, []);

  useEffect(() => {
    if (!studentCode) return;
    const saved = readSavedTopicVote(studentCode);
    setSavedTopicVote(saved);
    if (saved) {
      setSelectedSurveyKeys(saved);
    }
  }, [studentCode]);

  // Scoped records for the currently logged-in student
  const verifiedConsent = useMemo<ParentalConsent | null>(() => {
    if (!currentUser) return null;
    const dbRecord = consents.find(
      (c) => c.student_code.toUpperCase() === studentCode.toUpperCase()
    );
    if (dbRecord) return dbRecord;
    if (currentUser.consent_code) {
      return {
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
      };
    }
    return null;
  }, [consents, currentUser, studentCode]);

  const myAssessments = useMemo(
    () =>
      assessments.filter(
        (a) => a.student_code.toUpperCase() === studentCode.toUpperCase()
      ),
    [assessments, studentCode]
  );

  const myPretest = useMemo(
    () => myAssessments.find((a) => a.test_type === "pretest") ?? null,
    [myAssessments]
  );

  const myPosttest = useMemo(
    () => myAssessments.find((a) => a.test_type === "posttest") ?? null,
    [myAssessments]
  );

  const mySatisfaction = useMemo(
    () =>
      satisfaction.find(
        (s) =>
          s.participant_code.toUpperCase() === studentCode.toUpperCase() &&
          s.respondent_role === "student"
      ) ?? null,
    [satisfaction, studentCode]
  );

  // Choose the smartest default tab & exam phase once data loads
  useEffect(() => {
    if (!currentUser || initialTabChosenRef.current) return;
    initialTabChosenRef.current = true;

    if (!verifiedConsent) {
      setActiveTab("consent");
    } else if (!myPretest) {
      setTestType("pretest");
      setActiveTab("exam");
    } else if (!myPosttest) {
      setTestType("posttest");
      setActiveTab("exam");
    } else if (!mySatisfaction) {
      setActiveTab("sus");
    } else {
      setActiveTab("results");
    }
  }, [currentUser, verifiedConsent, myPretest, myPosttest, mySatisfaction]);

  // Auto-advance exam selector to Post-Test if Pre-Test is already completed
  useEffect(() => {
    if (myPretest && !myPosttest && testType === "pretest") {
      setTestType("posttest");
    }
  }, [myPretest, myPosttest, testType]);

  const startEditingSus = () => {
    if (mySatisfaction) {
      setConfidenceRating(mySatisfaction.confidence_rating);
      setClarityRating(mySatisfaction.clarity_rating);
      setWhiteboardRating(mySatisfaction.whiteboard_rating);
      setOverallRating(mySatisfaction.overall_rating);
      setSusScore(mySatisfaction.sus_score);
      setFeedbackNote(
        mySatisfaction.feedback_note === "—" ? "" : mySatisfaction.feedback_note
      );
    }
    setSusSavedMsg("");
    setEditingSus(true);
  };

  const handleConsentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setConsentError("");

    if (
      !guardianPin.trim() ||
      !acceptSafety ||
      !acceptSmallGroup ||
      !acceptPrivacy
    ) {
      setConsentError(
        t(
          lang,
          "Lütfen tüm Çocuk Güvenliği onay kutularını işaretleyin ve veli onay kodunu girin.",
          "Please check all Child Safety commitments and enter a guardian verification phrase."
        )
      );
      return;
    }

    dbStore.addConsent({
      student_code: studentCode,
      grade,
      verification_seed: guardianPin,
    });

    setGuardianPin("");
    loadAll();
    setActiveTab("exam");
  };

  const handleExamSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!verifiedConsent) return;
    if (testType === "pretest" && myPretest) return;
    if (testType === "posttest" && myPosttest) return;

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
    const isUpdate = Boolean(mySatisfaction);
    dbStore.addSatisfaction({
      respondent_role: "student",
      participant_code: studentCode,
      confidence_rating: confidenceRating,
      clarity_rating: clarityRating,
      whiteboard_rating: whiteboardRating,
      overall_rating: overallRating,
      sus_score: susScore,
      feedback_note: feedbackNote.trim() || "—",
    });
    setEditingSus(false);
    setSusSavedMsg(
      isUpdate
        ? t(
            lang,
            "Memnuniyet & SUS değerlendirmen güncellendi!",
            "Your satisfaction & SUS feedback has been updated!"
          )
        : t(
            lang,
            "Anonim memnuniyet & SUS değerlendirmen kaydedildi!",
            "Your anonymized satisfaction & SUS response has been saved!"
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
    const isUpdate = Boolean(savedTopicVote && savedTopicVote.length > 0);
    dbStore.submitTopicSurveyVote(
      selectedSurveyKeys,
      savedTopicVote ?? undefined
    );
    writeSavedTopicVote(studentCode, selectedSurveyKeys);
    setSavedTopicVote(selectedSurveyKeys);
    setEditingTopicSurvey(false);
    setTopicSurveySavedMsg(
      isUpdate
        ? t(
            lang,
            "Zorlandığın konu tercihleri güncellendi!",
            "Your challenging math topic preferences were updated!"
          )
        : t(
            lang,
            "Konu öncelik anketi tercihin veritabanına kaydedildi!",
            "Your math topic survey preferences were saved to the database!"
          )
    );
    loadAll();
  };

  const prePct = myPretest
    ? Math.round((myPretest.total_score / Math.max(1, myPretest.total_questions)) * 100)
    : null;
  const postPct = myPosttest
    ? Math.round((myPosttest.total_score / Math.max(1, myPosttest.total_questions)) * 100)
    : null;
  const gainPp =
    prePct !== null && postPct !== null ? postPct - prePct : null;

  const completedStepsCount =
    (verifiedConsent ? 1 : 0) +
    (myPretest ? 1 : 0) +
    (myPosttest ? 1 : 0) +
    (mySatisfaction ? 1 : 0);

  const bothExamsDone = Boolean(myPretest && myPosttest);
  const selectedPhaseDone =
    (testType === "pretest" && Boolean(myPretest)) ||
    (testType === "posttest" && Boolean(myPosttest));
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
                `Kişisel Öğrenci Değerlendirme Merkezi • ${studentCode}`,
                `Personal Student Assessment Center • ${studentCode}`
              )}
            </span>
          </div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
            {t(
              lang,
              "Veli İzni, Pre/Post-Test ve Memnuniyet Durumun",
              "Your Consent, Pre/Post-Tests & Satisfaction"
            )}
          </h1>
          <p className="text-xs text-slate-600">
            {t(
              lang,
              "Tamamladığın adımlar otomatik kaydedilir ve kilitlenir; memnuniyet ve konu tercihlerini istediğin zaman güncelleyebilirsin.",
              "Completed steps are saved automatically; you can review your progress report or update your satisfaction ratings anytime."
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            {t(lang, "Öğrenci Paneline Dön", "Back to Dashboard")}
          </Link>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
          >
            <Printer className="h-3.5 w-3.5" />
            {t(lang, "Karne PDF", "Print PDF")}
          </button>
        </div>
      </div>

      {/* 4-Step Personal Progress Checklist Strip */}
      <div className="no-print rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-bold text-slate-800">
            {t(
              lang,
              `Tamamlanan Değerlendirme Adımları: ${completedStepsCount} / 4`,
              `Completed Assessment Steps: ${completedStepsCount} / 4`
            )}
          </span>
          <div className="flex items-center gap-2">
            <div className="h-2 w-32 overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-emerald-600 transition-all"
                style={{ width: `${(completedStepsCount / 4) * 100}%` }}
              />
            </div>
            <span className="font-mono text-xs font-bold text-emerald-700">
              %{Math.round((completedStepsCount / 4) * 100)}
            </span>
          </div>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          <button
            type="button"
            onClick={() => setActiveTab("consent")}
            className={`rounded-xl border p-3 text-left transition ${
              activeTab === "consent"
                ? "border-teal-600 bg-teal-50/70 ring-1 ring-teal-500"
                : verifiedConsent
                ? "border-emerald-200 bg-emerald-50/40 hover:bg-emerald-50"
                : "border-amber-200 bg-amber-50/40 hover:bg-amber-50"
            }`}
          >
            <div className="flex items-center justify-between text-[11px] font-bold">
              <span className="text-slate-700">
                {t(lang, "1. Veli İzni", "1. Parental Consent")}
              </span>
              {verifiedConsent ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              ) : (
                <Lock className="h-4 w-4 text-amber-600" />
              )}
            </div>
            <p className="mt-1 font-mono text-xs font-extrabold text-slate-900">
              {verifiedConsent
                ? verifiedConsent.consent_code
                : t(lang, "Onay Bekliyor", "Pending")}
            </p>
            <p className="text-[10px] text-slate-500">
              {verifiedConsent
                ? t(lang, "KVKK onaylı ✓", "Verified ✓")
                : t(lang, "Teste geçmek için gerekli", "Required for exam")}
            </p>
          </button>

          <button
            type="button"
            onClick={() => {
              setTestType("pretest");
              setActiveTab(myPretest && myPosttest ? "results" : "exam");
            }}
            className={`rounded-xl border p-3 text-left transition ${
              activeTab === "exam" && testType === "pretest"
                ? "border-teal-600 bg-teal-50/70 ring-1 ring-teal-500"
                : myPretest
                ? "border-emerald-200 bg-emerald-50/40 hover:bg-emerald-50"
                : "border-slate-200 bg-slate-50/60 hover:bg-slate-100"
            }`}
          >
            <div className="flex items-center justify-between text-[11px] font-bold">
              <span className="text-slate-700">
                {t(lang, "2. Ön Test (Pre-Test)", "2. Pre-Test")}
              </span>
              {myPretest ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              ) : (
                <ClipboardCheck className="h-4 w-4 text-slate-400" />
              )}
            </div>
            <p className="mt-1 font-mono text-xs font-extrabold text-slate-900">
              {myPretest
                ? `%${prePct} (${myPretest.total_score}/${myPretest.total_questions})`
                : t(lang, "Çözülmedi", "Not Taken")}
            </p>
            <p className="text-[10px] text-slate-500">
              {myPretest
                ? t(lang, "Kaydedildi ✓", "Completed ✓")
                : t(lang, "15 soru • başlangıç ölçümü", "15 Q • baseline")}
            </p>
          </button>

          <button
            type="button"
            onClick={() => {
              setTestType("posttest");
              setActiveTab(myPretest && myPosttest ? "results" : "exam");
            }}
            className={`rounded-xl border p-3 text-left transition ${
              activeTab === "exam" && testType === "posttest"
                ? "border-teal-600 bg-teal-50/70 ring-1 ring-teal-500"
                : myPosttest
                ? "border-emerald-200 bg-emerald-50/40 hover:bg-emerald-50"
                : "border-slate-200 bg-slate-50/60 hover:bg-slate-100"
            }`}
          >
            <div className="flex items-center justify-between text-[11px] font-bold">
              <span className="text-slate-700">
                {t(lang, "3. Son Test (Post-Test)", "3. Post-Test")}
              </span>
              {myPosttest ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              ) : (
                <ClipboardCheck className="h-4 w-4 text-slate-400" />
              )}
            </div>
            <p className="mt-1 font-mono text-xs font-extrabold text-slate-900">
              {myPosttest
                ? `%${postPct} (${myPosttest.total_score}/${myPosttest.total_questions})`
                : t(lang, "Henüz Çözülmedi", "Not Taken")}
            </p>
            <p className="text-[10px] text-slate-500">
              {gainPp !== null
                ? `${gainPp >= 0 ? "+" : ""}${gainPp} ${t(lang, "puan gelişim ✓", "pp gain ✓")}`
                : t(lang, "15 soru • gelişim ölçümü", "15 Q • progress")}
            </p>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("sus")}
            className={`rounded-xl border p-3 text-left transition ${
              activeTab === "sus"
                ? "border-teal-600 bg-teal-50/70 ring-1 ring-teal-500"
                : mySatisfaction
                ? "border-emerald-200 bg-emerald-50/40 hover:bg-emerald-50"
                : "border-amber-200 bg-amber-50/40 hover:bg-amber-50"
            }`}
          >
            <div className="flex items-center justify-between text-[11px] font-bold">
              <span className="text-slate-700">
                {t(lang, "4. Memnuniyet & SUS", "4. Satisfaction & SUS")}
              </span>
              {mySatisfaction ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              ) : (
                <MessageSquareHeart className="h-4 w-4 text-amber-600" />
              )}
            </div>
            <p className="mt-1 font-mono text-xs font-extrabold text-slate-900">
              {mySatisfaction
                ? `★ ${mySatisfaction.overall_rating}/5 • SUS ${mySatisfaction.sus_score}`
                : t(lang, "Değerlendirme Bekliyor", "Pending")}
            </p>
            <p className="text-[10px] text-teal-700 font-semibold">
              {mySatisfaction
                ? t(lang, "Kaydedildi • Güncelle →", "Saved • Update →")
                : t(lang, "1 dk anonim anket", "1-min anonymous survey")}
            </p>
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
          {t(lang, "Veli İzni Belgem", "My Consent Certificate")}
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
          {bothExamsDone ? (
            <CheckCircle2 className="h-3.5 w-3.5" />
          ) : verifiedConsent ? (
            <Unlock className="h-3.5 w-3.5" />
          ) : (
            <Lock className="h-3.5 w-3.5" />
          )}
          {bothExamsDone
            ? t(lang, "Testlerim (Tamamlandı ✓)", "My Tests (Completed ✓)")
            : t(lang, "Pre / Post-Test", "Pre / Post-Test")}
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
          {mySatisfaction
            ? t(lang, "Memnuniyeti Güncelle", "Update Satisfaction")
            : t(lang, "Memnuniyet & SUS Anketi", "Satisfaction & SUS")}
          {mySatisfaction && <CheckCircle2 className="h-3.5 w-3.5" />}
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
          <Award className="h-3.5 w-3.5" />
          {t(
            lang,
            `Gelişim Karnem (${myAssessments.length}/2)`,
            `My Progress Report (${myAssessments.length}/2)`
          )}
        </button>
      </div>

      {/* TAB 1: PARENTAL CONSENT (SHOW CERTIFICATE IF ALREADY VERIFIED — NO RE-FILL FORM) */}
      {activeTab === "consent" && (
        <div>
          {verifiedConsent ? (
            <div className="rounded-2xl border border-emerald-200 bg-white p-6 shadow-sm space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-emerald-100 pb-4">
                <div className="flex items-start gap-3">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
                    <ShieldCheck className="h-6 w-6" />
                  </div>
                  <div>
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-extrabold text-emerald-900">
                      <CheckCircle2 className="h-3 w-3" />
                      {t(lang, "VELİ İZNİ DOĞRULANDI • AKTİF", "PARENTAL CONSENT VERIFIED • ACTIVE")}
                    </span>
                    <h2 className="mt-1.5 text-lg font-extrabold text-slate-900">
                      {t(
                        lang,
                        "Dijital Veli Onayın Veritabanında Kayıtlı",
                        "Your Digital Parental Consent Is Recorded"
                      )}
                    </h2>
                    <p className="text-xs text-slate-600">
                      {t(
                        lang,
                        "Tekrar onay formu doldurmana gerek yok. Tüm canlı derslere ve değerlendirmelere anonim STD kodunla güvenle katılabilirsin.",
                        "No need to re-submit the consent form. Your anonymous STD profile is verified for all live classes and assessments."
                      )}
                    </p>
                  </div>
                </div>
                <span className="rounded-xl bg-emerald-700 px-3 py-1.5 font-mono text-xs font-extrabold text-white">
                  {verifiedConsent.consent_code}
                </span>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                  <div className="text-[11px] font-semibold text-slate-500">
                    {t(lang, "Anonim Öğrenci Kodu", "Anonymous Student ID")}
                  </div>
                  <div className="mt-1 font-mono text-sm font-extrabold text-slate-900">
                    {verifiedConsent.student_code}{" "}
                    <span className="font-sans text-xs font-normal text-slate-500">
                      ({verifiedConsent.grade})
                    </span>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                  <div className="text-[11px] font-semibold text-slate-500">
                    {t(lang, "Maskelenmiş Veli Doğrulama İzi", "Masked Guardian Proof")}
                  </div>
                  <div className="mt-1 font-mono text-xs font-bold text-emerald-800 break-all">
                    {verifiedConsent.guardian_verified_hash}
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                  <div className="text-[11px] font-semibold text-slate-500">
                    {t(lang, "Onay Tarihi", "Verified At")}
                  </div>
                  <div className="mt-1 font-mono text-xs font-bold text-slate-800">
                    {new Date(verifiedConsent.signed_at).toLocaleDateString(
                      lang === "tr" ? "tr-TR" : "en-US",
                      { day: "2-digit", month: "long", year: "numeric" }
                    )}
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-emerald-100 bg-emerald-50/50 p-4 space-y-2 text-xs text-emerald-950">
                <div className="font-bold">
                  {t(lang, "Onaylanan Çocuk Güvenliği & KVKK Kapsamı:", "Approved Child Safety & Privacy Scope:")}
                </div>
                <ul className="space-y-1.5 text-emerald-900">
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-700" />
                    {t(
                      lang,
                      "Canlı dersler şifreli oda anahtarıyla ve kamerasız sesli grup (maks. 12 öğrenci) formatında yürütülür.",
                      "Live lessons run with encrypted room keys in camera-off voice groups (max 12 students)."
                    )}
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-700" />
                    {t(
                      lang,
                      "Öğrenci ve veli ad-soyadı, telefon veya açık e-posta adresi platformda sergilenmez (Zero-PII).",
                      "No student or guardian names, phone numbers, or emails are exposed publicly (Zero-PII)."
                    )}
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-700" />
                    {t(
                      lang,
                      "Pre-Test, Post-Test ve SUS yanıtları yalnızca anonim STD koduyla saklanır.",
                      "Pre-Test, Post-Test, and SUS responses are stored strictly under your anonymous STD ID."
                    )}
                  </li>
                </ul>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setActiveTab(bothExamsDone ? "results" : "exam")
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2.5 text-xs font-bold text-white hover:bg-teal-800"
                >
                  {bothExamsDone
                    ? t(lang, "Gelişim Karneme Git", "View My Progress Report")
                    : t(lang, "Testlerime Geç", "Go to My Tests")}
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("sus")}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                >
                  <MessageSquareHeart className="h-3.5 w-3.5 text-teal-700" />
                  {mySatisfaction
                    ? t(lang, "Memnuniyeti Güncelle", "Update Satisfaction")
                    : t(lang, "Memnuniyet Anketini Doldur", "Fill Satisfaction Survey")}
                </button>
              </div>
            </div>
          ) : (
            /* Only shown if a student account somehow lacks a consent record */
            <form
              onSubmit={handleConsentSubmit}
              className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4"
            >
              <div className="border-b border-slate-100 pb-3 space-y-1">
                <span className="inline-flex items-center gap-1 rounded bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-800 border border-emerald-200">
                  <Lock className="h-3 w-3" />
                  {t(lang, "ZERO-PII • ANONİM VELİ ONAY KAPISI", "ZERO-PII • ANONYMOUS CONSENT GATE")}
                </span>
                <h2 className="text-base font-bold text-slate-900">
                  {t(lang, "Dijital Veli İznini Tamamla", "Complete Digital Parental Consent")}
                </h2>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {t(lang, "Anonim Öğrenci Kodun", "Your Anonymous Code")}
                  </label>
                  <input
                    type="text"
                    readOnly
                    value={studentCode}
                    className="w-full rounded-lg border border-slate-200 bg-slate-100 px-3 py-2 font-mono text-xs font-bold text-slate-700"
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
                      "Canlı oturumların denetlenen kurumsal bağlantılarla (1 mentor : maks. 12 öğrenci, kamerasız sesli) yürütüleceğini onaylıyorum.",
                      "I approve participation in moderated camera-off voice sessions (1 tutor : max 12 students)."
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
                      "Kişisel telefon, sosyal medya veya ad-soyad paylaşımının kesinlikle yasak olduğunu onaylıyorum.",
                      "I acknowledge personal contact sharing is strictly forbidden and participation is anonymous."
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
                      "Pre-Test ve Post-Test skorlarının yalnızca anonimleştirilmiş değerlendirme amacıyla kullanılmasını kabul ediyorum.",
                      "I consent to fully anonymized Pre-Test and Post-Test score evaluation."
                    )}
                  </span>
                </label>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {t(lang, "Veli Onay Parolası / Kodu *", "Guardian Approval Phrase *")}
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
                {t(lang, "Veli Onayını Kaydet ve Testi Aç", "Save Consent & Unlock Exam")}
              </button>
            </form>
          )}
        </div>
      )}

      {/* TAB 2: 15-QUESTION PRE-TEST / POST-TEST (SMART COMPLETION LOCK) */}
      {activeTab === "exam" && (
        <div className="space-y-4">
          {/* Case A: Both Pre-Test & Post-Test Already Completed — NEVER show blank exam form again */}
          {bothExamsDone && myPretest && myPosttest ? (
            <div className="rounded-2xl border border-emerald-200 bg-white p-6 shadow-sm space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
                <div className="flex items-start gap-3">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
                    <Award className="h-6 w-6" />
                  </div>
                  <div>
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-extrabold text-emerald-900">
                      <CheckCircle2 className="h-3 w-3" />
                      {t(lang, "ÖN TEST & SON TEST TAMAMLANDI", "PRE-TEST & POST-TEST COMPLETED")}
                    </span>
                    <h2 className="mt-1.5 text-lg font-extrabold text-slate-900">
                      {t(
                        lang,
                        "Harika! Tüm Değerlendirme Testlerini Tamamladın",
                        "Great Job! You Have Completed All Assessment Tests"
                      )}
                    </h2>
                    <p className="text-xs text-slate-600">
                      {t(
                        lang,
                        "Ölçme bütünlüğü için her test bir kez kaydedilir. Tekrar test çözmene gerek yok; aşağıda gelişim özetini görebilir veya memnuniyet değerlendirmeni güncelleyebilirsin.",
                        "Each test is recorded once to preserve academic integrity. Review your progress summary below or update your satisfaction feedback."
                      )}
                    </p>
                  </div>
                </div>
                {gainPp !== null && (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-center">
                    <div className="text-[10px] font-bold uppercase text-emerald-800">
                      {t(lang, "Toplam Gelişim", "Total Gain")}
                    </div>
                    <div className="font-mono text-xl font-extrabold text-emerald-700">
                      {gainPp >= 0 ? `+${gainPp}` : gainPp} puan
                    </div>
                  </div>
                )}
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="rounded bg-slate-200 px-2 py-0.5 text-[10px] font-bold text-slate-800">
                      WEEK 4 PRE-TEST
                    </span>
                    <span className="font-mono text-lg font-extrabold text-slate-900">
                      %{prePct} ({myPretest.total_score}/{myPretest.total_questions})
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2 text-[11px] text-slate-600">
                    <span>Fonksiyon: <strong>{myPretest.functions_score}/5</strong></span>
                    <span>•</span>
                    <span>Polinom: <strong>{myPretest.polynomials_score}/5</strong></span>
                    <span>•</span>
                    <span>2. Derece: <strong>{myPretest.quadratics_score}/5</strong></span>
                  </div>
                </div>

                <div className="rounded-xl border border-teal-200 bg-teal-50/50 p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="rounded bg-teal-700 px-2 py-0.5 text-[10px] font-bold text-white">
                      WEEK 6–8 POST-TEST
                    </span>
                    <span className="font-mono text-lg font-extrabold text-teal-900">
                      %{postPct} ({myPosttest.total_score}/{myPosttest.total_questions})
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2 text-[11px] text-teal-900">
                    <span>Fonksiyon: <strong>{myPosttest.functions_score}/5</strong></span>
                    <span>•</span>
                    <span>Polinom: <strong>{myPosttest.polynomials_score}/5</strong></span>
                    <span>•</span>
                    <span>2. Derece: <strong>{myPosttest.quadratics_score}/5</strong></span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={() => setActiveTab("results")}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2.5 text-xs font-bold text-white hover:bg-teal-800"
                >
                  <TrendingUp className="h-4 w-4" />
                  {t(lang, "Detaylı Gelişim Karnemi Gör", "View Full Progress Report")}
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("sus")}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs font-bold text-amber-900 hover:bg-amber-100"
                >
                  <Edit3 className="h-4 w-4" />
                  {mySatisfaction
                    ? t(lang, "Memnuniyeti Güncelle", "Update Satisfaction")
                    : t(lang, "Memnuniyet & SUS Anketini Doldur", "Fill Satisfaction Survey")}
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* Phase Selector Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-5 py-3 shadow-xs">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="text-xs font-bold text-slate-900">
                    {t(lang, "Test Aşaması:", "Assessment Phase:")}
                  </span>
                  <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
                    <button
                      type="button"
                      onClick={() => setTestType("pretest")}
                      className={`inline-flex items-center gap-1 rounded-md px-3 py-1 font-semibold ${
                        testType === "pretest"
                          ? "bg-slate-900 text-white"
                          : "text-slate-600"
                      }`}
                    >
                      {myPretest && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />}
                      {myPretest
                        ? t(lang, `Pre-Test (%${prePct} ✓)`, `Pre-Test (${prePct}% ✓)`)
                        : "Week 4 Pre-Test"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setTestType("posttest")}
                      className={`inline-flex items-center gap-1 rounded-md px-3 py-1 font-semibold ${
                        testType === "posttest"
                          ? "bg-teal-700 text-white"
                          : "text-slate-600"
                      }`}
                    >
                      {myPosttest && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-300" />}
                      {myPosttest
                        ? t(lang, `Post-Test (%${postPct} ✓)`, `Post-Test (${postPct}% ✓)`)
                        : "Week 6–8 Post-Test"}
                    </button>
                  </div>
                  <span className="rounded bg-slate-900 px-2 py-0.5 font-mono text-[11px] font-bold text-white">
                    {studentCode}
                  </span>
                </div>

                {!selectedPhaseDone && (
                  <div className="font-mono text-xs font-bold text-teal-800">
                    {answeredCount} / {PRETEST_QUESTIONS.length}{" "}
                    {t(lang, "yanıtlandı", "answered")}
                  </div>
                )}
              </div>

              {/* If the currently selected single phase is already completed, show summary instead of form */}
              {selectedPhaseDone ? (
                <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-6 space-y-4">
                  <div className="flex items-center gap-2.5 text-emerald-900">
                    <CheckCircle2 className="h-6 w-6 text-emerald-600" />
                    <div>
                      <h3 className="text-base font-extrabold">
                        {testType === "pretest"
                          ? t(lang, "Ön Test (Pre-Test) Zaten Tamamlandı!", "Pre-Test Already Completed!")
                          : t(lang, "Son Test (Post-Test) Zaten Tamamlandı!", "Post-Test Already Completed!")}
                      </h3>
                      <p className="text-xs text-emerald-800">
                        {t(
                          lang,
                          "Skorun veritabanına kaydedildi. Diğer aşamaya geçebilir veya gelişim karneni inceleyebilirsin.",
                          "Your score is saved in the database. Continue to the remaining phase or inspect your progress report."
                        )}
                      </p>
                    </div>
                  </div>
                  {testType === "pretest" && !myPosttest && (
                    <button
                      type="button"
                      onClick={() => setTestType("posttest")}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2.5 text-xs font-bold text-white hover:bg-teal-800"
                    >
                      {t(lang, "Son Test'e (Post-Test) Geç", "Continue to Post-Test")}
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  )}
                  {testType === "posttest" && !myPretest && (
                    <button
                      type="button"
                      onClick={() => setTestType("pretest")}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-bold text-white hover:bg-slate-800"
                    >
                      {t(lang, "Ön Test'e (Pre-Test) Geç", "Continue to Pre-Test")}
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  )}
                </div>
              ) : (
                <>
                  {!verifiedConsent && (
                    <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950">
                      <div className="flex items-center gap-2">
                        <Lock className="h-4 w-4 shrink-0 text-amber-700" />
                        <span>
                          {t(
                            lang,
                            "Testi göndermek için önce Veli İzni adımını tamamlaman gerekiyor.",
                            "Complete the Parental Consent step before submitting the exam."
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
                    <div className="grid gap-4 md:grid-cols-2">
                      {PRETEST_QUESTIONS.map((q) => (
                        <div
                          key={q.id}
                          className="print-break-avoid rounded-xl border border-slate-200 bg-white p-4 shadow-xs space-y-3"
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
                            `${testType === "pretest" ? "Ön Testi (Pre-Test)" : "Son Testi (Post-Test)"} Tamamla ve Kaydet (${studentCode})`,
                            `Submit & Save ${testType === "pretest" ? "Pre-Test" : "Post-Test"} (${studentCode})`
                          )
                        : t(
                            lang,
                            "Göndermek için Önce Veli İznini Tamamla",
                            "Complete Consent First to Submit"
                          )}
                    </button>
                  </form>
                </>
              )}
            </>
          )}
        </div>
      )}

      {/* TAB 3: SATISFACTION, SUS & TOPIC SURVEY (SMART SUMMARY + UPDATE FLOW) */}
      {activeTab === "sus" && (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left: Satisfaction & SUS */}
          <div className="lg:col-span-6">
            {mySatisfaction && !editingSus ? (
              <div className="rounded-2xl border border-emerald-200 bg-white p-6 shadow-sm space-y-5">
                <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
                  <div>
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-extrabold text-emerald-900">
                      <CheckCircle2 className="h-3 w-3" />
                      {t(lang, "DEĞERLENDİRMEN KAYDEDİLDİ", "FEEDBACK SAVED")}
                    </span>
                    <h2 className="mt-1.5 text-base font-extrabold text-slate-900">
                      {t(
                        lang,
                        "Kayıtlı Memnuniyet & SUS Puanların",
                        "Your Saved Satisfaction & SUS Ratings"
                      )}
                    </h2>
                    <p className="text-[11px] text-slate-500">
                      {t(
                        lang,
                        `Kod: ${mySatisfaction.participant_code} • Son güncelleme: `,
                        `Code: ${mySatisfaction.participant_code} • Last updated: `
                      )}
                      {new Date(mySatisfaction.submitted_at).toLocaleDateString(
                        lang === "tr" ? "tr-TR" : "en-US"
                      )}
                    </p>
                  </div>
                  <div className="rounded-xl bg-teal-50 border border-teal-200 px-3 py-2 text-center">
                    <div className="flex items-center justify-center gap-1 font-mono text-base font-extrabold text-teal-800">
                      <Star className="h-4 w-4 fill-amber-400 text-amber-500" />
                      {mySatisfaction.overall_rating}/5
                    </div>
                    <div className="font-mono text-[10px] font-bold text-slate-600">
                      SUS {mySatisfaction.sus_score}/100
                    </div>
                  </div>
                </div>

                {susSavedMsg && (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-900">
                    ✓ {susSavedMsg}
                  </div>
                )}

                <div className="space-y-3">
                  {(
                    [
                      [
                        t(lang, "Problem Çözme Özgüveni Artışı", "Confidence Gain"),
                        mySatisfaction.confidence_rating,
                      ],
                      [
                        t(lang, "Hint-First Mentor Anlatım Netliği", "Hint-First Clarity"),
                        mySatisfaction.clarity_rating,
                      ],
                      [
                        t(lang, "Canlı Beyaz Tahta & Grafik Ergonomisi", "Whiteboard Ergonomics"),
                        mySatisfaction.whiteboard_rating,
                      ],
                      [
                        t(lang, "Genel Memnuniyet Puanı", "Overall Satisfaction"),
                        mySatisfaction.overall_rating,
                      ],
                    ] as const
                  ).map(([label, score]) => (
                    <div key={label} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="font-medium text-slate-700">{label}</span>
                        <span className="font-mono font-bold text-teal-800">
                          {score} / 5
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-teal-600"
                          style={{ width: `${(score / 5) * 100}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs">
                  <div className="text-[11px] font-bold text-slate-500">
                    {t(lang, "Kayıtlı Yorumun:", "Your Saved Comment:")}
                  </div>
                  <p className="mt-1 italic text-slate-800">
                    &ldquo;{mySatisfaction.feedback_note}&rdquo;
                  </p>
                </div>

                <button
                  type="button"
                  onClick={startEditingSus}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-teal-600 bg-teal-50 px-4 py-2.5 text-xs font-extrabold text-teal-900 hover:bg-teal-100"
                >
                  <Edit3 className="h-4 w-4" />
                  {t(lang, "Memnuniyeti Güncelle", "Update My Satisfaction")}
                </button>
              </div>
            ) : (
              <form
                onSubmit={handleSusSubmit}
                className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="rounded bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-900 border border-amber-200">
                      {mySatisfaction
                        ? t(lang, "MEMNUNİYET GÜNCELLEME", "UPDATING SATISFACTION")
                        : t(lang, "ANONİM DEĞERLENDİRME • ZERO-PII", "ANONYMOUS FEEDBACK • ZERO-PII")}
                    </span>
                    <h2 className="mt-1.5 text-base font-bold text-slate-900">
                      {mySatisfaction
                        ? t(lang, "Memnuniyet & SUS Puanlarını Güncelle", "Update Satisfaction & SUS Ratings")
                        : t(lang, "Memnuniyet & SUS Kullanılabilirlik Formu", "Satisfaction & SUS Usability Form")}
                    </h2>
                  </div>
                  <span className="rounded-lg bg-slate-900 px-2.5 py-1 font-mono text-[11px] font-bold text-white">
                    {studentCode}
                  </span>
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
                    <span className="font-mono font-bold text-slate-900">
                      {susScore} / 100
                    </span>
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
                    {t(lang, "Kısa Geri Bildirim (Ad-soyad yazma)", "Brief Feedback (No real names)")}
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

                <div className="flex gap-2">
                  <button
                    type="submit"
                    className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-xs font-bold text-white hover:bg-teal-800"
                  >
                    <MessageSquareHeart className="h-4 w-4" />
                    {mySatisfaction
                      ? t(lang, "Değişiklikleri Kaydet", "Save Updates")
                      : t(lang, "Memnuniyet Değerlendirmemi Kaydet", "Save My Feedback")}
                  </button>
                  {mySatisfaction && (
                    <button
                      type="button"
                      onClick={() => setEditingSus(false)}
                      className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      {t(lang, "İptal", "Cancel")}
                    </button>
                  )}
                </div>
              </form>
            )}
          </div>

          {/* Right: Challenging Math Topics Survey (Smart Summary + Update) */}
          <div className="lg:col-span-6 space-y-5">
            {savedTopicVote && !editingTopicSurvey ? (
              <div className="rounded-2xl border border-teal-200 bg-white p-6 shadow-sm space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="inline-flex items-center gap-1 rounded-full bg-teal-100 px-2.5 py-0.5 text-[10px] font-extrabold text-teal-900">
                      <CheckCircle2 className="h-3 w-3" />
                      {t(lang, "KONU TERCİHİN KAYDEDİLDİ", "TOPIC PREFERENCES SAVED")}
                    </span>
                    <h2 className="mt-1.5 text-sm font-bold text-slate-900">
                      {t(
                        lang,
                        "Zorlandığın Matematik Konuları Tercihin",
                        "Your Challenging Math Topic Picks"
                      )}
                    </h2>
                  </div>
                  <Sparkles className="h-5 w-5 text-teal-700" />
                </div>

                {topicSurveySavedMsg && (
                  <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-900">
                    ✓ {topicSurveySavedMsg}
                  </div>
                )}

                <div className="flex flex-wrap gap-2">
                  {savedTopicVote.map((key) => {
                    const topic = surveyTopics.find((item) => item.topic_key === key);
                    return (
                      <span
                        key={key}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-teal-300 bg-teal-50 px-3 py-1.5 text-xs font-bold text-teal-900"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5 text-teal-700" />
                        {topic
                          ? lang === "tr"
                            ? topic.label_tr
                            : topic.label_en
                          : key}
                      </span>
                    );
                  })}
                </div>

                <p className="text-[11px] text-slate-500">
                  {t(
                    lang,
                    "Bu tercihlerin mentorların canlı ders ve PDF föy önceliklerini belirlemesine yardımcı oluyor.",
                    "Your selections help mentors prioritize live lessons and PDF study sheets."
                  )}
                </p>

                <button
                  type="button"
                  onClick={() => {
                    setSelectedSurveyKeys(savedTopicVote);
                    setTopicSurveySavedMsg("");
                    setEditingTopicSurvey(true);
                  }}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-slate-50 px-4 py-2 text-xs font-bold text-slate-800 hover:bg-slate-100"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  {t(lang, "Konu Tercihlerimi Güncelle", "Update Topic Preferences")}
                </button>
              </div>
            ) : (
              <form
                onSubmit={handleTopicSurveySubmit}
                className="rounded-2xl border border-teal-200 bg-white p-5 shadow-sm space-y-3"
              >
                <div>
                  <span className="rounded border border-teal-200 bg-teal-50 px-2 py-0.5 text-[10px] font-bold text-teal-900">
                    {savedTopicVote
                      ? t(lang, "TERCİH GÜNCELLEME • CANLI DB", "UPDATE PICKS • LIVE DB")
                      : t(lang, "CANLI KONU İHTİYAÇ ANKETİ", "LIVE TOPIC NEEDS SURVEY")}
                  </span>
                  <h2 className="mt-1.5 text-sm font-bold text-slate-900">
                    {t(
                      lang,
                      "En Çok Zorlandığın Matematik Konuları",
                      "Most Challenging Math Topics"
                    )}
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    {t(
                      lang,
                      "En çok zorlandığın 1–3 konuyu seçip kaydet; daha sonra istediğin zaman güncelleyebilirsin.",
                      "Select 1–3 topics you find hardest; you can update your picks anytime."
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

                <div className="flex gap-2">
                  <button
                    type="submit"
                    disabled={selectedSurveyKeys.length === 0}
                    className="flex-1 rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {savedTopicVote
                      ? t(
                          lang,
                          `Tercihlerimi Güncelle (${selectedSurveyKeys.length} seçili)`,
                          `Update Picks (${selectedSurveyKeys.length} selected)`
                        )
                      : t(
                          lang,
                          `Konu Tercihimi Kaydet (${selectedSurveyKeys.length} seçili)`,
                          `Save Topic Picks (${selectedSurveyKeys.length} selected)`
                        )}
                  </button>
                  {savedTopicVote && (
                    <button
                      type="button"
                      onClick={() => setEditingTopicSurvey(false)}
                      className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      {t(lang, "İptal", "Cancel")}
                    </button>
                  )}
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: PERSONAL PROGRESS REPORT CARD */}
      {activeTab === "results" && (
        <div className="space-y-4">
          {lastResult && (
            <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-4 space-y-1">
              <div className="flex items-center gap-2 text-sm font-bold text-emerald-950">
                <CheckCircle2 className="h-4 w-4 text-emerald-700" />
                {lastResult.test_type === "pretest" ? "ÖN TEST" : "SON TEST"} KAYDEDİLDİ —{" "}
                {lastResult.student_code}: {lastResult.total_score}/
                {lastResult.total_questions} (%
                {Math.round(
                  (lastResult.total_score / Math.max(1, lastResult.total_questions)) * 100
                )}
                )
              </div>
              <p className="text-xs text-emerald-900">
                {t(lang, "Fonksiyonlar", "Functions")}: {lastResult.functions_score}/5 •{" "}
                {t(lang, "Polinomlar", "Polynomials")}: {lastResult.polynomials_score}/5 •{" "}
                {t(lang, "2. Dereceden", "Quadratics")}: {lastResult.quadratics_score}/5
              </p>
            </div>
          )}

          {/* Visual Pre -> Post Comparison Card */}
          {myPretest && myPosttest && (
            <div className="rounded-2xl border border-teal-200 bg-gradient-to-br from-white to-teal-50/40 p-6 shadow-sm space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className="rounded-full bg-teal-100 px-2.5 py-0.5 text-[10px] font-extrabold text-teal-900">
                    {t(lang, "KİŞİSEL AKADEMİK GELİŞİM KARNESİ", "PERSONAL PROGRESS REPORT")}
                  </span>
                  <h2 className="mt-1 text-lg font-extrabold text-slate-900">
                    {studentCode} — Pre-Test → Post-Test Karşılaştırması
                  </h2>
                </div>
                {gainPp !== null && (
                  <div className="rounded-xl bg-emerald-600 px-4 py-2 text-white shadow-xs">
                    <div className="text-[10px] font-semibold opacity-90">
                      {t(lang, "Net Artış", "Net Gain")}
                    </div>
                    <div className="font-mono text-lg font-extrabold">
                      {gainPp >= 0 ? `+${gainPp}` : gainPp} puan
                    </div>
                  </div>
                )}
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                {(
                  [
                    [
                      t(lang, "Fonksiyonlar", "Functions"),
                      myPretest.functions_score,
                      myPosttest.functions_score,
                    ],
                    [
                      t(lang, "Polinomlar", "Polynomials"),
                      myPretest.polynomials_score,
                      myPosttest.polynomials_score,
                    ],
                    [
                      t(lang, "2. Dereceden Denklemler", "Quadratics"),
                      myPretest.quadratics_score,
                      myPosttest.quadratics_score,
                    ],
                  ] as const
                ).map(([topicLabel, preVal, postVal]) => {
                  const diff = postVal - preVal;
                  return (
                    <div
                      key={topicLabel}
                      className="rounded-xl border border-slate-200 bg-white p-4 space-y-2"
                    >
                      <div className="flex items-center justify-between text-xs font-bold text-slate-800">
                        <span>{topicLabel}</span>
                        <span
                          className={`rounded px-1.5 py-0.5 font-mono text-[10px] ${
                            diff >= 0
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {diff >= 0 ? `+${diff}` : diff} doğru
                        </span>
                      </div>
                      <div className="flex items-center justify-between font-mono text-xs text-slate-600">
                        <span>Ön: {preVal}/5</span>
                        <span>Son: <strong className="text-teal-800">{postVal}/5</strong></span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-teal-600"
                          style={{ width: `${(postVal / 5) * 100}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  {t(lang, "Kayıtlı Test Sonuçlarım", "My Recorded Assessment Results")}
                </h2>
                <p className="text-xs text-slate-500">
                  {t(
                    lang,
                    "Burada yalnızca kendi anonim STD koduna ait test kayıtlarını görürsün.",
                    "Only your own anonymous STD assessment records appear here."
                  )}
                </p>
              </div>
              {!bothExamsDone && (
                <button
                  type="button"
                  onClick={() => setActiveTab("exam")}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-teal-800"
                >
                  {myPretest
                    ? t(lang, "Son Test'i Çöz →", "Take Post-Test →")
                    : t(lang, "Ön Test'i Çöz →", "Take Pre-Test →")}
                </button>
              )}
            </div>

            {myAssessments.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center text-xs text-slate-500 space-y-2">
                <p>
                  {t(
                    lang,
                    "Henüz tamamladığın bir test bulunmuyor.",
                    "You haven't completed any tests yet."
                  )}
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab("exam")}
                  className="rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-bold text-white hover:bg-teal-800"
                >
                  {t(lang, "Ön Test'e Başla", "Start Pre-Test")}
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                      <th className="px-3 py-2">{t(lang, "Aşama", "Phase")}</th>
                      <th className="px-3 py-2 text-center">{t(lang, "Fonksiyon", "Functions")}</th>
                      <th className="px-3 py-2 text-center">{t(lang, "Polinom", "Polynomials")}</th>
                      <th className="px-3 py-2 text-center">{t(lang, "2. Derece", "Quadratics")}</th>
                      <th className="px-3 py-2 text-right">{t(lang, "Toplam", "Total")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {myAssessments.map((s) => (
                      <tr key={s.id} className="hover:bg-slate-50">
                        <td className="px-3 py-2.5">
                          <span
                            className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                              s.test_type === "posttest"
                                ? "bg-teal-100 text-teal-900"
                                : "bg-slate-100 text-slate-700"
                            }`}
                          >
                            {s.test_type === "posttest"
                              ? "Week 6–8 Post-Test"
                              : "Week 4 Pre-Test"}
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
                          {Math.round(
                            (s.total_score / Math.max(1, s.total_questions)) * 100
                          )}
                          )
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function AssessmentPage() {
  return (
    <RouteGuard
      allowedRoles={["student"]}
      pageTitleTr="Öğrenci Testleri, Veli İzni ve Memnuniyet"
      pageTitleEn="Student Tests, Consent & Satisfaction"
    >
      <AssessmentContent />
    </RouteGuard>
  );
}
