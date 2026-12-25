"use client";

import type {
  AssessmentSubmission,
  AsyncHintCard,
  AttendanceRecord,
  DatabaseState,
  DeliveryMode,
  DifficultyLevel,
  LiveSessionRecord,
  MentorInviteRecord,
  ParentalConsent,
  QuestionBoardRecord,
  QuestionItem,
  QuestionStatus,
  SatisfactionResponse,
  StuckCategory,
  SurveyTopic,
  TopicKey,
  UserAccount,
  UserNotification,
  WalletTransaction,
} from "@/types";
import type { BoardSnapshot, LiveChatMessage } from "./liveSync";
import {
  createGuardianProofHash,
  generateMentorInviteCode,
  generateSixDigitOtp,
  hashSecret,
} from "./authCrypto";
import { verifyGuardianOtpChallenge } from "./guardianEmail";
import {
  createDefaultBoardForQuestion,
  createDefaultChatForQuestion,
} from "./boardDefaults";
import { createInitialDatabase, createMathQuestionSvg } from "./seed";
import { getSupabaseClient, getSupabaseConfig } from "./supabase";

const STORAGE_KEY = "kopru_agi_db_v5";
const AUDIT_FIX_KEY = "kopru_agi_w6_audit_fix_v1";
const AUTH_SESSION_KEY = "kopru_agi_auth_user_id";
const CHANGE_EVENT = "kopru_agi_db_changed";

export type CloudSyncStatus = "local" | "connecting" | "connected" | "error";

let currentCloudStatus: CloudSyncStatus = "local";
let currentCloudError = "";
let realtimeCleanup: (() => void) | null = null;
let cloudInitialized = false;

function isBrowser(): boolean {
  return (
    typeof window !== "undefined" && typeof window.localStorage !== "undefined"
  );
}

function readState(): DatabaseState {
  if (!isBrowser()) {
    return createInitialDatabase();
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seeded = createInitialDatabase();
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(seeded));
      return seeded;
    }
    const parsed = JSON.parse(raw) as Partial<DatabaseState>;
    if (parsed.version !== 5 || !Array.isArray(parsed.questions)) {
      const seeded = createInitialDatabase();
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(seeded));
      return seeded;
    }
    const fallback = createInitialDatabase();
    const mapLegacyTutor = (name: string | null) => {
      if (name === "Pilot Mentor #4") return "Azra Helvacı";
      if (name === "Pilot Mentor #5") return "Merve Yılmaz";
      return name;
    };

    let resolvedAttendance = Array.isArray(parsed.attendance)
      ? parsed.attendance
      : fallback.attendance;
    let resolvedSatisfaction = Array.isArray(parsed.satisfaction)
      ? parsed.satisfaction
      : fallback.satisfaction;

    // One-time non-destructive audit fix: clear placeholder Week 7 checkmarks & backfill missing STD-04..06 SUS items
    if (!window.localStorage.getItem(AUDIT_FIX_KEY)) {
      resolvedAttendance = resolvedAttendance.map((row) => ({
        ...row,
        week7_attended: false,
      }));
      const existingCodes = new Set(
        resolvedSatisfaction.map((s) => s.participant_code)
      );
      const missingSeeds = fallback.satisfaction.filter(
        (s) => !existingCodes.has(s.participant_code)
      );
      if (missingSeeds.length > 0) {
        let maxId = resolvedSatisfaction.reduce((m, s) => Math.max(m, s.id), 0);
        resolvedSatisfaction = [
          ...resolvedSatisfaction,
          ...missingSeeds.map((s) => ({ ...s, id: ++maxId })),
        ];
      }
      const migrated: DatabaseState = {
        ...fallback,
        ...parsed,
        version: 5,
        accounts:
          Array.isArray(parsed.accounts) && parsed.accounts.length > 0
            ? parsed.accounts
            : fallback.accounts,
        live_sessions: Array.isArray(parsed.live_sessions)
          ? parsed.live_sessions
          : fallback.live_sessions,
        notifications: Array.isArray(parsed.notifications)
          ? parsed.notifications
          : fallback.notifications,
        mentor_invites:
          Array.isArray(parsed.mentor_invites) &&
          parsed.mentor_invites.length > 0
            ? parsed.mentor_invites
            : fallback.mentor_invites,
        attendance: resolvedAttendance,
        satisfaction: resolvedSatisfaction,
        questions: (parsed.questions ?? []).map((q) => ({
          ...q,
          owner_id: q.owner_id ?? `student-${q.student_code}`,
          assigned_tutor: mapLegacyTutor(q.assigned_tutor),
        })),
        wallet_transactions: (parsed.wallet_transactions ?? []).map((tr) => ({
          ...tr,
          tutor_name: mapLegacyTutor(tr.tutor_name) ?? tr.tutor_name,
        })),
        question_boards: parsed.question_boards ?? {},
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(migrated));
      window.localStorage.setItem(AUDIT_FIX_KEY, "done");
      return migrated;
    }

    return {
      ...fallback,
      ...parsed,
      version: 5,
      accounts:
        Array.isArray(parsed.accounts) && parsed.accounts.length > 0
          ? parsed.accounts
          : fallback.accounts,
      live_sessions: Array.isArray(parsed.live_sessions)
        ? parsed.live_sessions
        : fallback.live_sessions,
      notifications: Array.isArray(parsed.notifications)
        ? parsed.notifications
        : fallback.notifications,
      mentor_invites:
        Array.isArray(parsed.mentor_invites) && parsed.mentor_invites.length > 0
          ? parsed.mentor_invites
          : fallback.mentor_invites,
      attendance: resolvedAttendance,
      satisfaction: resolvedSatisfaction,
      questions: (parsed.questions ?? []).map((q) => ({
        ...q,
        owner_id: q.owner_id ?? `student-${q.student_code}`,
        assigned_tutor: mapLegacyTutor(q.assigned_tutor),
      })),
      wallet_transactions: (parsed.wallet_transactions ?? []).map((tr) => ({
        ...tr,
        tutor_name: mapLegacyTutor(tr.tutor_name) ?? tr.tutor_name,
      })),
      question_boards: parsed.question_boards ?? {},
    } as DatabaseState;
  } catch {
    return createInitialDatabase();
  }
}

function writeState(next: DatabaseState): void {
  if (!isBrowser()) return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch (err) {
    console.warn("localStorage quota exceeded while saving DB:", err);
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

function emitChange(): void {
  if (!isBrowser()) return;
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function subscribeDatabase(listener: () => void): () => void {
  if (!isBrowser()) return () => {};
  const handler = () => listener();
  window.addEventListener(CHANGE_EVENT, handler);
  window.addEventListener("storage", handler);
  return () => {
    window.removeEventListener(CHANGE_EVENT, handler);
    window.removeEventListener("storage", handler);
  };
}

export function getCloudSyncInfo(): {
  status: CloudSyncStatus;
  error: string;
  source: "env" | "runtime" | "none";
} {
  return {
    status: currentCloudStatus,
    error: currentCloudError,
    source: getSupabaseConfig().source,
  };
}

/**
 * Generates an anonymized student code (e.g., STD-08) and strips any accidental real names.
 */
export function sanitizeStudentCode(input?: string): string {
  const cleaned = (input ?? "").trim().toUpperCase();
  if (/^STD-\d{2,3}$/.test(cleaned)) {
    return cleaned;
  }
  const state = readState();
  const existingNums = [
    ...state.accounts
      .filter((a) => a.role === "student")
      .map((a) => a.identifier),
    ...state.questions.map((q) => q.student_code),
    ...state.parental_consents.map((c) => c.student_code),
    ...state.assessments.map((a) => a.student_code),
  ]
    .map((code) => Number(code.replace(/^STD-/, "")))
    .filter((n) => Number.isFinite(n));

  const nextNum = (existingNums.length > 0 ? Math.max(...existingNums) : 7) + 1;
  return `STD-${String(nextNum).padStart(2, "0")}`;
}

function maskContactForDisplay(contact: string): string {
  const trimmed = contact.trim();
  if (trimmed.includes("@")) {
    const [local, domain] = trimmed.split("@");
    const prefix = local.slice(0, Math.min(2, local.length));
    return `${prefix}***@${domain}`;
  }
  const digits = trimmed.replace(/\D/g, "");
  if (digits.length >= 4) {
    return `${digits.slice(0, 2)}** *** ** ${digits.slice(-2)}`;
  }
  return "*** (Gizli)";
}

function createMaskedVerificationHash(seedInput: string): string {
  return createGuardianProofHash(seedInput, "legacy-consent");
}

function pushNotificationToState(
  state: DatabaseState,
  input: Omit<UserNotification, "id" | "read" | "created_at">
): { nextState: DatabaseState; created: UserNotification } {
  const created: UserNotification = {
    id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    ...input,
    read: false,
    created_at: new Date().toISOString(),
  };
  const nextState: DatabaseState = {
    ...state,
    notifications: [created, ...state.notifications].slice(0, 80),
  };

  const supabase = getSupabaseClient();
  if (supabase) {
    void supabase
      .from("notifications")
      .upsert(created)
      .then(() => {});
  }

  return { nextState, created };
}

async function pullAllFromSupabase(): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) return;

  const [
    qRes,
    bRes,
    wRes,
    cRes,
    aRes,
    attRes,
    satRes,
    sRes,
    accRes,
    liveRes,
    notifRes,
    inviteRes,
  ] = await Promise.all([
    supabase.from("questions").select("*").order("id", { ascending: false }),
    supabase.from("question_boards").select("*"),
    supabase
      .from("wallet_transactions")
      .select("*")
      .order("id", { ascending: false }),
    supabase
      .from("parental_consents")
      .select("*")
      .order("id", { ascending: false }),
    supabase.from("assessments").select("*").order("id", { ascending: false }),
    supabase
      .from("attendance")
      .select("*")
      .order("student_code", { ascending: true }),
    supabase.from("satisfaction").select("*").order("id", { ascending: false }),
    supabase
      .from("survey_topics")
      .select("*")
      .order("difficulty_votes", { ascending: false }),
    supabase.from("accounts").select("*").order("created_at", { ascending: true }),
    supabase
      .from("live_sessions")
      .select("*")
      .order("started_at", { ascending: false }),
    supabase
      .from("notifications")
      .select("*")
      .order("created_at", { ascending: false }),
    supabase
      .from("mentor_invites")
      .select("*")
      .order("created_at", { ascending: false }),
  ]);

  const coreError =
    qRes.error ||
    bRes.error ||
    wRes.error ||
    cRes.error ||
    aRes.error ||
    attRes.error ||
    satRes.error ||
    sRes.error;

  if (coreError) {
    throw new Error(coreError.message);
  }

  const localSnapshot = readState();
  const initial = createInitialDatabase();

  // Auto-seed brand-new empty Supabase database on first connection
  if ((qRes.data?.length ?? 0) === 0 && (sRes.data?.length ?? 0) === 0) {
    await supabase.from("questions").upsert(initial.questions);
    await supabase.from("wallet_transactions").upsert(initial.wallet_transactions);
    await supabase.from("parental_consents").upsert(initial.parental_consents);
    await supabase.from("assessments").upsert(initial.assessments);
    await supabase.from("attendance").upsert(initial.attendance);
    await supabase.from("satisfaction").upsert(initial.satisfaction);
    await supabase.from("survey_topics").upsert(initial.survey_topics);
    if (!accRes.error) {
      await supabase.from("accounts").upsert(initial.accounts);
    }
    if (!liveRes.error) {
      await supabase.from("live_sessions").upsert(initial.live_sessions);
    }
    if (!notifRes.error) {
      await supabase.from("notifications").upsert(initial.notifications);
    }
    if (!inviteRes.error) {
      await supabase.from("mentor_invites").upsert(initial.mentor_invites);
    }
    writeState(initial);
    return;
  }

  // If v2.0 tables exist in Supabase and are empty, seed them cleanly
  let resolvedAccounts = localSnapshot.accounts;
  if (!accRes.error) {
    if ((accRes.data?.length ?? 0) === 0) {
      await supabase.from("accounts").upsert(initial.accounts);
      resolvedAccounts = initial.accounts;
    } else {
      resolvedAccounts = (accRes.data ?? []) as UserAccount[];
    }
  }

  let resolvedLiveSessions = localSnapshot.live_sessions;
  if (!liveRes.error) {
    resolvedLiveSessions = (liveRes.data ?? []) as LiveSessionRecord[];
  }

  let resolvedNotifications = localSnapshot.notifications;
  if (!notifRes.error) {
    if ((notifRes.data?.length ?? 0) === 0) {
      await supabase.from("notifications").upsert(initial.notifications);
      resolvedNotifications = initial.notifications;
    } else {
      resolvedNotifications = (notifRes.data ?? []) as UserNotification[];
    }
  }

  let resolvedInvites = localSnapshot.mentor_invites;
  if (!inviteRes.error) {
    if ((inviteRes.data?.length ?? 0) === 0) {
      await supabase.from("mentor_invites").upsert(initial.mentor_invites);
      resolvedInvites = initial.mentor_invites;
    } else {
      resolvedInvites = (inviteRes.data ?? []) as MentorInviteRecord[];
    }
  }

  const boardsMap: Record<string, QuestionBoardRecord> = {};
  (bRes.data ?? []).forEach((row) => {
    const r = row as QuestionBoardRecord;
    boardsMap[String(r.question_id)] = r;
  });

  writeState({
    version: 5,
    accounts: resolvedAccounts,
    live_sessions: resolvedLiveSessions,
    notifications: resolvedNotifications,
    mentor_invites: resolvedInvites,
    questions: (qRes.data ?? []) as QuestionItem[],
    question_boards: boardsMap,
    wallet_transactions: (wRes.data ?? []) as WalletTransaction[],
    parental_consents: (cRes.data ?? []) as ParentalConsent[],
    assessments: (aRes.data ?? []) as AssessmentSubmission[],
    attendance: (attRes.data ?? []) as AttendanceRecord[],
    satisfaction: (satRes.data ?? []) as SatisfactionResponse[],
    survey_topics: (sRes.data ?? []) as SurveyTopic[],
  });
}

const boardSaveTimers = new Map<number, ReturnType<typeof setTimeout>>();

export const dbStore = {
  getState(): DatabaseState {
    return readState();
  },

  async initCloudSync(force = false): Promise<void> {
    if (!isBrowser()) return;
    if (cloudInitialized && !force) return;

    const supabase = getSupabaseClient();
    if (!supabase) {
      currentCloudStatus = "local";
      currentCloudError = "";
      emitChange();
      return;
    }

    cloudInitialized = true;
    currentCloudStatus = "connecting";
    currentCloudError = "";
    emitChange();

    try {
      await pullAllFromSupabase();
      currentCloudStatus = "connected";
      currentCloudError = "";
      emitChange();

      realtimeCleanup?.();
      const channel = supabase
        .channel("kopru-agi-realtime-all")
        .on(
          "postgres_changes",
          { event: "*", schema: "public" },
          () => {
            void pullAllFromSupabase().catch(() => {});
          }
        )
        .subscribe();

      realtimeCleanup = () => {
        void supabase.removeChannel(channel);
      };
    } catch (err) {
      currentCloudStatus = "error";
      currentCloudError =
        err instanceof Error
          ? err.message
          : "Supabase bağlantısı kurulamadı (schema.sql çalıştırıldı mı?)";
      emitChange();
    }
  },

  resetDemoData(): DatabaseState {
    const fresh = createInitialDatabase();
    writeState(fresh);
    return fresh;
  },

  // ================= AUTH & PER-USER ACCOUNTS =================
  listAccounts(): UserAccount[] {
    return readState().accounts;
  },

  getCurrentUser(): UserAccount | null {
    if (!isBrowser()) return null;
    const savedId = window.localStorage.getItem(AUTH_SESSION_KEY);
    if (!savedId) return null;
    const state = readState();
    const found = state.accounts.find((a) => a.id === savedId) ?? null;
    if (!found) {
      window.localStorage.removeItem(AUTH_SESSION_KEY);
      return null;
    }
    return found;
  },

  setCurrentUserId(userId: string | null): void {
    if (!isBrowser()) return;
    if (!userId) {
      window.localStorage.removeItem(AUTH_SESSION_KEY);
    } else {
      window.localStorage.setItem(AUTH_SESSION_KEY, userId);
    }
    emitChange();
  },

  login(
    identifier: string,
    password: string
  ): { ok: true; user: UserAccount } | { ok: false; error: string } {
    const cleanId = identifier.trim().toLowerCase();
    const cleanPass = password.trim();
    if (!cleanId || !cleanPass) {
      return {
        ok: false,
        error: "Kullanıcı kodu/e-posta ve şifre alanları zorunludur.",
      };
    }

    const state = readState();
    const matched = state.accounts.find(
      (a) => a.identifier.toLowerCase() === cleanId
    );
    if (!matched) {
      return {
        ok: false,
        error:
          "Bu kod veya e-posta ile kayıtlı bir hesap bulunamadı. Yeni öğrenciyseniz önce Veli Onaylı Kayıt adımını tamamlayın.",
      };
    }

    if (matched.password_hash !== hashSecret(cleanPass)) {
      return {
        ok: false,
        error: "Şifre hatalı. Lütfen tekrar deneyin.",
      };
    }

    // Hard safety invariant: student accounts without verified parental consent cannot sign in
    if (
      matched.role === "student" &&
      (!matched.consent_code || !matched.guardian_verified_hash)
    ) {
      return {
        ok: false,
        error:
          "Bu öğrenci hesabında doğrulanmış Veli Onayı bulunmuyor. Giriş engellendi.",
      };
    }

    this.setCurrentUserId(matched.id);
    return { ok: true, user: matched };
  },

  quickDemoLogin(accountId: string): UserAccount | null {
    const state = readState();
    const matched = state.accounts.find((a) => a.id === accountId) ?? null;
    if (!matched) return null;
    if (
      matched.role === "student" &&
      (!matched.consent_code || !matched.guardian_verified_hash)
    ) {
      return null;
    }
    this.setCurrentUserId(matched.id);
    return matched;
  },

  logout(): void {
    this.setCurrentUserId(null);
  },

  /**
   * Step 1 of Hard-Enforced Guardian Consent Registration:
   * Validates guardian contact format and generates a 6-digit one-time verification code.
   * Plaintext guardian contact is NEVER persisted to the database.
   */
  requestGuardianOtp(
    contactInput: string
  ):
    | { ok: true; otpCode: string; maskedContact: string; expiresAt: string }
    | { ok: false; error: string } {
    const trimmed = contactInput.trim();
    const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
    const digitCount = trimmed.replace(/\D/g, "").length;
    const isPhone = digitCount >= 10 && digitCount <= 13;

    if (!isEmail && !isPhone) {
      return {
        ok: false,
        error:
          "Geçerli bir veli e-posta adresi veya 10 haneli telefon numarası girin (veritabanına asla açık metin kaydedilmez).",
      };
    }

    const otpCode = generateSixDigitOtp();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();
    return {
      ok: true,
      otpCode,
      maskedContact: maskContactForDisplay(trimmed),
      expiresAt,
    };
  },

  /**
   * Step 2 of Hard-Enforced Guardian Consent Registration:
   * Strictly blocks account creation unless ALL 3 Child Safety/KVKK pledges are checked
   * AND the 6-digit Guardian OTP matches exactly.
   */
  registerStudentWithConsent(input: {
    grade: string;
    password: string;
    contactSeed: string;
    enteredOtp: string;
    expectedOtp?: string;
    expectedOtpHash?: string;
    expiresAt?: string;
    acceptedSafety: boolean;
    acceptedSmallGroup: boolean;
    acceptedPrivacy: boolean;
  }):
    | { ok: true; user: UserAccount; consent: ParentalConsent }
    | { ok: false; error: string } {
    if (
      !input.acceptedSafety ||
      !input.acceptedSmallGroup ||
      !input.acceptedPrivacy
    ) {
      return {
        ok: false,
        error:
          "Veli izni olmadan üyelik oluşturulamaz: 3 Çocuk Güvenliği ve KVKK onay kutusunun tamamı işaretlenmelidir.",
      };
    }

    if (
      !input.contactSeed.trim() ||
      (!input.expectedOtpHash && !input.expectedOtp)
    ) {
      return {
        ok: false,
        error:
          "Önce 1. adımda veli e-posta adresine 6 haneli doğrulama kodu göndermeniz gerekir.",
      };
    }

    // Verify against real email OTP hash (preferred — plaintext OTP never stored in UI)
    if (input.expectedOtpHash) {
      const check = verifyGuardianOtpChallenge(
        input.enteredOtp,
        input.expectedOtpHash,
        input.expiresAt ?? new Date(Date.now() + 60_000).toISOString()
      );
      if (!check.valid) {
        return {
          ok: false,
          error:
            check.reason === "expired"
              ? "Doğrulama kodunun 10 dakikalık süresi doldu. Lütfen veli e-postasına yeni kod gönderin."
              : "6 haneli Veli Onay Kodu hatalı! E-postaya gelen kodu doğru girmeden üyelik oluşturulamaz.",
        };
      }
    } else if (
      !/^\d{6}$/.test(input.enteredOtp.trim()) ||
      input.enteredOtp.trim() !== (input.expectedOtp ?? "").trim()
    ) {
      return {
        ok: false,
        error:
          "6 haneli Veli Onay Kodu eşleşmiyor! Onaysız öğrenci hesabı oluşturulması sistem tarafından engellendi.",
      };
    }

    if (input.password.trim().length < 6) {
      return {
        ok: false,
        error: "Öğrenci şifresi en az 6 karakter olmalıdır.",
      };
    }

    const state = readState();
    const anonCode = sanitizeStudentCode();
    const nextConsentId =
      state.parental_consents.reduce((m, c) => Math.max(m, c.id), 0) + 1;
    const consentCode = `CNS-2026-${String(nextConsentId).padStart(3, "0")}`;
    const verifiedHash = createGuardianProofHash(
      input.contactSeed,
      input.enteredOtp
    );
    const now = new Date().toISOString();

    const newConsent: ParentalConsent = {
      id: nextConsentId,
      consent_code: consentCode,
      student_code: anonCode,
      grade: input.grade,
      guardian_verified_hash: verifiedHash,
      accepted_safety_rules: true,
      accepted_small_group: true,
      accepted_privacy: true,
      signed_at: now,
    };

    const newUser: UserAccount = {
      id: `student-${anonCode}`,
      role: "student",
      identifier: anonCode,
      display_name: anonCode, // Strict Zero-PII: never store real student name
      password_hash: hashSecret(input.password),
      grade: input.grade,
      consent_code: consentCode,
      guardian_verified_hash: verifiedHash,
      completed_sheets: [],
      streak_days: 1,
      created_at: now,
    };

    const newAttendance: AttendanceRecord = {
      student_code: anonCode,
      grade: input.grade,
      week5_attended: false,
      week6_attended: false,
      week7_attended: false,
    };

    let nextState: DatabaseState = {
      ...state,
      accounts: [...state.accounts, newUser],
      parental_consents: [newConsent, ...state.parental_consents],
      attendance: state.attendance.some((a) => a.student_code === anonCode)
        ? state.attendance
        : [...state.attendance, newAttendance],
    };

    // Welcome notification for new student
    nextState = pushNotificationToState(nextState, {
      recipient_id: newUser.id,
      title_tr: `Hoş Geldin ${anonCode}! Veli Onayın Doğrulandı`,
      title_en: `Welcome ${anonCode}! Parental Consent Verified`,
      body_tr: `${consentCode} kodlu onay kaydın aktif. İlk sorunu yükleyebilir veya Pre-Test'i çözebilirsin.`,
      body_en: `Consent ${consentCode} is active. Upload your first question or take the Pre-Test.`,
      href: "/dashboard",
    }).nextState;

    // Notify mentors
    nextState = pushNotificationToState(nextState, {
      recipient_id: "ALL_TUTORS",
      title_tr: `Yeni Veli Onaylı Öğrenci: ${anonCode}`,
      title_en: `New Consented Student: ${anonCode}`,
      body_tr: `${anonCode} (${input.grade}) 2 aşamalı veli doğrulamasıyla (${consentCode}) platforma katıldı.`,
      body_en: `${anonCode} (${input.grade}) joined with 2-step guardian verification (${consentCode}).`,
      href: "/assessment",
    }).nextState;

    writeState(nextState);
    this.setCurrentUserId(newUser.id);

    const supabase = getSupabaseClient();
    if (supabase) {
      void supabase.from("accounts").upsert(newUser).then(() => {});
      void supabase
        .from("parental_consents")
        .insert({
          consent_code: newConsent.consent_code,
          student_code: newConsent.student_code,
          grade: newConsent.grade,
          guardian_verified_hash: newConsent.guardian_verified_hash,
          accepted_safety_rules: true,
          accepted_small_group: true,
          accepted_privacy: true,
        })
        .then(() => {});
      void supabase.from("attendance").upsert(newAttendance).then(() => {});
    }

    return { ok: true, user: newUser, consent: newConsent };
  },

  // ================= SINGLE-USE MENTOR INVITES (MENTOR-ONLY) =================
  listMentorInvites(): MentorInviteRecord[] {
    return [...readState().mentor_invites].sort((a, b) =>
      b.created_at.localeCompare(a.created_at)
    );
  },

  createMentorInvite(
    tutor: UserAccount,
    note = ""
  ): { ok: true; invite: MentorInviteRecord } | { ok: false; error: string } {
    if (tutor.role !== "tutor") {
      return {
        ok: false,
        error: "Yalnızca doğrulanmış üniversiteli mentorlar davet kodu üretebilir.",
      };
    }
    const state = readState();
    let code = generateMentorInviteCode();
    while (state.mentor_invites.some((i) => i.code === code)) {
      code = generateMentorInviteCode();
    }
    const invite: MentorInviteRecord = {
      code,
      created_by: tutor.display_name,
      note: note.trim() || "Yeni Gönüllü Mentor Daveti",
      status: "active",
      used_by: null,
      created_at: new Date().toISOString(),
      used_at: null,
    };
    writeState({
      ...state,
      mentor_invites: [invite, ...state.mentor_invites],
    });
    const supabase = getSupabaseClient();
    if (supabase) {
      void supabase.from("mentor_invites").upsert(invite).then(() => {});
    }
    return { ok: true, invite };
  },

  revokeMentorInvite(code: string, tutor: UserAccount): boolean {
    if (tutor.role !== "tutor") return false;
    const state = readState();
    const clean = code.trim().toUpperCase();
    let changed = false;
    const mentor_invites = state.mentor_invites.map((inv) => {
      if (inv.code !== clean || inv.status !== "active") return inv;
      changed = true;
      return { ...inv, status: "revoked" as const };
    });
    if (changed) {
      writeState({ ...state, mentor_invites });
      const supabase = getSupabaseClient();
      if (supabase) {
        void supabase
          .from("mentor_invites")
          .update({ status: "revoked" })
          .eq("code", clean)
          .then(() => {});
      }
    }
    return changed;
  },

  registerMentor(input: {
    fullName: string;
    email: string;
    department: string;
    inviteCode: string;
    password: string;
    acceptedEthics: boolean;
  }): { ok: true; user: UserAccount } | { ok: false; error: string } {
    if (!input.acceptedEthics) {
      return {
        ok: false,
        error: "Mentor Çocuk Güvenliği ve Hint-First Etik Sözleşmesini onaylamalısınız.",
      };
    }

    const cleanCode = input.inviteCode.trim().toUpperCase();
    const state = readState();
    const matchedInvite = state.mentor_invites.find(
      (i) => i.code.toUpperCase() === cleanCode
    );

    if (!matchedInvite) {
      return {
        ok: false,
        error:
          "Geçersiz Mentor Davet Kodu. Mentor hesabı yalnızca mevcut bir mentorun ürettiği tek kullanımlık davet koduyla açılabilir.",
      };
    }
    if (matchedInvite.status === "used") {
      return {
        ok: false,
        error:
          "Bu davet kodu daha önce kullanılmış (tek kullanımlıktır). Lütfen ekip mentorundan yeni bir davet kodu isteyin.",
      };
    }
    if (matchedInvite.status === "revoked") {
      return {
        ok: false,
        error: "Bu davet kodu iptal edilmiş. Lütfen yeni bir davet kodu isteyin.",
      };
    }

    const cleanName = input.fullName.trim();
    const cleanEmail = input.email.trim().toLowerCase();
    const cleanDept = input.department.trim();
    if (cleanName.length < 3 || !cleanEmail.includes("@") || !cleanDept) {
      return {
        ok: false,
        error: "Ad Soyad, geçerli üniversite e-postası ve bölüm bilgisi zorunludur.",
      };
    }
    if (input.password.trim().length < 6) {
      return {
        ok: false,
        error: "Şifre en az 6 karakter olmalıdır.",
      };
    }

    if (
      state.accounts.some((a) => a.identifier.toLowerCase() === cleanEmail)
    ) {
      return {
        ok: false,
        error: "Bu e-posta adresi ile zaten bir mentor hesabı mevcut.",
      };
    }

    const now = new Date().toISOString();
    const slug = cleanEmail.split("@")[0].replace(/[^a-z0-9]/g, "");
    const newMentor: UserAccount = {
      id: `tutor-${slug}-${Date.now().toString(36).slice(-3)}`,
      role: "tutor",
      identifier: cleanEmail,
      display_name: cleanName,
      password_hash: hashSecret(input.password),
      department: cleanDept,
      completed_sheets: [],
      streak_days: 1,
      created_at: now,
    };

    // Consume single-use invite code permanently
    const mentor_invites = state.mentor_invites.map((inv) =>
      inv.code === matchedInvite.code
        ? {
            ...inv,
            status: "used" as const,
            used_by: newMentor.display_name,
            used_at: now,
          }
        : inv
    );

    let nextState: DatabaseState = {
      ...state,
      accounts: [...state.accounts, newMentor],
      mentor_invites,
    };

    nextState = pushNotificationToState(nextState, {
      recipient_id: "ALL_TUTORS",
      title_tr: `Yeni Mentor Katıldı: ${newMentor.display_name}`,
      title_en: `New Mentor Joined: ${newMentor.display_name}`,
      body_tr: `${newMentor.display_name} (${newMentor.department}), ${matchedInvite.code} tek kullanımlık davet koduyla ekibe katıldı.`,
      body_en: `${newMentor.display_name} (${newMentor.department}) joined using invite code ${matchedInvite.code}.`,
      href: "/tutor",
    }).nextState;

    writeState(nextState);
    this.setCurrentUserId(newMentor.id);

    const supabase = getSupabaseClient();
    if (supabase) {
      void supabase.from("accounts").upsert(newMentor).then(() => {});
      void supabase
        .from("mentor_invites")
        .update({
          status: "used",
          used_by: newMentor.display_name,
          used_at: now,
        })
        .eq("code", matchedInvite.code)
        .then(() => {});
    }

    return { ok: true, user: newMentor };
  },

  toggleCompletedSheet(userId: string, sheetId: string): UserAccount | null {
    const state = readState();
    let updatedUser: UserAccount | null = null;
    const accounts = state.accounts.map((acc) => {
      if (acc.id !== userId) return acc;
      const exists = acc.completed_sheets.includes(sheetId);
      const completed_sheets = exists
        ? acc.completed_sheets.filter((id) => id !== sheetId)
        : [...acc.completed_sheets, sheetId];
      updatedUser = { ...acc, completed_sheets };
      return updatedUser;
    });

    if (updatedUser) {
      writeState({ ...state, accounts });
      const supabase = getSupabaseClient();
      if (supabase) {
        void supabase
          .from("accounts")
          .update({
            completed_sheets: (updatedUser as UserAccount).completed_sheets,
          })
          .eq("id", userId)
          .then(() => {});
      }
    }
    return updatedUser;
  },

  // ================= LIVE SESSIONS (STRICT MENTOR-ONLY HOSTING) =================
  listLiveSessions(): LiveSessionRecord[] {
    return [...readState().live_sessions].sort((a, b) =>
      b.started_at.localeCompare(a.started_at)
    );
  },

  listActiveLiveSessions(): LiveSessionRecord[] {
    return this.listLiveSessions().filter((s) => s.status === "active");
  },

  startHostedLiveSession(input: {
    room_code: string;
    question_id: number;
    question_title: string;
    topic: TopicKey;
    tutor: UserAccount;
    target_student_code: string | null;
    delivery_mode?: DeliveryMode;
  }): { ok: true; session: LiveSessionRecord } | { ok: false; error: string } {
    if (input.tutor.role !== "tutor") {
      return {
        ok: false,
        error:
          "Yetkisiz işlem: Yalnızca doğrulanmış üniversiteli mentorlar canlı ders başlatabilir.",
      };
    }

    const state = readState();
    const cleanRoom = input.room_code.trim().toUpperCase();
    const session: LiveSessionRecord = {
      room_code: cleanRoom,
      question_id: input.question_id,
      question_title: input.question_title,
      topic: input.topic,
      tutor_id: input.tutor.id,
      tutor_name: input.tutor.display_name,
      target_student_code: input.target_student_code,
      delivery_mode: input.delivery_mode ?? "live_45",
      status: "active",
      started_at: new Date().toISOString(),
    };

    const filtered = state.live_sessions.filter(
      (s) => s.room_code !== cleanRoom
    );
    const questions = state.questions.map((q) =>
      q.id === input.question_id
        ? {
            ...q,
            status: "in_session" as QuestionStatus,
            assigned_tutor: input.tutor.display_name,
            session_link: `/room?room=${cleanRoom}&questionId=${input.question_id}`,
          }
        : q
    );

    let nextState: DatabaseState = {
      ...state,
      live_sessions: [session, ...filtered],
      questions,
    };

    if (input.target_student_code) {
      nextState = pushNotificationToState(nextState, {
        recipient_id: `student-${input.target_student_code}`,
        title_tr: `Canlı Ders Başladı (${cleanRoom})`,
        title_en: `Live Lesson Started (${cleanRoom})`,
        body_tr: `Mentor ${input.tutor.display_name}, #${input.question_id} numaralı sorun için canlı tahtayı açtı.`,
        body_en: `Tutor ${input.tutor.display_name} opened the live board for question #${input.question_id}.`,
        href: `/room?room=${cleanRoom}&questionId=${input.question_id}`,
      }).nextState;
    }

    writeState(nextState);

    const supabase = getSupabaseClient();
    if (supabase) {
      void supabase.from("live_sessions").upsert(session).then(() => {});
      void supabase
        .from("questions")
        .update({
          status: "in_session",
          assigned_tutor: input.tutor.display_name,
          session_link: `/room?room=${cleanRoom}&questionId=${input.question_id}`,
        })
        .eq("id", input.question_id)
        .then(() => {});
    }

    return { ok: true, session };
  },

  endHostedLiveSession(roomCode: string, tutor: UserAccount): boolean {
    if (tutor.role !== "tutor") return false;
    const state = readState();
    const cleanRoom = roomCode.trim().toUpperCase();
    let changed = false;
    const live_sessions = state.live_sessions.map((s) => {
      if (s.room_code !== cleanRoom) return s;
      changed = true;
      return { ...s, status: "ended" as const };
    });

    if (changed) {
      writeState({ ...state, live_sessions });
      const supabase = getSupabaseClient();
      if (supabase) {
        void supabase
          .from("live_sessions")
          .update({ status: "ended" })
          .eq("room_code", cleanRoom)
          .then(() => {});
      }
    }
    return changed;
  },

  // ================= NOTIFICATIONS =================
  listNotificationsForUser(user: UserAccount | null): UserNotification[] {
    if (!user) return [];
    const all = readState().notifications;
    return all
      .filter((n) => {
        if (user.role === "tutor") {
          return n.recipient_id === user.id || n.recipient_id === "ALL_TUTORS";
        }
        return n.recipient_id === user.id;
      })
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
  },

  markNotificationRead(id: string): void {
    const state = readState();
    const notifications = state.notifications.map((n) =>
      n.id === id ? { ...n, read: true } : n
    );
    writeState({ ...state, notifications });

    const supabase = getSupabaseClient();
    if (supabase) {
      void supabase
        .from("notifications")
        .update({ read: true })
        .eq("id", id)
        .then(() => {});
    }
  },

  markAllNotificationsRead(user: UserAccount): void {
    const state = readState();
    const idsToMark: string[] = [];
    const notifications = state.notifications.map((n) => {
      const matches =
        user.role === "tutor"
          ? n.recipient_id === user.id || n.recipient_id === "ALL_TUTORS"
          : n.recipient_id === user.id;
      if (matches && !n.read) {
        idsToMark.push(n.id);
        return { ...n, read: true };
      }
      return n;
    });
    if (idsToMark.length === 0) return;
    writeState({ ...state, notifications });

    const supabase = getSupabaseClient();
    if (supabase) {
      void supabase
        .from("notifications")
        .update({ read: true })
        .in("id", idsToMark)
        .then(() => {});
    }
  },

  // ================= PER-QUESTION WHITEBOARD =================
  getQuestionBoard(
    questionId: number,
    question?: QuestionItem | null
  ): { snapshot: BoardSnapshot; chat: LiveChatMessage[] } {
    const state = readState();
    const record = state.question_boards[String(questionId)];
    const q =
      question ?? state.questions.find((item) => item.id === questionId) ?? null;

    if (record && record.snapshot_json) {
      return {
        snapshot: record.snapshot_json as BoardSnapshot,
        chat:
          Array.isArray(record.chat_json) && record.chat_json.length > 0
            ? (record.chat_json as LiveChatMessage[])
            : createDefaultChatForQuestion(q),
      };
    }

    return {
      snapshot: createDefaultBoardForQuestion(q),
      chat: createDefaultChatForQuestion(q),
    };
  },

  saveQuestionBoard(
    questionId: number,
    snapshot: BoardSnapshot,
    chat: LiveChatMessage[]
  ): void {
    const state = readState();
    const record: QuestionBoardRecord = {
      question_id: questionId,
      snapshot_json: snapshot,
      chat_json: chat,
      updated_at: new Date().toISOString(),
    };
    writeState({
      ...state,
      question_boards: {
        ...state.question_boards,
        [String(questionId)]: record,
      },
    });

    const supabase = getSupabaseClient();
    if (supabase) {
      const existingTimer = boardSaveTimers.get(questionId);
      if (existingTimer) clearTimeout(existingTimer);
      boardSaveTimers.set(
        questionId,
        setTimeout(() => {
          void supabase
            .from("question_boards")
            .upsert({
              question_id: questionId,
              snapshot_json: snapshot,
              chat_json: chat,
              updated_at: record.updated_at,
            })
            .then(() => {});
        }, 350)
      );
    }
  },

  resetQuestionBoard(
    questionId: number,
    question?: QuestionItem | null
  ): { snapshot: BoardSnapshot; chat: LiveChatMessage[] } {
    const freshSnapshot = createDefaultBoardForQuestion(question);
    const freshChat = createDefaultChatForQuestion(question);
    this.saveQuestionBoard(questionId, freshSnapshot, freshChat);
    return { snapshot: freshSnapshot, chat: freshChat };
  },

  // ================= QUESTIONS =================
  listQuestions(): QuestionItem[] {
    return [...readState().questions].sort((a, b) => b.id - a.id);
  },

  addQuestion(input: {
    owner_id?: string;
    student_code?: string;
    grade: string;
    topic: TopicKey;
    difficulty: DifficultyLevel;
    stuck_category: StuckCategory;
    delivery_mode?: DeliveryMode;
    title: string;
    stuck_point: string;
    image_data?: string;
  }): QuestionItem {
    const state = readState();
    const nextId = state.questions.reduce((m, q) => Math.max(m, q.id), 0) + 1;
    const anonCode = sanitizeStudentCode(input.student_code);
    const ownerId = input.owner_id ?? `student-${anonCode}`;
    const imageData =
      input.image_data && input.image_data.startsWith("data:image/")
        ? input.image_data
        : createMathQuestionSvg(
            `YKS • ${input.topic.toUpperCase()}`,
            input.title.slice(0, 46),
            input.stuck_point.slice(0, 88)
          );

    const created: QuestionItem = {
      id: nextId,
      owner_id: ownerId,
      student_code: anonCode,
      grade: input.grade,
      topic: input.topic,
      difficulty: input.difficulty,
      stuck_category: input.stuck_category,
      delivery_mode: input.delivery_mode ?? "live_45",
      async_hint_card: null,
      title: input.title.trim(),
      stuck_point: input.stuck_point.trim(),
      image_data: imageData,
      status: "queue",
      assigned_tutor: null,
      session_link: null,
      created_at: new Date().toISOString(),
    };

    const withNotif = pushNotificationToState(
      { ...state, questions: [created, ...state.questions] },
      {
        recipient_id: "ALL_TUTORS",
        title_tr: `Yeni Anonim Soru (#${nextId}) • ${anonCode}`,
        title_en: `New Anonymized Question (#${nextId}) • ${anonCode}`,
        body_tr: `${created.title.slice(0, 72)}`,
        body_en: `${created.title.slice(0, 72)}`,
        href: "/tutor",
      }
    ).nextState;

    writeState(withNotif);

    const supabase = getSupabaseClient();
    if (supabase) {
      void supabase
        .from("questions")
        .insert({
          owner_id: created.owner_id,
          student_code: created.student_code,
          grade: created.grade,
          topic: created.topic,
          difficulty: created.difficulty,
          stuck_category: created.stuck_category,
          delivery_mode: created.delivery_mode,
          title: created.title,
          stuck_point: created.stuck_point,
          image_data: created.image_data,
          status: created.status,
          assigned_tutor: created.assigned_tutor,
          session_link: created.session_link,
        })
        .then(() => {
          void pullAllFromSupabase().catch(() => {});
        });
    }

    return created;
  },

  saveAsyncHintCard(id: number, card: AsyncHintCard): QuestionItem | null {
    const state = readState();
    let updated: QuestionItem | null = null;
    const questions = state.questions.map((q) => {
      if (q.id !== id) return q;
      updated = {
        ...q,
        delivery_mode: q.delivery_mode ?? "async_hint",
        async_hint_card: card,
        status: "solved",
        assigned_tutor: card.tutor_name,
      };
      return updated;
    });
    if (updated) {
      const finalQ = updated as QuestionItem;
      const withNotif = pushNotificationToState(
        { ...state, questions },
        {
          recipient_id: finalQ.owner_id ?? `student-${finalQ.student_code}`,
          title_tr: `Aynı Gün Hint-First Kartın Hazır (#${id})`,
          title_en: `Same-Day Hint-First Card Ready (#${id})`,
          body_tr: `${card.tutor_name}, "${finalQ.title.slice(0, 48)}" sorun için adım adım ipucu kartı yayınladı.`,
          body_en: `${card.tutor_name} published a step-by-step Hint-First card for "${finalQ.title.slice(0, 48)}".`,
          href: "/dashboard",
        }
      ).nextState;
      writeState(withNotif);

      const supabase = getSupabaseClient();
      if (supabase) {
        void supabase
          .from("questions")
          .update({
            async_hint_card: card,
            status: "solved",
            assigned_tutor: card.tutor_name,
          })
          .eq("id", id)
          .then(() => {});
      }
    }
    return updated;
  },

  updateQuestion(
    id: number,
    patch: { status?: QuestionStatus; assigned_tutor?: string | null }
  ): QuestionItem | null {
    const state = readState();
    let updated: QuestionItem | null = null;
    const questions = state.questions.map((q) => {
      if (q.id !== id) return q;
      const nextStatus = patch.status ?? q.status;
      updated = {
        ...q,
        status: nextStatus,
        assigned_tutor:
          patch.assigned_tutor !== undefined
            ? patch.assigned_tutor
            : q.assigned_tutor,
        session_link:
          nextStatus === "matched" || nextStatus === "in_session"
            ? `/room?questionId=${id}`
            : q.session_link,
      };
      return updated;
    });
    if (updated) {
      const finalRecord = updated as QuestionItem;
      let nextState: DatabaseState = { ...state, questions };

      if (
        (patch.status === "matched" || patch.status === "in_session") &&
        finalRecord.assigned_tutor
      ) {
        nextState = pushNotificationToState(nextState, {
          recipient_id:
            finalRecord.owner_id ?? `student-${finalRecord.student_code}`,
          title_tr:
            patch.status === "in_session"
              ? `Sorun Canlı Tahtaya Alındı (#${id})`
              : `Mentorun Eşleşti (#${id})`,
          title_en:
            patch.status === "in_session"
              ? `Question Opened on Live Board (#${id})`
              : `Tutor Matched (#${id})`,
          body_tr: `${finalRecord.assigned_tutor}, "${finalRecord.title.slice(0, 48)}" sorusu için eşleşti.`,
          body_en: `${finalRecord.assigned_tutor} claimed "${finalRecord.title.slice(0, 48)}".`,
          href:
            patch.status === "in_session"
              ? `/room?questionId=${id}`
              : "/dashboard",
        }).nextState;
      }

      writeState(nextState);

      const supabase = getSupabaseClient();
      if (supabase) {
        void supabase
          .from("questions")
          .update({
            status: finalRecord.status,
            assigned_tutor: finalRecord.assigned_tutor,
            session_link: finalRecord.session_link,
          })
          .eq("id", id)
          .then(() => {});
      }
    }
    return updated;
  },

  // ================= WALLET =================
  listWalletTransactions(): WalletTransaction[] {
    return [...readState().wallet_transactions].sort((a, b) => b.id - a.id);
  },

  addWalletTransaction(input: {
    tutor_name: string;
    session_title: string;
    topic: TopicKey;
    student_count: number;
    sponsor_name: string;
    sponsor_category: "foundation" | "publisher" | "stationery";
    duration_mins: number;
    amount_try: number;
    points: number;
  }): WalletTransaction {
    const state = readState();
    const nextId =
      state.wallet_transactions.reduce((m, t) => Math.max(m, t.id), 0) + 1;
    const created: WalletTransaction = {
      id: nextId,
      ...input,
      created_at: new Date().toISOString(),
    };
    writeState({
      ...state,
      wallet_transactions: [created, ...state.wallet_transactions],
    });

    const supabase = getSupabaseClient();
    if (supabase) {
      void supabase
        .from("wallet_transactions")
        .insert({ ...input })
        .then(() => {});
    }

    return created;
  },

  // ================= SURVEY =================
  listSurveyTopics(): SurveyTopic[] {
    return [...readState().survey_topics].sort(
      (a, b) => b.difficulty_votes - a.difficulty_votes
    );
  },

  updateSurveyTopics(
    totalRespondents: number,
    votesByKey: Record<string, number>
  ): SurveyTopic[] {
    const state = readState();
    const safeTotal = Math.max(1, totalRespondents);
    const updated = state.survey_topics
      .map((item) => ({
        ...item,
        total_respondents: safeTotal,
        difficulty_votes: Math.max(
          0,
          Math.min(
            safeTotal,
            Number(votesByKey[item.topic_key] ?? item.difficulty_votes)
          )
        ),
      }))
      .sort((a, b) => b.difficulty_votes - a.difficulty_votes)
      .map((item, idx) => ({
        ...item,
        priority_rank: idx + 1,
        is_pilot_focus: idx < 3 ? 1 : 0,
      }));

    writeState({ ...state, survey_topics: updated });

    const supabase = getSupabaseClient();
    if (supabase) {
      void supabase
        .from("survey_topics")
        .upsert(updated, { onConflict: "topic_key" })
        .then(() => {});
    }

    return updated;
  },

  // ================= CONSENTS & ASSESSMENTS (ZERO-PII) =================
  listConsents(): ParentalConsent[] {
    return [...readState().parental_consents].sort((a, b) => b.id - a.id);
  },

  addConsent(input: {
    student_code?: string;
    grade: string;
    verification_seed: string;
  }): ParentalConsent {
    const state = readState();
    const nextId =
      state.parental_consents.reduce((m, c) => Math.max(m, c.id), 0) + 1;
    const anonStudent = sanitizeStudentCode(input.student_code);
    const created: ParentalConsent = {
      id: nextId,
      consent_code: `CNS-2026-${String(nextId).padStart(3, "0")}`,
      student_code: anonStudent,
      grade: input.grade,
      guardian_verified_hash: createMaskedVerificationHash(
        input.verification_seed
      ),
      accepted_safety_rules: true,
      accepted_small_group: true,
      accepted_privacy: true,
      signed_at: new Date().toISOString(),
    };

    const hasAttendance = state.attendance.some(
      (a) => a.student_code === anonStudent
    );
    const attendance: AttendanceRecord[] = hasAttendance
      ? state.attendance
      : [
          ...state.attendance,
          {
            student_code: anonStudent,
            grade: input.grade,
            week5_attended: false,
            week6_attended: false,
            week7_attended: false,
          },
        ];

    writeState({
      ...state,
      parental_consents: [created, ...state.parental_consents],
      attendance,
    });

    const supabase = getSupabaseClient();
    if (supabase) {
      void supabase
        .from("parental_consents")
        .insert({
          consent_code: created.consent_code,
          student_code: created.student_code,
          grade: created.grade,
          guardian_verified_hash: created.guardian_verified_hash,
          accepted_safety_rules: true,
          accepted_small_group: true,
          accepted_privacy: true,
        })
        .then(() => {});
      if (!hasAttendance) {
        void supabase
          .from("attendance")
          .upsert({
            student_code: anonStudent,
            grade: input.grade,
            week5_attended: false,
            week6_attended: false,
            week7_attended: false,
          })
          .then(() => {});
      }
    }

    return created;
  },

  listAssessments(): AssessmentSubmission[] {
    return [...readState().assessments].sort((a, b) => b.id - a.id);
  },

  addAssessment(input: {
    consent_id: number | null;
    student_code: string;
    grade: string;
    test_type: "pretest" | "posttest";
    total_score: number;
    total_questions: number;
    functions_score: number;
    polynomials_score: number;
    quadratics_score: number;
    answers: Record<number, string>;
  }): AssessmentSubmission {
    const state = readState();
    const nextId =
      state.assessments.reduce((m, a) => Math.max(m, a.id), 0) + 1;
    const created: AssessmentSubmission = {
      id: nextId,
      consent_id: input.consent_id,
      student_code: sanitizeStudentCode(input.student_code),
      grade: input.grade,
      test_type: input.test_type,
      total_score: input.total_score,
      total_questions: input.total_questions,
      functions_score: input.functions_score,
      polynomials_score: input.polynomials_score,
      quadratics_score: input.quadratics_score,
      answers_json: JSON.stringify(input.answers),
      submitted_at: new Date().toISOString(),
    };
    writeState({ ...state, assessments: [created, ...state.assessments] });

    const supabase = getSupabaseClient();
    if (supabase) {
      void supabase
        .from("assessments")
        .insert({
          consent_id: created.consent_id,
          student_code: created.student_code,
          grade: created.grade,
          test_type: created.test_type,
          total_score: created.total_score,
          total_questions: created.total_questions,
          functions_score: created.functions_score,
          polynomials_score: created.polynomials_score,
          quadratics_score: created.quadratics_score,
          answers_json: created.answers_json,
        })
        .then(() => {});
    }

    return created;
  },

  // ================= ATTENDANCE & SATISFACTION =================
  listAttendance(): AttendanceRecord[] {
    return readState().attendance;
  },

  toggleAttendance(
    studentCode: string,
    week: "week5_attended" | "week6_attended" | "week7_attended"
  ): AttendanceRecord[] {
    const state = readState();
    let changedRow: AttendanceRecord | null = null;
    const attendance = state.attendance.map((row) => {
      if (row.student_code !== studentCode) return row;
      changedRow = { ...row, [week]: !row[week] };
      return changedRow;
    });
    writeState({ ...state, attendance });

    const supabase = getSupabaseClient();
    if (supabase && changedRow) {
      void supabase.from("attendance").upsert(changedRow).then(() => {});
    }

    return attendance;
  },

  listSatisfaction(): SatisfactionResponse[] {
    return [...readState().satisfaction].sort((a, b) => b.id - a.id);
  },

  addSatisfaction(input: {
    respondent_role: "student" | "tutor";
    participant_code: string;
    confidence_rating: number;
    clarity_rating: number;
    whiteboard_rating: number;
    overall_rating: number;
    sus_score: number;
    feedback_note: string;
  }): SatisfactionResponse {
    const state = readState();
    const nextId =
      state.satisfaction.reduce((m, s) => Math.max(m, s.id), 0) + 1;
    const safeCode =
      input.respondent_role === "student"
        ? sanitizeStudentCode(input.participant_code)
        : input.participant_code.trim().toUpperCase() || `TUT-0${nextId}`;
    const created: SatisfactionResponse = {
      id: nextId,
      ...input,
      participant_code: safeCode,
      submitted_at: new Date().toISOString(),
    };
    writeState({ ...state, satisfaction: [created, ...state.satisfaction] });

    const supabase = getSupabaseClient();
    if (supabase) {
      void supabase
        .from("satisfaction")
        .insert({
          respondent_role: created.respondent_role,
          participant_code: created.participant_code,
          confidence_rating: created.confidence_rating,
          clarity_rating: created.clarity_rating,
          whiteboard_rating: created.whiteboard_rating,
          overall_rating: created.overall_rating,
          sus_score: created.sus_score,
          feedback_note: created.feedback_note,
        })
        .then(() => {});
    }

    return created;
  },
};
