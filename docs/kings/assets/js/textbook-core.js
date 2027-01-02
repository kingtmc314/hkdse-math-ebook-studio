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

  function initReadingControls() {
    const downBtn = document.getElementById("btnFontDown");
    const upBtn = document.getElementById("btnFontUp");
    const themeBtn = document.getElementById("btnThemeCycle");

    let fontPx = 19;
    try {
      const savedPx = parseInt(localStorage.getItem("kings_font_px") || "19", 10);
      if (savedPx >= 15 && savedPx <= 26) fontPx = savedPx;
    } catch (e) {}
    const applyFont = () => {
      document.documentElement.style.setProperty("--ebook-font-px", fontPx + "px");
      try { localStorage.setItem("kings_font_px", String(fontPx)); } catch (e) {}
    };
    applyFont();
    if (downBtn) downBtn.addEventListener("click", () => { fontPx = Math.max(15, fontPx - 1); applyFont(); });
    if (upBtn) upBtn.addEventListener("click", () => { fontPx = Math.min(26, fontPx + 1); applyFont(); });

    const themes = ["light", "sepia", "dark"];
    const labels = { light: "Theme: Light", sepia: "Theme: Sepia", dark: "Theme: Dark" };
    let tIdx = 0;
    try {
      const savedTheme = localStorage.getItem("kings_theme") || "light";
      const idx = themes.indexOf(savedTheme);
      if (idx >= 0) tIdx = idx;
    } catch (e) {}
    const applyTheme = () => {
      const t = themes[tIdx];
      document.body.classList.remove("theme-sepia", "theme-dark");
      if (t !== "light") document.body.classList.add("theme-" + t);
      if (themeBtn) themeBtn.textContent = labels[t];
      try { localStorage.setItem("kings_theme", t); } catch (e) {}
    };
    applyTheme();
    if (themeBtn) themeBtn.addEventListener("click", () => { tIdx = (tIdx + 1) % themes.length; applyTheme(); });

    // Highlight active chapter in sidebar TOC on scroll
    if ("IntersectionObserver" in window) {
      const sheets = document.querySelectorAll("section.page-sheet[id]");
      const tocLinks = new Map();
      document.querySelectorAll(".toc-chapter > a[href^='#']").forEach((a) => {
        tocLinks.set(a.getAttribute("href").slice(1), a);
      });
      const io = new IntersectionObserver((entries) => {
        entries.forEach((en) => {
          if (en.isIntersecting) {
            tocLinks.forEach((el) => el.classList.remove("active"));
            const active = tocLinks.get(en.target.id);
            if (active) active.classList.add("active");
          }
        });
      }, { rootMargin: "-15% 0px -70% 0px" });
      sheets.forEach((s) => io.observe(s));
    }
  }

  function initInteractiveLabels() {
    const courseCode = document.body.dataset.courseCode || "COURSE";
    const bmKey = "kings_bookmarks_" + courseCode;
    let bookmarks = {};
    try { bookmarks = JSON.parse(localStorage.getItem(bmKey) || "{}"); } catch (e) {}

    // Floating toast helper
    const toast = document.createElement("div");
    toast.className = "kings-toast";
    document.body.appendChild(toast);
    let toastTimer = null;
    function showToast(msg) {
      toast.textContent = msg;
      toast.classList.add("show");
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => toast.classList.remove("show"), 1900);
    }

    // 1. Clickable Bookmarking on Definition, Theorem, Example & Proof Labels
    const labelEls = document.querySelectorAll(".calc-def-badge, .calc-thm-badge, .example-label, .proof-derivation-title");
    labelEls.forEach((el, idx) => {
      const id = "lbl-" + idx;
      el.title = "Click to bookmark / save this item";
      if (bookmarks[id]) el.classList.add("label-bookmarked");
      el.addEventListener("click", () => {
        const nowSaved = !el.classList.contains("label-bookmarked");
        el.classList.toggle("label-bookmarked", nowSaved);
        bookmarks[id] = nowSaved;
        try { localStorage.setItem(bmKey, JSON.stringify(bookmarks)); } catch (e) {}
        showToast(nowSaved ? "★ Bookmarked to study list" : "Removed from study bookmarks");
      });
    });

    // 2. Clickable Visual Kind Pill launches Interactive JSXGraph directly
    document.querySelectorAll(".bv-kind-pill").forEach((pill) => {
      pill.title = "Click to launch Interactive JSXGraph";
      pill.addEventListener("click", () => {
        const btn = pill.closest(".block-visual-wrap")?.querySelector(".bv-jsx-btn");
        if (btn) btn.click();
      });
    });

    // 3. Clickable Equation Tag copies the equation text/tag
    document.querySelectorAll(".eq-tag").forEach((tag) => {
      tag.title = "Click to copy equation reference";
      tag.addEventListener("click", () => {
        const row = tag.closest(".eq-row");
        const txt = tag.textContent.trim() + (row ? " — " + row.innerText.replace(tag.textContent, "").trim() : "");
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(txt).catch(() => {});
        }
        showToast("Copied " + tag.textContent.trim());
      });
    });

    // 4. Clickable Technique Pills highlight matching steps across the page
    document.querySelectorAll(".tech-pill").forEach((pill) => {
      pill.title = "Click to highlight steps using this technique";
      pill.addEventListener("click", () => {
        const name = pill.textContent.trim();
        const wasActive = pill.classList.contains("pill-active");
        document.querySelectorAll(".tech-pill").forEach((p) => p.classList.remove("pill-active"));
        if (!wasActive) {
          let cnt = 0;
          document.querySelectorAll(".tech-pill").forEach((p) => {
            if (p.textContent.trim() === name) { p.classList.add("pill-active"); cnt++; }
          });
          showToast(`Highlighted ${cnt} step(s): ${name}`);
        }
      });
    });

    // 5. Clickable Exercise Tier Badges filter exercises by tier within the chapter
    document.querySelectorAll(".ex-tier").forEach((badge) => {
      badge.title = "Click to filter this chapter's exercises by tier";
      badge.addEventListener("click", () => {
        const tier = badge.textContent.trim();
        const list = badge.closest(".exercise-list");
        if (!list) return;
        const already = list.dataset.activeTier === tier;
        list.dataset.activeTier = already ? "" : tier;
        list.querySelectorAll(".exercise-item").forEach((item) => {
          const t = item.querySelector(".ex-tier")?.textContent.trim();
          item.style.display = (!already && t !== tier) ? "none" : "";
          item.querySelector(".ex-tier")?.classList.toggle("tier-filter-active", !already && t === tier);
        });
        showToast(already ? "Showing all exercise tiers" : `Filtered exercises: ${tier}`);
      });
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    initKaTeX();
    initReadingControls();
    initInteractiveLabels();
    initGuidedMode();
    initAnsToggle();
    initProgress();
    initSearch();
    if (window.KingsMathLabs && typeof window.KingsMathLabs.mountAll === "function") {
      window.KingsMathLabs.mountAll();
    }
  });
})();
