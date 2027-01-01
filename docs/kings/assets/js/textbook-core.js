/* ==========================================================================
   KINGS Academy Interactive Textbook Core Runtime
   - Offline KaTeX math rendering
   - Full Textbook vs Guided Step-by-Step Reveal mode
   - Expandable ANS drawers + Mastery Progress persistence
   - Live in-book search
   ========================================================================== */

(function () {
  function initKaTeX() {
    if (typeof renderMathInElement === "function") {
      renderMathInElement(document.body, {
        delimiters: [
          { left: "$$", right: "$$", display: true },
          { left: "\\[", right: "\\]", display: true },
          { left: "$", right: "$", display: false },
          { left: "\\(", right: "\\)", display: false }
        ],
        throwOnError: false,
        strict: "ignore"
      });
    }
  }

  function initGuidedMode() {
    const modeBtn = document.getElementById("toggleGuidedMode");
    if (!modeBtn) return;

    const examples = document.querySelectorAll(".worked-example");
    examples.forEach((ex) => {
      const steps = Array.from(ex.querySelectorAll(".step-row"));
      const nextBtn = ex.querySelector(".btn-next-step");
      const allBtn = ex.querySelector(".btn-all-steps");
      const resetBtn = ex.querySelector(".btn-reset-steps");
      let shown = steps.length;

      function applySteps() {
        const guided = document.body.classList.contains("guided-mode");
        steps.forEach((st, idx) => {
          st.classList.toggle("hidden-step", guided && idx >= shown);
        });
        if (nextBtn) {
          nextBtn.textContent =
            shown >= steps.length
              ? `All ${steps.length} Steps Shown`
              : `Reveal Step ${shown + 1} / ${steps.length}`;
          nextBtn.disabled = shown >= steps.length;
        }
      }

      ex._resetGuided = () => {
        shown = Math.min(1, steps.length);
        applySteps();
      };
      ex._showAll = () => {
        shown = steps.length;
        applySteps();
      };

      if (nextBtn) {
        nextBtn.addEventListener("click", () => {
          if (shown < steps.length) {
            shown++;
            applySteps();
          }
        });
      }
      if (allBtn) {
        allBtn.addEventListener("click", () => {
          shown = steps.length;
          applySteps();
        });
      }
      if (resetBtn) {
        resetBtn.addEventListener("click", () => {
          shown = 1;
          applySteps();
        });
      }
    });

    modeBtn.addEventListener("click", () => {
      const entering = !document.body.classList.contains("guided-mode");
      document.body.classList.toggle("guided-mode", entering);
      modeBtn.classList.toggle("active", entering);
      modeBtn.textContent = entering ? "Guided Mode: ON" : "Guided Step Mode";
      examples.forEach((ex) => (entering ? ex._resetGuided() : ex._showAll()));
    });
  }

  function initAnsToggle() {
    const btn = document.getElementById("toggleAllAns");
    if (!btn) return;
    let opened = false;
    btn.addEventListener("click", () => {
      opened = !opened;
      document.querySelectorAll(".ans-drawer").forEach((d) => {
        d.open = opened;
      });
      btn.classList.toggle("active", opened);
      btn.textContent = opened ? "Hide All ANS" : "Show All ANS";
    });
  }

  function initProgress() {
    const courseCode = document.body.dataset.courseCode || "COURSE";
    const key = "kings_progress_" + courseCode;
    const checks = Array.from(document.querySelectorAll(".mastery-check"));
    const fill = document.getElementById("progressFill");
    const label = document.getElementById("progressLabel");
    if (!checks.length) return;

    let saved = {};
    try {
      saved = JSON.parse(localStorage.getItem(key) || "{}");
    } catch (e) {
      saved = {};
    }

    function updateBar() {
      const done = checks.filter((c) => c.checked).length;
      const pct = Math.round((done / checks.length) * 100);
      if (fill) fill.style.width = pct + "%";
      if (label) label.textContent = `${done} / ${checks.length} exercises mastered (${pct}%)`;
    }

    checks.forEach((c) => {
      if (saved[c.dataset.exId]) c.checked = true;
      c.addEventListener("change", () => {
        saved[c.dataset.exId] = c.checked;
        try {
          localStorage.setItem(key, JSON.stringify(saved));
        } catch (e) {}
        updateBar();
      });
    });
    updateBar();
  }

  function initSearch() {
    const input = document.getElementById("bookSearch");
    if (!input) return;
    const items = Array.from(document.querySelectorAll(".toc-chapter, .toc-sublist li"));
    input.addEventListener("input", () => {
      const q = input.value.trim().toLowerCase();
      items.forEach((li) => {
        const match = !q || li.textContent.toLowerCase().includes(q);
        li.style.display = match ? "" : "none";
      });
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    initKaTeX();
    initGuidedMode();
    initAnsToggle();
    initProgress();
    initSearch();
    if (window.KingsMathLabs && typeof window.KingsMathLabs.mountAll === "function") {
      window.KingsMathLabs.mountAll();
    }
  });
})();
