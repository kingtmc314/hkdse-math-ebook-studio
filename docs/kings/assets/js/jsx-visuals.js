/* ============================================================================
 * KINGS Academy Open-Source JSXGraph (github.com/jsxgraph/jsxgraph) Bridge
 * Provides on-demand interactive, draggable mathematical figures directly
 * inside Definitions, Theorems, Worked Examples, and Exercises (100% offline).
 * ============================================================================ */
(function () {
  "use strict";

  function mountPreset(boardId, preset) {
    if (!window.JXG || !window.JXG.JSXGraph) return;
    const opts = {
      axis: true,
      showCopyright: false,
      showNavigation: true,
      boundingbox: [-4.2, 3.6, 4.2, -3.2],
      pan: { enabled: true },
      zoom: { wheel: true },
    };

    if (preset === "derivative") {
      const b = JXG.JSXGraph.initBoard(boardId, { ...opts, boundingbox: [-3.2, 4.5, 4.2, -1.5] });
      const f = (x) => 0.35 * x * x + 0.3;
      const df = (x) => 0.7 * x;
      const g = b.create("functiongraph", [f], { strokeColor: "#2F5496", strokeWidth: 2.6 });
      const p = b.create("glider", [1.5, f(1.5), g], { name: "P (drag)", color: "#D91E85", size: 4 });
      b.create("line", [p, [() => p.X() + 1, () => p.Y() + df(p.X())]], { strokeColor: "#D91E85", strokeWidth: 2 });
      b.create("text", [-2.9, 3.9, () => `x = ${p.X().toFixed(2)},  f'(x) = ${df(p.X()).toFixed(2)}`], { fontSize: 13, color: "#1F3864" });
      return;
    }

    if (preset === "epsilon_delta") {
      const b = JXG.JSXGraph.initBoard(boardId, { ...opts, boundingbox: [-1.2, 4.2, 4.5, -1.0] });
      const eps = b.create("slider", [[0.2, 3.6], [2.4, 3.6], [0.15, 0.55, 1.2]], { name: "ε" });
      const f = (x) => 0.65 * x + 0.6;
      b.create("functiongraph", [f], { strokeColor: "#2F5496", strokeWidth: 2.6 });
      const a = 2.0, L = f(a);
      b.create("polygon", [[-1, () => L - eps.Value()], [4.5, () => L - eps.Value()], [4.5, () => L + eps.Value()], [-1, () => L + eps.Value()]], { fillColor: "#FFF3A1", fillOpacity: 0.45, borders: { strokeColor: "#C55A11", dash: 2 } });
      b.create("polygon", [[() => a - eps.Value() / 0.65, -1], [() => a + eps.Value() / 0.65, -1], [() => a + eps.Value() / 0.65, 4.2], [() => a - eps.Value() / 0.65, 4.2]], { fillColor: "#DAE8F7", fillOpacity: 0.45, borders: { strokeColor: "#2F5496", dash: 2 } });
      b.create("point", [a, L], { name: "(a, L)", fixed: true, color: "#D91E85" });
      return;
    }

    if (preset === "riemann") {
      const b = JXG.JSXGraph.initBoard(boardId, { ...opts, boundingbox: [-0.6, 3.6, 4.4, -0.8] });
      const n = b.create("slider", [[0.2, 3.1], [2.6, 3.1], [2, 8, 28]], { name: "n", snapWidth: 1 });
      const f = (x) => 1.1 + 0.75 * Math.sin(1.2 * x) + 0.15 * x;
      b.create("riemannsum", [f, () => n.Value(), "midpoint", 0.3, 3.7], { fillColor: "#F4B183", fillOpacity: 0.55, strokeColor: "#C55A11" });
      b.create("functiongraph", [f, 0, 4.1], { strokeColor: "#2F5496", strokeWidth: 2.6 });
      return;
    }

    if (preset === "taylor") {
      const b = JXG.JSXGraph.initBoard(boardId, { ...opts, boundingbox: [-4.0, 2.5, 4.0, -2.5] });
      const deg = b.create("slider", [[-3.5, 2.0], [-0.5, 2.0], [1, 3, 9]], { name: "degree", snapWidth: 2 });
      b.create("functiongraph", [(x) => Math.sin(x)], { strokeColor: "#2F5496", strokeWidth: 2.5 });
      b.create("functiongraph", [(x) => {
        let s = 0, term = x;
        for (let k = 1; k <= deg.Value(); k += 2) {
          s += term;
          term *= -(x * x) / ((k + 1) * (k + 2));
        }
        return s;
      }], { strokeColor: "#D91E85", strokeWidth: 2.2, dash: 2 });
      return;
    }

    if (preset === "linear_map") {
      const b = JXG.JSXGraph.initBoard(boardId, { ...opts, boundingbox: [-3.5, 3.5, 3.5, -3.5] });
      const o = b.create("point", [0, 0], { fixed: true, visible: false });
      const u = b.create("point", [1.8, 0.5], { name: "Ae₁ (drag)", color: "#70AD47" });
      const v = b.create("point", [0.6, 1.7], { name: "Ae₂ (drag)", color: "#D91E85" });
      const uv = b.create("point", [() => u.X() + v.X(), () => u.Y() + v.Y()], { visible: false });
      b.create("polygon", [o, u, uv, v], { fillColor: "#DAE8F7", fillOpacity: 0.55 });
      b.create("arrow", [o, u], { strokeColor: "#385723", strokeWidth: 2.5 });
      b.create("arrow", [o, v], { strokeColor: "#D91E85", strokeWidth: 2.5 });
      b.create("text", [-3.2, 3.0, () => `det(A) = ${(u.X() * v.Y() - u.Y() * v.X()).toFixed(2)}`], { fontSize: 13, color: "#1F3864" });
      return;
    }

    if (preset === "normal_dist") {
      const b = JXG.JSXGraph.initBoard(boardId, { ...opts, boundingbox: [-4.0, 0.65, 4.0, -0.15] });
      const s = b.create("slider", [[-3.5, 0.55], [-0.5, 0.55], [0.45, 1.0, 2.2]], { name: "σ" });
      const mu = b.create("slider", [[0.6, 0.55], [3.3, 0.55], [-1.5, 0, 1.5]], { name: "μ" });
      b.create("functiongraph", [(x) => {
        const sig = s.Value(), m = mu.Value();
        return Math.exp(-0.5 * Math.pow((x - m) / sig, 2)) / (sig * Math.sqrt(2 * Math.PI));
      }], { strokeColor: "#2F5496", strokeWidth: 2.6 });
      return;
    }

    if (preset === "option_payoff") {
      const b = JXG.JSXGraph.initBoard(boardId, { ...opts, boundingbox: [-0.5, 4.5, 6.5, -1.0] });
      const K = b.create("slider", [[0.5, 4.0], [3.5, 4.0], [1.5, 3.0, 4.8]], { name: "Strike K" });
      b.create("functiongraph", [(x) => Math.max(0, x - K.Value()), 0, 6.2], { strokeColor: "#2F5496", strokeWidth: 2.6 });
      b.create("functiongraph", [(x) => 0.5 * ((x - K.Value()) + Math.sqrt((x - K.Value()) * (x - K.Value()) + 0.45)), 0, 6.2], { strokeColor: "#D91E85", strokeWidth: 2.2 });
      return;
    }

    if (preset === "econ_sd") {
      const b = JXG.JSXGraph.initBoard(boardId, { ...opts, boundingbox: [-0.5, 5.2, 6.2, -0.6] });
      const sh = b.create("slider", [[0.4, 4.6], [3.2, 4.6], [-1.2, 0.0, 1.2]], { name: "Demand shift" });
      b.create("functiongraph", [(q) => 4.2 + sh.Value() - 0.65 * q, 0, 6], { strokeColor: "#2F5496", strokeWidth: 2.6 });
      b.create("functiongraph", [(q) => 0.6 + 0.55 * q, 0, 6], { strokeColor: "#385723", strokeWidth: 2.6 });
      b.create("point", [() => (3.6 + sh.Value()) / 1.2, () => 0.6 + 0.55 * ((3.6 + sh.Value()) / 1.2)], { name: "E*", color: "#D91E85" });
      return;
    }

    if (preset === "oscillator" || preset === "fourier") {
      const b = JXG.JSXGraph.initBoard(boardId, { ...opts, boundingbox: [-0.5, 2.6, 8.0, -2.4] });
      const z = b.create("slider", [[0.4, 2.1], [3.8, 2.1], [0.05, 0.25, 1.2]], { name: "damping ζ" });
      b.create("functiongraph", [(t) => 1.8 * Math.exp(-z.Value() * t) * Math.cos(3.0 * t), 0, 7.8], { strokeColor: "#2F5496", strokeWidth: 2.6 });
      b.create("functiongraph", [(t) => 1.8 * Math.exp(-z.Value() * t), 0, 7.8], { strokeColor: "#C55A11", dash: 2, strokeWidth: 1.5 });
      return;
    }

    if (preset === "complex_contour" || preset === "unit_circle" || preset === "conic") {
      const b = JXG.JSXGraph.initBoard(boardId, { ...opts, boundingbox: [-3.2, 2.8, 3.2, -2.8] });
      const r = b.create("slider", [[-2.8, 2.3], [-0.4, 2.3], [0.6, 1.5, 2.4]], { name: "R" });
      b.create("circle", [[0, 0], () => r.Value()], { strokeColor: "#2F5496", strokeWidth: 2.4, fillColor: "#DAE8F7", fillOpacity: 0.25 });
      b.create("point", [0.8, 0.6], { name: "z₁ (drag)", color: "#D91E85" });
      b.create("point", [-0.9, -0.5], { name: "z₂ (drag)", color: "#70AD47" });
      return;
    }

    // Default interactive draggable curve & tangent (covers venn, graph, phase_plane, sequence, function_curve)
    const b = JXG.JSXGraph.initBoard(boardId, { ...opts, boundingbox: [-3.5, 3.2, 3.5, -2.2] });
    const a = b.create("slider", [[-3.1, 2.6], [-0.4, 2.6], [0.3, 1.0, 2.5]], { name: "a" });
    b.create("functiongraph", [(x) => a.Value() * Math.sin(x) + 0.25 * x], { strokeColor: "#2F5496", strokeWidth: 2.6 });
  }

  document.addEventListener("DOMContentLoaded", () => {
    let seq = 0;
    document.querySelectorAll(".bv-jsx-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const wrap = btn.closest(".block-visual-wrap");
        if (!wrap) return;
        let box = wrap.querySelector(".jsx-board-host");
        if (box) {
          box.style.display = box.style.display === "none" ? "block" : "none";
          btn.textContent = box.style.display === "none" ? "Interactive JSXGraph" : "Hide JSXGraph";
          return;
        }
        box = document.createElement("div");
        box.className = "jsx-board-host jxgbox";
        const id = "kings_jxg_" + (++seq);
        box.id = id;
        wrap.appendChild(box);
        btn.textContent = "Hide JSXGraph";
        mountPreset(id, btn.dataset.jsx || "function_curve");
      });
    });
  });
})();
