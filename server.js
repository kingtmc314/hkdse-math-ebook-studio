const http = require('http');
const fs = require('fs');
const path = require('path');
const { URL } = require('url');
const { ROOTS, buildCatalog, scanExports } = require('./catalog');
const { AuthStore, DEFAULT_TEACHER_EMAIL } = require('./auth');

const PORT = parseInt(process.env.PORT || '3888', 10);
const HOST = process.env.HOST || '127.0.0.1';

const APP_DIR = __dirname;
const PUBLIC_DIR = path.join(APP_DIR, 'public');
const SAVED_DIR = path.join(APP_DIR, 'saved_data');
const ANNOTATIONS_DIR = path.join(SAVED_DIR, 'annotations');
const EXPORTS_DIR = path.join(SAVED_DIR, 'exports');
const STATE_FILE = path.join(SAVED_DIR, 'library_state.json');
const STUDY_FILE = path.join(SAVED_DIR, 'study_studio.json');

fs.mkdirSync(ANNOTATIONS_DIR, { recursive: true });
fs.mkdirSync(EXPORTS_DIR, { recursive: true });

const auth = new AuthStore(SAVED_DIR);
let catalog = buildCatalog(EXPORTS_DIR);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.pdf': 'application/pdf',
  '.md': 'text/markdown; charset=utf-8',
  '.bcmap': 'application/octet-stream',
  '.pfb': 'application/octet-stream',
  '.doc': 'application/msword',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
};

function sanitizeId(id) {
  return String(id || '').replace(/[^a-zA-Z0-9_-]/g, '');
}

function defaultLibraryState() {
  return {
    lastOpenedDocId: null,
    recentDocs: [],
    progress: {},
    preferences: { theme: 'paper', viewMode: 'single', langPref: 'EN' },
  };
}

function defaultStudyStudio() {
  return {
    xp: 0,
    streak: 0,
    bestStreak: 0,
    quizzesSolved: 0,
    quizzesAttempted: 0,
    cardRatings: {},
    customCards: [],
  };
}

function defaultAnnotationDoc(docId) {
  return {
    docId,
    version: 1,
    updatedAt: null,
    bookmarks: [],
    pages: {},
    scratchpads: {},
  };
}

function readJsonOr(filePath, fallbackFn) {
  try {
    if (fs.existsSync(filePath)) {
      return JSON.parse(fs.readFileSync(filePath, 'utf8'));
    }
  } catch (err) {
    console.error(`Failed reading ${path.basename(filePath)}:`, err.message);
  }
  return fallbackFn();
}

function writeJsonAtomic(filePath, obj) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const tmp = `${filePath}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(obj, null, 2), 'utf8');
  fs.renameSync(tmp, filePath);
}

function getScopePaths(user) {
  if (user && user.role === 'student') {
    return auth.getStudentPaths(user.email);
  }
  return {
    annotationsDir: ANNOTATIONS_DIR,
    stateFile: STATE_FILE,
    studyFile: STUDY_FILE,
  };
}

function summarizeAnnotationFile(filePath) {
  try {
    const raw = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    let strokes = 0, highlights = 0, textBoxes = 0, stickyNotes = 0;
    let shapes = 0, stamps = 0, masks = 0, pinnedImages = 0, scratchpads = 0;
    const pages = raw.pages || {};
    for (const p of Object.values(pages)) {
      strokes += (p.strokes || []).filter(s => s.tool !== 'highlighter').length;
      highlights += (p.strokes || []).filter(s => s.tool === 'highlighter').length + (p.textHighlights || []).length;
      textBoxes += (p.textBoxes || []).length;
      stickyNotes += (p.stickyNotes || []).length;
      shapes += (p.shapes || []).length;
      stamps += (p.stamps || []).length;
      masks += (p.masks || []).length;
      pinnedImages += (p.pinnedImages || []).length;
    }
    const sc = raw.scratchpads || {};
    for (const pad of Object.values(sc)) {
      if ((pad.strokes || []).length > 0 || (pad.notes || '').trim()) scratchpads++;
    }
    const bookmarks = (raw.bookmarks || []).length;
    const totalMarks = strokes + highlights + textBoxes + stickyNotes + shapes + stamps + masks + pinnedImages + scratchpads;
    return {
      totalMarks, strokes, highlights, textBoxes, stickyNotes, shapes, stamps, masks, pinnedImages, bookmarks, scratchpads,
      updatedAt: raw.updatedAt || 0,
    };
  } catch {
    return null;
  }
}

function collectSummariesInDir(dirPath) {
  const summaries = {};
  if (!fs.existsSync(dirPath)) return summaries;
  for (const f of fs.readdirSync(dirPath)) {
    if (!f.endsWith('.json')) continue;
    const docId = f.slice(0, -5);
    const summary = summarizeAnnotationFile(path.join(dirPath, f));
    if (summary && (summary.totalMarks > 0 || summary.bookmarks > 0)) {
      summaries[docId] = summary;
    }
  }
  return summaries;
}

function sendJson(res, statusCode, data, extraHeaders = {}) {
  const body = JSON.stringify(data);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...extraHeaders,
  });
  res.end(body);
}

function readRequestBody(req, maxBytes = 80 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', chunk => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error('Payload too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

function streamFileWithRange(req, res, filePath, contentType, downloadName = null) {
  fs.stat(filePath, (err, stat) => {
    if (err || !stat.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('File not found');
      return;
    }
    const total = stat.size;
    const isCodeAsset = /\.(html|css|js|mjs|json)$/i.test(filePath) && !filePath.includes('node_modules');
    const headers = {
      'Content-Type': contentType || 'application/octet-stream',
      'Accept-Ranges': 'bytes',
      'Cache-Control': isCodeAsset ? 'no-cache, must-revalidate' : 'public, max-age=3600',
    };
    if (downloadName) {
      headers['Content-Disposition'] = `inline; filename*=UTF-8''${encodeURIComponent(downloadName)}`;
    }
    const range = req.headers.range;
    if (range) {
      const m = range.match(/bytes=(\d*)-(\d*)/);
      if (m) {
        const start = m[1] ? parseInt(m[1], 10) : 0;
        const end = m[2] ? Math.min(parseInt(m[2], 10), total - 1) : total - 1;
        if (start >= total || start > end) {
          res.writeHead(416, { 'Content-Range': `bytes */${total}` });
          res.end();
          return;
        }
        headers['Content-Range'] = `bytes ${start}-${end}/${total}`;
        headers['Content-Length'] = end - start + 1;
        res.writeHead(206, headers);
        fs.createReadStream(filePath, { start, end }).pipe(res);
        return;
      }
    }
    headers['Content-Length'] = total;
    res.writeHead(200, headers);
    fs.createReadStream(filePath).pipe(res);
  });
}

function resolveSafeSubpath(baseDir, subPath) {
  const resolved = path.resolve(baseDir, subPath);
  const normalizedBase = path.resolve(baseDir);
  if (resolved !== normalizedBase && !resolved.startsWith(normalizedBase + path.sep)) {
    return null;
  }
  return resolved;
}

const server = http.createServer(async (req, res) => {
  try {
    const parsedUrl = new URL(req.url, `http://${HOST}:${PORT}`);
    const pathname = decodeURIComponent(parsedUrl.pathname);
    const user = auth.getSessionUser(req); // null = Guest, { email, name, role: 'teacher'|'student', studentKey }

    // ==================== AUTH ENDPOINTS ====================
    if (pathname === '/api/auth/me' && req.method === 'GET') {
      return sendJson(res, 200, {
        authenticated: Boolean(user),
        user,
        settings: auth.data.settings,
      });
    }

    if (pathname === '/api/auth/login' && req.method === 'POST') {
      const buf = await readRequestBody(req, 64 * 1024);
      const body = JSON.parse(buf.toString('utf8'));
      const result = auth.login(body);
      if (!result.ok) {
        return sendJson(res, result.status || 400, { error: result.error });
      }
      return sendJson(
        res,
        200,
        { ok: true, user: result.user, isNewStudent: Boolean(result.isNewStudent) },
        { 'Set-Cookie': result.cookie }
      );
    }

    if (pathname === '/api/auth/logout' && req.method === 'POST') {
      return sendJson(res, 200, { ok: true }, { 'Set-Cookie': auth.makeClearCookie() });
    }

    if (pathname === '/api/auth/change-password' && req.method === 'POST') {
      if (!user) return sendJson(res, 401, { error: 'Please sign in first.' });
      const buf = await readRequestBody(req, 64 * 1024);
      const { oldPassword, newPassword } = JSON.parse(buf.toString('utf8'));
      const r = auth.changePassword(user.email, oldPassword, newPassword);
      if (!r.ok) return sendJson(res, r.status || 400, { error: r.error });
      return sendJson(res, 200, { ok: true });
    }

    // ==================== TEACHER-ONLY CLASSROOM ADMIN ENDPOINTS ====================
    if (pathname.startsWith('/api/admin/')) {
      if (!user || user.role !== 'teacher') {
        return sendJson(res, 403, { error: 'Teacher authorization required.' });
      }

      if (pathname === '/api/admin/classroom' && req.method === 'GET') {
        const roster = auth.listUsers();
        const enrichedStudents = roster.students.map(st => {
          const sp = auth.getStudentPaths(st.email);
          const sums = collectSummariesInDir(sp.annotationsDir);
          const totalMarks = Object.values(sums).reduce((acc, s) => acc + (s.totalMarks || 0), 0);
          const stStudy = readJsonOr(sp.studyFile, defaultStudyStudio);
          const stState = readJsonOr(sp.stateFile, defaultLibraryState);
          const masteredCount = Object.values(stState.progress || {}).filter(p => p.mastery === 'mastered').length;
          return {
            ...st,
            annotatedDocs: Object.keys(sums).length,
            totalMarks,
            xp: stStudy.xp || 0,
            streak: stStudy.streak || 0,
            masteredChapters: masteredCount,
          };
        });
        return sendJson(res, 200, {
          teachers: roster.teachers,
          students: enrichedStudents,
          settings: roster.settings,
        });
      }

      if (pathname === '/api/admin/teachers' && req.method === 'POST') {
        const buf = await readRequestBody(req, 64 * 1024);
        const body = JSON.parse(buf.toString('utf8'));
        const r = auth.addTeacher(body);
        if (!r.ok) return sendJson(res, r.status || 400, { error: r.error });
        return sendJson(res, 200, { ok: true });
      }

      if (pathname === '/api/admin/reset-student-pin' && req.method === 'POST') {
        const buf = await readRequestBody(req, 64 * 1024);
        const { email, newPin } = JSON.parse(buf.toString('utf8'));
        const r = auth.resetStudentPin(email, newPin);
        if (!r.ok) return sendJson(res, r.status || 400, { error: r.error });
        return sendJson(res, 200, { ok: true });
      }

      if (pathname === '/api/admin/settings' && req.method === 'POST') {
        const buf = await readRequestBody(req, 64 * 1024);
        const patch = JSON.parse(buf.toString('utf8'));
        const updated = auth.updateSettings(patch);
        return sendJson(res, 200, { ok: true, settings: updated });
      }
    }

    // ==================== CATALOG & ROLE-SCOPED STATE ====================
    if (pathname === '/api/catalog' && req.method === 'GET') {
      if (parsedUrl.searchParams.get('refresh') === '1') {
        catalog = buildCatalog(EXPORTS_DIR);
      } else {
        catalog.exports = scanExports(EXPORTS_DIR);
      }

      const teacherSummaries = collectSummariesInDir(ANNOTATIONS_DIR);
      const teacherStudy = readJsonOr(STUDY_FILE, defaultStudyStudio);

      let state = defaultLibraryState();
      let study = defaultStudyStudio();
      let personalSummaries = {};

      if (user && user.role === 'teacher') {
        state = readJsonOr(STATE_FILE, defaultLibraryState);
        study = teacherStudy;
        personalSummaries = teacherSummaries;
      } else if (user && user.role === 'student') {
        const sp = auth.getStudentPaths(user.email);
        state = readJsonOr(sp.stateFile, defaultLibraryState);
        study = readJsonOr(sp.studyFile, defaultStudyStudio);
        personalSummaries = collectSummariesInDir(sp.annotationsDir);
      }

      // Share Teacher's custom flashcards read-only with students & guests!
      const sharedTeacherCards = (teacherStudy.customCards || []).map(c => ({
        ...c,
        owner: 'teacher',
        readOnly: user?.role !== 'teacher',
      }));

      return sendJson(res, 200, {
        generatedAt: catalog.generatedAt,
        user,
        shelves: catalog.shelves,
        stats: catalog.stats,
        exports: catalog.exports,
        state,
        study: {
          ...study,
          teacherCards: user?.role === 'teacher' ? [] : sharedTeacherCards,
        },
        teacherSummaries,
        annotationSummaries: personalSummaries,
      });
    }

    // ==================== DOCUMENT FILE STREAMING ====================
    if (pathname.startsWith('/api/file/') && req.method === 'GET') {
      const docId = sanitizeId(pathname.slice('/api/file/'.length));
      const doc = catalog.docMap.get(docId);
      if (!doc) return sendJson(res, 404, { error: 'Document not found' });
      const rootDir = ROOTS[doc.rootKey];
      const fullPath = resolveSafeSubpath(rootDir, doc.relPath);
      if (!fullPath) return sendJson(res, 403, { error: 'Forbidden' });
      const contentType = MIME[doc.ext] || 'application/octet-stream';
      return streamFileWithRange(req, res, fullPath, contentType, doc.fileName);
    }

    // ==================== LAYERED ANNOTATIONS (STRICT RBAC) ====================
    if (pathname.startsWith('/api/annotations/') && req.method === 'GET') {
      const docId = sanitizeId(pathname.slice('/api/annotations/'.length));
      const teacherPath = path.join(ANNOTATIONS_DIR, `${docId}.json`);
      const teacherData = readJsonOr(teacherPath, () => defaultAnnotationDoc(docId));

      // Teacher inspecting a specific student's overlay read-only
      const inspectEmail = parsedUrl.searchParams.get('inspectStudent');
      if (user && user.role === 'teacher' && inspectEmail) {
        const sp = auth.getStudentPaths(inspectEmail);
        const studentPath = path.join(sp.annotationsDir, `${docId}.json`);
        const studentData = readJsonOr(studentPath, () => defaultAnnotationDoc(docId));
        return sendJson(res, 200, {
          mode: 'inspect',
          inspectedStudent: inspectEmail,
          teacherData,
          personalData: studentData,
        });
      }

      if (user && user.role === 'teacher') {
        return sendJson(res, 200, {
          mode: 'teacher',
          teacherData,
          personalData: null,
        });
      }

      if (user && user.role === 'student') {
        const sp = auth.getStudentPaths(user.email);
        const studentPath = path.join(sp.annotationsDir, `${docId}.json`);
        const personalData = readJsonOr(studentPath, () => defaultAnnotationDoc(docId));
        return sendJson(res, 200, {
          mode: 'student',
          teacherData,
          personalData,
        });
      }

      // Guest (read-only view of Teacher Master Notes)
      return sendJson(res, 200, {
        mode: 'guest',
        teacherData,
        personalData: null,
      });
    }

    if (pathname.startsWith('/api/annotations/') && req.method === 'POST') {
      if (!user) {
        return sendJson(res, 401, { error: 'Sign in with your Student Email or Teacher account to save marks.' });
      }
      const docId = sanitizeId(pathname.slice('/api/annotations/'.length));
      if (!docId) return sendJson(res, 400, { error: 'Invalid docId' });

      // Prevent any client attempt by a student to target teacher layer
      if (user.role !== 'teacher' && parsedUrl.searchParams.get('layer') === 'teacher') {
        return sendJson(res, 403, { error: 'Students cannot modify Teacher Master Notes.' });
      }

      const buf = await readRequestBody(req);
      const payload = JSON.parse(buf.toString('utf8'));
      payload.docId = docId;
      payload.version = 1;
      payload.ownerRole = user.role;
      payload.ownerEmail = user.email;
      payload.updatedAt = Date.now();

      const scope = getScopePaths(user);
      const filePath = path.join(scope.annotationsDir, `${docId}.json`);
      writeJsonAtomic(filePath, payload);
      const summary = summarizeAnnotationFile(filePath);
      return sendJson(res, 200, { ok: true, layer: user.role, updatedAt: payload.updatedAt, summary });
    }

    // ==================== ROLE-SCOPED STATE & STUDY STUDIO ====================
    if (pathname === '/api/state' && req.method === 'POST') {
      if (!user) return sendJson(res, 401, { error: 'Sign in required to save reading progress.' });
      const buf = await readRequestBody(req);
      const patch = JSON.parse(buf.toString('utf8'));
      const scope = getScopePaths(user);
      const current = readJsonOr(scope.stateFile, defaultLibraryState);
      if (patch.lastOpenedDocId !== undefined) current.lastOpenedDocId = patch.lastOpenedDocId;
      if (Array.isArray(patch.recentDocs)) current.recentDocs = patch.recentDocs.slice(0, 12);
      if (patch.progress && typeof patch.progress === 'object') {
        current.progress = { ...current.progress, ...patch.progress };
      }
      if (patch.preferences && typeof patch.preferences === 'object') {
        current.preferences = { ...current.preferences, ...patch.preferences };
      }
      writeJsonAtomic(scope.stateFile, current);
      return sendJson(res, 200, { ok: true, state: current });
    }

    if (pathname === '/api/study' && req.method === 'POST') {
      if (!user) return sendJson(res, 401, { error: 'Sign in required to save study progress.' });
      const buf = await readRequestBody(req);
      const patch = JSON.parse(buf.toString('utf8'));
      const scope = getScopePaths(user);
      const cur = readJsonOr(scope.studyFile, defaultStudyStudio);
      const merged = {
        ...cur,
        ...patch,
        cardRatings: { ...(cur.cardRatings || {}), ...(patch.cardRatings || {}) },
        customCards: Array.isArray(patch.customCards)
          ? patch.customCards.filter(c => c.owner !== 'teacher' || user.role === 'teacher')
          : (cur.customCards || []),
      };
      writeJsonAtomic(scope.studyFile, merged);
      const teacherStudy = user.role === 'teacher' ? null : readJsonOr(STUDY_FILE, defaultStudyStudio);
      return sendJson(res, 200, {
        ok: true,
        study: {
          ...merged,
          teacherCards: user.role === 'teacher'
            ? []
            : (teacherStudy.customCards || []).map(c => ({ ...c, owner: 'teacher', readOnly: true })),
        },
      });
    }

    // ==================== BACKUP & RESTORE (TEACHER FULL / STUDENT PERSONAL) ====================
    if (pathname === '/api/backup' && req.method === 'GET') {
      if (!user) return sendJson(res, 401, { error: 'Sign in required.' });
      const scope = getScopePaths(user);
      const state = readJsonOr(scope.stateFile, defaultLibraryState);
      const study = readJsonOr(scope.studyFile, defaultStudyStudio);
      const annotations = {};
      if (fs.existsSync(scope.annotationsDir)) {
        for (const f of fs.readdirSync(scope.annotationsDir)) {
          if (!f.endsWith('.json')) continue;
          try {
            annotations[f.slice(0, -5)] = JSON.parse(fs.readFileSync(path.join(scope.annotationsDir, f), 'utf8'));
          } catch {}
        }
      }
      return sendJson(res, 200, {
        exportedAt: new Date().toISOString(),
        app: 'DSE_Math_EBook_Studio',
        role: user.role,
        email: user.email,
        version: 2,
        state,
        study,
        annotations,
      });
    }

    if (pathname === '/api/backup' && req.method === 'POST') {
      if (!user) return sendJson(res, 401, { error: 'Sign in required.' });
      const buf = await readRequestBody(req);
      const bundle = JSON.parse(buf.toString('utf8'));
      const scope = getScopePaths(user);
      if (bundle.state) writeJsonAtomic(scope.stateFile, bundle.state);
      if (bundle.study) writeJsonAtomic(scope.studyFile, bundle.study);
      let count = 0;
      if (bundle.annotations && typeof bundle.annotations === 'object') {
        for (const [docId, data] of Object.entries(bundle.annotations)) {
          const safe = sanitizeId(docId);
          if (!safe) continue;
          writeJsonAtomic(path.join(scope.annotationsDir, `${safe}.json`), data);
          count++;
        }
      }
      return sendJson(res, 200, { ok: true, restoredDocs: count });
    }

    // ==================== EXPORTED PDFS (TEACHER WRITE/DELETE, ALL VIEW) ====================
    if (pathname === '/api/save-export-pdf' && req.method === 'POST') {
      if (!user || user.role !== 'teacher') {
        return sendJson(res, 403, { error: 'Only Teachers can publish exported PDFs to the shared Studio folder. Students can use Download Annotated PDF.' });
      }
      const rawName = parsedUrl.searchParams.get('filename') || `Annotated_Notes_${Date.now()}.pdf`;
      const safeName = rawName.replace(/[^a-zA-Z0-9._\-\u4e00-\u9fff ]+/g, '_').replace(/^\.+/, '');
      const finalName = safeName.toLowerCase().endsWith('.pdf') ? safeName : `${safeName}.pdf`;
      const pdfBytes = await readRequestBody(req, 120 * 1024 * 1024);
      const outPath = resolveSafeSubpath(EXPORTS_DIR, finalName);
      if (!outPath) return sendJson(res, 400, { error: 'Invalid filename' });
      fs.writeFileSync(outPath, pdfBytes);
      catalog.exports = scanExports(EXPORTS_DIR);
      return sendJson(res, 200, {
        ok: true,
        fileName: finalName,
        savedPath: outPath,
        url: `/api/exports/${encodeURIComponent(finalName)}`,
        exports: catalog.exports,
      });
    }

    if (pathname.startsWith('/api/exports/') && req.method === 'GET') {
      const fname = pathname.slice('/api/exports/'.length);
      const fullPath = resolveSafeSubpath(EXPORTS_DIR, fname);
      if (!fullPath) return sendJson(res, 403, { error: 'Forbidden' });
      return streamFileWithRange(req, res, fullPath, 'application/pdf', fname);
    }

    if (pathname.startsWith('/api/exports/') && req.method === 'DELETE') {
      if (!user || user.role !== 'teacher') {
        return sendJson(res, 403, { error: 'Teacher authorization required to delete shared exports.' });
      }
      const fname = pathname.slice('/api/exports/'.length);
      const fullPath = resolveSafeSubpath(EXPORTS_DIR, fname);
      if (!fullPath || !fs.existsSync(fullPath)) return sendJson(res, 404, { error: 'Not found' });
      fs.unlinkSync(fullPath);
      catalog.exports = scanExports(EXPORTS_DIR);
      return sendJson(res, 200, { ok: true, exports: catalog.exports });
    }

    // ==================== KINGS ACADEMY STATIC MOUNT ====================
    if (pathname === '/kings' || pathname.startsWith('/kings/')) {
      const rel = pathname === '/kings' || pathname === '/kings/' ? 'index.html' : pathname.slice('/kings/'.length);
      if (/^(LaTeX|build)(\/|$)/i.test(rel)) { res.writeHead(403); res.end('Forbidden'); return; }
      const fullPath = resolveSafeSubpath(ROOTS.kings, rel);
      if (!fullPath) { res.writeHead(403); res.end('Forbidden'); return; }
      let target = fullPath;
      if (fs.existsSync(target) && fs.statSync(target).isDirectory()) {
        target = path.join(target, 'index.html');
      }
      const ext = path.extname(target).toLowerCase();
      return streamFileWithRange(req, res, target, MIME[ext] || 'application/octet-stream');
    }

    // ==================== VENDOR OFFLINE ASSETS ====================
    const vendorMounts = [
      ['/vendor/pdfjs/', path.join(APP_DIR, 'node_modules/pdfjs-dist/build')],
      ['/vendor/pdfjs-cmaps/', path.join(APP_DIR, 'node_modules/pdfjs-dist/cmaps')],
      ['/vendor/pdfjs-fonts/', path.join(APP_DIR, 'node_modules/pdfjs-dist/standard_fonts')],
      ['/vendor/pdf-lib/', path.join(APP_DIR, 'node_modules/pdf-lib/dist')],
      ['/vendor/katex/', path.join(APP_DIR, 'node_modules/katex/dist')],
    ];
    for (const [prefix, dir] of vendorMounts) {
      if (pathname.startsWith(prefix)) {
        const rel = pathname.slice(prefix.length);
        const fullPath = resolveSafeSubpath(dir, rel);
        if (!fullPath) { res.writeHead(403); res.end('Forbidden'); return; }
        const ext = path.extname(fullPath).toLowerCase();
        return streamFileWithRange(req, res, fullPath, MIME[ext] || 'application/octet-stream');
      }
    }

    // ==================== STATIC PUBLIC FILES ====================
    const targetRel = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
    const publicPath = resolveSafeSubpath(PUBLIC_DIR, targetRel);
    if (publicPath && fs.existsSync(publicPath) && fs.statSync(publicPath).isFile()) {
      const ext = path.extname(publicPath).toLowerCase();
      return streamFileWithRange(req, res, publicPath, MIME[ext] || 'application/octet-stream');
    }

    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not found');
  } catch (err) {
    console.error('Server error:', err);
    sendJson(res, 500, { error: err.message || 'Internal Server Error' });
  }
});

server.listen(PORT, HOST, () => {
  console.log(`\n📚 HKDSE Math E-Book Studio running at: http://${HOST}:${PORT}`);
  console.log(`   M0 Chapters: ${catalog.stats.m0Chapters} | M2 Chapters: ${catalog.stats.m2Chapters} | Total Docs: ${catalog.stats.totalDocs}`);
  console.log(`   Default Teacher Email: ${DEFAULT_TEACHER_EMAIL}`);
  console.log(`   Teacher Master Notes: ${ANNOTATIONS_DIR}`);
  console.log(`   Student Isolated Storage: ${path.join(SAVED_DIR, 'students')}\n`);
});
