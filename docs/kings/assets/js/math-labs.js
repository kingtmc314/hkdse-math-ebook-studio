/* ==========================================================================
   KINGS Academy Interactive Mathematics Visualization Engine (math-labs.js)
   26 mathematically accurate, live interactive HTML5 Canvas laboratories
   covering all 20 KINGS Academy University & College Mathematics courses.
   100% offline, zero external dependencies.
   ========================================================================== */

(function () {
  function setupCanvas(canvas) {
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(360, Math.round(rect.width || 540));
    const h = Math.max(260, Math.round(rect.height || 320));
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, w, h };
  }

  function clear(ctx, w, h) {
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, w, h);
  }

  function drawAxes(ctx, w, h, xmin, xmax, ymin, ymax) {
    const tx = (x) => ((x - xmin) / (xmax - xmin)) * w;
    const ty = (y) => h - ((y - ymin) / (ymax - ymin)) * h;
    ctx.strokeStyle = "#EEF2F7";
    ctx.lineWidth = 1;
    const xstep = Math.pow(10, Math.floor(Math.log10((xmax - xmin) / 5)));
    const ystep = Math.pow(10, Math.floor(Math.log10((ymax - ymin) / 5)));
    for (let x = Math.ceil(xmin / xstep) * xstep; x <= xmax; x += xstep) {
      ctx.beginPath();
      ctx.moveTo(tx(x), 0);
      ctx.lineTo(tx(x), h);
      ctx.stroke();
    }
    for (let y = Math.ceil(ymin / ystep) * ystep; y <= ymax; y += ystep) {
      ctx.beginPath();
      ctx.moveTo(0, ty(y));
      ctx.lineTo(w, ty(y));
      ctx.stroke();
    }
    ctx.strokeStyle = "#7D8DA6";
    ctx.lineWidth = 1.4;
    if (ymin <= 0 && ymax >= 0) {
      ctx.beginPath();
      ctx.moveTo(0, ty(0));
      ctx.lineTo(w, ty(0));
      ctx.stroke();
    }
    if (xmin <= 0 && xmax >= 0) {
      ctx.beginPath();
      ctx.moveTo(tx(0), 0);
      ctx.lineTo(tx(0), h);
      ctx.stroke();
    }
    return { tx, ty };
  }

  function project3D(x, y, z, yaw, pitch, cx, cy, scale) {
    const cyaw = Math.cos(yaw), syaw = Math.sin(yaw);
    const cp = Math.cos(pitch), sp = Math.sin(pitch);
    const x1 = x * cyaw - y * syaw;
    const y1 = x * syaw + y * cyaw;
    const y2 = y1 * cp - z * sp;
    const z2 = y1 * sp + z * cp;
    return { px: cx + x1 * scale, py: cy - z2 * scale, depth: y2 };
  }

  function makeSlider(container, label, min, max, step, value, onChange, fmt) {
    const grp = document.createElement("div");
    grp.className = "lab-ctrl-group";
    const lbl = document.createElement("div");
    lbl.className = "lab-ctrl-label";
    const nameEl = document.createElement("span");
    nameEl.textContent = label;
    const valEl = document.createElement("span");
    valEl.textContent = fmt ? fmt(value) : String(value);
    lbl.append(nameEl, valEl);
    const inp = document.createElement("input");
    inp.type = "range";
    inp.min = min;
    inp.max = max;
    inp.step = step;
    inp.value = value;
    inp.addEventListener("input", () => {
      const v = parseFloat(inp.value);
      valEl.textContent = fmt ? fmt(v) : String(v);
      onChange(v);
    });
    grp.append(lbl, inp);
    container.appendChild(grp);
    return inp;
  }

  function makeSelect(container, label, options, value, onChange) {
    const grp = document.createElement("div");
    grp.className = "lab-ctrl-group";
    const lbl = document.createElement("div");
    lbl.className = "lab-ctrl-label";
    lbl.textContent = label;
    const sel = document.createElement("select");
    options.forEach(([val, text]) => {
      const o = document.createElement("option");
      o.value = val;
      o.textContent = text;
      if (val === value) o.selected = true;
      sel.appendChild(o);
    });
    sel.addEventListener("change", () => onChange(sel.value));
    grp.append(lbl, sel);
    container.appendChild(grp);
    return sel;
  }

  function makeReadout(container) {
    const div = document.createElement("div");
    div.className = "lab-readout";
    container.appendChild(div);
    return div;
  }

  function makeButtons(container, defs) {
    const row = document.createElement("div");
    row.className = "lab-btn-row";
    const btns = {};
    defs.forEach(({ id, label, secondary, onClick }) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "lab-btn" + (secondary ? " secondary" : "");
      b.textContent = label;
      b.addEventListener("click", () => onClick(b));
      row.appendChild(b);
      btns[id] = b;
    });
    container.appendChild(row);
    return btns;
  }

  const LABS = {
    /* 1. FND001: Venn Set Algebra & Logic Truth Explorer */
    venn_logic(canvas, ctrls) {
      let expr = "A_and_B";
      const ops = [
        ["A_and_B", "A ∩ B  (P ∧ Q)"],
        ["A_or_B", "A ∪ B  (P ∨ Q)"],
        ["A_diff_B", "A \\ B  (P ∧ ¬Q)"],
        ["sym_diff", "A Δ B  (P ⊕ Q)"],
        ["impl", "(Aᶜ ∪ B)  (P → Q)"],
        ["demorgan", "(A ∪ B)ᶜ = Aᶜ ∩ Bᶜ"]
      ];
      const tests = {
        A_and_B: (a, b) => a && b,
        A_or_B: (a, b) => a || b,
        A_diff_B: (a, b) => a && !b,
        sym_diff: (a, b) => a !== b,
        impl: (a, b) => !a || b,
        demorgan: (a, b) => !a && !b
      };
      makeSelect(ctrls, "Set / Logical Operation", ops, expr, (v) => { expr = v; draw(); });
      const ro = makeReadout(ctrls);
      function draw() {
        const { ctx, w, h } = setupCanvas(canvas);
        clear(ctx, w, h);
        const cx1 = w * 0.41, cx2 = w * 0.59, cy = h * 0.52, r = Math.min(w, h) * 0.28;
        const step = 4;
        const fn = tests[expr];
        for (let x = 24; x < w - 24; x += step) {
          for (let y = 22; y < h - 22; y += step) {
            const inA = Math.hypot(x - cx1, y - cy) <= r;
            const inB = Math.hypot(x - cx2, y - cy) <= r;
            if (fn(inA, inB)) {
              ctx.fillStyle = "rgba(47, 84, 150, 0.36)";
              ctx.fillRect(x, y, step, step);
            }
          }
        }
        ctx.strokeStyle = "#44546A";
        ctx.lineWidth = 2;
        ctx.strokeRect(24, 22, w - 48, h - 44);
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = "#D91E85";
        ctx.beginPath(); ctx.arc(cx1, cy, r, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = "#0070C0";
        ctx.beginPath(); ctx.arc(cx2, cy, r, 0, Math.PI * 2); ctx.stroke();
        ctx.font = "bold 15px sans-serif";
        ctx.fillStyle = "#D91E85"; ctx.fillText("Set A (P)", cx1 - r * 0.85, cy - r - 6);
        ctx.fillStyle = "#0070C0"; ctx.fillText("Set B (Q)", cx2 + r * 0.2, cy - r - 6);
        ctx.fillStyle = "#44546A"; ctx.fillText("Universal Set U", 34, 40);
        const rows = [[1,1],[1,0],[0,1],[0,0]].map(([p,q]) =>
          `P=${p}, Q=${q}  =>  ${fn(!!p, !!q) ? "TRUE (1)" : "FALSE (0)"}`
        ).join("\n");
        ro.textContent = "Truth Table:\n" + rows;
      }
      draw();
    },

    /* 2. ALG001: AM-GM-HM & Jensen Convexity Visualizer */
    inequality_amgm(canvas, ctrls) {
      let a = 2.0, b = 8.0, t = 0.5;
      makeSlider(ctrls, "Value a", 0.5, 10, 0.1, a, (v) => { a = v; draw(); }, (v) => v.toFixed(1));
      makeSlider(ctrls, "Value b", 0.5, 10, 0.1, b, (v) => { b = v; draw(); }, (v) => v.toFixed(1));
      makeSlider(ctrls, "Weight λ (Jensen)", 0.05, 0.95, 0.05, t, (v) => { t = v; draw(); }, (v) => v.toFixed(2));
      const ro = makeReadout(ctrls);
      function draw() {
        const { ctx, w, h } = setupCanvas(canvas);
        clear(ctx, w, h);
        const { tx, ty } = drawAxes(ctx, w, h, 0, 11, 0, 110);
        // Plot convex curve f(x) = x^2
        ctx.strokeStyle = "#2F5496";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        for (let x = 0; x <= 10.5; x += 0.1) {
          const px = tx(x), py = ty(x * x);
          if (x === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.stroke();
        // Chord between (a, a^2) and (b, b^2)
        const xm = t * a + (1 - t) * b;
        const ymChord = t * a * a + (1 - t) * b * b;
        const ymCurve = xm * xm;
        ctx.strokeStyle = "#D91E85";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(tx(a), ty(a * a));
        ctx.lineTo(tx(b), ty(b * b));
        ctx.stroke();
        // Vertical Jensen gap
        ctx.strokeStyle = "#70AD47";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(tx(xm), ty(ymCurve));
        ctx.lineTo(tx(xm), ty(ymChord));
        ctx.stroke();
        // Points
        [[a, a*a, "#D91E85"], [b, b*b, "#D91E85"], [xm, ymChord, "#C55A11"], [xm, ymCurve, "#70AD47"]].forEach(([x,y,c]) => {
          ctx.fillStyle = c; ctx.beginPath(); ctx.arc(tx(x), ty(y), 5, 0, Math.PI*2); ctx.fill();
        });
        const am = (a + b) / 2, gm = Math.sqrt(a * b), hm = (2 * a * b) / (a + b), qm = Math.sqrt((a*a + b*b)/2);
        ro.textContent =
          `QM = ${qm.toFixed(3)} ≥ AM = ${am.toFixed(3)} ≥ GM = ${gm.toFixed(3)} ≥ HM = ${hm.toFixed(3)}\n` +
          `Jensen (f(x)=x²): f(λa+(1-λ)b) = ${ymCurve.toFixed(2)} ≤ λf(a)+(1-λ)f(b) = ${ymChord.toFixed(2)}`;
      }
      draw();
    },

    /* 3. NUM001: Modular Arithmetic Clock & Power Cycle (Fermat/Euler/RSA) */
    modular_rsa(canvas, ctrls) {
      let n = 13, base = 2, exp = 5;
      makeSlider(ctrls, "Modulus n", 5, 29, 1, n, (v) => { n = v; draw(); });
      makeSlider(ctrls, "Base a", 1, 20, 1, base, (v) => { base = v; draw(); });
      makeSlider(ctrls, "Exponent k", 1, 24, 1, exp, (v) => { exp = v; draw(); });
      const ro = makeReadout(ctrls);
      function gcd(a, b) { return b === 0 ? a : gcd(b, a % b); }
      function phi(m) { let c = 0; for (let i = 1; i <= m; i++) if (gcd(i, m) === 1) c++; return c; }
      function modPow(a, e, m) { let r = 1; a = ((a % m) + m) % m; for (let i = 0; i < e; i++) r = (r * a) % m; return r; }
      function draw() {
        const { ctx, w, h } = setupCanvas(canvas);
        clear(ctx, w, h);
        const cx = w / 2, cy = h / 2, R = Math.min(w, h) * 0.39;
        ctx.strokeStyle = "#CBD5E1";
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.stroke();
        const pt = (k) => {
          const ang = -Math.PI / 2 + (2 * Math.PI * k) / n;
          return [cx + R * Math.cos(ang), cy + R * Math.sin(ang)];
        };
        // Draw modular multiplication chords x -> (base * x) mod n
        ctx.strokeStyle = "rgba(47, 84, 150, 0.42)";
        ctx.lineWidth = 1.4;
        for (let i = 0; i < n; i++) {
          const [x1, y1] = pt(i);
          const [x2, y2] = pt((i * base) % n);
          ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
        }
        // Highlight power trajectory a^0, a^1, ..., a^exp
        let cur = 1 % n;
        ctx.strokeStyle = "#D91E85";
        ctx.lineWidth = 2.4;
        for (let step = 1; step <= exp; step++) {
          const nxt = (cur * base) % n;
          const [x1, y1] = pt(cur), [x2, y2] = pt(nxt);
          ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
          cur = nxt;
        }
        for (let i = 0; i < n; i++) {
          const [x, y] = pt(i);
          ctx.fillStyle = i === cur ? "#D91E85" : "#2F5496";
          ctx.beginPath(); ctx.arc(x, y, i === cur ? 6 : 3.5, 0, Math.PI * 2); ctx.fill();
          const ang = -Math.PI / 2 + (2 * Math.PI * i) / n;
          ctx.fillStyle = "#1C2430";
          ctx.font = "11px sans-serif";
          ctx.textAlign = "center";
          ctx.fillText(String(i), cx + (R + 16) * Math.cos(ang), cy + (R + 16) * Math.sin(ang) + 4);
        }
        const g = gcd(base, n), ph = phi(n), ans = modPow(base, exp, n);
        ro.textContent = `${base}^${exp} ≡ ${ans} (mod ${n}) | gcd(${base},${n}) = ${g}\nEuler φ(${n}) = ${ph} | a^φ(n) mod n = ${modPow(base, ph, n)}`;
      }
      draw();
    },

    /* 4. ALG002: 2D Matrix Linear Transformation & Eigenvalue Visualizer */
    matrix_transform(canvas, ctrls) {
      let a = 1.5, b = 0.6, c = 0.4, d = 1.2, t = 1.0, anim = null;
      makeSlider(ctrls, "a₁₁", -2.5, 2.5, 0.1, a, (v) => { a = v; draw(); }, (v) => v.toFixed(1));
      makeSlider(ctrls, "a₁₂", -2.5, 2.5, 0.1, b, (v) => { b = v; draw(); }, (v) => v.toFixed(1));
      makeSlider(ctrls, "a₂₁", -2.5, 2.5, 0.1, c, (v) => { c = v; draw(); }, (v) => v.toFixed(1));
      makeSlider(ctrls, "a₂₂", -2.5, 2.5, 0.1, d, (v) => { d = v; draw(); }, (v) => v.toFixed(1));
      const tSl = makeSlider(ctrls, "Morph t (I → A)", 0, 1, 0.02, t, (v) => { t = v; draw(); }, (v) => v.toFixed(2));
      makeButtons(ctrls, [
        { id: "play", label: "Animate I → A", onClick: () => {
          if (anim) { cancelAnimationFrame(anim); anim = null; return; }
          t = 0;
          function step() {
            t += 0.02;
            if (t >= 1) { t = 1; tSl.value = 1; draw(); anim = null; return; }
            tSl.value = t; draw(); anim = requestAnimationFrame(step);
          }
          anim = requestAnimationFrame(step);
        }}
      ]);
      const ro = makeReadout(ctrls);
      function draw() {
        const { ctx, w, h } = setupCanvas(canvas);
        clear(ctx, w, h);
        const { tx, ty } = drawAxes(ctx, w, h, -4, 4, -3, 3);
        const m11 = 1 + t * (a - 1), m12 = t * b, m21 = t * c, m22 = 1 + t * (d - 1);
        const map = (x, y) => [m11 * x + m12 * y, m21 * x + m22 * y];
        // Transformed grid
        ctx.strokeStyle = "rgba(0, 112, 192, 0.28)";
        ctx.lineWidth = 1;
        for (let k = -3; k <= 3; k++) {
          const [x1, y1] = map(k, -3), [x2, y2] = map(k, 3);
          ctx.beginPath(); ctx.moveTo(tx(x1), ty(y1)); ctx.lineTo(tx(x2), ty(y2)); ctx.stroke();
          const [u1, v1] = map(-3, k), [u2, v2] = map(3, k);
          ctx.beginPath(); ctx.moveTo(tx(u1), ty(v1)); ctx.lineTo(tx(u2), ty(v2)); ctx.stroke();
        }
        // Unit square -> parallelogram (Area = |det A|)
        const p0 = map(0,0), p1 = map(1,0), p2 = map(1,1), p3 = map(0,1);
        ctx.fillStyle = "rgba(112, 173, 71, 0.28)";
        ctx.beginPath();
        ctx.moveTo(tx(p0[0]), ty(p0[1])); ctx.lineTo(tx(p1[0]), ty(p1[1]));
        ctx.lineTo(tx(p2[0]), ty(p2[1])); ctx.lineTo(tx(p3[0]), ty(p3[1]));
        ctx.closePath(); ctx.fill();
        // Basis vectors e1, e2
        function arrow(x, y, color) {
          ctx.strokeStyle = color; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.moveTo(tx(0), ty(0)); ctx.lineTo(tx(x), ty(y)); ctx.stroke();
          ctx.fillStyle = color; ctx.beginPath(); ctx.arc(tx(x), ty(y), 4.5, 0, Math.PI*2); ctx.fill();
        }
        arrow(p1[0], p1[1], "#70AD47");
        arrow(p3[0], p3[1], "#D91E85");
        // Real eigenvectors if discriminant >= 0
        const tr = a + d, det = a * d - b * c, disc = tr * tr - 4 * det;
        let eigStr = "";
        if (disc >= 0) {
          const l1 = (tr + Math.sqrt(disc)) / 2, l2 = (tr - Math.sqrt(disc)) / 2;
          eigStr = `λ₁=${l1.toFixed(2)}, λ₂=${l2.toFixed(2)} (real)`;
          [l1, l2].forEach((lam) => {
            let vx = Math.abs(b) > 1e-4 ? b : (lam - d);
            let vy = Math.abs(b) > 1e-4 ? (lam - a) : c;
            const nrm = Math.hypot(vx, vy) || 1;
            vx /= nrm; vy /= nrm;
            ctx.strokeStyle = "rgba(197, 90, 17, 0.7)";
            ctx.setLineDash([5, 4]); ctx.lineWidth = 1.8;
            ctx.beginPath(); ctx.moveTo(tx(-3*vx), ty(-3*vy)); ctx.lineTo(tx(3*vx), ty(3*vy)); ctx.stroke();
            ctx.setLineDash([]);
          });
        } else {
          eigStr = `λ = ${(tr/2).toFixed(2)} ± ${(Math.sqrt(-disc)/2).toFixed(2)}i`;
        }
        ro.textContent = `det(A) = ${det.toFixed(2)} | tr(A) = ${tr.toFixed(2)}\nEigenvalues: ${eigStr}`;
      }
      draw();
    },

    /* 5. ALG002: SVD Unit Circle -> Ellipse Geometry */
    svd_pca(canvas, ctrls) {
      let s1 = 2.1, s2 = 0.8, theta = 35;
      makeSlider(ctrls, "Singular value σ₁", 0.3, 2.8, 0.1, s1, (v) => { s1 = v; draw(); }, (v) => v.toFixed(1));
      makeSlider(ctrls, "Singular value σ₂", 0.2, 2.4, 0.1, s2, (v) => { s2 = v; draw(); }, (v) => v.toFixed(1));
      makeSlider(ctrls, "Rotation θ (deg)", 0, 180, 5, theta, (v) => { theta = v; draw(); }, (v) => v + "°");
      const ro = makeReadout(ctrls);
      function draw() {
        const { ctx, w, h } = setupCanvas(canvas);
        clear(ctx, w, h);
        const { tx, ty } = drawAxes(ctx, w, h, -3.5, 3.5, -2.5, 2.5);
        const rad = (theta * Math.PI) / 180;
        // Unit circle
        ctx.strokeStyle = "#94A3B8"; ctx.setLineDash([4, 4]); ctx.lineWidth = 1.5;
        ctx.beginPath();
        for (let i = 0; i <= 100; i++) {
          const p = (i / 100) * Math.PI * 2;
          const px = tx(Math.cos(p)), py = ty(Math.sin(p));
          if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.stroke(); ctx.setLineDash([]);
        // SVD Ellipse U Sigma V^T
        ctx.strokeStyle = "#2F5496"; ctx.lineWidth = 2.6;
        ctx.beginPath();
        for (let i = 0; i <= 120; i++) {
          const p = (i / 120) * Math.PI * 2;
          const ex = s1 * Math.cos(p), ey = s2 * Math.sin(p);
          const rx = ex * Math.cos(rad) - ey * Math.sin(rad);
          const ry = ex * Math.sin(rad) + ey * Math.cos(rad);
          if (i === 0) ctx.moveTo(tx(rx), ty(ry)); else ctx.lineTo(tx(rx), ty(ry));
        }
        ctx.stroke();
        // Principal axes σ1 u1, σ2 u2
        ctx.strokeStyle = "#D91E85"; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(tx(0), ty(0)); ctx.lineTo(tx(s1 * Math.cos(rad)), ty(s1 * Math.sin(rad))); ctx.stroke();
        ctx.strokeStyle = "#70AD47"; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(tx(0), ty(0)); ctx.lineTo(tx(-s2 * Math.sin(rad)), ty(s2 * Math.cos(rad))); ctx.stroke();
        ro.textContent = `Condition number κ(A) = σ₁/σ₂ = ${(s1 / s2).toFixed(2)}\nFrobenius norm ‖A‖_F = ${Math.hypot(s1, s2).toFixed(2)} | Area scale = σ₁σ₂ = ${(s1*s2).toFixed(2)}`;
      }
      draw();
    },

    /* 6. ALG003: Dihedral Group D_n Symmetries */
    group_symmetry(canvas, ctrls) {
      let n = 5, rot = 0, flip = 0;
      makeSlider(ctrls, "Polygon sides n (D_n)", 3, 8, 1, n, (v) => { n = v; rot = rot % n; draw(); });
      const ro = makeReadout(ctrls);
      makeButtons(ctrls, [
        { id: "r", label: "Rotate r (+2π/n)", onClick: () => { rot = (rot + 1) % n; draw(); } },
        { id: "s", label: "Reflect s", secondary: true, onClick: () => { flip = 1 - flip; rot = (n - rot) % n; draw(); } },
        { id: "id", label: "Identity e", secondary: true, onClick: () => { rot = 0; flip = 0; draw(); } }
      ]);
      function draw() {
        const { ctx, w, h } = setupCanvas(canvas);
        clear(ctx, w, h);
        const cx = w / 2, cy = h / 2, R = Math.min(w, h) * 0.36;
        const colors = ["#D91E85", "#0070C0", "#70AD47", "#C55A11", "#7030A0", "#008B8B", "#B8860B", "#2F5496"];
        ctx.strokeStyle = "#CBD5E1"; ctx.setLineDash([4, 4]);
        ctx.beginPath(); ctx.moveTo(cx, cy - R - 20); ctx.lineTo(cx, cy + R + 20); ctx.stroke();
        ctx.setLineDash([]);
        ctx.strokeStyle = "#2F5496"; ctx.lineWidth = 2.4; ctx.fillStyle = "rgba(218,232,247,0.45)";
        ctx.beginPath();
        const verts = [];
        for (let i = 0; i < n; i++) {
          const idx = flip ? (n - i + rot) % n : (i + rot) % n;
          const ang = -Math.PI / 2 + (2 * Math.PI * idx) / n;
          const vx = cx + R * Math.cos(ang), vy = cy + R * Math.sin(ang);
          verts.push([vx, vy, i + 1]);
          if (i === 0) ctx.moveTo(vx, vy); else ctx.lineTo(vx, vy);
        }
        ctx.closePath(); ctx.fill(); ctx.stroke();
        verts.forEach(([vx, vy, lbl], i) => {
          ctx.fillStyle = colors[i % colors.length];
          ctx.beginPath(); ctx.arc(vx, vy, 13, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "#fff"; ctx.font = "bold 12px sans-serif"; ctx.textAlign = "center";
          ctx.fillText(String(lbl), vx, vy + 4);
        });
        const elem = flip ? (rot === 0 ? "s" : `r^${rot}s`) : (rot === 0 ? "e" : `r^${rot}`);
        const ord = flip ? 2 : (rot === 0 ? 1 : n / (function gcd(a,b){return b?gcd(b,a%b):a;})(n, rot));
        ro.textContent = `Group D_${n} (Order |D_${n}| = ${2 * n})\nCurrent Element: ${elem} | Element Order: ${ord} (Lagrange divides ${2 * n})`;
      }
      draw();
    },

    /* 7. CALC001: Epsilon-Delta Limit & Derivative Secant -> Tangent */
    epsilon_delta(canvas, ctrls) {
      let x0 = 1.2, dx = 0.9, eps = 0.8;
      makeSlider(ctrls, "Point x₀", -1.5, 2.2, 0.1, x0, (v) => { x0 = v; draw(); }, (v) => v.toFixed(1));
      makeSlider(ctrls, "Secant step h (Δx)", 0.05, 1.5, 0.05, dx, (v) => { dx = v; draw(); }, (v) => v.toFixed(2));
      makeSlider(ctrls, "ε-band radius", 0.2, 1.5, 0.1, eps, (v) => { eps = v; draw(); }, (v) => v.toFixed(1));
      const ro = makeReadout(ctrls);
      const f = (x) => 0.4 * x * x * x - 0.5 * x + 1.5;
      const fp = (x) => 1.2 * x * x - 0.5;
      function draw() {
        const { ctx, w, h } = setupCanvas(canvas);
        clear(ctx, w, h);
        const { tx, ty } = drawAxes(ctx, w, h, -2.5, 3.5, -1, 6);
        const y0 = f(x0);
        // Epsilon band
        ctx.fillStyle = "rgba(112, 173, 71, 0.16)";
        ctx.fillRect(0, ty(y0 + eps), w, ty(y0 - eps) - ty(y0 + eps));
        // Curve
        ctx.strokeStyle = "#2F5496"; ctx.lineWidth = 2.6;
        ctx.beginPath();
        for (let x = -2.5; x <= 3.5; x += 0.04) {
          const px = tx(x), py = ty(f(x));
          if (x === -2.5) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.stroke();
        // Tangent line
        const mTan = fp(x0);
        ctx.strokeStyle = "#D91E85"; ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(tx(x0 - 1.5), ty(y0 - 1.5 * mTan));
        ctx.lineTo(tx(x0 + 1.5), ty(y0 + 1.5 * mTan));
        ctx.stroke();
        // Secant line
        const x1 = x0 + dx, y1 = f(x1), mSec = (y1 - y0) / dx;
        ctx.strokeStyle = "#C55A11"; ctx.setLineDash([5, 4]); ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(tx(x0 - 0.5), ty(y0 - 0.5 * mSec));
        ctx.lineTo(tx(x1 + 0.5), ty(y1 + 0.5 * mSec));
        ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = "#D91E85"; ctx.beginPath(); ctx.arc(tx(x0), ty(y0), 5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#C55A11"; ctx.beginPath(); ctx.arc(tx(x1), ty(y1), 5, 0, Math.PI * 2); ctx.fill();
        ro.textContent = `f(x)=0.4x³-0.5x+1.5 at x₀=${x0.toFixed(1)}\nSecant slope = ${mSec.toFixed(4)} | Exact f'(x₀) = ${mTan.toFixed(4)} | Error = ${Math.abs(mSec - mTan).toFixed(4)}`;
      }
      draw();
    },

    /* 8. CALC001/CALC002: Taylor / Maclaurin Polynomial Explorer */
    taylor_approx(canvas, ctrls) {
      let fn = "sin", deg = 5;
      makeSelect(ctrls, "Target Function", [["sin", "sin(x)"], ["cos", "cos(x)"], ["exp", "e^x"], ["ln", "ln(1+x)"]], fn, (v) => { fn = v; draw(); });
      makeSlider(ctrls, "Polynomial Degree N", 1, 13, 1, deg, (v) => { deg = v; draw(); });
      const ro = makeReadout(ctrls);
      function fact(k) { let r = 1; for (let i = 2; i <= k; i++) r *= i; return r; }
      function evalTarget(x) {
        if (fn === "sin") return Math.sin(x);
        if (fn === "cos") return Math.cos(x);
        if (fn === "exp") return Math.exp(x);
        return x > -0.95 ? Math.log(1 + x) : NaN;
      }
      function evalTaylor(x, N) {
        let s = 0;
        for (let k = 0; k <= N; k++) {
          if (fn === "sin" && k % 2 === 1) s += Math.pow(-1, (k - 1) / 2) * Math.pow(x, k) / fact(k);
          else if (fn === "cos" && k % 2 === 0) s += Math.pow(-1, k / 2) * Math.pow(x, k) / fact(k);
          else if (fn === "exp") s += Math.pow(x, k) / fact(k);
          else if (fn === "ln" && k >= 1) s += Math.pow(-1, k - 1) * Math.pow(x, k) / k;
        }
        return s;
      }
      function draw() {
        const { ctx, w, h } = setupCanvas(canvas);
        clear(ctx, w, h);
        const xmin = fn === "ln" ? -1.4 : -6.5, xmax = fn === "ln" ? 2.5 : 6.5;
        const { tx, ty } = drawAxes(ctx, w, h, xmin, xmax, -3, 3.5);
        ctx.strokeStyle = "#2F5496"; ctx.lineWidth = 2.6;
        ctx.beginPath(); let first = true;
        for (let x = xmin; x <= xmax; x += 0.05) {
          const y = evalTarget(x);
          if (!isFinite(y) || Math.abs(y) > 10) { first = true; continue; }
          if (first) { ctx.moveTo(tx(x), ty(y)); first = false; } else ctx.lineTo(tx(x), ty(y));
        }
        ctx.stroke();
        ctx.strokeStyle = "#D91E85"; ctx.lineWidth = 2.2;
        ctx.beginPath(); first = true;
        for (let x = xmin; x <= xmax; x += 0.05) {
          const y = evalTaylor(x, deg);
          if (!isFinite(y) || Math.abs(y) > 10) { first = true; continue; }
          if (first) { ctx.moveTo(tx(x), ty(y)); first = false; } else ctx.lineTo(tx(x), ty(y));
        }
        ctx.stroke();
        const xTest = fn === "ln" ? 0.5 : 1.5;
        const exact = evalTarget(xTest), approx = evalTaylor(xTest, deg);
        ro.textContent = `At x=${xTest}: exact = ${exact.toFixed(6)}, T_${deg}(x) = ${approx.toFixed(6)}\n|Remainder R_${deg}| = ${Math.abs(exact - approx).toExponential(2)} | R_conv = ${fn === "ln" ? "1" : "∞"}`;
      }
      draw();
    },

    /* 9. CALC002: 1D Riemann Sums & Quadrature */
    riemann_1d(canvas, ctrls) {
      let n = 10, rule = "mid", fn = "x2";
      makeSelect(ctrls, "Integrand f(x)", [["x2", "x² on [0,2]"], ["sin", "sin(x) on [0,π]"], ["gauss", "e^(-x²) on [0,2]"]], fn, (v) => { fn = v; draw(); });
      makeSelect(ctrls, "Quadrature Rule", [["left", "Left Riemann"], ["mid", "Midpoint Rule"], ["right", "Right Riemann"], ["trap", "Trapezoidal"]], rule, (v) => { rule = v; draw(); });
      makeSlider(ctrls, "Subintervals n", 2, 40, 1, n, (v) => { n = v; draw(); });
      const ro = makeReadout(ctrls);
      function draw() {
        const { ctx, w, h } = setupCanvas(canvas);
        clear(ctx, w, h);
        const f = fn === "x2" ? (x) => x * x : fn === "sin" ? Math.sin : (x) => Math.exp(-x * x);
        const b = fn === "sin" ? Math.PI : 2;
        const exact = fn === "x2" ? 8 / 3 : fn === "sin" ? 2.0 : 0.88208139;
        const ymax = fn === "x2" ? 4.4 : 1.25;
        const { tx, ty } = drawAxes(ctx, w, h, -0.2, b + 0.3, -0.15, ymax);
        const dx = b / n;
        let sum = 0;
        for (let i = 0; i < n; i++) {
          const xL = i * dx, xR = (i + 1) * dx;
          ctx.fillStyle = "rgba(91, 155, 213, 0.35)";
          ctx.strokeStyle = "#2F5496"; ctx.lineWidth = 1.2;
          if (rule === "trap") {
            const yL = f(xL), yR = f(xR);
            sum += 0.5 * (yL + yR) * dx;
            ctx.beginPath();
            ctx.moveTo(tx(xL), ty(0)); ctx.lineTo(tx(xL), ty(yL));
            ctx.lineTo(tx(xR), ty(yR)); ctx.lineTo(tx(xR), ty(0));
            ctx.closePath(); ctx.fill(); ctx.stroke();
          } else {
            const xs = rule === "left" ? xL : rule === "right" ? xR : 0.5 * (xL + xR);
            const ys = f(xs);
            sum += ys * dx;
            ctx.fillRect(tx(xL), ty(ys), tx(xR) - tx(xL), ty(0) - ty(ys));
            ctx.strokeRect(tx(xL), ty(ys), tx(xR) - tx(xL), ty(0) - ty(ys));
          }
        }
        ctx.strokeStyle = "#D91E85"; ctx.lineWidth = 2.6;
        ctx.beginPath();
        for (let x = 0; x <= b; x += b / 150) {
          if (x === 0) ctx.moveTo(tx(x), ty(f(x))); else ctx.lineTo(tx(x), ty(f(x)));
        }
        ctx.stroke();
        ro.textContent = `Approx S_${n} = ${sum.toFixed(6)} | Exact = ${exact.toFixed(6)}\nAbs Error = ${Math.abs(sum - exact).toExponential(2)} | Δx = ${dx.toFixed(4)}`;
      }
      draw();
    },

    /* 10. CALC003: 3D Space Curve & Frenet-Serret T, N, B Frame */
    space_curve_tnb(canvas, ctrls) {
      let t = 1.2, yaw = 0.65, a = 1.2, hPitch = 0.35;
      makeSlider(ctrls, "Parameter t", 0, 10, 0.1, t, (v) => { t = v; draw(); }, (v) => v.toFixed(1));
      makeSlider(ctrls, "Radius a", 0.5, 2.0, 0.1, a, (v) => { a = v; draw(); }, (v) => v.toFixed(1));
      makeSlider(ctrls, "Helix rise b", 0.1, 1.0, 0.05, hPitch, (v) => { hPitch = v; draw(); }, (v) => v.toFixed(2));
      makeSlider(ctrls, "Camera yaw", 0, 6.28, 0.1, yaw, (v) => { yaw = v; draw(); }, (v) => (v * 57.3).toFixed(0) + "°");
      const ro = makeReadout(ctrls);
      function draw() {
        const { ctx, w, h } = setupCanvas(canvas);
        clear(ctx, w, h);
        const cx = w / 2, cy = h * 0.62, sc = 56, pitch = 0.42;
        const P = (x, y, z) => project3D(x, y, z, yaw, pitch, cx, cy, sc);
        // Axes
        [[2.4,0,0,"x"],[0,2.4,0,"y"],[0,0,3.2,"z"]].forEach(([ax,ay,az,lbl]) => {
          const o = P(0,0,0), e = P(ax,ay,az);
          ctx.strokeStyle = "#94A3B8"; ctx.lineWidth = 1.3;
          ctx.beginPath(); ctx.moveTo(o.px, o.py); ctx.lineTo(e.px, e.py); ctx.stroke();
          ctx.fillStyle = "#475569"; ctx.font = "12px sans-serif"; ctx.fillText(lbl, e.px + 4, e.py);
        });
        // Helix r(u) = (a cos u, a sin u, b u)
        ctx.strokeStyle = "#2F5496"; ctx.lineWidth = 2.4;
        ctx.beginPath();
        for (let u = 0; u <= 10; u += 0.08) {
          const pt = P(a * Math.cos(u), a * Math.sin(u), hPitch * u - 1.2);
          if (u === 0) ctx.moveTo(pt.px, pt.py); else ctx.lineTo(pt.px, pt.py);
        }
        ctx.stroke();
        // Frenet frame at t
        const d = Math.hypot(a, hPitch);
        const rx = a * Math.cos(t), ry = a * Math.sin(t), rz = hPitch * t - 1.2;
        const T = [-a * Math.sin(t) / d, a * Math.cos(t) / d, hPitch / d];
        const N = [-Math.cos(t), -Math.sin(t), 0];
        const B = [hPitch * Math.sin(t) / d, -hPitch * Math.cos(t) / d, a / d];
        const base = P(rx, ry, rz);
        [[T, "#D91E85", "T"], [N, "#70AD47", "N"], [B, "#C55A11", "B"]].forEach(([V, col, lbl]) => {
          const tip = P(rx + V[0] * 0.95, ry + V[1] * 0.95, rz + V[2] * 0.95);
          ctx.strokeStyle = col; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.moveTo(base.px, base.py); ctx.lineTo(tip.px, tip.py); ctx.stroke();
          ctx.fillStyle = col; ctx.font = "bold 13px sans-serif"; ctx.fillText(lbl, tip.px + 4, tip.py);
        });
        const kappa = a / (a * a + hPitch * hPitch), tau = hPitch / (a * a + hPitch * hPitch);
        ro.textContent = `Curvature κ = a/(a²+b²) = ${kappa.toFixed(4)}\nTorsion τ = b/(a²+b²) = ${tau.toFixed(4)} | Speed |r'| = ${d.toFixed(3)}`;
      }
      draw();
    },

    /* 11. CALC004: Level Curves, Gradient Vector & Lagrange Tangency */
    surface_grad(canvas, ctrls) {
      let px = 1.0, py = 0.8, mode = "saddle";
      makeSelect(ctrls, "Surface f(x,y)", [["saddle", "f(x,y) = x² - y² (Saddle)"], ["parab", "f(x,y) = x² + 2y² (Elliptic)"], ["lagrange", "Lagrange: f=xy on x²+y²=4"]], mode, (v) => { mode = v; draw(); });
      makeSlider(ctrls, "Point x₀", -2.2, 2.2, 0.1, px, (v) => { px = v; draw(); }, (v) => v.toFixed(1));
      makeSlider(ctrls, "Point y₀", -2.2, 2.2, 0.1, py, (v) => { py = v; draw(); }, (v) => v.toFixed(1));
      const ro = makeReadout(ctrls);
      function draw() {
        const { ctx, w, h } = setupCanvas(canvas);
        clear(ctx, w, h);
        const { tx, ty } = drawAxes(ctx, w, h, -3, 3, -2.5, 2.5);
        const f = mode === "saddle" ? (x, y) => x * x - y * y : mode === "parab" ? (x, y) => x * x + 2 * y * y : (x, y) => x * y;
        const grad = mode === "saddle" ? (x, y) => [2 * x, -2 * y] : mode === "parab" ? (x, y) => [2 * x, 4 * y] : (x, y) => [y, x];
        // Heatmap of level bands
        const step = 6;
        for (let sx = 0; sx < w; sx += step) {
          for (let sy = 0; sy < h; sy += step) {
            const x = -3 + (sx / w) * 6, y = 2.5 - (sy / h) * 5;
            const val = f(x, y);
            const band = Math.abs(val - Math.round(val * 2) / 2);
            if (band < 0.08) {
              ctx.fillStyle = "rgba(47, 84, 150, 0.28)";
              ctx.fillRect(sx, sy, step, step);
            }
          }
        }
        if (mode === "lagrange") {
          ctx.strokeStyle = "#70AD47"; ctx.lineWidth = 2.5;
          ctx.beginPath();
          for (let a = 0; a <= 100; a++) {
            const th = (a / 100) * Math.PI * 2;
            const cx = 2 * Math.cos(th), cy = 2 * Math.sin(th);
            if (a === 0) ctx.moveTo(tx(cx), ty(cy)); else ctx.lineTo(tx(cx), ty(cy));
          }
          ctx.stroke();
        }
        const [gx, gy] = grad(px, py);
        const gn = Math.hypot(gx, gy) || 1;
        ctx.strokeStyle = "#D91E85"; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(tx(px), ty(py)); ctx.lineTo(tx(px + 0.7 * gx / gn), ty(py + 0.7 * gy / gn)); ctx.stroke();
        ctx.fillStyle = "#D91E85"; ctx.beginPath(); ctx.arc(tx(px), ty(py), 5, 0, Math.PI * 2); ctx.fill();
        ro.textContent = `f(${px.toFixed(1)}, ${py.toFixed(1)}) = ${f(px, py).toFixed(2)}\n∇f = (${gx.toFixed(2)}, ${gy.toFixed(2)}) | ‖∇f‖ = ${gn.toFixed(2)}`;
      }
      draw();
    },

    /* 12. CALC005: ODE Slope Field & Phase Portrait */
    ode_phase(canvas, ctrls) {
      let sys = "spiral", damping = -0.35;
      makeSelect(ctrls, "Dynamical System", [
        ["spiral", "Damped Spiral (x'=y, y'=-x+cy)"],
        ["saddle", "Saddle Point (x'=x, y'=-y)"],
        ["pendulum", "Nonlinear Pendulum (θ''+sin θ=0)"],
        ["lotka", "Lotka-Volterra Predator-Prey"]
      ], sys, (v) => { sys = v; draw(); });
      makeSlider(ctrls, "Damping / Parameter c", -1.2, 0.8, 0.05, damping, (v) => { damping = v; draw(); }, (v) => v.toFixed(2));
      const ro = makeReadout(ctrls);
      function field(x, y) {
        if (sys === "spiral") return [y, -x + damping * y];
        if (sys === "saddle") return [x + 0.3 * damping * y, -y];
        if (sys === "pendulum") return [y, -Math.sin(x) + 0.4 * damping * y];
        return [x * (1.2 - 0.6 * y), y * (-0.8 + 0.5 * x)];
      }
      function draw() {
        const { ctx, w, h } = setupCanvas(canvas);
        clear(ctx, w, h);
        const xmin = sys === "lotka" ? 0 : -3.5, xmax = sys === "lotka" ? 5 : 3.5;
        const ymin = sys === "lotka" ? 0 : -2.6, ymax = sys === "lotka" ? 4.5 : 2.6;
        const { tx, ty } = drawAxes(ctx, w, h, xmin, xmax, ymin, ymax);
        ctx.strokeStyle = "#94A3B8"; ctx.lineWidth = 1.1;
        for (let i = 1; i < 16; i++) {
          for (let j = 1; j < 12; j++) {
            const x = xmin + (i / 16) * (xmax - xmin);
            const y = ymin + (j / 12) * (ymax - ymin);
            const [vx, vy] = field(x, y);
            const n = Math.hypot(vx, vy) || 1;
            const s = 0.16;
            ctx.beginPath();
            ctx.moveTo(tx(x - s * vx / n), ty(y - s * vy / n));
            ctx.lineTo(tx(x + s * vx / n), ty(y + s * vy / n));
            ctx.stroke();
          }
        }
        const seeds = sys === "lotka" ? [[1.2, 0.8], [2.4, 1.2], [3.2, 2.0]] : [[2.1, 0], [0, 1.8], [-2.0, 0.8], [1.2, -1.6]];
        const cols = ["#D91E85", "#0070C0", "#70AD47", "#C55A11"];
        seeds.forEach(([x0, y0], idx) => {
          let x = x0, y = y0, dt = 0.03;
          ctx.strokeStyle = cols[idx % cols.length]; ctx.lineWidth = 2.2;
          ctx.beginPath(); ctx.moveTo(tx(x), ty(y));
          for (let k = 0; k < 350; k++) {
            const [vx, vy] = field(x, y);
            x += vx * dt; y += vy * dt;
            if (x < xmin - 1 || x > xmax + 1 || y < ymin - 1 || y > ymax + 1) break;
            ctx.lineTo(tx(x), ty(y));
          }
          ctx.stroke();
        });
        ro.textContent = sys === "spiral"
          ? `Char eq: λ² - (${damping.toFixed(2)})λ + 1 = 0 | ${damping < 0 ? "Stable Spiral (Sink)" : damping === 0 ? "Center" : "Unstable Spiral"}`
          : `Phase portrait integrated via explicit RK/Euler streamtraces`;
      }
      draw();
    },

    /* 13. CALC005: Driven Damped Harmonic Oscillator & Resonance */
    oscillator_resonance(canvas, ctrls) {
      let zeta = 0.15, wDrive = 1.0;
      makeSlider(ctrls, "Damping ratio ζ", 0.02, 1.2, 0.02, zeta, (v) => { zeta = v; draw(); }, (v) => v.toFixed(2));
      makeSlider(ctrls, "Driving freq ω/ω₀", 0.2, 2.5, 0.05, wDrive, (v) => { wDrive = v; draw(); }, (v) => v.toFixed(2));
      const ro = makeReadout(ctrls);
      function draw() {
        const { ctx, w, h } = setupCanvas(canvas);
        clear(ctx, w, h);
        const { tx, ty } = drawAxes(ctx, w, h, 0, 28, -5.5, 5.5);
        let x = 0, v = 0, dt = 0.04;
        ctx.strokeStyle = "#2F5496"; ctx.lineWidth = 2.2;
        ctx.beginPath();
        for (let t = 0; t <= 28; t += dt) {
          const a = Math.cos(wDrive * t) - 2 * zeta * v - x;
          v += a * dt; x += v * dt;
          if (t === 0) ctx.moveTo(tx(t), ty(x)); else ctx.lineTo(tx(t), ty(x));
        }
        ctx.stroke();
        const amp = 1 / Math.hypot(1 - wDrive * wDrive, 2 * zeta * wDrive);
        ro.textContent = `Steady-state Gain M(ω) = ${amp.toFixed(3)} | Regime: ${zeta < 1 ? "Underdamped" : zeta === 1 ? "Critical" : "Overdamped"}`;
      }
      draw();
    },

    /* 14. CALC005 / ANLY004: Fourier Series Partial Sum Synthesizer */
    fourier_synth(canvas, ctrls) {
      let wave = "square", N = 7;
      makeSelect(ctrls, "Periodic Waveform", [["square", "Square Wave (Odd harmonics)"], ["saw", "Sawtooth Wave"], ["tri", "Triangle Wave (1/n²)"]], wave, (v) => { wave = v; draw(); });
      makeSlider(ctrls, "Harmonics N", 1, 35, 1, N, (v) => { N = v; draw(); });
      const ro = makeReadout(ctrls);
      function draw() {
        const { ctx, w, h } = setupCanvas(canvas);
        clear(ctx, w, h);
        const { tx, ty } = drawAxes(ctx, w, h, -Math.PI, Math.PI, -1.6, 1.6);
        // Ideal wave
        ctx.strokeStyle = "#CBD5E1"; ctx.lineWidth = 2;
        ctx.beginPath();
        for (let x = -Math.PI; x <= Math.PI; x += 0.02) {
          const y = wave === "square" ? (x >= 0 ? 1 : -1) : wave === "saw" ? x / Math.PI : 1 - (2 * Math.abs(x)) / Math.PI;
          if (x === -Math.PI) ctx.moveTo(tx(x), ty(y)); else ctx.lineTo(tx(x), ty(y));
        }
        ctx.stroke();
        // Fourier sum
        ctx.strokeStyle = "#D91E85"; ctx.lineWidth = 2.4;
        ctx.beginPath();
        for (let x = -Math.PI; x <= Math.PI; x += 0.02) {
          let s = 0;
          for (let k = 1; k <= N; k++) {
            if (wave === "square") {
              const m = 2 * k - 1;
              s += (4 / (Math.PI * m)) * Math.sin(m * x);
            } else if (wave === "saw") {
              s += (2 / Math.PI) * (Math.pow(-1, k + 1) / k) * Math.sin(k * x);
            } else {
              const m = 2 * k - 1;
              s += (8 / (Math.PI * Math.PI * m * m)) * Math.cos(m * x);
            }
          }
          if (x === -Math.PI) ctx.moveTo(tx(x), ty(s)); else ctx.lineTo(tx(x), ty(s));
        }
        ctx.stroke();
        ro.textContent = `Partial sum S_${N}(x) | ${wave === "square" ? "Gibbs overshoot ≈ 8.95% near jump discontinuities" : wave === "tri" ? "Uniform convergence (O(1/n²))" : "Pointwise convergence except jumps"}`;
      }
      draw();
    },

    /* 15. CALC006: 3D Double Integral Riemann Boxes (Figure 1-5 Live!) */
    riemann_3d_double(canvas, ctrls) {
      let n = 6, yaw = 0.72, surf = "dome";
      makeSelect(ctrls, "Surface z = f(x,y)", [["dome", "Paraboloid z = 2 - 0.5(x²+y²)"], ["wave", "z = 1.2 + 0.5 sin(2x)cos(2y)"], ["plane", "Inclined Plane z = 0.6 + 0.5x + 0.4y"]], surf, (v) => { surf = v; draw(); });
      makeSlider(ctrls, "Grid n × n", 2, 14, 1, n, (v) => { n = v; draw(); });
      makeSlider(ctrls, "3D Yaw angle", 0.2, 2.8, 0.08, yaw, (v) => { yaw = v; draw(); }, (v) => (v * 57.3).toFixed(0) + "°");
      const ro = makeReadout(ctrls);
      function f(x, y) {
        if (surf === "dome") return Math.max(0.1, 2.0 - 0.45 * (x * x + y * y));
        if (surf === "wave") return 1.2 + 0.45 * Math.sin(2.4 * x) * Math.cos(2.4 * y);
        return 0.6 + 0.5 * x + 0.4 * y;
      }
      function draw() {
        const { ctx, w, h } = setupCanvas(canvas);
        clear(ctx, w, h);
        const cx = w / 2, cy = h * 0.72, sc = 78, pitch = 0.46;
        const P = (x, y, z) => project3D(x - 0.75, y - 0.75, z, yaw, pitch, cx, cy, sc);
        const dx = 1.5 / n, boxes = [];
        let vol = 0;
        for (let i = 0; i < n; i++) {
          for (let j = 0; j < n; j++) {
            const x0 = i * dx, y0 = j * dx;
            const z = f(x0 + dx / 2, y0 + dx / 2);
            vol += z * dx * dx;
            const c = P(x0 + dx / 2, y0 + dx / 2, z / 2);
            boxes.push({ x0, y0, z, depth: c.depth });
          }
        }
        boxes.sort((a, b) => b.depth - a.depth);
        boxes.forEach(({ x0, y0, z }) => {
          const b00 = P(x0, y0, 0), b10 = P(x0 + dx, y0, 0), b11 = P(x0 + dx, y0 + dx, 0), b01 = P(x0, y0 + dx, 0);
          const t00 = P(x0, y0, z), t10 = P(x0 + dx, y0, z), t11 = P(x0 + dx, y0 + dx, z), t01 = P(x0, y0 + dx, z);
          function face(pts, fill) {
            ctx.fillStyle = fill; ctx.strokeStyle = "#44546A"; ctx.lineWidth = 0.65;
            ctx.beginPath(); pts.forEach((p, k) => k === 0 ? ctx.moveTo(p.px, p.py) : ctx.lineTo(p.px, p.py));
            ctx.closePath(); ctx.fill(); ctx.stroke();
          }
          face([b00, b10, t10, t00], "#D98A5F");
          face([b10, b11, t11, t10], "#C56B43");
          face([t00, t10, t11, t01], "#F4B183");
        });
        ro.textContent = `Boxes N = ${n * n} (ΔA = ${(dx * dx).toFixed(4)})\nDouble Riemann Sum V ≈ ${vol.toFixed(5)} over [0, 1.5]²`;
      }
      draw();
    },

    /* 16. CALC006: Jacobian Coordinate Transformation (Polar / Elliptic) */
    jacobian_polar(canvas, ctrls) {
      let rMin = 0.6, rMax = 1.8, thMax = 2.1, aScale = 1.2, bScale = 0.9;
      makeSlider(ctrls, "r_max", 1.0, 2.2, 0.1, rMax, (v) => { rMax = v; draw(); }, (v) => v.toFixed(1));
      makeSlider(ctrls, "θ_max (rad)", 0.5, 6.28, 0.15, thMax, (v) => { thMax = v; draw(); }, (v) => v.toFixed(2));
      makeSlider(ctrls, "Ellipse stretch a", 0.6, 1.6, 0.1, aScale, (v) => { aScale = v; draw(); }, (v) => v.toFixed(1));
      const ro = makeReadout(ctrls);
      function draw() {
        const { ctx, w, h } = setupCanvas(canvas);
        clear(ctx, w, h);
        const { tx, ty } = drawAxes(ctx, w, h, -3.5, 3.5, -2.6, 2.6);
        const nr = 6, nt = 12;
        for (let i = 0; i < nr; i++) {
          const r0 = rMin + (i / nr) * (rMax - rMin);
          const r1 = rMin + ((i + 1) / nr) * (rMax - rMin);
          for (let j = 0; j < nt; j++) {
            const t0 = (j / nt) * thMax, t1 = ((j + 1) / nt) * thMax;
            ctx.fillStyle = (i + j) % 2 === 0 ? "rgba(47, 84, 150, 0.25)" : "rgba(112, 173, 71, 0.25)";
            ctx.strokeStyle = "#2F5496"; ctx.lineWidth = 0.8;
            ctx.beginPath();
            ctx.moveTo(tx(aScale * r0 * Math.cos(t0)), ty(bScale * r0 * Math.sin(t0)));
            ctx.lineTo(tx(aScale * r1 * Math.cos(t0)), ty(bScale * r1 * Math.sin(t0)));
            ctx.lineTo(tx(aScale * r1 * Math.cos(t1)), ty(bScale * r1 * Math.sin(t1)));
            ctx.lineTo(tx(aScale * r0 * Math.cos(t1)), ty(bScale * r0 * Math.sin(t1)));
            ctx.closePath(); ctx.fill(); ctx.stroke();
          }
        }
        const area = 0.5 * aScale * bScale * (rMax * rMax - rMin * rMin) * thMax;
        ro.textContent = `x = ${aScale.toFixed(1)}r cosθ, y = ${bScale.toFixed(1)}r sinθ\nJacobian |J| = ${(aScale * bScale).toFixed(2)} r | Mapped Area = ${area.toFixed(4)}`;
      }
      draw();
    },

    /* 17. CALC006: Vector Field Circulation (Green's) & Flux (Divergence) */
    vector_field_stokes(canvas, ctrls) {
      let fieldType = "vortex", R = 1.6;
      makeSelect(ctrls, "Vector Field F(x,y)", [
        ["vortex", "Rotation F = (-y, x)  [curl=2, div=0]"],
        ["source", "Radial Source F = (x, y)  [curl=0, div=2]"],
        ["shear", "Mixed F = (x - y, x + y)  [curl=2, div=2]"]
      ], fieldType, (v) => { fieldType = v; draw(); });
      makeSlider(ctrls, "Closed Loop Radius R", 0.5, 2.2, 0.1, R, (v) => { R = v; draw(); }, (v) => v.toFixed(1));
      const ro = makeReadout(ctrls);
      function F(x, y) {
        if (fieldType === "vortex") return [-y, x];
        if (fieldType === "source") return [x, y];
        return [x - y, x + y];
      }
      function draw() {
        const { ctx, w, h } = setupCanvas(canvas);
        clear(ctx, w, h);
        const { tx, ty } = drawAxes(ctx, w, h, -3, 3, -2.5, 2.5);
        for (let x = -2.4; x <= 2.4; x += 0.6) {
          for (let y = -1.8; y <= 1.8; y += 0.6) {
            const [vx, vy] = F(x, y);
            const m = Math.hypot(vx, vy) || 1;
            const s = Math.min(0.42, 0.18 * m);
            const x2 = x + (vx / m) * s, y2 = y + (vy / m) * s;
            ctx.strokeStyle = "#5B9BD5"; ctx.lineWidth = 1.4;
            ctx.beginPath(); ctx.moveTo(tx(x), ty(y)); ctx.lineTo(tx(x2), ty(y2)); ctx.stroke();
            ctx.fillStyle = "#2F5496"; ctx.beginPath(); ctx.arc(tx(x2), ty(y2), 2.2, 0, Math.PI * 2); ctx.fill();
          }
        }
        ctx.strokeStyle = "#D91E85"; ctx.lineWidth = 2.6;
        ctx.fillStyle = "rgba(217, 30, 133, 0.08)";
        ctx.beginPath();
        for (let i = 0; i <= 100; i++) {
          const a = (i / 100) * Math.PI * 2;
          if (i === 0) ctx.moveTo(tx(R * Math.cos(a)), ty(R * Math.sin(a)));
          else ctx.lineTo(tx(R * Math.cos(a)), ty(R * Math.sin(a)));
        }
        ctx.closePath(); ctx.fill(); ctx.stroke();
        const curlZ = fieldType === "source" ? 0 : 2;
        const divF = fieldType === "vortex" ? 0 : 2;
        const area = Math.PI * R * R;
        ro.textContent = `Green's Circulation ∮ F·dr = ∬ (curl F) dA = ${(curlZ * area).toFixed(3)}\n2D Divergence Flux ∮ F·n ds = ∬ (div F) dA = ${(divF * area).toFixed(3)}`;
      }
      draw();
    },

    /* 18. ANLY001: Uniform vs Pointwise Convergence & Metric Balls */
    real_sequences(canvas, ctrls) {
      let n = 6, eps = 0.25;
      makeSlider(ctrls, "Index n in f_n(x) = x^n", 1, 35, 1, n, (v) => { n = v; draw(); });
      makeSlider(ctrls, "Uniform tube ε", 0.05, 0.5, 0.05, eps, (v) => { eps = v; draw(); }, (v) => v.toFixed(2));
      const ro = makeReadout(ctrls);
      function draw() {
        const { ctx, w, h } = setupCanvas(canvas);
        clear(ctx, w, h);
        const { tx, ty } = drawAxes(ctx, w, h, -0.05, 1.08, -0.1, 1.2);
        // Epsilon tube around limit f(x)=0 on [0,1)
        ctx.fillStyle = "rgba(112, 173, 71, 0.2)";
        ctx.fillRect(tx(0), ty(eps), tx(1) - tx(0), ty(0) - ty(eps));
        // Previous curves lightly
        for (let k = 1; k < n; k += Math.max(1, Math.floor(n / 6))) {
          ctx.strokeStyle = "rgba(148, 163, 184, 0.5)"; ctx.lineWidth = 1;
          ctx.beginPath();
          for (let x = 0; x <= 1; x += 0.01) {
            const px = tx(x), py = ty(Math.pow(x, k));
            if (x === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
          }
          ctx.stroke();
        }
        // Current f_n(x) = x^n
        ctx.strokeStyle = "#D91E85"; ctx.lineWidth = 2.8;
        ctx.beginPath();
        for (let x = 0; x <= 1; x += 0.008) {
          const px = tx(x), py = ty(Math.pow(x, n));
          if (x === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.stroke();
        const xBreak = Math.pow(eps, 1 / n);
        ro.textContent = `f_${n}(x) = x^${n} on [0,1]: sup|f_n - f| = 1 (NOT uniform on [0,1]!)\nExits ε-tube at x = ε^(1/n) = ${xBreak.toFixed(4)} → 1⁻ | ∫₀¹ x^n dx = ${(1/(n+1)).toFixed(4)}`;
      }
      draw();
    },

    /* 19. ANLY002: Complex Conformal Mapping Visualizer */
    complex_conformal(canvas, ctrls) {
      let mapType = "sq", t = 1.0;
      makeSelect(ctrls, "Holomorphic Map w = f(z)", [
        ["sq", "w = z² (Angle doubling at 0)"],
        ["exp", "w = e^z (Cartesian → Polar)"],
        ["inv", "w = 1/z (Inversion + Reflection)"],
        ["jouk", "w = ½(z + 1/z) (Joukowsky Airfoil)"]
      ], mapType, (v) => { mapType = v; draw(); });
      makeSlider(ctrls, "Morph t (z → f(z))", 0, 1, 0.02, t, (v) => { t = v; draw(); }, (v) => v.toFixed(2));
      const ro = makeReadout(ctrls);
      function fz(x, y) {
        if (mapType === "sq") return [x * x - y * y, 2 * x * y];
        if (mapType === "exp") return [Math.exp(x) * Math.cos(y), Math.exp(x) * Math.sin(y)];
        const d = x * x + y * y + 1e-6;
        if (mapType === "inv") return [x / d, -y / d];
        return [0.5 * (x + x / d), 0.5 * (y - y / d)];
      }
      function draw() {
        const { ctx, w, h } = setupCanvas(canvas);
        clear(ctx, w, h);
        const { tx, ty } = drawAxes(ctx, w, h, -3.5, 3.5, -2.5, 2.5);
        const morph = (x, y) => {
          const [u, v] = fz(x, y);
          return [x + t * (u - x), y + t * (v - y)];
        };
        const minC = mapType === "exp" ? -1.2 : 0.35, maxC = mapType === "exp" ? 1.1 : 1.7;
        for (let i = 0; i <= 6; i++) {
          const c = minC + (i / 6) * (maxC - minC);
          ctx.strokeStyle = "#2F5496"; ctx.lineWidth = 1.6;
          ctx.beginPath();
          for (let j = 0; j <= 40; j++) {
            const y = -1.2 + (j / 40) * 2.4;
            const [u, v] = morph(c, y);
            if (j === 0) ctx.moveTo(tx(u), ty(v)); else ctx.lineTo(tx(u), ty(v));
          }
          ctx.stroke();
          ctx.strokeStyle = "#D91E85"; ctx.lineWidth = 1.6;
          ctx.beginPath();
          for (let j = 0; j <= 40; j++) {
            const x = minC + (j / 40) * (maxC - minC);
            const [u, v] = morph(x, -1.2 + (i / 6) * 2.4);
            if (j === 0) ctx.moveTo(tx(u), ty(v)); else ctx.lineTo(tx(u), ty(v));
          }
          ctx.stroke();
        }
        ro.textContent = `Cauchy-Riemann: u_x = v_y, u_y = -v_x\nOrthogonal blue/magenta grid intersections remain 90° wherever f'(z) ≠ 0!`;
      }
      draw();
    },

    /* 20. ANLY002: Cauchy Residue Contour Integrator */
    complex_residue(canvas, ctrls) {
      let R = 1.5, cx0 = 0.0;
      makeSlider(ctrls, "Contour Radius R", 0.4, 2.8, 0.1, R, (v) => { R = v; draw(); }, (v) => v.toFixed(1));
      makeSlider(ctrls, "Center Re(z₀)", -1.6, 1.6, 0.1, cx0, (v) => { cx0 = v; draw(); }, (v) => v.toFixed(1));
      const ro = makeReadout(ctrls);
      // Poles of f(z) = 1 / ((z - 1)(z + 1)) -> poles at z = +1 (Res = 1/2), z = -1 (Res = -1/2), plus i (Res = 1)
      const poles = [
        { x: -1, y: 0, res: -0.5, label: "z=-1 (Res=-1/2)" },
        { x: 1, y: 0, res: 0.5, label: "z=+1 (Res=+1/2)" },
        { x: 0, y: 1.2, res: 1.0, label: "z=1.2i (Res=+1)" }
      ];
      function draw() {
        const { ctx, w, h } = setupCanvas(canvas);
        clear(ctx, w, h);
        const { tx, ty } = drawAxes(ctx, w, h, -3.5, 3.5, -2.5, 2.5);
        ctx.strokeStyle = "#2F5496"; ctx.lineWidth = 2.6;
        ctx.fillStyle = "rgba(47, 84, 150, 0.10)";
        ctx.beginPath();
        for (let i = 0; i <= 100; i++) {
          const a = (i / 100) * Math.PI * 2;
          const x = cx0 + R * Math.cos(a), y = R * Math.sin(a);
          if (i === 0) ctx.moveTo(tx(x), ty(y)); else ctx.lineTo(tx(x), ty(y));
        }
        ctx.closePath(); ctx.fill(); ctx.stroke();
        let sumRes = 0;
        const inside = [];
        poles.forEach((p) => {
          const isIn = Math.hypot(p.x - cx0, p.y) < R;
          if (isIn) { sumRes += p.res; inside.push(p.label); }
          ctx.fillStyle = isIn ? "#D91E85" : "#64748B";
          ctx.beginPath(); ctx.arc(tx(p.x), ty(p.y), 6, 0, Math.PI * 2); ctx.fill();
          ctx.font = "11px sans-serif"; ctx.fillText(p.label, tx(p.x) + 8, ty(p.y) - 6);
        });
        ro.textContent = `Enclosed poles: ${inside.length ? inside.join(", ") : "None (Cauchy's Theorem → 0)"}\n∮_C f(z) dz = 2πi · ΣRes = ${(2 * sumRes).toFixed(2)}π i`;
      }
      draw();
    },

    /* 21. ANLY003: 1D Heat Diffusion & Wave Equation PDE Simulator */
    pde_wave_heat(canvas, ctrls) {
      let pde = "heat", t = 0.08, c = 1.0;
      makeSelect(ctrls, "PDE Model", [["heat", "Heat Eq: u_t = α u_xx (Diffusion)"], ["wave", "Wave Eq: u_tt = c² u_xx (Plucked String)"]], pde, (v) => { pde = v; draw(); });
      makeSlider(ctrls, "Time t", 0, 2.5, 0.02, t, (v) => { t = v; draw(); }, (v) => v.toFixed(2));
      makeSlider(ctrls, "Diffusivity α / Speed c", 0.3, 2.0, 0.1, c, (v) => { c = v; draw(); }, (v) => v.toFixed(1));
      const ro = makeReadout(ctrls);
      function draw() {
        const { ctx, w, h } = setupCanvas(canvas);
        clear(ctx, w, h);
        const { tx, ty } = drawAxes(ctx, w, h, 0, Math.PI, -1.3, 1.3);
        ctx.strokeStyle = "#CBD5E1"; ctx.setLineDash([4, 4]); ctx.lineWidth = 1.6;
        ctx.beginPath();
        for (let x = 0; x <= Math.PI; x += 0.03) {
          const u0 = x < Math.PI / 2 ? (2 * x) / Math.PI : 2 - (2 * x) / Math.PI;
          if (x === 0) ctx.moveTo(tx(x), ty(u0)); else ctx.lineTo(tx(x), ty(u0));
        }
        ctx.stroke(); ctx.setLineDash([]);
        ctx.strokeStyle = "#0070C0"; ctx.lineWidth = 2.8;
        ctx.beginPath();
        for (let x = 0; x <= Math.PI; x += 0.03) {
          let u = 0;
          for (let k = 0; k < 12; k++) {
            const m = 2 * k + 1;
            const bm = (8 / (Math.PI * Math.PI * m * m)) * (k % 2 === 0 ? 1 : -1);
            const timeFac = pde === "heat" ? Math.exp(-c * m * m * t) : Math.cos(c * m * t);
            u += bm * Math.sin(m * x) * timeFac;
          }
          if (x === 0) ctx.moveTo(tx(x), ty(u)); else ctx.lineTo(tx(x), ty(u));
        }
        ctx.stroke();
        ro.textContent = pde === "heat"
          ? `u(x,t) = Σ b_n sin(nx) e^(-α n² t) | High modes decay exponentially fast!`
          : `u(x,t) = Σ b_n sin(nx) cos(cn t) | Energy conserved across standing modes`;
      }
      draw();
    },

    /* 22. GEOM001: Surface Identification Quotient & Euler Characteristic */
    topology_surface(canvas, ctrls) {
      let surf = "torus";
      const info = {
        sphere: { name: "Sphere S²", chi: 2, orient: "Orientable", pi1: "{1} (simply connected)", arrows: ["→", "↑", "←", "↓"] },
        torus: { name: "Torus T² = S¹×S¹", chi: 0, orient: "Orientable", pi1: "ℤ × ℤ", arrows: ["→", "↑", "→", "↑"] },
        mobius: { name: "Möbius Strip", chi: 0, orient: "Non-orientable (1 boundary)", pi1: "ℤ", arrows: ["-", "↑", "-", "↓"] },
        klein: { name: "Klein Bottle K", chi: 0, orient: "Non-orientable", pi1: "⟨a,b | aba⁻¹b=1⟩", arrows: ["→", "↑", "→", "↓"] },
        rp2: { name: "Real Projective Plane ℝP²", chi: 1, orient: "Non-orientable", pi1: "ℤ/2ℤ", arrows: ["→", "↑", "←", "↓"] }
      };
      makeSelect(ctrls, "Quotient Surface", Object.entries(info).map(([k, v]) => [k, v.name]), surf, (v) => { surf = v; draw(); });
      const ro = makeReadout(ctrls);
      function draw() {
        const { ctx, w, h } = setupCanvas(canvas);
        clear(ctx, w, h);
        const s = Math.min(w, h) * 0.56, x0 = (w - s) / 2, y0 = (h - s) / 2;
        ctx.fillStyle = "rgba(218, 232, 247, 0.5)";
        ctx.fillRect(x0, y0, s, s);
        const d = info[surf];
        // Edges
        ctx.lineWidth = 4;
        ctx.strokeStyle = "#D91E85";
        ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0 + s, y0); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x0, y0 + s); ctx.lineTo(x0 + s, y0 + s); ctx.stroke();
        ctx.strokeStyle = "#0070C0";
        ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0, y0 + s); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x0 + s, y0); ctx.lineTo(x0 + s, y0 + s); ctx.stroke();
        ctx.font = "bold 20px sans-serif"; ctx.textAlign = "center";
        ctx.fillStyle = "#D91E85";
        ctx.fillText("a " + d.arrows[0], x0 + s / 2, y0 - 10);
        ctx.fillText("a " + d.arrows[2], x0 + s / 2, y0 + s + 24);
        ctx.fillStyle = "#0070C0";
        ctx.fillText("b " + d.arrows[1], x0 - 28, y0 + s / 2);
        ctx.fillText("b " + d.arrows[3], x0 + s + 28, y0 + s / 2);
        ctx.fillStyle = "#1F3864"; ctx.font = "bold 16px sans-serif";
        ctx.fillText(d.name, w / 2, h / 2 - 4);
        ctx.font = "13px sans-serif";
        ctx.fillText(`χ = ${d.chi}`, w / 2, h / 2 + 18);
        ro.textContent = `Euler Characteristic χ = V - E + F = ${d.chi} | ${d.orient}\nFundamental Group π₁ = ${d.pi1}`;
      }
      draw();
    },

    /* 23. GEOM002: Differential Geometry Principal & Gaussian Curvature */
    diff_geom_surface(canvas, ctrls) {
      let k1 = 1.0, k2 = -1.0, yaw = 0.7;
      makeSlider(ctrls, "Principal curvature κ₁", -1.5, 1.5, 0.1, k1, (v) => { k1 = v; draw(); }, (v) => v.toFixed(1));
      makeSlider(ctrls, "Principal curvature κ₂", -1.5, 1.5, 0.1, k2, (v) => { k2 = v; draw(); }, (v) => v.toFixed(1));
      makeSlider(ctrls, "View Yaw", 0, 6.28, 0.1, yaw, (v) => { yaw = v; draw(); }, (v) => (v * 57.3).toFixed(0) + "°");
      const ro = makeReadout(ctrls);
      function draw() {
        const { ctx, w, h } = setupCanvas(canvas);
        clear(ctx, w, h);
        const cx = w / 2, cy = h * 0.54, sc = 78, pitch = 0.45;
        const P = (x, y) => project3D(x, y, 0.5 * (k1 * x * x + k2 * y * y), yaw, pitch, cx, cy, sc);
        const N = 12;
        for (let i = -N / 2; i <= N / 2; i++) {
          const u = (i / (N / 2)) * 1.3;
          ctx.strokeStyle = "#2F5496"; ctx.lineWidth = 1.2;
          ctx.beginPath();
          for (let j = -N / 2; j <= N / 2; j++) {
            const v = (j / (N / 2)) * 1.3, p = P(u, v);
            if (j === -N / 2) ctx.moveTo(p.px, p.py); else ctx.lineTo(p.px, p.py);
          }
          ctx.stroke();
          ctx.strokeStyle = "#70AD47"; ctx.lineWidth = 1.2;
          ctx.beginPath();
          for (let j = -N / 2; j <= N / 2; j++) {
            const v = (j / (N / 2)) * 1.3, p = P(v, u);
            if (j === -N / 2) ctx.moveTo(p.px, p.py); else ctx.lineTo(p.px, p.py);
          }
          ctx.stroke();
        }
        const K = k1 * k2, H = 0.5 * (k1 + k2);
        const kind = K > 0.01 ? "Elliptic (Dome/Sphere-like)" : K < -0.01 ? "Hyperbolic (Saddle)" : Math.abs(H) > 0.01 ? "Parabolic (Cylinder-like)" : "Planar (Flat)";
        ro.textContent = `Gaussian K = κ₁κ₂ = ${K.toFixed(2)} | Mean H = ½(κ₁+κ₂) = ${H.toFixed(2)}\nClassification: ${kind}`;
      }
      draw();
    },

    /* 24. DISC001: Weighted Graph Shortest Path (Dijkstra) & MST */
    graph_algo(canvas, ctrls) {
      let mode = "dijkstra";
      makeSelect(ctrls, "Graph Algorithm", [["dijkstra", "Dijkstra Shortest Path (A → F)"], ["mst", "Kruskal / Prim Minimum Spanning Tree"]], mode, (v) => { mode = v; draw(); });
      const ro = makeReadout(ctrls);
      const nodes = [
        { id: "A", x: 0.14, y: 0.5 }, { id: "B", x: 0.36, y: 0.2 }, { id: "C", x: 0.38, y: 0.8 },
        { id: "D", x: 0.64, y: 0.22 }, { id: "E", x: 0.64, y: 0.78 }, { id: "F", x: 0.87, y: 0.5 }
      ];
      const edges = [
        [0,1,4],[0,2,2],[1,2,1],[1,3,5],[2,3,8],[2,4,10],[3,4,2],[3,5,6],[4,5,3]
      ];
      const spEdges = new Set(["0-2","1-2","1-3","3-4","4-5"]); // Wait: A->C(2)->B(1)->D(5)->E(2)->F(3)=13? Check A->C(2)->B(3)->D(8)->E(10)->F(13) vs A->C(2)->B(3)->D(8)->F(14)! YES A-C-B-D-E-F = 2+1+5+2+3=13!
      const mstEdges = new Set(["0-2","1-2","1-3","3-4","4-5"]); // total weight 2+1+5+2+3 = 13! Wait let's make edge weights distinct!
      edges[3][2] = 6; // B-D = 6: A-C(2)-B(1)-D(6)-E(2)-F(3)=14, A-B(4)-D(6)-F(6)=16; MST = 2+1+6+2+3=14
      // Let's also allow C-E=5 so Dijkstra is A-C(2)-E(5)-F(3)=10 while MST is A-C(2), C-B(1), E-D(2), E-F(3), C-E(5) = 13!
      edges[5][2] = 5;
      const dijkSet = new Set(["0-2", "2-4", "4-5"]);
      const mstSet = new Set(["0-2", "1-2", "2-4", "3-4", "4-5"]);
      function draw() {
        const { ctx, w, h } = setupCanvas(canvas);
        clear(ctx, w, h);
        const active = mode === "dijkstra" ? dijkSet : mstSet;
        edges.forEach(([u, v, wt]) => {
          const key = `${u}-${v}`;
          const a = nodes[u], b = nodes[v];
          const hi = active.has(key);
          ctx.strokeStyle = hi ? "#D91E85" : "#CBD5E1";
          ctx.lineWidth = hi ? 3.5 : 1.8;
          ctx.beginPath(); ctx.moveTo(a.x * w, a.y * h); ctx.lineTo(b.x * w, b.y * h); ctx.stroke();
          ctx.fillStyle = hi ? "#C00000" : "#475569";
          ctx.font = "bold 12px sans-serif";
          ctx.fillText(String(wt), (a.x + b.x) * w / 2 + 4, (a.y + b.y) * h / 2 - 4);
        });
        nodes.forEach((nd) => {
          ctx.fillStyle = "#2F5496";
          ctx.beginPath(); ctx.arc(nd.x * w, nd.y * h, 16, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "#fff"; ctx.font = "bold 14px sans-serif"; ctx.textAlign = "center";
          ctx.fillText(nd.id, nd.x * w, nd.y * h + 5);
        });
        ro.textContent = mode === "dijkstra"
          ? "Shortest Path A → C → E → F | Total Distance = 2 + 5 + 3 = 10"
          : "Minimum Spanning Tree edges: {A-C(2), C-B(1), C-E(5), E-D(2), E-F(3)} | Total Weight = 13";
      }
      draw();
    },

    /* 25. STAT001: Central Limit Theorem & Probability Distributions */
    prob_clt(canvas, ctrls) {
      let nSample = 6, dist = "uniform", seed = 1;
      makeSelect(ctrls, "Parent Distribution", [["uniform", "Uniform U(0,1)"], ["exp", "Exponential (Skewed)"], ["bern", "Bernoulli(0.3)"]], dist, (v) => { dist = v; draw(); });
      makeSlider(ctrls, "Sample Size n (for X̄_n)", 1, 30, 1, nSample, (v) => { nSample = v; draw(); });
      makeButtons(ctrls, [{ id: "res", label: "Resample 2000 Trials", onClick: () => { seed++; draw(); } }]);
      const ro = makeReadout(ctrls);
      function draw() {
        const { ctx, w, h } = setupCanvas(canvas);
        clear(ctx, w, h);
        let s = seed * 9301 + 49297;
        const rnd = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
        const sample1 = () => dist === "uniform" ? rnd() : dist === "exp" ? -Math.log(1 - rnd() * 0.999) * 0.5 : (rnd() < 0.3 ? 1 : 0);
        const means = [];
        let mu = 0;
        for (let t = 0; t < 2000; t++) {
          let sum = 0;
          for (let i = 0; i < nSample; i++) sum += sample1();
          const m = sum / nSample;
          means.push(m); mu += m;
        }
        mu /= means.length;
        const sd = Math.sqrt(means.reduce((a, x) => a + (x - mu) * (x - mu), 0) / means.length) || 0.01;
        const xmin = Math.max(-0.1, mu - 3.5 * sd), xmax = mu + 3.5 * sd;
        const bins = 28, counts = new Array(bins).fill(0);
        means.forEach((m) => {
          const idx = Math.floor(((m - xmin) / (xmax - xmin)) * bins);
          if (idx >= 0 && idx < bins) counts[idx]++;
        });
        const binW = (xmax - xmin) / bins;
        const maxDens = Math.max(...counts.map((c) => c / (means.length * binW)), 1 / (sd * Math.sqrt(2 * Math.PI))) * 1.15;
        const { tx, ty } = drawAxes(ctx, w, h, xmin, xmax, 0, maxDens);
        counts.forEach((c, i) => {
          const dens = c / (means.length * binW);
          const xL = xmin + i * binW, xR = xL + binW;
          ctx.fillStyle = "rgba(91, 155, 213, 0.45)";
          ctx.fillRect(tx(xL), ty(dens), Math.max(1, tx(xR) - tx(xL) - 1), ty(0) - ty(dens));
        });
        ctx.strokeStyle = "#D91E85"; ctx.lineWidth = 2.6;
        ctx.beginPath();
        for (let i = 0; i <= 120; i++) {
          const x = xmin + (i / 120) * (xmax - xmin);
          const pdf = Math.exp(-0.5 * Math.pow((x - mu) / sd, 2)) / (sd * Math.sqrt(2 * Math.PI));
          if (i === 0) ctx.moveTo(tx(x), ty(pdf)); else ctx.lineTo(tx(x), ty(pdf));
        }
        ctx.stroke();
        ro.textContent = `Empirical E[X̄_${nSample}] = ${mu.toFixed(4)} | SE(X̄) = ${sd.toFixed(4)}\nMagenta curve: Normal N(μ, σ²/n) predicted by Central Limit Theorem`;
      }
      draw();
    },

    /* 26. APPL001: Numerical Root Finding (Newton-Raphson) & Gradient Descent */
    num_opt(canvas, ctrls) {
      let x0 = 2.4, iters = 4;
      makeSlider(ctrls, "Initial guess x₀", 0.5, 3.0, 0.1, x0, (v) => { x0 = v; draw(); }, (v) => v.toFixed(1));
      makeSlider(ctrls, "Newton iterations", 1, 6, 1, iters, (v) => { iters = v; draw(); });
      const ro = makeReadout(ctrls);
      const f = (x) => x * x * x - 2 * x - 5;
      const fp = (x) => 3 * x * x - 2;
      function draw() {
        const { ctx, w, h } = setupCanvas(canvas);
        clear(ctx, w, h);
        const { tx, ty } = drawAxes(ctx, w, h, 0, 3.2, -7, 16);
        ctx.strokeStyle = "#2F5496"; ctx.lineWidth = 2.5;
        ctx.beginPath();
        for (let x = 0; x <= 3.2; x += 0.04) {
          if (x === 0) ctx.moveTo(tx(x), ty(f(x))); else ctx.lineTo(tx(x), ty(f(x)));
        }
        ctx.stroke();
        let x = x0;
        const trace = [x];
        for (let k = 0; k < iters; k++) {
          const y = f(x), xn = x - y / fp(x);
          ctx.strokeStyle = "#D91E85"; ctx.lineWidth = 1.6;
          ctx.beginPath(); ctx.moveTo(tx(x), ty(0)); ctx.lineTo(tx(x), ty(y)); ctx.lineTo(tx(xn), ty(0)); ctx.stroke();
          ctx.fillStyle = "#C55A11"; ctx.beginPath(); ctx.arc(tx(x), ty(y), 4, 0, Math.PI * 2); ctx.fill();
          x = xn; trace.push(x);
        }
        ro.textContent = `f(x)=x³-2x-5 (root ≈ 2.09455148)\nIterates: ${trace.slice(0, 5).map((v) => v.toFixed(5)).join(" → ")}\nQuadratic convergence |f(x_k)| = ${Math.abs(f(x)).toExponential(2)}`;
      }
      draw();
    },

    /* 27. ECON001: Econometric OLS Regression & Consumer Indifference Curves */
    econ_market_ols(canvas, ctrls) {
      let mode = "ols", noise = 0.8, alpha = 0.45;
      makeSelect(ctrls, "Economic Model", [["ols", "Econometrics: OLS Regression (β₀ + β₁x)"], ["cobb", "Micro: Cobb-Douglas Utility & Budget Line"]], mode, (v) => { mode = v; draw(); });
      makeSlider(ctrls, "Noise σ / Utility α", 0.15, 1.5, 0.05, noise, (v) => { noise = v; alpha = Math.min(0.85, Math.max(0.15, v / 1.6)); draw(); }, (v) => v.toFixed(2));
      const ro = makeReadout(ctrls);
      function draw() {
        const { ctx, w, h } = setupCanvas(canvas);
        clear(ctx, w, h);
        if (mode === "ols") {
          const { tx, ty } = drawAxes(ctx, w, h, 0, 10, 0, 14);
          const pts = [];
          let sx = 0, sy = 0, sxx = 0, sxy = 0;
          for (let i = 1; i <= 14; i++) {
            const x = i * 0.65;
            const err = Math.sin(i * 2.3) * noise * 1.4;
            const y = 2.0 + 1.05 * x + err;
            pts.push([x, y]);
            sx += x; sy += y; sxx += x * x; sxy += x * y;
          }
          const n = pts.length, mx = sx / n, my = sy / n;
          const b1 = (sxy - n * mx * my) / (sxx - n * mx * mx);
          const b0 = my - b1 * mx;
          let sse = 0, sst = 0;
          pts.forEach(([x, y]) => {
            const yh = b0 + b1 * x;
            sse += (y - yh) ** 2; sst += (y - my) ** 2;
            ctx.strokeStyle = "rgba(197,90,17,0.55)"; ctx.setLineDash([3, 3]); ctx.lineWidth = 1.3;
            ctx.beginPath(); ctx.moveTo(tx(x), ty(y)); ctx.lineTo(tx(x), ty(yh)); ctx.stroke();
            ctx.setLineDash([]);
            ctx.fillStyle = "#2F5496"; ctx.beginPath(); ctx.arc(tx(x), ty(y), 4.5, 0, Math.PI * 2); ctx.fill();
          });
          ctx.strokeStyle = "#D91E85"; ctx.lineWidth = 2.8;
          ctx.beginPath(); ctx.moveTo(tx(0), ty(b0)); ctx.lineTo(tx(10), ty(b0 + 10 * b1)); ctx.stroke();
          ro.textContent = `OLS Fit: ŷ = ${b0.toFixed(3)} + ${b1.toFixed(3)}x\nR² = ${(1 - sse / sst).toFixed(4)} | SSE = ${sse.toFixed(2)} (minimized by normal eqs)`;
        } else {
          const { tx, ty } = drawAxes(ctx, w, h, 0, 12, 0, 12);
          const I = 10, p1 = 1, p2 = 1;
          const xStar = (alpha * I) / p1, yStar = ((1 - alpha) * I) / p2;
          const uStar = Math.pow(xStar, alpha) * Math.pow(yStar, 1 - alpha);
          [0.65, 1.0, 1.35].forEach((mult, idx) => {
            const U = uStar * mult;
            ctx.strokeStyle = idx === 1 ? "#D91E85" : "#94A3B8"; ctx.lineWidth = idx === 1 ? 2.8 : 1.5;
            ctx.beginPath();
            for (let x = 0.35; x <= 11.5; x += 0.12) {
              const y = Math.pow(U / Math.pow(x, alpha), 1 / (1 - alpha));
              if (y > 12.5) continue;
              if (x === 0.35 || y > 12) ctx.moveTo(tx(x), ty(y)); else ctx.lineTo(tx(x), ty(y));
            }
            ctx.stroke();
          });
          ctx.strokeStyle = "#2F5496"; ctx.lineWidth = 2.6;
          ctx.beginPath(); ctx.moveTo(tx(0), ty(I / p2)); ctx.lineTo(tx(I / p1), ty(0)); ctx.stroke();
          ctx.fillStyle = "#70AD47"; ctx.beginPath(); ctx.arc(tx(xStar), ty(yStar), 6, 0, Math.PI * 2); ctx.fill();
          ro.textContent = `Cobb-Douglas U = x^${alpha.toFixed(2)} y^${(1-alpha).toFixed(2)} | Budget x+y = 10\nOptimum (x*,y*) = (${xStar.toFixed(2)}, ${yStar.toFixed(2)}) where MRS = p₁/p₂`;
        }
      }
      draw();
    },

    /* 28. FIN001: Black-Scholes Option Pricing & Greeks Visualizer */
    fin_blackscholes(canvas, ctrls) {
      let K = 100, sigma = 0.25, T = 1.0, r = 0.05;
      makeSlider(ctrls, "Volatility σ", 0.05, 0.8, 0.05, sigma, (v) => { sigma = v; draw(); }, (v) => (v * 100).toFixed(0) + "%");
      makeSlider(ctrls, "Time to Expiry T (yr)", 0.05, 3.0, 0.05, T, (v) => { T = v; draw(); }, (v) => v.toFixed(2));
      makeSlider(ctrls, "Risk-free Rate r", 0.0, 0.12, 0.01, r, (v) => { r = v; draw(); }, (v) => (v * 100).toFixed(0) + "%");
      const ro = makeReadout(ctrls);
      function ncdf(x) {
        const a1 = 0.254829592, a2 = -0.284496736, a3 = 1.421413741, a4 = -1.453152027, a5 = 1.061405429, p = 0.3275911;
        const s = x < 0 ? -1 : 1; x = Math.abs(x) / Math.SQRT2;
        const t = 1 / (1 + p * x);
        const y = 1 - (((((a5 * t + a4) * t) + a3) * t + a2) * t + a1) * t * Math.exp(-x * x);
        return 0.5 * (1 + s * y);
      }
      function bsmCall(S) {
        const sq = sigma * Math.sqrt(T);
        const d1 = (Math.log(S / K) + (r + 0.5 * sigma * sigma) * T) / sq;
        const d2 = d1 - sq;
        return { C: S * ncdf(d1) - K * Math.exp(-r * T) * ncdf(d2), delta: ncdf(d1), d1, d2 };
      }
      function draw() {
        const { ctx, w, h } = setupCanvas(canvas);
        clear(ctx, w, h);
        const { tx, ty } = drawAxes(ctx, w, h, 40, 160, 0, 75);
        // Intrinsic payoff max(S-K, 0)
        ctx.strokeStyle = "#94A3B8"; ctx.setLineDash([5, 4]); ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(tx(40), ty(0)); ctx.lineTo(tx(K), ty(0)); ctx.lineTo(tx(160), ty(60)); ctx.stroke();
        ctx.setLineDash([]);
        // Black-Scholes Call price curve
        ctx.strokeStyle = "#2F5496"; ctx.lineWidth = 2.8;
        ctx.beginPath();
        for (let S = 40; S <= 160; S += 1.5) {
          const { C } = bsmCall(S);
          if (S === 40) ctx.moveTo(tx(S), ty(C)); else ctx.lineTo(tx(S), ty(C));
        }
        ctx.stroke();
        // Put price via put-call parity
        ctx.strokeStyle = "#D91E85"; ctx.lineWidth = 2.2;
        ctx.beginPath();
        for (let S = 40; S <= 160; S += 1.5) {
          const { C } = bsmCall(S);
          const P = C - S + K * Math.exp(-r * T);
          if (S === 40) ctx.moveTo(tx(S), ty(P)); else ctx.lineTo(tx(S), ty(P));
        }
        ctx.stroke();
        const atm = bsmCall(K);
        const putATM = atm.C - K + K * Math.exp(-r * T);
        ro.textContent = `ATM (S=K=100): Call C = $${atm.C.toFixed(2)} | Put P = $${putATM.toFixed(2)}\nDelta Δ = N(d₁) = ${atm.delta.toFixed(3)} | Put-Call Parity C-P = S - Ke^(-rT)`;
      }
      draw();
    },

    /* 29. MLDS001: Gradient Descent on Non-Isotropic Loss Bowl & Momentum */
    ml_grad_svm(canvas, ctrls) {
      let lr = 0.14, beta = 0.6, steps = 18;
      makeSlider(ctrls, "Learning Rate η", 0.02, 0.32, 0.01, lr, (v) => { lr = v; draw(); }, (v) => v.toFixed(2));
      makeSlider(ctrls, "Momentum β", 0.0, 0.9, 0.05, beta, (v) => { beta = v; draw(); }, (v) => v.toFixed(2));
      makeSlider(ctrls, "Iterations", 4, 35, 1, steps, (v) => { steps = v; draw(); });
      const ro = makeReadout(ctrls);
      function draw() {
        const { ctx, w, h } = setupCanvas(canvas);
        clear(ctx, w, h);
        const { tx, ty } = drawAxes(ctx, w, h, -3.5, 3.5, -2.5, 2.5);
        // Loss contours L(w1,w2) = 0.5*w1^2 + 3.5*w2^2
        [0.4, 1.2, 2.5, 4.5, 7.5].forEach((c) => {
          ctx.strokeStyle = "#CBD5E1"; ctx.lineWidth = 1.2;
          ctx.beginPath();
          for (let i = 0; i <= 80; i++) {
            const a = (i / 80) * Math.PI * 2;
            const x = Math.sqrt(2 * c) * Math.cos(a), y = Math.sqrt(c / 3.5) * Math.sin(a);
            if (i === 0) ctx.moveTo(tx(x), ty(y)); else ctx.lineTo(tx(x), ty(y));
          }
          ctx.stroke();
        });
        // Vanilla GD (blue) vs Momentum (magenta)
        let x1 = -2.8, y1 = 1.4, x2 = -2.8, y2 = 1.4, vx = 0, vy = 0;
        ctx.strokeStyle = "#2F5496"; ctx.lineWidth = 2.1; ctx.beginPath(); ctx.moveTo(tx(x1), ty(y1));
        for (let k = 0; k < steps; k++) { x1 -= lr * x1; y1 -= lr * 7 * y1; ctx.lineTo(tx(x1), ty(y1)); }
        ctx.stroke();
        ctx.strokeStyle = "#D91E85"; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(tx(x2), ty(y2));
        for (let k = 0; k < steps; k++) {
          vx = beta * vx - lr * x2; vy = beta * vy - lr * 7 * y2;
          x2 += vx; y2 += vy; ctx.lineTo(tx(x2), ty(y2));
        }
        ctx.stroke();
        const l1 = 0.5 * x1 * x1 + 3.5 * y1 * y1, l2 = 0.5 * x2 * x2 + 3.5 * y2 * y2;
        ro.textContent = `Condition κ = 7: L(w) = 0.5w₁² + 3.5w₂²\nGD Loss = ${l1.toExponential(2)} | Momentum Loss = ${l2.toExponential(2)}`;
      }
      draw();
    },

    /* 30. PHYS001: Keplerian Elliptic Orbit & Quantum Particle-in-a-Box */
    phys_orbit_wave(canvas, ctrls) {
      let mode = "kepler", e = 0.55, nQ = 3;
      makeSelect(ctrls, "Physics Lab", [["kepler", "Classical: Kepler Orbit r(θ)=p/(1+e cosθ)"], ["quantum", "Quantum: Particle in 1D Infinite Well ψ_n(x)"]], mode, (v) => { mode = v; draw(); });
      makeSlider(ctrls, "Eccentricity e / Quantum n", 0.0, 0.85, 0.05, e, (v) => { e = v; nQ = Math.max(1, Math.min(6, Math.round(v * 6) + 1)); draw(); }, (v) => v.toFixed(2));
      const ro = makeReadout(ctrls);
      function draw() {
        const { ctx, w, h } = setupCanvas(canvas);
        clear(ctx, w, h);
        if (mode === "kepler") {
          const { tx, ty } = drawAxes(ctx, w, h, -4.5, 2.5, -2.5, 2.5);
          const p = 1.2;
          ctx.strokeStyle = "#2F5496"; ctx.lineWidth = 2.6;
          ctx.beginPath();
          for (let i = 0; i <= 180; i++) {
            const th = (i / 180) * Math.PI * 2;
            const r = p / (1 + e * Math.cos(th));
            if (i === 0) ctx.moveTo(tx(r * Math.cos(th)), ty(r * Math.sin(th)));
            else ctx.lineTo(tx(r * Math.cos(th)), ty(r * Math.sin(th)));
          }
          ctx.closePath(); ctx.stroke();
          ctx.fillStyle = "#C55A11"; ctx.beginPath(); ctx.arc(tx(0), ty(0), 7, 0, Math.PI * 2); ctx.fill();
          const a = p / (1 - e * e), b = a * Math.sqrt(1 - e * e);
          ro.textContent = `Kepler Conic: e = ${e.toFixed(2)} | Semi-major a = ${a.toFixed(2)}, b = ${b.toFixed(2)}\nPerihelion r_min = ${(p/(1+e)).toFixed(2)} | Aphelion r_max = ${(p/(1-e)).toFixed(2)}`;
        } else {
          const { tx, ty } = drawAxes(ctx, w, h, 0, 1, -1.6, 2.2);
          ctx.strokeStyle = "#2F5496"; ctx.lineWidth = 2.6;
          ctx.beginPath();
          for (let x = 0; x <= 1; x += 0.008) {
            const psi = Math.SQRT2 * Math.sin(nQ * Math.PI * x);
            if (x === 0) ctx.moveTo(tx(x), ty(psi)); else ctx.lineTo(tx(x), ty(psi));
          }
          ctx.stroke();
          ctx.fillStyle = "rgba(217,30,133,0.22)";
          ctx.beginPath(); ctx.moveTo(tx(0), ty(0));
          for (let x = 0; x <= 1; x += 0.008) {
            const prob = 2 * Math.sin(nQ * Math.PI * x) ** 2;
            ctx.lineTo(tx(x), ty(prob));
          }
          ctx.lineTo(tx(1), ty(0)); ctx.closePath(); ctx.fill();
          ro.textContent = `Quantum State n = ${nQ}: ψ_n(x) = √2 sin(${nQ}πx) (blue) & |ψ_n|² (magenta)\nQuantized Energy E_n = ${nQ * nQ} E₁ | Nodes = ${nQ - 1}`;
        }
      }
      draw();
    },

    /* 31. ENGM001: Mohr's Circle of Stress & Euler-Bernoulli Beam Bending */
    eng_beam_mohr(canvas, ctrls) {
      let sx = 80, sy = 20, txy = 40;
      makeSlider(ctrls, "Normal Stress σ_x (MPa)", -60, 120, 5, sx, (v) => { sx = v; draw(); });
      makeSlider(ctrls, "Normal Stress σ_y (MPa)", -60, 120, 5, sy, (v) => { sy = v; draw(); });
      makeSlider(ctrls, "Shear Stress τ_xy (MPa)", 0, 80, 5, txy, (v) => { txy = v; draw(); });
      const ro = makeReadout(ctrls);
      function draw() {
        const { ctx, w, h } = setupCanvas(canvas);
        clear(ctx, w, h);
        const { tx, ty } = drawAxes(ctx, w, h, -120, 180, -110, 110);
        const avg = 0.5 * (sx + sy), R = Math.hypot(0.5 * (sx - sy), txy);
        ctx.strokeStyle = "#2F5496"; ctx.lineWidth = 2.6;
        ctx.fillStyle = "rgba(218,232,247,0.35)";
        ctx.beginPath();
        for (let i = 0; i <= 100; i++) {
          const a = (i / 100) * Math.PI * 2;
          const x = avg + R * Math.cos(a), y = R * Math.sin(a);
          if (i === 0) ctx.moveTo(tx(x), ty(y)); else ctx.lineTo(tx(x), ty(y));
        }
        ctx.closePath(); ctx.fill(); ctx.stroke();
        // Diameter joining (sx, txy) and (sy, -txy)
        ctx.strokeStyle = "#D91E85"; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.moveTo(tx(sx), ty(txy)); ctx.lineTo(tx(sy), ty(-txy)); ctx.stroke();
        [[sx, txy, "#D91E85"], [sy, -txy, "#D91E85"], [avg + R, 0, "#70AD47"], [avg - R, 0, "#70AD47"]].forEach(([x, y, c]) => {
          ctx.fillStyle = c; ctx.beginPath(); ctx.arc(tx(x), ty(y), 5, 0, Math.PI * 2); ctx.fill();
        });
        const thetaP = 0.5 * Math.atan2(2 * txy, sx - sy) * (180 / Math.PI);
        ro.textContent = `Principal Stresses: σ₁ = ${(avg + R).toFixed(1)} MPa, σ₂ = ${(avg - R).toFixed(1)} MPa\nMax Shear τ_max = ${R.toFixed(1)} MPa | Principal Angle θ_p = ${thetaP.toFixed(1)}°`;
      }
      draw();
    },

    /* 32. CLIM001: Climate Radiative Energy Balance & SIR Epidemic Dynamics */
    clim_ebm_sir(canvas, ctrls) {
      let mode = "ebm", albedo = 0.30, epsG = 0.62;
      makeSelect(ctrls, "System Model", [["ebm", "Climate: Radiative Energy Balance T_eq(α,ε)"], ["sir", "Ecology/Health: SIR Epidemic ODE"]], mode, (v) => { mode = v; draw(); });
      makeSlider(ctrls, "Albedo α / Transmission β", 0.10, 0.70, 0.02, albedo, (v) => { albedo = v; draw(); }, (v) => v.toFixed(2));
      makeSlider(ctrls, "Greenhouse ε / Recovery γ", 0.10, 0.90, 0.02, epsG, (v) => { epsG = v; draw(); }, (v) => v.toFixed(2));
      const ro = makeReadout(ctrls);
      function draw() {
        const { ctx, w, h } = setupCanvas(canvas);
        clear(ctx, w, h);
        if (mode === "ebm") {
          const { tx, ty } = drawAxes(ctx, w, h, 220, 320, 100, 460);
          const S0 = 1361, sig = 5.67037e-8;
          const Fin = (S0 / 4) * (1 - albedo);
          // Absorbed solar horizontal line
          ctx.strokeStyle = "#C55A11"; ctx.lineWidth = 2.6;
          ctx.beginPath(); ctx.moveTo(tx(220), ty(Fin)); ctx.lineTo(tx(320), ty(Fin)); ctx.stroke();
          // Outgoing longwave (1 - epsG/2) * sig * T^4
          ctx.strokeStyle = "#2F5496"; ctx.lineWidth = 2.8;
          ctx.beginPath();
          for (let T = 220; T <= 320; T += 2) {
            const Fout = (1 - 0.5 * epsG) * sig * Math.pow(T, 4);
            if (T === 220) ctx.moveTo(tx(T), ty(Fout)); else ctx.lineTo(tx(T), ty(Fout));
          }
          ctx.stroke();
          const Teq = Math.pow(Fin / ((1 - 0.5 * epsG) * sig), 0.25);
          ctx.fillStyle = "#D91E85"; ctx.beginPath(); ctx.arc(tx(Teq), ty(Fin), 6, 0, Math.PI * 2); ctx.fill();
          ro.textContent = `Absorbed Solar = ${Fin.toFixed(1)} W/m² | Greenhouse ε = ${epsG.toFixed(2)}\nEquilibrium Surface Temp T_eq = ${Teq.toFixed(1)} K (${(Teq - 273.15).toFixed(1)} °C)`;
        } else {
          const { tx, ty } = drawAxes(ctx, w, h, 0, 50, 0, 1.05);
          const beta = albedo * 1.4, gamma = Math.max(0.08, epsG * 0.4);
          let S = 0.99, I = 0.01, R = 0, dt = 0.2, peakI = 0;
          const sPts = [], iPts = [], rPts = [];
          for (let t = 0; t <= 50; t += dt) {
            sPts.push([t, S]); iPts.push([t, I]); rPts.push([t, R]);
            if (I > peakI) peakI = I;
            const dS = -beta * S * I, dI = beta * S * I - gamma * I, dR = gamma * I;
            S += dS * dt; I += dI * dt; R += dR * dt;
          }
          [[sPts, "#2F5496"], [iPts, "#D91E85"], [rPts, "#70AD47"]].forEach(([pts, col]) => {
            ctx.strokeStyle = col; ctx.lineWidth = 2.4; ctx.beginPath();
            pts.forEach(([t, v], k) => k === 0 ? ctx.moveTo(tx(t), ty(v)) : ctx.lineTo(tx(t), ty(v)));
            ctx.stroke();
          });
          ro.textContent = `SIR Model: R₀ = β/γ = ${(beta / gamma).toFixed(2)} | Peak Infected = ${(peakI * 100).toFixed(1)}%\nBlue: S(t) · Magenta: I(t) · Green: R(t)`;
        }
      }
      draw();
    }
  };

  window.KingsMathLabs = {
    mountAll() {
      document.querySelectorAll(".math-lab-card[data-lab]").forEach((card) => {
        const kind = card.dataset.lab;
        const fn = LABS[kind];
        const canvas = card.querySelector("canvas");
        const ctrls = card.querySelector(".math-lab-controls");
        if (fn && canvas && ctrls) {
          fn(canvas, ctrls);
        }
      });
    }
  };
})();
