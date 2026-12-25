import type {
  DatabaseState,
  SurveyTopic,
} from "@/types";

export function createMathQuestionSvg(
  header: string,
  formula: string,
  subtext: string
): string {
  const esc = (s: string) =>
    s
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360" viewBox="0 0 640 360">
  <defs>
    <pattern id="grid" width="24" height="24" patternUnits="userSpaceOnUse">
      <path d="M 24 0 L 0 0 0 24" fill="none" stroke="#e2e8f0" stroke-width="1"/>
    </pattern>
  </defs>
  <rect width="640" height="360" fill="#f8fafc"/>
  <rect width="640" height="360" fill="url(#grid)"/>
  <rect x="24" y="24" width="592" height="312" rx="12" fill="#ffffff" fill-opacity="0.94" stroke="#cbd5e1" stroke-width="2"/>
  <rect x="44" y="44" width="210" height="28" rx="6" fill="#0f766e" fill-opacity="0.12"/>
  <text x="56" y="63" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="13" font-weight="700" fill="#0f766e">${esc(header)}</text>
  <text x="44" y="138" font-family="Georgia, serif" font-size="23" font-weight="700" fill="#0f172a">${esc(formula)}</text>
  <text x="44" y="196" font-family="system-ui, -apple-system, sans-serif" font-size="15" fill="#334155">${esc(subtext)}</text>
  <line x1="44" y1="268" x2="596" y2="268" stroke="#e2e8f0" stroke-width="1.5" stroke-dasharray="6 4"/>
  <text x="44" y="302" font-family="ui-monospace, monospace" font-size="12" fill="#64748b">Kopru Agi • Anonymized Student Snapshot (PII Protected • KVKK)</text>
</svg>`;

  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

/**
 * Structural math topic catalog for the Needs Survey (starts at 0 votes; populated from DB).
 */
export const DEFAULT_SURVEY_TOPICS: SurveyTopic[] = [
  {
    id: 1,
    topic_key: "functions",
    label_tr: "Fonksiyonlar (Bileşke, Ters, Grafik)",
    label_en: "Functions (Composite, Inverse, Graphs)",
    difficulty_votes: 0,
    total_respondents: 0,
    priority_rank: 1,
    is_pilot_focus: 1,
  },
  {
    id: 2,
    topic_key: "polynomials",
    label_tr: "Polinomlar (Kalan Bulma, Çarpanlara Ayırma)",
    label_en: "Polynomials (Remainder Theorem, Factoring)",
    difficulty_votes: 0,
    total_respondents: 0,
    priority_rank: 2,
    is_pilot_focus: 1,
  },
  {
    id: 3,
    topic_key: "quadratics",
    label_tr: "İkinci Dereceden Denklemler & Parabol",
    label_en: "Quadratic Equations & Parabolas",
    difficulty_votes: 0,
    total_respondents: 0,
    priority_rank: 3,
    is_pilot_focus: 1,
  },
  {
    id: 4,
    topic_key: "trigonometry",
    label_tr: "Trigonometri",
    label_en: "Trigonometry",
    difficulty_votes: 0,
    total_respondents: 0,
    priority_rank: 4,
    is_pilot_focus: 0,
  },
  {
    id: 5,
    topic_key: "limits",
    label_tr: "Limit ve Süreklilik",
    label_en: "Limits & Continuity",
    difficulty_votes: 0,
    total_respondents: 0,
    priority_rank: 5,
    is_pilot_focus: 0,
  },
  {
    id: 6,
    topic_key: "probability",
    label_tr: "Permütasyon, Kombinasyon ve Olasılık",
    label_en: "Permutations, Combinations & Probability",
    difficulty_votes: 0,
    total_respondents: 0,
    priority_rank: 6,
    is_pilot_focus: 0,
  },
];

/**
 * Clean production state with ZERO fake/demo users, questions, tests, or responses.
 * All real records come strictly from the connected Supabase PostgreSQL database.
 */
export function createInitialDatabase(): DatabaseState {
  return {
    version: 6,
    accounts: [],
    live_sessions: [],
    notifications: [],
    mentor_invites: [],
    questions: [],
    question_boards: {},
    wallet_transactions: [],
    parental_consents: [],
    assessments: [],
    attendance: [],
    satisfaction: [],
    survey_topics: DEFAULT_SURVEY_TOPICS,
  };
}
