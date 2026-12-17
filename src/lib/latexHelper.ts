/**
 * Automatically wraps free-text Turkish (and prose) words typed inside LaTeX math
 * expressions in `\text{...}` with balanced spacing (`\;`) so expressions like
 * `x = 2 yazarsak P(2) = 5 bulunur` render cleanly instead of collapsing into
 * italicized variables (`x = 2yazarsak`).
 */

const MATH_IDENTIFIERS = new Set([
  "sin",
  "cos",
  "tan",
  "cot",
  "sec",
  "csc",
  "arcsin",
  "arccos",
  "arctan",
  "sinh",
  "cosh",
  "tanh",
  "log",
  "ln",
  "lim",
  "max",
  "min",
  "deg",
  "mod",
  "det",
  "exp",
  "gcd",
  "lcm",
  "inf",
  "sup",
  "arg",
  "dim",
  "ker",
  "dx",
  "dy",
  "dz",
  "dt",
  "ax",
  "bx",
  "cx",
  "xy",
  "xz",
  "yz",
  "ab",
  "ac",
  "bc",
  "fx",
  "gx",
  "px",
  "qx",
  "rx",
  "kx",
  "min",
  "max",
  "ebob",
  "ekok",
]);

const SHORT_PROSE_WORDS = new Set([
  "ve",
  "de",
  "da",
  "en",
  "bu",
  "ki",
  "ne",
  "az",
  "ek",
  "mi",
  "mı",
  "mu",
  "mü",
  "if",
  "or",
  "is",
  "in",
  "to",
  "of",
  "at",
  "by",
]);

const TURKISH_DIACRITIC_RE = /[çğıöşüÇĞİÖŞÜ]/;

function isProseWord(word: string): boolean {
  const lower = word.toLocaleLowerCase("tr-TR");
  if (MATH_IDENTIFIERS.has(lower)) return false;
  if (TURKISH_DIACRITIC_RE.test(word)) return true;
  if (SHORT_PROSE_WORDS.has(lower)) return true;
  // Standard 3+ letter words outside known math functions (e.g. yazarsak, ise, olur, kalan, for, let)
  if (word.length >= 3) return true;
  return false;
}

interface Segment {
  kind: "raw" | "word" | "space";
  value: string;
  isProse?: boolean;
}

/**
 * Tokenizes a LaTeX math string while keeping existing LaTeX commands
 * (`\frac`, `\text{...}`, `\mathbb{R}`, etc.) completely intact.
 */
function tokenizeLatex(input: string): Segment[] {
  const segments: Segment[] = [];
  let i = 0;
  const n = input.length;

  while (i < n) {
    const ch = input[i];

    // 1. Preserve LaTeX commands (and full argument blocks for text-like commands)
    if (ch === "\\") {
      const start = i;
      i += 1;
      if (i < n && /[a-zA-Z]/.test(input[i])) {
        while (i < n && /[a-zA-Z]/.test(input[i])) i += 1;
      } else if (i < n) {
        i += 1;
      }
      const cmd = input.slice(start, i);

      // Keep \text{...}, \mathrm{...}, \operatorname{...}, \textbf{...}, \mathbb{...}, \mathcal{...} intact
      if (
        /^\\(text|textbf|textit|textrm|mathrm|mathbf|mathbb|mathcal|operatorname|color)$/.test(
          cmd
        ) &&
        input[i] === "{"
      ) {
        let depth = 0;
        while (i < n) {
          if (input[i] === "{") depth += 1;
          else if (input[i] === "}") {
            depth -= 1;
            if (depth === 0) {
              i += 1;
              break;
            }
          }
          i += 1;
        }
      }

      segments.push({ kind: "raw", value: input.slice(start, i) });
      continue;
    }

    // 2. Preserve subscript/superscript braced groups like _{1,2} or ^{min}
    if ((ch === "_" || ch === "^") && input[i + 1] === "{") {
      const start = i;
      i += 1;
      let depth = 0;
      while (i < n) {
        if (input[i] === "{") depth += 1;
        else if (input[i] === "}") {
          depth -= 1;
          if (depth === 0) {
            i += 1;
            break;
          }
        }
        i += 1;
      }
      segments.push({ kind: "raw", value: input.slice(start, i) });
      continue;
    }

    // 3. Whitespace
    if (/\s/.test(ch)) {
      const start = i;
      while (i < n && /\s/.test(input[i])) i += 1;
      segments.push({ kind: "space", value: input.slice(start, i) });
      continue;
    }

    // 4. Letter runs (including Turkish alphabet)
    if (/[a-zA-ZçğıöşüÇĞİÖŞÜ]/.test(ch)) {
      const start = i;
      while (i < n && /[a-zA-ZçğıöşüÇĞİÖŞÜ']/.test(input[i])) i += 1;
      const word = input.slice(start, i);
      // Do not treat derivative apostrophes like f' or P'' as prose
      const baseWord = word.replace(/'/g, "");
      const prose = baseWord.length > 0 && isProseWord(baseWord);
      segments.push({ kind: "word", value: word, isProse: prose });
      continue;
    }

    // 5. Any other character (digits, operators, punctuation)
    segments.push({ kind: "raw", value: ch });
    i += 1;
  }

  return segments;
}

export function autoWrapTurkishLatex(expr: string): {
  formatted: string;
  autoWrapped: boolean;
} {
  if (!expr || !expr.trim()) {
    return { formatted: expr, autoWrapped: false };
  }

  const segments = tokenizeLatex(expr);
  let autoWrapped = false;
  let out = "";
  let idx = 0;

  while (idx < segments.length) {
    const seg = segments[idx];

    if (seg.kind === "word" && seg.isProse) {
      // Group consecutive prose words separated only by spaces into a single \text{...}
      const phraseParts: string[] = [seg.value];
      let j = idx + 1;
      while (j < segments.length) {
        if (
          segments[j].kind === "space" &&
          j + 1 < segments.length &&
          segments[j + 1].kind === "word" &&
          segments[j + 1].isProse
        ) {
          phraseParts.push(" ", segments[j + 1].value);
          j += 2;
        } else {
          break;
        }
      }

      const trimmedOut = out.trimEnd();
      const hasBefore = trimmedOut.length > 0;
      const nextSeg = segments[j];
      const hasAfter =
        nextSeg !== undefined &&
        !(nextSeg.kind === "space" && j + 1 >= segments.length);

      // Avoid doubling \; if already present
      const needLeadingSpace =
        hasBefore && !trimmedOut.endsWith("\\;") && !trimmedOut.endsWith("\\quad");
      const leading = needLeadingSpace ? "\\;" : "";
      const trailing = hasAfter ? "\\;" : "";

      out = trimmedOut + leading + `\\text{${phraseParts.join("")}}` + trailing;
      autoWrapped = true;
      idx = j;
      // Skip immediate single space after prose phrase since trailing \; handles spacing cleanly
      if (segments[idx]?.kind === "space") {
        idx += 1;
      }
      continue;
    }

    out += seg.value;
    idx += 1;
  }

  return { formatted: out, autoWrapped };
}
