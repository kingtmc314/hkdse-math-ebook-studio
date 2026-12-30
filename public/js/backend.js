// Hybrid Backend Bridge:
// - Automatically uses Node.js Server API (/api/*) when running locally / on a Node host (real HttpOnly sessions + disk RBAC).
// - Seamlessly falls back to Static GitHub Pages Mode (./static_catalog.json + ./library/* + ./published_teacher_notes/* + browser email-scoped storage).

const LS_STATIC_SESSION = 'dse_static_session_v1';
const LS_STATIC_USERS = 'dse_static_users_v1';

async function sha256Hex(str) {
  const buf = new TextEncoder().encode(str);
  const hash = await crypto.subtle.digest('SHA-256', buf);
  return Array.from(new Uint8Array(hash)).map(b => b.toString(16).padStart(2, '0')).join('');
}

function normEmail(email) {
  return String(email || '').trim().toLowerCase();
}

function safeJsonParse(str, fallback) {
  try { return str ? JSON.parse(str) : fallback; } catch { return fallback; }
}

function defaultState() {
  return { lastOpenedDocId: null, recentDocs: [], progress: {}, preferences: { theme: 'paper', viewMode: 'single', langPref: 'EN' } };
}

function defaultStudy() {
  return { xp: 0, streak: 0, bestStreak: 0, quizzesSolved: 0, quizzesAttempted: 0, cardRatings: {}, customCards: [], teacherCards: [] };
}

function defaultAnno(docId) {
  return { docId, version: 1, updatedAt: null, bookmarks: [], pages: {}, scratchpads: {} };
}

function summarizeAnnoObj(raw) {
  if (!raw) return null;
  let strokes = 0, highlights = 0, textBoxes = 0, stickyNotes = 0;
  let shapes = 0, stamps = 0, masks = 0, pinnedImages = 0, scratchpads = 0;
  for (const p of Object.values(raw.pages || {})) {
    strokes += (p.strokes || []).filter(s => s.tool !== 'highlighter').length;
    highlights += (p.strokes || []).filter(s => s.tool === 'highlighter').length + (p.textHighlights || []).length;
    textBoxes += (p.textBoxes || []).length;
    stickyNotes += (p.stickyNotes || []).length;
    shapes += (p.shapes || []).length;
    stamps += (p.stamps || []).length;
    masks += (p.masks || []).length;
    pinnedImages += (p.pinnedImages || []).length;
  }
  for (const pad of Object.values(raw.scratchpads || {})) {
    if ((pad.strokes || []).length > 0 || (pad.notes || '').trim()) scratchpads++;
  }
  const bookmarks = (raw.bookmarks || []).length;
  const totalMarks = strokes + highlights + textBoxes + stickyNotes + shapes + stamps + masks + pinnedImages + scratchpads;
  if (totalMarks === 0 && bookmarks === 0) return null;
  return { totalMarks, strokes, highlights, textBoxes, stickyNotes, shapes, stamps, masks, pinnedImages, bookmarks, scratchpads, updatedAt: raw.updatedAt || 0 };
}

class StudioBackend {
  constructor() {
    this.mode = 'server'; // 'server' | 'static'
    this.staticCatalogRaw = null;
  }

  isStatic() {
    return this.mode === 'static';
  }

  getDocUrl(doc) {
    if (this.mode === 'static') {
      return `./library/${doc.staticRelPath.split('/').map(encodeURIComponent).join('/')}`;
    }
    return `/api/file/${encodeURIComponent(doc.id)}`;
  }

  getStaticScopePrefix(user) {
    if (!user) return null;
    if (user.role === 'teacher') return 'dse_static_teacher';
    return `dse_static_student_${normEmail(user.email)}`;
  }

  getStaticSession() {
    return safeJsonParse(localStorage.getItem(LS_STATIC_SESSION), null);
  }

  async fetchCatalog(refresh = false) {
    // Try live Node server API first unless already known static
    if (this.mode === 'server') {
      try {
        const res = await fetch(refresh ? '/api/catalog?refresh=1' : '/api/catalog');
        const ct = res.headers.get('content-type') || '';
        if (res.ok && ct.includes('application/json')) {
          return await res.json();
        }
      } catch {}
    }

    // Fallback to Static GitHub Pages Mode
    this.mode = 'static';
    if (!this.staticCatalogRaw || refresh) {
      const r = await fetch('./static_catalog.json');
      if (!r.ok) throw new Error('Could not connect to server or load static_catalog.json');
      this.staticCatalogRaw = await r.json();
    }

    const user = this.getStaticSession();
    const prefix = this.getStaticScopePrefix(user);
    const state = prefix ? safeJsonParse(localStorage.getItem(`${prefix}__state`), defaultState()) : defaultState();
    const study = prefix ? safeJsonParse(localStorage.getItem(`${prefix}__study`), defaultStudy()) : defaultStudy();

    // Build personal annotation summaries from localStorage
    const personalSummaries = {};
    if (prefix) {
      const annoPrefix = `${prefix}__anno__`;
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith(annoPrefix)) {
          const docId = k.slice(annoPrefix.length);
          const sum = summarizeAnnoObj(safeJsonParse(localStorage.getItem(k), null));
          if (sum) personalSummaries[docId] = sum;
        }
      }
    }

    const teacherSummaries = { ...(this.staticCatalogRaw.teacherSummaries || {}) };
    if (user?.role === 'teacher') {
      Object.assign(teacherSummaries, personalSummaries);
    }

    return {
      generatedAt: this.staticCatalogRaw.generatedAt,
      isStaticMode: true,
      user,
      shelves: this.staticCatalogRaw.shelves,
      stats: this.staticCatalogRaw.stats,
      exports: [],
      state,
      study: {
        ...study,
        teacherCards: user?.role === 'teacher' ? [] : (this.staticCatalogRaw.teacherCards || []),
      },
      teacherSummaries,
      annotationSummaries: user?.role === 'teacher' ? teacherSummaries : personalSummaries,
    };
  }

  async login({ email, password, name, roleHint }) {
    if (this.mode === 'server') {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, name, roleHint }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Login failed');
      return json;
    }

    // Static GitHub Pages Email Login
    const norm = normEmail(email);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(norm)) throw new Error('Please enter a valid email address.');
    if (!password || password.length < 4) throw new Error('Password / PIN must be at least 4 characters.');

    const teacherInfo = this.staticCatalogRaw?.staticTeacherAuth;
    if (roleHint === 'teacher') {
      if (!teacherInfo || norm !== normEmail(teacherInfo.email)) {
        throw new Error('This email is not registered as a Teacher account.');
      }
      const hashed = await sha256Hex(`${teacherInfo.salt}:${password}`);
      if (hashed !== teacherInfo.hash) throw new Error('Incorrect teacher password.');
      const user = { email: norm, name: teacherInfo.name || 'Teacher', role: 'teacher' };
      localStorage.setItem(LS_STATIC_SESSION, JSON.stringify(user));
      return { ok: true, user };
    }

    // Student email login (browser-persisted per email)
    if (teacherInfo && norm === normEmail(teacherInfo.email)) {
      throw new Error('This email belongs to a Teacher account. Switch to Teacher Login.');
    }
    const users = safeJsonParse(localStorage.getItem(LS_STATIC_USERS), {});
    const existing = users[norm];
    if (existing) {
      const h = await sha256Hex(`${existing.salt}:${password}`);
      if (h !== existing.hash) throw new Error('Incorrect PIN / password for this student email.');
      if (name && name.trim()) existing.name = name.trim().slice(0, 60);
      users[norm] = existing;
      localStorage.setItem(LS_STATIC_USERS, JSON.stringify(users));
      const user = { email: norm, name: existing.name, role: 'student' };
      localStorage.setItem(LS_STATIC_SESSION, JSON.stringify(user));
      return { ok: true, user };
    }

    const salt = Math.random().toString(36).slice(2) + Date.now().toString(36);
    const hash = await sha256Hex(`${salt}:${password}`);
    const displayName = (name || norm.split('@')[0]).trim().slice(0, 60);
    users[norm] = { email: norm, name: displayName, salt, hash };
    localStorage.setItem(LS_STATIC_USERS, JSON.stringify(users));
    const user = { email: norm, name: displayName, role: 'student' };
    localStorage.setItem(LS_STATIC_SESSION, JSON.stringify(user));
    return { ok: true, isNewStudent: true, user };
  }

  async logout() {
    if (this.mode === 'server') {
      await fetch('/api/auth/logout', { method: 'POST' });
    } else {
      localStorage.removeItem(LS_STATIC_SESSION);
    }
  }

  async changePassword(oldPassword, newPassword) {
    if (this.mode === 'server') {
      const res = await fetch('/api/auth/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ oldPassword, newPassword }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to update password');
      return json;
    }
    throw new Error('Password changes for static GitHub Pages are managed in local studio before publishing.');
  }

  async loadAnnotations(docId, inspectStudent = null) {
    if (this.mode === 'server') {
      const qs = inspectStudent ? `?inspectStudent=${encodeURIComponent(inspectStudent)}` : '';
      const res = await fetch(`/api/annotations/${encodeURIComponent(docId)}${qs}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    }

    // Static mode: fetch published Teacher Master Notes JSON (if any) + local personal layer
    let publishedTeacher = defaultAnno(docId);
    if (this.staticCatalogRaw?.publishedTeacherDocs?.includes(docId)) {
      try {
        const r = await fetch(`./published_teacher_notes/${encodeURIComponent(docId)}.json`);
        if (r.ok) publishedTeacher = await r.json();
      } catch {}
    }

    const user = this.getStaticSession();
    if (!user) {
      return { mode: 'guest', teacherData: publishedTeacher, personalData: null };
    }
    if (user.role === 'teacher') {
      const localOverride = safeJsonParse(localStorage.getItem(`dse_static_teacher__anno__${docId}`), null);
      return { mode: 'teacher', teacherData: localOverride || publishedTeacher, personalData: null };
    }
    const prefix = this.getStaticScopePrefix(user);
    const personal = safeJsonParse(localStorage.getItem(`${prefix}__anno__${docId}`), defaultAnno(docId));
    return { mode: 'student', teacherData: publishedTeacher, personalData: personal };
  }

  async saveAnnotations(docId, payload) {
    if (this.mode === 'server') {
      const res = await fetch(`/api/annotations/${encodeURIComponent(docId)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || `HTTP ${res.status}`);
      return json;
    }

    const user = this.getStaticSession();
    if (!user) throw new Error('Sign in with your Student Email or Teacher account to save marks.');
    const prefix = this.getStaticScopePrefix(user);
    const saved = { ...payload, docId, updatedAt: Date.now() };
    localStorage.setItem(`${prefix}__anno__${docId}`, JSON.stringify(saved));
    return { ok: true, layer: user.role, updatedAt: saved.updatedAt, summary: summarizeAnnoObj(saved) };
  }

  async patchState(patch) {
    if (this.mode === 'server') {
      const res = await fetch('/api/state', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      if (!res.ok) return null;
      return (await res.json()).state;
    }
    const user = this.getStaticSession();
    if (!user) return null;
    const prefix = this.getStaticScopePrefix(user);
    const cur = safeJsonParse(localStorage.getItem(`${prefix}__state`), defaultState());
    const next = {
      ...cur,
      ...patch,
      progress: { ...(cur.progress || {}), ...(patch.progress || {}) },
      preferences: { ...(cur.preferences || {}), ...(patch.preferences || {}) },
    };
    localStorage.setItem(`${prefix}__state`, JSON.stringify(next));
    return next;
  }

  async patchStudy(patch) {
    if (this.mode === 'server') {
      const res = await fetch('/api/study', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      if (!res.ok) return null;
      return (await res.json()).study;
    }
    const user = this.getStaticSession();
    if (!user) return null;
    const prefix = this.getStaticScopePrefix(user);
    const cur = safeJsonParse(localStorage.getItem(`${prefix}__study`), defaultStudy());
    const next = {
      ...cur,
      ...patch,
      cardRatings: { ...(cur.cardRatings || {}), ...(patch.cardRatings || {}) },
      customCards: Array.isArray(patch.customCards) ? patch.customCards : (cur.customCards || []),
    };
    localStorage.setItem(`${prefix}__study`, JSON.stringify(next));
    return {
      ...next,
      teacherCards: user.role === 'teacher' ? [] : (this.staticCatalogRaw?.teacherCards || []),
    };
  }

  async fetchBackup() {
    if (this.mode === 'server') {
      const res = await fetch('/api/backup');
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Backup failed');
      return json;
    }
    const user = this.getStaticSession();
    if (!user) throw new Error('Sign in first to download your backup.');
    const prefix = this.getStaticScopePrefix(user);
    const annotations = {};
    const annoPrefix = `${prefix}__anno__`;
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(annoPrefix)) {
        annotations[k.slice(annoPrefix.length)] = safeJsonParse(localStorage.getItem(k), null);
      }
    }
    return {
      exportedAt: new Date().toISOString(),
      app: 'DSE_Math_EBook_Studio',
      role: user.role,
      email: user.email,
      version: 2,
      state: safeJsonParse(localStorage.getItem(`${prefix}__state`), defaultState()),
      study: safeJsonParse(localStorage.getItem(`${prefix}__study`), defaultStudy()),
      annotations,
    };
  }

  async restoreBackup(bundle) {
    if (this.mode === 'server') {
      const res = await fetch('/api/backup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(bundle),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Restore failed');
      return json;
    }
    const user = this.getStaticSession();
    if (!user) throw new Error('Sign in first to restore your backup.');
    const prefix = this.getStaticScopePrefix(user);
    if (bundle.state) localStorage.setItem(`${prefix}__state`, JSON.stringify(bundle.state));
    if (bundle.study) localStorage.setItem(`${prefix}__study`, JSON.stringify(bundle.study));
    let count = 0;
    for (const [docId, data] of Object.entries(bundle.annotations || {})) {
      localStorage.setItem(`${prefix}__anno__${docId}`, JSON.stringify(data));
      count++;
    }
    return { ok: true, restoredDocs: count };
  }
}

export const backend = new StudioBackend();
