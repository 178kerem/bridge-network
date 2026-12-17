export type Language = "tr" | "en";

export type TopicKey = "functions" | "polynomials" | "quadratics" | "other";

export type DifficultyLevel = "foundation" | "intermediate" | "yks_advanced";

export type QuestionStatus = "queue" | "matched" | "in_session" | "solved";

export type StuckCategory =
  | "concept_gap"
  | "formula_choice"
  | "algebra_sign"
  | "graph_reading";

export type DeliveryMode = "live_45" | "micro_weekend" | "async_hint";

export interface AsyncHintCard {
  hint1: string;
  hint2: string;
  solution: string;
  tutor_name: string;
  created_at: string;
}

export interface QuestionItem {
  id: number;
  student_code: string; // Anonymized participant code (e.g. STD-01). No real names stored.
  grade: string;
  topic: TopicKey;
  difficulty: DifficultyLevel;
  stuck_category: StuckCategory;
  delivery_mode?: DeliveryMode;
  async_hint_card?: AsyncHintCard | null;
  title: string;
  stuck_point: string;
  image_data: string;
  status: QuestionStatus;
  assigned_tutor: string | null;
  session_link: string | null;
  created_at: string;
}

export interface WalletTransaction {
  id: number;
  tutor_name: string;
  session_title: string;
  topic: TopicKey;
  student_count: number;
  sponsor_name: string;
  sponsor_category: "foundation" | "publisher" | "stationery";
  duration_mins: number;
  amount_try: number;
  points: number;
  created_at: string;
}

export interface ParentalConsent {
  id: number;
  consent_code: string; // Anonymized verification ID (e.g. CNS-2026-001)
  student_code: string; // Anonymized student ID (e.g. STD-01)
  grade: string;
  guardian_verified_hash: string; // One-way masked token; zero plaintext parent PII
  accepted_safety_rules: boolean;
  accepted_small_group: boolean;
  accepted_privacy: boolean;
  signed_at: string;
}

export interface AssessmentSubmission {
  id: number;
  consent_id: number | null;
  student_code: string; // Anonymized student ID (e.g. STD-01)
  grade: string;
  test_type: "pretest" | "posttest";
  total_score: number;
  total_questions: number;
  functions_score: number;
  polynomials_score: number;
  quadratics_score: number;
  answers_json: string;
  submitted_at: string;
}

export interface AttendanceRecord {
  student_code: string;
  grade: string;
  week5_attended: boolean;
  week6_attended: boolean;
  week7_attended: boolean;
}

export interface SatisfactionResponse {
  id: number;
  respondent_role: "student" | "tutor";
  participant_code: string;
  confidence_rating: number; // 1-5
  clarity_rating: number; // 1-5
  whiteboard_rating: number; // 1-5
  overall_rating: number; // 1-5
  sus_score: number; // 0-100
  feedback_note: string;
  submitted_at: string;
}

export interface SurveyTopic {
  id: number;
  topic_key: string;
  label_tr: string;
  label_en: string;
  difficulty_votes: number;
  total_respondents: number;
  priority_rank: number;
  is_pilot_focus: number;
}

export interface QuestionBoardRecord {
  question_id: number;
  snapshot_json: unknown;
  chat_json: unknown[];
  updated_at: string;
}

export interface DatabaseState {
  version: number;
  questions: QuestionItem[];
  question_boards: Record<string, QuestionBoardRecord>;
  wallet_transactions: WalletTransaction[];
  parental_consents: ParentalConsent[];
  assessments: AssessmentSubmission[];
  attendance: AttendanceRecord[];
  satisfaction: SatisfactionResponse[];
  survey_topics: SurveyTopic[];
}
