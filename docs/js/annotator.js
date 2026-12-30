import { drawAnnotationsToContext, drawStrokeOnCtx, drawShapeOnCtx } from './exporter.js';
import { renderMathInElementSafe } from './reader.js';

export const PEN_COLORS = [
  { name: 'Oxford Navy', hex: '#17324F' },
  { name: 'Ink Black', hex: '#111827' },
  { name: 'Exam Red', hex: '#C81E1E' },
  { name: 'Emerald', hex: '#15803D' },
  { name: 'Royal Blue', hex: '#1D4ED8' },
  { name: 'Violet', hex: '#6D28D9' },
];

export const HL_COLORS = [
  { name: 'Sunshine Yellow', hex: '#FFE45E' },
  { name: 'Mint Green', hex: '#7EE8A8' },
  { name: 'Sky Blue', hex: '#7CC6FE' },
  { name: 'Rose Pink', hex: '#FF9EB5' },
  { name: 'Lavender', hex: '#C8A2FF' },
];

export const STICKY_COLORS = [
  { name: 'Butter', hex: '#FEF08A' },
  { name: 'Mint', hex: '#BBF7D0' },
  { name: 'Sky', hex: '#BAE6FD' },
  { name: 'Blush', hex: '#FECDD3' },
];

export const STUDY_STAMPS = [
  { id: 'key', label: '★ KEY CONCEPT', color: '#B45309' },
  { id: 'trap', label: '⚠ EXAM TRAP', color: '#B91C1C' },
  { id: 'dse', label: '🔥 DSE FREQUENT', color: '#C2410C' },
  { id: 'mastered', label: '✓ MASTERED', color: '#15803D' },
  { id: 'review', label: '? REVIEW LATER', color: '#6D28D9' },
];

function uid() {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
}

function emptyPageData() {
  return {
    strokes: [],
    textHighlights: [],
    shapes: [],
    textBoxes: [],
    stickyNotes: [],
    stamps: [],
    masks: [],
    pinnedImages: [],
  };
}

function distToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  if (dx === 0 && dy === 0) return Math.hypot(px - x1, py - y1);
  let t = ((px - x1) * dx + (py - y1) * dy) / (dx * dx + dy * dy);
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

export class AnnotationController {
  constructor({ onDirty, onRequestMathEditor, onIndexChanged, onRequireLogin }) {
    this.onDirty = onDirty || (() => {});
    this.onRequestMathEditor = onRequestMathEditor || (() => {});
    this.onIndexChanged = onIndexChanged || (() => {});
    this.onRequireLogin = onRequireLogin || (() => {});

    this.docData = {
      docId: null,
      version: 1,
      updatedAt: null,
      bookmarks: [],
      pages: {},
      scratchpads: {},
    };
    // Read-only Teacher Master Layer (shown locked beneath Student/Guest view)
    this.lockedTeacherData = null;
    this.teacherLayerVisible = true;
    this.readOnlyMode = false; // true when Guest or Teacher inspecting a student

    this.tool = 'select'; // select | pen | highlighter | eraser | text | sticky | shape | stamp | mask | laser
    this.penColor = PEN_COLORS[0].hex;
    this.penWidth = 0.0032; // relative to page width
    this.stylusOnly = false;

    this.hlColor = HL_COLORS[0].hex;
    this.hlWidth = 0.022;
    this.hlStraight = true;

    this.shapeKind = 'arrow'; // line | arrow | rect | ellipse
    this.shapeColor = '#C81E1E';
    this.shapeWidth = 0.0034;

    this.stickyColor = STICKY_COLORS[0].hex;
    this.stampIndex = 0;

    this.annotationsVisible = true;
    this.boundPages = new Map(); // pageNum -> { wrapper, canvas, domLayer, width, height }
    this.undoStack = [];
    this.redoStack = [];

    // Laser trail state (transient)
    this.laserTrails = new Map(); // pageNum -> [{x,y,t}]
    this.laserRaf = null;
  }

  loadDocData(docId, data, opts = {}) {
    this.docData = {
      docId,
      version: 1,
      updatedAt: data?.updatedAt || null,
      bookmarks: Array.isArray(data?.bookmarks) ? data.bookmarks : [],
      pages: data?.pages && typeof data.pages === 'object' ? data.pages : {},
      scratchpads: data?.scratchpads && typeof data.scratchpads === 'object' ? data.scratchpads : {},
    };
    this.lockedTeacherData = opts.lockedTeacherData || null;
    this.readOnlyMode = Boolean(opts.readOnlyMode);
    this.undoStack = [];
    this.redoStack = [];
    this.boundPages.clear();
    this.updateHistoryButtons();
  }

  setTeacherLayerVisible(visible) {
    this.teacherLayerVisible = visible;
    for (const info of this.boundPages.values()) {
      info.wrapper.classList.toggle('teacher-layer-hidden', !visible);
    }
  }

  getLockedTeacherData() {
    return this.lockedTeacherData;
  }

  getDocData() {
    return this.docData;
  }

  ensurePage(pageNum) {
    const key = String(pageNum);
    if (!this.docData.pages[key]) {
      this.docData.pages[key] = emptyPageData();
    } else {
      const p = this.docData.pages[key];
      if (!Array.isArray(p.strokes)) p.strokes = [];
      if (!Array.isArray(p.textHighlights)) p.textHighlights = [];
      if (!Array.isArray(p.shapes)) p.shapes = [];
      if (!Array.isArray(p.textBoxes)) p.textBoxes = [];
      if (!Array.isArray(p.stickyNotes)) p.stickyNotes = [];
      if (!Array.isArray(p.stamps)) p.stamps = [];
      if (!Array.isArray(p.masks)) p.masks = [];
      if (!Array.isArray(p.pinnedImages)) p.pinnedImages = [];
    }
    return this.docData.pages[key];
  }

  pushHistory(pageNum) {
    const key = String(pageNum);
    const snap = JSON.stringify(this.ensurePage(pageNum));
    this.undoStack.push({ pageNum: key, snap });
    if (this.undoStack.length > 45) this.undoStack.shift();
    this.redoStack = [];
    this.updateHistoryButtons();
  }

  undo() {
    if (this.undoStack.length === 0) return false;
    const item = this.undoStack.pop();
    const curSnap = JSON.stringify(this.ensurePage(item.pageNum));
    this.redoStack.push({ pageNum: item.pageNum, snap: curSnap });
    this.docData.pages[item.pageNum] = JSON.parse(item.snap);
    this.redrawPage(parseInt(item.pageNum, 10));
    this.renderDomLayer(parseInt(item.pageNum, 10));
    this.updateHistoryButtons();
    this.markDirty();
    return true;
  }

  redo() {
    if (this.redoStack.length === 0) return false;
    const item = this.redoStack.pop();
    const curSnap = JSON.stringify(this.ensurePage(item.pageNum));
    this.undoStack.push({ pageNum: item.pageNum, snap: curSnap });
    this.docData.pages[item.pageNum] = JSON.parse(item.snap);
    this.redrawPage(parseInt(item.pageNum, 10));
    this.renderDomLayer(parseInt(item.pageNum, 10));
    this.updateHistoryButtons();
    this.markDirty();
    return true;
  }

  updateHistoryButtons() {
    const u = document.getElementById('btn-undo');
    const r = document.getElementById('btn-redo');
    if (u) u.disabled = this.undoStack.length === 0;
    if (r) r.disabled = this.redoStack.length === 0;
  }

  markDirty() {
    this.onDirty();
    this.onIndexChanged();
  }

  setTool(tool) {
    this.tool = tool;
    for (const info of this.boundPages.values()) {
      this.applyWrapperToolClasses(info.wrapper);
    }
  }

  setVisibility(visible) {
    this.annotationsVisible = visible;
    for (const info of this.boundPages.values()) {
      info.wrapper.classList.toggle('annotations-hidden', !visible);
    }
  }

  applyWrapperToolClasses(wrapper) {
    const classes = [
      'tool-select', 'tool-pen', 'tool-highlighter', 'tool-eraser',
      'tool-text', 'tool-sticky', 'tool-shape', 'tool-stamp', 'tool-mask', 'tool-laser',
      'drawing-active',
    ];
    wrapper.classList.remove(...classes);
    wrapper.classList.add(`tool-${this.tool}`);
    if (this.tool !== 'select') {
      wrapper.classList.add('drawing-active');
    }
    wrapper.classList.toggle('annotations-hidden', !this.annotationsVisible);
    wrapper.classList.toggle('teacher-layer-hidden', !this.teacherLayerVisible);
  }

  attachToPage({ pageNum, wrapper, width, height }) {
    const teacherCanvas = wrapper.querySelector('.teacher-anno-canvas');
    const teacherDomLayer = wrapper.querySelector('.teacher-dom-layer');
    const canvas = wrapper.querySelector('.anno-canvas');
    const domLayer = wrapper.querySelector('.anno-dom-layer');
    const dpr = Math.min(window.devicePixelRatio || 1, 2.25);

    if (teacherCanvas) {
      teacherCanvas.width = Math.round(width * dpr);
      teacherCanvas.height = Math.round(height * dpr);
      teacherCanvas.style.width = `${width}px`;
      teacherCanvas.style.height = `${height}px`;
    }

    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;

    const info = { pageNum, wrapper, teacherCanvas, teacherDomLayer, canvas, domLayer, width, height, dpr };
    this.boundPages.set(pageNum, info);
    this.applyWrapperToolClasses(wrapper);

    this.bindPointerEvents(info);
    this.renderLockedTeacherLayer(pageNum);
    this.redrawPage(pageNum);
    this.renderDomLayer(pageNum);
  }

  renderLockedTeacherLayer(pageNum) {
    const info = this.boundPages.get(pageNum);
    if (!info || !info.teacherCanvas || !info.teacherDomLayer) return;
    const { teacherCanvas, teacherDomLayer, width, height, dpr } = info;
    const ctx = teacherCanvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    teacherDomLayer.innerHTML = '';

    const tPage = this.lockedTeacherData?.pages?.[String(pageNum)];
    if (!tPage) return;

    // 1. Draw Teacher strokes, highlights, shapes on locked canvas
    drawAnnotationsToContext(ctx, width, height, tPage, {
      includeSticky: false,
      includeMasks: false,
      includeTextBoxes: false,
      includeStamps: false,
    });

    // 2. Teacher Text / Math Boxes (STRICTLY read-only — no drag, no edit, no delete)
    for (const tb of tPage.textBoxes || []) {
      const el = document.createElement('div');
      el.className = `anno-textbox teacher-locked${tb.hasBg !== false ? ' has-bg' : ''}`;
      el.style.left = `${tb.x * 100}%`;
      el.style.top = `${tb.y * 100}%`;
      el.style.color = tb.color || '#17324F';
      el.style.fontSize = `${Math.max(10, (tb.fontSize || 16) * (width / 760))}px`;
      el.title = 'Teacher Note (Read-Only)';
      const badge = document.createElement('span');
      badge.className = 'teacher-mini-tag';
      badge.textContent = 'Teacher';
      const content = document.createElement('div');
      content.style.whiteSpace = 'pre-wrap';
      content.textContent = tb.text || '';
      renderMathInElementSafe(content);
      el.append(badge, content);
      teacherDomLayer.appendChild(el);
    }

    // 3. Teacher Stamps (read-only)
    for (const sp of tPage.stamps || []) {
      const el = document.createElement('div');
      el.className = 'anno-stamp teacher-locked';
      el.style.left = `${sp.x * 100}%`;
      el.style.top = `${sp.y * 100}%`;
      el.style.color = sp.color || '#B91C1C';
      el.textContent = sp.label;
      el.title = 'Teacher Stamp (Read-Only)';
      teacherDomLayer.appendChild(el);
    }

    // 4. Teacher Answer Masks (students CAN click to peek/hide locally, CANNOT delete!)
    for (const m of tPage.masks || []) {
      const el = document.createElement('div');
      el.className = 'anno-mask teacher-locked';
      el.style.left = `${m.x * 100}%`;
      el.style.top = `${m.y * 100}%`;
      el.style.width = `${m.w * 100}%`;
      el.style.height = `${m.h * 100}%`;
      el.textContent = 'Teacher Answer Mask · Click to Peek';
      el.onclick = ev => {
        ev.stopPropagation();
        const rev = !el.classList.contains('revealed');
        el.classList.toggle('revealed', rev);
        el.textContent = rev ? '' : 'Teacher Answer Mask · Click to Peek';
      };
      teacherDomLayer.appendChild(el);
    }

    // 5. Teacher Sticky Notes (expandable to read, STRICTLY read-only!)
    for (const sn of tPage.stickyNotes || []) {
      const wrap = document.createElement('div');
      wrap.className = 'anno-sticky teacher-locked';
      wrap.style.left = `${sn.x * 100}%`;
      wrap.style.top = `${sn.y * 100}%`;

      const pin = document.createElement('div');
      pin.className = 'sticky-pin teacher-pin';
      pin.style.background = sn.color || '#FEF08A';
      pin.textContent = '👨‍🏫';
      pin.title = `Teacher Note (Read-Only): ${(sn.text || '').slice(0, 80)}`;

      const card = document.createElement('div');
      card.className = `sticky-card${sn.open ? '' : ' hidden'}`;
      card.style.background = sn.color || '#FEF08A';

      const head = document.createElement('div');
      head.className = 'sticky-card-head';
      head.innerHTML = `<span>👨‍🏫 Teacher Note (Locked)</span>`;
      const minBtn = document.createElement('button');
      minBtn.textContent = '−';
      minBtn.onclick = ev => { ev.stopPropagation(); card.classList.add('hidden'); };
      head.appendChild(minBtn);

      const body = document.createElement('div');
      body.className = 'sticky-card-rendered';
      body.style.cursor = 'default';
      body.textContent = sn.text || '(Empty)';
      renderMathInElementSafe(body);

      pin.onclick = ev => { ev.stopPropagation(); card.classList.toggle('hidden'); };
      card.append(head, body);
      wrap.append(pin, card);
      teacherDomLayer.appendChild(wrap);
    }

    // 6. Teacher Pinned Graph Snapshots (read-only)
    for (const imgObj of tPage.pinnedImages || []) {
      const box = document.createElement('div');
      box.className = 'anno-pinned-img teacher-locked';
      box.style.left = `${imgObj.x * 100}%`;
      box.style.top = `${imgObj.y * 100}%`;
      box.style.width = `${imgObj.w * 100}%`;
      box.style.height = `${imgObj.h * 100}%`;
      box.title = `Teacher Graph (Read-Only): ${imgObj.caption || ''}`;
      const img = document.createElement('img');
      img.src = imgObj.dataUrl;
      img.draggable = false;
      box.appendChild(img);
      teacherDomLayer.appendChild(box);
    }
  }

  clearPage(pageNum) {
    this.pushHistory(pageNum);
    this.docData.pages[String(pageNum)] = emptyPageData();
    this.redrawPage(pageNum);
    this.renderDomLayer(pageNum);
    this.markDirty();
  }

  addTextHighlight(pageNum, rects, color, quoteText = '') {
    if (!rects || rects.length === 0) return;
    this.pushHistory(pageNum);
    const pageData = this.ensurePage(pageNum);
    pageData.textHighlights.push({
      id: uid(),
      color,
      rects,
      text: quoteText.slice(0, 240),
      createdAt: Date.now(),
    });
    this.redrawPage(pageNum);
    this.markDirty();
  }

  addOrUpdateTextBox(pageNum, box) {
    this.pushHistory(pageNum);
    const pageData = this.ensurePage(pageNum);
    const idx = pageData.textBoxes.findIndex(b => b.id === box.id);
    if (idx >= 0) {
      pageData.textBoxes[idx] = { ...pageData.textBoxes[idx], ...box };
    } else {
      pageData.textBoxes.push({ id: uid(), ...box });
    }
    this.renderDomLayer(pageNum);
    this.markDirty();
  }

  deleteTextBox(pageNum, id) {
    this.pushHistory(pageNum);
    const pageData = this.ensurePage(pageNum);
    pageData.textBoxes = pageData.textBoxes.filter(b => b.id !== id);
    this.renderDomLayer(pageNum);
    this.markDirty();
  }

  addPinnedImage(pageNum, { dataUrl, caption = '', x = 0.52, y = 0.56, w = 0.42, h = 0.24 }) {
    this.pushHistory(pageNum);
    const pageData = this.ensurePage(pageNum);
    pageData.pinnedImages.push({
      id: uid(),
      dataUrl,
      caption,
      x,
      y,
      w,
      h,
      createdAt: Date.now(),
    });
    this.renderDomLayer(pageNum);
    this.markDirty();
  }

  setAllMasksRevealed(pageNum, revealed) {
    const pageData = this.docData.pages[String(pageNum)];
    if (!pageData || !pageData.masks?.length) return false;
    for (const m of pageData.masks) m.revealed = revealed;
    this.renderDomLayer(pageNum);
    return true;
  }

  addQuickAnsBarMask(pageNum) {
    this.pushHistory(pageNum);
    const pageData = this.ensurePage(pageNum);
    pageData.masks.push({
      id: uid(),
      x: 0.04,
      y: 0.875,
      w: 0.92,
      h: 0.068,
      revealed: false,
    });
    this.renderDomLayer(pageNum);
    this.markDirty();
  }

  redrawPage(pageNum, previewObj = null) {
    const info = this.boundPages.get(pageNum);
    if (!info) return;
    const { canvas, width, height, dpr } = info;
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const pageData = this.docData.pages[String(pageNum)];
    if (pageData) {
      drawAnnotationsToContext(ctx, width, height, pageData, {
        includeSticky: false,
        includeMasks: false,
        includeTextBoxes: false,
        includeStamps: false,
      });
    }

    // Active stroke / shape / mask preview
    if (previewObj) {
      if (previewObj.type === 'stroke') {
        drawStrokeOnCtx(ctx, previewObj.data, width, height);
      } else if (previewObj.type === 'shape') {
        drawShapeOnCtx(ctx, previewObj.data, width, height);
      } else if (previewObj.type === 'mask') {
        const m = previewObj.data;
        ctx.save();
        ctx.fillStyle = 'rgba(30, 58, 95, 0.62)';
        ctx.strokeStyle = '#0f2440';
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 4]);
        ctx.fillRect(m.x * width, m.y * height, m.w * width, m.h * height);
        ctx.strokeRect(m.x * width, m.y * height, m.w * width, m.h * height);
        ctx.restore();
      }
    }

    // Transient laser pointer trail
    const trail = this.laserTrails.get(pageNum);
    if (trail && trail.length > 1) {
      const now = performance.now();
      ctx.save();
      ctx.lineCap = 'round';
      for (let i = 1; i < trail.length; i++) {
        const age = now - trail[i].t;
        const alpha = Math.max(0, 1 - age / 700);
        if (alpha <= 0) continue;
        ctx.beginPath();
        ctx.moveTo(trail[i - 1].x * width, trail[i - 1].y * height);
        ctx.lineTo(trail[i].x * width, trail[i].y * height);
        ctx.strokeStyle = `rgba(239, 68, 68, ${alpha * 0.85})`;
        ctx.lineWidth = 5 * alpha + 1.5;
        ctx.stroke();
      }
      const head = trail[trail.length - 1];
      if (now - head.t < 700) {
        ctx.beginPath();
        ctx.arc(head.x * width, head.y * height, 6, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(239, 68, 68, 0.95)';
        ctx.shadowColor = '#ef4444';
        ctx.shadowBlur = 14;
        ctx.fill();
      }
      ctx.restore();
    }
  }

  bindPointerEvents(info) {
    const { canvas, pageNum } = info;
    let activePointerId = null;
    let draftStroke = null;
    let draftStart = null;
    let erasingDirty = false;

    const getNorm = ev => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: Math.max(0, Math.min(1, (ev.clientX - rect.left) / rect.width)),
        y: Math.max(0, Math.min(1, (ev.clientY - rect.top) / rect.height)),
      };
    };

    canvas.onpointerdown = ev => {
      if (this.tool === 'select') return;
      if (this.readOnlyMode && this.tool !== 'laser') {
        ev.preventDefault();
        this.onRequireLogin();
        return;
      }
      if (this.stylusOnly && this.tool === 'pen' && ev.pointerType === 'touch') return;
      if (ev.button !== 0 && ev.pointerType === 'mouse') return;

      ev.preventDefault();
      const pt = getNorm(ev);

      if (this.tool === 'text') {
        this.onRequestMathEditor({ pageNum, x: pt.x, y: pt.y, existing: null });
        return;
      }

      if (this.tool === 'sticky') {
        this.pushHistory(pageNum);
        const pageData = this.ensurePage(pageNum);
        pageData.stickyNotes.push({
          id: uid(),
          x: Math.min(0.92, pt.x),
          y: Math.min(0.92, pt.y),
          color: this.stickyColor,
          text: '',
          open: true,
          createdAt: Date.now(),
        });
        this.renderDomLayer(pageNum, true);
        this.markDirty();
        return;
      }

      if (this.tool === 'stamp') {
        const st = STUDY_STAMPS[this.stampIndex] || STUDY_STAMPS[0];
        this.pushHistory(pageNum);
        const pageData = this.ensurePage(pageNum);
        pageData.stamps.push({
          id: uid(),
          x: Math.min(0.84, pt.x),
          y: Math.min(0.94, pt.y),
          label: st.label,
          color: st.color,
        });
        this.renderDomLayer(pageNum);
        this.markDirty();
        return;
      }

      activePointerId = ev.pointerId;
      canvas.setPointerCapture(ev.pointerId);

      if (this.tool === 'pen' || this.tool === 'highlighter') {
        draftStart = pt;
        draftStroke = {
          id: uid(),
          tool: this.tool,
          color: this.tool === 'pen' ? this.penColor : this.hlColor,
          width: this.tool === 'pen' ? this.penWidth : this.hlWidth,
          opacity: this.tool === 'highlighter' ? 0.42 : 1.0,
          points: [pt],
        };
        this.redrawPage(pageNum, { type: 'stroke', data: draftStroke });
      } else if (this.tool === 'eraser') {
        erasingDirty = false;
        if (this.eraseAtPoint(pageNum, pt)) {
          erasingDirty = true;
        }
      } else if (this.tool === 'shape' || this.tool === 'mask') {
        draftStart = pt;
      } else if (this.tool === 'laser') {
        this.pushLaserPoint(pageNum, pt);
      }
    };

    canvas.onpointermove = ev => {
      if (this.tool === 'laser' && (activePointerId === ev.pointerId || ev.buttons === 1)) {
        this.pushLaserPoint(pageNum, getNorm(ev));
        return;
      }
      if (activePointerId !== ev.pointerId) return;
      ev.preventDefault();
      const pt = getNorm(ev);

      if ((this.tool === 'pen' || this.tool === 'highlighter') && draftStroke) {
        const straightMode = (this.tool === 'highlighter' && this.hlStraight) || ev.shiftKey;
        if (straightMode) {
          const endPt = this.tool === 'highlighter' && !ev.shiftKey
            ? { x: pt.x, y: draftStart.y } // neat horizontal textbook line highlight!
            : pt;
          draftStroke.points = [draftStart, endPt];
        } else {
          const prev = draftStroke.points[draftStroke.points.length - 1];
          if (Math.hypot(pt.x - prev.x, pt.y - prev.y) > 0.002) {
            draftStroke.points.push(pt);
          }
        }
        this.redrawPage(pageNum, { type: 'stroke', data: draftStroke });
      } else if (this.tool === 'eraser') {
        if (this.eraseAtPoint(pageNum, pt)) {
          erasingDirty = true;
        }
      } else if (this.tool === 'shape' && draftStart) {
        this.redrawPage(pageNum, {
          type: 'shape',
          data: {
            kind: this.shapeKind,
            color: this.shapeColor,
            width: this.shapeWidth,
            x1: draftStart.x,
            y1: draftStart.y,
            x2: pt.x,
            y2: pt.y,
          },
        });
      } else if (this.tool === 'mask' && draftStart) {
        this.redrawPage(pageNum, {
          type: 'mask',
          data: {
            x: Math.min(draftStart.x, pt.x),
            y: Math.min(draftStart.y, pt.y),
            w: Math.abs(pt.x - draftStart.x),
            h: Math.abs(pt.y - draftStart.y),
          },
        });
      }
    };

    const finishPointer = ev => {
      if (activePointerId !== ev.pointerId) return;
      try { canvas.releasePointerCapture(ev.pointerId); } catch {}
      activePointerId = null;
      const pt = getNorm(ev);

      if ((this.tool === 'pen' || this.tool === 'highlighter') && draftStroke) {
        this.pushHistory(pageNum);
        const pageData = this.ensurePage(pageNum);
        pageData.strokes.push(draftStroke);
        draftStroke = null;
        draftStart = null;
        this.redrawPage(pageNum);
        this.markDirty();
      } else if (this.tool === 'eraser') {
        if (erasingDirty) {
          this.markDirty();
          erasingDirty = false;
        }
      } else if (this.tool === 'shape' && draftStart) {
        if (Math.hypot(pt.x - draftStart.x, pt.y - draftStart.y) > 0.008) {
          this.pushHistory(pageNum);
          const pageData = this.ensurePage(pageNum);
          pageData.shapes.push({
            id: uid(),
            kind: this.shapeKind,
            color: this.shapeColor,
            width: this.shapeWidth,
            x1: draftStart.x,
            y1: draftStart.y,
            x2: pt.x,
            y2: pt.y,
          });
          this.markDirty();
        }
        draftStart = null;
        this.redrawPage(pageNum);
      } else if (this.tool === 'mask' && draftStart) {
        const w = Math.abs(pt.x - draftStart.x);
        const h = Math.abs(pt.y - draftStart.y);
        if (w > 0.02 && h > 0.012) {
          this.pushHistory(pageNum);
          const pageData = this.ensurePage(pageNum);
          pageData.masks.push({
            id: uid(),
            x: Math.min(draftStart.x, pt.x),
            y: Math.min(draftStart.y, pt.y),
            w,
            h,
            revealed: false,
          });
          this.renderDomLayer(pageNum);
          this.markDirty();
        }
        draftStart = null;
        this.redrawPage(pageNum);
      }
    };

    canvas.onpointerup = finishPointer;
    canvas.onpointercancel = finishPointer;
  }

  eraseAtPoint(pageNum, pt) {
    const pageData = this.docData.pages[String(pageNum)];
    if (!pageData) return false;
    const hitRadius = 0.018;
    let removed = false;

    const hitStroke = st => {
      const pts = st.points || [];
      if (pts.length === 1) return Math.hypot(pt.x - pts[0].x, pt.y - pts[0].y) < hitRadius;
      for (let i = 1; i < pts.length; i++) {
        if (distToSegment(pt.x, pt.y, pts[i - 1].x, pts[i - 1].y, pts[i].x, pts[i].y) < Math.max(hitRadius, (st.width || 0.005) * 0.7)) {
          return true;
        }
      }
      return false;
    };

    const hitShape = sh => {
      if (sh.kind === 'line' || sh.kind === 'arrow') {
        return distToSegment(pt.x, pt.y, sh.x1, sh.y1, sh.x2, sh.y2) < hitRadius;
      }
      const minX = Math.min(sh.x1, sh.x2) - hitRadius;
      const maxX = Math.max(sh.x1, sh.x2) + hitRadius;
      const minY = Math.min(sh.y1, sh.y2) - hitRadius;
      const maxY = Math.max(sh.y1, sh.y2) + hitRadius;
      return pt.x >= minX && pt.x <= maxX && pt.y >= minY && pt.y <= maxY;
    };

    const hitTextHl = hl => (hl.rects || []).some(r =>
      pt.x >= r.x - 0.006 && pt.x <= r.x + r.w + 0.006 &&
      pt.y >= r.y - 0.006 && pt.y <= r.y + r.h + 0.006
    );

    const willHit =
      (pageData.strokes || []).some(hitStroke) ||
      (pageData.shapes || []).some(hitShape) ||
      (pageData.textHighlights || []).some(hitTextHl);

    if (willHit) {
      this.pushHistory(pageNum);
      pageData.strokes = (pageData.strokes || []).filter(st => !hitStroke(st));
      pageData.shapes = (pageData.shapes || []).filter(sh => !hitShape(sh));
      pageData.textHighlights = (pageData.textHighlights || []).filter(hl => !hitTextHl(hl));
      this.redrawPage(pageNum);
      removed = true;
    }
    return removed;
  }

  pushLaserPoint(pageNum, pt) {
    if (!this.laserTrails.has(pageNum)) this.laserTrails.set(pageNum, []);
    const arr = this.laserTrails.get(pageNum);
    arr.push({ x: pt.x, y: pt.y, t: performance.now() });
    if (arr.length > 60) arr.shift();
    if (!this.laserRaf) {
      const tick = () => {
        const now = performance.now();
        let anyActive = false;
        for (const [p, list] of this.laserTrails.entries()) {
          const fresh = list.filter(item => now - item.t < 720);
          this.laserTrails.set(p, fresh);
          this.redrawPage(p);
          if (fresh.length > 0) anyActive = true;
        }
        if (anyActive) {
          this.laserRaf = requestAnimationFrame(tick);
        } else {
          this.laserRaf = null;
        }
      };
      this.laserRaf = requestAnimationFrame(tick);
    }
  }

  renderDomLayer(pageNum, focusNewestSticky = false) {
    const info = this.boundPages.get(pageNum);
    if (!info) return;
    const { domLayer, width, height } = info;
    domLayer.innerHTML = '';

    const pageData = this.docData.pages[String(pageNum)];
    if (!pageData) return;

    // 1. Text / KaTeX Math Boxes
    for (const tb of pageData.textBoxes || []) {
      const el = document.createElement('div');
      el.className = `anno-textbox${tb.hasBg !== false ? ' has-bg' : ''}`;
      el.style.left = `${tb.x * 100}%`;
      el.style.top = `${tb.y * 100}%`;
      el.style.color = tb.color || '#17324F';
      el.style.fontSize = `${Math.max(10, (tb.fontSize || 16) * (width / 760))}px`;

      const content = document.createElement('div');
      content.style.whiteSpace = 'pre-wrap';
      content.textContent = tb.text || '';
      renderMathInElementSafe(content);

      const del = document.createElement('button');
      del.className = 'item-del';
      del.textContent = '×';
      del.title = 'Delete Note';
      del.onclick = ev => {
        ev.stopPropagation();
        this.deleteTextBox(pageNum, tb.id);
      };

      el.ondblclick = ev => {
        ev.stopPropagation();
        this.onRequestMathEditor({ pageNum, x: tb.x, y: tb.y, existing: tb });
      };

      this.makeDraggable(el, tb, pageNum, info);
      el.append(content, del);
      domLayer.appendChild(el);
    }

    // 2. Study Stamps
    for (const sp of pageData.stamps || []) {
      const el = document.createElement('div');
      el.className = 'anno-stamp';
      el.style.left = `${sp.x * 100}%`;
      el.style.top = `${sp.y * 100}%`;
      el.style.color = sp.color || '#B91C1C';
      el.textContent = sp.label;

      const del = document.createElement('button');
      del.className = 'item-del';
      del.textContent = '×';
      del.onclick = ev => {
        ev.stopPropagation();
        this.pushHistory(pageNum);
        pageData.stamps = pageData.stamps.filter(x => x.id !== sp.id);
        this.renderDomLayer(pageNum);
        this.markDirty();
      };
      el.appendChild(del);
      this.makeDraggable(el, sp, pageNum, info);
      domLayer.appendChild(el);
    }

    // 3. Answer-Hide Curtain Masks
    for (const m of pageData.masks || []) {
      const el = document.createElement('div');
      el.className = `anno-mask${m.revealed ? ' revealed' : ''}`;
      el.style.left = `${m.x * 100}%`;
      el.style.top = `${m.y * 100}%`;
      el.style.width = `${m.w * 100}%`;
      el.style.height = `${m.h * 100}%`;
      el.textContent = m.revealed ? '' : 'Click to Reveal Answer';
      el.title = m.revealed ? 'Click to hide answer again' : 'Click to reveal answer';

      el.onclick = ev => {
        ev.stopPropagation();
        m.revealed = !m.revealed;
        el.classList.toggle('revealed', m.revealed);
        el.textContent = m.revealed ? '' : 'Click to Reveal Answer';
      };

      const del = document.createElement('button');
      del.className = 'item-del';
      del.textContent = '×';
      del.onclick = ev => {
        ev.stopPropagation();
        this.pushHistory(pageNum);
        pageData.masks = pageData.masks.filter(x => x.id !== m.id);
        this.renderDomLayer(pageNum);
        this.markDirty();
      };
      el.appendChild(del);
      domLayer.appendChild(el);
    }

    // 4. Collapsible Sticky Notes
    const stickies = pageData.stickyNotes || [];
    stickies.forEach((sn, idx) => {
      const wrap = document.createElement('div');
      wrap.className = 'anno-sticky';
      wrap.style.left = `${sn.x * 100}%`;
      wrap.style.top = `${sn.y * 100}%`;

      const pin = document.createElement('div');
      pin.className = 'sticky-pin';
      pin.style.background = sn.color || '#FEF08A';
      pin.textContent = '📌';
      pin.title = sn.text ? sn.text.slice(0, 80) : 'Click to open sticky note';

      const card = document.createElement('div');
      card.className = `sticky-card${sn.open ? '' : ' hidden'}`;
      card.style.background = sn.color || '#FEF08A';

      const head = document.createElement('div');
      head.className = 'sticky-card-head';
      head.innerHTML = `<span>Sticky Note</span>`;
      const btnWrap = document.createElement('div');
      const minBtn = document.createElement('button');
      minBtn.textContent = '−';
      minBtn.title = 'Collapse';
      minBtn.onclick = ev => {
        ev.stopPropagation();
        sn.open = false;
        card.classList.add('hidden');
        this.markDirty();
      };
      const delBtn = document.createElement('button');
      delBtn.textContent = '×';
      delBtn.title = 'Delete sticky note';
      delBtn.onclick = ev => {
        ev.stopPropagation();
        this.pushHistory(pageNum);
        pageData.stickyNotes = pageData.stickyNotes.filter(x => x.id !== sn.id);
        this.renderDomLayer(pageNum);
        this.markDirty();
      };
      btnWrap.append(minBtn, delBtn);
      head.appendChild(btnWrap);

      const ta = document.createElement('textarea');
      ta.value = sn.text || '';
      ta.placeholder = 'Write reminder or $LaTeX$ math...';

      const rendered = document.createElement('div');
      rendered.className = 'sticky-card-rendered';
      const syncRendered = () => {
        if ((sn.text || '').trim()) {
          rendered.textContent = sn.text;
          renderMathInElementSafe(rendered);
          rendered.classList.remove('hidden');
          ta.classList.add('hidden');
        } else {
          rendered.classList.add('hidden');
          ta.classList.remove('hidden');
        }
      };

      rendered.onclick = ev => {
        ev.stopPropagation();
        rendered.classList.add('hidden');
        ta.classList.remove('hidden');
        ta.focus();
      };
      ta.oninput = () => {
        sn.text = ta.value;
        pin.title = sn.text.slice(0, 80) || 'Sticky note';
        this.markDirty();
      };
      ta.onblur = () => syncRendered();
      syncRendered();

      pin.onclick = ev => {
        ev.stopPropagation();
        sn.open = !sn.open;
        card.classList.toggle('hidden', !sn.open);
        if (sn.open && !(sn.text || '').trim()) {
          ta.classList.remove('hidden');
          ta.focus();
        }
        this.markDirty();
      };

      this.makeDraggable(wrap, sn, pageNum, info, head);
      card.append(head, ta, rendered);
      wrap.append(pin, card);
      domLayer.appendChild(wrap);

      if (focusNewestSticky && idx === stickies.length - 1) {
        rendered.classList.add('hidden');
        ta.classList.remove('hidden');
        setTimeout(() => ta.focus(), 20);
      }
    });

    // 5. Pinned Interactive Graph Snapshots / Images (draggable + resizable)
    for (const imgObj of pageData.pinnedImages || []) {
      const box = document.createElement('div');
      box.className = 'anno-pinned-img';
      box.style.left = `${imgObj.x * 100}%`;
      box.style.top = `${imgObj.y * 100}%`;
      box.style.width = `${imgObj.w * 100}%`;
      box.style.height = `${imgObj.h * 100}%`;
      box.title = imgObj.caption || 'Pinned Graph Snapshot (drag to move, corner to resize)';

      const img = document.createElement('img');
      img.src = imgObj.dataUrl;
      img.draggable = false;

      const del = document.createElement('button');
      del.className = 'item-del';
      del.textContent = '×';
      del.title = 'Remove Pinned Graph';
      del.onclick = ev => {
        ev.stopPropagation();
        this.pushHistory(pageNum);
        pageData.pinnedImages = pageData.pinnedImages.filter(x => x.id !== imgObj.id);
        this.renderDomLayer(pageNum);
        this.markDirty();
      };

      const resizeHandle = document.createElement('div');
      resizeHandle.className = 'pin-resize-handle';
      resizeHandle.title = 'Drag to resize';
      let resizing = false, rsX = 0, rsY = 0, startW = 0, startH = 0;
      resizeHandle.addEventListener('pointerdown', ev => {
        ev.stopPropagation();
        resizing = true;
        rsX = ev.clientX; rsY = ev.clientY;
        startW = imgObj.w; startH = imgObj.h;
        resizeHandle.setPointerCapture(ev.pointerId);
      });
      resizeHandle.addEventListener('pointermove', ev => {
        if (!resizing) return;
        const dw = (ev.clientX - rsX) / info.width;
        const dh = (ev.clientY - rsY) / info.height;
        imgObj.w = Math.max(0.14, Math.min(0.92, startW + dw));
        imgObj.h = Math.max(0.10, Math.min(0.80, startH + dh));
        box.style.width = `${imgObj.w * 100}%`;
        box.style.height = `${imgObj.h * 100}%`;
      });
      resizeHandle.addEventListener('pointerup', ev => {
        if (!resizing) return;
        resizing = false;
        try { resizeHandle.releasePointerCapture(ev.pointerId); } catch {}
        this.markDirty();
      });

      this.makeDraggable(box, imgObj, pageNum, info);
      box.append(img, del, resizeHandle);
      domLayer.appendChild(box);
    }
  }

  makeDraggable(el, model, pageNum, info, handleEl = null) {
    const target = handleEl || el;
    let dragging = false;
    let startClientX = 0;
    let startClientY = 0;
    let startX = 0;
    let startY = 0;

    target.addEventListener('pointerdown', ev => {
      if (ev.target.tagName === 'BUTTON' || ev.target.tagName === 'TEXTAREA') return;
      ev.stopPropagation();
      dragging = true;
      startClientX = ev.clientX;
      startClientY = ev.clientY;
      startX = model.x;
      startY = model.y;
      target.setPointerCapture(ev.pointerId);
    });

    target.addEventListener('pointermove', ev => {
      if (!dragging) return;
      const dx = (ev.clientX - startClientX) / info.width;
      const dy = (ev.clientY - startClientY) / info.height;
      model.x = Math.max(0, Math.min(0.94, startX + dx));
      model.y = Math.max(0, Math.min(0.95, startY + dy));
      el.style.left = `${model.x * 100}%`;
      el.style.top = `${model.y * 100}%`;
    });

    target.addEventListener('pointerup', ev => {
      if (!dragging) return;
      dragging = false;
      try { target.releasePointerCapture(ev.pointerId); } catch {}
      if (Math.abs(model.x - startX) > 0.002 || Math.abs(model.y - startY) > 0.002) {
        this.markDirty();
      }
    });
  }
}

// ==================== PAGE MATH SCRATCHPAD CONTROLLER ====================
export class ScratchpadController {
  constructor({ canvasEl, notesEl, previewEl, bgSelectEl, onChange }) {
    this.canvas = canvasEl;
    this.notesEl = notesEl;
    this.previewEl = previewEl;
    this.bgSelect = bgSelectEl;
    this.onChange = onChange || (() => {});

    this.color = '#17324F';
    this.eraser = false;
    this.strokes = [];
    this.bg = 'grid';
    this.drawing = false;
    this.curStroke = null;
    this.pageKey = '1';
    this.docDataRef = null;

    this.bindEvents();
  }

  bindEvents() {
    const getPt = ev => {
      const r = this.canvas.getBoundingClientRect();
      return {
        x: Math.max(0, Math.min(1, (ev.clientX - r.left) / r.width)),
        y: Math.max(0, Math.min(1, (ev.clientY - r.top) / r.height)),
      };
    };

    this.canvas.onpointerdown = ev => {
      ev.preventDefault();
      this.canvas.setPointerCapture(ev.pointerId);
      const pt = getPt(ev);
      if (this.eraser) {
        this.eraseNear(pt);
        this.drawing = true;
        return;
      }
      this.drawing = true;
      this.curStroke = { tool: 'pen', color: this.color, width: 0.006, opacity: 1, points: [pt] };
      this.redraw();
    };

    this.canvas.onpointermove = ev => {
      if (!this.drawing) return;
      const pt = getPt(ev);
      if (this.eraser) {
        this.eraseNear(pt);
        return;
      }
      if (this.curStroke) {
        this.curStroke.points.push(pt);
        this.redraw();
      }
    };

    const end = ev => {
      if (!this.drawing) return;
      this.drawing = false;
      try { this.canvas.releasePointerCapture(ev.pointerId); } catch {}
      if (this.curStroke) {
        this.strokes.push(this.curStroke);
        this.curStroke = null;
        this.syncToDoc();
        this.redraw();
      }
    };
    this.canvas.onpointerup = end;
    this.canvas.onpointercancel = end;

    this.notesEl.oninput = () => {
      this.syncToDoc();
      this.updatePreview();
    };
    this.bgSelect.onchange = () => {
      this.bg = this.bgSelect.value;
      this.syncToDoc();
      this.redraw();
    };
  }

  load(docData, pageNum) {
    this.docDataRef = docData;
    this.pageKey = String(pageNum);
    if (!docData.scratchpads) docData.scratchpads = {};
    const pad = docData.scratchpads[this.pageKey] || { bg: 'grid', strokes: [], notes: '' };
    this.bg = pad.bg || 'grid';
    this.strokes = Array.isArray(pad.strokes) ? pad.strokes : [];
    this.bgSelect.value = this.bg;
    this.notesEl.value = pad.notes || '';
    this.updatePreview();
    this.resizeAndRedraw();
  }

  syncToDoc() {
    if (!this.docDataRef) return;
    if (!this.docDataRef.scratchpads) this.docDataRef.scratchpads = {};
    this.docDataRef.scratchpads[this.pageKey] = {
      bg: this.bg,
      strokes: this.strokes,
      notes: this.notesEl.value,
    };
    this.onChange();
  }

  updatePreview() {
    if (this.previewEl.classList.contains('hidden')) return;
    this.previewEl.textContent = this.notesEl.value || '(Empty)';
    renderMathInElementSafe(this.previewEl);
  }

  eraseNear(pt) {
    const before = this.strokes.length;
    this.strokes = this.strokes.filter(st => {
      for (const p of st.points || []) {
        if (Math.hypot(p.x - pt.x, p.y - pt.y) < 0.03) return false;
      }
      return true;
    });
    if (this.strokes.length !== before) {
      this.syncToDoc();
      this.redraw();
    }
  }

  undo() {
    if (this.strokes.length === 0) return;
    this.strokes.pop();
    this.syncToDoc();
    this.redraw();
  }

  clear() {
    this.strokes = [];
    this.syncToDoc();
    this.redraw();
  }

  resizeAndRedraw() {
    const rect = this.canvas.parentElement.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 10) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(rect.width * dpr);
    this.canvas.height = Math.round(rect.height * dpr);
    this.redraw();
  }

  redraw() {
    const rect = this.canvas.parentElement.getBoundingClientRect();
    const w = rect.width || 350;
    const h = rect.height || 300;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const ctx = this.canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Paper background
    ctx.fillStyle = '#fffdf8';
    ctx.fillRect(0, 0, w, h);

    if (this.bg === 'grid') {
      ctx.strokeStyle = '#e7e2d8';
      ctx.lineWidth = 1;
      for (let x = 0; x < w; x += 22) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
      }
      for (let y = 0; y < h; y += 22) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
      }
    } else if (this.bg === 'ruled') {
      ctx.strokeStyle = '#dfe6ef';
      ctx.lineWidth = 1;
      for (let y = 26; y < h; y += 26) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
      }
    } else if (this.bg === 'dot') {
      ctx.fillStyle = '#cbd5e1';
      for (let x = 18; x < w; x += 22) {
        for (let y = 18; y < h; y += 22) {
          ctx.fillRect(x, y, 2, 2);
        }
      }
    }

    for (const st of this.strokes) {
      drawStrokeOnCtx(ctx, st, w, h);
    }
    if (this.curStroke) {
      drawStrokeOnCtx(ctx, this.curStroke, w, h);
    }
  }
}
