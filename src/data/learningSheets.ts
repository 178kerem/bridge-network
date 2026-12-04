export interface HintProblem {
  id: string;
  tier: "foundation" | "intermediate" | "yks_advanced";
  titleTr: string;
  titleEn: string;
  promptTr: string;
  promptEn: string;
  hint1Tr: string;
  hint1En: string;
  hint2Tr: string;
  hint2En: string;
  solutionTr: string;
  solutionEn: string;
}

export interface LearningSheet {
  id: "polynomials" | "functions" | "quadratics";
  priorityRank: number;
  titleTr: string;
  titleEn: string;
  subtitleTr: string;
  subtitleEn: string;
  keyFormulas: Array<{
    nameTr: string;
    nameEn: string;
    latex: string;
    noteTr: string;
    noteEn: string;
  }>;
  problems: HintProblem[];
}

export const LEARNING_SHEETS: LearningSheet[] = [
  {
    id: "functions",
    priorityRank: 1,
    titleTr: "Fonksiyonlar — Hint-First Çalışma Föyü",
    titleEn: "Functions — Hint-First Learning Sheet",
    subtitleTr:
      "Week 2 Anketi #1 Öncelikli Konu • Tanım/Görüntü Kümesi, Bileşke ve Ters Fonksiyon (MEB OGM & YKS Uyumlu)",
    subtitleEn:
      "Week 2 Survey #1 Priority Topic • Domain/Range, Composite & Inverse Functions (YKS Aligned)",
    keyFormulas: [
      {
        nameTr: "Bileşke Fonksiyon",
        nameEn: "Composite Function",
        latex: "$(f \\circ g)(x) = f(g(x))$",
        noteTr: "İçeriden dışarıya doğru değerlendirilir; değişme özelliği yoktur.",
        noteEn: "Evaluated inside-out; composition is generally not commutative.",
      },
      {
        nameTr: "Ters Fonksiyon Geçişi",
        nameEn: "Inverse Function Swap",
        latex: "$f(a) = b \\iff f^{-1}(b) = a$",
        noteTr: "Ters kuralı bulmadan da iç-dış yer değiştirerek hızlıca çözülür.",
        noteEn: "Swap input and output directly without computing the full inverse formula.",
      },
      {
        nameTr: "Doğrusal Fonksiyonun Tersi",
        nameEn: "Inverse of Linear Function",
        latex: "$f(x) = ax + b \\implies f^{-1}(x) = \\frac{x - b}{a}$",
        noteTr: "Bire bir ve örten doğrusal fonksiyonlar için ($a \\neq 0$).",
        noteEn: "Valid for bijective linear functions ($a \\neq 0$).",
      },
    ],
    problems: [
      {
        id: "fn-1",
        tier: "foundation",
        titleTr: "Soru 1 — Ters Fonksiyon Kuralı Almadan Değer Bulma",
        titleEn: "Problem 1 — Evaluating Inverse Without Inverting Explicitly",
        promptTr:
          "Bire bir ve örten $f: \\mathbb{R} \\to \\mathbb{R}$ fonksiyonu $f(2x - 1) = 4x + 5$ olarak veriliyor. Buna göre $f^{-1}(13)$ değeri kaçtır?",
        promptEn:
          "Given the bijective function $f: \\mathbb{R} \\to \\mathbb{R}$ defined by $f(2x - 1) = 4x + 5$, find $f^{-1}(13)$.",
        hint1Tr:
          "Ters fonksiyonun kuralını bulmak zorunda değilsin! $f(a) = b \\iff f^{-1}(b) = a$ özelliğini kullanarak sağ tarafı $13$'e eşitlemeyi dene.",
        hint1En:
          "You do not need to derive $f^{-1}(x)$. Use $f(a) = b \\iff f^{-1}(b) = a$ and set the output equal to $13$.",
        hint2Tr:
          "$4x + 5 = 13$ denkleminden $x$ değerini bul; ardından bulduğun $x$'i $f$'nin içindeki $(2x - 1)$ ifadesinde yerine yaz.",
        hint2En:
          "Solve $4x + 5 = 13$ for $x$, then substitute that $x$ into $(2x - 1)$ inside $f$.",
        solutionTr:
          "1. $f(2x - 1) = 4x + 5 \\implies f^{-1}(4x + 5) = 2x - 1$.\n2. $4x + 5 = 13 \\implies 4x = 8 \\implies x = 2$.\n3. $f^{-1}(13) = 2(2) - 1 = 3$ bulunur.",
        solutionEn:
          "1. Rewrite as $f^{-1}(4x + 5) = 2x - 1$.\n2. Set $4x + 5 = 13 \\implies 4x = 8 \\implies x = 2$.\n3. Substitute $x = 2$: $f^{-1}(13) = 2(2) - 1 = 3$.",
      },
      {
        id: "fn-2",
        tier: "yks_advanced",
        titleTr: "Soru 2 — YKS İleri Düzey Bileşke ve Ters Fonksiyon",
        titleEn: "Problem 2 — YKS Advanced Composition & Inverse",
        promptTr:
          "$f(x) = 3x - 2$ ve $(f \\circ g)(x) = 6x + 7$ olduğuna göre $(g^{-1} \\circ f)(4)$ değeri kaçtır?",
        promptEn:
          "Given $f(x) = 3x - 2$ and $(f \\circ g)(x) = 6x + 7$, evaluate $(g^{-1} \\circ f)(4)$.",
        hint1Tr:
          "Önce $(f \\circ g)(x) = f(g(x))$ açılımını yazarak $g(x)$ fonksiyonunu açık biçimde elde et.",
        hint1En:
          "Expand $(f \\circ g)(x) = f(g(x))$ first to solve for the explicit rule of $g(x)$.",
        hint2Tr:
          "$3g(x) - 2 = 6x + 7$ eşitliğinden $g(x) = 2x + 3$ bulursun. Şimdi önce $f(4)$'ü hesapla, sonra $g(k) = f(4)$ denklemini çöz.",
        hint2En:
          "From $3g(x) - 2 = 6x + 7$, you get $g(x) = 2x + 3$. Compute $f(4)$ first, then solve $g(k) = f(4)$.",
        solutionTr:
          "1. $f(g(x)) = 3g(x) - 2 = 6x + 7 \\implies 3g(x) = 6x + 9 \\implies g(x) = 2x + 3$.\n2. $f(4) = 3(4) - 2 = 10$.\n3. $(g^{-1} \\circ f)(4) = g^{-1}(10)$.\n4. $2x + 3 = 10 \\implies x = \\frac{7}{2}$ bulunur.",
        solutionEn:
          "1. $3g(x) - 2 = 6x + 7 \\implies g(x) = 2x + 3$.\n2. $f(4) = 3(4) - 2 = 10$.\n3. $(g^{-1} \\circ f)(4) = g^{-1}(10)$.\n4. Solve $2x + 3 = 10 \\implies x = \\frac{7}{2}$.",
      },
    ],
  },
  {
    id: "polynomials",
    priorityRank: 2,
    titleTr: "Polinomlar — Hint-First Çalışma Föyü",
    titleEn: "Polynomials — Hint-First Learning Sheet",
    subtitleTr:
      "Week 2 Anketi #2 Öncelikli Konu • Bölme Algoritması, Kalan Teoremi ve İleri Düzey Polinom Kurma",
    subtitleEn:
      "Week 2 Survey #2 Priority Topic • Division Algorithm, Remainder Theorem & High-Order Construction",
    keyFormulas: [
      {
        nameTr: "Bölme Özdeşliği",
        nameEn: "Division Identity",
        latex: "$P(x) = B(x) \\cdot Q(x) + K(x), \\quad \\deg(K) < \\deg(B)$",
        noteTr: "2. dereceden bir bölende kalan en fazla $ax + b$ biçimindedir.",
        noteEn: "Dividing by a quadratic leaves a remainder of degree at most 1 ($ax + b$).",
      },
      {
        nameTr: "Katsayılar Toplamı & Sabit Terim",
        nameEn: "Sum of Coefficients & Constant Term",
        latex: "$\\text{Katsayılar Top.} = P(1), \\quad \\text{Sabit Terim} = P(0)$",
        noteTr: "Değişken yerine doğrudan 1 veya 0 yazılır (polinomun içindeki ifadeye dikkat!).",
        noteEn: "Substitute $x=1$ for coefficient sum and $x=0$ for constant term.",
      },
      {
        nameTr: "Eşit Değerli Polinom Kurma",
        nameEn: "Equal-Value Polynomial Form",
        latex: "$P(x) = a(x - r_1)(x - r_2)(x - r_3) + c$",
        noteTr: "$P(r_1) = P(r_2) = P(r_3) = c$ verildiğinde en hızlı YKS yöntemi.",
        noteEn: "Fastest YKS construction when $P(r_1)=P(r_2)=P(r_3)=c$.",
      },
    ],
    problems: [
      {
        id: "poly-1",
        tier: "intermediate",
        titleTr: "Soru 1 — İkinci Dereceden Çarpana Bölümden Kalan",
        titleEn: "Problem 1 — Remainder Modulo a Quadratic Factor",
        promptTr:
          "Bir $P(x)$ polinomunun $(x - 2)$ ile bölümünden kalan $5$, $(x + 1)$ ile bölümünden kalan $-4$'tür. Buna göre $P(x)$'in $x^2 - x - 2$ ile bölümünden kalan polinomu bulunuz.",
        promptEn:
          "A polynomial $P(x)$ leaves remainder $5$ when divided by $(x - 2)$ and $-4$ when divided by $(x + 1)$. Find the remainder when $P(x)$ is divided by $x^2 - x - 2$.",
        hint1Tr:
          "Bölen olan $x^2 - x - 2$ ifadesini çarpanlarına ayır. Kalan polinomun derecesi bölenden küçük olacağı için kalanı $K(x) = ax + b$ şeklinde tanımla.",
        hint1En:
          "Factor the divisor $x^2 - x - 2$ first. Since divisor degree is 2, let the remainder be linear: $K(x) = ax + b$.",
        hint2Tr:
          "$P(x) = (x - 2)(x + 1)Q(x) + ax + b$ özdeşliğinde sırayla $x = 2$ ve $x = -1$ koyarak iki bilinmeyenli denklem sistemi oluştur.",
        hint2En:
          "Substitute $x = 2$ and $x = -1$ into $P(x) = (x - 2)(x + 1)Q(x) + ax + b$ to form a 2-variable linear system.",
        solutionTr:
          "1. $x^2 - x - 2 = (x - 2)(x + 1)$ ve $K(x) = ax + b$.\n2. $P(2) = 2a + b = 5$ ve $P(-1) = -a + b = -4$.\n3. İki denklemi taraf tarafa çıkaralım: $3a = 9 \\implies a = 3$.\n4. $2(3) + b = 5 \\implies b = -1$.\n5. Kalan polinom $K(x) = 3x - 1$ olur.",
        solutionEn:
          "1. Factor: $x^2 - x - 2 = (x - 2)(x + 1)$, remainder $K(x) = ax + b$.\n2. $2a + b = 5$ and $-a + b = -4$.\n3. Subtracting gives $3a = 9 \\implies a = 3$.\n4. Then $b = 5 - 6 = -1$.\n5. Remainder: $K(x) = 3x - 1$.",
      },
      {
        id: "poly-2",
        tier: "yks_advanced",
        titleTr: "Soru 2 — Zorlu YKS Polinom Kurma Sorusu (Week 2 Genişletilmiş)",
        titleEn: "Problem 2 — Challenging YKS Polynomial Construction (Week 2 Expanded)",
        promptTr:
          "Baş katsayısı $1$ olan 3. dereceden bir $P(x)$ polinomu için $P(1) = P(2) = P(3) = 4$ eşitliği sağlanmaktadır. Buna göre $P(x)$'in $(x - 5)$ ile bölümünden kalan kaçtır?",
        promptEn:
          "Let $P(x)$ be a monic cubic polynomial (leading coefficient $1$) satisfying $P(1) = P(2) = P(3) = 4$. Find the remainder when $P(x)$ is divided by $(x - 5)$.",
        hint1Tr:
          "Yardımcı bir $R(x) = P(x) - 4$ polinomu tanımladığını düşün. Bu yeni polinomun kökleri nelerdir?",
        hint1En:
          "Define an auxiliary polynomial $R(x) = P(x) - 4$. What are the roots of $R(x)$?",
        hint2Tr:
          "$R(1) = R(2) = R(3) = 0$ ve baş katsayı $1$ olduğundan $P(x) - 4 = 1 \\cdot (x - 1)(x - 2)(x - 3)$ yazılabilir. $(x - 5)$ ile bölümden kalan $P(5)$'tir.",
        hint2En:
          "Since $1, 2, 3$ are all roots of monic cubic $R(x)$, write $P(x) = (x-1)(x-2)(x-3) + 4$. Then evaluate $P(5)$.",
        solutionTr:
          "1. $P(1) = P(2) = P(3) = 4 \\implies P(x) - 4$ polinomu $(x - 1), (x - 2), (x - 3)$ ile tam bölünür.\n2. Baş katsayısı $1$ ve 3. dereceden olduğundan: $P(x) = (x - 1)(x - 2)(x - 3) + 4$.\n3. $(x - 5)$ ile bölümden kalan $P(5)$ değeridir.\n4. $P(5) = (5 - 1)(5 - 2)(5 - 3) + 4 = 4 \\cdot 3 \\cdot 2 + 4 = 28$.",
        solutionEn:
          "1. $P(x) - 4$ vanishes at $x = 1, 2, 3$.\n2. Being monic and degree 3: $P(x) = (x - 1)(x - 2)(x - 3) + 4$.\n3. Remainder modulo $(x - 5)$ equals $P(5)$.\n4. $P(5) = 4 \\cdot 3 \\cdot 2 + 4 = 28$.",
      },
    ],
  },
  {
    id: "quadratics",
    priorityRank: 3,
    titleTr: "İkinci Dereceden Denklemler — Hint-First Föyü",
    titleEn: "Quadratic Equations — Hint-First Sheet",
    subtitleTr:
      "Week 2 Anketi #3 Öncelikli Konu • Diskriminant, Vieta Kök İlişkileri ve Parabol Tepe Noktası",
    subtitleEn:
      "Week 2 Survey #3 Priority Topic • Discriminant, Vieta's Formulas & Parabola Vertex",
    keyFormulas: [
      {
        nameTr: "Diskriminant (Delta)",
        nameEn: "Discriminant",
        latex: "$\\Delta = b^2 - 4ac$",
        noteTr: "$\\Delta > 0$: 2 farklı reel kök, $\\Delta = 0$: çakışık kök, $\\Delta < 0$: reel kök yok.",
        noteEn: "$\\Delta > 0$: 2 distinct real roots, $\\Delta = 0$: double root, $\\Delta < 0$: no real roots.",
      },
      {
        nameTr: "Vieta Kökler Toplamı & Çarpımı",
        nameEn: "Vieta's Formulas",
        latex: "$x_1 + x_2 = -\\frac{b}{a}, \\quad x_1 \\cdot x_2 = \\frac{c}{a}$",
        noteTr: "Kökleri tek tek bulmadan simetrik ifadeleri hesaplamayı sağlar.",
        noteEn: "Evaluate symmetric root expressions without computing individual roots.",
      },
      {
        nameTr: "Simetrik Kök Şartı",
        nameEn: "Symmetric Real Roots Condition",
        latex: "$b = 0 \\quad \\text{ve} \\quad \\frac{c}{a} < 0$",
        noteTr: "Sadece $b = 0$ yetmez; reel kök olması için $a$ ve $c$ zıt işaretli olmalıdır!",
        noteEn: "$b = 0$ alone is insufficient; $a$ and $c$ must have opposite signs for real roots.",
      },
    ],
    problems: [
      {
        id: "quad-1",
        tier: "yks_advanced",
        titleTr: "Soru 1 — Simetrik İki Reel Kök Parametre Sorusu",
        titleEn: "Problem 1 — Parameter Determination for Symmetric Real Roots",
        promptTr:
          "$x^2 - (m^2 - 9)x + (m - 5) = 0$ denkleminin simetrik iki reel kökü olduğuna göre kökler çarpımı kaçtır? ($m < 0$ için ek kontrol yapınız.)",
        promptEn:
          "Given that $x^2 - (m^2 - 9)x + (m - 5) = 0$ has two symmetric real roots, find the possible values of the product of roots (and verify the real-root sign condition).",
        hint1Tr:
          "Simetrik iki kök ($x_1 = -x_2$) demek kökler toplamının $0$ olması demektir. $x$ teriminin katsayısını sıfıra eşitle.",
        hint1En:
          "Symmetric roots ($x_1 = -x_2$) require $x_1 + x_2 = 0$. Set the linear coefficient equal to $0$.",
        hint2Tr:
          "$m^2 - 9 = 0 \\implies m = 3$ veya $m = -3$ bulursun. Şimdi her iki değer için $c/a = m - 5 < 0$ şartını kontrol et!",
        hint2En:
          "You get $m = 3$ or $m = -3$. Check $c/a = m - 5 < 0$ for both values to ensure roots are real!",
        solutionTr:
          "1. Simetrik kök için $x_1 + x_2 = m^2 - 9 = 0 \\implies m \\in \\{-3, 3\\}$.\n2. Reel kök şartı: $x_1 \\cdot x_2 = m - 5 < 0$.\n   - $m = 3$ için $3 - 5 = -2 < 0$ (geçerli, kökler $\\pm\\sqrt{2}$).\n   - $m = -3$ için $-3 - 5 = -8 < 0$ (geçerli, kökler $\\pm 2\\sqrt{2}$).\n3. Ek koşul $m < 0$ verildiğinde $m = -3$ seçilir ve kökler çarpımı $-8$ olur.",
        solutionEn:
          "1. $x_1 + x_2 = m^2 - 9 = 0 \\implies m = \\pm 3$.\n2. Verify $c/a = m - 5 < 0$: both $m=3$ ($-2<0$) and $m=-3$ ($-8<0$) yield real roots.\n3. With the extra condition $m < 0$, $m = -3$ gives product of roots $-8$.",
      },
    ],
  },
];
