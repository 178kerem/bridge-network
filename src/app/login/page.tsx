"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  GraduationCap,
  KeyRound,
  Lock,
  LogIn,
  Mail,
  ShieldCheck,
  Sparkles,
  UserCheck,
  UserPlus,
} from "lucide-react";
import { useAppContext } from "@/components/AppProvider";
import { MENTOR_INVITE_CODE } from "@/lib/authCrypto";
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

  // Student registration (Hard-Enforced 2-Step Parental Consent)
  const [stuGrade, setStuGrade] = useState("12. Sınıf / YKS");
  const [stuPassword, setStuPassword] = useState("");
  const [stuPasswordConfirm, setStuPasswordConfirm] = useState("");
  const [guardianContact, setGuardianContact] = useState("");
  const [otpRequested, setOtpRequested] = useState<{
    otpCode: string;
    maskedContact: string;
    expiresAt: string;
  } | null>(null);
  const [enteredOtp, setEnteredOtp] = useState("");
  const [acceptedSafety, setAcceptedSafety] = useState(false);
  const [acceptedSmallGroup, setAcceptedSmallGroup] = useState(false);
  const [acceptedPrivacy, setAcceptedPrivacy] = useState(false);
  const [stuError, setStuError] = useState("");
  const [copiedOtp, setCopiedOtp] = useState(false);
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

  const handleRequestOtp = () => {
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
      setStuError(
        tr ? "Şifreler eşleşmiyor." : "Passwords do not match."
      );
      return;
    }
    const res = dbStore.requestGuardianOtp(guardianContact);
    if (!res.ok) {
      setStuError(res.error);
      return;
    }
    setOtpRequested({
      otpCode: res.otpCode,
      maskedContact: res.maskedContact,
      expiresAt: res.expiresAt,
    });
    setEnteredOtp("");
  };

  const handleRegisterStudent = (e: React.FormEvent) => {
    e.preventDefault();
    setStuError("");
    if (!otpRequested) {
      setStuError(
        tr
          ? "Önce 1. adımda Veli Onay Kodu oluşturmalısınız."
          : "You must first generate a Guardian Approval Code in Step 1."
      );
      return;
    }
    const res = dbStore.registerStudentWithConsent({
      grade: stuGrade,
      password: stuPassword,
      contactSeed: guardianContact,
      enteredOtp,
      expectedOtp: otpRequested.otpCode,
      acceptedSafety,
      acceptedSmallGroup,
      acceptedPrivacy,
    });
    if (!res.ok) {
      setStuError(res.error);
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

  const copyOtpCode = async () => {
    if (!otpRequested) return;
    try {
      await navigator.clipboard.writeText(otpRequested.otpCode);
      setCopiedOtp(true);
      setTimeout(() => setCopiedOtp(false), 1800);
    } catch {
      // Clipboard fallback
    }
  };

  const canSubmitStudent =
    Boolean(otpRequested) &&
    enteredOtp.trim().length === 6 &&
    acceptedSafety &&
    acceptedSmallGroup &&
    acceptedPrivacy;

  const isGuardianEmail = guardianContact.includes("@");
  const guardianMailtoHref =
    otpRequested && isGuardianEmail
      ? `mailto:${encodeURIComponent(guardianContact.trim())}?subject=${encodeURIComponent(
          "Köprü Ağı — Veli Onay Doğrulama Kodu"
        )}&body=${encodeURIComponent(
          `Merhaba,\n\nKöprü Ağı ücretsiz lise matematik akran mentorluğu platformuna çocuğunuzun anonim öğrenci kodu (STD-XX) ile kaydı için tek kullanımlık veli onay kodunuz: ${otpRequested.otpCode}\n\nNot: Platformda öğrencinin ve velinin gerçek adı kesinlikle saklanmaz (KVKK uyumlu Zero-PII). Canlı derslerde kamera kapalıdır.\n\nKöprü Ağı Ekibi`
        )}`
      : null;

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
              Köprü Ağı v2.0 • Role-Based & Zero-PII
            </span>
            <h1 className="mt-4 text-2xl font-extrabold leading-tight sm:text-3xl">
              {tr
                ? "Güvenli, Kişiye Özel ve Veli Onaylı Akran Mentorluğu"
                : "Safe, Personal & Guardian-Verified Peer Tutoring"}
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-slate-300">
              {tr
                ? "Her öğrenci kendi anonim STD-XX hesabıyla sorularını, Hint-First kartlarını ve çalışma föyü ilerlemesini takip eder. Canlı ders başlatma ve sınıf yönetimi yalnızca doğrulanmış üniversiteli mentorlara aittir."
                : "Each student tracks their own questions, Hint-First cards, and sheet progress via an anonymized STD-XX account. Live class hosting is strictly restricted to verified university mentors."}
            </p>

            <div className="mt-6 space-y-3.5">
              <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
                <div className="flex items-start gap-3">
                  <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
                  <div>
                    <p className="text-sm font-bold text-white">
                      {tr
                        ? "1. Zorunlu Veli Onay Kilidi (Onaysız Üyelik Yok)"
                        : "1. Hard-Enforced Parental Consent Gate"}
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-slate-300">
                      {tr
                        ? "18 yaş altı öğrenciler için 6 haneli tek kullanımlık veli onay kodu ve 3 çocuk güvenliği onayı doğrulanmadan hesap kesinlikle oluşturulmaz."
                        : "Accounts for minors cannot be created without verifying a 6-digit guardian OTP and all 3 child-safety/KVKK pledges."}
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
                        ? "Öğrenci ve veli adları veritabanına asla yazılmaz. Tüm kayıtlar STD-XX anonim kodu ve maskeli doğrulama özetiyle (VERIFIED-XXXX) saklanır."
                        : "Student and guardian real names are never written to the database. All records use STD-XX codes and masked proof hashes."}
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
                      🎓 {tr ? "Veli Onaylı Öğrenci Hesapları (Canlı Ders Başlatamaz)" : "Consented Student Accounts (Cannot Host Live Class)"}
                    </p>
                    <div className="grid grid-cols-3 gap-2">
                      {[
                        { id: "student-STD-01", code: "STD-01", sub: "12. Sınıf • Canlı Oda Var" },
                        { id: "student-STD-05", code: "STD-05", sub: "12. Sınıf • Hint Kartı" },
                        { id: "student-STD-07", code: "STD-07", sub: "12. Sınıf • Parabol" },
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
                      👨‍🏫 {tr ? "Üniversiteli Mentor Hesapları (Canlı Ders & Analitik Yetkisi)" : "University Mentor Accounts (Live Hosting & Analytics)"}
                    </p>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                      {[
                        { id: "tutor-kerem", name: "Kerem Anıl Kol", dept: "Bilgisayar Müh." },
                        { id: "tutor-ayca", name: "Ayça Gökmen", dept: "Endüstri Müh." },
                        { id: "tutor-sude", name: "Şerife Sude A.", dept: "İç Mimarlık" },
                        { id: "tutor-azra", name: "Azra Helvacı", dept: "Mimarlık" },
                        { id: "tutor-merve", name: "Merve Yılmaz", dept: "Mimarlık" },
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

          {/* ================= TAB 2: STUDENT REGISTRATION WITH HARD PARENTAL CONSENT GATE ================= */}
          {tab === "student_register" && (
            <div className="mt-6">
              {createdStudent ? (
                <div className="rounded-2xl border border-emerald-300 bg-emerald-50 p-6 text-center">
                  <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-600 text-white">
                    <CheckCircle2 className="h-8 w-8" />
                  </div>
                  <h2 className="mt-4 text-xl font-extrabold text-emerald-950">
                    {tr
                      ? "Veli Onayı Doğrulandı & Hesabın Oluşturuldu!"
                      : "Guardian Consent Verified & Account Created!"}
                  </h2>
                  <p className="mt-2 text-xs leading-relaxed text-emerald-900">
                    {tr
                      ? "KVKK uyumlu Zero-PII sistemimiz gereği gerçek adın kaydedilmedi. Bundan sonra giriş yapmak için aşağıdaki anonim öğrenci kodunu kullanacaksın:"
                      : "Under our KVKK-aligned Zero-PII policy, your real name was not stored. Use your anonymized student code below to sign in:"}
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
                  <div className="rounded-2xl border border-amber-300 bg-amber-50 p-3.5">
                    <div className="flex items-start gap-2.5">
                      <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
                      <div className="text-xs leading-relaxed text-amber-950">
                        <p className="font-extrabold">
                          {tr
                            ? "Zorunlu Veli Onay Kilidi Aktif"
                            : "Mandatory Parental Consent Lock Active"}
                        </p>
                        <p className="mt-0.5">
                          {tr
                            ? "Veli e-posta/telefonuyla üretilen 6 haneli doğrulama kodu ve 3 güvenlik onayı tamamlanmadan yeni öğrenci hesabı KESİNLİKLE oluşturulamaz. Öğrenci ve veli adı sorulmaz."
                            : "Student accounts CANNOT be created until the 6-digit guardian OTP and all 3 safety/KVKK pledges are verified. Neither student nor parent real names are collected."}
                        </p>
                      </div>
                    </div>
                  </div>

                  <form
                    onSubmit={handleRegisterStudent}
                    className="mt-5 space-y-4"
                  >
                    {/* Step 1 */}
                    <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                      <p className="mb-3 text-xs font-extrabold uppercase tracking-wider text-slate-700">
                        {tr
                          ? "Adım 1 — Sınıf, Şifre ve Veli Doğrulama Kodu"
                          : "Step 1 — Grade, Password & Guardian OTP"}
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
                              ? "Veli E-posta veya Telefonu (Sadece Onay İçin)"
                              : "Guardian Email or Phone (OTP Only)"}
                          </label>
                          <input
                            type="text"
                            value={guardianContact}
                            onChange={(e) => {
                              setGuardianContact(e.target.value);
                              setOtpRequested(null);
                            }}
                            placeholder="veli@ornek.com veya 05XXXXXXXXX"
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
                        onClick={handleRequestOtp}
                        className="mt-3.5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-slate-800"
                      >
                        <KeyRound className="h-4 w-4 text-amber-300" />
                        {otpRequested
                          ? tr
                            ? "Yeni 6 Haneli Veli Onay Kodu Üret"
                            : "Regenerate 6-Digit Guardian Code"
                          : tr
                          ? "1. Adım: Veliye 6 Haneli Onay Kodu Gönder"
                          : "Step 1: Send 6-Digit Code to Guardian"}
                      </button>
                    </div>

                    {/* Step 2: Unlocked only after OTP generated */}
                    <div
                      className={`rounded-2xl border p-4 transition ${
                        otpRequested
                          ? "border-emerald-300 bg-emerald-50/40"
                          : "border-slate-200 bg-slate-50/40 opacity-60"
                      }`}
                    >
                      <p className="text-xs font-extrabold uppercase tracking-wider text-emerald-900">
                        {tr
                          ? "Adım 2 — Veli Onay Doğrulaması & Çocuk Güvenliği"
                          : "Step 2 — Guardian OTP Verification & Child Safety"}
                      </p>

                      {otpRequested ? (
                        <div className="mt-3 space-y-3.5">
                          {/* Simulated Guardian Notification Card */}
                          <div className="rounded-xl border border-teal-200 bg-white p-3.5 shadow-sm">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-teal-800">
                                <Mail className="h-3.5 w-3.5" />
                                {tr
                                  ? `Veli Onay Bildirimi (${otpRequested.maskedContact})`
                                  : `Guardian Approval Notice (${otpRequested.maskedContact})`}
                              </span>
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={copyOtpCode}
                                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-100"
                                >
                                  {copiedOtp ? (
                                    <Check className="h-3 w-3 text-emerald-600" />
                                  ) : (
                                    <Copy className="h-3 w-3" />
                                  )}
                                  {copiedOtp
                                    ? tr
                                      ? "Kopyalandı"
                                      : "Copied"
                                    : tr
                                    ? "Kodu Kopyala"
                                    : "Copy"}
                                </button>
                                {guardianMailtoHref && (
                                  <a
                                    href={guardianMailtoHref}
                                    className="inline-flex items-center gap-1 rounded-lg bg-teal-50 px-2 py-1 text-[11px] font-bold text-teal-800 hover:bg-teal-100"
                                  >
                                    {tr ? "E-posta ile İlet" : "Email Guardian"}
                                  </a>
                                )}
                              </div>
                            </div>
                            <div className="mt-2.5 flex items-center justify-between rounded-lg bg-slate-900 px-3.5 py-2 text-white">
                              <span className="text-[11px] text-slate-300">
                                {tr
                                  ? "Tek Kullanımlık Veli Onay Kodu:"
                                  : "One-Time Guardian Code:"}
                              </span>
                              <span className="font-mono text-lg font-black tracking-[0.25em] text-amber-300">
                                {otpRequested.otpCode}
                              </span>
                            </div>
                            <p className="mt-1.5 text-[10px] text-slate-500">
                              {tr
                                ? "Pilot sürümde SMS/e-posta sunucusu gerektirmeden velinin ekranında onaylayabilmesi için kod anlık üretilir; iletişim bilginiz veritabanına asla yazılmaz."
                                : "In this static pilot build, the 6-digit guardian code is generated locally for live guardian review without storing plaintext contact PII."}
                            </p>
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
                                  ? "Gerçek ad-soyad tutulmayan, yalnızca STD-XX anonim kodu kullanan ve KVKK ilkeleriyle uyumlu (designed in line with KVKK principles) gizlilik yapısını onaylıyorum."
                                  : "I approve the Zero-PII anonymized STD-XX policy designed in line with KVKK principles."}
                              </span>
                            </label>
                          </div>

                          <div>
                            <label className="mb-1 block text-xs font-bold text-slate-800">
                              {tr
                                ? "Velinin Onayladığı 6 Haneli Kodu Girin *"
                                : "Enter Guardian's 6-Digit Verification Code *"}
                            </label>
                            <input
                              type="text"
                              inputMode="numeric"
                              maxLength={6}
                              value={enteredOtp}
                              onChange={(e) =>
                                setEnteredOtp(e.target.value.replace(/\D/g, ""))
                              }
                              placeholder="6 haneli kod (örn. 482910)"
                              className="w-full rounded-xl border border-emerald-300 bg-white px-3.5 py-2.5 font-mono text-base font-bold tracking-[0.25em] text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                            />
                          </div>
                        </div>
                      ) : (
                        <p className="mt-2 text-xs text-slate-500">
                          {tr
                            ? "🔒 Önce Adım 1'de veli iletişim bilgisini girip 6 haneli onay kodunu oluşturun."
                            : "🔒 Complete Step 1 first to generate the 6-digit guardian code."}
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
                          ? "Veli Onayını Doğrula & Anonim Hesap Oluştur"
                          : "Verify Consent & Create Anonymized Account"
                        : tr
                        ? "Kilitli: Veli Kodu + 3 Güvenlik Onayı Gerekli"
                        : "Locked: Guardian OTP + 3 Safety Pledges Required"}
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
