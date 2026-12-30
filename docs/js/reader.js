import * as pdfjsLib from '../vendor/pdfjs/pdf.min.mjs';

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL('../vendor/pdfjs/pdf.worker.min.mjs', import.meta.url).href;

const CMAP_URL = new URL('../vendor/pdfjs-cmaps/', import.meta.url).href;
const STANDARD_FONT_URL = new URL('../vendor/pdfjs-fonts/', import.meta.url).href;

export function renderMathInElementSafe(el) {
  if (!el || typeof window.renderMathInElement !== 'function') return;
  try {
    window.renderMathInElement(el, {
      delimiters: [
        { left: '$$', right: '$$', display: true },
        { left: '$', right: '$', display: false },
        { left: '\\(', right: '\\)', display: false },
        { left: '\\[', right: '\\]', display: true },
      ],
      throwOnError: false,
      strict: false,
    });
  } catch (err) {
    console.warn('KaTeX render warning:', err);
  }
}

export class PdfReaderEngine {
  constructor({ viewportEl, containerEl, onPageChange, onPageRendered, onLoaded }) {
    this.viewportEl = viewportEl;
    this.containerEl = containerEl;
    this.onPageChange = onPageChange || (() => {});
    this.onPageRendered = onPageRendered || (() => {});
    this.onLoaded = onLoaded || (() => {});

    this.pdfDoc = null;
    this.docUrl = null;
    this.numPages = 0;
    this.currentPage = 1;
    this.viewMode = 'single'; // 'single' | 'spread' | 'scroll'
    this.scaleMode = 'fit-width'; // 'fit-width' | 'fit-page' | 'custom'
    this.scale = 1.15;

    this.renderTasks = new Map();
    this.renderedPages = new Set();
    this.pageElements = new Map();
    this.pageBaseSize = { width: 595, height: 842 };
    this.scrollObserver = null;
    this.renderToken = 0;
  }

  async load(url, initialPage = 1) {
    this.destroy();
    this.docUrl = url;
    const token = ++this.renderToken;

    const loadingTask = pdfjsLib.getDocument({
      url,
      cMapUrl: CMAP_URL,
      cMapPacked: true,
      standardFontDataUrl: STANDARD_FONT_URL,
      enableXfa: false,
    });

    this.pdfDoc = await loadingTask.promise;
    if (token !== this.renderToken) return;

    this.numPages = this.pdfDoc.numPages;
    this.currentPage = Math.max(1, Math.min(initialPage || 1, this.numPages));

    const firstPage = await this.pdfDoc.getPage(1);
    const vp = firstPage.getViewport({ scale: 1 });
    this.pageBaseSize = { width: vp.width, height: vp.height };

    this.computeAutoScale();
    await this.rebuildLayout();
    this.onLoaded({ numPages: this.numPages, currentPage: this.currentPage, scale: this.scale });
  }

  destroy() {
    this.renderToken++;
    for (const task of this.renderTasks.values()) {
      try { task.cancel(); } catch {}
    }
    this.renderTasks.clear();
    this.renderedPages.clear();
    this.pageElements.clear();
    if (this.scrollObserver) {
      this.scrollObserver.disconnect();
      this.scrollObserver = null;
    }
    if (this.pdfDoc) {
      try { this.pdfDoc.destroy(); } catch {}
      this.pdfDoc = null;
    }
    this.containerEl.innerHTML = '';
  }

  computeAutoScale() {
    if (this.scaleMode === 'custom') return this.scale;
    const isMobile = window.innerWidth <= 768;
    const hPad = isMobile ? 14 : 76;
    const vPad = isMobile ? 24 : 54;
    const vw = Math.max(280, this.viewportEl.clientWidth - hPad);
    const vh = Math.max(280, this.viewportEl.clientHeight - vPad);

    if (this.viewMode === 'spread' && !isMobile) {
      const targetW = (vw - 12) / 2;
      const byW = targetW / this.pageBaseSize.width;
      const byH = vh / this.pageBaseSize.height;
      this.scale = Math.max(0.45, Math.min(2.2, this.scaleMode === 'fit-page' ? Math.min(byW, byH) : byW));
    } else if (this.scaleMode === 'fit-page') {
      const byW = vw / this.pageBaseSize.width;
      const byH = vh / this.pageBaseSize.height;
      this.scale = Math.max(0.35, Math.min(2.4, Math.min(byW, byH)));
    } else {
      // fit-width: full edge-to-edge on phone, comfortable max 980px on large desktop
      const maxReadable = isMobile ? vw : Math.min(vw, 980);
      this.scale = Math.max(0.35, Math.min(2.2, maxReadable / this.pageBaseSize.width));
    }
    return this.scale;
  }

  setViewMode(mode) {
    if (!['single', 'spread', 'scroll'].includes(mode)) return;
    this.viewMode = mode;
    if (this.scaleMode !== 'custom') this.computeAutoScale();
    return this.rebuildLayout();
  }

  setScale(newScale, mode = 'custom') {
    this.scaleMode = mode;
    if (mode === 'custom') {
      this.scale = Math.max(0.45, Math.min(3.0, newScale));
    } else {
      this.computeAutoScale();
    }
    return this.rebuildLayout();
  }

  getVisiblePages() {
    if (!this.pdfDoc) return [];
    if (this.viewMode === 'single') {
      return [this.currentPage];
    }
    if (this.viewMode === 'spread') {
      if (this.currentPage === 1 && this.numPages > 1) {
        return [1, 2];
      }
      const left = this.currentPage % 2 === 1 ? this.currentPage : this.currentPage - 1;
      const pages = [left];
      if (left + 1 <= this.numPages) pages.push(left + 1);
      return pages;
    }
    // scroll mode: return all page numbers
    return Array.from({ length: this.numPages }, (_, i) => i + 1);
  }

  async goToPage(pageNum) {
    if (!this.pdfDoc) return;
    const clamped = Math.max(1, Math.min(pageNum, this.numPages));
    if (this.viewMode === 'scroll') {
      this.currentPage = clamped;
      this.onPageChange(clamped);
      const wrap = this.pageElements.get(clamped);
      if (wrap) {
        wrap.scrollIntoView({ behavior: 'smooth', block: 'start' });
        await this.renderPage(clamped);
      }
      return;
    }
    if (clamped === this.currentPage && this.pageElements.has(clamped)) return;
    this.currentPage = clamped;
    this.onPageChange(clamped);
    await this.rebuildLayout();
    this.viewportEl.scrollTop = 0;
  }

  nextPage() {
    if (!this.pdfDoc) return;
    const step = this.viewMode === 'spread' ? 2 : 1;
    const target = Math.min(this.numPages, this.currentPage + step);
    return this.goToPage(target);
  }

  prevPage() {
    if (!this.pdfDoc) return;
    const step = this.viewMode === 'spread' ? 2 : 1;
    const target = Math.max(1, this.currentPage - step);
    return this.goToPage(target);
  }

  async rebuildLayout() {
    if (!this.pdfDoc) return;
    const token = ++this.renderToken;

    for (const task of this.renderTasks.values()) {
      try { task.cancel(); } catch {}
    }
    this.renderTasks.clear();
    this.renderedPages.clear();
    this.pageElements.clear();
    if (this.scrollObserver) {
      this.scrollObserver.disconnect();
      this.scrollObserver = null;
    }

    this.containerEl.innerHTML = '';
    this.containerEl.className = `pages-container mode-${this.viewMode}`;
    if (this.viewMode !== 'scroll') {
      this.containerEl.classList.remove('page-flip-in');
      void this.containerEl.offsetWidth;
      this.containerEl.classList.add('page-flip-in');
    }

    const pagesToBuild = this.getVisiblePages();
    const estW = Math.round(this.pageBaseSize.width * this.scale);
    const estH = Math.round(this.pageBaseSize.height * this.scale);

    for (const pNum of pagesToBuild) {
      const wrapper = document.createElement('div');
      wrapper.className = 'page-wrapper';
      wrapper.dataset.page = String(pNum);
      wrapper.style.width = `${estW}px`;
      wrapper.style.height = `${estH}px`;

      const pdfCanvas = document.createElement('canvas');
      pdfCanvas.className = 'pdf-canvas';

      const textLayer = document.createElement('div');
      textLayer.className = 'textLayer';

      const teacherCanvas = document.createElement('canvas');
      teacherCanvas.className = 'teacher-anno-canvas';

      const teacherDomLayer = document.createElement('div');
      teacherDomLayer.className = 'teacher-dom-layer';

      const annoCanvas = document.createElement('canvas');
      annoCanvas.className = 'anno-canvas';

      const domLayer = document.createElement('div');
      domLayer.className = 'anno-dom-layer';

      const footerTag = document.createElement('div');
      footerTag.className = 'page-footer-tag';
      footerTag.textContent = `Page ${pNum} / ${this.numPages}`;

      wrapper.append(pdfCanvas, textLayer, teacherCanvas, teacherDomLayer, annoCanvas, domLayer, footerTag);
      this.containerEl.appendChild(wrapper);
      this.pageElements.set(pNum, wrapper);
    }

    if (this.viewMode === 'scroll') {
      this.setupScrollObserver(token);
      // Scroll to current page & render nearby immediately
      const targetWrap = this.pageElements.get(this.currentPage);
      if (targetWrap && this.currentPage > 1) {
        targetWrap.scrollIntoView({ behavior: 'auto', block: 'start' });
      }
      const start = Math.max(1, this.currentPage - 1);
      const end = Math.min(this.numPages, this.currentPage + 2);
      for (let p = start; p <= end; p++) {
        if (token !== this.renderToken) return;
        await this.renderPage(p, token);
      }
    } else {
      for (const pNum of pagesToBuild) {
        if (token !== this.renderToken) return;
        await this.renderPage(pNum, token);
      }
    }
  }

  setupScrollObserver(token) {
    this.scrollObserver = new IntersectionObserver(
      entries => {
        if (token !== this.renderToken) return;
        let bestPage = null;
        let bestRatio = 0;
        for (const entry of entries) {
          const pNum = parseInt(entry.target.dataset.page, 10);
          if (entry.isIntersecting) {
            if (!this.renderedPages.has(pNum)) {
              this.renderPage(pNum, token);
            }
            if (entry.intersectionRatio > bestRatio) {
              bestRatio = entry.intersectionRatio;
              bestPage = pNum;
            }
          }
        }
        if (bestPage && bestPage !== this.currentPage) {
          this.currentPage = bestPage;
          this.onPageChange(bestPage);
        }
      },
      {
        root: this.viewportEl,
        rootMargin: '420px 0px',
        threshold: [0.01, 0.25, 0.55],
      }
    );

    for (const el of this.pageElements.values()) {
      this.scrollObserver.observe(el);
    }
  }

  async renderPage(pageNum, token = this.renderToken) {
    if (!this.pdfDoc || token !== this.renderToken) return;
    const wrapper = this.pageElements.get(pageNum);
    if (!wrapper) return;
    if (this.renderedPages.has(pageNum)) return;
    this.renderedPages.add(pageNum);

    try {
      const page = await this.pdfDoc.getPage(pageNum);
      if (token !== this.renderToken) return;

      const viewport = page.getViewport({ scale: this.scale });
      const dpr = Math.min(window.devicePixelRatio || 1, 2.25);

      const cssW = Math.round(viewport.width);
      const cssH = Math.round(viewport.height);
      wrapper.style.width = `${cssW}px`;
      wrapper.style.height = `${cssH}px`;

      const pdfCanvas = wrapper.querySelector('.pdf-canvas');
      pdfCanvas.width = Math.round(viewport.width * dpr);
      pdfCanvas.height = Math.round(viewport.height * dpr);
      pdfCanvas.style.width = `${cssW}px`;
      pdfCanvas.style.height = `${cssH}px`;

      const ctx = pdfCanvas.getContext('2d', { alpha: false });
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const prevTask = this.renderTasks.get(pageNum);
      if (prevTask) {
        try { prevTask.cancel(); } catch {}
      }
      const renderTask = page.render({ canvasContext: ctx, viewport });
      this.renderTasks.set(pageNum, renderTask);
      await renderTask.promise;
      if (token !== this.renderToken) return;

      // Render selectable text layer cleanly
      const textLayerDiv = wrapper.querySelector('.textLayer');
      textLayerDiv.innerHTML = '';
      textLayerDiv.style.setProperty('--scale-factor', String(viewport.scale));
      try {
        const textContent = await page.getTextContent();
        if (token !== this.renderToken) return;
        if (typeof pdfjsLib.TextLayer === 'function') {
          const tl = new pdfjsLib.TextLayer({
            textContentSource: textContent,
            container: textLayerDiv,
            viewport,
          });
          await tl.render();
        } else {
          // Lightweight fallback text spans
          for (const item of textContent.items) {
            if (!item.str) continue;
            const span = document.createElement('span');
            const tx = pdfjsLib.Util.transform(viewport.transform, item.transform);
            const fontHeight = Math.hypot(tx[2], tx[3]);
            span.textContent = item.str;
            span.style.left = `${tx[4]}px`;
            span.style.top = `${tx[5] - fontHeight}px`;
            span.style.fontSize = `${fontHeight}px`;
            textLayerDiv.appendChild(span);
          }
        }
      } catch (tlErr) {
        console.warn('TextLayer skipped:', tlErr.message);
      }

      this.onPageRendered({ pageNum, wrapper, width: cssW, height: cssH, viewport });
    } catch (err) {
      if (err && err.name !== 'RenderingCancelledException') {
        console.error(`Error rendering page ${pageNum}:`, err);
      }
    }
  }

  async renderThumbnail(pageNum, canvasEl) {
    if (!this.pdfDoc) return;
    try {
      const page = await this.pdfDoc.getPage(pageNum);
      const vp1 = page.getViewport({ scale: 1 });
      const targetScale = 140 / vp1.width;
      const vp = page.getViewport({ scale: targetScale });
      canvasEl.width = Math.round(vp.width);
      canvasEl.height = Math.round(vp.height);
      const ctx = canvasEl.getContext('2d', { alpha: false });
      await page.render({ canvasContext: ctx, viewport: vp }).promise;
    } catch {}
  }

  async searchAllPages(query, onProgress) {
    if (!this.pdfDoc || !query.trim()) return [];
    const needle = query.trim().toLowerCase();
    const hits = [];
    for (let p = 1; p <= this.numPages; p++) {
      if (onProgress) onProgress(p, this.numPages);
      const page = await this.pdfDoc.getPage(p);
      const tc = await page.getTextContent();
      const fullText = tc.items.map(it => it.str).join(' ').replace(/\s+/g, ' ');
      const lower = fullText.toLowerCase();
      let idx = lower.indexOf(needle);
      let count = 0;
      let firstSnippet = '';
      while (idx !== -1) {
        count++;
        if (!firstSnippet) {
          const s = Math.max(0, idx - 36);
          const e = Math.min(fullText.length, idx + needle.length + 54);
          firstSnippet = (s > 0 ? '…' : '') + fullText.slice(s, e) + (e < fullText.length ? '…' : '');
        }
        idx = lower.indexOf(needle, idx + needle.length);
      }
      if (count > 0) {
        hits.push({ page: p, count, snippet: firstSnippet });
      }
    }
    return hits;
  }
}
