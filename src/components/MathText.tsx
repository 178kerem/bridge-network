"use client";

import React, { useMemo } from "react";
import katex from "katex";

interface MathTextProps {
  text: string;
  className?: string;
}

/**
 * Renders prose mixed with inline ($...$) and display ($$...$$) LaTeX expressions
 * with clean typographic spacing around formulas and structured multi-line steps.
 */
export function MathText({ text, className = "" }: MathTextProps) {
  const html = useMemo(() => {
    const escapeHtml = (input: string) =>
      input
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");

    const renderLine = (line: string): string => {
      const tokens: string[] = [];
      const regex = /(\$\$[\s\S]+?\$\$|\$[^$\n]+?\$)/g;
      let lastIndex = 0;
      let match: RegExpExecArray | null;

      while ((match = regex.exec(line)) !== null) {
        if (match.index > lastIndex) {
          tokens.push(escapeHtml(line.slice(lastIndex, match.index)));
        }

        const raw = match[0];
        const isDisplay = raw.startsWith("$$");
        // Normalize common tight operator/comma spacing inside LaTeX formulas
        const rawExpr = isDisplay
          ? raw.slice(2, -2).trim()
          : raw.slice(1, -1).trim();
        const normalizedExpr = rawExpr
          .replace(/\\implies/g, "\\;\\Longrightarrow\\;")
          .replace(/\\Rightarrow/g, "\\;\\Rightarrow\\;")
          .replace(/\\iff/g, "\\;\\Longleftrightarrow\\;");

        try {
          const rendered = katex.renderToString(normalizedExpr, {
            displayMode: isDisplay,
            throwOnError: false,
            strict: false,
          });
          tokens.push(rendered);
        } catch {
          tokens.push(escapeHtml(raw));
        }

        lastIndex = regex.lastIndex;
      }

      if (lastIndex < line.length) {
        tokens.push(escapeHtml(line.slice(lastIndex)));
      }

      return tokens.join("");
    };

    const lines = text.split("\n");
    if (lines.length === 1) {
      return renderLine(lines[0]);
    }
    return lines
      .map((line) => `<span class="math-step-line">${renderLine(line)}</span>`)
      .join("");
  }, [text]);

  return (
    <span
      className={`math-prose ${className}`.trim()}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
