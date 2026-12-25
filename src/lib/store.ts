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
  hashSecret,
} from "./authCrypto";
import { verifyGuardianOtpChallenge } from "./guardianEmail";
import {
  createDefaultBoardForQuestion,
  createDefaultChatForQuestion,
} from "./boardDefaults";
import {
  createInitialDatabase,
  createMathQuestionSvg,
  DEFAULT_SURVEY_TOPICS,
} from "./seed";
import { getSupabaseClient, getSupabaseConfig } from "./supabase";

const STORAGE_KEY = "kopru_agi_db_v6";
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
      const fresh = createInitialDatabase();
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
      return fresh;
    }
    const parsed = JSON.parse(raw) as Partial<DatabaseState>;
    if (parsed.version !== 6) {
      const fresh = createInitialDatabase();
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
      return fresh;
    }
    const empty = createInitialDatabase();
    return {
      ...empty,
      ...parsed,
      version: 6,
      accounts: Array.isArray(parsed.accounts) ? parsed.accounts : [],
      live_sessions: Array.isArray(parsed.live_sessions)
        ? parsed.live_sessions
        : [],
      notifications: Array.isArray(parsed.notifications)
        ? parsed.notifications
        : [],
      mentor_invites: Array.isArray(parsed.mentor_invites)
        ? parsed.mentor_invites
        : [],
      questions: Array.isArray(parsed.questions) ? parsed.questions : [],
      question_boards: parsed.question_boards ?? {},
      wallet_transactions: Array.isArray(parsed.wallet_transactions)
        ? parsed.wallet_transactions
        : [],
      parental_consents: Array.isArray(parsed.parental_consents)
        ? parsed.parental_consents
        : [],
      assessments: Array.isArray(parsed.assessments) ? parsed.assessments : [],
      attendance: Array.isArray(parsed.attendance) ? parsed.attendance : [],
      satisfaction: Array.isArray(parsed.satisfaction)
        ? parsed.satisfaction
        : [],
      survey_topics:
        Array.isArray(parsed.survey_topics) && parsed.survey_topics.length > 0
          ? parsed.survey_topics
          : DEFAULT_SURVEY_TOPICS,
    };
  } catch {
    return createInitialDatabase();
  }
}

function writeState(next: DatabaseState): void {
  if (!isBrowser()) return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch (err) {
    console.warn("localStorage quota exceeded while saving DB cache:", err);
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
  source: "env" | "runtime" | "default" | "none";
} {
  return {
    status: currentCloudStatus,
    error: currentCloudError,
    source: getSupabaseConfig().source,
  };
}

/**
 * Generates an anonymized student code (e.g., STD-01, STD-02) strictly from real DB records.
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

  const nextNum = (existingNums.length > 0 ? Math.max(...existingNums) : 0) + 1;
  return `STD-${String(nextNum).padStart(2, "0")}`;
}

function createMaskedVerificationHash(seedInput: string): string {
  return createGuardianProofHash(seedInput, "consent-proof");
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

/**
 * Pulls 100% live records from all 12 Supabase PostgreSQL tables into client cache.
 * Zero fake/demo users or sample records are ever injected.
 */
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

  const firstError =
    qRes.error ||
    bRes.error ||
    wRes.error ||
    cRes.error ||
    aRes.error ||
    attRes.error ||
    satRes.error ||
    sRes.error ||
    accRes.error ||
    liveRes.error ||
    notifRes.error ||
    inviteRes.error;

  if (firstError) {
    throw new Error(firstError.message);
  }

  // Only ensure the 6 empty structural math topic rows exist if survey_topics is empty
  let resolvedTopics = (sRes.data ?? []) as SurveyTopic[];
  if (resolvedTopics.length === 0) {
    await supabase
      .from("survey_topics")
      .upsert(DEFAULT_SURVEY_TOPICS, { onConflict: "topic_key" });
    resolvedTopics = DEFAULT_SURVEY_TOPICS;
  }

  const boardsMap: Record<string, QuestionBoardRecord> = {};
  (bRes.data ?? []).forEach((row) => {
    const r = row as QuestionBoardRecord;
    boardsMap[String(r.question_id)] = r;
  });

  writeState({
    version: 6,
    accounts: (accRes.data ?? []) as UserAccount[],
    live_sessions: (liveRes.data ?? []) as LiveSessionRecord[],
    notifications: (notifRes.data ?? []) as UserNotification[],
    mentor_invites: (inviteRes.data ?? []) as MentorInviteRecord[],
    questions: (qRes.data ?? []) as QuestionItem[],
    question_boards: boardsMap,
    wallet_transactions: (wRes.data ?? []) as WalletTransaction[],
    parental_consents: (cRes.data ?? []) as ParentalConsent[],
    assessments: (aRes.data ?? []) as AssessmentSubmission[],
    attendance: (attRes.data ?? []) as AttendanceRecord[],
    satisfaction: (satRes.data ?? []) as SatisfactionResponse[],
    survey_topics: resolvedTopics,
  });
}

const boardSaveTimers = new Map<number, ReturnType<typeof setTimeout>>();

export const dbStore = {
  getState(): DatabaseState {
    return readState();
  },

  async refreshFromCloud(): Promise<void> {
    const supabase = getSupabaseClient();
    if (!supabase) return;
    await pullAllFromSupabase();
    currentCloudStatus = "connected";
    currentCloudError = "";
    emitChange();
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
          : "Supabase bağlantısı kurulamadı.";
      emitChange();
    }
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
    if (!found && currentCloudStatus === "connected") {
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

  async login(
    identifier: string,
    password: string
  ): Promise<{ ok: true; user: UserAccount } | { ok: false; error: string }> {
    const cleanId = identifier.trim().toLowerCase();
    const cleanPass = password.trim();
    if (!cleanId || !cleanPass) {
      return {
        ok: false,
        error: "Kullanıcı kodu/e-posta ve şifre alanları zorunludur.",
      };
    }

    // Always pull fresh accounts from Supabase before authenticating
    try {
      await this.refreshFromCloud();
    } catch {
      // Fallback to cached state if temporarily offline
    }

    const state = readState();
    const matched = state.accounts.find(
      (a) => a.identifier.toLowerCase() === cleanId
    );
    if (!matched) {
      return {
        ok: false,
        error:
          "Bu kod veya e-posta ile kayıtlı bir hesap bulunamadı. Yeni öğrenciyseniz önce Veli E-posta Onaylı Kayıt adımını tamamlayın.",
      };
    }

    if (matched.password_hash !== hashSecret(cleanPass)) {
      return {
        ok: false,
        error: "Şifre hatalı. Lütfen tekrar deneyin.",
      };
    }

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

  logout(): void {
    this.setCurrentUserId(null);
  },

  async changePassword(
    userId: string,
    currentPassword: string,
    newPassword: string
  ): Promise<{ ok: true } | { ok: false; error: string }> {
    if (newPassword.trim().length < 6) {
      return { ok: false, error: "Yeni şifre en az 6 karakter olmalıdır." };
    }
    const state = readState();
    const user = state.accounts.find((a) => a.id === userId);
    if (!user) {
      return { ok: false, error: "Hesap bulunamadı." };
    }
    if (user.password_hash !== hashSecret(currentPassword)) {
      return { ok: false, error: "Mevcut şifre hatalı." };
    }

    const nextHash = hashSecret(newPassword);
    const accounts = state.accounts.map((a) =>
      a.id === userId ? { ...a, password_hash: nextHash } : a
    );
    writeState({ ...state, accounts });

    const supabase = getSupabaseClient();
    if (supabase) {
      await supabase
        .from("accounts")
        .update({ password_hash: nextHash })
        .eq("id", userId);
    }
    return { ok: true };
  },

  async registerStudentWithConsent(input: {
    grade: string;
    password: string;
    contactSeed: string;
    enteredOtp: string;
    expectedOtpHash: string;
    expiresAt: string;
    acceptedSafety: boolean;
    acceptedSmallGroup: boolean;
    acceptedPrivacy: boolean;
  }): Promise<
    | { ok: true; user: UserAccount; consent: ParentalConsent }
    | { ok: false; error: string }
  > {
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

    if (!input.contactSeed.trim() || !input.expectedOtpHash) {
      return {
        ok: false,
        error:
          "Önce 1. adımda veli e-posta adresine 6 haneli doğrulama kodu göndermeniz gerekir.",
      };
    }

    const check = verifyGuardianOtpChallenge(
      input.enteredOtp,
      input.expectedOtpHash,
      input.expiresAt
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

    if (input.password.trim().length < 6) {
      return {
        ok: false,
        error: "Öğrenci şifresi en az 6 karakter olmalıdır.",
      };
    }

    // Refresh from cloud first so STD-XX sequence never collides across devices
    try {
      await this.refreshFromCloud();
    } catch {
      // Proceed with local cache if offline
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
      display_name: anonCode,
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

    nextState = pushNotificationToState(nextState, {
      recipient_id: newUser.id,
      title_tr: `Hoş Geldin ${anonCode}! Veli Onayın Doğrulandı`,
      title_en: `Welcome ${anonCode}! Parental Consent Verified`,
      body_tr: `${consentCode} kodlu onay kaydın aktif. İlk sorunu yükleyebilir veya Pre-Test'i çözebilirsin.`,
      body_en: `Consent ${consentCode} is active. Upload your first question or take the Pre-Test.`,
      href: "/dashboard",
    }).nextState;

    nextState = pushNotificationToState(nextState, {
      recipient_id: "ALL_TUTORS",
      title_tr: `Yeni Veli Onaylı Öğrenci: ${anonCode}`,
      title_en: `New Consented Student: ${anonCode}`,
      body_tr: `${anonCode} (${input.grade}) e-posta veli doğrulamasıyla (${consentCode}) platforma katıldı.`,
      body_en: `${anonCode} (${input.grade}) joined with email guardian verification (${consentCode}).`,
      href: "/analytics",
    }).nextState;

    writeState(nextState);
    this.setCurrentUserId(newUser.id);

    const supabase = getSupabaseClient();
    if (supabase) {
      await Promise.all([
        supabase.from("accounts").upsert(newUser),
        supabase.from("parental_consents").upsert(newConsent),
        supabase.from("attendance").upsert(newAttendance),
      ]);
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

  async registerMentor(input: {
    fullName: string;
    email: string;
    department: string;
    inviteCode: string;
    password: string;
    acceptedEthics: boolean;
  }): Promise<{ ok: true; user: UserAccount } | { ok: false; error: string }> {
    if (!input.acceptedEthics) {
      return {
        ok: false,
        error:
          "Mentor Çocuk Güvenliği ve Hint-First Etik Sözleşmesini onaylamalısınız.",
      };
    }

    // Sync latest single-use invites & accounts from Supabase before validating
    try {
      await this.refreshFromCloud();
    } catch {
      // Fallback to cache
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
        error:
          "Ad Soyad, geçerli üniversite e-postası ve bölüm bilgisi zorunludur.",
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
      await Promise.all([
        supabase.from("accounts").upsert(newMentor),
        supabase
          .from("mentor_invites")
          .update({
            status: "used",
            used_by: newMentor.display_name,
            used_at: now,
          })
          .eq("code", matchedInvite.code),
      ]);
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
    room_key?: string;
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
    const keyQuery = input.room_key
      ? `&key=${encodeURIComponent(input.room_key.trim().toUpperCase())}`
      : "";
    const sessionHref = `/room?room=${cleanRoom}${keyQuery}&questionId=${input.question_id}`;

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
            session_link: sessionHref,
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
        body_tr: input.room_key
          ? `Mentor ${input.tutor.display_name} güvenli odayı açtı. Oda Anahtarı: ${input.room_key} — tıkla ve katıl.`
          : `Mentor ${input.tutor.display_name}, #${input.question_id} numaralı sorun için canlı tahtayı açtı.`,
        body_en: input.room_key
          ? `Tutor ${input.tutor.display_name} opened a keyed room (Key: ${input.room_key}). Click to join.`
          : `Tutor ${input.tutor.display_name} opened the live board for question #${input.question_id}.`,
        href: sessionHref,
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
          session_link: sessionHref,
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

  // ================= NOTIFICATIONS & ROOM INVITES =================
  sendRoomInviteNotifications(input: {
    tutor: UserAccount;
    studentCodes: string[];
    roomCode: string;
    roomKey: string;
    questionId: number;
    questionTitle: string;
    customNote?: string;
  }): { ok: true; sentCount: number } | { ok: false; error: string } {
    if (input.tutor.role !== "tutor") {
      return {
        ok: false,
        error: "Yalnızca üniversiteli mentorlar odaya öğrenci davet edebilir.",
      };
    }
    const uniqueCodes = Array.from(
      new Set(input.studentCodes.map((c) => sanitizeStudentCode(c)))
    ).slice(0, 12);
    if (uniqueCodes.length === 0) {
      return { ok: false, error: "En az 1 öğrenci seçmelisiniz." };
    }

    const cleanRoom = input.roomCode.trim().toUpperCase();
    const cleanKey = input.roomKey.trim().toUpperCase();
    const href = `/room?room=${encodeURIComponent(cleanRoom)}&key=${encodeURIComponent(
      cleanKey
    )}&questionId=${input.questionId}`;

    let state = readState();
    const extraNote = input.customNote?.trim()
      ? ` — "${input.customNote.trim()}"`
      : "";

    for (const code of uniqueCodes) {
      state = pushNotificationToState(state, {
        recipient_id: `student-${code}`,
        title_tr: `📞 Canlı Ders Daveti: ${input.tutor.display_name}`,
        title_en: `📞 Live Room Invite: ${input.tutor.display_name}`,
        body_tr: `Soru #${input.questionId} (${input.questionTitle.slice(
          0,
          44
        )}) için ${cleanRoom} odasına davet edildin${extraNote}.`,
        body_en: `You are invited to room ${cleanRoom} for Question #${input.questionId}${extraNote}.`,
        href,
      }).nextState;
    }

    writeState(state);
    return { ok: true, sentCount: uniqueCodes.length };
  },

  scheduleLessonNotification(input: {
    tutor: UserAccount;
    question: QuestionItem;
    scheduledTimeLabel: string;
    sessionFormatLabel: string;
    note?: string;
  }): { ok: true } | { ok: false; error: string } {
    if (input.tutor.role !== "tutor") {
      return {
        ok: false,
        error: "Yalnızca mentorlar ders planlayabilir.",
      };
    }
    const state = readState();
    const questions = state.questions.map((q) =>
      q.id === input.question.id
        ? {
            ...q,
            status: "matched" as QuestionStatus,
            assigned_tutor: input.tutor.display_name,
            session_link: `/room?questionId=${q.id}`,
          }
        : q
    );

    const extra = input.note?.trim() ? ` Not: ${input.note.trim()}` : "";
    const nextState = pushNotificationToState(
      { ...state, questions },
      {
        recipient_id:
          input.question.owner_id ?? `student-${input.question.student_code}`,
        title_tr: `📅 Canlı Ders Planlandı: ${input.scheduledTimeLabel}`,
        title_en: `📅 Live Lesson Scheduled: ${input.scheduledTimeLabel}`,
        body_tr: `Mentor ${input.tutor.display_name}, #${input.question.id} numaralı sorun için ${input.sessionFormatLabel} oturumu planladı.${extra}`,
        body_en: `Mentor ${input.tutor.display_name} scheduled a ${input.sessionFormatLabel} session for Question #${input.question.id}.${extra}`,
        href: "/dashboard",
      }
    ).nextState;

    writeState(nextState);

    const supabase = getSupabaseClient();
    if (supabase) {
      void supabase
        .from("questions")
        .update({
          status: "matched",
          assigned_tutor: input.tutor.display_name,
          session_link: `/room?questionId=${input.question.id}`,
        })
        .eq("id", input.question.id)
        .then(() => {});
    }

    return { ok: true };
  },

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
        .upsert(created)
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
        .upsert(created)
        .then(() => {});
    }

    return created;
  },

  // ================= SURVEY (SUPABASE-SYNCED) =================
  listSurveyTopics(): SurveyTopic[] {
    return [...readState().survey_topics].sort(
      (a, b) => b.difficulty_votes - a.difficulty_votes || a.priority_rank - b.priority_rank
    );
  },

  updateSurveyTopics(
    totalRespondents: number,
    votesByKey: Record<string, number>
  ): SurveyTopic[] {
    const state = readState();
    const safeTotal = Math.max(0, totalRespondents);
    const updated = state.survey_topics
      .map((item) => ({
        ...item,
        total_respondents: safeTotal,
        difficulty_votes: Math.max(
          0,
          safeTotal > 0
            ? Math.min(
                safeTotal,
                Number(votesByKey[item.topic_key] ?? item.difficulty_votes)
              )
            : Number(votesByKey[item.topic_key] ?? 0)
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

  submitTopicSurveyVote(
    selectedTopicKeys: string[],
    previousTopicKeys?: string[]
  ): SurveyTopic[] {
    const state = readState();
    const chosen = new Set(selectedTopicKeys);
    const prev = new Set(previousTopicKeys ?? []);
    const isUpdate = Array.isArray(previousTopicKeys) && previousTopicKeys.length > 0;
    const currentTotal = state.survey_topics[0]?.total_respondents ?? 0;
    const nextTotal = isUpdate ? Math.max(1, currentTotal) : currentTotal + 1;

    const updated = state.survey_topics
      .map((item) => {
        const delta =
          (chosen.has(item.topic_key) ? 1 : 0) -
          (isUpdate && prev.has(item.topic_key) ? 1 : 0);
        return {
          ...item,
          total_respondents: nextTotal,
          difficulty_votes: Math.max(0, item.difficulty_votes + delta),
        };
      })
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
      void supabase.from("parental_consents").upsert(created).then(() => {});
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
    const safeStudent = sanitizeStudentCode(input.student_code);

    // Prevent duplicate pretest or posttest submissions for the same student
    const existing = state.assessments.find(
      (a) =>
        a.student_code.toUpperCase() === safeStudent.toUpperCase() &&
        a.test_type === input.test_type
    );
    if (existing) {
      return existing;
    }

    const nextId =
      state.assessments.reduce((m, a) => Math.max(m, a.id), 0) + 1;
    const created: AssessmentSubmission = {
      id: nextId,
      consent_id: input.consent_id,
      student_code: safeStudent,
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
      void supabase.from("assessments").upsert(created).then(() => {});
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
    const safeCode =
      input.respondent_role === "student"
        ? sanitizeStudentCode(input.participant_code)
        : input.participant_code.trim().toUpperCase() ||
          `TUT-0${state.satisfaction.length + 1}`;

    // Upsert by participant_code + respondent_role so updating satisfaction never creates duplicates
    const existing = state.satisfaction.find(
      (s) =>
        s.participant_code.toUpperCase() === safeCode.toUpperCase() &&
        s.respondent_role === input.respondent_role
    );

    const record: SatisfactionResponse = {
      id: existing
        ? existing.id
        : state.satisfaction.reduce((m, s) => Math.max(m, s.id), 0) + 1,
      ...input,
      participant_code: safeCode,
      submitted_at: new Date().toISOString(),
    };

    const nextSatisfaction = existing
      ? state.satisfaction.map((s) => (s.id === existing.id ? record : s))
      : [record, ...state.satisfaction];

    writeState({ ...state, satisfaction: nextSatisfaction });

    const supabase = getSupabaseClient();
    if (supabase) {
      void supabase.from("satisfaction").upsert(record).then(() => {});
    }

    return record;
  },
};
