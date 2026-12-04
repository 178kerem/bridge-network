"use client";

import React, { useMemo } from "react";
import katex from "katex";

interface MathTextProps {
  text: string;
  className?: string;
}

/**
 * Renders plain prose mixed with inline ($...$) and display ($$...$$) LaTeX expressions using KaTeX.
 */
export function MathText({ text, className }: MathTextProps) {
  const html = useMemo(() => {
    const escapeHtml = (input: string) =>
      input
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");

    const tokens: string[] = [];
    const regex = /(\$\$[\s\S]+?\$\$|\$[^$\n]+?\$)/g;
    let lastIndex = 0;
    let match: RegExpExecArray | null;

    while ((match = regex.exec(text)) !== null) {
      if (match.index > lastIndex) {
        tokens.push(escapeHtml(text.slice(lastIndex, match.index)));
      }
      const raw = match[0];
      const isDisplay = raw.startsWith("$$");
      const expr = isDisplay ? raw.slice(2, -2).trim() : raw.slice(1, -1).trim();
      try {
        tokens.push(
          katex.renderToString(expr, {
            displayMode: isDisplay,
            throwOnError: false,
            strict: false,
          })
        );
      } catch {
        tokens.push(escapeHtml(raw));
      }
      lastIndex = regex.lastIndex;
    }

    if (lastIndex < text.length) {
      tokens.push(escapeHtml(text.slice(lastIndex)));
    }

    return tokens.join("").replace(/\n/g, "<br/>");
  }, [text]);

  return (
    <span
      className={className}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
