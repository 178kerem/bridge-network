# Köprü Ağı ("Bridge Network")

**GLB300 – Section 7 (Group 1) • SDG 4 (4.1 & 4.4)**  
A 100% free, privacy-preserving (Zero-PII) live high school mathematics question-solving and **Hint-First** peer-tutoring web platform.

## Key Features
- **Zero-PII Anonymization (KVKK & Child Safety):** Student and guardian real names are never displayed publicly or stored in plaintext. All workflows use anonymous participant codes (`STD-01`, `STD-02`, ...) and one-way masked parental consent tokens (`CNS-2026-XXX` • `VERIFIED-XXXX`).
- **Diagnostic Question-Upload Hub (`/dashboard`):** Students upload unsolved math photos, select priority YKS topics, and tag *why* they got stuck (*Concept Gap, Formula Choice, Algebra/Sign Error, Graph Reading*).
- **100% Ad-Free Live Math Whiteboard (`/room`):** Interactive HTML5 Canvas with Cartesian/square grids, **Live Function & Parabola Curve Plotter (`y = ax² + bx + c`)**, KaTeX LaTeX equation overlays, PNG note export, 45-minute timer, and 4-step Hint-First checklist.
- **Tutor Matching Board & Phase 2 Sustainability Model (`/tutor`):** Notion-style Kanban/Table question tracker + clearly scoped Phase 1 volunteering hours tracker and Phase 2 foundation/publisher micro-incentive prototype.
- **Hint-First YKS Learning Sheets (`/materials`):** Interactive progressive hints (`Hint 1 → Hint 2 → Full Solution`), SVG math diagrams, and one-click Print/PDF export.
- **Week 2 Survey & Week 8 Impact Analytics (`/analytics`):** Editable Week 2 prioritization chart + paired Pre-Test vs. Post-Test gains (`≥ +15pp` target), interactive weekly attendance (`≥ 75%` target), and satisfaction/SUS metrics (`≥ 4.0/5` target).
- **Consent Gate, 15-Q Pre/Post-Tests & SUS Survey (`/assessment`):** Auto-graded assessments with anonymized CSV/Excel export.
- **Low-Fi Wireframe / Hi-Fi Mode + Bilingual (`TR / EN`) Switcher:** Built directly into the header.

## Database Architecture (GitHub Pages Ready)
To run reliably with zero backend maintenance on **GitHub Pages**, the application uses Next.js Static Export (`output: "export"`) paired with a persistent client-side database (`src/lib/store.ts`) backed by browser `localStorage` with realistic anonymized seed data, CSV exports, and one-click **Reset Demo DB**.

## Local Development
```bash
npm install
npm run dev
```
Open `http://localhost:3000`.

## Deploying Live to GitHub Pages
This repository includes `.github/workflows/deploy.yml` for automatic deployment:

1. Push the repository to GitHub (`main` branch):
   ```bash
   git init
   git add .
   git commit -m "Initial release: Kopru Agi (Bridge Network)"
   git branch -M main
   git remote add origin https://github.com/<YOUR_USERNAME>/<YOUR_REPO>.git
   git push -u origin main
   ```
2. On GitHub, go to **Settings → Pages → Build and deployment → Source** and select **GitHub Actions**.
3. The workflow automatically detects your repository name for `basePath`, builds `./out`, adds `.nojekyll`, and publishes your live URL at `https://<YOUR_USERNAME>.github.io/<YOUR_REPO>/`.
