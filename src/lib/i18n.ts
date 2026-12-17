import type {
  DeliveryMode,
  DifficultyLevel,
  Language,
  QuestionStatus,
  StuckCategory,
  TopicKey,
} from "@/types";

export const TOPIC_LABELS: Record<TopicKey, Record<Language, string>> = {
  functions: { tr: "Fonksiyonlar", en: "Functions" },
  polynomials: { tr: "Polinomlar", en: "Polynomials" },
  quadratics: { tr: "İkinci Dereceden Denklemler", en: "Quadratic Equations" },
  other: { tr: "Diğer YKS Matematik", en: "Other YKS Math" },
};

export const DIFFICULTY_LABELS: Record<DifficultyLevel, Record<Language, string>> = {
  foundation: { tr: "Temel Düzey", en: "Foundation" },
  intermediate: { tr: "Orta Düzey", en: "Intermediate" },
  yks_advanced: { tr: "YKS İleri Düzey", en: "YKS Advanced" },
};

export const STATUS_LABELS: Record<QuestionStatus, Record<Language, string>> = {
  queue: { tr: "Bekliyor", en: "Queue" },
  matched: { tr: "Mentor Atandı", en: "Matched" },
  in_session: { tr: "Canlı Oturumda", en: "In Live Session" },
  solved: { tr: "Çözüldü", en: "Solved" },
};

export const STUCK_CATEGORY_LABELS: Record<StuckCategory, Record<Language, string>> = {
  concept_gap: { tr: "Kavram Eksikliği", en: "Concept Gap" },
  formula_choice: { tr: "Formül / Yöntem Seçimi", en: "Formula / Strategy Choice" },
  algebra_sign: { tr: "İşlem / İşaret Hatası", en: "Algebra / Sign Error" },
  graph_reading: { tr: "Grafik / Görsel Yorumlama", en: "Graph / Visual Reading" },
};

export const DELIVERY_MODE_LABELS: Record<DeliveryMode, Record<Language, string>> = {
  live_45: { tr: "Canlı Grup (45 dk)", en: "Live Group (45m)" },
  micro_weekend: { tr: "Hafta Sonu Mikro-Slot (20–30 dk)", en: "Weekend Micro-Slot (20–30m)" },
  async_hint: { tr: "Asenkron Hint-First Kartı (Aynı Gün)", en: "Same-Day Async Hint Card" },
};

export const NAV_LABELS: Record<
  Language,
  {
    brand: string;
    subtitle: string;
    overview: string;
    studentDashboard: string;
    liveRoom: string;
    tutorHub: string;
    materials: string;
    guide: string;
    analytics: string;
    assessment: string;
    wireframeOn: string;
    wireframeOff: string;
  }
> = {
  tr: {
    brand: "Köprü Ağı",
    subtitle: "Ücretsiz Canlı YKS Matematik",
    overview: "Genel Bakış",
    studentDashboard: "Öğrenci Paneli",
    liveRoom: "Canlı Oda",
    tutorHub: "Mentor & Model",
    materials: "PDF Föyler",
    guide: "Quick-Start",
    analytics: "Anket & Etki",
    assessment: "İzin, Test & SUS",
    wireframeOn: "Low-Fi",
    wireframeOff: "Hi-Fi",
  },
  en: {
    brand: "Bridge Network",
    subtitle: "Free Live YKS Math Tutoring",
    overview: "Overview",
    studentDashboard: "Student Hub",
    liveRoom: "Live Room",
    tutorHub: "Tutor & Model",
    materials: "PDF Sheets",
    guide: "Quick-Start",
    analytics: "Survey & Impact",
    assessment: "Tests & SUS",
    wireframeOn: "Low-Fi",
    wireframeOff: "Hi-Fi",
  },
};

export function t(lang: Language, trText: string, enText: string): string {
  return lang === "tr" ? trText : enText;
}
