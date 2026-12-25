"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  GraduationCap,
  KeyRound,
  Loader2,
  Lock,
  LogIn,
  Mail,
  MailCheck,
  Send,
  Settings2,
  ShieldCheck,
  Sparkles,
  UserCheck,
  UserPlus,
  X,
} from "lucide-react";
import { useAppContext } from "@/components/AppProvider";
import { MENTOR_INVITE_CODE } from "@/lib/authCrypto";
import {
  clearEmailJsRuntimeConfig,
  getEmailJsConfig,
  saveEmailJsRuntimeConfig,
  sendGuardianOtpEmail,
  type EmailJsConfig,
} from "@/lib/guardianEmail";
import { dbStore } from "@/lib/store";
import type { ParentalConsent, UserAccount } from "@/types";

type AuthTab = "login" | "student_register" | "mentor_register";

function LoginContent() {
  const { lang, currentUser, login, quickDemoLogin, logout, refreshUser } =
    useAppContext();
  const router = useRouter();
  const searchParams = useSearchParams();
  const tr = lang === "tr";

  const initialTab =
    searchParams.get("tab") === "student"
      ? "student_register"
      : searchParams.get("tab") === "mentor"
      ? "mentor_register"
      : "login";

  const [tab, setTab] = useState<AuthTab>(initialTab);

  // Login form
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState("");

  // EmailJS real mail provider state
  const [emailCfg, setEmailCfg] = useState<EmailJsConfig>({
    serviceId: "",
    templateId: "",
    publicKey: "",
    source: "none",
  });
  const [emailModalOpen, setEmailModalOpen] = useState(false);
  const [ejServiceId, setEjServiceId] = useState("");
  const [ejTemplateId, setEjTemplateId] = useState("");
  const [ejPublicKey, setEjPublicKey] = useState("");
  const [testEmailTarget, setTestEmailTarget] = useState("");
  const [testEmailStatus, setTestEmailStatus] = useState<{
    type: "idle" | "sending" | "ok" | "error";
    msg: string;
  }>({ type: "idle", msg: "" });

  // Student registration (Real Email 2-Step Parental Consent — Zero Simulation!)
  const [stuGrade, setStuGrade] = useState("12. Sınıf / YKS");
  const [stuPassword, setStuPassword] = useState("");
  const [stuPasswordConfirm, setStuPasswordConfirm] = useState("");
  const [guardianEmail, setGuardianEmail] = useState("");
  const [sendingOtp, setSendingOtp] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [otpChallenge, setOtpChallenge] = useState<{
    otpHash: string;
    maskedEmail: string;
    expiresAt: string;
    attemptsLeft: number;
  } | null>(null);
  const [enteredOtp, setEnteredOtp] = useState("");
  const [acceptedSafety, setAcceptedSafety] = useState(false);
  const [acceptedSmallGroup, setAcceptedSmallGroup] = useState(false);
  const [acceptedPrivacy, setAcceptedPrivacy] = useState(false);
  const [stuError, setStuError] = useState("");
  const [createdStudent, setCreatedStudent] = useState<{
    user: UserAccount;
    consent: ParentalConsent;
  } | null>(null);

  // Mentor registration
  const [mentorName, setMentorName] = useState("");
  const [mentorEmail, setMentorEmail] = useState("");
  const [mentorDept, setMentorDept] = useState("Bilgisayar Mühendisliği");
  const [mentorInvite, setMentorInvite] = useState("");
  const [mentorPassword, setMentorPassword] = useState("");
  const [mentorEthics, setMentorEthics] = useState(false);
  const [mentorError, setMentorError] = useState("");

  useEffect(() => {
    const cfg = getEmailJsConfig();
    setEmailCfg(cfg);
    setEjServiceId(cfg.serviceId);
    setEjTemplateId(cfg.templateId);
    setEjPublicKey(cfg.publicKey);
  }, []);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  const openEmailSettingsModal = () => {
    const cfg = getEmailJsConfig();
    setEjServiceId(cfg.serviceId);
    setEjTemplateId(cfg.templateId);
    setEjPublicKey(cfg.publicKey);
    setTestEmailStatus({ type: "idle", msg: "" });
    setEmailModalOpen(true);
  };

  const handleSaveEmailConfig = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ejServiceId.trim() || !ejTemplateId.trim() || !ejPublicKey.trim()) {
      setTestEmailStatus({
        type: "error",
        msg: "Service ID, Template ID ve Public Key alanlarının tamamını girin.",
      });
      return;
    }
    saveEmailJsRuntimeConfig(ejServiceId, ejTemplateId, ejPublicKey);
    const updated = getEmailJsConfig();
    setEmailCfg(updated);
    setStuError("");
    setTestEmailStatus({
      type: "ok",
      msg: "EmailJS ayarları kaydedildi! Şimdi aşağıdan test e-postası göndererek doğrulayabilirsiniz.",
    });
  };

  const handleDisconnectEmailConfig = () => {
    clearEmailJsRuntimeConfig();
    const updated = getEmailJsConfig();
    setEmailCfg(updated);
    setEjServiceId(updated.serviceId);
    setEjTemplateId(updated.templateId);
    setEjPublicKey(updated.publicKey);
    setTestEmailStatus({ type: "idle", msg: "" });
  };

  const handleSendTestEmail = async () => {
    if (!ejServiceId.trim() || !ejTemplateId.trim() || !ejPublicKey.trim()) {
      setTestEmailStatus({
        type: "error",
        msg: "Önce Service ID, Template ID ve Public Key girip kaydedin.",
      });
      return;
    }
    saveEmailJsRuntimeConfig(ejServiceId, ejTemplateId, ejPublicKey);
    setEmailCfg(getEmailJsConfig());

    setTestEmailStatus({
      type: "sending",
      msg: "Gerçek test e-postası gönderiliyor...",
    });
    const res = await sendGuardianOtpEmail({
      guardianEmail: testEmailTarget,
      grade: "12. Sınıf / YKS (Test)",
    });
    if (!res.ok) {
      setTestEmailStatus({ type: "error", msg: res.error });
      return;
    }
    setTestEmailStatus({
      type: "ok",
      msg: `✅ Gerçek 6 haneli doğrulama kodu ${res.maskedEmail} adresine başarıyla gönderildi! Gelen kutunuzu (veya Spam klasörünü) kontrol edin.`,
    });
  };

  const redirectAfterAuth = (user: UserAccount) => {
    const nextPath = searchParams.get("next");
    if (nextPath && nextPath.startsWith("/")) {
      router.push(nextPath);
      return;
    }
    router.push(user.role === "tutor" ? "/tutor" : "/dashboard");
  };

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError("");
    const res = login(identifier, password);
    if (!res.ok) {
      setLoginError(res.error);
      return;
    }
    redirectAfterAuth(res.user);
  };

  const handleQuickDemo = (accountId: string) => {
    const user = quickDemoLogin(accountId);
    if (user) {
      redirectAfterAuth(user);
    }
  };

  // REAL EMAIL DELIVERY: sends 6-digit OTP to guardian's real inbox via EmailJS
  const handleSendRealGuardianOtp = async () => {
    setStuError("");
    if (stuPassword.trim().length < 6) {
      setStuError(
        tr
          ? "Önce en az 6 karakterlik bir öğrenci şifresi belirleyin."
          : "First set a student password of at least 6 characters."
      );
      return;
    }
    if (stuPassword !== stuPasswordConfirm) {
      setStuError(tr ? "Şifreler eşleşmiyor." : "Passwords do not match.");
      return;
    }
    if (emailCfg.source === "none") {
      setStuError(
        tr
          ? "Gerçek e-posta servisi (EmailJS) henüz bağlanmadı. Aşağıdaki 'E-posta Servisini Bağla' butonuna tıklayıp 1 dakikada bağlayın."
          : "Real email service (EmailJS) is not connected yet. Click 'Connect Email Service' below."
      );
      openEmailSettingsModal();
      return;
    }

    setSendingOtp(true);
    const res = await sendGuardianOtpEmail({
      guardianEmail,
      grade: stuGrade,
    });
    setSendingOtp(false);

    if (!res.ok) {
      setStuError(res.error);
      if (res.code === "not_configured") {
        openEmailSettingsModal();
      }
      return;
    }

    // Store ONLY one-way OTP hash — plaintext code is NEVER exposed in UI!
    setOtpChallenge({
      otpHash: res.otpHash,
      maskedEmail: res.maskedEmail,
      expiresAt: res.expiresAt,
      attemptsLeft: 5,
    });
    setEnteredOtp("");
    setResendCooldown(60);
  };

  const handleRegisterStudent = (e: React.FormEvent) => {
    e.preventDefault();
    setStuError("");
    if (!otpChallenge) {
      setStuError(
        tr
          ? "Önce 1. adımda veli e-posta adresine gerçek 6 haneli doğrulama kodu göndermelisiniz."
          : "You must first send a real 6-digit code to your guardian's email in Step 1."
      );
      return;
    }
    if (otpChallenge.attemptsLeft <= 0) {
      setStuError(
        tr
          ? "5 hatalı deneme yapıldı. Güvenlik nedeniyle kod iptal edildi; lütfen yeni kod gönderin."
          : "5 failed attempts reached. Code invalidated; please request a new email code."
      );
      setOtpChallenge(null);
      return;
    }

    const res = dbStore.registerStudentWithConsent({
      grade: stuGrade,
      password: stuPassword,
      contactSeed: guardianEmail,
      enteredOtp,
      expectedOtpHash: otpChallenge.otpHash,
      expiresAt: otpChallenge.expiresAt,
      acceptedSafety,
      acceptedSmallGroup,
      acceptedPrivacy,
    });

    if (!res.ok) {
      const nextLeft = Math.max(0, otpChallenge.attemptsLeft - 1);
      setOtpChallenge((prev) =>
        prev ? { ...prev, attemptsLeft: nextLeft } : null
      );
      setStuError(
        nextLeft === 0
          ? "Kod 5 kez hatalı girildi ve iptal edildi. Lütfen yeni doğrulama kodu gönderin."
          : `${res.error} (Kalan deneme: ${nextLeft})`
      );
      return;
    }

    refreshUser();
    setCreatedStudent({ user: res.user, consent: res.consent });
  };

  const handleRegisterMentor = (e: React.FormEvent) => {
    e.preventDefault();
    setMentorError("");
    const res = dbStore.registerMentor({
      fullName: mentorName,
      email: mentorEmail,
      department: mentorDept,
      inviteCode: mentorInvite,
      password: mentorPassword,
      acceptedEthics: mentorEthics,
    });
    if (!res.ok) {
      setMentorError(res.error);
      return;
    }
    refreshUser();
    redirectAfterAuth(res.user);
  };

  const canSubmitStudent =
    Boolean(otpChallenge) &&
    (otpChallenge?.attemptsLeft ?? 0) > 0 &&
    enteredOtp.trim().length === 6 &&
    acceptedSafety &&
    acceptedSmallGroup &&
    acceptedPrivacy;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      {/* If already signed in, show quick banner */}
      {currentUser && !createdStudent && (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-teal-200 bg-teal-50/80 px-5 py-3.5 text-sm">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-700 text-white">
              {currentUser.role === "tutor" ? (
                <UserCheck className="h-4 w-4" />
              ) : (
                <GraduationCap className="h-4 w-4" />
              )}
            </span>
            <div>
              <p className="font-bold text-teal-950">
                {tr ? "Aktif Oturum:" : "Signed in as:"}{" "}
                <span className="font-mono">{currentUser.display_name}</span> (
                {currentUser.role === "tutor"
                  ? tr
                    ? "Üniversiteli Mentor"
                    : "University Mentor"
                  : tr
                  ? "Anonim Öğrenci"
                  : "Anonymized Student"}
                )
              </p>
              <p className="text-xs text-teal-800">
                {currentUser.role === "student" && currentUser.consent_code
                  ? `Veli Onay Kodu: ${currentUser.consent_code} • ${currentUser.grade}`
                  : currentUser.department ?? currentUser.identifier}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href={currentUser.role === "tutor" ? "/tutor" : "/dashboard"}
              className="rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-bold text-white hover:bg-teal-800"
            >
              {tr ? "Panelime Git →" : "Go to My Panel →"}
            </Link>
            <button
              type="button"
              onClick={logout}
              className="rounded-lg border border-teal-300 bg-white px-3 py-2 text-xs font-semibold text-teal-800 hover:bg-teal-100"
            >
              {tr ? "Çıkış Yap" : "Sign Out"}
            </button>
          </div>
        </div>
      )}

      <div className="grid gap-8 lg:grid-cols-[1fr_1.25fr]">
        {/* Left column: Zero-PII & Role Architecture trust panel */}
        <div className="flex flex-col justify-between rounded-3xl bg-gradient-to-br from-slate-900 via-teal-950 to-slate-900 p-7 text-white shadow-lg">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-400/20 px-3 py-1 text-xs font-bold text-teal-200 ring-1 ring-teal-300/30">
              <Sparkles className="h-3.5 w-3.5" />
              Köprü Ağı v2.0 • Real Email OTP &amp; Zero-PII
            </span>
            <h1 className="mt-4 text-2xl font-extrabold leading-tight sm:text-3xl">
              {tr
                ? "Güvenli, Kişiye Özel ve Gerçek E-posta Veli Onaylı Mentorluk"
                : "Safe, Personal & Real Email Guardian-Verified Tutoring"}
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-slate-300">
              {tr
                ? "Yeni öğrenci kayıtlarında 6 haneli tek kullanımlık onay kodu doğrudan velinin gerçek e-posta kutusuna gönderilir. Kod ekranda gösterilmez ve velinin e-posta adresi veritabanına asla kaydedilmez."
                : "For new students, a real 6-digit OTP is emailed directly to the guardian's inbox. The code is never shown on screen, and the guardian's email is never stored in any database."}
            </p>

            <div className="mt-6 space-y-3.5">
              <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
                <div className="flex items-start gap-3">
                  <MailCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
                  <div>
                    <p className="text-sm font-bold text-white">
                      {tr
                        ? "1. Gerçek E-posta Veli Onay Kilidi (Simülasyon Yok)"
                        : "1. Real Email Guardian OTP Gate (No Simulation)"}
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-slate-300">
                      {tr
                        ? "6 haneli kriptografik kod EmailJS üzerinden velinin gerçek mail kutusuna gider; tarayıcıda yalnızca tek yönlü hash tutulur. Maildeki kod girilmeden hesap açılamaz."
                        : "A cryptographic 6-digit code is delivered to the guardian's real inbox via EmailJS; only a one-way hash is kept client-side."}
                    </p>
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
                <div className="flex items-start gap-3">
                  <Lock className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
                  <div>
                    <p className="text-sm font-bold text-white">
                      {tr
                        ? "2. Canlı Ders Yetkisi Sadece Mentorlarda"
                        : "2. Mentor-Only Live Class Hosting"}
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-slate-300">
                      {tr
                        ? "Öğrenciler yeni canlı ders başlatamaz, yalnızca mentorların açtığı aktif ders lobisine tek tıkla katılır ve El Kaldır (✋) ile etkileşim kurar."
                        : "Students cannot host live rooms; they join active mentor-hosted rooms from the lobby and interact via Raise Hand (✋)."}
                    </p>
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
                <div className="flex items-start gap-3">
                  <GraduationCap className="mt-0.5 h-5 w-5 shrink-0 text-sky-400" />
                  <div>
                    <p className="text-sm font-bold text-white">
                      {tr
                        ? "3. Sıfır Kişisel Veri (Zero-PII • KVKK Uyumlu)"
                        : "3. Zero-PII Architecture (KVKK-Aligned)"}
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-slate-300">
                      {tr
                        ? "Öğrenci ve veli adları veya e-postaları veritabanına asla yazılmaz. Tüm kayıtlar STD-XX anonim kodu ve maskeli doğrulama özetiyle (VERIFIED-XXXX) saklanır."
                        : "Student and guardian real names or emails are never persisted. Records store only STD-XX codes and masked proof hashes."}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-6 border-t border-white/10 pt-4 text-[11px] text-slate-400">
            {tr
              ? "GLB300 Grup 1 (SDG 4) • Designed in line with KVKK principles • %100 Ücretsiz"
              : "GLB300 Group 1 (SDG 4) • Designed in line with KVKK principles • 100% Free"}
          </div>
        </div>

        {/* Right column: Interactive 3-Tab Auth Card */}
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          {/* Tabs */}
          <div className="grid grid-cols-3 gap-1.5 rounded-2xl bg-slate-100 p-1.5">
            <button
              type="button"
              onClick={() => {
                setTab("login");
                setCreatedStudent(null);
              }}
              className={`flex items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-xs font-bold transition ${
                tab === "login"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <LogIn className="h-3.5 w-3.5" />
              {tr ? "Giriş Yap" : "Sign In"}
            </button>
            <button
              type="button"
              onClick={() => {
                setTab("student_register");
                setCreatedStudent(null);
              }}
              className={`flex items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-xs font-bold transition ${
                tab === "student_register"
                  ? "bg-emerald-700 text-white shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <UserPlus className="h-3.5 w-3.5" />
              {tr ? "Öğrenci Kayıt" : "Student Sign Up"}
            </button>
            <button
              type="button"
              onClick={() => {
                setTab("mentor_register");
                setCreatedStudent(null);
              }}
              className={`flex items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-xs font-bold transition ${
                tab === "mentor_register"
                  ? "bg-indigo-700 text-white shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <UserCheck className="h-3.5 w-3.5" />
              {tr ? "Mentor Kayıt" : "Mentor Sign Up"}
            </button>
          </div>

          {/* ================= TAB 1: LOGIN ================= */}
          {tab === "login" && (
            <div className="mt-6">
              <h2 className="text-lg font-extrabold text-slate-900">
                {tr ? "Hesabına Giriş Yap" : "Sign In to Your Account"}
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                {tr
                  ? "Öğrenciler anonim STD-XX koduyla, mentorlar üniversite e-postasıyla giriş yapar."
                  : "Students sign in with their STD-XX code; mentors sign in with their university email."}
              </p>

              <form onSubmit={handleLogin} className="mt-5 space-y-4">
                <div>
                  <label className="mb-1.5 block text-xs font-bold text-slate-700">
                    {tr
                      ? "Öğrenci Kodu (STD-XX) veya Mentor E-postası"
                      : "Student Code (STD-XX) or Mentor Email"}
                  </label>
                  <input
                    type="text"
                    required
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="STD-01  veya  kerem@kopruagi.org"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-bold text-slate-700">
                    {tr ? "Şifre" : "Password"}
                  </label>
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                  />
                </div>

                {loginError && (
                  <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-800">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{loginError}</span>
                  </div>
                )}

                <button
                  type="submit"
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-teal-800"
                >
                  <LogIn className="h-4 w-4" />
                  {tr ? "Giriş Yap" : "Sign In"}
                </button>
              </form>

              {/* Quick Demo Account Picker */}
              <div className="mt-7 border-t border-slate-100 pt-5">
                <div className="mb-3 flex items-center justify-between">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                    {tr
                      ? "Hızlı Demo Hesapları (Tek Tıkla Dene)"
                      : "Quick Demo Accounts (1-Click Test)"}
                  </span>
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[10px] text-slate-600">
                    Öğr: 123456 • Mentor: mentor2026
                  </span>
                </div>

                <div className="space-y-3">
                  <div>
                    <p className="mb-1.5 text-[11px] font-bold text-emerald-800">
                      🎓{" "}
                      {tr
                        ? "Veli Onaylı Öğrenci Hesapları (Canlı Ders Başlatamaz)"
                        : "Consented Student Accounts (Cannot Host Live Class)"}
                    </p>
                    <div className="grid grid-cols-3 gap-2">
                      {[
                        {
                          id: "student-STD-01",
                          code: "STD-01",
                          sub: "12. Sınıf • Canlı Oda Var",
                        },
                        {
                          id: "student-STD-05",
                          code: "STD-05",
                          sub: "12. Sınıf • Hint Kartı",
                        },
                        {
                          id: "student-STD-07",
                          code: "STD-07",
                          sub: "12. Sınıf • Parabol",
                        },
                      ].map((s) => (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => handleQuickDemo(s.id)}
                          className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-2.5 text-left transition hover:border-emerald-400 hover:bg-emerald-100/70"
                        >
                          <p className="font-mono text-xs font-extrabold text-emerald-950">
                            {s.code}
                          </p>
                          <p className="mt-0.5 text-[10px] text-emerald-800">
                            {s.sub}
                          </p>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <p className="mb-1.5 text-[11px] font-bold text-indigo-800">
                      👨‍🏫{" "}
                      {tr
                        ? "Üniversiteli Mentor Hesapları (Canlı Ders & Analitik Yetkisi)"
                        : "University Mentor Accounts (Live Hosting & Analytics)"}
                    </p>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                      {[
                        {
                          id: "tutor-kerem",
                          name: "Kerem Anıl Kol",
                          dept: "Bilgisayar Müh.",
                        },
                        {
                          id: "tutor-ayca",
                          name: "Ayça Gökmen",
                          dept: "MBG",
                        },
                        {
                          id: "tutor-sude",
                          name: "Şerife Sude A.",
                          dept: "MBG",
                        },
                        {
                          id: "tutor-azra",
                          name: "Azra Helvacı",
                          dept: "Mimarlık",
                        },
                        {
                          id: "tutor-merve",
                          name: "Merve Yılmaz",
                          dept: "Mimarlık",
                        },
                      ].map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => handleQuickDemo(m.id)}
                          className="rounded-xl border border-indigo-200 bg-indigo-50/70 p-2.5 text-left transition hover:border-indigo-400 hover:bg-indigo-100/70"
                        >
                          <p className="truncate text-xs font-extrabold text-indigo-950">
                            {m.name}
                          </p>
                          <p className="mt-0.5 truncate text-[10px] text-indigo-800">
                            {m.dept}
                          </p>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ================= TAB 2: STUDENT REGISTRATION WITH REAL EMAIL GUARDIAN OTP ================= */}
          {tab === "student_register" && (
            <div className="mt-6">
              {createdStudent ? (
                <div className="rounded-2xl border border-emerald-300 bg-emerald-50 p-6 text-center">
                  <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-600 text-white">
                    <CheckCircle2 className="h-8 w-8" />
                  </div>
                  <h2 className="mt-4 text-xl font-extrabold text-emerald-950">
                    {tr
                      ? "Veli E-posta Onayı Doğrulandı & Hesabın Oluşturuldu!"
                      : "Guardian Email Verified & Account Created!"}
                  </h2>
                  <p className="mt-2 text-xs leading-relaxed text-emerald-900">
                    {tr
                      ? "KVKK uyumlu Zero-PII sistemimiz gereği gerçek adın ve veli e-posta adresi kaydedilmedi. Bundan sonra giriş yapmak için aşağıdaki anonim öğrenci kodunu kullanacaksın:"
                      : "Under our KVKK-aligned Zero-PII policy, neither your name nor your guardian's email was stored. Use your anonymized code below to sign in:"}
                  </p>
                  <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
                    <div className="rounded-xl border border-emerald-200 bg-white p-3">
                      <p className="text-[10px] font-bold uppercase text-slate-500">
                        {tr ? "Anonim Öğrenci Kodun" : "Your Student Code"}
                      </p>
                      <p className="mt-1 font-mono text-2xl font-black text-teal-800">
                        {createdStudent.user.identifier}
                      </p>
                    </div>
                    <div className="rounded-xl border border-emerald-200 bg-white p-3">
                      <p className="text-[10px] font-bold uppercase text-slate-500">
                        {tr ? "Dijital Veli Onay Kodu" : "Parental Consent ID"}
                      </p>
                      <p className="mt-1 font-mono text-lg font-extrabold text-emerald-800">
                        {createdStudent.consent.consent_code}
                      </p>
                      <p className="font-mono text-[10px] text-slate-500">
                        {createdStudent.consent.guardian_verified_hash}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => redirectAfterAuth(createdStudent.user)}
                    className="mt-5 inline-flex items-center gap-2 rounded-xl bg-teal-700 px-6 py-3 text-sm font-bold text-white shadow-sm hover:bg-teal-800"
                  >
                    {tr ? "Öğrenci Panelime Geç" : "Continue to My Dashboard"}
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <>
                  {/* Email Service Status Bar */}
                  <div
                    className={`flex flex-wrap items-center justify-between gap-2 rounded-2xl border p-3.5 text-xs ${
                      emailCfg.source !== "none"
                        ? "border-emerald-300 bg-emerald-50 text-emerald-950"
                        : "border-amber-300 bg-amber-50 text-amber-950"
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      {emailCfg.source !== "none" ? (
                        <MailCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                      ) : (
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                      )}
                      <div>
                        <p className="font-extrabold">
                          {emailCfg.source !== "none"
                            ? tr
                              ? "Gerçek E-posta Gönderimi Aktif (EmailJS)"
                              : "Real Email Delivery Active (EmailJS)"
                            : tr
                            ? "Gerçek E-posta Servisi Bağlı Değil (Kurulum Gerekli)"
                            : "Real Email Service Not Connected Yet"}
                        </p>
                        <p className="mt-0.5 text-[11px] opacity-90">
                          {emailCfg.source !== "none"
                            ? tr
                              ? "6 haneli onay kodu ekranda GÖSTERİLMEZ; doğrudan velinin gerçek e-posta kutusuna gider."
                              : "The 6-digit OTP is NEVER displayed on screen; it goes directly to the guardian's inbox."
                            : tr
                            ? "Kodun velinin gerçek mail kutusuna düşmesi için ücretsiz EmailJS hesabınızı 1 dakikada bağlayın."
                            : "Connect your free EmailJS account in 1 minute so verification codes arrive in real inboxes."}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={openEmailSettingsModal}
                      className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-[11px] font-bold transition ${
                        emailCfg.source !== "none"
                          ? "border border-emerald-300 bg-white text-emerald-900 hover:bg-emerald-100"
                          : "bg-slate-900 text-white hover:bg-slate-800"
                      }`}
                    >
                      <Settings2 className="h-3.5 w-3.5" />
                      {emailCfg.source !== "none"
                        ? tr
                          ? "Mail Ayarı"
                          : "Mail Config"
                        : tr
                        ? "E-posta Servisini Bağla"
                        : "Connect Email"}
                    </button>
                  </div>

                  <form
                    onSubmit={handleRegisterStudent}
                    className="mt-5 space-y-4"
                  >
                    {/* Step 1: Send Real Email OTP */}
                    <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                      <p className="mb-3 text-xs font-extrabold uppercase tracking-wider text-slate-700">
                        {tr
                          ? "Adım 1 — Sınıf, Şifre ve Gerçek Veli E-postası"
                          : "Step 1 — Grade, Password & Guardian Email"}
                      </p>

                      <div className="grid gap-3 sm:grid-cols-2">
                        <div>
                          <label className="mb-1 block text-xs font-bold text-slate-700">
                            {tr ? "Sınıf Seviyesi" : "Grade Level"}
                          </label>
                          <select
                            value={stuGrade}
                            onChange={(e) => setStuGrade(e.target.value)}
                            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900"
                          >
                            <option value="9. Sınıf">9. Sınıf</option>
                            <option value="10. Sınıf">10. Sınıf</option>
                            <option value="11. Sınıf">11. Sınıf</option>
                            <option value="12. Sınıf / YKS">12. Sınıf / YKS</option>
                          </select>
                        </div>

                        <div>
                          <label className="mb-1 block text-xs font-bold text-slate-700">
                            {tr
                              ? "Veli E-posta Adresi (Gerçek Mail Kutusu) *"
                              : "Guardian Email Address (Real Inbox) *"}
                          </label>
                          <input
                            type="email"
                            required
                            value={guardianEmail}
                            onChange={(e) => {
                              setGuardianEmail(e.target.value);
                              setOtpChallenge(null);
                            }}
                            placeholder="veli@gmail.com"
                            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                          />
                        </div>
                      </div>

                      <div className="mt-3 grid gap-3 sm:grid-cols-2">
                        <div>
                          <label className="mb-1 block text-xs font-bold text-slate-700">
                            {tr
                              ? "Öğrenci Şifresi (En az 6 karakter)"
                              : "Student Password (Min 6 chars)"}
                          </label>
                          <input
                            type="password"
                            value={stuPassword}
                            onChange={(e) => setStuPassword(e.target.value)}
                            placeholder="••••••"
                            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-xs font-bold text-slate-700">
                            {tr ? "Şifre Tekrar" : "Confirm Password"}
                          </label>
                          <input
                            type="password"
                            value={stuPasswordConfirm}
                            onChange={(e) =>
                              setStuPasswordConfirm(e.target.value)
                            }
                            placeholder="••••••"
                            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                          />
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={handleSendRealGuardianOtp}
                        disabled={sendingOtp || resendCooldown > 0}
                        className="mt-3.5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {sendingOtp ? (
                          <Loader2 className="h-4 w-4 animate-spin text-amber-300" />
                        ) : (
                          <Send className="h-4 w-4 text-amber-300" />
                        )}
                        {sendingOtp
                          ? tr
                            ? "Veli E-postasına Gönderiliyor..."
                            : "Sending to Guardian Email..."
                          : resendCooldown > 0
                          ? tr
                            ? `Kod Gönderildi • Tekrar Gönder (${resendCooldown}s)`
                            : `Code Sent • Resend in ${resendCooldown}s`
                          : otpChallenge
                          ? tr
                            ? "Yeni 6 Haneli Doğrulama Kodu Gönder"
                            : "Send New 6-Digit Email Code"
                          : tr
                          ? "1. Adım: 6 Haneli Onay Kodunu Veli E-postasına Gönder"
                          : "Step 1: Email 6-Digit Code to Guardian"}
                      </button>
                    </div>

                    {/* Step 2: Unlocked ONLY after real email was actually delivered */}
                    <div
                      className={`rounded-2xl border p-4 transition ${
                        otpChallenge
                          ? "border-emerald-300 bg-emerald-50/40"
                          : "border-slate-200 bg-slate-50/40 opacity-60"
                      }`}
                    >
                      <p className="text-xs font-extrabold uppercase tracking-wider text-emerald-900">
                        {tr
                          ? "Adım 2 — E-postaya Gelen Kodu Doğrula & Çocuk Güvenliği"
                          : "Step 2 — Verify Emailed Code & Child Safety"}
                      </p>

                      {otpChallenge ? (
                        <div className="mt-3 space-y-3.5">
                          <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-white p-3.5 text-xs text-emerald-950 shadow-2xs">
                            <MailCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                            <div className="leading-relaxed">
                              <p className="font-bold">
                                {tr
                                  ? `6 haneli onay kodu ${otpChallenge.maskedEmail} adresine gönderildi!`
                                  : `A 6-digit code was emailed to ${otpChallenge.maskedEmail}!`}
                              </p>
                              <p className="mt-0.5 text-[11px] text-slate-600">
                                {tr
                                  ? "Veliniz gelen e-postadaki (veya Spam/Gereksiz klasöründeki) 6 haneli kodu okuyup aşağıya girmelidir. Kod 10 dakika geçerlidir ve ekranda asla gösterilmez."
                                  : "Ask your guardian to check their inbox (or Spam folder) and enter the 6-digit code below. Valid for 10 minutes."}
                              </p>
                            </div>
                          </div>

                          {/* 3 Mandatory Guardian Checkboxes */}
                          <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-3">
                            <label className="flex cursor-pointer items-start gap-2.5 text-xs text-slate-700">
                              <input
                                type="checkbox"
                                checked={acceptedSafety}
                                onChange={(e) =>
                                  setAcceptedSafety(e.target.checked)
                                }
                                className="mt-0.5 h-4 w-4 rounded accent-emerald-600"
                              />
                              <span>
                                {tr
                                  ? "Veli olarak kamera-kapalı canlı beyaz tahta, sohbet PII filtresi ve çocuk güvenliği protokolünü okudum ve onaylıyorum."
                                  : "As guardian, I approve the camera-off live whiteboard, chat PII filter, and child safety protocol."}
                              </span>
                            </label>
                            <label className="flex cursor-pointer items-start gap-2.5 text-xs text-slate-700">
                              <input
                                type="checkbox"
                                checked={acceptedSmallGroup}
                                onChange={(e) =>
                                  setAcceptedSmallGroup(e.target.checked)
                                }
                                className="mt-0.5 h-4 w-4 rounded accent-emerald-600"
                              />
                              <span>
                                {tr
                                  ? "Çocuğumun üniversiteli gönüllü mentorlarla Hint-First küçük grup / asenkron matematik oturumlarına katılmasına izin veriyorum."
                                  : "I grant permission for participation in volunteer university Hint-First math sessions."}
                              </span>
                            </label>
                            <label className="flex cursor-pointer items-start gap-2.5 text-xs text-slate-700">
                              <input
                                type="checkbox"
                                checked={acceptedPrivacy}
                                onChange={(e) =>
                                  setAcceptedPrivacy(e.target.checked)
                                }
                                className="mt-0.5 h-4 w-4 rounded accent-emerald-600"
                              />
                              <span>
                                {tr
                                  ? "Gerçek ad-soyad ve veli e-postasının saklanmadığı, yalnızca STD-XX anonim kodu kullanan ve KVKK ilkeleriyle uyumlu (designed in line with KVKK principles) gizlilik yapısını onaylıyorum."
                                  : "I approve the Zero-PII anonymized STD-XX policy designed in line with KVKK principles."}
                              </span>
                            </label>
                          </div>

                          <div>
                            <label className="mb-1 flex items-center justify-between text-xs font-bold text-slate-800">
                              <span>
                                {tr
                                  ? "Veli E-postasına Gelen 6 Haneli Kodu Girin *"
                                  : "Enter 6-Digit Code From Guardian's Email *"}
                              </span>
                              <span className="font-mono text-[10px] font-semibold text-slate-500">
                                {tr
                                  ? `Kalan deneme: ${otpChallenge.attemptsLeft}/5`
                                  : `Attempts left: ${otpChallenge.attemptsLeft}/5`}
                              </span>
                            </label>
                            <input
                              type="text"
                              inputMode="numeric"
                              maxLength={6}
                              value={enteredOtp}
                              onChange={(e) =>
                                setEnteredOtp(e.target.value.replace(/\D/g, ""))
                              }
                              placeholder="• • • • • •"
                              className="w-full rounded-xl border border-emerald-300 bg-white px-3.5 py-2.5 font-mono text-base font-bold tracking-[0.25em] text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                            />
                          </div>
                        </div>
                      ) : (
                        <p className="mt-2 text-xs text-slate-500">
                          {tr
                            ? "🔒 Önce Adım 1'de veli e-posta adresine gerçek 6 haneli doğrulama kodunu gönderin."
                            : "🔒 Complete Step 1 first to send a real 6-digit code to the guardian's email."}
                        </p>
                      )}
                    </div>

                    {stuError && (
                      <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-800">
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                        <span>{stuError}</span>
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={!canSubmitStudent}
                      className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-500"
                    >
                      <ShieldCheck className="h-4 w-4" />
                      {canSubmitStudent
                        ? tr
                          ? "Maildeki Kodu Doğrula & Anonim Hesap Oluştur"
                          : "Verify Emailed Code & Create Anonymized Account"
                        : tr
                        ? "Kilitli: Gerçek Veli Mail Kodu + 3 Güvenlik Onayı Gerekli"
                        : "Locked: Real Guardian Email OTP + 3 Safety Pledges Required"}
                    </button>
                  </form>
                </>
              )}
            </div>
          )}

          {/* ================= TAB 3: MENTOR REGISTRATION ================= */}
          {tab === "mentor_register" && (
            <div className="mt-6">
              <div className="rounded-2xl border border-indigo-200 bg-indigo-50 p-3.5 text-xs text-indigo-950">
                <p className="font-extrabold">
                  {tr
                    ? "Üniversiteli Gönüllü Mentor Başvurusu"
                    : "University Volunteer Mentor Registration"}
                </p>
                <p className="mt-0.5 leading-relaxed">
                  {tr
                    ? "Mentor hesapları yalnızca ekip davet kodu ile açılır ve Canlı Ders Başlatma, Soru Eşleştirme ve Analitik yetkilerine sahip olur."
                    : "Mentor accounts require the team invite code and grant Live Lesson Hosting, Matching Board, and Analytics permissions."}
                </p>
                <p className="mt-1.5 font-mono text-[11px] font-bold text-indigo-800">
                  Pilot Davet Kodu: {MENTOR_INVITE_CODE}
                </p>
              </div>

              <form onSubmit={handleRegisterMentor} className="mt-5 space-y-3.5">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-700">
                      {tr ? "Ad Soyad" : "Full Name"}
                    </label>
                    <input
                      type="text"
                      required
                      value={mentorName}
                      onChange={(e) => setMentorName(e.target.value)}
                      placeholder="Örn. Deniz Kaya"
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-700">
                      {tr ? "Bölüm / Fakülte" : "Department"}
                    </label>
                    <input
                      type="text"
                      required
                      value={mentorDept}
                      onChange={(e) => setMentorDept(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900"
                    />
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-700">
                      {tr ? "Üniversite E-postası" : "University Email"}
                    </label>
                    <input
                      type="email"
                      required
                      value={mentorEmail}
                      onChange={(e) => setMentorEmail(e.target.value)}
                      placeholder="ad.soyad@universite.edu.tr"
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-700">
                      {tr ? "Mentor Davet Kodu" : "Mentor Invite Code"}
                    </label>
                    <input
                      type="text"
                      required
                      value={mentorInvite}
                      onChange={(e) => setMentorInvite(e.target.value)}
                      placeholder={MENTOR_INVITE_CODE}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-xs font-bold uppercase text-slate-900"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    {tr ? "Şifre (En az 6 karakter)" : "Password (Min 6 chars)"}
                  </label>
                  <input
                    type="password"
                    required
                    value={mentorPassword}
                    onChange={(e) => setMentorPassword(e.target.value)}
                    placeholder="••••••"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900"
                  />
                </div>

                <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
                  <input
                    type="checkbox"
                    checked={mentorEthics}
                    onChange={(e) => setMentorEthics(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded accent-indigo-600"
                  />
                  <span>
                    {tr
                      ? "Hint-First (önce ipucu) öğretim yöntemine, kamera-kapalı çocuk güvenliği kuralına ve öğrenci anonimliğine (Zero-PII) uymayı taahhüt ediyorum."
                      : "I commit to Hint-First pedagogy, camera-off child safety rules, and Zero-PII student anonymity."}
                  </span>
                </label>

                {mentorError && (
                  <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-800">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{mentorError}</span>
                  </div>
                )}

                <button
                  type="submit"
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-700 px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-indigo-800"
                >
                  <UserCheck className="h-4 w-4" />
                  {tr ? "Mentor Hesabı Oluştur" : "Create Mentor Account"}
                </button>
              </form>
            </div>
          )}
        </div>
      </div>

      {/* ================= EMAILJS REAL EMAIL DELIVERY SETUP MODAL ================= */}
      {emailModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Mail className="h-4 w-4 text-teal-700" />
                <h2 className="text-sm font-extrabold text-slate-900">
                  {tr
                    ? "Gerçek E-posta Gönderimi Kurulumu (EmailJS — Ücretsiz)"
                    : "Real Email Delivery Setup (EmailJS — Free)"}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setEmailModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* 3-Step Quick Guide */}
            <div className="space-y-2 rounded-xl border border-teal-200 bg-teal-50/60 p-3.5 text-[11px] leading-relaxed text-teal-950">
              <div className="flex items-center justify-between">
                <span className="font-extrabold">
                  1 Dakikalık Ücretsiz Kurulum (Ayda 200 Gerçek Mail):
                </span>
                <a
                  href="https://dashboard.emailjs.com/sign-up"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-bold text-teal-800 underline"
                >
                  emailjs.com
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
              <ol className="list-decimal space-y-1 pl-4">
                <li>
                  <strong>Email Services → Add New Service → Gmail</strong> seçip
                  hesabınızı bağlayın ve <code>Service ID</code> kodunu kopyalayın.
                </li>
                <li>
                  <strong>Email Templates → Create New Template</strong> açın:
                  <br />• <strong>To Email</strong> alanına:{" "}
                  <code className="rounded bg-white px-1 font-bold">
                    {"{{to_email}}"}
                  </code>
                  <br />• <strong>Subject</strong>:{" "}
                  <code className="rounded bg-white px-1">
                    Köprü Ağı — Veli Onay Kodunuz: {"{{otp_code}}"}
                  </code>
                  <br />• <strong>Content</strong>:{" "}
                  <code className="rounded bg-white px-1">{"{{message}}"}</code>
                  <br />
                  Kaydedip <code>Template ID</code> kodunu alın.
                </li>
                <li>
                  <strong>Account → General → Public Key</strong> değerini alıp
                  aşağıya yapıştırın (veya tüm kullanıcılar için GitHub Secrets&apos;a
                  ekleyin).
                </li>
              </ol>
            </div>

            <form onSubmit={handleSaveEmailConfig} className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  EmailJS Service ID
                </label>
                <input
                  type="text"
                  required
                  value={ejServiceId}
                  onChange={(e) => setEjServiceId(e.target.value)}
                  placeholder="service_xxxxxxx"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs focus:border-teal-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  EmailJS Template ID
                </label>
                <input
                  type="text"
                  required
                  value={ejTemplateId}
                  onChange={(e) => setEjTemplateId(e.target.value)}
                  placeholder="template_xxxxxxx"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs focus:border-teal-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  EmailJS Public Key
                </label>
                <input
                  type="text"
                  required
                  value={ejPublicKey}
                  onChange={(e) => setEjPublicKey(e.target.value)}
                  placeholder="xxxxxxxxxxxxxxx"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs focus:border-teal-600 focus:outline-none"
                />
              </div>

              <div className="flex gap-2">
                <button
                  type="submit"
                  className="flex-1 rounded-xl bg-teal-700 px-3 py-2 text-xs font-bold text-white hover:bg-teal-800"
                >
                  {tr ? "Ayarları Kaydet" : "Save Config"}
                </button>
                {emailCfg.source === "runtime" && (
                  <button
                    type="button"
                    onClick={handleDisconnectEmailConfig}
                    className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    {tr ? "Temizle" : "Clear"}
                  </button>
                )}
              </div>
            </form>

            {/* Live Real Email Test Box */}
            <div className="space-y-2 border-t border-slate-100 pt-3">
              <label className="block text-xs font-bold text-slate-800">
                {tr
                  ? "Canlı Test: Kendi E-postana Gerçek Kod Gönder"
                  : "Live Test: Send Real Code to Your Inbox"}
              </label>
              <div className="flex gap-2">
                <input
                  type="email"
                  value={testEmailTarget}
                  onChange={(e) => setTestEmailTarget(e.target.value)}
                  placeholder="kendi-mailin@gmail.com"
                  className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-teal-600 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleSendTestEmail}
                  disabled={testEmailStatus.type === "sending"}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-60"
                >
                  <KeyRound className="h-3.5 w-3.5 text-amber-300" />
                  {tr ? "Test Maili At" : "Send Test"}
                </button>
              </div>
              {testEmailStatus.msg && (
                <div
                  className={`rounded-lg border px-3 py-2 text-[11px] font-semibold ${
                    testEmailStatus.type === "ok"
                      ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                      : testEmailStatus.type === "error"
                      ? "border-rose-200 bg-rose-50 text-rose-800"
                      : "border-slate-200 bg-slate-50 text-slate-700"
                  }`}
                >
                  {testEmailStatus.msg}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl px-4 py-12">
          <div className="h-96 animate-pulse rounded-3xl bg-slate-100" />
        </div>
      }
    >
      <LoginContent />
    </Suspense>
  );
}
