// HKDSE Interactive Math Lab: Scientific Calc, Complex Quadratics, 2x2/3x3 Matrices & Systems, Interactive 3D Vectors
import { renderMathInElementSafe } from './reader.js';

function gcd(a, b) {
  a = Math.abs(Math.round(a));
  b = Math.abs(Math.round(b));
  while (b) { const t = b; b = a % b; a = t; }
  return a || 1;
}

function toFrac(val) {
  if (!Number.isFinite(val)) return '∞';
  if (Math.abs(val) < 1e-10) return '0';
  if (Math.abs(val - Math.round(val)) < 1e-9) return String(Math.round(val));
  // Try denominators up to 120 for clean exact HKDSE fractions
  for (let d = 2; d <= 120; d++) {
    const n = Math.round(val * d);
    if (Math.abs(val - n / d) < 1e-7) {
      const g = gcd(n, d);
      const nn = n / g;
      const dd = d / g;
      return dd === 1 ? String(nn) : `${nn}/${dd}`;
    }
  }
  return Number(val.toFixed(4)).toString();
}

function toLatexFrac(val) {
  const s = toFrac(val);
  if (!s.includes('/')) return s;
  const [n, d] = s.split('/');
  if (n.startsWith('-')) return `-\\frac{${n.slice(1)}}{${d}}`;
  return `\\frac{${n}}{${d}}`;
}

function evalSciExpr(raw, degMode) {
  let s = String(raw || '').trim()
    .replace(/−/g, '-').replace(/×/g, '*').replace(/÷/g, '/')
    .replace(/π/g, 'pi').replace(/\^/g, '**');
  if (!s) return null;
  s = s.replace(/(\d)(?=[a-zA-Z(])/g, '$1*').replace(/\)(?=[a-zA-Z0-9(])/g, ')*');
  const allowed = /\b(sin|cos|tan|asin|acos|atan|sqrt|abs|ln|log|exp|nCr|nPr|fact|pi|e)\b/gi;
  if (/[^0-9+\-*/().,\s]/.test(s.replace(allowed, ''))) throw new Error('Invalid characters');

  const k = degMode ? Math.PI / 180 : 1;
  const fact = n => {
    n = Math.round(n);
    if (n < 0 || n > 170) return NaN;
    let r = 1;
    for (let i = 2; i <= n; i++) r *= i;
    return r;
  };
  const nCr = (n, r) => (r < 0 || r > n) ? 0 : Math.round(fact(n) / (fact(r) * fact(n - r)));
  const nPr = (n, r) => (r < 0 || r > n) ? 0 : Math.round(fact(n) / fact(n - r));

  const fn = new Function(
    'k', 'fact', 'nCr', 'nPr',
    `const pi = Math.PI, e = Math.E;
     const sin = x => Math.sin(x * k), cos = x => Math.cos(x * k), tan = x => Math.tan(x * k);
     const asin = x => Math.asin(x) / k, acos = x => Math.acos(x) / k, atan = x => Math.atan(x) / k;
     const sqrt = Math.sqrt, abs = Math.abs, ln = Math.log, log = Math.log10, exp = Math.exp;
     return (${s});`
  );
  return fn(k, fact, nCr, nPr);
}

export class MathLabController {
  constructor({ rootEl, onInsertNote, onPlotInGraph }) {
    this.root = rootEl;
    this.onInsertNote = onInsertNote || (() => {});
    this.onPlotInGraph = onPlotInGraph || (() => {});

    this.activeTab = 'quad';
    this.degMode = true;
    this.calcHistory = [];
    this.matSize = 3;
    this.vecAngles = { yaw: 0.65, pitch: 0.42 };
    this.buildUI();
  }

  selectForChapter(chapterId) {
    if (!chapterId) return;
    if (chapterId === 'm2-ch-10' || chapterId === 'm2-ch-11') this.switchTab('matrix');
    else if (chapterId === 'm2-ch-12') this.switchTab('vector');
    else if (chapterId === 'm0-ch-01' || chapterId === 'm0-ch-04' || chapterId === 'm0-ch-07' || chapterId === 'm0-ch-23') this.switchTab('quad');
    else this.switchTab('calc');
  }

  switchTab(tab) {
    this.activeTab = tab;
    this.root.querySelectorAll('.ml-tab').forEach(b => b.classList.toggle('active', b.dataset.mlTab === tab));
    this.root.querySelectorAll('.ml-pane').forEach(p => p.classList.toggle('active', p.dataset.mlPane === tab));
    if (tab === 'vector') this.renderVector3D();
  }

  buildUI() {
    this.root.innerHTML = `
      <div class="ml-wrap">
        <div class="ml-tabs">
          <button class="ml-tab" data-ml-tab="calc">Σ Calc</button>
          <button class="ml-tab active" data-ml-tab="quad">ax² Quad</button>
          <button class="ml-tab" data-ml-tab="matrix">[A] Matrix</button>
          <button class="ml-tab" data-ml-tab="vector">↗ 3D Vec</button>
        </div>

        <!-- 1. SCIENTIFIC CALCULATOR -->
        <div class="ml-pane" data-ml-pane="calc">
          <div class="ml-row-between">
            <strong>HKDSE Scientific Evaluator</strong>
            <button class="opt-pill active" id="ml-deg-toggle">DEG °</button>
          </div>
          <div class="ml-calc-input-row">
            <input id="ml-calc-in" class="gl-input" placeholder="e.g. nCr(10,3), sin(30), ln(e^2), sqrt(45)" />
            <button class="btn btn-primary btn-xs" id="ml-calc-eval">=</button>
          </div>
          <div class="ml-quick-chips">
            <button data-ins="nCr(10,3)">nCr</button>
            <button data-ins="nPr(8,3)">nPr</button>
            <button data-ins="fact(6)">n!</button>
            <button data-ins="sin(30)">sin</button>
            <button data-ins="cos(60)">cos</button>
            <button data-ins="ln(e^3)">ln</button>
            <button data-ins="log(1000)">log₁₀</button>
            <button data-ins="sqrt(2)">√</button>
            <button data-ins="pi">π</button>
          </div>
          <div id="ml-calc-result" class="ml-result-card">Enter an expression above and press Enter.</div>
          <div id="ml-calc-history" class="ml-history"></div>
        </div>

        <!-- 2. QUADRATIC & COMPLEX ROOTS SOLVER -->
        <div class="ml-pane active" data-ml-pane="quad">
          <div class="ml-row-between">
            <strong>Quadratic &amp; Complex Solver</strong>
            <span class="ml-badge">M0 Ch 1, 4, 7</span>
          </div>
          <div class="ml-formula-banner">ax² + bx + c = 0</div>
          <div class="ml-abc-grid">
            <label>a <input id="ml-qa" type="number" step="0.5" value="1" /></label>
            <label>b <input id="ml-qb" type="number" step="0.5" value="-4" /></label>
            <label>c <input id="ml-qc" type="number" step="0.5" value="5" /></label>
          </div>
          <div id="ml-quad-out" class="ml-result-card"></div>
          <div class="ml-action-row">
            <button class="btn btn-ghost btn-xs" id="ml-quad-plot">📈 Plot in Graph Lab</button>
            <button class="btn btn-primary btn-xs" id="ml-quad-insert">➕ Insert to Page</button>
          </div>
        </div>

        <!-- 3. MATRIX, DETERMINANT & LINEAR SYSTEM SOLVER -->
        <div class="ml-pane" data-ml-pane="matrix">
          <div class="ml-row-between">
            <strong>Matrix &amp; Linear System Solver</strong>
            <div class="segmented">
              <button class="seg-btn" data-msize="2">2×2</button>
              <button class="seg-btn active" data-msize="3">3×3</button>
            </div>
          </div>
          <div class="ml-mat-flex">
            <div>
              <div class="ml-mat-title">Matrix A</div>
              <div id="ml-mat-a" class="ml-mat-grid"></div>
            </div>
            <div>
              <div class="ml-mat-title">RHS b (AX=b)</div>
              <div id="ml-vec-b" class="ml-mat-col"></div>
            </div>
          </div>
          <div class="ml-action-row" style="margin-top:8px">
            <button class="btn btn-primary btn-xs" id="ml-mat-solve">Compute det, A⁻¹ &amp; AX=b</button>
            <button class="btn btn-ghost btn-xs" id="ml-mat-sample">🎲 Sample</button>
            <button class="btn btn-ghost btn-xs" id="ml-mat-insert">➕ Insert</button>
          </div>
          <div id="ml-mat-out" class="ml-result-card"></div>
        </div>

        <!-- 4. INTERACTIVE 3D VECTOR LAB -->
        <div class="ml-pane" data-ml-pane="vector">
          <div class="ml-row-between">
            <strong>Interactive 3D Vector Lab</strong>
            <span class="ml-badge">M2 Ch 12–13</span>
          </div>
          <div class="ml-vec-inputs">
            <div class="ml-vec-row">
              <span class="gl-swatch" style="background:#1D4ED8"></span>
              <span><strong>a</strong> = (</span>
              <input id="ml-ax" type="number" step="1" value="2" />,
              <input id="ml-ay" type="number" step="1" value="1" />,
              <input id="ml-az" type="number" step="1" value="2" />
              <span>)</span>
            </div>
            <div class="ml-vec-row">
              <span class="gl-swatch" style="background:#C81E1E"></span>
              <span><strong>b</strong> = (</span>
              <input id="ml-bx" type="number" step="1" value="1" />,
              <input id="ml-by" type="number" step="1" value="3" />,
              <input id="ml-bz" type="number" step="1" value="-1" />
              <span>)</span>
            </div>
          </div>
          <div class="ml-3d-box">
            <canvas id="ml-vec-canvas" width="320" height="190"></canvas>
            <div class="ml-3d-hint">Drag to rotate 3D space · Green = a × b</div>
          </div>
          <div id="ml-vec-out" class="ml-result-card"></div>
          <div class="ml-action-row">
            <button class="btn btn-primary btn-xs" id="ml-vec-insert">➕ Insert Vector Summary to Page</button>
          </div>
        </div>
      </div>
    `;

    this.wireTabs();
    this.wireCalc();
    this.wireQuad();
    this.wireMatrix();
    this.wireVector();
  }

  wireTabs() {
    this.root.querySelectorAll('.ml-tab').forEach(btn => {
      btn.onclick = () => this.switchTab(btn.dataset.mlTab);
    });
  }

  // ---- 1. SCIENTIFIC CALC ----
  wireCalc() {
    const inp = this.root.querySelector('#ml-calc-in');
    const out = this.root.querySelector('#ml-calc-result');
    const hist = this.root.querySelector('#ml-calc-history');
    const degBtn = this.root.querySelector('#ml-deg-toggle');

    const run = () => {
      const expr = inp.value.trim();
      if (!expr) return;
      try {
        const val = evalSciExpr(expr, this.degMode);
        const frac = toFrac(val);
        const pretty = Number.isFinite(val) ? Number(val.toPrecision(10)).toString() : String(val);
        out.innerHTML = `
          <div style="font-size:12px;color:var(--text-muted)">${expr} =</div>
          <div style="font-size:20px;font-weight:700;color:var(--brand);margin:4px 0">${pretty}${frac !== pretty && !frac.includes('e') && frac.includes('/') ? ` <span style="font-size:13px;color:var(--accent)">(= ${frac})</span>` : ''}</div>
          <button class="btn btn-ghost btn-xs" id="ml-calc-pin-note">➕ Insert to Page</button>
        `;
        out.querySelector('#ml-calc-pin-note').onclick = () => {
          this.onInsertNote(`$${expr} = ${frac.includes('/') ? toLatexFrac(val) : pretty}$`);
        };
        this.calcHistory.unshift({ expr, pretty });
        this.calcHistory = this.calcHistory.slice(0, 6);
        hist.innerHTML = this.calcHistory.map((h, i) => `
          <div class="ml-hist-item" data-hi="${i}"><code>${h.expr}</code> = <strong>${h.pretty}</strong></div>
        `).join('');
        hist.querySelectorAll('.ml-hist-item').forEach(el => {
          el.onclick = () => {
            inp.value = this.calcHistory[parseInt(el.dataset.hi, 10)].expr;
            run();
          };
        });
      } catch (err) {
        out.innerHTML = `<span style="color:var(--danger)">Syntax error: ${err.message}</span>`;
      }
    };

    degBtn.onclick = () => {
      this.degMode = !this.degMode;
      degBtn.textContent = this.degMode ? 'DEG °' : 'RAD π';
      if (inp.value.trim()) run();
    };
    this.root.querySelector('#ml-calc-eval').onclick = run;
    inp.onkeydown = e => { if (e.key === 'Enter') run(); };
    this.root.querySelectorAll('[data-ins]').forEach(b => {
      b.onclick = () => {
        inp.value += b.dataset.ins;
        inp.focus();
      };
    });
  }

  // ---- 2. QUADRATIC SOLVER ----
  wireQuad() {
    const qa = this.root.querySelector('#ml-qa');
    const qb = this.root.querySelector('#ml-qb');
    const qc = this.root.querySelector('#ml-qc');
    const out = this.root.querySelector('#ml-quad-out');
    let lastLatex = '';

    const solve = () => {
      const a = parseFloat(qa.value) || 0;
      const b = parseFloat(qb.value) || 0;
      const c = parseFloat(qc.value) || 0;
      if (Math.abs(a) < 1e-12) {
        out.innerHTML = '<span style="color:var(--danger)">Coefficient a cannot be 0 for a quadratic.</span>';
        return;
      }
      const D = b * b - 4 * a * c;
      const vx = -b / (2 * a);
      const vy = a * vx * vx + b * vx + c;
      const sumR = -b / a;
      const prodR = c / a;

      let rootsLatex = '';
      let nature = '';
      if (D > 1e-9) {
        const r1 = (-b + Math.sqrt(D)) / (2 * a);
        const r2 = (-b - Math.sqrt(D)) / (2 * a);
        nature = '2 Distinct Real Roots (Δ > 0)';
        rootsLatex = `x = ${toLatexFrac(r1)}\\text{ or }${toLatexFrac(r2)}`;
      } else if (Math.abs(D) <= 1e-9) {
        nature = 'Double Real Root (Δ = 0)';
        rootsLatex = `x = ${toLatexFrac(vx)}\\text{ (repeated)}`;
      } else {
        const imag = Math.sqrt(-D) / (2 * Math.abs(a));
        nature = 'Complex Conjugate Roots (Δ < 0)';
        rootsLatex = `x = ${toLatexFrac(vx)} \\pm ${toLatexFrac(imag)}i`;
      }

      const eqStr = `${a}x^2 ${b >= 0 ? '+' : '-'} ${Math.abs(b)}x ${c >= 0 ? '+' : '-'} ${Math.abs(c)} = 0`;
      lastLatex = `Solve $${eqStr}$:\n$\\Delta = ${toFrac(D)}$, $${rootsLatex}$\nVertex: $(${toLatexFrac(vx)},\\, ${toLatexFrac(vy)})$`;

      out.innerHTML = `
        <div class="ml-nature-pill">${nature}</div>
        <div class="ml-katex-line">$\\Delta = b^2 - 4ac = ${toFrac(D)}$</div>
        <div class="ml-katex-line">Roots: $${rootsLatex}$</div>
        <div class="ml-katex-line">Vertex: $(${toLatexFrac(vx)},\\, ${toLatexFrac(vy)})$ · Axis: $x = ${toLatexFrac(vx)}$</div>
        <div class="ml-katex-line">$\\alpha + \\beta = ${toLatexFrac(sumR)}$, $\\quad \\alpha\\beta = ${toLatexFrac(prodR)}$</div>
      `;
      renderMathInElementSafe(out);
    };

    [qa, qb, qc].forEach(el => { el.oninput = solve; });
    this.root.querySelector('#ml-quad-plot').onclick = () => {
      this.onPlotInGraph('a*x^2 + b*x + c', '0', {
        a: parseFloat(qa.value) || 1,
        b: parseFloat(qb.value) || 0,
        c: parseFloat(qc.value) || 0,
      });
    };
    this.root.querySelector('#ml-quad-insert').onclick = () => {
      if (lastLatex) this.onInsertNote(lastLatex);
    };
    solve();
  }

  // ---- 3. MATRIX & LINEAR SYSTEM SOLVER ----
  wireMatrix() {
    this.matA = [[2, 1, -1], [-3, -1, 2], [-2, 1, 2]];
    this.vecB = [8, -11, -3];
    this.lastMatLatex = '';

    const buildGrids = () => {
      const n = this.matSize;
      const ga = this.root.querySelector('#ml-mat-a');
      const gb = this.root.querySelector('#ml-vec-b');
      ga.style.gridTemplateColumns = `repeat(${n}, 1fr)`;
      ga.innerHTML = '';
      gb.innerHTML = '';

      for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) {
          const inp = document.createElement('input');
          inp.type = 'number';
          inp.step = '1';
          inp.value = String(this.matA[r]?.[c] ?? (r === c ? 1 : 0));
          inp.dataset.r = r;
          inp.dataset.c = c;
          ga.appendChild(inp);
        }
        const bi = document.createElement('input');
        bi.type = 'number';
        bi.step = '1';
        bi.value = String(this.vecB[r] ?? 0);
        bi.dataset.r = r;
        gb.appendChild(bi);
      }
    };

    const readGrids = () => {
      const n = this.matSize;
      const A = Array.from({ length: n }, () => Array(n).fill(0));
      const b = Array(n).fill(0);
      this.root.querySelectorAll('#ml-mat-a input').forEach(inp => {
        A[parseInt(inp.dataset.r, 10)][parseInt(inp.dataset.c, 10)] = parseFloat(inp.value) || 0;
      });
      this.root.querySelectorAll('#ml-vec-b input').forEach(inp => {
        b[parseInt(inp.dataset.r, 10)] = parseFloat(inp.value) || 0;
      });
      return { A, b };
    };

    const det2 = M => M[0][0] * M[1][1] - M[0][1] * M[1][0];
    const det3 = M =>
      M[0][0] * (M[1][1] * M[2][2] - M[1][2] * M[2][1]) -
      M[0][1] * (M[1][0] * M[2][2] - M[1][2] * M[2][0]) +
      M[0][2] * (M[1][0] * M[2][1] - M[1][1] * M[2][0]);
    const detN = M => (M.length === 2 ? det2(M) : det3(M));

    const replaceCol = (A, col, b) => A.map((row, r) => row.map((v, c) => (c === col ? b[r] : v)));

    const solve = () => {
      const { A, b } = readGrids();
      const n = this.matSize;
      const D = detN(A);
      const out = this.root.querySelector('#ml-mat-out');

      const deltas = [];
      for (let c = 0; c < n; c++) deltas.push(detN(replaceCol(A, c, b)));

      let invHtml = '';
      let solHtml = '';
      let latexSummary = `$\\det(A) = ${toFrac(D)}$`;

      if (Math.abs(D) > 1e-9) {
        // Compute exact inverse
        let inv = [];
        if (n === 2) {
          inv = [
            [A[1][1] / D, -A[0][1] / D],
            [-A[1][0] / D, A[0][0] / D],
          ];
        } else {
          inv = Array.from({ length: 3 }, () => Array(3).fill(0));
          for (let r = 0; r < 3; r++) {
            for (let c = 0; c < 3; c++) {
              const sub = [];
              for (let rr = 0; rr < 3; rr++) {
                if (rr === r) continue;
                const row = [];
                for (let cc = 0; cc < 3; cc++) if (cc !== c) row.push(A[rr][cc]);
                sub.push(row);
              }
              const cof = ((r + c) % 2 === 0 ? 1 : -1) * det2(sub);
              inv[c][r] = cof / D; // transpose for adjugate
            }
          }
        }
        const invMatTex = `\\begin{pmatrix}${inv.map(row => row.map(toLatexFrac).join(' & ')).join(' \\\\ ')}\\end{pmatrix}`;
        invHtml = `<div class="ml-katex-line">$A^{-1} = ${invMatTex}$</div>`;

        const vars = n === 2 ? ['x', 'y'] : ['x', 'y', 'z'];
        const solParts = vars.map((v, i) => `${v} = \\frac{\\Delta_${v}}{\\Delta} = ${toLatexFrac(deltas[i] / D)}`);
        solHtml = `
          <div class="ml-nature-pill">Unique Solution (Δ ≠ 0 · Cramer's Rule)</div>
          <div class="ml-katex-line">$${vars.map((v, i) => `\\Delta_${v}=${toFrac(deltas[i])}`).join(',\\; ')}$</div>
          <div class="ml-katex-line">$${solParts.join(',\\quad ')}$</div>
        `;
        latexSummary += `\n$A^{-1} = ${invMatTex}$\n$${solParts.join(',\\; ')}$`;
      } else {
        const allZero = deltas.every(d => Math.abs(d) < 1e-9);
        invHtml = `<div class="ml-katex-line" style="color:var(--danger)">Singular matrix ($\\det(A)=0$) — $A^{-1}$ does not exist.</div>`;
        solHtml = allZero
          ? `<div class="ml-nature-pill">Δ = 0 and all Δᵢ = 0 → Infinitely Many Solutions (or check consistency via RREF)</div>`
          : `<div class="ml-nature-pill" style="background:#fee2e2;color:#991b1b">Inconsistent System (Δ = 0, some Δᵢ ≠ 0) → No Solution</div>`;
      }

      this.lastMatLatex = latexSummary;
      out.innerHTML = `<div class="ml-katex-line"><strong>$\\det(A) = ${toFrac(D)}$</strong></div>${invHtml}${solHtml}`;
      renderMathInElementSafe(out);
    };

    this.root.querySelectorAll('[data-msize]').forEach(btn => {
      btn.onclick = () => {
        this.matSize = parseInt(btn.dataset.msize, 10);
        this.root.querySelectorAll('[data-msize]').forEach(b => b.classList.toggle('active', b === btn));
        buildGrids();
        solve();
      };
    });
    this.root.querySelector('#ml-mat-solve').onclick = solve;
    this.root.querySelector('#ml-mat-sample').onclick = () => {
      const rInt = () => Math.floor(Math.random() * 7) - 3;
      this.matA = Array.from({ length: 3 }, () => [rInt(), rInt(), rInt()]);
      this.vecB = [rInt(), rInt(), rInt()];
      buildGrids();
      solve();
    };
    this.root.querySelector('#ml-mat-insert').onclick = () => {
      if (this.lastMatLatex) this.onInsertNote(this.lastMatLatex);
    };

    buildGrids();
    solve();
  }

  // ---- 4. INTERACTIVE 3D VECTOR LAB ----
  wireVector() {
    const ids = ['ax', 'ay', 'az', 'bx', 'by', 'bz'];
    ids.forEach(id => {
      this.root.querySelector(`#ml-${id}`).oninput = () => this.renderVector3D();
    });

    const canvas = this.root.querySelector('#ml-vec-canvas');
    let drag = false, lx = 0, ly = 0;
    canvas.onpointerdown = ev => {
      drag = true; lx = ev.clientX; ly = ev.clientY;
      canvas.setPointerCapture(ev.pointerId);
    };
    canvas.onpointermove = ev => {
      if (!drag) return;
      this.vecAngles.yaw += (ev.clientX - lx) * 0.012;
      this.vecAngles.pitch = Math.max(-1.2, Math.min(1.2, this.vecAngles.pitch + (ev.clientY - ly) * 0.012));
      lx = ev.clientX; ly = ev.clientY;
      this.renderVector3D();
    };
    const end = ev => { drag = false; try { canvas.releasePointerCapture(ev.pointerId); } catch {} };
    canvas.onpointerup = end;
    canvas.onpointercancel = end;

    this.root.querySelector('#ml-vec-insert').onclick = () => {
      if (this.lastVecLatex) this.onInsertNote(this.lastVecLatex);
    };

    this.renderVector3D();
  }

  renderVector3D() {
    const g = id => parseFloat(this.root.querySelector(`#ml-${id}`)?.value) || 0;
    const a = [g('ax'), g('ay'), g('az')];
    const b = [g('bx'), g('by'), g('bz')];
    const dot = a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const cross = [
      a[1] * b[2] - a[2] * b[1],
      a[2] * b[0] - a[0] * b[2],
      a[0] * b[1] - a[1] * b[0],
    ];
    const magA = Math.hypot(...a);
    const magB = Math.hypot(...b);
    const magC = Math.hypot(...cross);
    const cosT = (magA * magB) > 1e-9 ? Math.max(-1, Math.min(1, dot / (magA * magB))) : 0;
    const deg = (Math.acos(cosT) * 180) / Math.PI;
    const projScalar = magB > 1e-9 ? dot / magB : 0;
    const triArea = 0.5 * magC;

    this.lastVecLatex = `$\\vec{a}=(${a.join(',')}),\\; \\vec{b}=(${b.join(',')})$\n$\\vec{a}\\cdot\\vec{b}=${toFrac(dot)}$, $\\vec{a}\\times\\vec{b}=(${cross.map(toFrac).join(',')})$\n$\\theta = ${deg.toFixed(1)}^\\circ$, $\\text{Area}(\\triangle OAB) = ${triArea.toFixed(2)}$`;

    const out = this.root.querySelector('#ml-vec-out');
    if (out) {
      out.innerHTML = `
        <div class="ml-katex-line">$|\\vec{a}| = ${magA.toFixed(3)}$, $\\quad |\\vec{b}| = ${magB.toFixed(3)}$</div>
        <div class="ml-katex-line">$\\vec{a}\\cdot\\vec{b} = ${toFrac(dot)}$ ${Math.abs(dot) < 1e-9 && magA > 0 && magB > 0 ? '<strong style="color:var(--success)">(⊥ Perpendicular!)</strong>' : ''}</div>
        <div class="ml-katex-line">$\\vec{a}\\times\\vec{b} = (${cross.map(toFrac).join(',\\,')})$, $|\\vec{a}\\times\\vec{b}|=${magC.toFixed(2)}$</div>
        <div class="ml-katex-line">Angle $\\theta = ${deg.toFixed(2)}^\\circ$ · $\\text{proj}_{\\vec{b}}\\vec{a} = ${projScalar.toFixed(3)}$ · $\\triangle = ${triArea.toFixed(2)}$</div>
      `;
      renderMathInElementSafe(out);
    }

    // Draw rotatable 3D perspective canvas
    const canvas = this.root.querySelector('#ml-vec-canvas');
    if (!canvas) return;
    const w = canvas.width, h = canvas.height;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, w, h);

    const maxComp = Math.max(3, ...a.map(Math.abs), ...b.map(Math.abs), ...cross.map(v => Math.abs(v) * 0.55));
    const scale = 68 / maxComp;
    const { yaw, pitch } = this.vecAngles;
    const cy = Math.cos(yaw), sy = Math.sin(yaw);
    const cp = Math.cos(pitch), sp = Math.sin(pitch);

    const proj = ([x, y, z]) => {
      // Right-handed math axes (z up)
      const xr = x * cy - y * sy;
      const yr = x * sy + y * cy;
      const zr = z * cp - yr * sp;
      return [w / 2 + xr * scale, h / 2 - zr * scale];
    };

    const drawArrow = (vec, color, label, dashed = false) => {
      const [x0, y0] = proj([0, 0, 0]);
      const [x1, y1] = proj(vec);
      ctx.save();
      ctx.strokeStyle = color;
      ctx.fillStyle = color;
      ctx.lineWidth = dashed ? 1.2 : 2.5;
      if (dashed) ctx.setLineDash([4, 4]);
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
      const ang = Math.atan2(y1 - y0, x1 - x0);
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x1 - 8 * Math.cos(ang - 0.45), y1 - 8 * Math.sin(ang - 0.45));
      ctx.lineTo(x1 - 8 * Math.cos(ang + 0.45), y1 - 8 * Math.sin(ang + 0.45));
      ctx.closePath(); ctx.fill();
      if (label) {
        ctx.font = '700 11px -apple-system, sans-serif';
        ctx.fillText(label, x1 + 5, y1 - 4);
      }
      ctx.restore();
    };

    // Axes
    const axLen = maxComp * 0.9;
    drawArrow([axLen, 0, 0], '#475569', 'x', true);
    drawArrow([0, axLen, 0], '#475569', 'y', true);
    drawArrow([0, 0, axLen], '#475569', 'z', true);

    // Parallelogram between a and b
    const pO = proj([0, 0, 0]);
    const pA = proj(a);
    const pB = proj(b);
    const pAB = proj([a[0] + b[0], a[1] + b[1], a[2] + b[2]]);
    ctx.fillStyle = 'rgba(59, 130, 246, 0.16)';
    ctx.beginPath();
    ctx.moveTo(...pO); ctx.lineTo(...pA); ctx.lineTo(...pAB); ctx.lineTo(...pB);
    ctx.closePath(); ctx.fill();

    // Vectors
    drawArrow(a, '#60a5fa', 'a');
    drawArrow(b, '#f87171', 'b');
    if (magC > 0.05) {
      drawArrow(cross.map(v => v * 0.55), '#34d399', 'a × b');
    }
  }
}
