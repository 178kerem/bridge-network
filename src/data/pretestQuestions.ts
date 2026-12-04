export interface PretestQuestion {
  id: number;
  topic: "functions" | "polynomials" | "quadratics";
  promptTr: string;
  promptEn: string;
  options: Array<{ key: "A" | "B" | "C" | "D" | "E"; text: string }>;
  correctKey: "A" | "B" | "C" | "D" | "E";
}

export const PRETEST_QUESTIONS: PretestQuestion[] = [
  // ================= FUNCTIONS (1–5) =================
  {
    id: 1,
    topic: "functions",
    promptTr: "$f(x) = 3x - 4$ fonksiyonu için $f(5)$ değeri kaçtır?",
    promptEn: "For the function $f(x) = 3x - 4$, what is the value of $f(5)$?",
    options: [
      { key: "A", text: "$7$" },
      { key: "B", text: "$9$" },
      { key: "C", text: "$11$" },
      { key: "D", text: "$15$" },
      { key: "E", text: "$19$" },
    ],
    correctKey: "C",
  },
  {
    id: 2,
    topic: "functions",
    promptTr: "$f(2x + 1) = 6x - 2$ olduğuna göre $f(7)$ değeri kaçtır?",
    promptEn: "Given $f(2x + 1) = 6x - 2$, find $f(7)$.",
    options: [
      { key: "A", text: "$10$" },
      { key: "B", text: "$12$" },
      { key: "C", text: "$14$" },
      { key: "D", text: "$16$" },
      { key: "E", text: "$20$" },
    ],
    correctKey: "D",
  },
  {
    id: 3,
    topic: "functions",
    promptTr: "$f(x) = 2x + 3$ ve $g(x) = x - 5$ ise $(f \\circ g)(4)$ kaçtır?",
    promptEn: "If $f(x) = 2x + 3$ and $g(x) = x - 5$, evaluate $(f \\circ g)(4)$.",
    options: [
      { key: "A", text: "$-1$" },
      { key: "B", text: "$1$" },
      { key: "C", text: "$3$" },
      { key: "D", text: "$6$" },
      { key: "E", text: "$11$" },
    ],
    correctKey: "B",
  },
  {
    id: 4,
    topic: "functions",
    promptTr: "Bire bir ve örten $f(x) = \\frac{x + 5}{3}$ fonksiyonu için $f^{-1}(4)$ kaçtır?",
    promptEn: "For the bijective function $f(x) = \\frac{x + 5}{3}$, find $f^{-1}(4)$.",
    options: [
      { key: "A", text: "$3$" },
      { key: "B", text: "$5$" },
      { key: "C", text: "$7$" },
      { key: "D", text: "$9$" },
      { key: "E", text: "$12$" },
    ],
    correctKey: "C",
  },
  {
    id: 5,
    topic: "functions",
    promptTr: "$f(x) = \\frac{2x - 1}{x - 4}$ fonksiyonunun en geniş reel tanım kümesi hangisidir?",
    promptEn: "What is the largest real domain of $f(x) = \\frac{2x - 1}{x - 4}$?",
    options: [
      { key: "A", text: "$\\mathbb{R}$" },
      { key: "B", text: "$\\mathbb{R} \\setminus \\{4\\}$" },
      { key: "C", text: "$\\mathbb{R} \\setminus \\{-4\\}$" },
      { key: "D", text: "$\\mathbb{R} \\setminus \\{\\frac{1}{2}\\}$" },
      { key: "E", text: "$(4, \\infty)$" },
    ],
    correctKey: "B",
  },

  // ================= POLYNOMIALS (6–10) =================
  {
    id: 6,
    topic: "polynomials",
    promptTr: "$P(x) = x^3 - 2x^2 + 4x - 5$ polinomunun $(x - 2)$ ile bölümünden kalan kaçtır?",
    promptEn: "What is the remainder when $P(x) = x^3 - 2x^2 + 4x - 5$ is divided by $(x - 2)$?",
    options: [
      { key: "A", text: "$1$" },
      { key: "B", text: "$3$" },
      { key: "C", text: "$5$" },
      { key: "D", text: "$7$" },
      { key: "E", text: "$11$" },
    ],
    correctKey: "B",
  },
  {
    id: 7,
    topic: "polynomials",
    promptTr: "$P(x) = (x^2 - 3x + 1)^3$ polinomunun katsayılar toplamı kaçtır?",
    promptEn: "What is the sum of the coefficients of $P(x) = (x^2 - 3x + 1)^3$?",
    options: [
      { key: "A", text: "$-1$" },
      { key: "B", text: "$0$" },
      { key: "C", text: "$1$" },
      { key: "D", text: "$-8$" },
      { key: "E", text: "$8$" },
    ],
    correctKey: "A",
  },
  {
    id: 8,
    topic: "polynomials",
    promptTr: "$P(x - 1) = 2x^2 + 3x - 4$ olduğuna göre $P(x)$ polinomunun sabit terimi kaçtır?",
    promptEn: "Given $P(x - 1) = 2x^2 + 3x - 4$, find the constant term of $P(x)$.",
    options: [
      { key: "A", text: "$-4$" },
      { key: "B", text: "$-1$" },
      { key: "C", text: "$1$" },
      { key: "D", text: "$3$" },
      { key: "E", text: "$5$" },
    ],
    correctKey: "C",
  },
  {
    id: 9,
    topic: "polynomials",
    promptTr:
      "$P(x)$ polinomunun $(x - 1)$ ile bölümünden kalan $4$, $(x + 1)$ ile bölümünden kalan $2$'dir. $P(x)$'in $x^2 - 1$ ile bölümünden kalan polinom hangisidir?",
    promptEn:
      "$P(x)$ leaves remainder $4$ when divided by $(x - 1)$ and $2$ when divided by $(x + 1)$. Find the remainder when divided by $x^2 - 1$.",
    options: [
      { key: "A", text: "$x + 1$" },
      { key: "B", text: "$2x + 2$" },
      { key: "C", text: "$3x + 1$" },
      { key: "D", text: "$x + 3$" },
      { key: "E", text: "$x - 3$" },
    ],
    correctKey: "D",
  },
  {
    id: 10,
    topic: "polynomials",
    promptTr:
      "Baş katsayısı $1$ olan 2. dereceden $P(x)$ polinomu için $P(1) = P(3) = 2$ ise $P(5)$ kaçtır?",
    promptEn:
      "Let $P(x)$ be a monic quadratic polynomial with $P(1) = P(3) = 2$. Find $P(5)$.",
    options: [
      { key: "A", text: "$4$" },
      { key: "B", text: "$6$" },
      { key: "C", text: "$8$" },
      { key: "D", text: "$9$" },
      { key: "E", text: "$10$" },
    ],
    correctKey: "E",
  },

  // ================= QUADRATIC EQUATIONS (11–15) =================
  {
    id: 11,
    topic: "quadratics",
    promptTr: "$x^2 - 7x + 12 = 0$ denkleminin reel çözüm kümesi aşağıdakilerden hangisidir?",
    promptEn: "What is the real solution set of $x^2 - 7x + 12 = 0$?",
    options: [
      { key: "A", text: "$\\{-3, -4\\}$" },
      { key: "B", text: "$\\{2, 6\\}$" },
      { key: "C", text: "$\\{3, 4\\}$" },
      { key: "D", text: "$\\{1, 12\\}$" },
      { key: "E", text: "$\\{-3, 4\\}$" },
    ],
    correctKey: "C",
  },
  {
    id: 12,
    topic: "quadratics",
    promptTr: "$x^2 - 6x + k = 0$ denkleminin çakışık (eşit) iki reel kökü olduğuna göre $k$ kaçtır?",
    promptEn: "If $x^2 - 6x + k = 0$ has two equal (repeated) real roots, find $k$.",
    options: [
      { key: "A", text: "$3$" },
      { key: "B", text: "$6$" },
      { key: "C", text: "$8$" },
      { key: "D", text: "$9$" },
      { key: "E", text: "$12$" },
    ],
    correctKey: "D",
  },
  {
    id: 13,
    topic: "quadratics",
    promptTr:
      "$2x^2 - 8x + 5 = 0$ denkleminin kökleri $x_1$ ve $x_2$ ise $x_1 + x_2 + 2x_1 x_2$ değeri kaçtır?",
    promptEn:
      "If $x_1, x_2$ are the roots of $2x^2 - 8x + 5 = 0$, compute $x_1 + x_2 + 2x_1 x_2$.",
    options: [
      { key: "A", text: "$5$" },
      { key: "B", text: "$7$" },
      { key: "C", text: "$9$" },
      { key: "D", text: "$11$" },
      { key: "E", text: "$13$" },
    ],
    correctKey: "C",
  },
  {
    id: 14,
    topic: "quadratics",
    promptTr: "$f(x) = x^2 - 4x + 7$ parabolünün tepe noktası $T(r, k)$ aşağıdakilerden hangisidir?",
    promptEn: "What is the vertex $T(r, k)$ of the parabola $f(x) = x^2 - 4x + 7$?",
    options: [
      { key: "A", text: "$(2, 7)$" },
      { key: "B", text: "$(2, 3)$" },
      { key: "C", text: "$(-2, 3)$" },
      { key: "D", text: "$(4, 7)$" },
      { key: "E", text: "$(1, 4)$" },
    ],
    correctKey: "B",
  },
  {
    id: 15,
    topic: "quadratics",
    promptTr: "$x^2 - 5x + 3 = 0$ denkleminin kökleri $x_1$ ve $x_2$ ise $x_1^2 + x_2^2$ kaçtır?",
    promptEn: "If $x_1, x_2$ are the roots of $x^2 - 5x + 3 = 0$, evaluate $x_1^2 + x_2^2$.",
    options: [
      { key: "A", text: "$11$" },
      { key: "B", text: "$13$" },
      { key: "C", text: "$15$" },
      { key: "D", text: "$17$" },
      { key: "E", text: "$19$" },
    ],
    correctKey: "E",
  },
];
