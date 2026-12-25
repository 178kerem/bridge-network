"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Camera,
  CheckCircle2,
  HelpCircle,
  Lock,
  Send,
  ShieldCheck,
  UploadCloud,
} from "lucide-react";
import { useAppContext } from "./AppProvider";
import {
  DELIVERY_MODE_LABELS,
  DIFFICULTY_LABELS,
  STUCK_CATEGORY_LABELS,
  t,
  TOPIC_LABELS,
} from "@/lib/i18n";
import { dbStore } from "@/lib/store";
import type {
  DeliveryMode,
  DifficultyLevel,
  QuestionItem,
  StuckCategory,
  TopicKey,
} from "@/types";

interface QuestionUploadFormProps {
  onCreated: (question: QuestionItem) => void;
}

export function QuestionUploadForm({ onCreated }: QuestionUploadFormProps) {
  const { lang, currentUser } = useAppContext();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const isStudent = currentUser?.role === "student";
  const [studentCode, setStudentCode] = useState(
    isStudent ? currentUser.identifier : ""
  );
  const [grade, setGrade] = useState(
    isStudent && currentUser.grade ? currentUser.grade : "12. Sınıf / YKS"
  );
  const [topic, setTopic] = useState<TopicKey>("functions");
  const [difficulty, setDifficulty] = useState<DifficultyLevel>("intermediate");
  const [stuckCategory, setStuckCategory] =
    useState<StuckCategory>("concept_gap");
  const [deliveryMode, setDeliveryMode] = useState<DeliveryMode>("live_45");
  const [title, setTitle] = useState("");
  const [stuckPoint, setStuckPoint] = useState("");
  const [imageData, setImageData] = useState<string>("");
  const [successMsg, setSuccessMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    if (currentUser?.role === "student") {
      setStudentCode(currentUser.identifier);
      if (currentUser.grade) setGrade(currentUser.grade);
    }
  }, [currentUser]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setErrorMsg(
        t(
          lang,
          "Lütfen 2 MB altında bir soru fotoğrafı yükleyin.",
          "Please upload a question photo smaller than 2 MB."
        )
      );
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setImageData(reader.result);
        setErrorMsg("");
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");

    if (!title.trim() || !stuckPoint.trim()) {
      setErrorMsg(
        t(
          lang,
          "Lütfen soru başlığı ve takıldığın noktayı yaz.",
          "Please enter both a question summary and your stuck point."
        )
      );
      return;
    }

    const effectiveCode = isStudent ? currentUser.identifier : studentCode;
    const effectiveOwnerId = isStudent ? currentUser.id : undefined;

    const created = dbStore.addQuestion({
      owner_id: effectiveOwnerId,
      student_code: effectiveCode,
      grade,
      topic,
      difficulty,
      stuck_category: stuckCategory,
      delivery_mode: deliveryMode,
      title,
      stuck_point: stuckPoint,
      image_data: imageData,
    });

    onCreated(created);
    if (!isStudent) setStudentCode("");
    setTitle("");
    setStuckPoint("");
    setImageData("");
    if (fileInputRef.current) fileInputRef.current.value = "";
    setSuccessMsg(
      t(
        lang,
        `Sorun ${created.student_code} kişisel hesabına eklendi ve Mentor Eşleştirme Panosuna bildirim olarak gönderildi!`,
        `Question saved to ${created.student_code} and sent as a live notification to Mentors!`
      )
    );
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="wf-card space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div>
          <span className="wf-only mb-1 rounded bg-slate-900 px-1.5 py-0.5 text-[10px] font-bold text-white">
            MODULE 1: ANONYMIZED DIAGNOSTIC QUESTION-UPLOAD HUB
          </span>
          <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
            <Camera className="h-4 w-4 text-teal-700" />
            {t(
              lang,
              "Çözemediğin Soruyu Yükle",
              "Upload Your Unsolved Math Question"
            )}
          </h2>
          <p className="text-xs text-slate-500">
            {t(
              lang,
              "Fotoğrafını yükle, konuyu ve takılma türünü seç. Mentor eşleştiğinde veya canlı ders açtığında anlık bildirim alırsın.",
              "Upload a photo, tag topic and stuck-point type. You will receive instant notifications when a mentor matches or starts a live room."
            )}
          </p>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-800">
          <Lock className="h-3 w-3" />
          {t(lang, "Anonim & Ücretsiz", "Anonymous & Free")}
        </span>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">
            {isStudent
              ? t(lang, "Kişisel Anonim Kodun (Kilitli)", "Your Anonymized Code (Locked)")
              : t(
                  lang,
                  "Anonim Öğrenci Kodu (Opsiyonel)",
                  "Anonymous Student Code (Optional)"
                )}
          </label>
          {isStudent ? (
            <div className="flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-2">
              <span className="font-mono text-xs font-extrabold text-emerald-950">
                {currentUser.identifier}
              </span>
              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-800">
                <ShieldCheck className="h-3.5 w-3.5" />
                {currentUser.consent_code ?? "Veli Onaylı"}
              </span>
            </div>
          ) : (
            <input
              type="text"
              value={studentCode}
              onChange={(e) => setStudentCode(e.target.value)}
              placeholder={t(
                lang,
                "Boş bırak → otomatik STD-08 atanır",
                "Leave blank → auto-assigns STD-08"
              )}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs focus:border-teal-600 focus:outline-none"
            />
          )}
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">
            {t(lang, "Sınıf Düzeyi", "Grade Level")}
          </label>
          <select
            value={grade}
            onChange={(e) => setGrade(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs focus:border-teal-600 focus:outline-none"
          >
            <option value="9. Sınıf">9. Sınıf / Grade 9</option>
            <option value="10. Sınıf">10. Sınıf / Grade 10</option>
            <option value="11. Sınıf">11. Sınıf / Grade 11</option>
            <option value="12. Sınıf / YKS">12. Sınıf / YKS</option>
            <option value="Mezun / YKS">Mezun / YKS</option>
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">
            {t(lang, "Matematik Konusu (Öncelikli)", "Math Topic (Prioritized)")}{" "}
            *
          </label>
          <select
            value={topic}
            onChange={(e) => setTopic(e.target.value as TopicKey)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs focus:border-teal-600 focus:outline-none"
          >
            {(Object.keys(TOPIC_LABELS) as TopicKey[]).map((key) => (
              <option key={key} value={key}>
                {TOPIC_LABELS[key][lang]}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">
            {t(lang, "Zorluk Düzeyi", "Difficulty Level")}
          </label>
          <select
            value={difficulty}
            onChange={(e) => setDifficulty(e.target.value as DifficultyLevel)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs focus:border-teal-600 focus:outline-none"
          >
            {(Object.keys(DIFFICULTY_LABELS) as DifficultyLevel[]).map(
              (key) => (
                <option key={key} value={key}>
                  {DIFFICULTY_LABELS[key][lang]}
                </option>
              )
            )}
          </select>
        </div>
      </div>

      {/* Hint-First Diagnostic Tag Selector */}
      <div>
        <label className="mb-1.5 block text-xs font-semibold text-slate-700">
          {t(
            lang,
            "Takılma Türü Teşhisi (Hint-First Ön Etiket)",
            "Stuck-Point Diagnostic Tag (Hint-First)"
          )}{" "}
          *
        </label>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {(Object.keys(STUCK_CATEGORY_LABELS) as StuckCategory[]).map(
            (cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setStuckCategory(cat)}
                className={`rounded-lg border px-2.5 py-2 text-center text-[11px] font-semibold transition-colors ${
                  stuckCategory === cat
                    ? "border-teal-700 bg-teal-700 text-white"
                    : "border-slate-200 bg-slate-50 text-slate-700 hover:border-teal-400"
                }`}
              >
                {STUCK_CATEGORY_LABELS[cat][lang]}
              </button>
            )
          )}
        </div>
      </div>

      {/* Fallback Plan Flexible Delivery Selector */}
      <div>
        <label className="mb-1.5 block text-xs font-semibold text-slate-700">
          {t(
            lang,
            "Katılım Tercihi (Deneme Sınavı Çakışmaları İçin B Planı Seçenekleri)",
            "Session Format (Fallback Plan Options for Mock-Exam Conflicts)"
          )}
        </label>
        <div className="grid gap-2 sm:grid-cols-3">
          {(Object.keys(DELIVERY_MODE_LABELS) as DeliveryMode[]).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setDeliveryMode(mode)}
              className={`rounded-lg border px-2.5 py-2 text-left text-[11px] font-semibold transition-colors ${
                deliveryMode === mode
                  ? "border-teal-700 bg-teal-50 text-teal-950 ring-1 ring-teal-600"
                  : "border-slate-200 bg-white text-slate-700 hover:border-teal-300"
              }`}
            >
              {DELIVERY_MODE_LABELS[mode][lang]}
            </button>
          ))}
        </div>
      </div>

      <div>
        <label className="mb-1 block text-xs font-semibold text-slate-700">
          {t(lang, "Soru Başlığı / Kısa İfade", "Question Title / Equation Summary")}{" "}
          *
        </label>
        <input
          type="text"
          required
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={t(
            lang,
            "Örn: P(x) polinomunun x² - 1 ile bölümünden kalanı bulma",
            "e.g. Finding remainder of P(x) divided by x² - 1"
          )}
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-teal-600 focus:outline-none"
        />
      </div>

      <div>
        <label className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
          <HelpCircle className="h-3.5 w-3.5 text-amber-600" />
          {t(
            lang,
            "Nerede Takıldın? (Mentor ilk ipucunu buradan başlatacak)",
            "Where Did You Get Stuck? (Tutor starts Hint-First from here)"
          )}{" "}
          *
        </label>
        <textarea
          required
          rows={2}
          value={stuckPoint}
          onChange={(e) => setStuckPoint(e.target.value)}
          placeholder={t(
            lang,
            "Hangi adıma kadar geldin, hangi formülü kurarken karıştırdın?",
            "Which step did you reach, and which rule or transition felt unclear?"
          )}
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-teal-600 focus:outline-none"
        />
      </div>

      <div>
        <label className="mb-1 block text-xs font-semibold text-slate-700">
          {t(
            lang,
            "Soru Fotoğrafı (JPG / PNG — İsteğe bağlı; boşsa otomatik matematik kartı üretilir)",
            "Question Photo (JPG / PNG — Optional; auto-generates math snapshot if empty)"
          )}
        </label>
        <div
          onClick={() => fileInputRef.current?.click()}
          className="wf-zone flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 p-4 text-center transition-colors hover:border-teal-500"
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            className="hidden"
          />
          {imageData ? (
            <div className="space-y-2">
              <img
                src={imageData}
                alt="Question preview"
                className="mx-auto max-h-36 rounded-lg border border-slate-200 object-contain"
              />
              <span className="text-[11px] font-semibold text-teal-700">
                {t(
                  lang,
                  "Fotoğraf hazır — değiştirmek için tıkla",
                  "Photo ready — click to replace"
                )}
              </span>
            </div>
          ) : (
            <>
              <UploadCloud className="h-6 w-6 text-slate-400" />
              <p className="mt-1 text-xs font-medium text-slate-700">
                {t(lang, "Fotoğraf seçmek için tıkla", "Click to upload question photo")}
              </p>
              <p className="text-[11px] text-slate-500">PNG, JPG, WebP (max 2 MB)</p>
            </>
          )}
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
          {errorMsg}
        </div>
      )}
      {successMsg && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {successMsg}
        </div>
      )}

      <button
        type="submit"
        className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-xs font-bold text-white transition-colors hover:bg-teal-800"
      >
        <Send className="h-3.5 w-3.5" />
        {t(
          lang,
          "Soruyu Kişisel Hesabıma & Mentor Havuzuna Gönder",
          "Submit to My Personal Space & Mentor Queue"
        )}
      </button>
    </form>
  );
}
