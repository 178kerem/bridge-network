"use client";

import type {
  AssessmentSubmission,
  AttendanceRecord,
  DatabaseState,
  DifficultyLevel,
  ParentalConsent,
  QuestionItem,
  QuestionStatus,
  SatisfactionResponse,
  StuckCategory,
  SurveyTopic,
  TopicKey,
  WalletTransaction,
} from "@/types";
import { createInitialDatabase, createMathQuestionSvg } from "./seed";

const STORAGE_KEY = "kopru_agi_db_v2";
const CHANGE_EVENT = "kopru_agi_db_changed";

function isBrowser(): boolean {
  return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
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
    if (parsed.version !== 2 || !Array.isArray(parsed.questions)) {
      const seeded = createInitialDatabase();
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(seeded));
      return seeded;
    }
    return parsed as DatabaseState;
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

export interface SavedRoomSession {
  roomCode: string;
  role: "tutor" | "student";
  studentCode: string;
  selectedQuestionId: number;
  snapshot: unknown;
  chat: unknown[];
  updatedAt: string;
}

const ROOM_SESSION_KEY = "kopru_agi_room_session_v2";

export function loadSavedRoomSession(): SavedRoomSession | null {
  if (!isBrowser()) return null;
  try {
    const raw = window.localStorage.getItem(ROOM_SESSION_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as SavedRoomSession;
  } catch {
    return null;
  }
}

export function saveRoomSession(session: SavedRoomSession): void {
  if (!isBrowser()) return;
  try {
    window.localStorage.setItem(ROOM_SESSION_KEY, JSON.stringify(session));
  } catch {
    // Ignore quota errors
  }
}

export function clearSavedRoomSession(): void {
  if (!isBrowser()) return;
  window.localStorage.removeItem(ROOM_SESSION_KEY);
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
  const hex = (hash >>> 0).toString(16).toUpperCase().slice(0, 4).padStart(4, "0");
  return `VERIFIED-${hex} (PII Gizli)`;
}

export const dbStore = {
  getState(): DatabaseState {
    return readState();
  },

  resetDemoData(): DatabaseState {
    const fresh = createInitialDatabase();
    writeState(fresh);
    return fresh;
  },

  exportJson(): string {
    return JSON.stringify(readState(), null, 2);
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
      title: input.title.trim(),
      stuck_point: input.stuck_point.trim(),
      image_data: imageData,
      status: "queue",
      assigned_tutor: null,
      session_link: null,
      created_at: new Date().toISOString(),
    };

    writeState({ ...state, questions: [created, ...state.questions] });
    return created;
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
          Math.min(safeTotal, Number(votesByKey[item.topic_key] ?? item.difficulty_votes))
        ),
      }))
      .sort((a, b) => b.difficulty_votes - a.difficulty_votes)
      .map((item, idx) => ({
        ...item,
        priority_rank: idx + 1,
        is_pilot_focus: idx < 3 ? 1 : 0,
      }));

    writeState({ ...state, survey_topics: updated });
    return updated;
  },

  // ================= CONSENTS & ASSESSMENTS (STRICTLY ANONYMIZED) =================
  listConsents(): ParentalConsent[] {
    return [...readState().parental_consents].sort((a, b) => b.id - a.id);
  },

  addConsent(input: {
    student_code?: string;
    grade: string;
    verification_seed: string; // Used only for one-way hash, NEVER stored in plaintext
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
      guardian_verified_hash: createMaskedVerificationHash(input.verification_seed),
      accepted_safety_rules: true,
      accepted_small_group: true,
      accepted_privacy: true,
      signed_at: new Date().toISOString(),
    };

    // Ensure student exists in anonymized attendance roster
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
    return created;
  },

  // ================= ATTENDANCE & SATISFACTION (WEEK 8 METRICS) =================
  listAttendance(): AttendanceRecord[] {
    return readState().attendance;
  },

  toggleAttendance(
    studentCode: string,
    week: "week5_attended" | "week6_attended" | "week7_attended"
  ): AttendanceRecord[] {
    const state = readState();
    const attendance = state.attendance.map((row) =>
      row.student_code === studentCode ? { ...row, [week]: !row[week] } : row
    );
    writeState({ ...state, attendance });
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
    return created;
  },
};
