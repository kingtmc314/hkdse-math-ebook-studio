// Cross-Device Cloud Sync Backend (Supabase Cloud + Local/Static PDF Hybrid)
// - PDF files load automatically from Local Node Server (/api/file/:id) when on localhost,
//   or from GitHub Pages static bundle (./library/...) when online, with ?v=<mtime> cache-busting.
// - Auth (Teacher & Student Email Login), Layered Annotations, Reading Progress, Flashcards,
//   XP/Streak, Classroom Policies, and Admin Centre ALL sync across devices via Supabase RPCs!

const SUPABASE_URL = 'https://mwhppdxrfekyazcliqcc.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_4JXFB4YEaXuDWAQDfaDTJw_HLaTysBX';
const LS_CLOUD_TOKEN = 'dse_cloud_token_v1';

const DEFAULT_SETTINGS = {
  allowedStudentDomains: [],
  allowGuestViewing: true,
  allowSelfRegistration: true,
  announcement: '',
  hideSolutionsForStudents: false,
  hiddenChapters: [],
};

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
  return {
    totalMarks, strokes, highlights, textBoxes, stickyNotes, shapes, stamps, masks, pinnedImages, bookmarks, scratchpads,
    updatedAt: raw.updatedAt || Date.now(),
  };
}

class StudioBackend {
  constructor() {
    this.fileHost = 'server'; // 'server' (localhost) | 'static' (GitHub Pages)
    this.cloudReady = true;
    this.staticCatalogRaw = null;
  }

  isStatic() {
    return this.fileHost === 'static';
  }

  isCloudSynced() {
    return this.cloudReady;
  }

  getToken() {
    try { return localStorage.getItem(LS_CLOUD_TOKEN) || null; } catch { return null; }
  }

  setToken(token) {
    try {
      if (token) localStorage.setItem(LS_CLOUD_TOKEN, token);
      else localStorage.removeItem(LS_CLOUD_TOKEN);
    } catch {}
  }

  async rpc(fnName, params = {}) {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${fnName}`, {
      method: 'POST',
      headers: {
        apikey: SUPABASE_PUBLISHABLE_KEY,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(params),
    });
    if (!res.ok) {
      const txt = await res.text().catch(() => '');
      throw new Error(`Cloud RPC ${fnName} failed (${res.status}): ${txt.slice(0, 120)}`);
    }
    return await res.json();
  }

  getDocUrl(doc) {
    const ver = doc.mtime ? `?v=${Math.round(doc.mtime)}` : '';
    if (doc.rootKey === 'kings') {
      const prefix = this.fileHost === 'static' ? './kings/' : '/kings/';
      const encoded = doc.relPath.split('/').map(encodeURIComponent).join('/');
      return `${prefix}${encoded}${ver}`;
    }
    if (this.fileHost === 'static') {
      return `./library/${doc.staticRelPath.split('/').map(encodeURIComponent).join('/')}${ver}`;
    }
    return `/api/file/${encodeURIComponent(doc.id)}${ver}`;
  }

  getKingsUrl(relPath = 'index.html') {
    const prefix = this.fileHost === 'static' ? './kings/' : '/kings/';
    return `${prefix}${relPath.split('/').map(encodeURIComponent).join('/')}`;
  }

  async loadFileCatalog(refresh = false) {
    if (this.fileHost === 'server') {
      try {
        const res = await fetch(refresh ? '/api/catalog?refresh=1' : '/api/catalog', { cache: 'no-store' });
        const ct = res.headers.get('content-type') || '';
        if (res.ok && ct.includes('application/json')) {
          return await res.json();
        }
      } catch {}
    }

    this.fileHost = 'static';
    if (!this.staticCatalogRaw || refresh) {
      const r = await fetch(`./static_catalog.json?t=${Date.now()}`, { cache: 'no-store' });
      if (!r.ok) throw new Error('Could not load static_catalog.json');
      this.staticCatalogRaw = await r.json();
    }
    return {
      generatedAt: this.staticCatalogRaw.generatedAt,
      shelves: this.staticCatalogRaw.shelves,
      stats: this.staticCatalogRaw.stats,
      exports: [],
    };
  }

  async fetchCatalog(refresh = false) {
    const fileCat = await this.loadFileCatalog(refresh);

    try {
      const boot = await this.rpc('ebook_get_bootstrap', { p_token: this.getToken() });
      this.cloudReady = true;
      if (!boot.user && this.getToken()) {
        this.setToken(null);
      }
      return {
        generatedAt: fileCat.generatedAt,
        isStaticMode: this.fileHost === 'static',
        isCloudSynced: true,
        shelves: fileCat.shelves,
        stats: fileCat.stats,
        exports: fileCat.exports || [],
        user: boot.user || null,
        state: boot.state,
        study: boot.study,
        teacherSummaries: boot.teacherSummaries || {},
        annotationSummaries: boot.annotationSummaries || {},
        settings: { ...DEFAULT_SETTINGS, ...(boot.settings || {}) },
      };
    } catch (err) {
      console.warn('Supabase cloud unreachable, falling back to local cache:', err.message);
      this.cloudReady = false;
      return {
        generatedAt: fileCat.generatedAt,
        isStaticMode: this.fileHost === 'static',
        isCloudSynced: false,
        shelves: fileCat.shelves,
        stats: fileCat.stats,
        exports: fileCat.exports || [],
        user: fileCat.user || null,
        state: fileCat.state || { lastOpenedDocId: null, recentDocs: [], progress: {}, preferences: { theme: 'paper' } },
        study: fileCat.study || { xp: 0, streak: 0, cardRatings: {}, customCards: [], teacherCards: [] },
        teacherSummaries: fileCat.teacherSummaries || {},
        annotationSummaries: fileCat.annotationSummaries || {},
        settings: { ...DEFAULT_SETTINGS },
      };
    }
  }

  async login({ email, password, name, roleHint }) {
    const res = await this.rpc('ebook_login', {
      p_email: email,
      p_password: password,
      p_name: name || '',
      p_role_hint: roleHint || 'student',
    });
    if (!res.ok) throw new Error(res.error || 'Login failed');
    this.setToken(res.token);
    this.cloudReady = true;
    return res;
  }

  async logout() {
    const tok = this.getToken();
    this.setToken(null);
    if (tok) {
      try { await this.rpc('ebook_logout', { p_token: tok }); } catch {}
    }
  }

  async changePassword(oldPassword, newPassword) {
    const res = await this.rpc('ebook_change_password', {
      p_token: this.getToken(),
      p_old_pw: oldPassword,
      p_new_pw: newPassword,
    });
    if (!res.ok) throw new Error(res.error || 'Failed to update password');
    return res;
  }

  async loadAnnotations(docId, inspectStudent = null) {
    const res = await this.rpc('ebook_get_annotations', {
      p_token: this.getToken(),
      p_doc_id: docId,
      p_inspect_student: inspectStudent || null,
    });
    return res;
  }

  async saveAnnotations(docId, payload) {
    const summary = summarizeAnnoObj(payload);
    const res = await this.rpc('ebook_save_annotations', {
      p_token: this.getToken(),
      p_doc_id: docId,
      p_payload: payload,
      p_summary: summary,
    });
    if (!res.ok) throw new Error(res.error || 'Cloud save failed');
    return res;
  }

  async patchState(patch) {
    const tok = this.getToken();
    if (!tok) return null;
    const res = await this.rpc('ebook_save_user_data', {
      p_token: tok,
      p_state_patch: patch,
      p_study_patch: null,
    });
    return res.ok ? res.state : null;
  }

  async patchStudy(patch) {
    const tok = this.getToken();
    if (!tok) return null;
    const res = await this.rpc('ebook_save_user_data', {
      p_token: tok,
      p_state_patch: null,
      p_study_patch: patch,
    });
    return res.ok ? res.study : null;
  }

  async fetchClassroomAdmin() {
    const res = await this.rpc('ebook_admin_classroom', { p_token: this.getToken() });
    if (!res.ok) throw new Error(res.error || 'Teacher / Admin authorization required');
    return res;
  }

  async updateClassroomSettings(domains) {
    return this.updateAdminPolicy({ allowedStudentDomains: domains });
  }

  async updateAdminPolicy(patch) {
    const res = await this.rpc('ebook_admin_update_policy', {
      p_token: this.getToken(),
      p_patch: patch,
    });
    if (!res.ok) throw new Error(res.error || 'Failed to update admin policy');
    return res;
  }

  async runAdminAction(action, target = null, extra = {}) {
    const res = await this.rpc('ebook_admin_action', {
      p_token: this.getToken(),
      p_action: action,
      p_target: target,
      p_extra: extra,
    });
    if (!res.ok) throw new Error(res.error || 'Admin action failed');
    return res;
  }

  async addCoTeacher({ email, name, password }) {
    const res = await this.rpc('ebook_admin_add_teacher', {
      p_token: this.getToken(),
      p_email: email,
      p_name: name || '',
      p_password: password,
    });
    if (!res.ok) throw new Error(res.error || 'Failed to add teacher');
    return res;
  }

  async resetStudentPin(studentEmail, newPin) {
    const res = await this.rpc('ebook_admin_reset_student_pin', {
      p_token: this.getToken(),
      p_student_email: studentEmail,
      p_new_pin: newPin,
    });
    if (!res.ok) throw new Error(res.error || 'Failed to reset PIN');
    return res;
  }

  async fetchBackup() {
    const res = await this.rpc('ebook_get_backup', { p_token: this.getToken() });
    if (!res.ok) throw new Error(res.error || 'Backup failed');
    return res;
  }

  async restoreBackup(bundle) {
    const res = await this.rpc('ebook_restore_backup', {
      p_token: this.getToken(),
      p_bundle: bundle,
    });
    if (!res.ok) throw new Error(res.error || 'Restore failed');
    return res;
  }
}

export const backend = new StudioBackend();
