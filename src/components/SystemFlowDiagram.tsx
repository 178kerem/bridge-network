"use client";

import React from "react";
import { useAppContext } from "./AppProvider";
import { t } from "@/lib/i18n";

/**
 * Genuine vector System & User-Flow Diagram directly addressing GLB300 feedback
 * (replacing text-box tables with a real visual architecture diagram).
 */
export function SystemFlowDiagram() {
  const { lang } = useAppContext();

  return (
    <div className="wf-card rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="inline-block rounded bg-teal-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-teal-800 border border-teal-200">
            {t(lang, "Görsel Sistem & Kullanıcı Akış Diyagramı", "Visual System & User-Flow Diagram")}
          </span>
          <h2 className="mt-1 text-base font-bold text-slate-900">
            {t(
              lang,
              "Köprü Ağı Uçtan Uca Mimari: Anonim Katılım → Hint-First Canlı Çözüm → Etki Ölçümü",
              "Bridge Network End-to-End Flow: Anonymous Onboarding → Live Hint-First Room → Impact Evaluation"
            )}
          </h2>
        </div>
        <span className="rounded-lg bg-slate-100 px-2.5 py-1 font-mono text-[11px] font-semibold text-slate-700">
          Zero-PII • KVKK Anonymized
        </span>
      </div>

      <div className="overflow-x-auto">
        <svg
          viewBox="0 0 980 280"
          className="w-full min-w-[740px] rounded-xl border border-slate-200 bg-slate-50/70"
          role="img"
          aria-label="Bridge Network Visual System Flow Diagram"
        >
          <defs>
            <marker
              id="arrow"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="7"
              markerHeight="7"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#0f766e" />
            </marker>
            <marker
              id="arrowMuted"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#64748b" />
            </marker>
            <pattern id="diagGrid" width="20" height="20" patternUnits="userSpaceOnUse">
              <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#e2e8f0" strokeWidth="0.7" />
            </pattern>
          </defs>

          <rect width="980" height="280" fill="url(#diagGrid)" />

          {/* Phase 1 Container */}
          <rect
            x="16"
            y="14"
            width="726"
            height="196"
            rx="14"
            fill="#ffffff"
            fillOpacity="0.78"
            stroke="#0f766e"
            strokeWidth="1.5"
            strokeDasharray="6 4"
          />
          <text x="30" y="34" fontSize="11" fontWeight="700" fill="#0f766e" fontFamily="ui-monospace, monospace">
            PHASE 1 • 8-WEEK PILOT CORE (100% VOLUNTEER &amp; ANONYMOUS)
          </text>

          {/* Phase 2 Container */}
          <rect
            x="758"
            y="14"
            width="206"
            height="196"
            rx="14"
            fill="#fffbeb"
            fillOpacity="0.85"
            stroke="#d97706"
            strokeWidth="1.5"
            strokeDasharray="6 4"
          />
          <text x="772" y="34" fontSize="11" fontWeight="700" fill="#b45309" fontFamily="ui-monospace, monospace">
            PHASE 2 • POST-PILOT SCALE
          </text>

          {/* NODE 1: Anonymous Onboarding */}
          <g transform="translate(32, 54)">
            <rect width="154" height="132" rx="10" fill="#f0fdfa" stroke="#0f766e" strokeWidth="2" />
            <rect width="154" height="26" rx="10" fill="#0f766e" />
            <text x="77" y="17" textAnchor="middle" fontSize="11" fontWeight="700" fill="#ffffff">
              1. SAFE ONBOARDING
            </text>
            <text x="12" y="48" fontSize="11" fontWeight="700" fill="#0f172a">
              • Anon ID (STD-01)
            </text>
            <text x="12" y="68" fontSize="10.5" fill="#334155">
              • Masked Parent Code
            </text>
            <text x="12" y="86" fontSize="10.5" fill="#334155">
              • Zero PII Stored
            </text>
            <text x="12" y="106" fontSize="10.5" fontWeight="600" fill="#0f766e">
              • 15-Q Math Pre-Test
            </text>
          </g>

          {/* Arrow 1 -> 2 */}
          <line x1="186" y1="120" x2="214" y2="120" stroke="#0f766e" strokeWidth="2" markerEnd="url(#arrow)" />

          {/* NODE 2: Diagnostic Upload */}
          <g transform="translate(218, 54)">
            <rect width="158" height="132" rx="10" fill="#ffffff" stroke="#334155" strokeWidth="2" />
            <rect width="158" height="26" rx="10" fill="#1e293b" />
            <text x="79" y="17" textAnchor="middle" fontSize="11" fontWeight="700" fill="#ffffff">
              2. DIAGNOSTIC HUB
            </text>
            <text x="12" y="48" fontSize="11" fontWeight="700" fill="#0f172a">
              • Upload Question Img
            </text>
            <text x="12" y="68" fontSize="10.5" fill="#334155">
              • Tag Top-3 YKS Topic
            </text>
            <text x="12" y="86" fontSize="10.5" fill="#334155">
              • Pick Stuck Category
            </text>
            <text x="12" y="106" fontSize="10.5" fontWeight="600" fill="#b45309">
              → Tutor Kanban Board
            </text>
          </g>

          {/* Arrow 2 -> 3 */}
          <line x1="376" y1="120" x2="404" y2="120" stroke="#0f766e" strokeWidth="2" markerEnd="url(#arrow)" />

          {/* NODE 3: Live Ad-Free Whiteboard */}
          <g transform="translate(408, 54)">
            <rect width="166" height="132" rx="10" fill="#ecfdf5" stroke="#047857" strokeWidth="2" />
            <rect width="166" height="26" rx="10" fill="#047857" />
            <text x="83" y="17" textAnchor="middle" fontSize="11" fontWeight="700" fill="#ffffff">
              3. LIVE HINT-FIRST ROOM
            </text>
            <text x="12" y="48" fontSize="11" fontWeight="700" fill="#064e3b">
              • 100% Ad-Free Canvas
            </text>
            <text x="12" y="68" fontSize="10.5" fill="#065f46">
              • Cartesian Graph Plotter
            </text>
            <text x="12" y="86" fontSize="10.5" fill="#065f46">
              • LaTeX + 4-Step Hints
            </text>
            <text x="12" y="106" fontSize="10.5" fontWeight="600" fill="#047857">
              • 1 Tutor : 2–3 Students
            </text>
          </g>

          {/* Arrow 3 -> 4 */}
          <line x1="574" y1="120" x2="600" y2="120" stroke="#0f766e" strokeWidth="2" markerEnd="url(#arrow)" />

          {/* NODE 4: Impact Measurement */}
          <g transform="translate(604, 54)">
            <rect width="124" height="132" rx="10" fill="#ffffff" stroke="#0f766e" strokeWidth="2" />
            <rect width="124" height="26" rx="10" fill="#0f766e" />
            <text x="62" y="17" textAnchor="middle" fontSize="11" fontWeight="700" fill="#ffffff">
              4. WEEK 8 IMPACT
            </text>
            <text x="10" y="48" fontSize="10.5" fontWeight="700" fill="#0f172a">
              • Post-Test (+15pp)
            </text>
            <text x="10" y="68" fontSize="10.5" fill="#334155">
              • Attendance (≥75%)
            </text>
            <text x="10" y="86" fontSize="10.5" fill="#334155">
              • Satisfaction (≥4/5)
            </text>
            <text x="10" y="106" fontSize="10.5" fontWeight="600" fill="#0f766e">
              • SUS + CSV Export
            </text>
          </g>

          {/* Dashed Arrow to Phase 2 */}
          <line
            x1="728"
            y1="120"
            x2="770"
            y2="120"
            stroke="#d97706"
            strokeWidth="2"
            strokeDasharray="4 3"
            markerEnd="url(#arrowMuted)"
          />

          {/* NODE 5: Phase 2 Sustainability Prototype */}
          <g transform="translate(774, 54)">
            <rect width="174" height="132" rx="10" fill="#ffffff" stroke="#d97706" strokeWidth="2" />
            <rect width="174" height="26" rx="10" fill="#d97706" />
            <text x="87" y="17" textAnchor="middle" fontSize="11" fontWeight="700" fill="#ffffff">
              5. SUSTAINABILITY MODEL
            </text>
            <text x="12" y="48" fontSize="10.5" fontWeight="700" fill="#78350f">
              • Future Scale Prototype
            </text>
            <text x="12" y="68" fontSize="10.5" fill="#78350f">
              • Foundation Micro-Grants
            </text>
            <text x="12" y="86" fontSize="10.5" fill="#78350f">
              • Ethical Book Sponsors
            </text>
            <text x="12" y="106" fontSize="10.5" fontWeight="600" fill="#b45309">
              • Students Always Pay ₺0
            </text>
          </g>

          {/* Bottom Pedagojik Feedback Loop */}
          <path
            d="M 490 186 L 490 242 L 296 242 L 296 190"
            fill="none"
            stroke="#64748b"
            strokeWidth="1.5"
            strokeDasharray="5 3"
            markerEnd="url(#arrowMuted)"
          />
          <rect x="304" y="226" width="180" height="24" rx="12" fill="#f1f5f9" stroke="#cbd5e1" />
          <text x="394" y="242" textAnchor="middle" fontSize="10.5" fontWeight="600" fill="#334155">
            Hint-First Sheets + PNG Notes
          </text>
        </svg>
      </div>
    </div>
  );
}
