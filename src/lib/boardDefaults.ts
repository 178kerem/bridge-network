import type { BoardSnapshot, LiveChatMessage } from "@/lib/liveSync";
import type { QuestionItem } from "@/types";

/**
 * Generates an independent, topic-tailored starter whiteboard for each question.
 * Newly uploaded questions always start with a completely clean board.
 */
export function createDefaultBoardForQuestion(
  question?: QuestionItem | null
): BoardSnapshot {
  if (!question) {
    return {
      gridType: "cartesian",
      strokes: [],
      curves: [],
      equations: [],
    };
  }

  // Tailored starter boards for the 6 seeded demo questions
  if (question.id === 1) {
    return {
      gridType: "square",
      strokes: [],
      curves: [],
      equations: [
        { id: 101, latex: "P(x) = (x-2)(x+1)Q(x) + ax + b", x: 24, y: 20 },
        { id: 102, latex: "P(2) = 5, \\quad P(-1) = -4", x: 24, y: 74 },
      ],
    };
  }
  if (question.id === 2) {
    return {
      gridType: "cartesian",
      strokes: [],
      curves: [{ id: 201, a: 0, b: 2, c: 3, color: "#1d4ed8", label: "y = 2x + 3" }],
      equations: [
        { id: 202, latex: "f(2x - 1) = 4x + 5 \\implies f^{-1}(9) = ?", x: 24, y: 20 },
      ],
    };
  }
  if (question.id === 3) {
    return {
      gridType: "square",
      strokes: [],
      curves: [],
      equations: [
        { id: 301, latex: "x^2 - (m^2 - 9)x + (m - 5) = 0", x: 24, y: 20 },
        { id: 302, latex: "x_1 + x_2 = 0 \\;\\land\\; \\frac{c}{a} < 0", x: 24, y: 74 },
      ],
    };
  }
  if (question.id === 4) {
    return {
      gridType: "cartesian",
      strokes: [],
      curves: [],
      equations: [
        { id: 401, latex: "f: [-3, 4) \\to [-2, 5]", x: 24, y: 20 },
      ],
    };
  }
  if (question.id === 5) {
    return {
      gridType: "square",
      strokes: [],
      curves: [],
      equations: [
        { id: 501, latex: "P(x) = (x - 1)(x - 2)(x - 3) + 4", x: 24, y: 20 },
      ],
    };
  }
  if (question.id === 6) {
    return {
      gridType: "cartesian",
      strokes: [],
      curves: [
        { id: 601, a: 1, b: -4, c: 5, color: "#0f766e", label: "y = x² - 4x + 5" },
      ],
      equations: [
        { id: 602, latex: "f(x) = 2x^2 - 8x + k + 3, \\quad T(r, k_{min})", x: 24, y: 20 },
      ],
    };
  }

  // Every user-uploaded question starts with a fresh, clean topic-appropriate grid
  const gridType =
    question.topic === "functions" || question.topic === "quadratics"
      ? "cartesian"
      : "square";

  return {
    gridType,
    strokes: [],
    curves: [],
    equations: [],
  };
}

export function createDefaultChatForQuestion(
  question?: QuestionItem | null
): LiveChatMessage[] {
  const titleText = question
    ? `Soru #${question.id} (${question.student_code}) tahtası hazır! Önce "${question.stuck_point.slice(0, 72)}" noktasından ilk ipucuyla başlayalım.`
    : "Hoş geldiniz! Önce soruda nerede takıldığını inceleyip ilk ipucuyla başlayalım.";

  return [
    {
      id: `sys-${question?.id ?? 0}`,
      senderCode: "Mentor",
      senderRole: "tutor",
      text: titleText,
      isHint: true,
      timestamp: "19:00",
    },
  ];
}
