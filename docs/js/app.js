import { PdfReaderEngine, renderMathInElementSafe } from './reader.js?v=6';
import {
  AnnotationController,
  ScratchpadController,
  PEN_COLORS,
  HL_COLORS,
  STICKY_COLORS,
  STUDY_STAMPS,
} from './annotator.js?v=6';
import { generateAnnotatedPdfBytes } from './exporter.js?v=6';
import { GraphLabController } from './graphlab.js?v=6';
import { MathLabController } from './mathlab.js?v=6';
import { PracticeStudioController, BUILTIN_FLASHCARDS } from './practice.js?v=6';
import { backend } from './backend.js?v=6';
import { AdminCentreController } from './admin.js?v=6';

// ==================== GLOBAL APP STATE ====================
const appState = {
  catalog: null,
  user: null, // null (guest) | { email, name, role: 'teacher'|'student' }
  inspectStudentEmail: null,
  inspectStudentName: null,
  docIndex: new Map(), // docId -> doc
  chapterIndex: new Map(), // chapterId -> chapter
  activeShelf: (() => { try { return localStorage.getItem('dse_active_shelf') || 'm0'; } catch { return 'm0'; } })(),
  activeStrand: 'ALL',
  libFilter: 'all',
  searchQuery: '',

  // Active reader doc
  currentDoc: null,
  currentChapter: null,
  companionDoc: null,
  splitOpen: false,
  dockOpen: false,
  activeDockTab: 'graph',
  focusRulerOn: false,

  // Persistence
  dirty: false,
  saveTimer: null,
  saving: false,

  // Text/Math modal editing context
  mathEditCtx: null,

  // Timer
  timerSeconds: 25 * 60,
  timerInitial: 25 * 60,
  timerInterval: null,
};

const THEMES = ['paper', 'sepia', 'dark'];
const THEME_NAMES = { paper: 'Paper', sepia: 'Sepia', dark: 'Dark' };
const MASTERY_CYCLE = ['not_started', 'studying', 'mastered'];
const MASTERY_LABELS = {
  not_started: 'Not Started',
  studying: 'Studying 學習中',
  mastered: '✓ Mastered 已掌握',
};

// ==================== DOM REFS ====================
const elLibraryView = document.getElementById('library-view');
const elAdminView = document.getElementById('admin-view');
const elHtmlView = document.getElementById('html-view');
const elHtmlFrame = document.getElementById('html-reader-frame');
const elHtmlChPill = document.getElementById('html-ch-pill');
const elHtmlTitle = document.getElementById('html-doc-title');
const elHtmlEditionPills = document.getElementById('html-edition-pills');
const elReaderView = document.getElementById('reader-view');
const elAnnouncementBanner = document.getElementById('announcement-banner');
const elGuestGate = document.getElementById('guest-gate-section');
const elLibContentBody = document.getElementById('lib-content-body');
const elInspectBanner = document.getElementById('inspect-banner');
const elShelfTabs = document.getElementById('shelf-tabs');
const elStrandBar = document.getElementById('strand-bar');
const elBookshelfGrid = document.getElementById('bookshelf-grid');
const elExportsPanel = document.getElementById('exports-panel');
const elContinueSection = document.getElementById('continue-section');
const elRoadmapSection = document.getElementById('roadmap-section');
const elKingsHeroBar = document.getElementById('kings-hero-bar');
const elLibSearch = document.getElementById('lib-search-input');

const elReaderSidebar = document.getElementById('reader-sidebar');
const elReaderTitle = document.getElementById('reader-doc-title');
const elReaderChPill = document.getElementById('reader-chapter-pill');
const elEditionSelect = document.getElementById('edition-select');
const elEditionPills = document.getElementById('edition-pills');
const elPageInput = document.getElementById('input-page-num');
const elPageTotal = document.getElementById('span-page-total');
const elZoomReadout = document.getElementById('btn-zoom-fit');
const elSaveStatus = document.getElementById('save-status-badge');
const elBookmarkBtn = document.getElementById('btn-bookmark-page');
const elMasteryBtn = document.getElementById('btn-mastery');
const elToolOptions = document.getElementById('tool-options');
const elTextHlPopover = document.getElementById('text-hl-popover');

const elSplitBtn = document.getElementById('btn-split-solutions');
const elSplitResizer = document.getElementById('split-resizer');
const elCompanionPane = document.getElementById('companion-pane');
const elCompanionSelect = document.getElementById('companion-doc-select');
const elCompPageInfo = document.getElementById('comp-page-info');
const elInteractiveDock = document.getElementById('interactive-dock');
const elInteractiveDockBtn = document.getElementById('btn-interactive-dock');
const elFocusRulerOverlay = document.getElementById('focus-ruler-overlay');
const elFocusRulerBtn = document.getElementById('btn-focus-ruler');
const elSpPageLabel = document.getElementById('sp-page-label');

// ==================== TOAST HELPER ====================
function showToast(msg, type = 'info') {
  const container = document.getElementById('toast-container');
  const t = document.createElement('div');
  t.className = `toast ${type}`;
  t.textContent = msg;
  container.appendChild(t);
  setTimeout(() => {
    t.style.opacity = '0';
    t.style.transition = 'opacity 0.25s';
    setTimeout(() => t.remove(), 260);
  }, 3000);
}

function formatBytes(bytes) {
  if (!bytes) return '';
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

// ==================== ENGINES ====================
const annotator = new AnnotationController({
  onDirty: () => scheduleAutoSave(),
  onRequestMathEditor: ctx => {
    if (!requireSignedIn('add math/text notes')) return;
    openMathEditorModal(ctx);
  },
  onIndexChanged: () => renderNotesIndexSidebar(),
  onRequireLogin: () => requireSignedIn('mark up notes on your personal view'),
});

function requireSignedIn(actionText = 'mark and save notes') {
  if (appState.inspectStudentEmail) {
    showToast(`Inspecting ${appState.inspectStudentEmail} (Read-Only). Exit inspect mode to edit.`, 'info');
    return false;
  }
  if (!appState.user) {
    showToast(`Please sign in with your Student Email or Teacher account to ${actionText}.`, 'info');
    openAuthModal('student');
    return false;
  }
  return true;
}

const scratchpad = new ScratchpadController({
  canvasEl: document.getElementById('scratchpad-canvas'),
  notesEl: document.getElementById('sp-text-notes'),
  previewEl: document.getElementById('sp-math-preview'),
  bgSelectEl: document.getElementById('sp-bg-select'),
  onChange: () => {
    if (appState.user && !appState.inspectStudentEmail) scheduleAutoSave();
  },
});

const graphLab = new GraphLabController({
  rootEl: document.getElementById('dock-pane-graph'),
  onPinSnapshot: ({ dataUrl, caption }) => {
    if (!appState.currentDoc) return;
    if (!requireSignedIn('pin graphs onto notes')) return;
    annotator.addPinnedImage(mainReader.currentPage, { dataUrl, caption });
    showToast(`Pinned live graph snapshot onto Page ${mainReader.currentPage}!`, 'success');
  },
});

const mathLab = new MathLabController({
  rootEl: document.getElementById('dock-pane-math'),
  onInsertNote: text => {
    if (!appState.currentDoc) return;
    if (!requireSignedIn('insert math notes')) return;
    annotator.addOrUpdateTextBox(mainReader.currentPage, {
      x: 0.08,
      y: 0.52,
      text,
      color: '#17324F',
      fontSize: 15,
      hasBg: true,
    });
    showToast(`Inserted Math Note onto Page ${mainReader.currentPage}!`, 'success');
  },
  onPlotInGraph: (f1, f2, params) => {
    openInteractiveDock('graph');
    graphLab.plotCustom(f1, f2, params);
    showToast('Plotted in Graph Lab!', 'success');
  },
});

const practiceStudio = new PracticeStudioController({
  rootEl: document.getElementById('dock-pane-practice'),
  getStudyData: () => appState.catalog?.study || { xp: 0, streak: 0, bestStreak: 0, quizzesSolved: 0, cardRatings: {}, customCards: [], teacherCards: [] },
  onSaveStudy: patch => saveStudyStudio(patch),
  getActiveChapter: () => appState.currentChapter,
});

const adminCentre = new AdminCentreController({
  rootEl: elAdminView,
  backend,
  getCatalog: () => appState.catalog,
  getDocById: id => appState.docIndex.get(id),
  onSettingsUpdated: nextSettings => {
    if (appState.catalog) {
      appState.catalog.settings = { ...(appState.catalog.settings || {}), ...nextSettings };
    }
    renderAnnouncementBanner();
  },
  onOpenDoc: docId => {
    appState.inspectStudentEmail = null;
    appState.inspectStudentName = null;
    elAdminView.classList.add('hidden');
    openDocument(docId);
  },
  onInspectStudentDoc: (email, name, docId) => {
    appState.inspectStudentEmail = email;
    appState.inspectStudentName = name || email;
    elAdminView.classList.add('hidden');
    openDocument(docId);
  },
  onClose: () => {
    elAdminView.classList.add('hidden');
    elHtmlView.classList.add('hidden');
    elReaderView.classList.add('hidden');
    elLibraryView.classList.remove('hidden');
    renderLibrary();
  },
  showToast,
});

// ==================== ADMIN POLICY & VISIBILITY HELPERS ====================
function getSettings() {
  return appState.catalog?.settings || {
    allowedStudentDomains: [],
    allowGuestViewing: true,
    allowSelfRegistration: true,
    announcement: '',
    hideSolutionsForStudents: false,
    hiddenChapters: [],
  };
}

function isTeacherRole() {
  return appState.user?.role === 'teacher';
}

function isSolutionDoc(doc) {
  return Boolean(doc && ['solutions', 'solutions_zh', 'answers'].includes(doc.role));
}

function isChapterHiddenForCurrentUser(ch) {
  if (!ch || isTeacherRole()) return false;
  return (getSettings().hiddenChapters || []).includes(ch.chapterId);
}

function getVisibleDocsForChapter(ch) {
  if (!ch) return [];
  if (!isTeacherRole() && getSettings().hideSolutionsForStudents) {
    return ch.docs.filter(d => !isSolutionDoc(d));
  }
  return ch.docs;
}

function renderAnnouncementBanner() {
  if (!elAnnouncementBanner) return;
  const text = (getSettings().announcement || '').trim();
  if (!text) {
    elAnnouncementBanner.classList.add('hidden');
    elAnnouncementBanner.innerHTML = '';
    return;
  }
  try {
    if (!isTeacherRole() && sessionStorage.getItem('dse_dismissed_ann') === text) {
      elAnnouncementBanner.classList.add('hidden');
      return;
    }
  } catch {}
  elAnnouncementBanner.classList.remove('hidden');
  elAnnouncementBanner.innerHTML = `
    <div class="ann-content">
      <span class="ann-badge">📢 NOTICE</span>
      <span class="ann-text"></span>
    </div>
    <div class="ann-actions">
      ${isTeacherRole() ? '<button class="btn btn-ghost btn-xs" id="btn-ann-edit">Edit in Admin</button>' : ''}
      <button class="icon-btn" id="btn-ann-dismiss" title="Dismiss Notice">✕</button>
    </div>
  `;
  elAnnouncementBanner.querySelector('.ann-text').textContent = text;
  elAnnouncementBanner.querySelector('#btn-ann-edit')?.addEventListener('click', () => openAdminCentre('overview'));
  elAnnouncementBanner.querySelector('#btn-ann-dismiss').onclick = () => {
    try { sessionStorage.setItem('dse_dismissed_ann', text); } catch {}
    elAnnouncementBanner.classList.add('hidden');
  };
}

function updateInspectBanner() {
  if (!elInspectBanner) return;
  const active = Boolean(appState.inspectStudentEmail);
  elInspectBanner.classList.toggle('hidden', !active);
  if (active) {
    document.getElementById('inspect-banner-text').textContent =
      `👁 Inspecting Student Notes (Read-Only): ${appState.inspectStudentName || appState.inspectStudentEmail} (${appState.inspectStudentEmail})`;
  }
}

async function openAdminCentre(tab = 'overview') {
  if (!isTeacherRole()) {
    showToast('Teacher / Admin authorization required to open Admin Centre.', 'error');
    openAuthModal('teacher');
    return;
  }
  if (appState.dirty && appState.currentDoc) await saveCurrentAnnotations(true);
  if (appState.splitOpen) closeSplitCompanion();
  elLibraryView.classList.add('hidden');
  elHtmlView.classList.add('hidden');
  elReaderView.classList.add('hidden');
  await adminCentre.open(tab);
}

async function saveStudyStudio(patch) {
  if (!appState.catalog) return;
  if (!appState.user) {
    showToast('Sign in with your Student Email or Teacher account to save XP & custom cards!', 'info');
    openAuthModal('student');
    return;
  }
  const cur = appState.catalog.study || { xp: 0, streak: 0, bestStreak: 0, quizzesSolved: 0, cardRatings: {}, customCards: [], teacherCards: [] };
  appState.catalog.study = {
    ...cur,
    ...patch,
    cardRatings: { ...(cur.cardRatings || {}), ...(patch.cardRatings || {}) },
    customCards: Array.isArray(patch.customCards) ? patch.customCards : (cur.customCards || []),
  };
  try {
    const saved = await backend.patchStudy(patch);
    if (saved) appState.catalog.study = saved;
  } catch (err) {
    console.warn('Study save warning:', err);
  }
}

function openInteractiveDock(tab = null) {
  if (tab) appState.activeDockTab = tab;
  appState.dockOpen = true;
  elInteractiveDock.classList.remove('hidden');
  elInteractiveDockBtn.classList.add('active');
  switchDockTab(appState.activeDockTab);
}

function closeInteractiveDock() {
  appState.dockOpen = false;
  elInteractiveDock.classList.add('hidden');
  elInteractiveDockBtn.classList.remove('active');
}

function switchDockTab(tab) {
  appState.activeDockTab = tab;
  document.querySelectorAll('.dock-tab').forEach(b => b.classList.toggle('active', b.dataset.dockTab === tab));
  document.querySelectorAll('.dock-pane').forEach(p => p.classList.toggle('active', p.id === `dock-pane-${tab}`));
  if (tab === 'graph') {
    setTimeout(() => graphLab.resize(), 30);
  } else if (tab === 'math') {
    if (mathLab.activeTab === 'vector') setTimeout(() => mathLab.renderVector3D(), 30);
  } else if (tab === 'practice') {
    practiceStudio.refresh();
  } else if (tab === 'scratchpad') {
    elSpPageLabel.textContent = `Page ${mainReader.currentPage}`;
    setTimeout(() => scratchpad.load(annotator.getDocData(), mainReader.currentPage), 30);
  }
}

const updateReadingProgressBar = (page, total) => {
  const fill = document.getElementById('reader-progress-fill');
  if (!fill || !total) return;
  fill.style.width = `${Math.min(100, Math.max(0, (page / total) * 100))}%`;
};

const mainReader = new PdfReaderEngine({
  viewportEl: document.getElementById('pdf-viewport'),
  containerEl: document.getElementById('pages-container'),
  onLoaded: ({ numPages, currentPage, scale }) => {
    elPageTotal.textContent = String(numPages);
    elPageInput.value = String(currentPage);
    elPageInput.max = String(numPages);
    elZoomReadout.textContent = `${Math.round(scale * 100)}%`;
    updateReadingProgressBar(currentPage, numPages);
    const mbPage = document.getElementById('mb-page-text');
    if (mbPage) mbPage.textContent = `${currentPage} / ${numPages}`;
    updateBookmarkButton();
    updateFloatTurnButtons();
    buildThumbnailsSidebar();
    renderNotesIndexSidebar();
    saveReadingProgress(appState.currentDoc.id, currentPage, numPages);
    if (appState.dockOpen && appState.activeDockTab === 'scratchpad') {
      elSpPageLabel.textContent = `Page ${currentPage}`;
      scratchpad.load(annotator.getDocData(), currentPage);
    }
  },
  onPageChange: pageNum => {
    elPageInput.value = String(pageNum);
    updateReadingProgressBar(pageNum, mainReader.numPages);
    const mbPage = document.getElementById('mb-page-text');
    if (mbPage) mbPage.textContent = `${pageNum} / ${mainReader.numPages}`;
    updateBookmarkButton();
    highlightActiveThumb(pageNum);
    if (appState.currentDoc) {
      saveReadingProgress(appState.currentDoc.id, pageNum, mainReader.numPages);
    }
    if (appState.dockOpen && appState.activeDockTab === 'scratchpad') {
      elSpPageLabel.textContent = `Page ${pageNum}`;
      scratchpad.load(annotator.getDocData(), pageNum);
    }
  },
  onPageRendered: info => {
    annotator.attachToPage(info);
    elZoomReadout.textContent = `${Math.round(mainReader.scale * 100)}%`;
  },
});

const companionReader = new PdfReaderEngine({
  viewportEl: document.getElementById('companion-viewport'),
  containerEl: document.getElementById('companion-pages'),
  onLoaded: ({ numPages, currentPage }) => {
    elCompPageInfo.textContent = `${currentPage} / ${numPages}`;
  },
  onPageChange: pageNum => {
    elCompPageInfo.textContent = `${pageNum} / ${companionReader.numPages}`;
  },
});
companionReader.viewMode = 'scroll';

// ==================== THEME MANAGEMENT ====================
function applyTheme(theme) {
  const valid = THEMES.includes(theme) ? theme : 'paper';
  document.documentElement.setAttribute('data-theme', valid);
  const lbl = document.getElementById('theme-label-lib');
  if (lbl) lbl.textContent = THEME_NAMES[valid];
  localStorage.setItem('dse_ebook_theme', valid);
}

function cycleTheme() {
  const cur = document.documentElement.getAttribute('data-theme') || 'paper';
  const next = THEMES[(THEMES.indexOf(cur) + 1) % THEMES.length];
  applyTheme(next);
  patchLibraryState({ preferences: { ...(appState.catalog?.state?.preferences || {}), theme: next } });
}

// ==================== API & PERSISTENCE ====================
async function fetchCatalog(refresh = false) {
  const data = await backend.fetchCatalog(refresh);
  appState.catalog = data;
  appState.user = data.user || null;
  appState.docIndex.clear();
  appState.chapterIndex.clear();

  for (const shelf of data.shelves) {
    for (const ch of shelf.chapters) {
      appState.chapterIndex.set(ch.chapterId, ch);
      for (const doc of ch.docs) {
        appState.docIndex.set(doc.id, doc);
      }
    }
  }
  const savedTheme = data.state?.preferences?.theme || localStorage.getItem('dse_ebook_theme') || 'paper';
  applyTheme(savedTheme);
  updateAuthUI();
  return data;
}

async function patchLibraryState(patch) {
  if (!appState.user) return;
  try {
    const saved = await backend.patchState(patch);
    if (saved && appState.catalog) {
      appState.catalog.state = saved;
    }
  } catch (err) {
    console.warn('State save warning:', err);
  }
}

let progressTimer = null;
function saveReadingProgress(docId, page, totalPages) {
  if (!appState.catalog) return;
  const prev = appState.catalog.state.progress?.[docId] || {};
  const nextEntry = {
    ...prev,
    page,
    totalPages: totalPages || prev.totalPages || 1,
    mastery: prev.mastery || (page > 1 ? 'studying' : 'not_started'),
    updatedAt: Date.now(),
  };
  if (!appState.catalog.state.progress) appState.catalog.state.progress = {};
  appState.catalog.state.progress[docId] = nextEntry;
  updateMasteryButton();

  clearTimeout(progressTimer);
  progressTimer = setTimeout(() => {
    patchLibraryState({ progress: { [docId]: nextEntry } });
  }, 600);
}

function setSaveStatus(mode) {
  elSaveStatus.className = `save-status ${mode}`;
  if (mode === 'saved') {
    const t = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    elSaveStatus.textContent = `✓ Saved ${t}`;
  } else if (mode === 'dirty') {
    elSaveStatus.textContent = '● Unsaved';
  } else if (mode === 'saving') {
    elSaveStatus.textContent = '↻ Saving…';
  }
}

function scheduleAutoSave() {
  appState.dirty = true;
  setSaveStatus('dirty');
  clearTimeout(appState.saveTimer);
  appState.saveTimer = setTimeout(() => {
    saveCurrentAnnotations(true);
  }, 850);
}

async function saveCurrentAnnotations(silent = false) {
  if (!appState.currentDoc) return;
  if (!appState.user) {
    if (!silent) requireSignedIn('save your notes');
    return;
  }
  if (appState.inspectStudentEmail) return;
  clearTimeout(appState.saveTimer);
  const docId = appState.currentDoc.id;
  const payload = annotator.getDocData();

  appState.saving = true;
  setSaveStatus('saving');

  try {
    const out = await backend.saveAnnotations(docId, payload);
    appState.dirty = false;
    setSaveStatus('saved');
    if (appState.catalog && out.summary) {
      if (out.summary.totalMarks > 0 || out.summary.bookmarks > 0) {
        appState.catalog.annotationSummaries[docId] = out.summary;
        if (appState.user.role === 'teacher' && appState.catalog.teacherSummaries) {
          appState.catalog.teacherSummaries[docId] = out.summary;
        }
      } else {
        delete appState.catalog.annotationSummaries[docId];
        if (appState.user.role === 'teacher' && appState.catalog.teacherSummaries) {
          delete appState.catalog.teacherSummaries[docId];
        }
      }
    }
    if (!silent) {
      showToast(
        appState.user.role === 'teacher'
          ? 'Teacher Master Notes saved!'
          : `Personal notes saved for ${appState.user.email}!`,
        'success'
      );
    }
  } catch (err) {
    console.error('Save failed:', err);
    setSaveStatus('dirty');
    showToast(`Save failed: ${err.message}`, 'error');
  } finally {
    appState.saving = false;
  }
}

// ==================== ROLE & AUTH UI ====================
function updateAuthUI() {
  const u = appState.user;
  const isTeacher = u?.role === 'teacher';
  const isStudent = u?.role === 'student';

  const setPill = (btnId, lblId) => {
    const btn = document.getElementById(btnId);
    const lbl = document.getElementById(lblId);
    if (!btn || !lbl) return;
    btn.classList.remove('role-teacher', 'role-student');
    const dot = btn.querySelector('.role-dot');
    dot.className = 'role-dot';
    if (isTeacher) {
      btn.classList.add('role-teacher');
      dot.classList.add('teacher');
      lbl.textContent = `👨‍🏫 ${u.name || 'Teacher'}`;
    } else if (isStudent) {
      btn.classList.add('role-student');
      dot.classList.add('student');
      lbl.textContent = `👩‍🎓 ${u.name || u.email.split('@')[0]}`;
    } else {
      dot.classList.add('guest');
      lbl.textContent = 'Sign In';
    }
  };

  setPill('btn-account-lib', 'account-label-lib');
  setPill('btn-account-reader', 'account-label-reader');

  // Cloud Sync Pill status
  const cloudPill = document.getElementById('cloud-sync-pill');
  if (cloudPill) {
    const synced = backend.isCloudSynced();
    cloudPill.textContent = synced ? '☁ Cloud Sync' : '⚠ Local Only';
    cloudPill.classList.toggle('offline', !synced);
  }

  // Teacher-only Admin Centre buttons (works on BOTH Local & GitHub Pages via Supabase Cloud!)
  const admBtn = document.getElementById('btn-admin-centre');
  if (admBtn) admBtn.classList.toggle('hidden', !isTeacher);
  const admReaderBtn = document.getElementById('btn-admin-reader');
  if (admReaderBtn) admReaderBtn.classList.toggle('hidden', !isTeacher);
  const mmsAdmBtn = document.getElementById('mms-admin');
  if (mmsAdmBtn) mmsAdmBtn.classList.toggle('hidden', !isTeacher);

  // Teacher-only disk export & refresh visibility
  const diskExportBtn = document.getElementById('btn-export-save-disk');
  if (diskExportBtn) diskExportBtn.classList.toggle('hidden', !isTeacher || backend.isStatic());

  // Show "Teacher Marks: ON/OFF" toggle whenever viewing as Student/Guest
  const teacherLayerToggle = document.getElementById('btn-toggle-teacher-layer');
  if (teacherLayerToggle) {
    teacherLayerToggle.classList.toggle('hidden', isTeacher && !appState.inspectStudentEmail);
  }
  const mmsT = document.getElementById('mms-teacher-layer');
  if (mmsT) mmsT.classList.toggle('hidden', isTeacher && !appState.inspectStudentEmail);

  // Export modal Teacher Layer checkbox
  const expTRow = document.getElementById('export-teacher-layer-row');
  if (expTRow) expTRow.classList.toggle('hidden', isTeacher && !appState.inspectStudentEmail);
}

let activeAuthRoleTab = 'student';
function openAuthModal(defaultTab = 'student') {
  const modal = document.getElementById('auth-modal');
  const signedBox = document.getElementById('auth-signed-in-box');
  const loginBox = document.getElementById('auth-login-box');
  const errEl = document.getElementById('auth-error');
  errEl.classList.add('hidden');

  if (appState.user) {
    signedBox.classList.remove('hidden');
    loginBox.classList.add('hidden');
    const isT = appState.user.role === 'teacher';
    const roleEl = document.getElementById('auth-cur-role');
    roleEl.textContent = isT ? '👨‍🏫 Teacher · Full Authorization' : '👩‍🎓 Student · Personal Layer';
    roleEl.className = `role-badge-lg${isT ? '' : ' student'}`;
    document.getElementById('auth-cur-name').textContent = appState.user.name || appState.user.email;
    document.getElementById('auth-cur-email').textContent = appState.user.email;
    document.getElementById('auth-perm-summary').innerHTML = isT
      ? '<strong>Teacher Permissions:</strong> Full edit access to Master Notes visible to all students, Classroom Roster &amp; Email Policy, shared PDF publishing, and full backup/restore.'
      : '<strong>Student Permissions:</strong> View all lecture notes and Teacher Master Marks (read-only/protected). All your handwriting, highlights, math notes, sticky notes, flashcards, and XP are saved privately under your email.';
    document.getElementById('auth-pw-section').classList.toggle('hidden', false);
  } else {
    signedBox.classList.add('hidden');
    loginBox.classList.remove('hidden');
    switchAuthRoleTab(defaultTab);
  }
  modal.classList.remove('hidden');
}

function switchAuthRoleTab(role) {
  activeAuthRoleTab = role;
  document.querySelectorAll('.auth-tab').forEach(b => b.classList.toggle('active', b.dataset.authRole === role));
  const isT = role === 'teacher';
  document.getElementById('auth-name-wrap').classList.toggle('hidden', isT);
  document.getElementById('auth-email').placeholder = isT ? 'kingsleytsemc314@gmail.com' : 'student@school.edu.hk';
  document.getElementById('auth-pw-label').textContent = isT
    ? 'Teacher Password'
    : 'Personal PIN / Password (min 4 chars — created on first login)';
  document.getElementById('btn-auth-submit').textContent = isT ? 'Sign In as Teacher' : 'Sign In with Student Email';
  document.getElementById('auth-role-desc').innerHTML = isT
    ? 'Sign in with your <strong>Teacher Account</strong> for full authorization: edit Master Lecture Notes, publish exports, and manage student permissions.'
    : 'Sign in with your <strong>Student Email</strong> to mark up your own private overlay layer. Teacher\'s marked notes stay clearly visible and safely read-only.';
  document.getElementById('auth-error').classList.add('hidden');
}

// ==================== LIBRARY / BOOKSHELF RENDERING ====================
function getChapterStats(ch) {
  const summaries = appState.catalog?.annotationSummaries || {};
  const progressMap = appState.catalog?.state?.progress || {};
  let totalMarks = 0;
  let totalBookmarks = 0;
  let bestProgress = 0;
  let bestMastery = 'not_started';
  let lastPageLabel = '';

  for (const d of ch.docs) {
    const s = summaries[d.id];
    if (s) {
      totalMarks += s.totalMarks || 0;
      totalBookmarks += s.bookmarks || 0;
    }
    const p = progressMap[d.id];
    if (p) {
      const pct = p.totalPages ? Math.round((p.page / p.totalPages) * 100) : 0;
      if (pct >= bestProgress) {
        bestProgress = pct;
        lastPageLabel = `p.${p.page}/${p.totalPages}`;
      }
      if (p.mastery === 'mastered') bestMastery = 'mastered';
      else if (p.mastery === 'studying' && bestMastery !== 'mastered') bestMastery = 'studying';
    }
  }
  return { totalMarks, totalBookmarks, bestProgress, bestMastery, lastPageLabel };
}

function renderContinueSection() {
  const recent = (appState.catalog?.state?.recentDocs || [])
    .map(id => appState.docIndex.get(id))
    .filter(doc => {
      if (!doc) return false;
      const ch = appState.chapterIndex.get(doc.chapterId);
      if (isChapterHiddenForCurrentUser(ch)) return false;
      if (!isTeacherRole() && getSettings().hideSolutionsForStudents && isSolutionDoc(doc)) return false;
      return true;
    })
    .slice(0, 4);

  if (recent.length === 0) {
    elContinueSection.classList.add('hidden');
    return;
  }
  elContinueSection.classList.remove('hidden');
  const progressMap = appState.catalog.state.progress || {};
  const summaries = appState.catalog.annotationSummaries || {};

  elContinueSection.innerHTML = `
    <div class="continue-header">
      <h3>Continue Reading · 最近閱讀</h3>
      <span style="font-size:12px;color:var(--text-muted)">${appState.catalog.stats.totalPdfs} PDFs indexed across 4 folders</span>
    </div>
    <div class="continue-strip"></div>
  `;
  const strip = elContinueSection.querySelector('.continue-strip');
  for (const doc of recent) {
    const ch = appState.chapterIndex.get(doc.chapterId);
    const prog = progressMap[doc.id];
    const sum = summaries[doc.id];
    const card = document.createElement('div');
    card.className = 'recent-card';
    card.innerHTML = `
      <div class="recent-spine" style="background:${ch?.color || '#17324F'}">${doc.chapterLabel}</div>
      <div class="recent-info">
        <div class="recent-title">${doc.titleEn}</div>
        <div class="recent-meta">${doc.badge}${prog ? ` · Page ${prog.page}/${prog.totalPages}` : ''}${sum ? ` · ✎ ${sum.totalMarks}` : ''}</div>
      </div>
    `;
    card.onclick = () => openDocument(doc.id);
    strip.appendChild(card);
  }
}

function renderShelfTabs() {
  elShelfTabs.innerHTML = '';
  const shelves = appState.catalog?.shelves || [];
  const markedCount = Object.keys(appState.catalog?.annotationSummaries || {}).length;
  const exportCount = (appState.catalog?.exports || []).length;

  const tabs = [
    ...shelves.map(s => ({
      id: s.id,
      label: `${s.titleEn}`,
      sub: s.titleZh,
      count: s.chapters.filter(c => !isChapterHiddenForCurrentUser(c)).length,
    })),
    {
      id: 'saved',
      label: 'Marked & Exported',
      sub: '已標註與匯出',
      count: markedCount + exportCount,
    },
  ];

  for (const t of tabs) {
    const btn = document.createElement('button');
    btn.className = `shelf-tab${appState.activeShelf === t.id ? ' active' : ''}`;
    btn.innerHTML = `<span>${t.label}</span><span class="tab-count">${t.count}</span>`;
    btn.title = t.sub;
    btn.onclick = () => {
      appState.activeShelf = t.id;
      appState.activeStrand = 'ALL';
      try { localStorage.setItem('dse_active_shelf', t.id); } catch {}
      renderLibrary();
    };
    elShelfTabs.appendChild(btn);
  }
}

function renderRoadmapSection() {
  if (!appState.catalog || !elRoadmapSection) return;
  const m0Shelf = appState.catalog.shelves.find(s => s.id === 'm0');
  const m2Shelf = appState.catalog.shelves.find(s => s.id === 'm2');
  const m0Chapters = (m0Shelf?.chapters || []).filter(c => !isChapterHiddenForCurrentUser(c));
  const m2Chapters = (m2Shelf?.chapters || []).filter(c => !isChapterHiddenForCurrentUser(c));
  const study = appState.catalog.study || { xp: 0, streak: 0, quizzesSolved: 0, cardRatings: {}, customCards: [] };

  const allCoreCh = [...m0Chapters, ...m2Chapters];
  let masteredCount = 0;
  let annotatedCount = 0;
  for (const ch of allCoreCh) {
    const st = getChapterStats(ch);
    if (st.bestMastery === 'mastered') masteredCount++;
    if (st.totalMarks > 0) annotatedCount++;
  }
  const totalCards = BUILTIN_FLASHCARDS.length + (study.customCards || []).length;
  const cardsMastered = Object.values(study.cardRatings || {}).filter(v => v === 'mastered').length;

  const renderTiles = chapters => chapters.map(ch => {
    const st = getChapterStats(ch);
    const cls = [
      'rm-tile',
      st.bestMastery === 'mastered' ? 'mastered' : (st.bestMastery === 'studying' ? 'studying' : ''),
      st.totalMarks > 0 ? 'marked' : '',
    ].filter(Boolean).join(' ');
    const shortLbl = ch.label.replace(/^Ch\s+/i, '');
    const visDocs = getVisibleDocsForChapter(ch);
    const primary = visDocs.find(d => d.isPdf && !isSolutionDoc(d)) || visDocs[0];
    return `<button class="${cls}" data-rm-doc="${primary?.id || ''}" title="${ch.label}: ${ch.titleEn} (${ch.titleZh}) — Click to study">${shortLbl}</button>`;
  }).join('');

  elRoadmapSection.innerHTML = `
    <div class="roadmap-top">
      <div class="roadmap-stats">
        <span class="stat-pill">📚 <strong>${masteredCount}/${allCoreCh.length}</strong> Mastered</span>
        <span class="stat-pill">✎ <strong>${annotatedCount}</strong> Marked</span>
        <span class="stat-pill">🃏 <strong>${cardsMastered}/${totalCards}</strong> Cards</span>
        <span class="stat-pill xp-pill">⚡ <strong>${study.xp || 0}</strong> XP</span>
        <span class="stat-pill streak-pill">🔥 <strong>${study.streak || 0}</strong></span>
        <button class="rm-collapse-btn" id="rm-mobile-toggle" type="button">🗺 Show Roadmap ▾</button>
      </div>
      <div class="roadmap-quick-labs">
        <button class="btn btn-interactive btn-xs" id="rm-launch-graph">📈 Graph Lab</button>
        <button class="btn btn-ghost btn-xs" id="rm-launch-math">🧮 Matrix &amp; 3D Vec</button>
        <button class="btn btn-ghost btn-xs" id="rm-launch-practice">⚡ Flashcards &amp; Quiz</button>
      </div>
    </div>
    <div class="roadmap-tracks is-collapsed" id="rm-tracks-wrap">
      <div class="roadmap-track">
        <div class="roadmap-track-head">
          <span>M0 Core Curriculum Roadmap · 必修部分路線圖</span>
          <span>${m0Chapters.length} Chapters</span>
        </div>
        <div class="roadmap-tiles">${renderTiles(m0Chapters)}</div>
      </div>
      <div class="roadmap-track">
        <div class="roadmap-track-head">
          <span>M2 Calculus &amp; Algebra Roadmap · 延伸部分單元二</span>
          <span>${m2Chapters.length} Chapters</span>
        </div>
        <div class="roadmap-tiles">${renderTiles(m2Chapters)}</div>
      </div>
    </div>
  `;

  const rmToggleBtn = elRoadmapSection.querySelector('#rm-mobile-toggle');
  const rmTracks = elRoadmapSection.querySelector('#rm-tracks-wrap');
  if (rmToggleBtn && rmTracks) {
    rmToggleBtn.onclick = () => {
      const collapsed = rmTracks.classList.toggle('is-collapsed');
      rmToggleBtn.textContent = collapsed ? '🗺 Show Roadmap ▾' : '🗺 Hide Roadmap ▴';
    };
  }

  elRoadmapSection.querySelectorAll('[data-rm-doc]').forEach(btn => {
    btn.onclick = () => {
      if (btn.dataset.rmDoc) openDocument(btn.dataset.rmDoc);
    };
  });

  const launchIntoLab = tab => {
    const firstId = appState.catalog.state?.lastOpenedDocId
      || m0Shelf?.chapters[0]?.docs[0]?.id
      || m2Shelf?.chapters[0]?.docs[0]?.id;
    if (firstId) openDocument(firstId, { openDockTab: tab });
  };
  elRoadmapSection.querySelector('#rm-launch-graph').onclick = () => launchIntoLab('graph');
  elRoadmapSection.querySelector('#rm-launch-math').onclick = () => launchIntoLab('math');
  elRoadmapSection.querySelector('#rm-launch-practice').onclick = () => launchIntoLab('practice');
}

function renderLibrary() {
  if (!appState.catalog) return;
  renderAnnouncementBanner();

  // Enforce Guest Gate when Admin disabled Guest Read-Only Viewing
  const guestBlocked = !appState.user && getSettings().allowGuestViewing === false;
  if (elGuestGate && elLibContentBody) {
    elGuestGate.classList.toggle('hidden', !guestBlocked);
    elLibContentBody.classList.toggle('hidden', guestBlocked);
  }
  if (guestBlocked) return;

  renderRoadmapSection();
  renderContinueSection();
  renderShelfTabs();

  const q = appState.searchQuery.trim().toLowerCase();

  // Saved & Exports special tab
  if (appState.activeShelf === 'saved') {
    elStrandBar.innerHTML = '';
    renderSavedAndExportsTab(q);
    return;
  }

  elExportsPanel.classList.add('hidden');
  elBookshelfGrid.classList.remove('hidden');

  let chapters = [];
  if (q) {
    // Global search across ALL shelves!
    for (const s of appState.catalog.shelves) {
      chapters.push(...s.chapters);
    }
    elStrandBar.innerHTML = `<span style="font-size:12.5px;color:var(--text-muted)">Searching across all shelves for <strong>"${q}"</strong></span>`;
  } else {
    const shelf = appState.catalog.shelves.find(s => s.id === appState.activeShelf);
    chapters = shelf ? shelf.chapters : [];

    // Build strand pills
    const strands = ['ALL', ...Array.from(new Set(chapters.map(c => c.strand).filter(Boolean)))];
    elStrandBar.innerHTML = '';
    if (elKingsHeroBar) {
      if (appState.activeShelf === 'kings') {
        elKingsHeroBar.classList.remove('hidden');
        elKingsHeroBar.innerHTML = `
          <div class="kh-text">
            <strong>🎓 KINGS Academy · 大學進階數學學院</strong>
            <span>26 Interactive HTML Textbooks + Annotated PDFs + Course Syllabi</span>
          </div>
          <div class="kh-actions">
            <button class="btn btn-primary btn-sm" id="btn-kh-portal">🏛 Open Academy Portal</button>
            <button class="btn btn-ghost btn-sm" id="btn-kh-syllabus">📜 Master Syllabus</button>
          </div>
        `;
        elKingsHeroBar.querySelector('#btn-kh-portal').onclick = () => openKingsRawPage('index.html', 'PORTAL', 'KINGS Academy Interactive Portal');
        elKingsHeroBar.querySelector('#btn-kh-syllabus').onclick = () => openKingsRawPage('syllabus.html', 'SYLLABUS', 'KINGS Academy Master Syllabus');
      } else {
        elKingsHeroBar.classList.add('hidden');
      }
    }
    if (strands.length > 2) {
      for (const st of strands) {
        const pill = document.createElement('button');
        pill.className = `strand-pill${appState.activeStrand === st ? ' active' : ''}`;
        pill.textContent = st === 'ALL' ? `All Topics (${chapters.length})` : st;
        pill.onclick = () => {
          appState.activeStrand = st;
          renderLibrary();
        };
        elStrandBar.appendChild(pill);
      }
    }
  }

  const filtered = chapters.filter(ch => {
    if (isChapterHiddenForCurrentUser(ch)) return false;
    if (!q && appState.activeStrand !== 'ALL' && ch.strand !== appState.activeStrand) return false;
    if (q) {
      const hay = `${ch.label} ${ch.titleEn} ${ch.titleZh} ${ch.strand} ${ch.docs.map(d => d.fileName + ' ' + d.badge).join(' ')}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    const stats = getChapterStats(ch);
    if (appState.libFilter === 'marked' && stats.totalMarks === 0) return false;
    if (appState.libFilter === 'bookmarked' && stats.totalBookmarks === 0) return false;
    if (appState.libFilter === 'mastered' && stats.bestMastery !== 'mastered') return false;
    return true;
  });

  renderChapterCards(filtered);
}

function renderChapterCards(chapters) {
  elBookshelfGrid.innerHTML = '';
  if (chapters.length === 0) {
    elBookshelfGrid.innerHTML = `
      <div class="empty-state">
        <h3>No matching chapters or papers</h3>
        <p>Try clearing your search or switching shelf/filter tabs.</p>
      </div>
    `;
    return;
  }

  const summaries = appState.catalog.annotationSummaries || {};
  const teacherSums = appState.catalog.teacherSummaries || {};
  const isTeacher = isTeacherRole();
  const settings = getSettings();
  const hiddenSet = new Set(settings.hiddenChapters || []);

  for (const ch of chapters) {
    const visibleDocs = getVisibleDocsForChapter(ch);
    if (visibleDocs.length === 0) continue;
    const stats = getChapterStats(ch);
    const teacherMarks = ch.docs.reduce((acc, d) => acc + (teacherSums[d.id]?.totalMarks || 0), 0);
    const primaryDoc = ch.shelf === 'kings'
      ? (visibleDocs.find(d => d.isHtml) || visibleDocs.find(d => d.isPdf) || visibleDocs[0])
      : (visibleDocs.find(d => d.isPdf && !isSolutionDoc(d)) || visibleDocs.find(d => d.isPdf) || visibleDocs[0]);
    const solutionDoc = visibleDocs.find(d => d.isPdf && isSolutionDoc(d));

    const card = document.createElement('article');
    card.className = `book-card${isTeacher && hiddenSet.has(ch.chapterId) ? ' admin-hidden-ch' : ''}`;

    const statusTags = [];
    if (isTeacher && hiddenSet.has(ch.chapterId)) statusTags.push(`<span class="status-tag hidden-tag">🙈 Hidden from Students</span>`);
    if (isTeacher && settings.hideSolutionsForStudents && ch.docs.some(isSolutionDoc)) statusTags.push(`<span class="status-tag hidden-tag">🔒 Sol Locked</span>`);
    if (!isTeacher && teacherMarks > 0) statusTags.push(`<span class="status-tag teacher-tag">👨‍🏫 Teacher: ${teacherMarks}</span>`);
    if (stats.totalMarks > 0) statusTags.push(`<span class="status-tag marked">✎ ${isTeacher ? 'Teacher' : 'My'} marks: ${stats.totalMarks}</span>`);
    if (stats.totalBookmarks > 0) statusTags.push(`<span class="status-tag marked">★ ${stats.totalBookmarks}</span>`);
    if (stats.bestMastery === 'mastered') statusTags.push(`<span class="status-tag mastered">✓ Mastered</span>`);
    else if (stats.lastPageLabel) statusTags.push(`<span class="status-tag">${stats.lastPageLabel}</span>`);

    card.innerHTML = `
      <div class="book-card-inner">
        <div class="book-spine" style="background:${ch.color || '#17324F'}"></div>
        <div class="book-body">
          <div class="book-top-row">
            <span class="book-ch-badge" style="background:${ch.color || '#17324F'}">${ch.label}</span>
            <span class="book-strand" title="${ch.strand}">${ch.strand}</span>
          </div>
          <h3 class="book-title-en">${ch.titleEn}</h3>
          ${ch.titleZh ? `<p class="book-title-zh">${ch.titleZh}</p>` : ''}
          ${statusTags.length ? `<div class="book-status-row">${statusTags.join('')}</div>` : ''}
          ${stats.bestProgress > 0 ? `<div class="book-progress-bar"><div class="book-progress-fill" style="width:${stats.bestProgress}%"></div></div>` : ''}
          <div class="book-editions"></div>
        </div>
      </div>
    `;

    card.querySelector('.book-title-en').onclick = () => {
      if (primaryDoc) openDocument(primaryDoc.id);
    };

    const edWrap = card.querySelector('.book-editions');
    if (primaryDoc) {
      const pBtn = document.createElement('button');
      const isMarked = Boolean(summaries[primaryDoc.id]);
      pBtn.className = `edition-btn book-primary-cta role-${primaryDoc.role}${isMarked ? ' is-marked' : ''}`;
      pBtn.title = `${primaryDoc.fileName} (${formatBytes(primaryDoc.size)})`;
      pBtn.textContent = primaryDoc.isHtml ? primaryDoc.badge : `📖 ${primaryDoc.badge}`;
      pBtn.onclick = () => openDocument(primaryDoc.id);
      edWrap.appendChild(pBtn);
    }

    const secondaryDocs = visibleDocs.filter(d => d.id !== primaryDoc?.id);
    if (secondaryDocs.length > 0 || (primaryDoc && solutionDoc && primaryDoc.id !== solutionDoc.id)) {
      const secRow = document.createElement('div');
      secRow.className = 'book-secondary-row';
      for (const d of secondaryDocs) {
        const btn = document.createElement('button');
        const isMarked = Boolean(summaries[d.id]);
        btn.className = `edition-btn role-${d.role}${isMarked ? ' is-marked' : ''}`;
        btn.title = `${d.fileName} (${formatBytes(d.size)})`;
        btn.textContent = (d.isPdf || d.isHtml) ? d.badge : (d.isMarkdown ? `📄 ${d.badge}` : `⬇ ${d.badge} (${d.ext.slice(1).toUpperCase()})`);
        btn.onclick = () => openDocument(d.id);
        secRow.appendChild(btn);
      }
      if (primaryDoc && solutionDoc && primaryDoc.id !== solutionDoc.id) {
        const splitBtn = document.createElement('button');
        splitBtn.className = 'edition-btn role-split';
        splitBtn.textContent = '⧉ Split View';
        splitBtn.title = 'Open Notes & Solutions Side-by-Side';
        splitBtn.onclick = () => openDocument(primaryDoc.id, { openSplitWith: solutionDoc.id });
        secRow.appendChild(splitBtn);
      }
      edWrap.appendChild(secRow);
    }

    elBookshelfGrid.appendChild(card);
  }
}

function renderSavedAndExportsTab(q) {
  const summaries = appState.catalog.annotationSummaries || {};
  const annotatedChapters = [];
  for (const s of appState.catalog.shelves) {
    for (const ch of s.chapters) {
      const hasAny = ch.docs.some(d => summaries[d.id]);
      if (!hasAny) continue;
      if (q && !`${ch.label} ${ch.titleEn} ${ch.titleZh}`.toLowerCase().includes(q)) continue;
      annotatedChapters.push(ch);
    }
  }

  elBookshelfGrid.classList.remove('hidden');
  if (annotatedChapters.length > 0) {
    renderChapterCards(annotatedChapters);
  } else {
    elBookshelfGrid.innerHTML = `
      <div class="empty-state">
        <h3>No marked notes yet</h3>
        <p>Open any M0 or M2 chapter and start writing, highlighting, or adding sticky notes — everything auto-saves here!</p>
      </div>
    `;
  }

  const exports = appState.catalog.exports || [];
  elExportsPanel.classList.remove('hidden');
  elExportsPanel.style.marginTop = '22px';
  elExportsPanel.innerHTML = `
    <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px">
      <h3 style="margin:0;font-size:15px">💾 Exported Annotated PDFs Saved on Disk (${exports.length})</h3>
      <span style="font-size:12px;color:var(--text-muted)">Folder: saved_data/exports/</span>
    </div>
    ${exports.length === 0 ? '<p style="color:var(--text-muted);margin:6px 0 0">When you click <strong>Export PDF → Save Annotated PDF to Studio Folder</strong> inside the reader, your flattened marked PDFs appear here.</p>' : ''}
    <div id="exports-list"></div>
  `;
  const list = elExportsPanel.querySelector('#exports-list');
  for (const ex of exports) {
    const row = document.createElement('div');
    row.className = 'export-item-row';
    const dt = new Date(ex.mtime).toLocaleString();
    row.innerHTML = `
      <div>
        <div style="font-weight:600">${ex.fileName}</div>
        <div style="font-size:12px;color:var(--text-muted)">${formatBytes(ex.size)} · Saved ${dt}</div>
      </div>
      <div style="display:flex;gap:6px">
        <a class="btn btn-primary btn-sm" href="${ex.url}" target="_blank" style="text-decoration:none">Open PDF</a>
        <a class="btn btn-ghost btn-sm" href="${ex.url}" download="${ex.fileName}" style="text-decoration:none">⬇ Download</a>
        ${appState.user?.role === 'teacher' ? `<button class="btn btn-ghost btn-sm" data-del-export="${ex.fileName}">🗑</button>` : ''}
      </div>
    `;
    const delBtn = row.querySelector('[data-del-export]');
    if (delBtn) delBtn.onclick = async () => {
      if (!confirm(`Delete exported PDF "${ex.fileName}"?`)) return;
      const r = await fetch(`/api/exports/${encodeURIComponent(ex.fileName)}`, { method: 'DELETE' });
      if (r.ok) {
        const j = await r.json();
        appState.catalog.exports = j.exports;
        renderLibrary();
        showToast('Exported PDF deleted', 'info');
      }
    };
    list.appendChild(row);
  }
}

// ==================== OPEN DOCUMENT (PDF / MD / DOC) ====================
async function openDocument(docId, opts = {}) {
  const doc = appState.docIndex.get(docId);
  if (!doc) return;
  const ch = appState.chapterIndex.get(doc.chapterId);

  if (!appState.user && getSettings().allowGuestViewing === false) {
    showToast('Please sign in first to access lecture notes.', 'info');
    openAuthModal('student');
    return;
  }
  if (isChapterHiddenForCurrentUser(ch)) {
    showToast('This chapter is currently hidden by your teacher.', 'info');
    return;
  }
  if (!isTeacherRole() && getSettings().hideSolutionsForStudents && isSolutionDoc(doc)) {
    showToast('Solutions are currently locked by your teacher.', 'info');
    return;
  }

  // Flush any dirty changes before switching
  if (appState.dirty && appState.currentDoc) {
    await saveCurrentAnnotations(true);
  }

  // Non-PDF handling (.html interactive viewer, .md preview modal, or .doc/.docx download)
  if (doc.isHtml) {
    return openHtmlDocument(doc, ch);
  }
  if (doc.isMarkdown) {
    return openMarkdownModal(doc);
  }
  if (!doc.isPdf) {
    window.open(backend.getDocUrl(doc), '_blank');
    showToast(`Opening ${doc.fileName}...`, 'info');
    return;
  }

  appState.currentDoc = doc;
  appState.currentChapter = ch;

  elLibraryView.classList.add('hidden');
  elAdminView.classList.add('hidden');
  elHtmlView.classList.add('hidden');
  elReaderView.classList.remove('hidden');
  updateInspectBanner();
  updateAuthUI();

  // Auto-collapse sidebar on medium/narrow screens so the PDF page breathes!
  if (window.innerWidth <= 1280) {
    elReaderSidebar.classList.add('collapsed');
    document.getElementById('mobile-backdrop')?.classList.add('hidden');
  }
  if (window.innerWidth <= 768 && mainReader.viewMode === 'spread') {
    mainReader.viewMode = 'single';
  }

  elReaderChPill.textContent = doc.chapterLabel;
  elReaderChPill.style.background = appState.currentChapter?.color || 'var(--brand)';
  elReaderTitle.textContent = `${doc.titleEn}${doc.titleZh ? ' · ' + doc.titleZh : ''}`;

  renderEditionPills();
  renderChaptersSidebar();
  updateMasteryButton();

  // Record in recentDocs
  const prevRecent = (appState.catalog.state.recentDocs || []).filter(id => id !== doc.id);
  const nextRecent = [doc.id, ...prevRecent].slice(0, 12);
  appState.catalog.state.recentDocs = nextRecent;
  patchLibraryState({ lastOpenedDocId: doc.id, recentDocs: nextRecent });

  // Load role-layered annotations (Teacher Master + optional Student Personal Overlay)
  try {
    const layered = await backend.loadAnnotations(doc.id, appState.inspectStudentEmail);
    if (layered.mode === 'teacher') {
      annotator.loadDocData(doc.id, layered.teacherData, { lockedTeacherData: null, readOnlyMode: false });
    } else if (layered.mode === 'student') {
      annotator.loadDocData(doc.id, layered.personalData, { lockedTeacherData: layered.teacherData, readOnlyMode: false });
    } else if (layered.mode === 'inspect') {
      annotator.loadDocData(doc.id, layered.personalData, { lockedTeacherData: layered.teacherData, readOnlyMode: true });
    } else {
      // Guest: read-only view of Teacher Master Notes
      annotator.loadDocData(doc.id, null, { lockedTeacherData: layered.teacherData, readOnlyMode: true });
    }
    setSaveStatus('saved');
    appState.dirty = false;
  } catch (err) {
    console.warn('Annotation load error:', err);
    annotator.loadDocData(doc.id, null, { lockedTeacherData: null, readOnlyMode: !appState.user });
  }

  // Determine starting page
  const savedPage = appState.catalog.state.progress?.[doc.id]?.page || 1;
  const startPage = opts.keepPage || savedPage;

  // Load PDF
  try {
    await mainReader.load(backend.getDocUrl(doc), startPage);
  } catch (err) {
    console.error('PDF load failed:', err);
    showToast(`Could not load PDF: ${err.message}`, 'error');
  }

  // Configure companion solutions picker & optional auto-split
  populateCompanionSelect();
  if (opts.openSplitWith) {
    await openSplitCompanion(opts.openSplitWith);
  } else if (appState.splitOpen) {
    const autoComp = findBestCompanionDoc();
    if (autoComp) await openSplitCompanion(autoComp.id);
  }

  // Sync Interactive Labs with the active chapter!
  if (appState.currentChapter) {
    graphLab.loadPreset(appState.currentChapter.chapterId);
    mathLab.selectForChapter(appState.currentChapter.chapterId);
    practiceStudio.onChapterChanged();
  }
  if (opts.openDockTab) {
    openInteractiveDock(opts.openDockTab);
  }
}

function openHtmlDocument(doc, ch) {
  appState.currentDoc = doc;
  appState.currentChapter = ch;

  elLibraryView.classList.add('hidden');
  elAdminView.classList.add('hidden');
  elReaderView.classList.add('hidden');
  elHtmlView.classList.remove('hidden');

  const url = backend.getDocUrl(doc);
  elHtmlChPill.textContent = doc.chapterLabel || 'KINGS';
  elHtmlChPill.style.background = ch?.color || 'var(--brand)';
  elHtmlTitle.textContent = `${doc.titleEn}${doc.titleZh ? ' · ' + doc.titleZh : ''}`;
  elHtmlFrame.src = url;
  const newTabLink = document.getElementById('btn-html-newtab');
  if (newTabLink) newTabLink.href = url;

  elHtmlEditionPills.innerHTML = '';
  if (ch) {
    for (const d of getVisibleDocsForChapter(ch)) {
      if (!d.isPdf && !d.isHtml && !d.isMarkdown) continue;
      const pill = document.createElement('button');
      pill.className = `ed-pill${d.id === doc.id ? ' active' : ''}`;
      pill.textContent = d.badge;
      pill.onclick = () => {
        if (d.id === doc.id) return;
        openDocument(d.id);
      };
      elHtmlEditionPills.appendChild(pill);
    }
  }

  const prevRecent = (appState.catalog.state.recentDocs || []).filter(id => id !== doc.id);
  const nextRecent = [doc.id, ...prevRecent].slice(0, 12);
  appState.catalog.state.recentDocs = nextRecent;
  patchLibraryState({ lastOpenedDocId: doc.id, recentDocs: nextRecent });
}

function openKingsRawPage(relPath, badge, title) {
  elLibraryView.classList.add('hidden');
  elAdminView.classList.add('hidden');
  elReaderView.classList.add('hidden');
  elHtmlView.classList.remove('hidden');
  const url = backend.getKingsUrl(relPath);
  elHtmlChPill.textContent = badge;
  elHtmlChPill.style.background = '#17324F';
  elHtmlTitle.textContent = title;
  elHtmlEditionPills.innerHTML = '';
  elHtmlFrame.src = url;
  const newTabLink = document.getElementById('btn-html-newtab');
  if (newTabLink) newTabLink.href = url;
}

async function openMarkdownModal(doc) {
  const modal = document.getElementById('md-modal');
  document.getElementById('md-modal-title').textContent = `${doc.chapterLabel} — ${doc.fileName}`;
  const body = document.getElementById('md-modal-body');
  body.innerHTML = 'Loading...';
  modal.classList.remove('hidden');

  const res = await fetch(backend.getDocUrl(doc));
  const md = await res.text();
  // Clean lightweight Markdown renderer for headings, tables, lists, bold, code
  body.innerHTML = renderSimpleMarkdown(md);
  renderMathInElementSafe(body);
}

function renderSimpleMarkdown(md) {
  const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const lines = md.split('\n');
  let html = '';
  let inTable = false;
  let inList = false;

  const inlineFmt = s => esc(s)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/`([^`]+)`/g, '<code>$1</code>');

  for (let i = 0; i < lines.length; i++) {
    const ln = lines[i];
    if (ln.trim().startsWith('|') && ln.trim().endsWith('|')) {
      if (!inTable) {
        if (inList) { html += '</ul>'; inList = false; }
        html += '<table><tbody>';
        inTable = true;
      }
      if (/^\|[\s-:|]+\|$/.test(ln.trim())) continue;
      const cells = ln.trim().slice(1, -1).split('|').map(c => c.trim());
      html += `<tr>${cells.map(c => `<td>${inlineFmt(c)}</td>`).join('')}</tr>`;
      continue;
    } else if (inTable) {
      html += '</tbody></table>';
      inTable = false;
    }

    if (/^#{1,4}\s+/.test(ln)) {
      if (inList) { html += '</ul>'; inList = false; }
      const lvl = ln.match(/^#+/)[0].length;
      html += `<h${lvl}>${inlineFmt(ln.replace(/^#+\s+/, ''))}</h${lvl}>`;
    } else if (/^\s*[-*]\s+/.test(ln)) {
      if (!inList) { html += '<ul>'; inList = true; }
      html += `<li>${inlineFmt(ln.replace(/^\s*[-*]\s+/, ''))}</li>`;
    } else if (ln.trim() === '---') {
      html += '<hr/>';
    } else if (ln.trim()) {
      if (inList) { html += '</ul>'; inList = false; }
      html += `<p>${inlineFmt(ln)}</p>`;
    }
  }
  if (inTable) html += '</tbody></table>';
  if (inList) html += '</ul>';
  return html;
}

function renderEditionPills() {
  elEditionPills.innerHTML = '';
  if (elEditionSelect) elEditionSelect.innerHTML = '';
  if (!appState.currentChapter) return;
  const docs = getVisibleDocsForChapter(appState.currentChapter).filter(d => d.isPdf || d.isMarkdown || d.isHtml);
  if (elEditionSelect) {
    elEditionSelect.classList.toggle('hidden', docs.length <= 1);
    for (const d of docs) {
      const opt = document.createElement('option');
      opt.value = d.id;
      opt.textContent = d.badge;
      opt.selected = d.id === appState.currentDoc?.id;
      elEditionSelect.appendChild(opt);
    }
    elEditionSelect.onchange = () => {
      const target = appState.docIndex.get(elEditionSelect.value);
      if (!target || target.id === appState.currentDoc?.id) return;
      const keepPage = (target.role?.startsWith('notes') && appState.currentDoc?.role?.startsWith('notes'))
        ? mainReader.currentPage
        : undefined;
      openDocument(target.id, { keepPage });
    };
  }
}

// ==================== SPLIT-SCREEN COMPANION (SOLUTIONS / MS) ====================
function findBestCompanionDoc() {
  if (!appState.currentChapter || !appState.currentDoc) return null;
  const pdfs = getVisibleDocsForChapter(appState.currentChapter).filter(d => d.isPdf && d.id !== appState.currentDoc.id);
  if (pdfs.length === 0) return null;
  if (isSolutionDoc(appState.currentDoc)) {
    return pdfs.find(d => d.role.startsWith('notes')) || pdfs[0];
  }
  return pdfs.find(d => isSolutionDoc(d)) || pdfs[0];
}

function populateCompanionSelect() {
  elCompanionSelect.innerHTML = '';
  if (!appState.currentChapter) return;
  const pdfs = getVisibleDocsForChapter(appState.currentChapter).filter(d => d.isPdf);
  for (const d of pdfs) {
    const opt = document.createElement('option');
    opt.value = d.id;
    opt.textContent = `${d.chapterLabel} · ${d.badge}`;
    elCompanionSelect.appendChild(opt);
  }
  const best = findBestCompanionDoc();
  elSplitBtn.disabled = !best;
  if (best) {
    elCompanionSelect.value = best.id;
    document.getElementById('split-btn-label').textContent = best.role.includes('solution') ? 'Solutions' : 'Notes';
  }
}

async function openSplitCompanion(docId) {
  const target = docId ? appState.docIndex.get(docId) : findBestCompanionDoc();
  if (!target || !target.isPdf) {
    showToast('No companion Solutions PDF in this chapter.', 'info');
    return;
  }
  appState.splitOpen = true;
  appState.companionDoc = target;
  elCompanionPane.classList.remove('hidden');
  elSplitResizer.classList.remove('hidden');
  elSplitBtn.classList.add('active');
  elCompanionSelect.value = target.id;

  // Re-fit main reader cleanly for the narrower width
  mainReader.scaleMode = 'fit-width';
  mainReader.computeAutoScale();
  mainReader.rebuildLayout();

  companionReader.scaleMode = 'fit-width';
  await companionReader.load(backend.getDocUrl(target), 1);
}

function closeSplitCompanion() {
  appState.splitOpen = false;
  appState.companionDoc = null;
  elCompanionPane.classList.add('hidden');
  elSplitResizer.classList.add('hidden');
  elSplitBtn.classList.remove('active');
  companionReader.destroy();
  mainReader.computeAutoScale();
  mainReader.rebuildLayout();
}

// ==================== SIDEBAR: CHAPTERS, THUMBNAILS, NOTES INDEX, SEARCH ====================
function renderChaptersSidebar() {
  const pane = document.getElementById('sb-pane-chapters');
  pane.innerHTML = '';
  if (!appState.catalog || !appState.currentChapter) return;
  const shelf = appState.catalog.shelves.find(s => s.id === appState.currentChapter.shelf);
  if (!shelf) return;

  for (const ch of shelf.chapters) {
    if (isChapterHiddenForCurrentUser(ch)) continue;
    const item = document.createElement('div');
    item.className = `sb-ch-item${ch.chapterId === appState.currentChapter.chapterId ? ' active' : ''}`;
    item.innerHTML = `
      <span class="sb-ch-num" style="background:${ch.color || '#17324F'}">${ch.label}</span>
      <div class="sb-ch-text">
        <div class="sb-ch-en">${ch.titleEn}</div>
        ${ch.titleZh ? `<div class="sb-ch-zh">${ch.titleZh}</div>` : ''}
      </div>
    `;
    item.onclick = () => {
      const visDocs = getVisibleDocsForChapter(ch);
      const target = visDocs.find(d => d.isPdf && d.role === appState.currentDoc?.role)
        || visDocs.find(d => d.isPdf && !isSolutionDoc(d))
        || visDocs.find(d => d.isPdf);
      if (target) openDocument(target.id);
    };
    pane.appendChild(item);
  }
}

let thumbObserver = null;
function buildThumbnailsSidebar() {
  const pane = document.getElementById('sb-pane-thumbs');
  pane.innerHTML = '<div class="thumb-grid"></div>';
  const grid = pane.querySelector('.thumb-grid');
  if (thumbObserver) thumbObserver.disconnect();

  const docData = annotator.getDocData();
  const bmSet = new Set((docData.bookmarks || []).map(b => b.page));

  thumbObserver = new IntersectionObserver(entries => {
    for (const ent of entries) {
      if (!ent.isIntersecting) continue;
      const canvas = ent.target.querySelector('canvas');
      if (canvas && !canvas.dataset.rendered) {
        canvas.dataset.rendered = '1';
        const pNum = parseInt(ent.target.dataset.page, 10);
        mainReader.renderThumbnail(pNum, canvas);
      }
    }
  }, { root: pane, rootMargin: '200px 0px' });

  for (let p = 1; p <= mainReader.numPages; p++) {
    const item = document.createElement('div');
    item.className = `thumb-item${p === mainReader.currentPage ? ' active' : ''}`;
    item.dataset.page = String(p);
    const pData = docData.pages?.[String(p)];
    const hasMark = pData && (
      (pData.strokes?.length || 0) + (pData.textHighlights?.length || 0) +
      (pData.textBoxes?.length || 0) + (pData.stickyNotes?.length || 0) +
      (pData.shapes?.length || 0) + (pData.stamps?.length || 0)
    ) > 0;
    const isBm = bmSet.has(p);

    item.innerHTML = `
      <div class="thumb-canvas-holder"><canvas></canvas></div>
      <div class="thumb-label">Page ${p}</div>
      <div class="thumb-badges">
        ${isBm ? '<span class="thumb-dot" title="Bookmarked">★</span>' : ''}
        ${hasMark ? '<span class="thumb-dot" style="background:var(--brand)" title="Annotated">✎</span>' : ''}
      </div>
    `;
    item.onclick = () => mainReader.goToPage(p);
    grid.appendChild(item);
    thumbObserver.observe(item);
  }
}

function highlightActiveThumb(pageNum) {
  document.querySelectorAll('.thumb-item').forEach(el => {
    el.classList.toggle('active', parseInt(el.dataset.page, 10) === pageNum);
  });
}

function renderNotesIndexSidebar() {
  const pane = document.getElementById('sb-pane-notes');
  const data = annotator.getDocData();
  pane.innerHTML = '';

  // Bookmarks
  const bms = [...(data.bookmarks || [])].sort((a, b) => a.page - b.page);
  if (bms.length > 0) {
    const h = document.createElement('div');
    h.className = 'index-section-title';
    h.textContent = `★ Bookmarks (${bms.length})`;
    pane.appendChild(h);
    for (const bm of bms) {
      const card = document.createElement('div');
      card.className = 'index-item';
      card.innerHTML = `
        <div class="index-item-head"><span>Page ${bm.page}</span><span>★</span></div>
        <div class="index-item-body">${bm.label || `Bookmarked Page ${bm.page}`}</div>
      `;
      card.onclick = () => mainReader.goToPage(bm.page);
      pane.appendChild(card);
    }
  }

  // Annotated Pages Summary (Sticky Notes, Text/Math Boxes, Stamps, Highlights)
  const items = [];
  for (const [pKey, pData] of Object.entries(data.pages || {})) {
    const pNum = parseInt(pKey, 10);
    for (const sn of pData.stickyNotes || []) {
      items.push({ page: pNum, kind: '📌 Sticky Note', text: sn.text || '(Empty note)' });
    }
    for (const tb of pData.textBoxes || []) {
      items.push({ page: pNum, kind: '∑ Math/Text', text: tb.text || '' });
    }
    for (const sp of pData.stamps || []) {
      items.push({ page: pNum, kind: 'Stamp', text: sp.label });
    }
    for (const hl of pData.textHighlights || []) {
      if (hl.text) items.push({ page: pNum, kind: '🖍 Highlight', text: hl.text });
    }
    const inkCount = (pData.strokes || []).length + (pData.shapes || []).length;
    if (inkCount > 0) {
      items.push({ page: pNum, kind: '✎ Handwriting', text: `${inkCount} stroke(s) / shape(s)` });
    }
  }
  items.sort((a, b) => a.page - b.page);

  const h2 = document.createElement('div');
  h2.className = 'index-section-title';
  h2.textContent = `✎ Annotations (${items.length})`;
  pane.appendChild(h2);

  if (items.length === 0) {
    const empty = document.createElement('p');
    empty.style.cssText = 'font-size:12.5px;color:var(--text-muted);padding:6px 4px';
    empty.textContent = 'No annotations on this document yet. Use Pen, Highlight, Math/Text, Sticky Notes, or Bookmark (B) to mark up this chapter.';
    pane.appendChild(empty);
  } else {
    for (const it of items) {
      const card = document.createElement('div');
      card.className = 'index-item';
      card.innerHTML = `
        <div class="index-item-head"><span>${it.kind}</span><span>Page ${it.page}</span></div>
        <div class="index-item-body"></div>
      `;
      const body = card.querySelector('.index-item-body');
      body.textContent = it.text;
      renderMathInElementSafe(body);
      card.onclick = () => mainReader.goToPage(it.page);
      pane.appendChild(card);
    }
  }
}

// ==================== BOOKMARKS & MASTERY ====================
function updateBookmarkButton() {
  const bms = annotator.getDocData().bookmarks || [];
  const active = bms.some(b => b.page === mainReader.currentPage);
  elBookmarkBtn.textContent = active ? '★ Bookmarked (Remove)' : '☆ Bookmark This Page';
  elBookmarkBtn.classList.toggle('active', active);
}

function toggleBookmarkCurrentPage() {
  if (!requireSignedIn('bookmark pages')) return;
  const data = annotator.getDocData();
  if (!Array.isArray(data.bookmarks)) data.bookmarks = [];
  const page = mainReader.currentPage;
  const idx = data.bookmarks.findIndex(b => b.page === page);
  if (idx >= 0) {
    data.bookmarks.splice(idx, 1);
    showToast(`Removed bookmark on Page ${page}`);
  } else {
    data.bookmarks.push({ page, label: `Page ${page}`, createdAt: Date.now() });
    showToast(`Bookmarked Page ${page}`, 'success');
  }
  updateBookmarkButton();
  buildThumbnailsSidebar();
  renderNotesIndexSidebar();
  scheduleAutoSave();
}

function updateMasteryButton() {
  if (!appState.currentDoc || !appState.catalog) return;
  const m = appState.catalog.state.progress?.[appState.currentDoc.id]?.mastery || 'not_started';
  elMasteryBtn.textContent = `Mastery: ${MASTERY_LABELS[m]}`;
  elMasteryBtn.className = `menu-pop-item mastery-pop-${m}`;
}

function cycleMastery() {
  if (!appState.currentDoc || !appState.catalog) return;
  if (!requireSignedIn('track chapter mastery')) return;
  const id = appState.currentDoc.id;
  const prev = appState.catalog.state.progress?.[id] || { page: mainReader.currentPage, totalPages: mainReader.numPages };
  const nextM = MASTERY_CYCLE[(MASTERY_CYCLE.indexOf(prev.mastery || 'not_started') + 1) % MASTERY_CYCLE.length];
  const nextEntry = { ...prev, mastery: nextM, updatedAt: Date.now() };
  if (!appState.catalog.state.progress) appState.catalog.state.progress = {};
  appState.catalog.state.progress[id] = nextEntry;
  updateMasteryButton();
  patchLibraryState({ progress: { [id]: nextEntry } });
  showToast(`Chapter status: ${MASTERY_LABELS[nextM]}`, 'success');
}

// ==================== CONTEXTUAL TOOL OPTIONS BAR ====================
function renderToolOptions() {
  elToolOptions.innerHTML = '';
  const t = annotator.tool;

  if (t === 'select') {
    elToolOptions.innerHTML = `<span class="opt-label">Select text to highlight · Double-click note to edit</span>`;
  } else if (t === 'pen') {
    PEN_COLORS.forEach(c => {
      const b = document.createElement('button');
      b.className = `swatch${annotator.penColor === c.hex ? ' active' : ''}`;
      b.style.background = c.hex;
      b.title = c.name;
      b.onclick = () => { annotator.penColor = c.hex; renderToolOptions(); };
      elToolOptions.appendChild(b);
    });
    const sz = document.createElement('label');
    sz.className = 'opt-label';
    sz.innerHTML = `Size <input class="opt-range" type="range" min="14" max="75" value="${Math.round(annotator.penWidth * 10000)}" />`;
    sz.querySelector('input').oninput = e => { annotator.penWidth = parseInt(e.target.value, 10) / 10000; };
    elToolOptions.appendChild(sz);

    const palm = document.createElement('button');
    palm.className = `opt-pill${annotator.stylusOnly ? ' active' : ''}`;
    palm.textContent = annotator.stylusOnly ? '✎ Stylus Only ON' : 'Stylus Only';
    palm.title = 'Ignore finger touch while writing with Apple Pencil / Stylus';
    palm.onclick = () => { annotator.stylusOnly = !annotator.stylusOnly; renderToolOptions(); };
    elToolOptions.appendChild(palm);
  } else if (t === 'highlighter') {
    HL_COLORS.forEach(c => {
      const b = document.createElement('button');
      b.className = `swatch${annotator.hlColor === c.hex ? ' active' : ''}`;
      b.style.background = c.hex;
      b.title = c.name;
      b.onclick = () => { annotator.hlColor = c.hex; renderToolOptions(); };
      elToolOptions.appendChild(b);
    });
    const sz = document.createElement('label');
    sz.className = 'opt-label';
    sz.innerHTML = `Width <input class="opt-range" type="range" min="12" max="42" value="${Math.round(annotator.hlWidth * 1000)}" />`;
    sz.querySelector('input').oninput = e => { annotator.hlWidth = parseInt(e.target.value, 10) / 1000; };
    elToolOptions.appendChild(sz);

    const straight = document.createElement('button');
    straight.className = `opt-pill${annotator.hlStraight ? ' active' : ''}`;
    straight.textContent = annotator.hlStraight ? '▬ Straight Line ON' : '▬ Freehand';
    straight.onclick = () => { annotator.hlStraight = !annotator.hlStraight; renderToolOptions(); };
    elToolOptions.appendChild(straight);
  } else if (t === 'eraser') {
    elToolOptions.innerHTML = `<span class="opt-label">Click or drag across pen strokes, highlights, or shapes to erase.</span>`;
  } else if (t === 'text') {
    elToolOptions.innerHTML = `<span class="opt-label">Click anywhere on the page to place a Text or <strong>$LaTeX$ Math Formula</strong> note.</span>`;
  } else if (t === 'sticky') {
    STICKY_COLORS.forEach(c => {
      const b = document.createElement('button');
      b.className = `swatch${annotator.stickyColor === c.hex ? ' active' : ''}`;
      b.style.background = c.hex;
      b.title = c.name;
      b.onclick = () => { annotator.stickyColor = c.hex; renderToolOptions(); };
      elToolOptions.appendChild(b);
    });
    const tip = document.createElement('span');
    tip.className = 'opt-label';
    tip.textContent = 'Click anywhere on page to pin a collapsible sticky note.';
    elToolOptions.appendChild(tip);
  } else if (t === 'shape') {
    const shapes = [
      { id: 'arrow', label: '↗ Arrow' },
      { id: 'line', label: '╱ Line' },
      { id: 'rect', label: '▭ Box' },
      { id: 'ellipse', label: '◯ Circle' },
    ];
    shapes.forEach(s => {
      const b = document.createElement('button');
      b.className = `opt-pill${annotator.shapeKind === s.id ? ' active' : ''}`;
      b.textContent = s.label;
      b.onclick = () => { annotator.shapeKind = s.id; renderToolOptions(); };
      elToolOptions.appendChild(b);
    });
    PEN_COLORS.slice(0, 5).forEach(c => {
      const sw = document.createElement('button');
      sw.className = `swatch${annotator.shapeColor === c.hex ? ' active' : ''}`;
      sw.style.background = c.hex;
      sw.onclick = () => { annotator.shapeColor = c.hex; renderToolOptions(); };
      elToolOptions.appendChild(sw);
    });
  } else if (t === 'stamp') {
    STUDY_STAMPS.forEach((s, i) => {
      const b = document.createElement('button');
      b.className = `opt-pill${annotator.stampIndex === i ? ' active' : ''}`;
      b.textContent = s.label;
      b.style.color = s.color;
      b.onclick = () => { annotator.stampIndex = i; renderToolOptions(); };
      elToolOptions.appendChild(b);
    });
  } else if (t === 'mask') {
    const btnQuickAns = document.createElement('button');
    btnQuickAns.className = 'opt-pill active';
    btnQuickAns.textContent = '⚡ Mask Bottom Ans';
    btnQuickAns.title = 'Place an interactive reveal-on-click curtain over the bottom Ans strip';
    btnQuickAns.onclick = () => {
      if (!requireSignedIn('add answer masks')) return;
      annotator.addQuickAnsBarMask(mainReader.currentPage);
      showToast('Covered bottom Ans bar! Click it in Read mode to peek.', 'success');
    };
    const btnRevealAll = document.createElement('button');
    btnRevealAll.className = 'opt-pill';
    btnRevealAll.textContent = '👁 Reveal All';
    btnRevealAll.onclick = () => annotator.setAllMasksRevealed(mainReader.currentPage, true);
    const btnHideAll = document.createElement('button');
    btnHideAll.className = 'opt-pill';
    btnHideAll.textContent = '🙈 Hide All';
    btnHideAll.onclick = () => annotator.setAllMasksRevealed(mainReader.currentPage, false);
    const tip = document.createElement('span');
    tip.className = 'opt-label';
    tip.textContent = 'Or drag any area to hide';
    elToolOptions.append(btnQuickAns, btnRevealAll, btnHideAll, tip);
  } else if (t === 'laser') {
    elToolOptions.innerHTML = `<span class="opt-label">Hold & move pointer on page to highlight live with a fading presentation laser.</span>`;
  }
}

function selectTool(tool) {
  annotator.setTool(tool);
  document.querySelectorAll('.tool-btn').forEach(b => b.classList.toggle('active', b.dataset.tool === tool));
  renderToolOptions();
  hideTextHlPopover();
  // Auto-open the annotation toolbar when selecting a drawing tool via shortcut!
  if (tool !== 'select') {
    const tb = document.getElementById('anno-toolbar');
    const btn = document.getElementById('btn-toggle-annotate');
    if (tb) tb.classList.remove('collapsed-desktop');
    if (btn) btn.classList.add('active');
  }
}

// ==================== PDF TEXT-SELECTION HIGHLIGHT POPOVER ====================
let pendingSelectionInfo = null;

function hideTextHlPopover() {
  elTextHlPopover.classList.add('hidden');
  pendingSelectionInfo = null;
}

document.addEventListener('mouseup', () => {
  if (elReaderView.classList.contains('hidden') || annotator.tool !== 'select') return;
  const sel = window.getSelection();
  if (!sel || sel.isCollapsed || !sel.toString().trim()) {
    hideTextHlPopover();
    return;
  }
  const range = sel.getRangeAt(0);
  const anchorEl = range.commonAncestorContainer.nodeType === 1
    ? range.commonAncestorContainer
    : range.commonAncestorContainer.parentElement;
  const pageWrapper = anchorEl?.closest?.('#primary-pane .page-wrapper');
  if (!pageWrapper) {
    hideTextHlPopover();
    return;
  }

  const pageNum = parseInt(pageWrapper.dataset.page, 10);
  const pageRect = pageWrapper.getBoundingClientRect();
  const clientRects = Array.from(range.getClientRects()).filter(r => r.width > 2 && r.height > 2);
  if (clientRects.length === 0) return;

  const normRects = clientRects.map(r => ({
    x: Math.max(0, (r.left - pageRect.left) / pageRect.width),
    y: Math.max(0, (r.top - pageRect.top) / pageRect.height),
    w: Math.min(1, r.width / pageRect.width),
    h: Math.min(1, r.height / pageRect.height),
  }));

  const first = clientRects[0];
  pendingSelectionInfo = { pageNum, rects: normRects, text: sel.toString().trim() };
  elTextHlPopover.style.left = `${Math.max(12, Math.min(window.innerWidth - 220, first.left))}px`;
  elTextHlPopover.style.top = `${Math.max(60, first.top - 46)}px`;
  elTextHlPopover.classList.remove('hidden');
});

elTextHlPopover.querySelectorAll('.hl-dot').forEach(btn => {
  btn.onmousedown = ev => {
    ev.preventDefault();
    if (!pendingSelectionInfo) return;
    if (!requireSignedIn('highlight text')) { hideTextHlPopover(); return; }
    const { pageNum, rects, text } = pendingSelectionInfo;
    annotator.addTextHighlight(pageNum, rects, btn.dataset.hlColor, text);
    window.getSelection()?.removeAllRanges();
    hideTextHlPopover();
    showToast('Text highlighted & saved', 'success');
  };
});

// ==================== MATH / TEXT NOTE EDITOR MODAL ====================
const elMathModal = document.getElementById('math-editor-modal');
const elMathInput = document.getElementById('math-editor-input');
const elMathColor = document.getElementById('math-editor-color');
const elMathSize = document.getElementById('math-editor-size');
const elMathBg = document.getElementById('math-editor-bg');
const elMathPreview = document.getElementById('math-editor-preview');
const elMathDelete = document.getElementById('btn-math-delete');

function updateMathPreview() {
  elMathPreview.textContent = elMathInput.value || 'Type text or $LaTeX$ math above...';
  elMathPreview.style.color = elMathColor.value;
  elMathPreview.style.fontSize = `${elMathSize.value}px`;
  renderMathInElementSafe(elMathPreview);
}

function openMathEditorModal(ctx) {
  appState.mathEditCtx = ctx;
  const ex = ctx.existing;
  document.getElementById('math-modal-title').textContent = ex ? 'Edit Text / Math Formula Note' : 'Add Text / Math Formula Note';
  elMathInput.value = ex ? ex.text : '';
  elMathColor.value = ex ? (ex.color || '#17324F') : '#17324F';
  elMathSize.value = String(ex ? (ex.fontSize || 16) : 16);
  elMathBg.checked = ex ? (ex.hasBg !== false) : true;
  elMathDelete.classList.toggle('hidden', !ex);
  elMathModal.classList.remove('hidden');
  updateMathPreview();
  setTimeout(() => elMathInput.focus(), 30);
}

elMathInput.oninput = updateMathPreview;
elMathColor.onchange = updateMathPreview;
elMathSize.onchange = updateMathPreview;

document.getElementById('math-quick-bar').querySelectorAll('button').forEach(btn => {
  btn.onclick = () => {
    const snippet = btn.dataset.insert;
    const s = elMathInput.selectionStart;
    const e = elMathInput.selectionEnd;
    elMathInput.value = elMathInput.value.slice(0, s) + snippet + elMathInput.value.slice(e);
    elMathInput.focus();
    elMathInput.setSelectionRange(s + snippet.length, s + snippet.length);
    updateMathPreview();
  };
});

document.getElementById('btn-math-save').onclick = () => {
  const ctx = appState.mathEditCtx;
  const text = elMathInput.value.trim();
  if (!ctx || !text) {
    elMathModal.classList.add('hidden');
    return;
  }
  annotator.addOrUpdateTextBox(ctx.pageNum, {
    id: ctx.existing?.id,
    x: ctx.x,
    y: ctx.y,
    text,
    color: elMathColor.value,
    fontSize: parseInt(elMathSize.value, 10) || 16,
    hasBg: elMathBg.checked,
  });
  elMathModal.classList.add('hidden');
};

elMathDelete.onclick = () => {
  const ctx = appState.mathEditCtx;
  if (ctx?.existing) {
    annotator.deleteTextBox(ctx.pageNum, ctx.existing.id);
  }
  elMathModal.classList.add('hidden');
};

// ==================== EXPORT ANNOTATED PDF & BACKUP ====================
const elExportModal = document.getElementById('export-modal');
const elExportName = document.getElementById('export-filename');
const elExportProg = document.getElementById('export-progress');
const elExportBar = document.getElementById('export-progress-bar');
const elExportText = document.getElementById('export-progress-text');

function openExportModal() {
  if (!appState.currentDoc) return;
  const base = appState.currentDoc.fileName.replace(/\.pdf$/i, '');
  elExportName.value = `${base}_Annotated.pdf`;
  elExportProg.classList.add('hidden');
  elExportModal.classList.remove('hidden');
}

async function runPdfExport(mode) {
  if (!appState.currentDoc) return;
  await saveCurrentAnnotations(true);

  elExportProg.classList.remove('hidden');
  elExportBar.style.width = '5%';
  elExportText.textContent = 'Starting PDF export...';

  try {
    const isTeacher = appState.user?.role === 'teacher' && !appState.inspectStudentEmail;
    const includeTeacher = isTeacher ? true : (document.getElementById('export-include-teacher')?.checked ?? true);
    const bytes = await generateAnnotatedPdfBytes({
      pdfUrl: backend.getDocUrl(appState.currentDoc),
      annotationDoc: annotator.getDocData(),
      teacherAnnotationDoc: isTeacher ? null : annotator.getLockedTeacherData(),
      includeTeacher,
      includePersonal: Boolean(appState.user),
      includeSticky: document.getElementById('export-include-sticky').checked,
      includeMasks: document.getElementById('export-include-masks').checked,
      onProgress: (pct, msg) => {
        elExportBar.style.width = `${pct}%`;
        elExportText.textContent = msg;
      },
    });

    const filename = (elExportName.value.trim() || 'Annotated_Notes.pdf').replace(/(\.pdf)?$/i, '.pdf');

    if (mode === 'disk') {
      const resp = await fetch(`/api/save-export-pdf?filename=${encodeURIComponent(filename)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/pdf' },
        body: bytes,
      });
      if (!resp.ok) throw new Error(`Disk save failed (${resp.status})`);
      const out = await resp.json();
      if (appState.catalog) appState.catalog.exports = out.exports;
      showToast(`Saved "${out.fileName}" to saved_data/exports/!`, 'success');
      elExportModal.classList.add('hidden');
    } else {
      const blob = new Blob([bytes], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      showToast(`Downloaded "${filename}"!`, 'success');
      elExportModal.classList.add('hidden');
    }
  } catch (err) {
    console.error(err);
    elExportText.textContent = `Error: ${err.message}`;
    showToast(`Export error: ${err.message}`, 'error');
  }
}

// ==================== STUDY / EXAM TIMER ====================
function formatTimer(secs) {
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function updateTimerDisplay() {
  document.getElementById('timer-clock').textContent = formatTimer(appState.timerSeconds);
  const mini = document.getElementById('timer-mini-display');
  mini.textContent = appState.timerInterval ? formatTimer(appState.timerSeconds) : '';
}

function toggleTimerRun() {
  const btn = document.getElementById('btn-timer-start');
  if (appState.timerInterval) {
    clearInterval(appState.timerInterval);
    appState.timerInterval = null;
    btn.textContent = 'Resume';
    updateTimerDisplay();
  } else {
    btn.textContent = 'Pause';
    appState.timerInterval = setInterval(() => {
      if (appState.timerSeconds > 0) {
        appState.timerSeconds--;
        updateTimerDisplay();
      } else {
        clearInterval(appState.timerInterval);
        appState.timerInterval = null;
        btn.textContent = 'Start';
        showToast('⏰ Time is up! Great study session!', 'success');
      }
    }, 1000);
    updateTimerDisplay();
  }
}

// ==================== HELPER UI CONTROLS ====================
function updateFloatTurnButtons() {
  const show = mainReader.viewMode !== 'scroll';
  document.getElementById('float-prev').classList.toggle('hidden', !show);
  document.getElementById('float-next').classList.toggle('hidden', !show);
}

// ==================== WIRE ALL EVENTS ====================
function wireEvents() {
  // Clean Library & Reader Overflow Popover Menus
  const libMoreBtn = document.getElementById('btn-lib-more');
  const libMorePop = document.getElementById('lib-more-popover');
  const readerMoreBtn = document.getElementById('btn-reader-more');
  const readerMorePop = document.getElementById('reader-more-popover');
  const closeMenuPopovers = () => {
    libMorePop?.classList.add('hidden');
    readerMorePop?.classList.add('hidden');
  };
  libMoreBtn?.addEventListener('click', ev => {
    ev.stopPropagation();
    const opening = libMorePop.classList.contains('hidden');
    closeMenuPopovers();
    if (opening) libMorePop.classList.remove('hidden');
  });
  readerMoreBtn?.addEventListener('click', ev => {
    ev.stopPropagation();
    const opening = readerMorePop.classList.contains('hidden');
    closeMenuPopovers();
    if (opening) readerMorePop.classList.remove('hidden');
  });
  document.addEventListener('click', ev => {
    if (!ev.target.closest('.popover-anchor')) closeMenuPopovers();
  });
  libMorePop?.querySelectorAll('.menu-pop-item').forEach(b => b.addEventListener('click', closeMenuPopovers));
  readerMorePop?.querySelectorAll('.menu-pop-item').forEach(b => b.addEventListener('click', () => {
    if (b.id !== 'btn-mastery' && b.id !== 'btn-toggle-teacher-layer') closeMenuPopovers();
  }));

  // Clean ✎ Annotate Toggle Button (Desktop distraction-free Read Mode <-> Annotate Mode)
  const btnToggleAnnotate = document.getElementById('btn-toggle-annotate');
  const btnDoneAnnotate = document.getElementById('btn-done-annotate');
  const setAnnotateBarOpen = open => {
    const tb = document.getElementById('anno-toolbar');
    if (!tb) return;
    tb.classList.toggle('collapsed-desktop', !open);
    btnToggleAnnotate?.classList.toggle('active', open);
    if (open && annotator.tool === 'select') selectTool('pen');
    else if (!open) selectTool('select');
  };
  btnToggleAnnotate?.addEventListener('click', () => {
    const tb = document.getElementById('anno-toolbar');
    setAnnotateBarOpen(tb.classList.contains('collapsed-desktop'));
  });
  btnDoneAnnotate?.addEventListener('click', () => setAnnotateBarOpen(false));

  // Library search & filters
  elLibSearch.oninput = () => {
    appState.searchQuery = elLibSearch.value;
    renderLibrary();
  };
  document.querySelectorAll('[data-lib-filter]').forEach(btn => {
    btn.onclick = () => {
      appState.libFilter = btn.dataset.libFilter;
      document.querySelectorAll('[data-lib-filter]').forEach(b => b.classList.toggle('active', b === btn));
      renderLibrary();
    };
  });
  document.getElementById('btn-theme-lib').onclick = cycleTheme;
  document.getElementById('btn-theme-reader').onclick = cycleTheme;
  document.getElementById('btn-refresh-lib').onclick = async () => {
    await fetchCatalog(true);
    renderLibrary();
    showToast('Rescanned all 4 note folders!', 'success');
  };

  // Back to Library (from Reader or HTML Viewer)
  document.getElementById('btn-back-library').onclick = async () => {
    if (appState.dirty) await saveCurrentAnnotations(true);
    if (appState.splitOpen) closeSplitCompanion();
    appState.inspectStudentEmail = null;
    appState.inspectStudentName = null;
    updateInspectBanner();
    elReaderView.classList.add('hidden');
    elHtmlView.classList.add('hidden');
    elLibraryView.classList.remove('hidden');
    renderLibrary();
  };
  document.getElementById('btn-html-back').onclick = () => {
    elHtmlView.classList.add('hidden');
    elLibraryView.classList.remove('hidden');
    renderLibrary();
  };
  document.getElementById('btn-html-portal').onclick = () => {
    openKingsRawPage('index.html', 'PORTAL', 'KINGS Academy Interactive Portal');
  };

  // Inspect Banner actions (Teacher inspecting student notes)
  document.getElementById('btn-inspect-back-admin').onclick = () => {
    appState.inspectStudentEmail = null;
    appState.inspectStudentName = null;
    updateInspectBanner();
    openAdminCentre('students');
  };
  document.getElementById('btn-inspect-exit').onclick = async () => {
    appState.inspectStudentEmail = null;
    appState.inspectStudentName = null;
    updateInspectBanner();
    if (appState.currentDoc) {
      await openDocument(appState.currentDoc.id, { keepPage: mainReader.currentPage });
      showToast('Exited Student Inspect Mode — back to Teacher Master Layer.', 'info');
    }
  };

  // Guest Gate Sign-In buttons
  document.getElementById('btn-gate-student')?.addEventListener('click', () => openAuthModal('student'));
  document.getElementById('btn-gate-teacher')?.addEventListener('click', () => openAuthModal('teacher'));

  // Sidebar toggle & tabs
  document.getElementById('btn-toggle-sidebar').onclick = () => {
    elReaderSidebar.classList.toggle('collapsed');
    setTimeout(() => {
      if (mainReader.scaleMode !== 'custom') {
        mainReader.computeAutoScale();
        mainReader.rebuildLayout();
      }
    }, 200);
  };
  document.querySelectorAll('.sb-tab').forEach(tab => {
    tab.onclick = () => {
      document.querySelectorAll('.sb-tab').forEach(t => t.classList.toggle('active', t === tab));
      document.querySelectorAll('.sb-pane').forEach(p => p.classList.toggle('active', p.id === `sb-pane-${tab.dataset.sb}`));
    };
  });

  // PDF Page Navigation
  document.getElementById('btn-prev-page').onclick = () => mainReader.prevPage();
  document.getElementById('btn-next-page').onclick = () => mainReader.nextPage();
  document.getElementById('float-prev').onclick = () => mainReader.prevPage();
  document.getElementById('float-next').onclick = () => mainReader.nextPage();
  elPageInput.onchange = () => {
    const val = parseInt(elPageInput.value, 10);
    if (!Number.isNaN(val)) mainReader.goToPage(val);
  };

  // View Mode Switcher (Single / Book 2-Page Spread / Vertical Scroll)
  document.querySelectorAll('#view-mode-group .seg-btn').forEach(btn => {
    btn.onclick = async () => {
      document.querySelectorAll('#view-mode-group .seg-btn').forEach(b => b.classList.toggle('active', b === btn));
      await mainReader.setViewMode(btn.dataset.mode);
      elZoomReadout.textContent = `${Math.round(mainReader.scale * 100)}%`;
      updateFloatTurnButtons();
    };
  });

  // Zoom controls
  document.getElementById('btn-zoom-in').onclick = () => mainReader.setScale(mainReader.scale + 0.15, 'custom');
  document.getElementById('btn-zoom-out').onclick = () => mainReader.setScale(mainReader.scale - 0.15, 'custom');
  elZoomReadout.onclick = () => {
    const nextMode = mainReader.scaleMode === 'fit-width' ? 'fit-page' : 'fit-width';
    mainReader.setScale(mainReader.scale, nextMode);
    showToast(nextMode === 'fit-page' ? 'Fit Full Page' : 'Fit Comfortable Width');
  };

  // Split-Screen Companion Solutions
  elSplitBtn.onclick = () => {
    if (appState.splitOpen) closeSplitCompanion();
    else openSplitCompanion();
  };
  document.getElementById('btn-close-split').onclick = closeSplitCompanion;
  elCompanionSelect.onchange = () => openSplitCompanion(elCompanionSelect.value);
  document.getElementById('comp-prev').onclick = () => companionReader.prevPage();
  document.getElementById('comp-next').onclick = () => companionReader.nextPage();
  document.getElementById('comp-zoom-in').onclick = () => companionReader.setScale(companionReader.scale + 0.12, 'custom');
  document.getElementById('comp-zoom-out').onclick = () => companionReader.setScale(companionReader.scale - 0.12, 'custom');

  // Draggable split pane resizer
  let resizingSplit = false;
  elSplitResizer.onpointerdown = ev => {
    resizingSplit = true;
    elSplitResizer.setPointerCapture(ev.pointerId);
  };
  elSplitResizer.onpointermove = ev => {
    if (!resizingSplit) return;
    const totalW = document.querySelector('.reader-body').clientWidth;
    const rightW = Math.max(300, Math.min(totalW * 0.65, window.innerWidth - ev.clientX));
    elCompanionPane.style.width = `${rightW}px`;
  };
  elSplitResizer.onpointerup = ev => {
    if (!resizingSplit) return;
    resizingSplit = false;
    try { elSplitResizer.releasePointerCapture(ev.pointerId); } catch {}
    mainReader.computeAutoScale();
    mainReader.rebuildLayout();
    companionReader.computeAutoScale();
    companionReader.rebuildLayout();
  };

  // Bookmark & Mastery & Save & Export
  elBookmarkBtn.onclick = toggleBookmarkCurrentPage;
  elMasteryBtn.onclick = cycleMastery;
  document.getElementById('btn-save-now').onclick = () => saveCurrentAnnotations(false);
  document.getElementById('btn-export-pdf').onclick = openExportModal;
  document.getElementById('btn-export-save-disk').onclick = () => runPdfExport('disk');
  document.getElementById('btn-export-download').onclick = () => runPdfExport('download');
  document.getElementById('btn-export-json-doc').onclick = () => {
    const data = annotator.getDocData();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${appState.currentDoc.fileName.replace(/\.pdf$/i, '')}_annotations.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 3000);
  };

  // Tool Buttons
  document.querySelectorAll('.tool-btn').forEach(btn => {
    btn.onclick = () => selectTool(btn.dataset.tool);
  });
  document.getElementById('btn-undo').onclick = () => annotator.undo();
  document.getElementById('btn-redo').onclick = () => annotator.redo();
  document.getElementById('btn-toggle-annotations').onclick = ev => {
    const next = !annotator.annotationsVisible;
    annotator.setVisibility(next);
    ev.currentTarget.classList.toggle('active', !next);
    showToast(next ? 'Annotations visible' : 'Annotations hidden');
  };
  document.getElementById('btn-clear-page').onclick = () => {
    if (!requireSignedIn('clear your marks')) return;
    const label = appState.user?.role === 'teacher' ? 'Teacher Master marks' : 'your personal marks';
    if (!confirm(`Clear all ${label} on Page ${mainReader.currentPage}?`)) return;
    annotator.clearPage(mainReader.currentPage);
    showToast(`Cleared ${label} on Page ${mainReader.currentPage}`);
  };

  // Unified Interactive Studio Dock (Graph | Math | Practice | Scratchpad)
  elInteractiveDockBtn.onclick = () => {
    if (appState.dockOpen) closeInteractiveDock();
    else openInteractiveDock(appState.activeDockTab);
  };
  document.getElementById('btn-close-dock').onclick = closeInteractiveDock;
  document.querySelectorAll('.dock-tab').forEach(tab => {
    tab.onclick = () => switchDockTab(tab.dataset.dockTab);
  });

  // Reading Focus Ruler (tracks cursor vertically across formulas/lines)
  const toggleFocusRuler = () => {
    appState.focusRulerOn = !appState.focusRulerOn;
    elFocusRulerOverlay.classList.toggle('hidden', !appState.focusRulerOn);
    elFocusRulerBtn.classList.toggle('active', appState.focusRulerOn);
    showToast(appState.focusRulerOn ? 'Focus Reading Ruler ON (move mouse to guide)' : 'Focus Reading Ruler OFF');
  };
  elFocusRulerBtn.onclick = toggleFocusRuler;
  document.getElementById('primary-pane').addEventListener('pointermove', ev => {
    if (!appState.focusRulerOn) return;
    const rect = document.getElementById('primary-pane').getBoundingClientRect();
    const y = Math.max(0, Math.min(rect.height - 76, ev.clientY - rect.top - 38));
    elFocusRulerOverlay.querySelector('.focus-ruler-top').style.height = `${y}px`;
  });

  // Spotlight Command Palette (Cmd/Ctrl+K)
  const cmdModal = document.getElementById('cmd-palette-modal');
  const cmdInput = document.getElementById('cmd-palette-input');
  const cmdResults = document.getElementById('cmd-palette-results');
  let cmdItems = [];
  let cmdSelected = 0;

  const openCommandPalette = () => {
    cmdModal.classList.remove('hidden');
    cmdInput.value = '';
    renderCommandResults('');
    setTimeout(() => cmdInput.focus(), 20);
  };

  const renderCommandResults = query => {
    const q = query.trim().toLowerCase();
    const inReader = !elReaderView.classList.contains('hidden');
    const quickActions = [
      ...(isTeacherRole() ? [{ badge: 'ADMIN', title: 'Open 🛡️ Admin Centre · 管理中心', sub: 'Students, Content & Policies', run: () => openAdminCentre('overview') }] : []),
      { badge: 'LAB', title: 'Open Interactive Graph & Calculus Lab', sub: 'Plot, Sliders, Tangent, ∫', run: () => { if (inReader) openInteractiveDock('graph'); else openDocument(appState.catalog.state?.lastOpenedDocId || appState.catalog.shelves[0]?.chapters[0]?.docs[0]?.id, { openDockTab: 'graph' }); } },
      { badge: 'LAB', title: 'Open Matrix, Quadratic & 3D Vector Lab', sub: 'det, A⁻¹, AX=b, 3D Vec', run: () => { if (inReader) openInteractiveDock('math'); else openDocument(appState.catalog.state?.lastOpenedDocId || appState.catalog.shelves[1]?.chapters[10]?.docs[0]?.id || appState.catalog.shelves[0]?.chapters[0]?.docs[0]?.id, { openDockTab: 'math' }); } },
      { badge: 'STUDY', title: 'Open 3D Flashcards & HKDSE Quick Drill', sub: 'Active Recall + Quiz XP', run: () => { if (inReader) openInteractiveDock('practice'); else openDocument(appState.catalog.state?.lastOpenedDocId || appState.catalog.shelves[0]?.chapters[0]?.docs[0]?.id, { openDockTab: 'practice' }); } },
      { badge: 'PAD', title: 'Open Page Math Scratchpad', sub: 'Graph / Ruled Paper', run: () => { if (inReader) openInteractiveDock('scratchpad'); else openDocument(appState.catalog.state?.lastOpenedDocId || appState.catalog.shelves[0]?.chapters[0]?.docs[0]?.id, { openDockTab: 'scratchpad' }); } },
      { badge: 'THEME', title: 'Switch Reading Theme (Paper / Sepia / Dark)', sub: 'Appearance', run: () => cycleTheme() },
    ];
    if (inReader) {
      quickActions.push(
        { badge: 'VIEW', title: 'Toggle Split-Screen Solutions', sub: 'Side-by-Side', run: () => (appState.splitOpen ? closeSplitCompanion() : openSplitCompanion()) },
        { badge: 'VIEW', title: 'Toggle Reading Focus Ruler', sub: 'Shortcut R', run: () => toggleFocusRuler() },
        { badge: 'TOOL', title: 'Quick-Mask Bottom Answer Bar', sub: 'Self-Test Mode', run: () => { annotator.addQuickAnsBarMask(mainReader.currentPage); showToast('Bottom Ans bar hidden!', 'success'); } }
      );
    }

    const chapterMatches = [];
    for (const s of appState.catalog?.shelves || []) {
      for (const ch of s.chapters) {
        if (isChapterHiddenForCurrentUser(ch)) continue;
        const hay = `${ch.label} ${ch.titleEn} ${ch.titleZh} ${ch.strand}`.toLowerCase();
        if (!q || hay.includes(q)) {
          const visDocs = getVisibleDocsForChapter(ch);
          const primary = ch.shelf === 'kings'
            ? (visDocs.find(d => d.isHtml) || visDocs[0])
            : (visDocs.find(d => d.isPdf && !isSolutionDoc(d)) || visDocs[0]);
          if (primary) {
            chapterMatches.push({
              badge: ch.label,
              title: `${ch.titleEn}${ch.titleZh ? ' · ' + ch.titleZh : ''}`,
              sub: s.titleEn,
              run: () => openDocument(primary.id),
            });
          }
        }
      }
    }

    const actionMatches = quickActions.filter(a => !q || `${a.badge} ${a.title} ${a.sub}`.toLowerCase().includes(q));
    cmdItems = [...actionMatches, ...chapterMatches].slice(0, 18);
    cmdSelected = 0;

    cmdResults.innerHTML = cmdItems.length === 0
      ? '<div style="padding:18px;text-align:center;color:var(--text-muted)">No matching chapters or tools</div>'
      : cmdItems.map((it, idx) => `
          <div class="cmd-item${idx === 0 ? ' selected' : ''}" data-cmd-idx="${idx}">
            <div class="cmd-item-left">
              <span class="cmd-item-badge">${it.badge}</span>
              <span class="cmd-item-title">${it.title}</span>
            </div>
            <span class="cmd-item-sub">${it.sub}</span>
          </div>
        `).join('');

    cmdResults.querySelectorAll('.cmd-item').forEach(el => {
      el.onclick = () => {
        const idx = parseInt(el.dataset.cmdIdx, 10);
        cmdModal.classList.add('hidden');
        cmdItems[idx]?.run();
      };
    });
  };

  document.getElementById('btn-cmd-palette-lib').onclick = openCommandPalette;
  cmdInput.oninput = () => renderCommandResults(cmdInput.value);
  cmdInput.onkeydown = e => {
    if (e.key === 'Escape') { cmdModal.classList.add('hidden'); return; }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      cmdSelected = Math.min(cmdItems.length - 1, cmdSelected + 1);
      cmdResults.querySelectorAll('.cmd-item').forEach((el, i) => el.classList.toggle('selected', i === cmdSelected));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      cmdSelected = Math.max(0, cmdSelected - 1);
      cmdResults.querySelectorAll('.cmd-item').forEach((el, i) => el.classList.toggle('selected', i === cmdSelected));
    } else if (e.key === 'Enter' && cmdItems[cmdSelected]) {
      e.preventDefault();
      cmdModal.classList.add('hidden');
      cmdItems[cmdSelected].run();
    }
  };
  document.addEventListener('keydown', e => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      if (cmdModal.classList.contains('hidden')) openCommandPalette();
      else cmdModal.classList.add('hidden');
    } else if (!e.metaKey && !e.ctrlKey && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) {
      if (!elReaderView.classList.contains('hidden')) {
        if (e.key.toLowerCase() === 'r') toggleFocusRuler();
        else if (e.key.toLowerCase() === 'i') {
          if (appState.dockOpen) closeInteractiveDock();
          else openInteractiveDock(appState.activeDockTab);
        }
      }
    }
  });

  document.querySelectorAll('[data-sp-color]').forEach(sw => {
    sw.onclick = () => {
      scratchpad.color = sw.dataset.spColor;
      scratchpad.eraser = false;
      document.getElementById('sp-eraser-btn').classList.remove('active');
      document.querySelectorAll('[data-sp-color]').forEach(s => s.classList.toggle('active', s === sw));
    };
  });
  document.getElementById('sp-eraser-btn').onclick = ev => {
    scratchpad.eraser = !scratchpad.eraser;
    ev.currentTarget.classList.toggle('active', scratchpad.eraser);
  };
  document.getElementById('sp-undo-btn').onclick = () => scratchpad.undo();
  document.getElementById('sp-clear-btn').onclick = () => scratchpad.clear();
  document.getElementById('sp-toggle-preview').onclick = () => {
    const pv = document.getElementById('sp-math-preview');
    pv.classList.toggle('hidden');
    scratchpad.updatePreview();
  };

  // In-PDF Full-Text Search
  const runPdfSearch = async () => {
    const q = document.getElementById('pdf-search-input').value.trim();
    const status = document.getElementById('pdf-search-status');
    const resultsEl = document.getElementById('pdf-search-results');
    if (!q) return;
    resultsEl.innerHTML = '';
    status.textContent = 'Searching pages...';
    const hits = await mainReader.searchAllPages(q, (p, total) => {
      status.textContent = `Scanning page ${p} / ${total}...`;
    });
    status.textContent = hits.length > 0 ? `Found matches on ${hits.length} page(s)` : 'No matches found.';
    const safeQ = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp(`(${safeQ})`, 'gi');
    for (const h of hits) {
      const div = document.createElement('div');
      div.className = 'search-hit';
      const esc = h.snippet.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      div.innerHTML = `
        <div class="index-item-head"><span>Page ${h.page}</span><span>${h.count} hit(s)</span></div>
        <div class="index-item-body">${esc.replace(re, '<mark>$1</mark>')}</div>
      `;
      div.onclick = () => mainReader.goToPage(h.page);
      resultsEl.appendChild(div);
    }
  };
  document.getElementById('btn-pdf-search').onclick = runPdfSearch;
  document.getElementById('pdf-search-input').onkeydown = e => { if (e.key === 'Enter') runPdfSearch(); };

  // Timer controls
  const timerPop = document.getElementById('timer-popover');
  document.getElementById('btn-timer-toggle').onclick = () => timerPop.classList.toggle('hidden');
  document.getElementById('btn-close-timer').onclick = () => timerPop.classList.add('hidden');
  document.getElementById('btn-timer-start').onclick = toggleTimerRun;
  document.getElementById('btn-timer-reset').onclick = () => {
    clearInterval(appState.timerInterval);
    appState.timerInterval = null;
    appState.timerSeconds = appState.timerInitial;
    document.getElementById('btn-timer-start').textContent = 'Start';
    updateTimerDisplay();
  };
  document.querySelectorAll('[data-timer-mins]').forEach(b => {
    b.onclick = () => {
      clearInterval(appState.timerInterval);
      appState.timerInterval = null;
      appState.timerInitial = parseInt(b.dataset.timerMins, 10) * 60;
      appState.timerSeconds = appState.timerInitial;
      document.getElementById('btn-timer-start').textContent = 'Start';
      updateTimerDisplay();
    };
  });

  // Auth, Role Switching & Admin Centre events
  document.getElementById('btn-account-lib').onclick = () => openAuthModal('student');
  document.getElementById('btn-account-reader').onclick = () => openAuthModal('student');
  document.getElementById('btn-admin-centre').onclick = () => openAdminCentre('overview');
  document.getElementById('btn-admin-reader').onclick = () => openAdminCentre('overview');

  document.querySelectorAll('.auth-tab').forEach(btn => {
    btn.onclick = () => switchAuthRoleTab(btn.dataset.authRole);
  });

  document.getElementById('auth-login-form').onsubmit = async ev => {
    ev.preventDefault();
    const errEl = document.getElementById('auth-error');
    errEl.classList.add('hidden');
    const email = document.getElementById('auth-email').value.trim();
    const name = document.getElementById('auth-name').value.trim();
    const password = document.getElementById('auth-password').value;
    try {
      const res = await backend.login({ email, password, name, roleHint: activeAuthRoleTab });
      appState.user = res.user;
      appState.inspectStudentEmail = null;
      document.getElementById('auth-password').value = '';
      document.getElementById('auth-modal').classList.add('hidden');
      await fetchCatalog(false);
      if (!elReaderView.classList.contains('hidden') && appState.currentDoc) {
        await openDocument(appState.currentDoc.id, { keepPage: mainReader.currentPage });
      } else {
        renderLibrary();
      }
      showToast(
        res.user.role === 'teacher'
          ? `Signed in as Teacher (${res.user.email}) — Full Authorization`
          : `Welcome, ${res.user.name}! Your personal notes layer is active.`,
        'success'
      );
    } catch (err) {
      errEl.textContent = err.message;
      errEl.classList.remove('hidden');
    }
  };

  document.getElementById('btn-logout').onclick = async () => {
    if (appState.dirty) await saveCurrentAnnotations(true);
    await backend.logout();
    appState.user = null;
    appState.inspectStudentEmail = null;
    appState.inspectStudentName = null;
    updateInspectBanner();
    document.getElementById('auth-modal').classList.add('hidden');
    elAdminView.classList.add('hidden');
    elHtmlView.classList.add('hidden');
    await fetchCatalog(false);
    if (!elReaderView.classList.contains('hidden') && appState.currentDoc) {
      if (getSettings().allowGuestViewing === false) {
        elReaderView.classList.add('hidden');
        elLibraryView.classList.remove('hidden');
        renderLibrary();
      } else {
        await openDocument(appState.currentDoc.id, { keepPage: mainReader.currentPage });
      }
    } else {
      elLibraryView.classList.remove('hidden');
      renderLibrary();
    }
    showToast('Signed out (Guest Read-Only mode)', 'info');
  };

  document.getElementById('btn-change-pw').onclick = async () => {
    const oldPw = document.getElementById('auth-old-pw').value;
    const newPw = document.getElementById('auth-new-pw').value;
    try {
      await backend.changePassword(oldPw, newPw);
      document.getElementById('auth-old-pw').value = '';
      document.getElementById('auth-new-pw').value = '';
      showToast('Password / PIN updated!', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  // Teacher Master Layer visibility toggle (for Students & Guests)
  document.getElementById('btn-toggle-teacher-layer').onclick = ev => {
    const next = !annotator.teacherLayerVisible;
    annotator.setTeacherLayerVisible(next);
    ev.currentTarget.classList.toggle('active', next);
    ev.currentTarget.textContent = next ? '👨‍🏫 Teacher Marks: ON' : '👨‍🏫 Teacher Marks: OFF';
  };

  // ==================== MOBILE / TABLET RESPONSIVE DRAWER, BOTTOM BAR & SWIPE ====================
  const elMobileBackdrop = document.getElementById('mobile-backdrop');
  const elMobileMoreSheet = document.getElementById('mobile-more-sheet');
  const elAnnoToolbar = document.getElementById('anno-toolbar');

  const syncMobileBackdrop = () => {
    const isNarrow = window.innerWidth <= 1024;
    const sidebarOpen = isNarrow && !elReaderSidebar.classList.contains('collapsed');
    const sheetOpen = !elMobileMoreSheet.classList.contains('hidden');
    const dockSheet = isNarrow && appState.dockOpen;
    const splitSheet = isNarrow && appState.splitOpen;
    elMobileBackdrop.classList.toggle('hidden', !(sidebarOpen || sheetOpen || dockSheet || splitSheet));
  };

  const closeAllMobileOverlays = () => {
    if (window.innerWidth <= 1024) elReaderSidebar.classList.add('collapsed');
    elMobileMoreSheet.classList.add('hidden');
    if (window.innerWidth <= 1024 && appState.dockOpen) closeInteractiveDock();
    if (window.innerWidth <= 1024 && appState.splitOpen) closeSplitCompanion();
    elMobileBackdrop.classList.add('hidden');
    document.getElementById('mb-toggle-lab')?.classList.remove('active');
    document.getElementById('mb-toggle-sol')?.classList.remove('active');
  };

  elMobileBackdrop.onclick = closeAllMobileOverlays;
  document.getElementById('btn-toggle-sidebar').addEventListener('click', () => setTimeout(syncMobileBackdrop, 20));
  document.getElementById('btn-close-dock').addEventListener('click', () => {
    document.getElementById('mb-toggle-lab')?.classList.remove('active');
    setTimeout(syncMobileBackdrop, 20);
  });
  document.getElementById('btn-close-split').addEventListener('click', () => {
    document.getElementById('mb-toggle-sol')?.classList.remove('active');
    setTimeout(syncMobileBackdrop, 20);
  });

  // Mobile Bottom Bar buttons
  document.getElementById('mb-prev').onclick = () => mainReader.prevPage();
  document.getElementById('mb-next').onclick = () => mainReader.nextPage();
  document.getElementById('mb-page-jump').onclick = () => {
    const val = prompt(`Jump to page (1 – ${mainReader.numPages}):`, String(mainReader.currentPage));
    const n = parseInt(val, 10);
    if (!Number.isNaN(n)) mainReader.goToPage(n);
  };
  document.getElementById('mb-toggle-tools').onclick = ev => {
    const open = elAnnoToolbar.classList.toggle('mobile-open');
    ev.currentTarget.classList.toggle('active', open);
    if (open && annotator.tool === 'select') selectTool('pen');
    else if (!open) selectTool('select');
  };
  document.getElementById('mb-toggle-lab').onclick = ev => {
    if (appState.dockOpen) {
      closeInteractiveDock();
      ev.currentTarget.classList.remove('active');
    } else {
      if (appState.splitOpen) closeSplitCompanion();
      elMobileMoreSheet.classList.add('hidden');
      openInteractiveDock(appState.activeDockTab);
      ev.currentTarget.classList.add('active');
      document.getElementById('mb-toggle-sol').classList.remove('active');
    }
    syncMobileBackdrop();
  };
  document.getElementById('mb-toggle-sol').onclick = async ev => {
    if (appState.splitOpen) {
      closeSplitCompanion();
      ev.currentTarget.classList.remove('active');
    } else {
      if (appState.dockOpen) closeInteractiveDock();
      elMobileMoreSheet.classList.add('hidden');
      await openSplitCompanion();
      ev.currentTarget.classList.toggle('active', appState.splitOpen);
      document.getElementById('mb-toggle-lab').classList.remove('active');
    }
    syncMobileBackdrop();
  };
  document.getElementById('mb-toggle-more').onclick = () => {
    const opening = elMobileMoreSheet.classList.contains('hidden');
    elMobileMoreSheet.classList.toggle('hidden', !opening);
    if (opening) {
      document.getElementById('mms-mode-lbl').textContent = mainReader.viewMode === 'scroll' ? 'Switch Single' : 'Switch Scroll';
      document.getElementById('mms-teacher-lbl').textContent = annotator.teacherLayerVisible ? 'Teacher: ON' : 'Teacher: OFF';
      document.getElementById('mms-mastery-lbl').textContent = elMasteryBtn.textContent;
    }
    syncMobileBackdrop();
  };
  document.getElementById('btn-close-more-sheet').onclick = () => {
    elMobileMoreSheet.classList.add('hidden');
    syncMobileBackdrop();
  };

  // Mobile More Sheet actions
  const closeMore = () => { elMobileMoreSheet.classList.add('hidden'); syncMobileBackdrop(); };
  document.getElementById('mms-zoom-out').onclick = () => mainReader.setScale(mainReader.scale - 0.14, 'custom');
  document.getElementById('mms-zoom-in').onclick = () => mainReader.setScale(mainReader.scale + 0.14, 'custom');
  document.getElementById('mms-zoom-fit').onclick = () => { mainReader.setScale(mainReader.scale, 'fit-width'); closeMore(); };
  document.getElementById('mms-mode-toggle').onclick = async () => {
    const next = mainReader.viewMode === 'scroll' ? 'single' : 'scroll';
    await mainReader.setViewMode(next);
    updateFloatTurnButtons();
    closeMore();
    showToast(next === 'scroll' ? 'Continuous Scroll Mode' : 'Single Page E-Book Mode');
  };
  document.getElementById('mms-bookmark').onclick = () => { toggleBookmarkCurrentPage(); closeMore(); };
  document.getElementById('mms-mastery').onclick = () => { cycleMastery(); document.getElementById('mms-mastery-lbl').textContent = elMasteryBtn.textContent; };
  document.getElementById('mms-teacher-layer').onclick = () => {
    document.getElementById('btn-toggle-teacher-layer').click();
    document.getElementById('mms-teacher-lbl').textContent = annotator.teacherLayerVisible ? 'Teacher: ON' : 'Teacher: OFF';
  };
  document.getElementById('mms-theme').onclick = () => cycleTheme();
  document.getElementById('mms-ruler').onclick = () => { toggleFocusRuler(); closeMore(); };
  document.getElementById('mms-timer').onclick = () => { closeMore(); document.getElementById('timer-popover').classList.toggle('hidden'); };
  document.getElementById('mms-export').onclick = () => { closeMore(); openExportModal(); };
  document.getElementById('mms-admin').onclick = () => { closeMore(); openAdminCentre('overview'); };
  document.getElementById('mms-sync').onclick = async () => {
    closeMore();
    if (appState.currentDoc) {
      await openDocument(appState.currentDoc.id, { keepPage: mainReader.currentPage });
      showToast('☁ Synced latest cloud notes!', 'success');
    }
  };

  // Touch swipe left/right page turning on mobile/tablet in Read mode
  let swipeX = 0, swipeY = 0;
  const pdfVp = document.getElementById('pdf-viewport');
  pdfVp.addEventListener('touchstart', ev => {
    if (ev.touches.length !== 1 || annotator.tool !== 'select' || mainReader.viewMode === 'scroll') return;
    swipeX = ev.touches[0].clientX;
    swipeY = ev.touches[0].clientY;
  }, { passive: true });
  pdfVp.addEventListener('touchend', ev => {
    if (!swipeX || annotator.tool !== 'select' || mainReader.viewMode === 'scroll') return;
    const dx = ev.changedTouches[0].clientX - swipeX;
    const dy = ev.changedTouches[0].clientY - swipeY;
    swipeX = 0; swipeY = 0;
    if (Math.abs(dx) > 68 && Math.abs(dx) > Math.abs(dy) * 1.8) {
      if (dx < 0) mainReader.nextPage();
      else mainReader.prevPage();
    }
  }, { passive: true });

  // Responsive window resize / iPad orientation change re-fit
  let resizeTimer = null;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      if (!elReaderView.classList.contains('hidden') && appState.currentDoc && mainReader.scaleMode !== 'custom') {
        if (window.innerWidth <= 768 && mainReader.viewMode === 'spread') mainReader.viewMode = 'single';
        mainReader.computeAutoScale();
        mainReader.rebuildLayout();
      }
      if (appState.dockOpen && appState.activeDockTab === 'graph') graphLab.resize();
    }, 240);
  });

  // Cross-Device Auto Re-Sync when switching back to this tab from another device!
  document.addEventListener('visibilitychange', async () => {
    if (document.visibilityState !== 'visible' || appState.dirty || appState.saving) return;
    if (!elReaderView.classList.contains('hidden') && appState.currentDoc && backend.isCloudSynced()) {
      try {
        const layered = await backend.loadAnnotations(appState.currentDoc.id, appState.inspectStudentEmail);
        if (layered.mode === 'teacher') {
          annotator.loadDocData(appState.currentDoc.id, layered.teacherData, { lockedTeacherData: null, readOnlyMode: false });
        } else if (layered.mode === 'student') {
          annotator.loadDocData(appState.currentDoc.id, layered.personalData, { lockedTeacherData: layered.teacherData, readOnlyMode: false });
        } else {
          annotator.loadDocData(appState.currentDoc.id, null, { lockedTeacherData: layered.teacherData, readOnlyMode: true });
        }
        for (const pNum of mainReader.getVisiblePages()) {
          if (mainReader.pageElements.has(pNum)) {
            annotator.renderLockedTeacherLayer(pNum);
            annotator.redrawPage(pNum);
            annotator.renderDomLayer(pNum);
          }
        }
      } catch {}
    }
  });

  // Backup / Restore Modal
  const backupModal = document.getElementById('backup-modal');
  document.getElementById('btn-backup-modal').onclick = () => {
    if (!requireSignedIn('backup or restore your notes')) return;
    backupModal.classList.remove('hidden');
  };
  document.getElementById('btn-download-full-backup').onclick = async () => {
    try {
      const json = await backend.fetchBackup();
      const blob = new Blob([JSON.stringify(json, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `HKDSE_EBook_Backup_${appState.user?.role || 'user'}_${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 3000);
      showToast('Downloaded backup!', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };
  document.getElementById('input-restore-backup').onchange = async e => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const bundle = JSON.parse(await file.text());
      const out = await backend.restoreBackup(bundle);
      await fetchCatalog(false);
      renderLibrary();
      backupModal.classList.add('hidden');
      showToast(`Restored annotations for ${out.restoredDocs} documents!`, 'success');
    } catch (err) {
      showToast(`Restore failed: ${err.message}`, 'error');
    }
    e.target.value = '';
  };

  // Generic modal closers
  document.querySelectorAll('[data-close-modal]').forEach(btn => {
    btn.onclick = () => document.getElementById(btn.dataset.closeModal).classList.add('hidden');
  });
  document.querySelectorAll('.modal-backdrop').forEach(bg => {
    bg.onclick = ev => { if (ev.target === bg) bg.classList.add('hidden'); };
  });

  // Global Keyboard Shortcuts
  document.addEventListener('keydown', e => {
    const tag = document.activeElement?.tagName;
    const isTyping = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';

    // Cmd/Ctrl + S always saves!
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
      if (!elReaderView.classList.contains('hidden')) {
        e.preventDefault();
        saveCurrentAnnotations(false);
      }
      return;
    }

    if (isTyping) return;

    // Universal Esc key handler (modals -> popovers -> HTML/Admin/Reader back to Library)
    if (e.key === 'Escape') {
      const openModal = document.querySelector('.modal-backdrop:not(.hidden)');
      if (openModal) { openModal.classList.add('hidden'); return; }
      const openPop = document.querySelector('.menu-popover:not(.hidden), #timer-popover:not(.hidden)');
      if (openPop) { openPop.classList.add('hidden'); return; }
      if (!elHtmlView.classList.contains('hidden')) {
        document.getElementById('btn-html-back')?.click();
        return;
      }
      if (!elAdminView.classList.contains('hidden')) {
        adminCentre.close();
        return;
      }
      if (!elReaderView.classList.contains('hidden')) {
        const tb = document.getElementById('anno-toolbar');
        if (tb && !tb.classList.contains('collapsed-desktop')) {
          document.getElementById('btn-done-annotate')?.click();
        } else {
          document.getElementById('btn-back-library')?.click();
        }
        return;
      }
    }

    if (!elLibraryView.classList.contains('hidden')) {
      if (e.key === '/') {
        e.preventDefault();
        elLibSearch.focus();
      }
      return;
    }

    // Reader shortcuts
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      if (e.shiftKey) annotator.redo();
      else annotator.undo();
      return;
    }
    if (e.key === 'ArrowRight' || e.key === 'PageDown') {
      if (mainReader.viewMode !== 'scroll') { e.preventDefault(); mainReader.nextPage(); }
    } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
      if (mainReader.viewMode !== 'scroll') { e.preventDefault(); mainReader.prevPage(); }
    } else if (e.key === '=' || e.key === '+') {
      mainReader.setScale(mainReader.scale + 0.12, 'custom');
    } else if (e.key === '-') {
      mainReader.setScale(mainReader.scale - 0.12, 'custom');
    } else {
      const k = e.key.toLowerCase();
      const map = { v: 'select', p: 'pen', h: 'highlighter', e: 'eraser', t: 'text', n: 'sticky', s: 'shape', m: 'stamp', k: 'mask', l: 'laser' };
      if (map[k]) selectTool(map[k]);
      else if (k === 'b') toggleBookmarkCurrentPage();
    }
  });

  // Warn if navigating away with unsaved changes
  window.addEventListener('beforeunload', () => {
    if (appState.dirty && appState.currentDoc) {
      try {
        const blob = new Blob([JSON.stringify(annotator.getDocData())], { type: 'application/json' });
        navigator.sendBeacon(`/api/annotations/${encodeURIComponent(appState.currentDoc.id)}`, blob);
      } catch {}
    }
  });
}

// ==================== BOOT ====================
async function init() {
  wireEvents();
  renderToolOptions();
  updateTimerDisplay();
  try {
    await fetchCatalog(false);
    renderLibrary();
  } catch (err) {
    console.error(err);
    elBookshelfGrid.innerHTML = `<div class="empty-state"><h3>Failed to connect to local server</h3><p>${err.message}</p></div>`;
  }
}

init();
