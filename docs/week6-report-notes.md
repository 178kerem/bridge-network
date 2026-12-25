# GLB300 — Week 6 Implementation Report Reference (Measuring Impact)

- **Course & Section:** GLB300 – Section 7 (Group 1)
- **Project:** Köprü Ağı ("Bridge Network") — Free, Anonymized Live YKS Mathematics Peer-Tutoring Platform
- **Weekly Focus:** Measuring Impact (Initial Data, Fallback Plan & v1.6 Refinements)
- **Live Platform:** https://178kerem.github.io/bridge-network/

## 1. Planned vs. Completed (Week 6)
| Team Member | Planned Task for Week 6 | Status | Concrete Output / Evidence |
| :--- | :--- | :--- | :--- |
| **Kerem Anıl Kol** (Computer Engineering) | Add automatic Turkish `\text{}` wrapper to Whiteboard LaTeX input; export Zero-PII Week 6 CSV bundle (scores, attendance, SUS) | **Done** | Implemented `autoWrapTurkishLatex` in `src/lib/latexHelper.ts` (resolving `x = 2yazarsak` -> `x = 2 \text{ yazarsak}`), added Fallback Plan flexible slot & async Hint-First card workflow, and built unified Zero-PII CSV preview & download on `/analytics`. |
| **Azra Helvacı** (Architecture) | Gather v1.5 feedback (Focus Mode & Quick-Start) from 7+ cohort; prepare impact charts for Week 6 report & Project Fair poster | **Done** | Compiled qualitative v1.5 UX notes across `STD-01`–`STD-07` and structured Paired Pre→Mid/Post & Attendance charts for the Project Fair poster. |
| **Merve Yılmaz** (Architecture) | Evaluate Mobile Live Room & Functions/Parabola PDF sheets in Week 6 sessions; draft Project Fair poster layout | **Done** | Validated mobile 3-tab Live Room ergonomics and Functions/Parabola PDF diagrams; drafted the A1 Project Fair poster visual hierarchy. |
| **Ayça Gökmen** (MBG) | Facilitate Polynomials & Quadratic Equations sessions; administer Week 6 mid/early Post-Test and compute initial score gains | **Done** | Facilitated live & weekend micro-slot sessions; computed paired Pre-Test → Week 6 gains across the anonymized cohort (`STD-01`–`STD-07`). |
| **Şerife Sude Avanoğlu** (MBG) | Verify anonymized consents for new participants (`STD-07+`), compile Weeks 5–6 attendance, summarize SUS & qualitative feedback | **Done** | Verified masked consent codes (designed in line with KVKK principles), compiled Weeks 5–6 attendance rate (≥75% target), and summarized SUS/satisfaction scores. |

## 2. Explicit Fallback Plan (Addressing Week 5 Instructor Feedback)
To mitigate the risk of YKS mock-exam conflicts preventing us from reaching 12–15 high school participants within the semester window, we implemented a 3-pillar Fallback Plan directly inside the platform and pilot workflow:
1. **Flexible Weekend Micro-Sessions (20–30 min):** Added a `Weekend Micro-Slot (20–30m)` option in `/dashboard` for students whose weekday mock exams conflict with 45-minute sessions.
2. **Same-Day Asynchronous Hint-First Queue:** Students unable to attend live can tag `Same-Day Async Hint Card`; mentors publish a progressive Hint 1 → Hint 2 → Solution card directly from `/tutor` on the same day.
3. **100% Data Depth in Core Anonymized Cohort (7–10 Students):** If total cohort size remains between 7–10 students, we enforce 100% paired completeness (Masked Consent + Pre-Test + Mid/Post-Test + Attendance + SUS) across every core `STD-XX` participant to preserve statistical validity.

## 3. Initial Impact Metrics (Zero-PII — Designed in Line with KVKK Principles)
- **Academic Learning Improvement (Target: ≥ +15 pp):** Paired `STD-01`–`STD-07` comparison visible on `/analytics` and exportable via `kopru-agi-week6-zero-pii-impact.csv`.
- **Attendance & Retention (Target: ≥ 75%):** Interactive Weeks 5–6 roster on `/analytics` (update with exact real attendance counts before capturing screenshots).
- **Usability & Satisfaction (Target: ≥ 4.0 / 5.0):** Anonymized satisfaction rating, SUS usability score, and v1.5 qualitative comments displayed on `/analytics` and `/assessment`.

## 4. Week 7 Goals — Finalising Product & Project Fair Preparation (Due: Dec 25)
- **Kerem Anıl Kol:** Freeze final production build (`v2.0`) on GitHub Pages, verify live multi-device whiteboard/voice demo readiness for Project Fair booth, and export final anonymized CSV dataset.
- **Azra Helvacı:** Finalize high-resolution impact infographics and visual branding elements for the Project Fair poster and booth handout.
- **Merve Yılmaz:** Complete print-ready A1 Project Fair poster layout and prepare printed copies of the 1-Page Quick-Start Guide and Functions/Parabola Hint-First PDF sheets.
- **Ayça Gökmen:** Finalize paired Pre-Test vs. Post-Test statistical summary (mean gain, per-topic breakdown across Functions, Polynomials, Quadratics) for the final report and poster.
- **Şerife Sude Avanoğlu:** Compile final attendance, SUS usability summary, KVKK-aligned ethics verification log, and rehearse the team's Project Fair pitch.

## 5. AI Use Statement
AI tools (Google Gemini and Claude) were used to assist with code architecture refinement (such as the automatic Turkish LaTeX `\text{}` wrapper and Zero-PII CSV export), academic English editing, and report structuring. All pedagogical decisions, student outreach, live tutoring sessions, data verification, and final deliverables were independently executed and critically verified by the five team members.

## 6. Revisions Addressing Week 6 Instructor Feedback (Evidence & Interpretation Clarification)
1. **Attendance Log Correction (Figure 2 — Week 7 Entries):**
   - **Explanation:** In our initial Week 6 screenshot (submitted 18 December), the `W7` column mistakenly showed checkmarks for 6 students. Those entries did **not** represent completed Week 7 sessions; they were leftover placeholder values from the platform's initial UI seed data (`SEED_ATTENDANCE`) used while testing the interactive toggle grid.
   - **Correction Applied:** All `week7_attended` entries have been reset to `false` (`Pending / Planlandı`) in both `src/lib/seed.ts` and the live `/analytics` dashboard (with a non-destructive audit migration in `src/lib/store.ts`). The reported **86% attendance rate (12/14 sessions)** is computed strictly over the two completed pilot weeks (**Weeks 5 and 6**), and an explicit Attendance Audit Note is now displayed directly below the roster table.
2. **Item-Level Anonymized Satisfaction & SUS Responses (Figure 3):**
   - Replaced the summary-only display on `/analytics` with a full **Anonymized Item-Level Satisfaction & SUS Table** covering all 7 core students (`STD-01`–`STD-07`) and 1 tutor (`TUT-01`) across all four 1–5 Likert items (*Problem-Solving Confidence*, *Hint-First Clarity*, *Whiteboard Ergonomics*, *Overall Satisfaction*), composite SUS scores (`/100`), submission dates, and anonymized qualitative notes (Mean Overall: **4.75/5**, Mean SUS: **84.6/100**, Zero-PII — designed in line with KVKK principles).
   - Added a dedicated one-click **Item-Level SUS CSV Export** (`kopru-agi-sus-item-level-export.csv`) alongside the unified cohort CSV.
3. **Cautious Non-Causal Interpretation (+24.6 pp Preliminary Observation):**
   - Added a prominent **Methodological Limitation & Interpretation Box** directly beneath the Pre→Post chart on `/analytics` and updated the KPI captions on `/`: with **n = 7** paired students and **no comparison/control group**, the observed **+24.6 percentage-point** increase is explicitly framed as an **early preliminary observation** rather than causal proof of platform effectiveness. Confounding factors such as regular school classes, independent YKS mock-exam practice, testing familiarity, and volunteer self-selection are acknowledged directly.
