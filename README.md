# HKDSE Math E-Book Studio · 香港中學文憑試數學電子教科書

An interactive digital e-textbook studio for **HKDSE M0 Core Mathematics (Ch 01–30)** and **HKDSE M2 Algebra & Calculus (Ch 00–13, 15 Mock Papers, and 3,000 Question Bank)** with two-role **Teacher & Student Authorization**.

## Key Features
- **E-Book Reader:** Single Page, Two-Page Open Book Spread (`Book 2P`), Continuous Scroll, EN ↔ 中文 Edition Switcher, Resizable Split-Screen Solutions View, Full-Text PDF Search, Reading Themes (`Paper` / `Sepia` / `Dark`), Focus Reading Ruler (`R`), and Command Palette (`Cmd/Ctrl+K`).
- **Full E-Textbook Annotation Studio:** Smooth Handwriting Pen (mouse/trackpad/Apple Pencil), Highlighter + Text-Selection Highlight, Smart Eraser, KaTeX LaTeX Math Formula Notes, Collapsible Sticky Notes, Geometry Shapes, Study Stamps, Self-Test Answer-Hide Masks, Laser Pointer, and Export to Flattened Annotated PDF.
- **Interactive Math & Practice Labs (`✨ Interactive Lab`):**
  - **Graph & Calculus Lab:** Live 2D plotting, parameter sliders, tangent/normal & $f'(x)$ explorer, definite integral & Riemann sum / volume visualizer, plus **Pin to Page** graph snapshots.
  - **Math Lab:** HKDSE Scientific Calc, Complex Quadratic Solver, 2×2 & 3×3 Matrix / Exact Inverse / Cramer's Rule System Solver, and rotatable **3D Vector Lab**.
  - **Practice Studio:** 3D-Flip KaTeX Flashcards (built-in + Teacher-shared + custom cards) and Randomized HKDSE Chapter Quick Drills with XP & Streak tracking.
- **Two-Role Authorization (Teacher & Students):**
  - **Teacher (`teacher`):** Full authorization to edit Master Lecture Notes, manage Classroom email rules & student roster, reset PINs, publish PDFs, and back up/restore.
  - **Student (`student`):** Sign in with Student Email + personal PIN to view locked Teacher Master Marks (read-only, toggleable ON/OFF) while marking up and saving their own private email-scoped layer and downloading combined Annotated PDFs.

## Running Locally
```bash
node server.js
# Open http://127.0.0.1:3888
```

## Updating GitHub Pages Bundle
Whenever the Teacher updates Master Notes locally, run:
```bash
node build_pages.js
git add . && git commit -m "Update notes & published teacher annotations" && git push
```
