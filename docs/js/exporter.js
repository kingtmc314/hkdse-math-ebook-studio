// Real Flattened Annotated PDF Exporter using pdf-lib + High-DPI Canvas Overlay
// Keeps original PDF pages 100% vector & text-selectable while burning all
// handwriting, highlights, shapes, stamps, text/math boxes (with full CJK/Unicode!),
// sticky notes, and optional answer-masks accurately into the exported PDF.

function prettyMathForCanvas(raw) {
  let s = String(raw || '');
  s = s.replace(/\$\$/g, '').replace(/\$/g, '');
  const replacements = [
    [/\\frac\{([^{}]+)\}\{([^{}]+)\}/g, '($1)/($2)'],
    [/\\sqrt\{([^{}]+)\}/g, '√($1)'],
    [/\\overrightarrow\{([^{}]+)\}/g, 'vec($1)'],
    [/\\Delta/g, 'Δ'],
    [/\\alpha/g, 'α'],
    [/\\beta/g, 'β'],
    [/\\gamma/g, 'γ'],
    [/\\theta/g, 'θ'],
    [/\\lambda/g, 'λ'],
    [/\\mu/g, 'μ'],
    [/\\pi/g, 'π'],
    [/\\sigma/g, 'σ'],
    [/\\phi/g, 'φ'],
    [/\\omega/g, 'ω'],
    [/\\infty/g, '∞'],
    [/\\int/g, '∫'],
    [/\\sum/g, '∑'],
    [/\\prod/g, '∏'],
    [/\\pm/g, '±'],
    [/\\mp/g, '∓'],
    [/\\times/g, '×'],
    [/\\div/g, '÷'],
    [/\\cdot/g, '·'],
    [/\\le/g, '≤'],
    [/\\ge/g, '≥'],
    [/\\neq|\\ne/g, '≠'],
    [/\\approx/g, '≈'],
    [/\\equiv/g, '≡'],
    [/\\to|\\rightarrow/g, '→'],
    [/\\Rightarrow/g, '⇒'],
    [/\\Leftrightarrow/g, '⇔'],
    [/\\therefore/g, '∴'],
    [/\\because/g, '∵'],
    [/\\in/g, '∈'],
    [/\\subset/g, '⊂'],
    [/\\cup/g, '∪'],
    [/\\cap/g, '∩'],
    [/\\partial/g, '∂'],
    [/\\lim/g, 'lim'],
    [/\\sin/g, 'sin'],
    [/\\cos/g, 'cos'],
    [/\\tan/g, 'tan'],
    [/\\ln/g, 'ln'],
    [/\\log/g, 'log'],
    [/\\,/g, ' '],
    [/\^\{2\}|\^2/g, '²'],
    [/\^\{3\}|\^3/g, '³'],
    [/\^\{-1\}/g, '⁻¹'],
    [/[{}]/g, ''],
  ];
  for (const [re, rep] of replacements) {
    s = s.replace(re, rep);
  }
  return s;
}

export function drawAnnotationsToContext(ctx, width, height, pageData, options = {}) {
  const { includeSticky = true, includeMasks = false, includeTextBoxes = true, includeStamps = true } = options;
  if (!pageData) return;

  // 1. Text-Selection Highlights
  for (const hl of pageData.textHighlights || []) {
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = hl.color || '#FFE45E';
    ctx.globalAlpha = 0.42;
    for (const r of hl.rects || []) {
      ctx.fillRect(r.x * width, r.y * height, r.w * width, r.h * height);
    }
    ctx.restore();
  }

  // 2. Highlighter Strokes (under ink)
  for (const st of pageData.strokes || []) {
    if (st.tool !== 'highlighter') continue;
    drawStrokeOnCtx(ctx, st, width, height);
  }

  // 3. Pen Handwriting Strokes
  for (const st of pageData.strokes || []) {
    if (st.tool === 'highlighter') continue;
    drawStrokeOnCtx(ctx, st, width, height);
  }

  // 4. Geometry Shapes
  for (const sh of pageData.shapes || []) {
    drawShapeOnCtx(ctx, sh, width, height);
  }

  // 5. Text / Math Boxes (for export canvas)
  if (includeTextBoxes) {
    for (const tb of pageData.textBoxes || []) {
      const x = tb.x * width;
      const y = tb.y * height;
      const fontSize = Math.max(10, (tb.fontSize || 16) * (width / 760));
      const lines = prettyMathForCanvas(tb.text).split('\n');
      ctx.save();
      ctx.font = `600 ${fontSize}px -apple-system, "PingFang TC", "Noto Sans TC", sans-serif`;
      const padX = fontSize * 0.55;
      const padY = fontSize * 0.4;
      const lineH = fontSize * 1.38;
      let maxW = 40;
      for (const line of lines) {
        maxW = Math.max(maxW, ctx.measureText(line).width);
      }
      const boxW = Math.min(width - x - 8, maxW + padX * 2);
      const boxH = lines.length * lineH + padY * 2;
      if (tb.hasBg !== false) {
        ctx.fillStyle = 'rgba(255, 253, 245, 0.93)';
        ctx.strokeStyle = 'rgba(23, 50, 79, 0.28)';
        ctx.lineWidth = Math.max(1, width / 760);
        roundRect(ctx, x, y, boxW, boxH, 6);
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = tb.color || '#17324F';
      ctx.textBaseline = 'top';
      lines.forEach((line, i) => {
        ctx.fillText(line, x + padX, y + padY + i * lineH, boxW - padX * 1.5);
      });
      ctx.restore();
    }
  }

  // 6. Study Stamps
  if (includeStamps) {
    for (const sp of pageData.stamps || []) {
      const x = sp.x * width;
      const y = sp.y * height;
      const fontSize = Math.max(11, 13 * (width / 760));
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(-0.05);
      ctx.font = `800 ${fontSize}px -apple-system, "PingFang TC", sans-serif`;
      const tw = ctx.measureText(sp.label).width;
      const bw = tw + fontSize * 1.4;
      const bh = fontSize * 1.9;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
      ctx.strokeStyle = sp.color || '#B91C1C';
      ctx.lineWidth = Math.max(2, 2.2 * (width / 760));
      roundRect(ctx, 0, 0, bw, bh, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = sp.color || '#B91C1C';
      ctx.textBaseline = 'middle';
      ctx.fillText(sp.label, fontSize * 0.7, bh / 2);
      ctx.restore();
    }
  }

  // 7. Sticky Notes Callouts
  if (includeSticky) {
    for (const sn of pageData.stickyNotes || []) {
      const x = sn.x * width;
      const y = sn.y * height;
      const scale = width / 760;
      const pinSize = 22 * scale;
      ctx.save();
      ctx.fillStyle = sn.color || '#FEF08A';
      ctx.strokeStyle = 'rgba(0,0,0,0.28)';
      ctx.lineWidth = Math.max(1, 1.4 * scale);

      const text = prettyMathForCanvas(sn.text || '').trim();
      if (text) {
        const cardW = Math.min(230 * scale, width - x - 10);
        const fontSize = 11.5 * scale;
        ctx.font = `500 ${fontSize}px -apple-system, "PingFang TC", sans-serif`;
        const wrapped = wrapTextLines(ctx, text, cardW - 16 * scale);
        const cardH = Math.max(36 * scale, (wrapped.length * fontSize * 1.4) + 24 * scale);
        roundRect(ctx, x, y, cardW, cardH, 7 * scale);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#1f2937';
        ctx.font = `700 ${10 * scale}px -apple-system, sans-serif`;
        ctx.fillText('📌 NOTE', x + 8 * scale, y + 13 * scale);
        ctx.font = `500 ${fontSize}px -apple-system, "PingFang TC", sans-serif`;
        wrapped.forEach((ln, idx) => {
          ctx.fillText(ln, x + 8 * scale, y + 26 * scale + idx * fontSize * 1.38);
        });
      } else {
        roundRect(ctx, x, y, pinSize, pinSize, 5 * scale);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  // 8. Optional Answer Masks
  if (includeMasks) {
    for (const m of pageData.masks || []) {
      ctx.save();
      ctx.fillStyle = '#1e3a5f';
      roundRect(ctx, m.x * width, m.y * height, m.w * width, m.h * height, 6);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      const fs = Math.max(11, 13 * (width / 760));
      ctx.font = `700 ${fs}px -apple-system, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('ANSWER HIDDEN', (m.x + m.w / 2) * width, (m.y + m.h / 2) * height);
      ctx.restore();
    }
  }
}

export function drawStrokeOnCtx(ctx, stroke, width, height) {
  const pts = stroke.points || [];
  if (pts.length === 0) return;

  ctx.save();
  const isHL = stroke.tool === 'highlighter';
  ctx.strokeStyle = stroke.color || (isHL ? '#FFE45E' : '#17324F');
  ctx.lineWidth = Math.max(1, (stroke.width || (isHL ? 0.022 : 0.0032)) * width);
  ctx.lineCap = isHL ? 'butt' : 'round';
  ctx.lineJoin = 'round';
  ctx.globalAlpha = stroke.opacity != null ? stroke.opacity : (isHL ? 0.42 : 1.0);
  if (isHL) {
    ctx.globalCompositeOperation = 'multiply';
  }

  ctx.beginPath();
  if (pts.length === 1) {
    ctx.fillStyle = ctx.strokeStyle;
    ctx.arc(pts[0].x * width, pts[0].y * height, ctx.lineWidth / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  ctx.moveTo(pts[0].x * width, pts[0].y * height);
  for (let i = 1; i < pts.length - 1; i++) {
    const midX = ((pts[i].x + pts[i + 1].x) / 2) * width;
    const midY = ((pts[i].y + pts[i + 1].y) / 2) * height;
    ctx.quadraticCurveTo(pts[i].x * width, pts[i].y * height, midX, midY);
  }
  const last = pts[pts.length - 1];
  ctx.lineTo(last.x * width, last.y * height);
  ctx.stroke();
  ctx.restore();
}

export function drawShapeOnCtx(ctx, shape, width, height) {
  const x1 = shape.x1 * width;
  const y1 = shape.y1 * height;
  const x2 = shape.x2 * width;
  const y2 = shape.y2 * height;

  ctx.save();
  ctx.strokeStyle = shape.color || '#B91C1C';
  ctx.lineWidth = Math.max(1.2, (shape.width || 0.0032) * width);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (shape.kind === 'line') {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  } else if (shape.kind === 'arrow') {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    const angle = Math.atan2(y2 - y1, x2 - x1);
    const headLen = Math.max(10, ctx.lineWidth * 4.5);
    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - headLen * Math.cos(angle - Math.PI / 6), y2 - headLen * Math.sin(angle - Math.PI / 6));
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - headLen * Math.cos(angle + Math.PI / 6), y2 - headLen * Math.sin(angle + Math.PI / 6));
    ctx.stroke();
  } else if (shape.kind === 'rect') {
    ctx.strokeRect(Math.min(x1, x2), Math.min(y1, y2), Math.abs(x2 - x1), Math.abs(y2 - y1));
  } else if (shape.kind === 'ellipse') {
    const cx = (x1 + x2) / 2;
    const cy = (y1 + y2) / 2;
    const rx = Math.abs(x2 - x1) / 2;
    const ry = Math.abs(y2 - y1) / 2;
    ctx.beginPath();
    ctx.ellipse(cx, cy, Math.max(1, rx), Math.max(1, ry), 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function wrapTextLines(ctx, text, maxWidth) {
  const out = [];
  for (const para of text.split('\n')) {
    let line = '';
    for (const ch of para) {
      const test = line + ch;
      if (ctx.measureText(test).width > maxWidth && line.length > 0) {
        out.push(line);
        line = ch;
      } else {
        line = test;
      }
    }
    out.push(line);
  }
  return out;
}

function pageHasMarks(pageData, includeSticky, includeMasks) {
  if (!pageData) return false;
  if ((pageData.strokes || []).length > 0) return true;
  if ((pageData.textHighlights || []).length > 0) return true;
  if ((pageData.shapes || []).length > 0) return true;
  if ((pageData.textBoxes || []).length > 0) return true;
  if ((pageData.stamps || []).length > 0) return true;
  if ((pageData.pinnedImages || []).length > 0) return true;
  if (includeSticky && (pageData.stickyNotes || []).length > 0) return true;
  if (includeMasks && (pageData.masks || []).length > 0) return true;
  return false;
}

function loadImageAsync(src) {
  return new Promise(resolve => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export async function generateAnnotatedPdfBytes({
  pdfUrl,
  annotationDoc,
  teacherAnnotationDoc = null,
  includeTeacher = true,
  includePersonal = true,
  includeSticky = true,
  includeMasks = false,
  onProgress,
}) {
  if (!window.PDFLib) {
    throw new Error('pdf-lib failed to load');
  }
  if (onProgress) onProgress(5, 'Fetching original PDF...');
  const resp = await fetch(pdfUrl);
  if (!resp.ok) throw new Error(`Failed to fetch PDF (${resp.status})`);
  const origBytes = await resp.arrayBuffer();

  if (onProgress) onProgress(20, 'Loading PDF structure...');
  const pdfDoc = await window.PDFLib.PDFDocument.load(origBytes, { ignoreEncryption: true });
  const pages = pdfDoc.getPages();
  const personalMap = includePersonal ? (annotationDoc?.pages || {}) : {};
  const teacherMap = includeTeacher ? (teacherAnnotationDoc?.pages || {}) : {};

  const annotatedNums = [];
  for (let i = 1; i <= pages.length; i++) {
    const k = String(i);
    if (pageHasMarks(teacherMap[k], includeSticky, includeMasks) || pageHasMarks(personalMap[k], includeSticky, includeMasks)) {
      annotatedNums.push(i);
    }
  }

  const drawLayerPinnedImages = async (ctx, canvasW, canvasH, pageData) => {
    for (const pImg of pageData?.pinnedImages || []) {
      const loaded = await loadImageAsync(pImg.dataUrl);
      if (loaded) {
        const ix = pImg.x * canvasW;
        const iy = pImg.y * canvasH;
        const iw = pImg.w * canvasW;
        const ih = pImg.h * canvasH;
        ctx.save();
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(ix, iy, iw, ih);
        ctx.drawImage(loaded, ix, iy, iw, ih);
        ctx.strokeStyle = 'rgba(23, 50, 79, 0.35)';
        ctx.lineWidth = Math.max(2, canvasW / 400);
        ctx.strokeRect(ix, iy, iw, ih);
        ctx.restore();
      }
    }
  };

  for (let idx = 0; idx < annotatedNums.length; idx++) {
    const pNum = annotatedNums[idx];
    const k = String(pNum);
    const pct = 25 + Math.round(((idx + 1) / Math.max(1, annotatedNums.length)) * 60);
    if (onProgress) onProgress(pct, `Rendering annotations on page ${pNum} (${idx + 1}/${annotatedNums.length})...`);

    const pdfPage = pages[pNum - 1];
    const { width, height } = pdfPage.getSize();
    const scale = 2.4;
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Teacher Master Layer first, then Student Personal Layer on top
    if (teacherMap[k]) {
      drawAnnotationsToContext(ctx, canvas.width, canvas.height, teacherMap[k], {
        includeSticky, includeMasks, includeTextBoxes: true, includeStamps: true,
      });
      await drawLayerPinnedImages(ctx, canvas.width, canvas.height, teacherMap[k]);
    }
    if (personalMap[k]) {
      drawAnnotationsToContext(ctx, canvas.width, canvas.height, personalMap[k], {
        includeSticky, includeMasks, includeTextBoxes: true, includeStamps: true,
      });
      await drawLayerPinnedImages(ctx, canvas.width, canvas.height, personalMap[k]);
    }

    const pngBlob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
    const pngBytes = await pngBlob.arrayBuffer();
    const pngImg = await pdfDoc.embedPng(pngBytes);
    pdfPage.drawImage(pngImg, { x: 0, y: 0, width, height });
  }

  if (onProgress) onProgress(92, 'Saving annotated PDF...');
  const outBytes = await pdfDoc.save();
  if (onProgress) onProgress(100, 'Complete!');
  return outBytes;
}
