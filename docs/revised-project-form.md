# GLB300 – REVISED PROJECT FORM (Feedback-Addressed Final Edition)

## 1. Project Title and Team Information
- **Project Title:** Köprü Ağı ("Bridge Network"): A Free, Anonymized Live Mathematics Question-Solving and Hint-First Peer-Tutoring Web Platform
- **Course & Section:** GLB300 – Section 7 (Group 1)

| Team Member Name | Student Number | Discipline / Department |
| :--- | :--- | :--- |
| Azra Helvacı | 2212011068 | Architecture |
| Kerem Anıl Kol | 2111051014 | Computer Engineering |
| Merve Yılmaz | 2212011010 | Architecture |
| Ayça Gökmen | 2314011012 | Molecular Biology and Genetics |
| Şerife Sude Avanoğlu | 2314011049 | Molecular Biology and Genetics |

---

## 2. Assigned SDG
- **Assigned Goal:** Sustainable Development Goal 4 (Quality Education)
- **Primary Target — SDG 4.1:** Ensure that every child has access to free, equitable, and quality primary and secondary education leading to meaningful learning outcomes.
- **Secondary Target — SDG 4.4:** Substantially increase opportunities for youth and adults to develop relevant technical, communication, and teaching skills.

---

## 3. Problem Statement
In Türkiye, access to quality supplementary mathematics education and university entrance exam (YKS) preparation is heavily influenced by household income, which severely contributes to growing educational and socioeconomic inequality. According to the OECD PISA 2022 assessment, **40% of 15-year-old students in Türkiye are low performers in Mathematics** (scoring below Level 2 baseline proficiency), and socio-economically advantaged students outperform their disadvantaged peers by **82 score points**—equivalent to more than two full years of schooling (OECD, 2023; MEB, 2023). Furthermore, the Education Reform Initiative (ERG, 2023) reported that rising inflation has made private tutoring (*özel ders*), commercial prep courses (*dershane*), and paid digital tutoring subscriptions financially inaccessible for low-income families.

Currently, high school students (Grades 9–12) face two inadequate alternatives:
1. **Paid Question-Solving Apps (e.g., Kunduz):** Require recurring paid subscriptions, excluding economically disadvantaged students.
2. **Passive Homework Sharing Apps (e.g., Eodev):** Rely on static text/photo answers without live conceptual scaffolding, diagnostic feedback, or visual graph interaction.

---

## 4. Target Group and Privacy-First Stakeholders
- **Direct Beneficiaries (Strictly Anonymized):**
  1. **Disadvantaged High School Students (Grades 9–12, Pilot Cohort: 12–15 students):** Participate exclusively via anonymous codes (`STD-01`–`STD-15`)—no real student or parent names are ever displayed publicly.
  2. **University Student Peer Tutors (Pilot Cohort: 5 undergraduates):** Develop teaching, diagnostic communication, and leadership skills aligned with SDG 4.4.
- **Outreach & Sustainability Stakeholders:** University social responsibility clubs, open online YKS solidarity groups, and (for post-pilot Phase 2 scaling) verified educational foundations and publishers.

---

## 5. Solution Design & Originality
Rather than generic volunteer tutoring, **Köprü Ağı** introduces four concrete technical and pedagogical differentiators built into a live, deployed web platform:
1. **Diagnostic "Hint-First" Question Hub:** Students upload unsolved math photos and tag *why* they got stuck (*Concept Gap, Formula Choice, Algebra/Sign Error, Graph Reading*) so tutors begin with targeted hints instead of revealing final answers.
2. **100% Ad-Free Live Math Whiteboard with Built-in Curve Plotter:** Features Cartesian coordinate grids, live quadratic/linear function curve plotting (`y = ax² + bx + c` with automatic vertex display), KaTeX LaTeX equation overlays, and downloadable PNG study notes.
3. **Zero-PII Child Safety Architecture:** No student or guardian names or contact details are exposed publicly; parental approval is recorded via one-way masked verification hashes (`CNS-2026-XXX` + `STD-XX`).
4. **Realistic Two-Phase Scope:**
   - **Phase 1 (8-Week Pilot Core):** 100% volunteer-run live sessions (1 tutor : 2–3 students, 45 min/week), Hint-First YKS learning sheets, Pre/Post-Tests, attendance tracking, and SUS usability testing.
   - **Phase 2 (Post-Pilot Sustainability Prototype):** An interactive foundation/publisher micro-incentive wallet modeled transparently for long-term post-pilot sustainability without overpromising live payouts during the 8-week course.

### Visual System & User-Flow Diagram
```mermaid
flowchart LR
    A["1. Safe Onboarding\n(Anon STD-XX + Masked Consent\n+ 15-Q Pre-Test)"] --> B["2. Diagnostic Hub\n(Photo + Topic +\nStuck-Point Tag)"]
    B --> C["3. Live Hint-First Room\n(Ad-Free Grid + Curve Plotter\n+ LaTeX + 1:2-3 Group)"]
    C --> D["4. Week 8 Impact\n(Post-Test +15pp Target\nAttendance >=75% + SUS)"]
    D -. "Phase 2 Post-Pilot Scale" .-> E["5. Sustainability Model\n(Foundation & Ethical\nPublisher Micro-Grants)"]
```

---

## 6. Interdisciplinary Contributions (Grounded & Balanced)
- **Architecture — Azra Helvacı:** Leads needs analysis, information hierarchy, and low-cognitive-load learning environment layout across the student dashboard and assessment flows.
- **Architecture — Merve Yılmaz:** Leads visual ergonomics, spatial visualization standards for mathematical graphs/coordinate grids on the live whiteboard, and clean typography/diagrams on Hint-First learning sheets.
- **Computer Engineering — Kerem Anıl Kol:** Builds the full-stack/static web platform architecture, interactive Cartesian whiteboard & curve plotter, Zero-PII anonymized data layer, Low-Fi/Hi-Fi toggle, and live GitHub Pages deployment.
- **Molecular Biology and Genetics — Ayça Gökmen:** Applies experimental design to construct the paired 15-question Pre-Test/Post-Test protocol, tiered YKS practice sets, and Week 8 statistical impact analysis.
- **Molecular Biology and Genetics — Şerife Sude Avanoğlu:** Applies scientific data literacy to PISA/ERG metrics and Week 2 survey validation, reviews Hint-First mathematical accuracy, and leads Child Safety & anonymized parental consent rules.

---

## 7. Implementation Plan (8-Week Schedule)
| Week | Phase | Core Activities | Responsible | Tools / Outputs |
| :--- | :--- | :--- | :--- | :--- |
| **Week 1** | Outreach & Needs Survey | Publish Math Needs Survey via university clubs & YKS groups | Azra, Merve, Sude | Google Forms, Club Channels |
| **Week 2** | Pedagogy & Safety | Draft Child Safety rules, Hint-First guide, initial Polynomials & Functions sheets | Ayça, Sude, Merve | MEB OGM Pool, Learning Sheets |
| **Week 3** | Wireframing & v1 Hub | Build Low-Fi Wireframe mode, Live Whiteboard, Diagnostic Question Hub | Kerem, Azra, Merve | Web App (Low-Fi Mode), Notion CSV |
| **Week 4** | Onboarding & Pre-Test | Train 5 tutors; collect anonymized parental consent codes & Week 4 Pre-Test | All Members | Anonymized Consent Gate, Pre-Test |
| **Week 5** | Live Pilot 1 (Functions) | Run small-group live sessions (Topic #1) + refine Hi-Fi UI | All Members | Live Whiteboard + Curve Plotter |
| **Week 6** | Live Pilot 2 (Polynomials) | Run live sessions (Topic #2) + ergonomic UI review | All Members | Hint-First Sheets, Question Pool |
| **Week 7** | Live Pilot 3 & SUS Testing | Run live sessions (Topic #3) + administer SUS usability surveys | All Members | Live Web App, SUS Form |
| **Week 8** | Post-Test & Impact Analysis | Administer Post-Test, verify attendance & satisfaction, export CSV stats | Sude, Ayça, All | Impact Dashboard, CSV/Excel |

---

## 8. Expected Impact and Measurement
1. **Academic Learning Improvement (Quantitative):** Paired 15-question Pre-Test vs. Post-Test across anonymized `STD-XX` participants. **Target: ≥ +15 percentage-point average gain.**
2. **Student Participation and Retention (Quantitative):** Weekly attendance tracked across Weeks 5–7. **Target: ≥ 75% attendance rate.**
3. **Learning Experience & Usability (Qualitative/Quantitative):** Post-pilot satisfaction survey + SUS score. **Target: ≥ 4.0 / 5.0 average satisfaction rating.**

---

## 9. Risks and Mitigation
| Risk | Likelihood / Impact | Concrete Mitigation Strategy |
| :--- | :--- | :--- |
| Reaching disadvantaged students without school bureaucracy | Medium / High | Partner directly with university volunteering clubs, peer referrals, and open YKS solidarity groups. |
| Tutors passively giving away answers | Medium / High | Enforce the 4-step Hint-First checklist and stuck-point diagnostic tags inside every live session. |
| Child safety, privacy & minor PII exposure | Low / High | Enforce Zero-PII anonymity (`STD-XX` codes only, masked consent hashes), small groups (1:2–3), and zero contact sharing. |
| 8-week feasibility overload (live payouts) | Medium / Medium | Run the 8-week pilot 100% on volunteer effort while presenting the sponsor reward wallet transparently as a Phase 2 sustainability prototype. |

---

## 10. References
- Education Reform Initiative [ERG]. (2023). *Eğitim İzleme Raporu 2023: Eğitime Erişim ve Eşitsizlikler*. Sabancı University. https://www.egitimreformugirisimi.org
- Ministry of National Education [MEB]. (2023). *PISA 2022 Türkiye Ön Raporu*. T.C. Millî Eğitim Bakanlığı.
- OECD. (2023). *PISA 2022 Results (Volume I): The State of Learning and Equity in Education*. OECD Publishing, Paris. https://doi.org/10.1787/53f23881-en
- United Nations. (2015). *Transforming our world: The 2030 Agenda for Sustainable Development (SDG 4: Quality Education)*. https://sdgs.un.org/goals/goal4
