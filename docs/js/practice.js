// Interactive Active-Recall Flashcards (3D Flip + KaTeX + Custom Cards) & Randomized HKDSE Chapter Quiz Drills
import { renderMathInElementSafe } from './reader.js';

export const BUILTIN_FLASHCARDS = [
  // ---- M0 CORE ----
  { id: 'fc-m0-01a', shelf: 'm0', chapterId: 'm0-ch-01', tag: 'M0 Ch 01', front: 'Nature of roots of $ax^2 + bx + c = 0$ via discriminant $\\Delta$?', back: '$\\Delta = b^2 - 4ac$\n• $\\Delta > 0$: 2 distinct real roots\n• $\\Delta = 0$: 1 double real root\n• $\\Delta < 0$: no real roots (2 complex conjugates)' },
  { id: 'fc-m0-01b', shelf: 'm0', chapterId: 'm0-ch-01', tag: 'M0 Ch 01', front: 'Sum & Product of roots ($\\alpha, \\beta$) of $ax^2 + bx + c = 0$?', back: '$\\alpha + \\beta = -\\dfrac{b}{a}$, $\\quad \\alpha\\beta = \\dfrac{c}{a}$\nUseful identity: $\\alpha^2 + \\beta^2 = (\\alpha+\\beta)^2 - 2\\alpha\\beta$' },
  { id: 'fc-m0-02a', shelf: 'm0', chapterId: 'm0-ch-02', tag: 'M0 Ch 02', front: 'For line $Ax + By + C = 0$, what are its slope, x-intercept, and y-intercept?', back: 'Slope $m = -\\dfrac{A}{B}$, $x$-int $= -\\dfrac{C}{A}$, $y$-int $= -\\dfrac{C}{B}$\nPerpendicular condition: $m_1 m_2 = -1$' },
  { id: 'fc-m0-04a', shelf: 'm0', chapterId: 'm0-ch-04', tag: 'M0 Ch 04', front: 'Vertex form of quadratic $y = a(x - h)^2 + k$ — vertex & optimum?', back: 'Vertex is $(h, k)$, axis of symmetry $x = h$.\nIf $a > 0$: minimum value is $k$.\nIf $a < 0$: maximum value is $k$.' },
  { id: 'fc-m0-05a', shelf: 'm0', chapterId: 'm0-ch-05', tag: 'M0 Ch 05', front: 'State the Remainder Theorem & Factor Theorem.', back: 'When $f(x)$ is divided by $(ax - b)$, remainder $= f\\!\\left(\\dfrac{b}{a}\\right)$.\n$(ax - b)$ is a factor $\\iff f\\!\\left(\\dfrac{b}{a}\\right) = 0$.' },
  { id: 'fc-m0-07a', shelf: 'm0', chapterId: 'm0-ch-07', tag: 'M0 Ch 07', front: 'Powers of $i = \\sqrt{-1}$ & Rationalizing $\\dfrac{1}{a+bi}$?', back: '$i^1=i,\\; i^2=-1,\\; i^3=-i,\\; i^4=1$.\nMultiply top & bottom by conjugate $(a-bi)$:\n$\\dfrac{1}{a+bi} = \\dfrac{a-bi}{a^2+b^2}$.' },
  { id: 'fc-m0-10a', shelf: 'm0', chapterId: 'm0-ch-10-11', tag: 'M0 Ch 10–11', front: 'Change-of-Base formula & Key Logarithm Laws?', back: '$\\log_a b = \\dfrac{\\log b}{\\log a}$\n$\\log(xy)=\\log x + \\log y$, $\\quad \\log(x^n)=n\\log x$\nRemember domain: $x > 0$!' },
  { id: 'fc-m0-12a', shelf: 'm0', chapterId: 'm0-ch-12', tag: 'M0 Ch 12', front: 'Sine Formula, Cosine Formula & Heron\'s Formula?', back: '$\\dfrac{a}{\\sin A}=\\dfrac{b}{\\sin B}=\\dfrac{c}{\\sin C}$, $\\quad c^2 = a^2 + b^2 - 2ab\\cos C$\nArea $= \\dfrac{1}{2}ab\\sin C = \\sqrt{s(s-a)(s-b)(s-c)}$' },
  { id: 'fc-m0-16a', shelf: 'm0', chapterId: 'm0-ch-16', tag: 'M0 Ch 16', front: 'Top 3 Circle Theorems tested in HKDSE Paper 2?', back: '1. Angle at centre $= 2 \\times$ angle at circumference\n2. Angle in semi-circle $= 90^\\circ$\n3. Opp. angles of cyclic quad $= 180^\\circ$; Angle in alt. segment!' },
  { id: 'fc-m0-17a', shelf: 'm0', chapterId: 'm0-ch-17', tag: 'M0 Ch 17', front: 'Center & Radius of general circle $x^2 + y^2 + Dx + Ey + F = 0$?', back: 'Centre $= \\left(-\\dfrac{D}{2},\\, -\\dfrac{E}{2}\\right)$\nRadius $r = \\sqrt{\\left(\\dfrac{D}{2}\\right)^2 + \\left(\\dfrac{E}{2}\\right)^2 - F}$\n(Real circle $\\iff r^2 > 0$; watch out for leading $k x^2 + k y^2$!)' },
  { id: 'fc-m0-19a', shelf: 'm0', chapterId: 'm0-ch-19', tag: 'M0 Ch 19', front: 'Effect of $y = ax + b$ on Mean, SD, Variance & IQR?', back: 'Mean: $a\\bar{x} + b$\nSD & IQR & Range: $|a| \\times \\text{old}$ (adding $b$ has NO effect!)\nVariance: $a^2 \\times \\text{old}$' },
  { id: 'fc-m0-21a', shelf: 'm0', chapterId: 'm0-ch-21', tag: 'M0 Ch 21', front: 'When to use $P^n_r$ vs $C^n_r$?', back: 'Permutation $P^n_r = \\dfrac{n!}{(n-r)!}$: **order matters** (seating, codes).\nCombination $C^n_r = \\dfrac{n!}{r!(n-r)!}$: **order does NOT matter** (committees, hands).' },
  { id: 'fc-m0-26a', shelf: 'm0', chapterId: 'm0-ch-26', tag: 'M0 Ch 26', front: 'Transformation effects of $y = f(x - h) + k$ and $y = f(bx)$?', back: '$f(x - h)$: shift RIGHT by $h$ units.\n$f(x) + k$: shift UP by $k$ units.\n$f(bx)$: horizontal compression by factor $1/b$.\n$-f(x)$: reflect across $x$-axis; $f(-x)$: reflect across $y$-axis.' },
  { id: 'fc-m0-27a', shelf: 'm0', chapterId: 'm0-ch-27', tag: 'M0 Ch 27', front: 'AS & GS General Term and Sum to Infinity?', back: 'AS: $T_n = a + (n-1)d$, $\\quad S_n = \\dfrac{n}{2}[2a+(n-1)d]$\nGS: $T_n = ar^{n-1}$, $\\quad S_n = \\dfrac{a(1-r^n)}{1-r}$\nSum to $\\infty$: $S_\\infty = \\dfrac{a}{1-r}$ ONLY when $|r| < 1$!' },

  // ---- M2 ALGEBRA & CALCULUS ----
  { id: 'fc-m2-01a', shelf: 'm2', chapterId: 'm2-ch-1', tag: 'M2 Ch 01', front: '3 Mandatory Steps of Mathematical Induction (MI)?', back: '1. Base case: Verify $P(1)$ is true.\n2. Assumption: Assume $P(k)$ holds for some $k \\in \\mathbb{Z}^+$.\n3. Inductive step: Prove $P(k+1)$ using $P(k)$, then conclude by M.I.!' },
  { id: 'fc-m2-02a', shelf: 'm2', chapterId: 'm2-ch-2', tag: 'M2 Ch 02', front: 'General Term of $(a + b)^n$ in Binomial Theorem?', back: '$T_{r+1} = C^n_r \\, a^{n-r} b^r$ ($r = 0, 1, \\dots, n$)\nRemember: $e^x = \\sum_{k=0}^\\infty \\dfrac{x^k}{k!} = 1 + x + \\dfrac{x^2}{2!} + \\cdots$' },
  { id: 'fc-m2-03a', shelf: 'm2', chapterId: 'm2-ch-3', tag: 'M2 Ch 03', front: 'Double-Angle Formulae for $\\sin 2x$ and $\\cos 2x$?', back: '$\\sin 2x = 2\\sin x\\cos x$\n$\\cos 2x = \\cos^2 x - \\sin^2 x = 2\\cos^2 x - 1 = 1 - 2\\sin^2 x$\nReduction of degree: $\\sin^2 x = \\dfrac{1-\\cos 2x}{2}$, $\\cos^2 x = \\dfrac{1+\\cos 2x}{2}$' },
  { id: 'fc-m2-03b', shelf: 'm2', chapterId: 'm2-ch-3', tag: 'M2 Ch 03', front: 'Sum-to-Product: $\\sin A + \\sin B$ and $\\cos A - \\cos B$?', back: '$\\sin A + \\sin B = 2\\sin\\dfrac{A+B}{2}\\cos\\dfrac{A-B}{2}$\n$\\cos A - \\cos B = -2\\sin\\dfrac{A+B}{2}\\sin\\dfrac{A-B}{2}$ (watch the minus sign!)' },
  { id: 'fc-m2-04a', shelf: 'm2', chapterId: 'm2-ch-4', tag: 'M2 Ch 04', front: 'Two Essential M2 Standard Limits as $x \\to 0$ and $x \\to \\infty$?', back: '$\\lim_{x\\to 0} \\dfrac{\\sin x}{x} = 1$ (x MUST be in radians!)\n$\\lim_{n\\to\\infty} \\left(1 + \\dfrac{1}{n}\\right)^n = e$, $\\quad \\lim_{x\\to 0} \\dfrac{e^x - 1}{x} = 1$' },
  { id: 'fc-m2-05a', shelf: 'm2', chapterId: 'm2-ch-5', tag: 'M2 Ch 05', front: 'Standard Derivatives: $\\tan x$, $\\sec x$, $\\ln x$, $a^x$?', back: '$(\\tan x)\' = \\sec^2 x$, $\\quad (\\sec x)\' = \\sec x\\tan x$\n$(\\ln x)\' = \\dfrac{1}{x}$, $\\quad (a^x)\' = a^x \\ln a$' },
  { id: 'fc-m2-06a', shelf: 'm2', chapterId: 'm2-ch-6', tag: 'M2 Ch 06', front: 'Second Derivative Test vs Point of Inflection?', back: 'At $f\'(c)=0$: $f\'\'(c)>0 \\Rightarrow$ local min; $f\'\'(c)<0 \\Rightarrow$ local max.\nInflection point: $f\'\'(x)$ **changes sign** across $c$ (merely $f\'\'(c)=0$ is NOT enough!).' },
  { id: 'fc-m2-07a', shelf: 'm2', chapterId: 'm2-ch-7', tag: 'M2 Ch 07', front: 'Integration by Parts Formula & LIATE Priority?', back: '$\\int u\\,dv = uv - \\int v\\,du$\nChoose $u$ in **LIATE** order: Log, Inverse trig, Algebraic, Trig, Exponential.' },
  { id: 'fc-m2-08a', shelf: 'm2', chapterId: 'm2-ch-8', tag: 'M2 Ch 08', front: 'King\'s Property & Even/Odd Symmetry in Definite Integrals?', back: '$\\int_a^b f(x)\\,dx = \\int_a^b f(a+b-x)\\,dx$\nOdd $f(-x)=-f(x) \\Rightarrow \\int_{-a}^a f(x)\\,dx = 0$.\nEven $f(-x)=f(x) \\Rightarrow \\int_{-a}^a f(x)\\,dx = 2\\int_0^a f(x)\\,dx$.' },
  { id: 'fc-m2-09a', shelf: 'm2', chapterId: 'm2-ch-9', tag: 'M2 Ch 09', front: 'Volume of Revolution (Disc vs Shell Method)?', back: 'About $x$-axis (Disc): $V = \\pi\\int_a^b y^2\\,dx$\nAbout $y$-axis (Disc): $V = \\pi\\int_c^d x^2\\,dy$\nHollow washer: $V = \\pi\\int_a^b (R^2 - r^2)\\,dx$' },
  { id: 'fc-m2-10a', shelf: 'm2', chapterId: 'm2-ch-10', tag: 'M2 Ch 10', front: 'Key Determinant Properties for $n\\times n$ Matrices?', back: '$\\det(AB) = \\det(A)\\det(B)$, $\\quad \\det(A^T) = \\det(A)$\n$\\det(kA) = k^n \\det(A)$ (watch the power $n$!!)\n$A^{-1}$ exists $\\iff \\det(A) \\neq 0$, and $(AB)^{-1} = B^{-1}A^{-1}$.' },
  { id: 'fc-m2-11a', shelf: 'm2', chapterId: 'm2-ch-11', tag: 'M2 Ch 11', front: 'System $AX=b$: When Unique vs Homogeneous Non-trivial?', back: 'Unique solution $\\iff \\Delta = \\det(A) \\neq 0$.\nHomogeneous $AX=0$ has non-trivial solution $\\iff \\det(A) = 0$.\nWhen $\\Delta=0$, MUST use Gaussian elimination to distinguish infinite vs no solution!' },
  { id: 'fc-m2-12a', shelf: 'm2', chapterId: 'm2-ch-12', tag: 'M2 Ch 12–13', front: '3D Vectors: Projection, Area of Triangle & Volume of Parallelepiped?', back: 'Vector proj of $\\vec{a}$ on $\\vec{b}$: $\\dfrac{\\vec{a}\\cdot\\vec{b}}{|\\vec{b}|^2}\\vec{b}$\nArea $\\triangle OAB = \\dfrac{1}{2}|\\vec{a}\\times\\vec{b}|$\nScalar triple product vol $= |(\\vec{a}\\times\\vec{b})\\cdot\\vec{c}|$' },
];

// ==================== RANDOMIZED HKDSE CHAPTER DRILL GENERATOR ====================
function rInt(min, max, excludeZero = false) {
  let v = 0;
  do {
    v = Math.floor(Math.random() * (max - min + 1)) + min;
  } while (excludeZero && v === 0);
  return v;
}

export function generateDrillProblem(topic) {
  const generators = {
    quad: () => {
      const r1 = rInt(-5, 6);
      const r2 = rInt(-5, 6);
      const b = -(r1 + r2);
      const c = r1 * r2;
      const ans = r1 * r1 + r2 * r2;
      return {
        topic: 'M0 Quadratics & Roots',
        question: `Let $\\alpha, \\beta$ be the roots of $x^2 ${b >= 0 ? '+' : '-'} ${Math.abs(b)}x ${c >= 0 ? '+' : '-'} ${Math.abs(c)} = 0$. Find the value of $\\alpha^2 + \\beta^2$.`,
        answer: ans,
        hint: 'Use $\\alpha + \\beta = -b/a$, $\\alpha\\beta = c/a$, and $\\alpha^2 + \\beta^2 = (\\alpha + \\beta)^2 - 2\\alpha\\beta$.',
        solution: `$\\alpha + \\beta = ${r1 + r2}$ and $\\alpha\\beta = ${c}$.\nTherefore $\\alpha^2 + \\beta^2 = (${r1 + r2})^2 - 2(${c}) = ${(r1 + r2) ** 2} - ${2 * c} = ${ans}$.`,
      };
    },
    poly: () => {
      const a = rInt(1, 3), b = rInt(-4, 4), c = rInt(-5, 5), k = rInt(-3, 3, true);
      const rem = a * k * k * k + b * k * k + c;
      return {
        topic: 'M0 Remainder Theorem',
        question: `Find the remainder when $f(x) = ${a}x^3 ${b >= 0 ? '+' : '-'} ${Math.abs(b)}x^2 ${c >= 0 ? '+' : '-'} ${Math.abs(c)}$ is divided by $(x ${k >= 0 ? '-' : '+'} ${Math.abs(k)})$.`,
        answer: rem,
        hint: `By the Remainder Theorem, substitute $x = ${k}$ into $f(x)$.`,
        solution: `Remainder $= f(${k}) = ${a}(${k})^3 + (${b})(${k})^2 + (${c}) = ${a * k ** 3} + ${b * k ** 2} + (${c}) = ${rem}$.`,
      };
    },
    circle: () => {
      const h = rInt(-5, 5), k = rInt(-5, 5), r = rInt(2, 8);
      const D = -2 * h, E = -2 * k, F = h * h + k * k - r * r;
      return {
        topic: 'M0 Equations of Circles',
        question: `Find the **radius** of the circle $x^2 + y^2 ${D >= 0 ? '+' : '-'} ${Math.abs(D)}x ${E >= 0 ? '+' : '-'} ${Math.abs(E)}y ${F >= 0 ? '+' : '-'} ${Math.abs(F)} = 0$.`,
        answer: r,
        hint: 'Use $r = \\sqrt{(D/2)^2 + (E/2)^2 - F}$.',
        solution: `Centre $= (${h}, ${k})$.\nRadius $r = \\sqrt{(${h})^2 + (${k})^2 - (${F})} = \\sqrt{${r * r}} = ${r}$.`,
      };
    },
    binomial: () => {
      const n = rInt(4, 6);
      const r = rInt(1, 3);
      const k = rInt(-3, 3, true);
      let nCr = 1;
      for (let i = 1; i <= r; i++) nCr = (nCr * (n - i + 1)) / i;
      const ans = nCr * Math.pow(k, r);
      return {
        topic: 'M2 Binomial Theorem',
        question: `Find the coefficient of $x^${r}$ in the expansion of $(1 ${k >= 0 ? '+' : '-'} ${Math.abs(k)}x)^${n}$.`,
        answer: ans,
        hint: `General term is $C^${n}_r (${k}x)^r$. Set $r = ${r}$.`,
        solution: `Coefficient $= C^${n}_${r} \\cdot (${k})^${r} = ${nCr} \\times (${Math.pow(k, r)}) = ${ans}$.`,
      };
    },
    diff: () => {
      const a = rInt(1, 4), b = rInt(-5, 5), c = rInt(-6, 6), x0 = rInt(-2, 3);
      const ans = 3 * a * x0 * x0 + 2 * b * x0 + c;
      return {
        topic: 'M2 Differentiation',
        question: `Given $f(x) = ${a}x^3 ${b >= 0 ? '+' : '-'} ${Math.abs(b)}x^2 ${c >= 0 ? '+' : '-'} ${Math.abs(c)}x + 7$, find the slope $f'(${x0})$.`,
        answer: ans,
        hint: 'Differentiate term by term using $\\frac{d}{dx}(x^n) = nx^{n-1}$, then plug in $x = ' + x0 + '$.',
        solution: `$f'(x) = ${3 * a}x^2 ${2 * b >= 0 ? '+' : '-'} ${Math.abs(2 * b)}x ${c >= 0 ? '+' : '-'} ${Math.abs(c)}$.\nAt $x=${x0}$: $f'(${x0}) = ${3 * a}(${x0})^2 + (${2 * b})(${x0}) + (${c}) = ${ans}$.`,
      };
    },
    integral: () => {
      const a = rInt(1, 4), b = rInt(-3, 4), hi = rInt(1, 3);
      // int_0^hi (3a x^2 + 2b x) dx = a hi^3 + b hi^2 (always exact integer!)
      const ans = a * hi ** 3 + b * hi ** 2;
      return {
        topic: 'M2 Definite Integration',
        question: `Evaluate the exact definite integral $\\displaystyle\\int_0^{${hi}} (${3 * a}x^2 ${2 * b >= 0 ? '+' : '-'} ${Math.abs(2 * b)}x)\\,dx$.`,
        answer: ans,
        hint: `Antiderivative is $[${a}x^3 ${b >= 0 ? '+' : '-'} ${Math.abs(b)}x^2]_0^{${hi}}$.`,
        solution: `$\\left[${a}x^3 ${b >= 0 ? '+' : '-'} ${Math.abs(b)}x^2\\right]_0^{${hi}} = ${a}(${hi})^3 + (${b})(${hi})^2 - 0 = ${ans}$.`,
      };
    },
    matrix: () => {
      const a = rInt(-4, 5), b = rInt(-4, 5), c = rInt(-4, 5), d = rInt(-4, 5);
      const ans = a * d - b * c;
      return {
        topic: 'M2 Determinants',
        question: `Evaluate $\\det\\begin{pmatrix}${a} & ${b} \\\\ ${c} & ${d}\\end{pmatrix}$.`,
        answer: ans,
        hint: 'For a $2\\times 2$ matrix, $\\det = ad - bc$.',
        solution: `$\\det = (${a})(${d}) - (${b})(${c}) = ${a * d} - (${b * c}) = ${ans}$.`,
      };
    },
    vector: () => {
      const a1 = rInt(-3, 4), a2 = rInt(-3, 4), a3 = rInt(-3, 4);
      const b1 = rInt(-3, 4), b2 = rInt(-3, 4), b3 = rInt(-3, 4);
      const ans = a1 * b1 + a2 * b2 + a3 * b3;
      return {
        topic: 'M2 3D Vectors',
        question: `Let $\\vec{a} = (${a1}, ${a2}, ${a3})$ and $\\vec{b} = (${b1}, ${b2}, ${b3})$. Compute $\\vec{a}\\cdot\\vec{b}$.`,
        answer: ans,
        hint: '$\\vec{a}\\cdot\\vec{b} = a_1 b_1 + a_2 b_2 + a_3 b_3$.',
        solution: `$\\vec{a}\\cdot\\vec{b} = (${a1})(${b1}) + (${a2})(${b2}) + (${a3})(${b3}) = ${a1 * b1} + (${a2 * b2}) + (${a3 * b3}) = ${ans}$.`,
      };
    },
  };

  const keys = Object.keys(generators);
  const chosen = generators[topic] ? topic : keys[Math.floor(Math.random() * keys.length)];
  return generators[chosen]();
}

export function mapChapterToDrillTopic(chapterId) {
  if (!chapterId) return 'random';
  if (['m0-ch-01', 'm0-ch-04', 'm0-ch-07', 'm0-ch-23'].includes(chapterId)) return 'quad';
  if (['m0-ch-05', 'm0-ch-08', 'm0-ch-09'].includes(chapterId)) return 'poly';
  if (['m0-ch-16', 'm0-ch-17', 'm0-ch-24', 'm0-ch-25'].includes(chapterId)) return 'circle';
  if (['m2-ch-0', 'm2-ch-1', 'm2-ch-2'].includes(chapterId)) return 'binomial';
  if (['m2-ch-4', 'm2-ch-5', 'm2-ch-6'].includes(chapterId)) return 'diff';
  if (['m2-ch-7', 'm2-ch-8', 'm2-ch-9'].includes(chapterId)) return 'integral';
  if (['m2-ch-10', 'm2-ch-11'].includes(chapterId)) return 'matrix';
  if (chapterId === 'm2-ch-12') return 'vector';
  return 'random';
}

export class PracticeStudioController {
  constructor({ rootEl, getStudyData, onSaveStudy, getActiveChapter }) {
    this.root = rootEl;
    this.getStudyData = getStudyData;
    this.onSaveStudy = onSaveStudy;
    this.getActiveChapter = getActiveChapter;

    this.mode = 'cards'; // 'cards' | 'quiz'
    this.deckScope = 'chapter'; // 'chapter' | 'm0' | 'm2' | 'custom' | 'all'
    this.cardIdx = 0;
    this.flipped = false;
    this.drillTopic = 'auto';
    this.currentProblem = null;
    this.problemSolved = false;

    this.buildUI();
  }

  buildUI() {
    this.root.innerHTML = `
      <div class="pr-wrap">
        <div class="pr-top-stats">
          <span class="pr-xp-pill">⚡ <strong id="pr-xp">0</strong> XP</span>
          <span class="pr-streak-pill">🔥 Streak <strong id="pr-streak">0</strong></span>
          <div class="segmented" style="margin-left:auto">
            <button class="seg-btn active" data-pr-mode="cards">🃏 Flashcards</button>
            <button class="seg-btn" data-pr-mode="quiz">🎯 Quick Drill</button>
          </div>
        </div>

        <!-- FLASHCARDS PANE -->
        <div id="pr-cards-pane" class="pr-pane active">
          <div class="pr-scope-row">
            <select id="pr-scope" class="gl-select">
              <option value="chapter">Active Chapter</option>
              <option value="m0">All M0 Core Formulas</option>
              <option value="m2">All M2 Calculus/Algebra</option>
              <option value="custom">My Custom Cards</option>
              <option value="all">Full Library Deck</option>
            </select>
            <button class="btn btn-ghost btn-xs" id="pr-add-card-toggle">+ New Card</button>
          </div>

          <!-- New Custom Card Form -->
          <div id="pr-new-card-form" class="pr-new-card hidden">
            <input id="pr-nc-front" class="gl-input" placeholder="Front prompt (supports $LaTeX$)" />
            <textarea id="pr-nc-back" rows="2" class="gl-input" placeholder="Back answer / formula (supports $LaTeX$)"></textarea>
            <div style="display:flex;justify-content:flex-end;gap:6px">
              <button class="btn btn-ghost btn-xs" id="pr-nc-cancel">Cancel</button>
              <button class="btn btn-primary btn-xs" id="pr-nc-save">Save Card</button>
            </div>
          </div>

          <!-- 3D Flippable Card -->
          <div class="fc-stage" id="fc-stage" title="Click card to flip!">
            <div class="fc-card" id="fc-card">
              <div class="fc-face fc-front">
                <div class="fc-meta"><span id="fc-tag">M0 Ch 01</span><span id="fc-pos">1 / 1</span></div>
                <div class="fc-content" id="fc-front-text"></div>
                <div class="fc-hint">Tap card to reveal answer ↻</div>
              </div>
              <div class="fc-face fc-back">
                <div class="fc-meta"><span id="fc-tag-back">Answer</span><span id="fc-rating-badge"></span></div>
                <div class="fc-content" id="fc-back-text"></div>
                <div class="fc-hint">Rate your recall below</div>
              </div>
            </div>
          </div>

          <div class="fc-controls">
            <button class="btn btn-ghost btn-xs" id="fc-prev">◀ Prev</button>
            <div class="fc-rate-group">
              <button class="fc-rate rate-again" data-rate="again">Review</button>
              <button class="fc-rate rate-almost" data-rate="almost">Almost</button>
              <button class="fc-rate rate-mastered" data-rate="mastered">✓ Got It</button>
            </div>
            <button class="btn btn-ghost btn-xs" id="fc-next">Next ▶</button>
          </div>
          <div class="fc-progress-row">
            <div class="progress-track" style="flex:1;margin:0"><div id="fc-master-bar" class="progress-fill"></div></div>
            <span id="fc-master-pct" style="font-size:11.5px;color:var(--text-muted)">0% mastered</span>
          </div>
        </div>

        <!-- INTERACTIVE QUICK DRILL PANE -->
        <div id="pr-quiz-pane" class="pr-pane">
          <div class="pr-scope-row">
            <select id="pr-drill-topic" class="gl-select">
              <option value="auto">✨ Match Active Chapter</option>
              <option value="quad">M0: Quadratics & Roots</option>
              <option value="poly">M0: Remainder Theorem</option>
              <option value="circle">M0: Circle Equations</option>
              <option value="binomial">M2: Binomial Theorem</option>
              <option value="diff">M2: Differentiation</option>
              <option value="integral">M2: Definite Integration</option>
              <option value="matrix">M2: Determinants</option>
              <option value="vector">M2: 3D Vectors</option>
              <option value="random">🎲 Mixed HKDSE</option>
            </select>
            <button class="btn btn-ghost btn-xs" id="pr-new-q">↻ New Q</button>
          </div>

          <div class="quiz-card">
            <div id="qz-topic" class="qz-topic">Topic</div>
            <div id="qz-question" class="qz-question"></div>
            <div class="qz-answer-row">
              <input id="qz-input" class="gl-input" type="number" step="any" placeholder="Type numeric answer..." />
              <button class="btn btn-primary btn-sm" id="qz-check">Check</button>
            </div>
            <div id="qz-feedback" class="qz-feedback hidden"></div>
            <div class="qz-helper-row">
              <button class="btn btn-ghost btn-xs" id="qz-hint-btn">💡 Hint</button>
              <button class="btn btn-ghost btn-xs" id="qz-sol-btn">📖 Step-by-Step</button>
            </div>
            <div id="qz-hint" class="qz-reveal hidden"></div>
            <div id="qz-solution" class="qz-reveal hidden"></div>
          </div>
        </div>
      </div>
    `;

    this.wireEvents();
  }

  wireEvents() {
    this.root.querySelectorAll('[data-pr-mode]').forEach(btn => {
      btn.onclick = () => {
        this.mode = btn.dataset.prMode;
        this.root.querySelectorAll('[data-pr-mode]').forEach(b => b.classList.toggle('active', b === btn));
        this.root.querySelector('#pr-cards-pane').classList.toggle('active', this.mode === 'cards');
        this.root.querySelector('#pr-quiz-pane').classList.toggle('active', this.mode === 'quiz');
        if (this.mode === 'quiz' && !this.currentProblem) this.loadNewProblem();
      };
    });

    this.root.querySelector('#pr-scope').onchange = e => {
      this.deckScope = e.target.value;
      this.cardIdx = 0;
      this.flipped = false;
      this.renderCard();
    };

    this.root.querySelector('#fc-stage').onclick = () => {
      this.flipped = !this.flipped;
      this.root.querySelector('#fc-card').classList.toggle('flipped', this.flipped);
    };

    this.root.querySelector('#fc-prev').onclick = () => {
      const deck = this.getDeck();
      if (deck.length === 0) return;
      this.cardIdx = (this.cardIdx - 1 + deck.length) % deck.length;
      this.flipped = false;
      this.renderCard();
    };

    this.root.querySelector('#fc-next').onclick = () => {
      const deck = this.getDeck();
      if (deck.length === 0) return;
      this.cardIdx = (this.cardIdx + 1) % deck.length;
      this.flipped = false;
      this.renderCard();
    };

    this.root.querySelectorAll('[data-rate]').forEach(btn => {
      btn.onclick = () => {
        const deck = this.getDeck();
        const card = deck[this.cardIdx];
        if (!card) return;
        const study = this.getStudyData();
        const rate = btn.dataset.rate;
        const xpGain = rate === 'mastered' ? 10 : rate === 'almost' ? 5 : 2;
        this.onSaveStudy({
          xp: (study.xp || 0) + xpGain,
          cardRatings: { [card.id]: rate },
        });
        this.cardIdx = (this.cardIdx + 1) % deck.length;
        this.flipped = false;
        this.refresh();
      };
    });

    // Custom flashcard creation
    const form = this.root.querySelector('#pr-new-card-form');
    this.root.querySelector('#pr-add-card-toggle').onclick = () => form.classList.toggle('hidden');
    this.root.querySelector('#pr-nc-cancel').onclick = () => form.classList.add('hidden');
    this.root.querySelector('#pr-nc-save').onclick = () => {
      const front = this.root.querySelector('#pr-nc-front').value.trim();
      const back = this.root.querySelector('#pr-nc-back').value.trim();
      if (!front || !back) return;
      const ch = this.getActiveChapter();
      const study = this.getStudyData();
      const newCard = {
        id: 'custom-' + Date.now().toString(36),
        shelf: ch?.shelf || 'custom',
        chapterId: ch?.chapterId || 'custom',
        tag: ch ? `${ch.label} (Custom)` : 'Custom',
        front,
        back,
        createdAt: Date.now(),
      };
      const updated = [newCard, ...(study.customCards || [])];
      this.onSaveStudy({ customCards: updated, xp: (study.xp || 0) + 15 });
      this.root.querySelector('#pr-nc-front').value = '';
      this.root.querySelector('#pr-nc-back').value = '';
      form.classList.add('hidden');
      this.cardIdx = 0;
      this.flipped = false;
      this.refresh();
    };

    // Quiz events
    this.root.querySelector('#pr-drill-topic').onchange = e => {
      this.drillTopic = e.target.value;
      this.loadNewProblem();
    };
    this.root.querySelector('#pr-new-q').onclick = () => this.loadNewProblem();
    this.root.querySelector('#qz-hint-btn').onclick = () => {
      this.root.querySelector('#qz-hint').classList.toggle('hidden');
    };
    this.root.querySelector('#qz-sol-btn').onclick = () => {
      this.root.querySelector('#qz-solution').classList.toggle('hidden');
    };

    const checkAns = () => {
      if (!this.currentProblem) return;
      const raw = this.root.querySelector('#qz-input').value.trim();
      if (!raw) return;
      const userVal = parseFloat(raw);
      const fb = this.root.querySelector('#qz-feedback');
      fb.classList.remove('hidden');
      const ok = Math.abs(userVal - this.currentProblem.answer) < 1e-4;
      const study = this.getStudyData();

      if (ok) {
        fb.className = 'qz-feedback ok';
        fb.textContent = `✓ Correct! (+25 XP) Answer = ${this.currentProblem.answer}`;
        if (!this.problemSolved) {
          this.problemSolved = true;
          const nextStreak = (study.streak || 0) + 1;
          this.onSaveStudy({
            xp: (study.xp || 0) + 25,
            streak: nextStreak,
            bestStreak: Math.max(study.bestStreak || 0, nextStreak),
            quizzesSolved: (study.quizzesSolved || 0) + 1,
            quizzesAttempted: (study.quizzesAttempted || 0) + 1,
          });
          this.updateStatsHeader();
        }
      } else {
        fb.className = 'qz-feedback bad';
        fb.textContent = `✗ Not quite — try again or tap Hint / Step-by-Step!`;
        if (!this.problemSolved) {
          this.onSaveStudy({
            streak: 0,
            quizzesAttempted: (study.quizzesAttempted || 0) + 1,
          });
          this.updateStatsHeader();
        }
      }
    };
    this.root.querySelector('#qz-check').onclick = checkAns;
    this.root.querySelector('#qz-input').onkeydown = e => { if (e.key === 'Enter') checkAns(); };
  }

  getDeck() {
    const study = this.getStudyData();
    const custom = study.customCards || [];
    const teacherShared = (study.teacherCards || []).map(c => ({ ...c, tag: `👨‍🏫 ${c.tag}` }));
    const all = [...custom, ...teacherShared, ...BUILTIN_FLASHCARDS];
    const ch = this.getActiveChapter();

    if (this.deckScope === 'custom') return [...custom, ...teacherShared];
    if (this.deckScope === 'm0') return all.filter(c => c.shelf === 'm0');
    if (this.deckScope === 'm2') return all.filter(c => c.shelf === 'm2');
    if (this.deckScope === 'chapter' && ch) {
      const exact = all.filter(c => c.chapterId === ch.chapterId);
      if (exact.length > 0) return exact;
      const byShelf = all.filter(c => c.shelf === ch.shelf);
      return byShelf.length > 0 ? byShelf : all;
    }
    return all;
  }

  updateStatsHeader() {
    const study = this.getStudyData();
    const xp = this.root.querySelector('#pr-xp');
    const st = this.root.querySelector('#pr-streak');
    if (xp) xp.textContent = String(study.xp || 0);
    if (st) st.textContent = String(study.streak || 0);
  }

  refresh() {
    this.updateStatsHeader();
    this.renderCard();
  }

  onChapterChanged() {
    this.cardIdx = 0;
    this.flipped = false;
    this.refresh();
    if (this.mode === 'quiz' && this.drillTopic === 'auto') {
      this.loadNewProblem();
    }
  }

  renderCard() {
    const deck = this.getDeck();
    const study = this.getStudyData();
    const ratings = study.cardRatings || {};
    const cardEl = this.root.querySelector('#fc-card');
    cardEl.classList.toggle('flipped', this.flipped);

    if (deck.length === 0) {
      this.root.querySelector('#fc-tag').textContent = 'Empty Deck';
      this.root.querySelector('#fc-pos').textContent = '0 / 0';
      this.root.querySelector('#fc-front-text').textContent = 'No custom cards yet — click "+ New Card" above to add your own formula or theorem!';
      this.root.querySelector('#fc-back-text').textContent = '';
      this.root.querySelector('#fc-master-bar').style.width = '0%';
      this.root.querySelector('#fc-master-pct').textContent = '0% mastered';
      return;
    }

    if (this.cardIdx >= deck.length) this.cardIdx = 0;
    const card = deck[this.cardIdx];
    this.root.querySelector('#fc-tag').textContent = card.tag;
    this.root.querySelector('#fc-tag-back').textContent = `${card.tag} · Answer`;
    this.root.querySelector('#fc-pos').textContent = `${this.cardIdx + 1} / ${deck.length}`;

    const rate = ratings[card.id];
    const rBadge = this.root.querySelector('#fc-rating-badge');
    rBadge.textContent = rate === 'mastered' ? '✓ Mastered' : rate === 'almost' ? '◐ Almost' : rate === 'again' ? '↻ Review' : 'New';

    const frontEl = this.root.querySelector('#fc-front-text');
    const backEl = this.root.querySelector('#fc-back-text');
    frontEl.textContent = card.front;
    backEl.textContent = card.back;
    renderMathInElementSafe(frontEl);
    renderMathInElementSafe(backEl);

    const masteredCount = deck.filter(c => ratings[c.id] === 'mastered').length;
    const pct = Math.round((masteredCount / deck.length) * 100);
    this.root.querySelector('#fc-master-bar').style.width = `${pct}%`;
    this.root.querySelector('#fc-master-pct').textContent = `${masteredCount}/${deck.length} mastered (${pct}%)`;
  }

  loadNewProblem() {
    const ch = this.getActiveChapter();
    const topic = this.drillTopic === 'auto' ? mapChapterToDrillTopic(ch?.chapterId) : this.drillTopic;
    this.currentProblem = generateDrillProblem(topic);
    this.problemSolved = false;

    this.root.querySelector('#qz-topic').textContent = this.currentProblem.topic;
    const qEl = this.root.querySelector('#qz-question');
    const hEl = this.root.querySelector('#qz-hint');
    const sEl = this.root.querySelector('#qz-solution');
    qEl.textContent = this.currentProblem.question;
    hEl.textContent = `💡 ${this.currentProblem.hint}`;
    sEl.textContent = this.currentProblem.solution;
    renderMathInElementSafe(qEl);
    renderMathInElementSafe(hEl);
    renderMathInElementSafe(sEl);

    hEl.classList.add('hidden');
    sEl.classList.add('hidden');
    const fb = this.root.querySelector('#qz-feedback');
    fb.classList.add('hidden');
    const inp = this.root.querySelector('#qz-input');
    inp.value = '';
    inp.focus();
  }
}
