// Interactive 2D Graphing, Parameter Sliders, Tangent & Definite Integral Explorer
// Designed specifically for HKDSE M0 Core & M2 Algebra/Calculus chapters.

export function compileMathExpr(raw) {
  if (!raw || !raw.trim()) return null;
  let expr = raw.trim()
    .replace(/−/g, '-')
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/π/g, 'pi')
    .replace(/\^/g, '**');

  // Safe implicit multiplication: 2x -> 2*x, 2( -> 2*(, )x -> )*x, )( -> )*(, x( -> x*(
  // Preserve function names before inserting '*'
  const fnNames = ['asin', 'acos', 'atan', 'sqrt', 'cbrt', 'abs', 'floor', 'ceil', 'sign', 'log10', 'log2', 'log', 'ln', 'exp', 'sin', 'cos', 'tan', 'csc', 'sec', 'cot'];
  // Token-safe implicit multiplication
  expr = expr
    .replace(/(\d)(?=[a-zA-Z(])/g, '$1*')
    .replace(/\)(?=[a-zA-Z0-9(])/g, ')*');

  // Insert * between single variable letters (x,a,b,c,h,k) and '(' ONLY if not a known function name
  expr = expr.replace(/([a-zA-Z_][a-zA-Z0-9_]*)\s*\(/g, (m, name) => {
    if (fnNames.includes(name.toLowerCase())) return `${name.toLowerCase()}(`;
    // e.g., a(x-h) -> a*(x-h)
    return `${name}*(`;
  });

  // Security whitelist check: only math identifiers, numbers, operators, parens, spaces, dots, commas
  const stripped = expr.replace(/\b(asin|acos|atan|sqrt|cbrt|abs|floor|ceil|sign|log10|log2|log|ln|exp|sin|cos|tan|csc|sec|cot|pi|e|x|a|b|c|h|k)\b/gi, '');
  if (/[^0-9+\-*/().,\s]/.test(stripped)) {
    return null;
  }

  try {
    const fn = new Function(
      'x', 'a', 'b', 'c', 'h', 'k',
      `const pi = Math.PI, e = Math.E;
       const sin = Math.sin, cos = Math.cos, tan = Math.tan;
       const csc = v => 1 / Math.sin(v), sec = v => 1 / Math.cos(v), cot = v => 1 / Math.tan(v);
       const asin = Math.asin, acos = Math.acos, atan = Math.atan;
       const sqrt = Math.sqrt, cbrt = Math.cbrt, abs = Math.abs;
       const floor = Math.floor, ceil = Math.ceil, sign = Math.sign;
       const exp = Math.exp, ln = Math.log, log = Math.log10, log10 = Math.log10, log2 = Math.log2;
       return (${expr});`
    );
    // Quick sanity test
    fn(1, 1, 1, 0, 0, 0);
    return fn;
  } catch {
    return null;
  }
}

export const CHAPTER_GRAPH_PRESETS = {
  'm0-ch-01': {
    title: 'Quadratic Roots & Discriminant Δ = b² − 4ac',
    f1: 'a*x^2 + b*x + c',
    f2: '0',
    params: { a: 1, b: -2, c: -3, h: 0, k: 0 },
    view: { cx: 1, cy: 0, scale: 42 },
    tangent: false, integral: false,
  },
  'm0-ch-02': {
    title: 'Straight Lines: Slope & Perpendicularity',
    f1: 'a*x + c',
    f2: '(-1/a)*x + b',
    params: { a: 2, b: 3, c: -1, h: 0, k: 0 },
    view: { cx: 0, cy: 1, scale: 44 },
    tangent: false, integral: false,
  },
  'm0-ch-04': {
    title: 'Quadratic Vertex Form y = a(x − h)² + k',
    f1: 'a*(x - h)^2 + k',
    f2: '',
    params: { a: 1, b: 0, c: 0, h: 2, k: -3 },
    view: { cx: 2, cy: 0, scale: 42 },
    tangent: true, integral: false,
  },
  'm0-ch-05': {
    title: 'Cubic Polynomial & Roots',
    f1: 'a*x^3 + b*x^2 + c*x + k',
    f2: '',
    params: { a: 0.5, b: -1, c: -2, h: 0, k: 1 },
    view: { cx: 0.5, cy: 0, scale: 46 },
    tangent: true, integral: false,
  },
  'm0-ch-08': {
    title: 'Rational Function & Asymptote',
    f1: '(a*x + b)/(x - h)',
    f2: 'a',
    params: { a: 1, b: 2, c: 0, h: 2, k: 0 },
    view: { cx: 2, cy: 1, scale: 38 },
    tangent: false, integral: false,
  },
  'm0-ch-10-11': {
    title: 'Exponential & Logarithmic Mirror (y = x)',
    f1: 'a^x',
    f2: 'ln(x)/ln(a)',
    params: { a: 2, b: 1, c: 0, h: 0, k: 0 },
    view: { cx: 2, cy: 2, scale: 44 },
    tangent: false, integral: false,
  },
  'm0-ch-14': {
    title: 'Graphical Method: Curve Intersections',
    f1: 'x^2 - 2*x - 3',
    f2: 'a*x + c',
    params: { a: 1, b: 0, c: -1, h: 0, k: 0 },
    view: { cx: 1, cy: 0, scale: 42 },
    tangent: false, integral: false,
  },
  'm0-ch-17': {
    title: 'Circle Equation (x − h)² + (y − k)² = a²',
    f1: 'k + sqrt(a^2 - (x - h)^2)',
    f2: 'k - sqrt(a^2 - (x - h)^2)',
    params: { a: 3, b: 0, c: 0, h: 1, k: 1 },
    view: { cx: 1, cy: 1, scale: 44 },
    tangent: false, integral: false,
  },
  'm0-ch-24': {
    title: 'Circle & Tangent Line Exploration',
    f1: 'sqrt(a^2 - x^2)',
    f2: '-sqrt(a^2 - x^2)',
    params: { a: 3, b: 0, c: 0, h: 0, k: 0 },
    view: { cx: 0, cy: 0, scale: 48 },
    tangent: true, integral: false,
  },
  'm0-ch-25': {
    title: 'Circle & Line Intersection (Δ Condition)',
    f1: 'k + sqrt(a^2 - (x - h)^2)',
    f2: 'b*x + c',
    params: { a: 3, b: 1, c: 0, h: 0, k: 0 },
    view: { cx: 0, cy: 0, scale: 46 },
    tangent: false, integral: false,
  },
  'm0-ch-26': {
    title: 'Graph Transformation: f(x) vs a·f(b(x−h))+k',
    f1: 'a*sin(b*(x - h)) + k',
    f2: 'sin(x)',
    params: { a: 2, b: 1, c: 0, h: 1, k: 0.5 },
    view: { cx: 0, cy: 0, scale: 44 },
    tangent: false, integral: false,
  },
  'm2-ch-3': {
    title: 'Trigonometric Graphs: a·sin(bx + c) + k',
    f1: 'a*sin(b*x + c) + k',
    f2: 'cos(x)',
    params: { a: 2, b: 1, c: 0, h: 0, k: 0 },
    view: { cx: 0, cy: 0, scale: 46 },
    tangent: true, integral: false,
  },
  'm2-ch-4': {
    title: 'Classic Limit: lim(x→0) sin(ax)/x = a',
    f1: 'sin(a*x)/x',
    f2: 'a',
    params: { a: 2, b: 1, c: 0, h: 0, k: 0 },
    view: { cx: 0, cy: 1.5, scale: 48 },
    tangent: false, integral: false,
  },
  'm2-ch-5': {
    title: 'Differentiation: Curve f(x), Tangent & f\'(x)',
    f1: '0.25*x^3 - 1.5*x + c',
    f2: '',
    params: { a: 1, b: 0, c: 0.5, h: 0, k: 0 },
    view: { cx: 0, cy: 0, scale: 46 },
    tangent: true, showDeriv: true, integral: false,
  },
  'm2-ch-6': {
    title: 'Applications of Diff: Extrema, Inflection & Tangents',
    f1: 'a*x^3 - 3*x + k',
    f2: '',
    params: { a: 1, b: 0, c: 0, h: 0, k: 0 },
    view: { cx: 0, cy: 0, scale: 46 },
    tangent: true, showDeriv: true, integral: false,
  },
  'm2-ch-7': {
    title: 'Antiderivative Family F(x) + C vs f(x)',
    f1: 'x^2 - 1',
    f2: '(1/3)*x^3 - x + c',
    params: { a: 1, b: 0, c: 1, h: 0, k: 0 },
    view: { cx: 0, cy: 0, scale: 44 },
    tangent: false, integral: true, intA: -1, intB: 2,
  },
  'm2-ch-8': {
    title: 'Definite Integral & Riemann Sum Explorer',
    f1: 'a*sin(x) + 1.5',
    f2: '',
    params: { a: 1, b: 1, c: 0, h: 0, k: 0 },
    view: { cx: 1.6, cy: 1, scale: 52 },
    tangent: false, integral: true, intA: 0, intB: 3.14,
  },
  'm2-ch-9': {
    title: 'Area Between Curves & Volume of Revolution',
    f1: '4 - x^2',
    f2: 'x + 2',
    params: { a: 1, b: 0, c: 0, h: 0, k: 0 },
    view: { cx: 0, cy: 2, scale: 46 },
    tangent: false, integral: true, intA: -2, intB: 1,
  },
};

export class GraphLabController {
  constructor({ rootEl, onPinSnapshot, onInsertFormula }) {
    this.root = rootEl;
    this.onPinSnapshot = onPinSnapshot || (() => {});
    this.onInsertFormula = onInsertFormula || (() => {});

    this.state = {
      f1Str: 'a*(x - h)^2 + k',
      f2Str: 'sin(x)',
      params: { a: 1, b: 1, c: 0, h: 0, k: -1 },
      view: { cx: 0, cy: 0, scale: 46 },
      showTangent: true,
      showNormal: false,
      showDeriv: false,
      tangentX: 1.0,
      showIntegral: false,
      intA: -1,
      intB: 2,
      riemannMode: 'exact', // exact | left | right | mid | trap
      riemannN: 10,
      hoverWorld: null,
      dragging: false,
      draggingTangent: false,
      lastMouse: null,
    };

    this.fn1 = null;
    this.fn2 = null;
    this.buildUI();
    this.recompile();
  }

  buildUI() {
    this.root.innerHTML = `
      <div class="gl-wrap">
        <div class="gl-preset-bar">
          <select id="gl-preset-select" class="gl-select" title="Load HKDSE Chapter Preset">
            <option value="">✨ Chapter Presets...</option>
            ${Object.entries(CHAPTER_GRAPH_PRESETS).map(([id, p]) => `<option value="${id}">${p.title}</option>`).join('')}
          </select>
          <button class="btn btn-ghost btn-xs" id="gl-reset-view" title="Reset Zoom & Pan">⌖ Reset</button>
          <button class="btn btn-primary btn-xs" id="gl-pin-page" title="Stamp this live graph onto your current note page">📌 Pin to Page</button>
        </div>

        <div class="gl-expr-rows">
          <div class="gl-expr-row">
            <span class="gl-swatch" style="background:#1D4ED8"></span>
            <label class="gl-fn-label">f(x) =</label>
            <input id="gl-f1" class="gl-input" value="${this.state.f1Str}" placeholder="e.g. a*(x-h)^2 + k, sin(b*x)" />
          </div>
          <div class="gl-expr-row">
            <span class="gl-swatch" style="background:#C81E1E"></span>
            <label class="gl-fn-label">g(x) =</label>
            <input id="gl-f2" class="gl-input" value="${this.state.f2Str}" placeholder="Optional second curve..." />
          </div>
        </div>

        <div class="gl-canvas-box">
          <canvas id="gl-canvas"></canvas>
          <div id="gl-coords-pill" class="gl-coords-pill">Drag to pan · Wheel to zoom</div>
          <div class="gl-zoom-mini">
            <button id="gl-zoom-in" title="Zoom In">+</button>
            <button id="gl-zoom-out" title="Zoom Out">−</button>
          </div>
        </div>

        <!-- Interactive Parameter Sliders -->
        <div class="gl-sliders-card">
          <div class="gl-section-head">
            <span>Parameter Sliders (live drag)</span>
            <button class="btn btn-ghost btn-xs" id="gl-animate-a">▶ Play a</button>
          </div>
          <div class="gl-sliders-grid" id="gl-sliders-grid"></div>
        </div>

        <!-- Calculus Mode Controls -->
        <div class="gl-calc-card">
          <div class="gl-toggle-row">
            <label class="gl-check"><input type="checkbox" id="gl-chk-tangent" checked /> Tangent / Slope</label>
            <label class="gl-check"><input type="checkbox" id="gl-chk-normal" /> Normal</label>
            <label class="gl-check"><input type="checkbox" id="gl-chk-deriv" /> f'(x) Curve</label>
            <label class="gl-check"><input type="checkbox" id="gl-chk-integral" /> ∫ Integral</label>
          </div>

          <div id="gl-tangent-box" class="gl-subbox">
            <div class="gl-slider-inline">
              <span>x₀ = <strong id="gl-tx-val">1.00</strong></span>
              <input id="gl-tx-slider" type="range" min="-6" max="6" step="0.05" value="1" />
            </div>
            <div id="gl-tangent-readout" class="gl-readout"></div>
          </div>

          <div id="gl-integral-box" class="gl-subbox hidden">
            <div class="gl-int-bounds">
              <label>a <input id="gl-int-a" type="number" step="0.25" value="-1" /></label>
              <label>b <input id="gl-int-b" type="number" step="0.25" value="2" /></label>
              <select id="gl-riemann-mode">
                <option value="exact">Exact Area</option>
                <option value="left">Left Riemann</option>
                <option value="right">Right Riemann</option>
                <option value="mid">Midpoint</option>
                <option value="trap">Trapezoidal</option>
              </select>
              <label>n=<span id="gl-n-val">10</span> <input id="gl-riemann-n" type="range" min="2" max="48" value="10" style="width:60px" /></label>
            </div>
            <div id="gl-integral-readout" class="gl-readout"></div>
          </div>
        </div>
      </div>
    `;

    this.canvas = this.root.querySelector('#gl-canvas');
    this.coordsPill = this.root.querySelector('#gl-coords-pill');
    this.buildSliders();
    this.wireEvents();
  }

  buildSliders() {
    const grid = this.root.querySelector('#gl-sliders-grid');
    grid.innerHTML = '';
    const defs = [
      { key: 'a', min: -5, max: 5, step: 0.1 },
      { key: 'b', min: -5, max: 5, step: 0.1 },
      { key: 'c', min: -5, max: 5, step: 0.1 },
      { key: 'h', min: -5, max: 5, step: 0.1 },
      { key: 'k', min: -5, max: 5, step: 0.1 },
    ];
    for (const d of defs) {
      const row = document.createElement('div');
      row.className = 'gl-param-item';
      row.innerHTML = `
        <span class="gl-param-name">${d.key} = <strong data-pval="${d.key}">${Number(this.state.params[d.key]).toFixed(1)}</strong></span>
        <input type="range" data-pkey="${d.key}" min="${d.min}" max="${d.max}" step="${d.step}" value="${this.state.params[d.key]}" />
      `;
      const inp = row.querySelector('input');
      inp.oninput = () => {
        this.state.params[d.key] = parseFloat(inp.value);
        row.querySelector(`[data-pval="${d.key}"]`).textContent = this.state.params[d.key].toFixed(1);
        this.render();
      };
      grid.appendChild(row);
    }
  }

  syncControlsFromState() {
    this.root.querySelector('#gl-f1').value = this.state.f1Str;
    this.root.querySelector('#gl-f2').value = this.state.f2Str;
    for (const [k, v] of Object.entries(this.state.params)) {
      const inp = this.root.querySelector(`input[data-pkey="${k}"]`);
      const lbl = this.root.querySelector(`[data-pval="${k}"]`);
      if (inp) inp.value = String(v);
      if (lbl) lbl.textContent = Number(v).toFixed(1);
    }
    this.root.querySelector('#gl-chk-tangent').checked = this.state.showTangent;
    this.root.querySelector('#gl-chk-normal').checked = this.state.showNormal;
    this.root.querySelector('#gl-chk-deriv').checked = this.state.showDeriv;
    this.root.querySelector('#gl-chk-integral').checked = this.state.showIntegral;
    this.root.querySelector('#gl-tangent-box').classList.toggle('hidden', !this.state.showTangent);
    this.root.querySelector('#gl-integral-box').classList.toggle('hidden', !this.state.showIntegral);
    this.root.querySelector('#gl-int-a').value = String(this.state.intA);
    this.root.querySelector('#gl-int-b').value = String(this.state.intB);
    this.root.querySelector('#gl-tx-slider').value = String(this.state.tangentX);
    this.root.querySelector('#gl-tx-val').textContent = this.state.tangentX.toFixed(2);
  }

  loadPreset(chapterId) {
    const p = CHAPTER_GRAPH_PRESETS[chapterId];
    if (!p) return false;
    this.state.f1Str = p.f1;
    this.state.f2Str = p.f2 || '';
    this.state.params = { ...p.params };
    this.state.view = { ...p.view };
    this.state.showTangent = Boolean(p.tangent);
    this.state.showDeriv = Boolean(p.showDeriv);
    this.state.showIntegral = Boolean(p.integral);
    if (p.intA !== undefined) this.state.intA = p.intA;
    if (p.intB !== undefined) this.state.intB = p.intB;
    this.state.tangentX = 1.0;
    const sel = this.root.querySelector('#gl-preset-select');
    if (sel) sel.value = chapterId;
    this.syncControlsFromState();
    this.recompile();
    return true;
  }

  plotCustom(f1Str, f2Str = '', params = null) {
    this.state.f1Str = f1Str;
    this.state.f2Str = f2Str;
    if (params) this.state.params = { ...this.state.params, ...params };
    this.syncControlsFromState();
    this.recompile();
  }

  recompile() {
    this.fn1 = compileMathExpr(this.state.f1Str);
    this.fn2 = compileMathExpr(this.state.f2Str);
    this.root.querySelector('#gl-f1').classList.toggle('input-err', Boolean(this.state.f1Str.trim()) && !this.fn1);
    this.root.querySelector('#gl-f2').classList.toggle('input-err', Boolean(this.state.f2Str.trim()) && !this.fn2);
    this.render();
  }

  evalFn(fn, x) {
    if (!fn) return NaN;
    const { a, b, c, h, k } = this.state.params;
    try {
      const y = fn(x, a, b, c, h, k);
      return Number.isFinite(y) ? y : NaN;
    } catch {
      return NaN;
    }
  }

  deriv1(x) {
    const eps = 1e-4;
    const y1 = this.evalFn(this.fn1, x - eps);
    const y2 = this.evalFn(this.fn1, x + eps);
    if (!Number.isFinite(y1) || !Number.isFinite(y2)) return NaN;
    return (y2 - y1) / (2 * eps);
  }

  wireEvents() {
    const f1In = this.root.querySelector('#gl-f1');
    const f2In = this.root.querySelector('#gl-f2');
    f1In.oninput = () => { this.state.f1Str = f1In.value; this.recompile(); };
    f2In.oninput = () => { this.state.f2Str = f2In.value; this.recompile(); };

    this.root.querySelector('#gl-preset-select').onchange = e => {
      if (e.target.value) this.loadPreset(e.target.value);
    };
    this.root.querySelector('#gl-reset-view').onclick = () => {
      this.state.view = { cx: 0, cy: 0, scale: 46 };
      this.render();
    };
    this.root.querySelector('#gl-zoom-in').onclick = () => {
      this.state.view.scale = Math.min(260, this.state.view.scale * 1.25);
      this.render();
    };
    this.root.querySelector('#gl-zoom-out').onclick = () => {
      this.state.view.scale = Math.max(10, this.state.view.scale / 1.25);
      this.render();
    };

    // Parameter a play/pause animation
    let animRaf = null;
    const playBtn = this.root.querySelector('#gl-animate-a');
    playBtn.onclick = () => {
      if (animRaf) {
        cancelAnimationFrame(animRaf);
        animRaf = null;
        playBtn.textContent = '▶ Play a';
        return;
      }
      playBtn.textContent = '⏸ Stop a';
      let dir = 1;
      const step = () => {
        let val = this.state.params.a + dir * 0.035;
        if (val >= 4) { val = 4; dir = -1; }
        if (val <= -4) { val = -4; dir = 1; }
        this.state.params.a = val;
        const inp = this.root.querySelector('input[data-pkey="a"]');
        const lbl = this.root.querySelector('[data-pval="a"]');
        if (inp) inp.value = String(val);
        if (lbl) lbl.textContent = val.toFixed(1);
        this.render();
        animRaf = requestAnimationFrame(step);
      };
      animRaf = requestAnimationFrame(step);
    };

    // Checkboxes & Calculus controls
    const bindChk = (sel, prop, boxSel) => {
      const el = this.root.querySelector(sel);
      el.onchange = () => {
        this.state[prop] = el.checked;
        if (boxSel) this.root.querySelector(boxSel).classList.toggle('hidden', !el.checked);
        this.render();
      };
    };
    bindChk('#gl-chk-tangent', 'showTangent', '#gl-tangent-box');
    bindChk('#gl-chk-normal', 'showNormal', null);
    bindChk('#gl-chk-deriv', 'showDeriv', null);
    bindChk('#gl-chk-integral', 'showIntegral', '#gl-integral-box');

    const txSlider = this.root.querySelector('#gl-tx-slider');
    txSlider.oninput = () => {
      this.state.tangentX = parseFloat(txSlider.value);
      this.root.querySelector('#gl-tx-val').textContent = this.state.tangentX.toFixed(2);
      this.render();
    };
    this.root.querySelector('#gl-int-a').oninput = e => { this.state.intA = parseFloat(e.target.value) || 0; this.render(); };
    this.root.querySelector('#gl-int-b').oninput = e => { this.state.intB = parseFloat(e.target.value) || 0; this.render(); };
    this.root.querySelector('#gl-riemann-mode').onchange = e => { this.state.riemannMode = e.target.value; this.render(); };
    this.root.querySelector('#gl-riemann-n').oninput = e => {
      this.state.riemannN = parseInt(e.target.value, 10) || 10;
      this.root.querySelector('#gl-n-val').textContent = String(this.state.riemannN);
      this.render();
    };

    // Pin Snapshot to Note Page!
    this.root.querySelector('#gl-pin-page').onclick = () => {
      const snapUrl = this.exportSnapshotDataUrl();
      if (snapUrl) {
        this.onPinSnapshot({
          dataUrl: snapUrl,
          caption: `f(x) = ${this.state.f1Str}${this.state.f2Str ? `, g(x) = ${this.state.f2Str}` : ''}`,
        });
      }
    };

    // Canvas pan, zoom, hover crosshair, and direct tangent-point dragging!
    const toWorld = (clientX, clientY) => {
      const rect = this.canvas.getBoundingClientRect();
      const px = clientX - rect.left;
      const py = clientY - rect.top;
      const w = rect.width;
      const h = rect.height;
      return {
        x: this.state.view.cx + (px - w / 2) / this.state.view.scale,
        y: this.state.view.cy - (py - h / 2) / this.state.view.scale,
        px, py,
      };
    };

    this.canvas.onwheel = ev => {
      ev.preventDefault();
      const before = toWorld(ev.clientX, ev.clientY);
      const factor = ev.deltaY < 0 ? 1.14 : 1 / 1.14;
      this.state.view.scale = Math.max(10, Math.min(280, this.state.view.scale * factor));
      const after = toWorld(ev.clientX, ev.clientY);
      this.state.view.cx += before.x - after.x;
      this.state.view.cy += before.y - after.y;
      this.render();
    };

    this.canvas.onpointerdown = ev => {
      const wpt = toWorld(ev.clientX, ev.clientY);
      this.canvas.setPointerCapture(ev.pointerId);
      // Check if grabbing the glowing tangent handle directly!
      if (this.state.showTangent && this.fn1) {
        const ty = this.evalFn(this.fn1, this.state.tangentX);
        if (Number.isFinite(ty)) {
          const rect = this.canvas.getBoundingClientRect();
          const tpx = rect.width / 2 + (this.state.tangentX - this.state.view.cx) * this.state.view.scale;
          const tpy = rect.height / 2 - (ty - this.state.view.cy) * this.state.view.scale;
          if (Math.hypot(wpt.px - tpx, wpt.py - tpy) < 18) {
            this.state.draggingTangent = true;
            return;
          }
        }
      }
      this.state.dragging = true;
      this.state.lastMouse = { x: ev.clientX, y: ev.clientY };
    };

    this.canvas.onpointermove = ev => {
      const wpt = toWorld(ev.clientX, ev.clientY);
      this.state.hoverWorld = wpt;
      if (this.state.draggingTangent) {
        this.state.tangentX = Math.max(-15, Math.min(15, wpt.x));
        txSlider.value = String(Math.max(-6, Math.min(6, this.state.tangentX)));
        this.root.querySelector('#gl-tx-val').textContent = this.state.tangentX.toFixed(2);
        this.render();
        return;
      }
      if (this.state.dragging && this.state.lastMouse) {
        const dx = ev.clientX - this.state.lastMouse.x;
        const dy = ev.clientY - this.state.lastMouse.y;
        this.state.view.cx -= dx / this.state.view.scale;
        this.state.view.cy += dy / this.state.view.scale;
        this.state.lastMouse = { x: ev.clientX, y: ev.clientY };
      }
      const fy = this.evalFn(this.fn1, wpt.x);
      this.coordsPill.textContent = `x = ${wpt.x.toFixed(2)}, y = ${wpt.y.toFixed(2)}${Number.isFinite(fy) ? ` · f(x) = ${fy.toFixed(2)}` : ''}`;
      this.render();
    };

    const endDrag = ev => {
      this.state.dragging = false;
      this.state.draggingTangent = false;
      this.state.lastMouse = null;
      try { this.canvas.releasePointerCapture(ev.pointerId); } catch {}
    };
    this.canvas.onpointerup = endDrag;
    this.canvas.onpointercancel = endDrag;
    this.canvas.onpointerleave = () => {
      this.state.hoverWorld = null;
      this.render();
    };
  }

  resize() {
    this.render();
  }

  exportSnapshotDataUrl() {
    const out = document.createElement('canvas');
    out.width = 640;
    out.height = 460;
    const ctx = out.getContext('2d');
    this.drawScene(ctx, 640, 420);
    // Clean legend banner at bottom
    ctx.fillStyle = '#17324F';
    ctx.fillRect(0, 420, 640, 40);
    ctx.fillStyle = '#ffffff';
    ctx.font = '600 14px -apple-system, sans-serif';
    ctx.textBaseline = 'middle';
    const label = `f(x) = ${this.state.f1Str}${this.state.f2Str ? `   |   g(x) = ${this.state.f2Str}` : ''}`;
    ctx.fillText(label, 14, 440, 612);
    return out.toDataURL('image/png');
  }

  render() {
    const box = this.canvas.parentElement;
    if (!box) return;
    const w = Math.max(260, Math.round(box.clientWidth));
    const h = Math.max(220, Math.round(box.clientHeight));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (this.canvas.width !== Math.round(w * dpr) || this.canvas.height !== Math.round(h * dpr)) {
      this.canvas.width = Math.round(w * dpr);
      this.canvas.height = Math.round(h * dpr);
    }
    const ctx = this.canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.drawScene(ctx, w, h);
    this.updateCalculusReadouts();
  }

  drawScene(ctx, w, h) {
    const { cx, cy, scale } = this.state.view;
    const toPx = x => w / 2 + (x - cx) * scale;
    const toPy = y => h / 2 - (y - cy) * scale;
    const xMin = cx - w / (2 * scale);
    const xMax = cx + w / (2 * scale);
    const yMin = cy - h / (2 * scale);
    const yMax = cy + h / (2 * scale);

    // Background
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);

    // Adaptive grid step
    const rawStep = 60 / scale;
    const mag = Math.pow(10, Math.floor(Math.log10(rawStep)));
    const norm = rawStep / mag;
    const step = norm < 1.5 ? mag : norm < 3.5 ? 2 * mag : norm < 7.5 ? 5 * mag : 10 * mag;

    // Minor grid
    ctx.strokeStyle = '#f1f5f9';
    ctx.lineWidth = 1;
    const minor = step / 2;
    for (let x = Math.floor(xMin / minor) * minor; x <= xMax; x += minor) {
      const px = toPx(x);
      ctx.beginPath(); ctx.moveTo(px, 0); ctx.lineTo(px, h); ctx.stroke();
    }
    for (let y = Math.floor(yMin / minor) * minor; y <= yMax; y += minor) {
      const py = toPy(y);
      ctx.beginPath(); ctx.moveTo(0, py); ctx.lineTo(w, py); ctx.stroke();
    }

    // Major grid
    ctx.strokeStyle = '#e2e8f0';
    for (let x = Math.floor(xMin / step) * step; x <= xMax; x += step) {
      const px = toPx(x);
      ctx.beginPath(); ctx.moveTo(px, 0); ctx.lineTo(px, h); ctx.stroke();
    }
    for (let y = Math.floor(yMin / step) * step; y <= yMax; y += step) {
      const py = toPy(y);
      ctx.beginPath(); ctx.moveTo(0, py); ctx.lineTo(w, py); ctx.stroke();
    }

    // Axes
    const axY = toPy(0);
    const axX = toPx(0);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.6;
    if (axY >= 0 && axY <= h) { ctx.beginPath(); ctx.moveTo(0, axY); ctx.lineTo(w, axY); ctx.stroke(); }
    if (axX >= 0 && axX <= w) { ctx.beginPath(); ctx.moveTo(axX, 0); ctx.lineTo(axX, h); ctx.stroke(); }

    // Tick numbers
    ctx.fillStyle = '#64748b';
    ctx.font = '10.5px ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (let x = Math.floor(xMin / step) * step; x <= xMax; x += step) {
      if (Math.abs(x) < step * 0.01) continue;
      const px = toPx(x);
      const labelY = Math.max(4, Math.min(h - 14, axY + 4));
      ctx.fillText(Number(x.toPrecision(3)).toString(), px, labelY);
    }
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (let y = Math.floor(yMin / step) * step; y <= yMax; y += step) {
      if (Math.abs(y) < step * 0.01) continue;
      const py = toPy(y);
      const labelX = Math.max(24, Math.min(w - 4, axX - 5));
      ctx.fillText(Number(y.toPrecision(3)).toString(), labelX, py);
    }

    // Definite Integral Shaded Area / Riemann Sums
    if (this.state.showIntegral && this.fn1) {
      const a = Math.min(this.state.intA, this.state.intB);
      const b = Math.max(this.state.intA, this.state.intB);
      if (b > a) {
        if (this.state.riemannMode === 'exact') {
          const samples = 240;
          const dx = (b - a) / samples;
          for (let i = 0; i < samples; i++) {
            const x0 = a + i * dx;
            const x1 = x0 + dx;
            const y0 = this.evalFn(this.fn1, x0);
            const y1 = this.evalFn(this.fn1, x1);
            if (!Number.isFinite(y0) || !Number.isFinite(y1)) continue;
            ctx.fillStyle = (y0 + y1) >= 0 ? 'rgba(22, 163, 74, 0.24)' : 'rgba(220, 38, 38, 0.22)';
            ctx.beginPath();
            ctx.moveTo(toPx(x0), toPy(0));
            ctx.lineTo(toPx(x0), toPy(y0));
            ctx.lineTo(toPx(x1), toPy(y1));
            ctx.lineTo(toPx(x1), toPy(0));
            ctx.closePath();
            ctx.fill();
          }
        } else {
          const n = this.state.riemannN;
          const dx = (b - a) / n;
          for (let i = 0; i < n; i++) {
            const xl = a + i * dx;
            const xr = xl + dx;
            if (this.state.riemannMode === 'trap') {
              const yl = this.evalFn(this.fn1, xl);
              const yr = this.evalFn(this.fn1, xr);
              if (!Number.isFinite(yl) || !Number.isFinite(yr)) continue;
              ctx.fillStyle = (yl + yr) >= 0 ? 'rgba(22, 163, 74, 0.26)' : 'rgba(220, 38, 38, 0.24)';
              ctx.strokeStyle = 'rgba(21, 128, 61, 0.75)';
              ctx.lineWidth = 1;
              ctx.beginPath();
              ctx.moveTo(toPx(xl), toPy(0));
              ctx.lineTo(toPx(xl), toPy(yl));
              ctx.lineTo(toPx(xr), toPy(yr));
              ctx.lineTo(toPx(xr), toPy(0));
              ctx.closePath();
              ctx.fill(); ctx.stroke();
            } else {
              const xSample = this.state.riemannMode === 'left' ? xl : this.state.riemannMode === 'right' ? xr : (xl + xr) / 2;
              const ys = this.evalFn(this.fn1, xSample);
              if (!Number.isFinite(ys)) continue;
              const rx = toPx(xl);
              const rw = toPx(xr) - rx;
              const y0p = toPy(0);
              const ysp = toPy(ys);
              ctx.fillStyle = ys >= 0 ? 'rgba(22, 163, 74, 0.26)' : 'rgba(220, 38, 38, 0.24)';
              ctx.strokeStyle = 'rgba(21, 128, 61, 0.75)';
              ctx.lineWidth = 1;
              ctx.fillRect(rx, Math.min(y0p, ysp), rw, Math.abs(ysp - y0p));
              ctx.strokeRect(rx, Math.min(y0p, ysp), rw, Math.abs(ysp - y0p));
            }
          }
        }
        // Bound vertical lines
        ctx.save();
        ctx.strokeStyle = '#15803d';
        ctx.setLineDash([4, 4]);
        ctx.lineWidth = 1.4;
        [a, b].forEach(xb => {
          const px = toPx(xb);
          ctx.beginPath(); ctx.moveTo(px, 0); ctx.lineTo(px, h); ctx.stroke();
        });
        ctx.restore();
      }
    }

    // Plot helper
    const plotCurve = (evalY, color, lineWidth = 2.4, dashed = false) => {
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = lineWidth;
      if (dashed) ctx.setLineDash([6, 4]);
      ctx.beginPath();
      let started = false;
      let prevPy = null;
      const steps = Math.max(360, w * 1.5);
      for (let i = 0; i <= steps; i++) {
        const px = (i / steps) * w;
        const x = cx + (px - w / 2) / scale;
        const y = evalY(x);
        if (!Number.isFinite(y)) { started = false; prevPy = null; continue; }
        const py = toPy(y);
        // Break vertical asymptotes cleanly
        if (prevPy !== null && Math.abs(py - prevPy) > h * 0.85) {
          started = false;
        }
        if (!started) {
          ctx.moveTo(px, py);
          started = true;
        } else {
          ctx.lineTo(px, py);
        }
        prevPy = py;
      }
      ctx.stroke();
      ctx.restore();
    };

    // Derivative f'(x) curve
    if (this.state.showDeriv && this.fn1) {
      plotCurve(x => this.deriv1(x), '#9333ea', 1.8, true);
    }

    // g(x)
    if (this.fn2) {
      plotCurve(x => this.evalFn(this.fn2, x), '#C81E1E', 2.2, false);
    }

    // f(x)
    if (this.fn1) {
      plotCurve(x => this.evalFn(this.fn1, x), '#1D4ED8', 2.6, false);

      // Auto-detect Roots & Turning Points on visible domain
      const specials = [];
      const scanN = 200;
      const dx = (xMax - xMin) / scanN;
      for (let i = 0; i < scanN; i++) {
        const x1 = xMin + i * dx;
        const x2 = x1 + dx;
        const y1 = this.evalFn(this.fn1, x1);
        const y2 = this.evalFn(this.fn1, x2);
        if (Number.isFinite(y1) && Number.isFinite(y2) && y1 * y2 <= 0 && Math.abs(y2 - y1) < 20) {
          const xr = x1 - y1 * (x2 - x1) / ((y2 - y1) || 1);
          specials.push({ x: xr, y: 0, color: '#0f766e', tag: `(${xr.toFixed(2)}, 0)` });
        }
        const d1 = this.deriv1(x1);
        const d2 = this.deriv1(x2);
        if (Number.isFinite(d1) && Number.isFinite(d2) && d1 * d2 < 0 && Math.abs(d2 - d1) < 30) {
          const xe = (x1 + x2) / 2;
          const ye = this.evalFn(this.fn1, xe);
          if (Number.isFinite(ye)) {
            specials.push({ x: xe, y: ye, color: '#d97706', tag: `(${xe.toFixed(2)}, ${ye.toFixed(2)})` });
          }
        }
        if (this.fn2) {
          const g1 = this.evalFn(this.fn2, x1);
          const g2 = this.evalFn(this.fn2, x2);
          if (Number.isFinite(y1) && Number.isFinite(y2) && Number.isFinite(g1) && Number.isFinite(g2)) {
            const diff1 = y1 - g1;
            const diff2 = y2 - g2;
            if (diff1 * diff2 <= 0 && Math.abs(diff2 - diff1) < 20) {
              const xi = x1 - diff1 * (x2 - x1) / ((diff2 - diff1) || 1);
              const yi = this.evalFn(this.fn1, xi);
              if (Number.isFinite(yi)) {
                specials.push({ x: xi, y: yi, color: '#9333ea', tag: `(${xi.toFixed(2)}, ${yi.toFixed(2)})` });
              }
            }
          }
        }
      }

      // Draw special dots
      ctx.font = '600 10px ui-monospace, monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'bottom';
      for (const sp of specials.slice(0, 12)) {
        const px = toPx(sp.x);
        const py = toPy(sp.y);
        if (px < 0 || px > w || py < 0 || py > h) continue;
        ctx.fillStyle = '#fff';
        ctx.strokeStyle = sp.color;
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(px, py, 4.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        if (this.state.hoverWorld && Math.hypot(this.state.hoverWorld.px - px, this.state.hoverWorld.py - py) < 26) {
          ctx.fillStyle = sp.color;
          ctx.fillText(sp.tag, px + 6, py - 5);
        }
      }

      // Tangent & Normal Line at tangentX
      if (this.state.showTangent) {
        const x0 = this.state.tangentX;
        const y0 = this.evalFn(this.fn1, x0);
        const m = this.deriv1(x0);
        if (Number.isFinite(y0) && Number.isFinite(m)) {
          // Tangent line
          ctx.save();
          ctx.strokeStyle = '#ea580c';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(toPx(xMin), toPy(y0 + m * (xMin - x0)));
          ctx.lineTo(toPx(xMax), toPy(y0 + m * (xMax - x0)));
          ctx.stroke();

          // Optional normal line
          if (this.state.showNormal && Math.abs(m) > 1e-4) {
            const mn = -1 / m;
            ctx.strokeStyle = '#0891b2';
            ctx.setLineDash([5, 4]);
            ctx.beginPath();
            ctx.moveTo(toPx(xMin), toPy(y0 + mn * (xMin - x0)));
            ctx.lineTo(toPx(xMax), toPy(y0 + mn * (xMax - x0)));
            ctx.stroke();
          }

          // Glowing draggable point P(x0, y0)
          const ppx = toPx(x0);
          const ppy = toPy(y0);
          ctx.fillStyle = '#ea580c';
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2.5;
          ctx.beginPath(); ctx.arc(ppx, ppy, 6.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.restore();
        }
      }
    }
  }

  updateCalculusReadouts() {
    if (this.state.showTangent && this.fn1) {
      const x0 = this.state.tangentX;
      const y0 = this.evalFn(this.fn1, x0);
      const m = this.deriv1(x0);
      const box = this.root.querySelector('#gl-tangent-readout');
      if (Number.isFinite(y0) && Number.isFinite(m)) {
        const bInt = y0 - m * x0;
        const sign = bInt >= 0 ? '+' : '−';
        box.innerHTML = `
          <div>Point <strong>P(${x0.toFixed(2)}, ${y0.toFixed(2)})</strong> · Slope <strong>f'(x₀) = ${m.toFixed(3)}</strong></div>
          <div>Tangent: <code>y = ${m.toFixed(2)}x ${sign} ${Math.abs(bInt).toFixed(2)}</code> <span style="opacity:.7">(drag orange dot!)</span></div>
        `;
      } else {
        box.textContent = 'Point undefined at x₀';
      }
    }

    if (this.state.showIntegral && this.fn1) {
      const a = this.state.intA;
      const b = this.state.intB;
      const box = this.root.querySelector('#gl-integral-readout');
      // Simpson's rule (200 steps) for high precision
      const N = 200;
      const dx = (b - a) / N;
      let signed = 0;
      let totalAbs = 0;
      let volSq = 0;
      for (let i = 0; i <= N; i++) {
        const x = a + i * dx;
        const y = this.evalFn(this.fn1, x);
        if (!Number.isFinite(y)) continue;
        const w = (i === 0 || i === N) ? 1 : (i % 2 === 1 ? 4 : 2);
        signed += w * y;
        totalAbs += w * Math.abs(y);
        volSq += w * y * y;
      }
      signed = (signed * dx) / 3;
      totalAbs = (totalAbs * Math.abs(dx)) / 3;
      const volume = Math.PI * Math.abs((volSq * dx) / 3);

      // Riemann sum approximation
      let riemann = 0;
      const rn = this.state.riemannN;
      const rdx = (b - a) / rn;
      for (let i = 0; i < rn; i++) {
        const xl = a + i * rdx;
        const xr = xl + rdx;
        if (this.state.riemannMode === 'trap') {
          const yl = this.evalFn(this.fn1, xl) || 0;
          const yr = this.evalFn(this.fn1, xr) || 0;
          riemann += 0.5 * (yl + yr) * rdx;
        } else {
          const xs = this.state.riemannMode === 'left' ? xl : this.state.riemannMode === 'right' ? xr : (xl + xr) / 2;
          riemann += (this.evalFn(this.fn1, xs) || 0) * rdx;
        }
      }

      box.innerHTML = `
        <div>∫<sub>${a}</sub><sup>${b}</sup> f(x)dx = <strong>${signed.toFixed(4)}</strong> · Total Area = <strong>${totalAbs.toFixed(4)}</strong></div>
        <div>${this.state.riemannMode !== 'exact' ? `Riemann (n=${rn}) = <strong>${riemann.toFixed(4)}</strong> · ` : ''}Vol (x-axis) = <strong>${(volume / Math.PI).toFixed(3)}π</strong> (${volume.toFixed(2)})</div>
      `;
    }
  }
}
