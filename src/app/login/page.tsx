"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  GraduationCap,
  Loader2,
  Lock,
  LogIn,
  MailCheck,
  Send,
  ShieldCheck,
  Sparkles,
  UserCheck,
  UserPlus,
} from "lucide-react";
import { useAppContext } from "@/components/AppProvider";
import { sendGuardianOtpEmail } from "@/lib/guardianEmail";
import { dbStore } from "@/lib/store";
import type { ParentalConsent, UserAccount } from "@/types";

type AuthTab = "login" | "student_register" | "mentor_register";

function LoginContent() {
  const { lang, currentUser, login, logout, refreshUser } =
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
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState("");

  // Optional password change for signed-in users
  const [showPassChange, setShowPassChange] = useState(false);
  const [oldPass, setOldPass] = useState("");
  const [newPass, setNewPass] = useState("");
  const [passChangeMsg, setPassChangeMsg] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);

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
  const [mentorInvite, setMentorInvite] = useState(
    (searchParams.get("invite") ?? "").trim().toUpperCase()
  );
  const [mentorPassword, setMentorPassword] = useState("");
  const [mentorEthics, setMentorEthics] = useState(false);
  const [mentorLoading, setMentorLoading] = useState(false);
  const [mentorError, setMentorError] = useState("");
  const [stuSubmitting, setStuSubmitting] = useState(false);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  const redirectAfterAuth = (user: UserAccount) => {
    const nextPath = searchParams.get("next");
    if (nextPath && nextPath.startsWith("/")) {
      router.push(nextPath);
      return;
    }
    router.push(user.role === "tutor" ? "/tutor" : "/dashboard");
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError("");
    setLoginLoading(true);
    const res = await login(identifier, password);
    setLoginLoading(false);
    if (!res.ok) {
      setLoginError(res.error);
      return;
    }
    redirectAfterAuth(res.user);
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    setPassChangeMsg(null);
    const res = await dbStore.changePassword(currentUser.id, oldPass, newPass);
    if (!res.ok) {
      setPassChangeMsg({ ok: false, text: res.error });
      return;
    }
    setOldPass("");
    setNewPass("");
    setPassChangeMsg({
      ok: true,
      text: tr
        ? "Şifreniz başarıyla güncellendi ve veritabanına kaydedildi."
        : "Password updated and saved to database.",
    });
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

    setSendingOtp(true);
    const res = await sendGuardianOtpEmail({
      guardianEmail,
      grade: stuGrade,
    });
    setSendingOtp(false);

    if (!res.ok) {
      setStuError(res.error);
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

  const handleRegisterStudent = async (e: React.FormEvent) => {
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

    setStuSubmitting(true);
    const res = await dbStore.registerStudentWithConsent({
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
    setStuSubmitting(false);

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

  const handleRegisterMentor = async (e: React.FormEvent) => {
    e.preventDefault();
    setMentorError("");
    setMentorLoading(true);
    const res = await dbStore.registerMentor({
      fullName: mentorName,
      email: mentorEmail,
      department: mentorDept,
      inviteCode: mentorInvite,
      password: mentorPassword,
      acceptedEthics: mentorEthics,
    });
    setMentorLoading(false);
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
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={currentUser.role === "tutor" ? "/tutor" : "/dashboard"}
              className="rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-bold text-white hover:bg-teal-800"
            >
              {tr ? "Panelime Git →" : "Go to My Panel →"}
            </Link>
            <button
              type="button"
              onClick={() => {
                setShowPassChange((v) => !v);
                setPassChangeMsg(null);
              }}
              className="rounded-lg border border-teal-300 bg-white px-3 py-2 text-xs font-semibold text-teal-900 hover:bg-teal-100"
            >
              {tr ? "Şifre Değiştir" : "Change Password"}
            </button>
            <button
              type="button"
              onClick={logout}
              className="rounded-lg border border-teal-300 bg-white px-3 py-2 text-xs font-semibold text-teal-800 hover:bg-teal-100"
            >
              {tr ? "Çıkış Yap" : "Sign Out"}
            </button>
          </div>
          {showPassChange && (
            <form
              onSubmit={handleChangePassword}
              className="mt-3 flex w-full flex-wrap items-center gap-2 border-t border-teal-200 pt-3"
            >
              <input
                type="password"
                required
                value={oldPass}
                onChange={(e) => setOldPass(e.target.value)}
                placeholder={tr ? "Mevcut şifre" : "Current password"}
                className="rounded-lg border border-teal-300 bg-white px-3 py-1.5 text-xs"
              />
              <input
                type="password"
                required
                value={newPass}
                onChange={(e) => setNewPass(e.target.value)}
                placeholder={tr ? "Yeni şifre (en az 6 karakter)" : "New password (min 6)"}
                className="rounded-lg border border-teal-300 bg-white px-3 py-1.5 text-xs"
              />
              <button
                type="submit"
                className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-slate-800"
              >
                {tr ? "Güncelle" : "Update"}
              </button>
              {passChangeMsg && (
                <span
                  className={`text-xs font-semibold ${
                    passChangeMsg.ok ? "text-emerald-800" : "text-rose-700"
                  }`}
                >
                  {passChangeMsg.text}
                </span>
              )}
            </form>
          )}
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
                  disabled={loginLoading}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-teal-800 disabled:opacity-60"
                >
                  {loginLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <LogIn className="h-4 w-4" />
                  )}
                  {loginLoading
                    ? tr
                      ? "Doğrulanıyor..."
                      : "Signing In..."
                    : tr
                    ? "Giriş Yap"
                    : "Sign In"}
                </button>
              </form>

              <div className="mt-6 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 text-xs text-slate-600 space-y-1.5">
                <p className="font-bold text-slate-800">
                  {tr ? "Henüz hesabın yok mu?" : "Don't have an account yet?"}
                </p>
                <p className="leading-relaxed">
                  {tr
                    ? "Lise öğrencileri yukarıdaki 'Öğrenci Kayıt' sekmesinden veli e-posta doğrulamasıyla anonim STD-XX hesabı açabilir. Üniversiteli gönüllü mentorlar mevcut ekip davet koduyla 'Mentor Kayıt' sekmesinden katılabilir."
                    : "High school students can create an anonymized STD-XX account via 'Student Sign Up' with guardian email verification. University mentors join via 'Mentor Sign Up' using a single-use invite code."}
                </p>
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
                <form
                  onSubmit={handleRegisterStudent}
                  className="space-y-4"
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
                      disabled={!canSubmitStudent || stuSubmitting}
                      className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-500"
                    >
                      {stuSubmitting ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <ShieldCheck className="h-4 w-4" />
                      )}
                      {stuSubmitting
                        ? tr
                          ? "Hesap Oluşturuluyor..."
                          : "Creating Account..."
                        : canSubmitStudent
                        ? tr
                          ? "Maildeki Kodu Doğrula & Anonim Hesap Oluştur"
                          : "Verify Emailed Code & Create Anonymized Account"
                        : tr
                        ? "Kilitli: Gerçek Veli Mail Kodu + 3 Güvenlik Onayı Gerekli"
                        : "Locked: Real Guardian Email OTP + 3 Safety Pledges Required"}
                    </button>
                  </form>
              )}
            </div>
          )}

          {/* ================= TAB 3: MENTOR REGISTRATION ================= */}
          {tab === "mentor_register" && (
            <div className="mt-6">
              <div className="rounded-2xl border border-indigo-200 bg-indigo-50 p-3.5 text-xs text-indigo-950">
                <p className="font-extrabold">
                  {tr
                    ? "Üniversiteli Gönüllü Mentor Kaydı (Tek Kullanımlık Davet Kodu Zorunlu)"
                    : "University Volunteer Mentor Registration (Single-Use Invite Required)"}
                </p>
                <p className="mt-0.5 leading-relaxed">
                  {tr
                    ? "Güvenlik gereği mentor davet kodları bu ekranda paylaşılmaz. Mevcut bir ekip mentorunun /tutor panelinden sizin için ürettiği tek kullanımlık kodu girerek katılabilirsiniz."
                    : "For security, invite codes are never shown publicly. Enter the single-use code generated for you by an existing mentor inside /tutor."}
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
                      placeholder="KOPRU-MNT-XXXXXX"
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
                  disabled={mentorLoading}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-700 px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-indigo-800 disabled:opacity-60"
                >
                  {mentorLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <UserCheck className="h-4 w-4" />
                  )}
                  {mentorLoading
                    ? tr
                      ? "Mentor Hesabı Oluşturuluyor..."
                      : "Creating Mentor Account..."
                    : tr
                    ? "Mentor Hesabı Oluştur"
                    : "Create Mentor Account"}
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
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
