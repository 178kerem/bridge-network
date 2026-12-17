"use client";

import type {
  AssessmentSubmission,
  AsyncHintCard,
  AttendanceRecord,
  DatabaseState,
  DeliveryMode,
  DifficultyLevel,
  ParentalConsent,
  QuestionBoardRecord,
  QuestionItem,
  QuestionStatus,
  SatisfactionResponse,
  StuckCategory,
  SurveyTopic,
  TopicKey,
  WalletTransaction,
} from "@/types";
import type { BoardSnapshot, LiveChatMessage } from "./liveSync";
import {
  createDefaultBoardForQuestion,
  createDefaultChatForQuestion,
} from "./boardDefaults";
import { createInitialDatabase, createMathQuestionSvg } from "./seed";
import { getSupabaseClient, getSupabaseConfig } from "./supabase";

const STORAGE_KEY = "kopru_agi_db_v4";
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
    if (parsed.version !== 4 || !Array.isArray(parsed.questions)) {
      const seeded = createInitialDatabase();
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(seeded));
      return seeded;
    }
    const mapLegacyTutor = (name: string | null) => {
      if (name === "Pilot Mentor #4") return "Azra Helvacı";
      if (name === "Pilot Mentor #5") return "Merve Yılmaz";
      return name;
    };

    return {
      ...parsed,
      questions: (parsed.questions ?? []).map((q) => ({
        ...q,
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
 * Generates an anonymized student code (e.g., STD-07) and strips any accidental real names.
 */
export function sanitizeStudentCode(input?: string): string {
  const cleaned = (input ?? "").trim().toUpperCase();
  if (/^STD-\d{2,3}$/.test(cleaned)) {
    return cleaned;
  }
  const state = readState();
  const existingNums = [
    ...state.questions.map((q) => q.student_code),
    ...state.parental_consents.map((c) => c.student_code),
    ...state.assessments.map((a) => a.student_code),
  ]
    .map((code) => Number(code.replace(/^STD-/, "")))
    .filter((n) => Number.isFinite(n));

  const nextNum = (existingNums.length > 0 ? Math.max(...existingNums) : 6) + 1;
  return `STD-${String(nextNum).padStart(2, "0")}`;
}

function createMaskedVerificationHash(seedInput: string): string {
  let hash = 2166136261;
  const payload = `${seedInput}|${Date.now()}`;
  for (let i = 0; i < payload.length; i++) {
    hash ^= payload.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const hex = (hash >>> 0)
    .toString(16)
    .toUpperCase()
    .slice(0, 4)
    .padStart(4, "0");
  return `VERIFIED-${hex} (PII Gizli)`;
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
  ] = await Promise.all([
    supabase.from("questions").select("*").order("id", { ascending: false }),
    supabase.from("question_boards").select("*"),
    supabase.from("wallet_transactions").select("*").order("id", { ascending: false }),
    supabase.from("parental_consents").select("*").order("id", { ascending: false }),
    supabase.from("assessments").select("*").order("id", { ascending: false }),
    supabase.from("attendance").select("*").order("student_code", { ascending: true }),
    supabase.from("satisfaction").select("*").order("id", { ascending: false }),
    supabase.from("survey_topics").select("*").order("difficulty_votes", { ascending: false }),
  ]);

  const firstError =
    qRes.error ||
    bRes.error ||
    wRes.error ||
    cRes.error ||
    aRes.error ||
    attRes.error ||
    satRes.error ||
    sRes.error;

  if (firstError) {
    throw new Error(firstError.message);
  }

  // Auto-seed brand-new empty Supabase database on first connection
  if ((qRes.data?.length ?? 0) === 0 && (sRes.data?.length ?? 0) === 0) {
    const initial = createInitialDatabase();
    await supabase.from("questions").upsert(initial.questions);
    await supabase.from("wallet_transactions").upsert(initial.wallet_transactions);
    await supabase.from("parental_consents").upsert(initial.parental_consents);
    await supabase.from("assessments").upsert(initial.assessments);
    await supabase.from("attendance").upsert(initial.attendance);
    await supabase.from("satisfaction").upsert(initial.satisfaction);
    await supabase.from("survey_topics").upsert(initial.survey_topics);
    writeState(initial);
    return;
  }

  const boardsMap: Record<string, QuestionBoardRecord> = {};
  (bRes.data ?? []).forEach((row) => {
    const r = row as QuestionBoardRecord;
    boardsMap[String(r.question_id)] = r;
  });

  writeState({
    version: 4,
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

let boardSaveTimers = new Map<number, ReturnType<typeof setTimeout>>();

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

      // Subscribe to real-time Postgres changes across all devices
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
        chat: Array.isArray(record.chat_json) && record.chat_json.length > 0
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

    // Debounced PostgreSQL upsert so rapid strokes stay smooth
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

    writeState({ ...state, questions: [created, ...state.questions] });

    const supabase = getSupabaseClient();
    if (supabase) {
      void supabase
        .from("questions")
        .insert({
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

  saveAsyncHintCard(
    id: number,
    card: AsyncHintCard
  ): QuestionItem | null {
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
      writeState({ ...state, questions });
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
      writeState({ ...state, questions });
      const finalRecord = updated as QuestionItem;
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
