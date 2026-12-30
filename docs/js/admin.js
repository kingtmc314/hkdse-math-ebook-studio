// Dedicated Responsive Admin Centre Controller (Teacher / Admin Only)
// Tabs:
//  1. Overview (Live Cloud KPIs, Classroom Announcement Broadcaster, Recent Activity)
//  2. Students (Search/Sort/Filter, Pre-Register, Inspect Notes, Reset PIN, Suspend/Unsuspend, Delete, Export CSV)
//  3. Teachers (Co-Teacher / Admin Accounts)
//  4. Content & Visibility (Hide Solutions Toggle, Chapter Lock Grid, Teacher Master Notes Manager)
//  5. Access & Security (Email Domain Whitelist, Self-Registration, Guest Gate, Revoke Sessions, Cloud Backup)

function escHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function fmtDateTime(ms) {
  if (!ms) return 'Never';
  try {
    return new Date(ms).toLocaleString([], {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '—';
  }
}

function fmtRelative(ms) {
  if (!ms) return 'Never';
  const diff = Date.now() - ms;
  if (diff < 60_000) return 'Just now';
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)}m ago`;
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)}h ago`;
  if (diff < 7 * 86_400_000) return `${Math.floor(diff / 86_400_000)}d ago`;
  return fmtDateTime(ms);
}

export class AdminCentreController {
  constructor({
    rootEl,
    backend,
    getCatalog,
    getDocById,
    onSettingsUpdated,
    onOpenDoc,
    onInspectStudentDoc,
    onClose,
    showToast,
  }) {
    this.rootEl = rootEl;
    this.backend = backend;
    this.getCatalog = getCatalog;
    this.getDocById = getDocById;
    this.onSettingsUpdated = onSettingsUpdated;
    this.onOpenDoc = onOpenDoc;
    this.onInspectStudentDoc = onInspectStudentDoc;
    this.onClose = onClose;
    this.showToast = showToast;

    this.activeTab = 'overview';
    this.data = null;
    this.loading = false;

    // Filter state
    this.studentQuery = '';
    this.studentFilter = 'all'; // all | active | suspended
    this.studentSort = 'recent'; // recent | marks | xp | name
    this.chapterSearch = '';
    this.contentShelfFilter = 'all';
    this.showAddStudentForm = false;
  }

  async open(tab = null) {
    if (tab) this.activeTab = tab;
    this.rootEl.classList.remove('hidden');
    await this.refresh();
  }

  close() {
    this.rootEl.classList.add('hidden');
    if (this.onClose) this.onClose();
  }

  async refresh() {
    this.loading = true;
    this.renderShell();
    try {
      this.data = await this.backend.fetchClassroomAdmin();
      if (this.data?.settings && this.onSettingsUpdated) {
        this.onSettingsUpdated(this.data.settings);
      }
    } catch (err) {
      this.data = null;
      this.renderError(err.message);
      this.loading = false;
      return;
    }
    this.loading = false;
    this.renderShell();
  }

  getDocLabel(docId) {
    const doc = this.getDocById(docId);
    if (!doc) return { badge: 'DOC', title: `Document (${docId.slice(0, 8)}…)`, sub: '' };
    return {
      badge: doc.chapterLabel || 'DOC',
      title: `${doc.titleEn}${doc.badge ? ` · ${doc.badge}` : ''}`,
      sub: doc.titleZh || '',
    };
  }

  renderError(msg) {
    const main = this.rootEl.querySelector('#admin-main-content');
    if (!main) return;
    main.innerHTML = `
      <div class="admin-card" style="text-align:center;padding:32px">
        <div style="font-size:32px;margin-bottom:8px">🔒</div>
        <h3 style="margin:0 0 6px">Unable to Load Admin Centre</h3>
        <p style="color:var(--text-muted);margin:0 0 16px">${escHtml(msg)}</p>
        <button class="btn btn-primary btn-sm" id="adm-retry-btn">↻ Retry</button>
      </div>
    `;
    main.querySelector('#adm-retry-btn')?.addEventListener('click', () => this.refresh());
  }

  renderShell() {
    const catalog = this.getCatalog();
    const user = catalog?.user;
    const totalStudents = this.data?.kpis?.totalStudents ?? '…';
    const totalTeachers = this.data?.kpis?.totalTeachers ?? '…';
    const hiddenCnt = (this.data?.settings?.hiddenChapters || []).length;

    const tabs = [
      { id: 'overview', icon: '📊', label: 'Overview', sub: '概覽與公告' },
      { id: 'students', icon: '👩‍🎓', label: 'Students', sub: `${totalStudents} 學生` },
      { id: 'teachers', icon: '👨‍🏫', label: 'Teachers', sub: `${totalTeachers} 教師` },
      { id: 'content', icon: '📚', label: 'Content', sub: hiddenCnt ? `${hiddenCnt} 隱藏` : '筆記權限' },
      { id: 'security', icon: '⚙️', label: 'Security', sub: '存取與備份' },
    ];

    this.rootEl.innerHTML = `
      <header class="admin-header">
        <div class="admin-header-left">
          <button class="icon-btn" id="btn-admin-back" title="Back to Bookshelf">
            <svg viewBox="0 0 20 20" fill="none"><path d="M12.5 5L7.5 10L12.5 15" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
            <span>Library</span>
          </button>
          <div class="admin-title-wrap">
            <div class="admin-title-row">
              <span class="admin-shield-badge">🛡️ ADMIN</span>
              <h1 class="admin-title">Admin Centre · 管理中心</h1>
            </div>
            <p class="admin-subtitle">Signed in as <strong>${escHtml(user?.name || 'Teacher')}</strong> (${escHtml(user?.email || '')}) · Live Supabase Cloud Control</p>
          </div>
        </div>
        <div class="admin-header-right">
          <button class="btn btn-ghost btn-sm" id="btn-admin-refresh" ${this.loading ? 'disabled' : ''}>↻ Refresh</button>
        </div>
      </header>

      <div class="admin-layout">
        <nav class="admin-nav" role="tablist" aria-label="Admin Centre Sections">
          ${tabs.map(t => `
            <button class="admin-nav-btn${this.activeTab === t.id ? ' active' : ''}" data-adm-tab="${t.id}" role="tab" aria-selected="${this.activeTab === t.id}">
              <span class="adm-nav-icon">${t.icon}</span>
              <span class="adm-nav-text">
                <strong>${t.label}</strong>
                <small>${escHtml(t.sub)}</small>
              </span>
            </button>
          `).join('')}
        </nav>

        <main id="admin-main-content" class="admin-main"></main>
      </div>
    `;

    this.rootEl.querySelector('#btn-admin-back').onclick = () => this.close();
    this.rootEl.querySelector('#btn-admin-refresh').onclick = () => this.refresh();
    this.rootEl.querySelectorAll('[data-adm-tab]').forEach(btn => {
      btn.onclick = () => {
        this.activeTab = btn.dataset.admTab;
        this.renderShell();
      };
    });

    const main = this.rootEl.querySelector('#admin-main-content');
    if (this.loading && !this.data) {
      main.innerHTML = `<div class="admin-card" style="text-align:center;padding:36px;color:var(--text-muted)">☁ Loading live Admin Centre telemetry from Supabase...</div>`;
      return;
    }
    if (!this.data) return;

    if (this.activeTab === 'overview') this.renderOverviewTab(main);
    else if (this.activeTab === 'students') this.renderStudentsTab(main);
    else if (this.activeTab === 'teachers') this.renderTeachersTab(main);
    else if (this.activeTab === 'content') this.renderContentTab(main);
    else if (this.activeTab === 'security') this.renderSecurityTab(main);
  }

  // ==================== TAB 1: OVERVIEW ====================
  renderOverviewTab(container) {
    const k = this.data.kpis || {};
    const s = this.data.settings || {};
    const recent = this.data.recentActivity || [];
    const catStats = this.getCatalog()?.stats || {};

    container.innerHTML = `
      <div class="admin-section-head">
        <div>
          <h2>📊 Classroom &amp; Platform Overview</h2>
          <p>Real-time statistics synced across desktop, iPad, and mobile devices.</p>
        </div>
      </div>

      <div class="admin-kpi-grid">
        <div class="admin-kpi-card">
          <div class="kpi-label">Registered Students</div>
          <div class="kpi-val">${k.totalStudents ?? 0}</div>
          <div class="kpi-sub">${k.suspendedStudents ? `⚠ ${k.suspendedStudents} suspended` : '✓ All active'}</div>
        </div>
        <div class="admin-kpi-card">
          <div class="kpi-label">Teachers / Admins</div>
          <div class="kpi-val">${k.totalTeachers ?? 0}</div>
          <div class="kpi-sub">Full master privileges</div>
        </div>
        <div class="admin-kpi-card">
          <div class="kpi-label">Active Cloud Sessions</div>
          <div class="kpi-val">${k.activeSessions ?? 0}</div>
          <div class="kpi-sub">Across all devices</div>
        </div>
        <div class="admin-kpi-card accent-blue">
          <div class="kpi-label">Teacher Master Marks</div>
          <div class="kpi-val">${k.teacherTotalMarks ?? 0}</div>
          <div class="kpi-sub">Across ${k.teacherAnnotatedDocs ?? 0} doc(s)</div>
        </div>
        <div class="admin-kpi-card accent-green">
          <div class="kpi-label">Student Personal Marks</div>
          <div class="kpi-val">${k.studentTotalMarks ?? 0}</div>
          <div class="kpi-sub">Across ${k.studentAnnotatedDocs ?? 0} doc(s)</div>
        </div>
        <div class="admin-kpi-card accent-purple">
          <div class="kpi-label">Student Study XP</div>
          <div class="kpi-val">${k.totalStudentXp ?? 0}</div>
          <div class="kpi-sub">${catStats.totalPdfs ?? 0} PDFs published</div>
        </div>
      </div>

      <div class="admin-two-col">
        <section class="admin-card">
          <div class="admin-card-head">
            <h3>📢 Classroom Announcement Banner · 課堂公告</h3>
            <span class="adm-pill ${s.announcement ? 'pill-green' : 'pill-muted'}">${s.announcement ? 'LIVE' : 'OFF'}</span>
          </div>
          <p class="admin-card-desc">
            Broadcast a live notice bar at the top of the Bookshelf for every student and visitor across all devices (e.g., homework reminders, quiz dates, newly updated M2 chapters).
          </p>
          <textarea id="adm-announcement-input" class="admin-textarea" rows="3" maxlength="600" placeholder="e.g. 📢 Updated 2026 M2 Lecture Notes (Ch 0–13) are now live! Please complete Ch 5 Ex. 5B before Friday.">${escHtml(s.announcement || '')}</textarea>
          <div class="admin-btn-row" style="margin-top:10px">
            <button class="btn btn-primary btn-sm" id="btn-adm-save-announcement">📢 Publish Announcement</button>
            <button class="btn btn-ghost btn-sm" id="btn-adm-clear-announcement">✕ Clear Banner</button>
          </div>
        </section>

        <section class="admin-card">
          <div class="admin-card-head">
            <h3>🛡️ Active Policy Snapshot</h3>
            <button class="btn btn-ghost btn-xs" id="btn-adm-jump-sec">Configure →</button>
          </div>
          <div class="admin-policy-list">
            <div class="adm-policy-item">
              <span>Solutions Visibility (Students)</span>
              <strong class="adm-pill ${s.hideSolutionsForStudents ? 'pill-amber' : 'pill-green'}">${s.hideSolutionsForStudents ? '🔒 Hidden (Exam Mode)' : '👁 Visible'}</strong>
            </div>
            <div class="adm-policy-item">
              <span>Hidden Chapters</span>
              <strong class="adm-pill ${(s.hiddenChapters || []).length ? 'pill-amber' : 'pill-muted'}">${(s.hiddenChapters || []).length} chapter(s)</strong>
            </div>
            <div class="adm-policy-item">
              <span>Guest Read-Only Access</span>
              <strong class="adm-pill ${s.allowGuestViewing ? 'pill-green' : 'pill-amber'}">${s.allowGuestViewing ? 'Allowed' : '🔒 Login Required'}</strong>
            </div>
            <div class="adm-policy-item">
              <span>Student Self-Registration</span>
              <strong class="adm-pill ${s.allowSelfRegistration ? 'pill-green' : 'pill-amber'}">${s.allowSelfRegistration ? 'Open' : '🔒 Admin-Only'}</strong>
            </div>
            <div class="adm-policy-item">
              <span>Email Domain Whitelist</span>
              <strong>${(s.allowedStudentDomains || []).length ? escHtml(s.allowedStudentDomains.join(', ')) : 'Any valid email'}</strong>
            </div>
          </div>
        </section>
      </div>

      <section class="admin-card">
        <div class="admin-card-head">
          <h3>🕒 Recent Cloud Annotation Activity</h3>
          <span style="font-size:12px;color:var(--text-muted)">Latest ${recent.length} update(s)</span>
        </div>
        ${recent.length === 0
          ? `<p class="admin-empty">No cloud annotations recorded yet. Marks made by Teachers or Students will appear here live.</p>`
          : `<div class="admin-activity-list">
              ${recent.map((r, i) => {
                const info = this.getDocLabel(r.docId);
                const isT = r.layer === 'teacher';
                return `
                  <div class="adm-activity-row">
                    <div class="adm-act-main">
                      <span class="adm-pill ${isT ? 'pill-blue' : 'pill-green'}">${isT ? '👨‍🏫 Teacher' : '👩‍🎓 Student'}</span>
                      <strong>${escHtml(r.ownerName)}</strong>
                      <span class="adm-act-doc">marked <span class="adm-code-pill">${escHtml(info.badge)}</span> ${escHtml(info.title)}</span>
                    </div>
                    <div class="adm-act-right">
                      <span class="adm-meta-chip">✎ ${r.totalMarks} marks</span>
                      <span class="adm-meta-time">${fmtRelative(r.updatedAt)}</span>
                      <button class="btn btn-ghost btn-xs" data-act-open="${i}">${isT ? '✎ Open' : '👁 Inspect'}</button>
                    </div>
                  </div>
                `;
              }).join('')}
            </div>`
        }
      </section>
    `;

    container.querySelector('#btn-adm-jump-sec').onclick = () => {
      this.activeTab = 'security';
      this.renderShell();
    };

    const saveAnn = async text => {
      try {
        const res = await this.backend.updateAdminPolicy({ announcement: text });
        this.data.settings = res.settings;
        if (this.onSettingsUpdated) this.onSettingsUpdated(res.settings);
        this.showToast(text ? '📢 Classroom announcement published live!' : 'Announcement banner cleared.', 'success');
        this.renderShell();
      } catch (err) {
        this.showToast(err.message, 'error');
      }
    };

    container.querySelector('#btn-adm-save-announcement').onclick = () => {
      const val = container.querySelector('#adm-announcement-input').value.trim();
      saveAnn(val);
    };
    container.querySelector('#btn-adm-clear-announcement').onclick = () => saveAnn('');

    container.querySelectorAll('[data-act-open]').forEach(btn => {
      btn.onclick = () => {
        const r = recent[parseInt(btn.dataset.actOpen, 10)];
        if (!r) return;
        if (!this.getDocById(r.docId)) {
          this.showToast('This document is not in the current online catalog.', 'info');
          return;
        }
        if (r.layer === 'teacher') {
          this.onOpenDoc(r.docId);
        } else {
          this.onInspectStudentDoc(r.ownerEmail, r.ownerName, r.docId);
        }
      };
    });
  }

  // ==================== TAB 2: STUDENTS ====================
  renderStudentsTab(container) {
    const allStudents = this.data.students || [];
    const q = this.studentQuery.trim().toLowerCase();

    let list = allStudents.filter(st => {
      if (this.studentFilter === 'active' && st.isSuspended) return false;
      if (this.studentFilter === 'suspended' && !st.isSuspended) return false;
      if (q && !`${st.name} ${st.email}`.toLowerCase().includes(q)) return false;
      return true;
    });

    list.sort((a, b) => {
      if (this.studentSort === 'marks') return (b.totalMarks || 0) - (a.totalMarks || 0);
      if (this.studentSort === 'xp') return (b.xp || 0) - (a.xp || 0);
      if (this.studentSort === 'name') return (a.name || '').localeCompare(b.name || '');
      return (b.lastLoginAt || 0) - (a.lastLoginAt || 0);
    });

    container.innerHTML = `
      <div class="admin-section-head">
        <div>
          <h2>👩‍🎓 Student Roster &amp; Note Inspector (${allStudents.length})</h2>
          <p>Search students, inspect their personal marked notes read-only, reset PINs, suspend access, or export CSV reports.</p>
        </div>
        <div class="admin-btn-row">
          <button class="btn btn-primary btn-sm" id="btn-adm-toggle-add-st">${this.showAddStudentForm ? '✕ Close Form' : '+ Pre-Register Student'}</button>
          <button class="btn btn-ghost btn-sm" id="btn-adm-export-csv">⬇ Export CSV</button>
        </div>
      </div>

      ${this.showAddStudentForm ? `
        <section class="admin-card admin-highlight-card">
          <h3 style="margin:0 0 8px">+ Pre-Register Student Account</h3>
          <p class="admin-card-desc">Pre-create a student login with an initial PIN (essential if Self-Registration is turned off).</p>
          <form id="adm-add-student-form" class="admin-inline-form">
            <input id="adm-st-email" class="gl-input" type="email" required placeholder="student@school.edu.hk" />
            <input id="adm-st-name" class="gl-input" type="text" placeholder="Display Name (e.g. Chan 5A)" />
            <input id="adm-st-pin" class="gl-input" type="text" required minlength="4" placeholder="Initial PIN (min 4)" />
            <button type="submit" class="btn btn-accent btn-sm">Create Student</button>
          </form>
        </section>
      ` : ''}

      <div class="admin-filter-bar">
        <input id="adm-st-search" class="gl-input" type="search" value="${escHtml(this.studentQuery)}" placeholder="Search by student name or email..." />
        <select id="adm-st-filter" class="gl-select" style="flex:0 0 auto;min-width:120px">
          <option value="all"${this.studentFilter === 'all' ? ' selected' : ''}>All (${allStudents.length})</option>
          <option value="active"${this.studentFilter === 'active' ? ' selected' : ''}>Active Only</option>
          <option value="suspended"${this.studentFilter === 'suspended' ? ' selected' : ''}>Suspended</option>
        </select>
        <select id="adm-st-sort" class="gl-select" style="flex:0 0 auto;min-width:140px">
          <option value="recent"${this.studentSort === 'recent' ? ' selected' : ''}>Sort: Last Active</option>
          <option value="marks"${this.studentSort === 'marks' ? ' selected' : ''}>Sort: Most Marks</option>
          <option value="xp"${this.studentSort === 'xp' ? ' selected' : ''}>Sort: Highest XP</option>
          <option value="name"${this.studentSort === 'name' ? ' selected' : ''}>Sort: Name A–Z</option>
        </select>
      </div>

      <div id="adm-students-wrap" class="admin-roster-list">
        ${list.length === 0
          ? `<div class="admin-card"><p class="admin-empty">${allStudents.length === 0 ? 'No students registered yet. Students sign in with their email on any device, or click "+ Pre-Register Student" above.' : 'No students match your current filter.'}</p></div>`
          : list.map((st, idx) => {
              const docs = (st.docs || []).filter(d => this.getDocById(d.docId));
              return `
                <div class="admin-user-card${st.isSuspended ? ' is-suspended' : ''}" data-st-idx="${idx}">
                  <div class="adm-user-top">
                    <div class="adm-user-ident">
                      <div class="adm-avatar student">${escHtml((st.name || st.email).slice(0, 1).toUpperCase())}</div>
                      <div>
                        <div class="adm-user-name">
                          ${escHtml(st.name || st.email)}
                          <span class="adm-pill ${st.isSuspended ? 'pill-red' : 'pill-green'}">${st.isSuspended ? 'Suspended' : 'Active'}</span>
                          ${st.activeSessions > 0 ? `<span class="adm-pill pill-blue">${st.activeSessions} device${st.activeSessions > 1 ? 's' : ''}</span>` : ''}
                        </div>
                        <div class="adm-user-email">${escHtml(st.email)}</div>
                      </div>
                    </div>
                    <div class="adm-user-actions">
                      <button class="btn btn-ghost btn-xs" data-act="reset-pin">🔑 Reset PIN</button>
                      <button class="btn btn-ghost btn-xs" data-act="toggle-suspend">${st.isSuspended ? '✓ Unsuspend' : '🚫 Suspend'}</button>
                      <button class="btn btn-danger-ghost btn-xs" data-act="delete-student">🗑 Delete</button>
                    </div>
                  </div>
                  <div class="adm-user-metrics">
                    <span>✎ <strong>${st.totalMarks || 0}</strong> marks (${st.annotatedDocs || 0} docs)</span>
                    <span>⚡ <strong>${st.xp || 0}</strong> XP</span>
                    <span>🔥 <strong>${st.streak || 0}</strong> streak</span>
                    <span>✅ <strong>${st.quizzesSolved || 0}</strong> quizzes</span>
                    <span>🕒 Last seen: ${fmtRelative(st.lastLoginAt)}</span>
                  </div>
                  ${docs.length > 0 ? `
                    <div class="adm-inspect-bar">
                      <span class="adm-inspect-lbl">👁 Inspect Student Notes:</span>
                      <div class="adm-inspect-chips">
                        ${docs.slice(0, 6).map(d => {
                          const info = this.getDocLabel(d.docId);
                          return `<button class="adm-doc-chip" data-inspect-doc="${escHtml(d.docId)}" title="${escHtml(info.title)} (${d.totalMarks} marks)">${escHtml(info.badge)} · ${d.totalMarks}✎</button>`;
                        }).join('')}
                        ${docs.length > 6 ? `<span class="adm-meta-time">+${docs.length - 6} more</span>` : ''}
                      </div>
                    </div>
                  ` : ''}
                </div>
              `;
            }).join('')
        }
      </div>
    `;

    container.querySelector('#btn-adm-toggle-add-st').onclick = () => {
      this.showAddStudentForm = !this.showAddStudentForm;
      this.renderShell();
    };

    const addForm = container.querySelector('#adm-add-student-form');
    if (addForm) {
      addForm.onsubmit = async ev => {
        ev.preventDefault();
        const email = container.querySelector('#adm-st-email').value.trim();
        const name = container.querySelector('#adm-st-name').value.trim();
        const pin = container.querySelector('#adm-st-pin').value;
        try {
          await this.backend.runAdminAction('create_student', email, { email, name, pin });
          this.showToast(`Pre-registered student: ${email}`, 'success');
          this.showAddStudentForm = false;
          await this.refresh();
        } catch (err) {
          this.showToast(err.message, 'error');
        }
      };
    }

    container.querySelector('#btn-adm-export-csv').onclick = () => this.exportStudentsCsv(allStudents);

    const searchInput = container.querySelector('#adm-st-search');
    searchInput.oninput = () => {
      this.studentQuery = searchInput.value;
      const pos = searchInput.selectionStart;
      this.renderStudentsTab(container);
      const nextInput = container.querySelector('#adm-st-search');
      if (nextInput) { nextInput.focus(); nextInput.setSelectionRange(pos, pos); }
    };
    container.querySelector('#adm-st-filter').onchange = e => {
      this.studentFilter = e.target.value;
      this.renderStudentsTab(container);
    };
    container.querySelector('#adm-st-sort').onchange = e => {
      this.studentSort = e.target.value;
      this.renderStudentsTab(container);
    };

    container.querySelectorAll('.admin-user-card').forEach(card => {
      const st = list[parseInt(card.dataset.stIdx, 10)];
      if (!st) return;

      card.querySelector('[data-act="reset-pin"]').onclick = async () => {
        const np = prompt(`Enter new PIN (min 4 chars) for ${st.name} (${st.email}):`);
        if (!np) return;
        if (np.trim().length < 4) { this.showToast('PIN must be at least 4 characters.', 'error'); return; }
        try {
          await this.backend.resetStudentPin(st.email, np.trim());
          this.showToast(`Updated PIN for ${st.email}`, 'success');
        } catch (err) {
          this.showToast(err.message, 'error');
        }
      };

      card.querySelector('[data-act="toggle-suspend"]').onclick = async () => {
        const action = st.isSuspended ? 'unsuspend_student' : 'suspend_student';
        const verb = st.isSuspended ? 'restore access for' : 'suspend & sign out';
        if (!confirm(`Are you sure you want to ${verb} ${st.name} (${st.email})?`)) return;
        try {
          await this.backend.runAdminAction(action, st.email);
          this.showToast(st.isSuspended ? `Restored ${st.email}` : `Suspended ${st.email}`, 'success');
          await this.refresh();
        } catch (err) {
          this.showToast(err.message, 'error');
        }
      };

      card.querySelector('[data-act="delete-student"]').onclick = async () => {
        if (!confirm(`Permanently DELETE student "${st.name} (${st.email})" and ALL their personal cloud notes & XP? This cannot be undone.`)) return;
        try {
          await this.backend.runAdminAction('delete_student', st.email);
          this.showToast(`Deleted student ${st.email}`, 'info');
          await this.refresh();
        } catch (err) {
          this.showToast(err.message, 'error');
        }
      };

      card.querySelectorAll('[data-inspect-doc]').forEach(btn => {
        btn.onclick = () => {
          this.onInspectStudentDoc(st.email, st.name || st.email, btn.dataset.inspectDoc);
        };
      });
    });
  }

  exportStudentsCsv(students) {
    const header = ['Name', 'Email', 'Status', 'AnnotatedDocs', 'TotalMarks', 'XP', 'Streak', 'QuizzesSolved', 'LastLogin'];
    const csvEsc = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = [
      header.join(','),
      ...students.map(st => [
        st.name,
        st.email,
        st.isSuspended ? 'Suspended' : 'Active',
        st.annotatedDocs || 0,
        st.totalMarks || 0,
        st.xp || 0,
        st.streak || 0,
        st.quizzesSolved || 0,
        st.lastLoginAt ? new Date(st.lastLoginAt).toISOString() : '',
      ].map(csvEsc).join(',')),
    ];
    const blob = new Blob(['\uFEFF' + rows.join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `HKDSE_Students_Report_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 3000);
    this.showToast(`Exported ${students.length} student(s) to CSV!`, 'success');
  }

  // ==================== TAB 3: TEACHERS / ADMINS ====================
  renderTeachersTab(container) {
    const teachers = this.data.teachers || [];

    container.innerHTML = `
      <div class="admin-section-head">
        <div>
          <h2>👨‍🏫 Teachers &amp; Administrators (${teachers.length})</h2>
          <p>Teachers share full edit authorization over Master Lecture Notes and access to this Admin Centre.</p>
        </div>
      </div>

      <section class="admin-card">
        <h3 style="margin:0 0 8px">+ Add Co-Teacher / Admin Account</h3>
        <form id="adm-add-teacher-form" class="admin-inline-form">
          <input id="adm-t-email" class="gl-input" type="email" required placeholder="teacher@school.edu.hk" />
          <input id="adm-t-name" class="gl-input" type="text" required placeholder="Teacher Name" />
          <input id="adm-t-pw" class="gl-input" type="password" required minlength="6" placeholder="Password (min 6 chars)" />
          <button type="submit" class="btn btn-accent btn-sm">+ Add Teacher</button>
        </form>
      </section>

      <div class="admin-roster-list">
        ${teachers.map((t, idx) => `
          <div class="admin-user-card" data-t-idx="${idx}">
            <div class="adm-user-top">
              <div class="adm-user-ident">
                <div class="adm-avatar teacher">${escHtml((t.name || t.email).slice(0, 1).toUpperCase())}</div>
                <div>
                  <div class="adm-user-name">
                    ${escHtml(t.name || 'Teacher')}
                    <span class="adm-pill pill-blue">Admin / Teacher</span>
                    ${t.isSelf ? '<span class="adm-pill pill-green">You</span>' : ''}
                  </div>
                  <div class="adm-user-email">${escHtml(t.email)}</div>
                </div>
              </div>
              <div class="adm-user-actions">
                ${t.isSelf
                  ? `<span style="font-size:11.5px;color:var(--text-muted)">Current Session</span>`
                  : `<button class="btn btn-danger-ghost btn-xs" data-act="delete-teacher">🗑 Remove</button>`
                }
              </div>
            </div>
            <div class="adm-user-metrics">
              <span>📅 Added: ${fmtDateTime(t.createdAt)}</span>
              <span>🕒 Last login: ${fmtRelative(t.lastLoginAt)}</span>
            </div>
          </div>
        `).join('')}
      </div>
    `;

    container.querySelector('#adm-add-teacher-form').onsubmit = async ev => {
      ev.preventDefault();
      const email = container.querySelector('#adm-t-email').value.trim();
      const name = container.querySelector('#adm-t-name').value.trim();
      const password = container.querySelector('#adm-t-pw').value;
      try {
        await this.backend.addCoTeacher({ email, name, password });
        this.showToast(`Added Co-Teacher account: ${email}`, 'success');
        await this.refresh();
      } catch (err) {
        this.showToast(err.message, 'error');
      }
    };

    container.querySelectorAll('[data-act="delete-teacher"]').forEach(btn => {
      const idx = parseInt(btn.closest('.admin-user-card').dataset.tIdx, 10);
      const t = teachers[idx];
      btn.onclick = async () => {
        if (!confirm(`Remove Teacher/Admin account "${t.name} (${t.email})"? Master Lecture Notes remain safe.`)) return;
        try {
          await this.backend.runAdminAction('delete_teacher', t.email);
          this.showToast(`Removed Teacher ${t.email}`, 'info');
          await this.refresh();
        } catch (err) {
          this.showToast(err.message, 'error');
        }
      };
    });
  }

  // ==================== TAB 4: CONTENT & VISIBILITY ====================
  renderContentTab(container) {
    const s = this.data.settings || {};
    const hiddenSet = new Set(s.hiddenChapters || []);
    const catalog = this.getCatalog();
    const shelves = catalog?.shelves || [];
    const teacherDocs = this.data.teacherDocs || [];
    const q = this.chapterSearch.trim().toLowerCase();

    const filteredShelves = shelves.filter(sh => this.contentShelfFilter === 'all' || sh.id === this.contentShelfFilter);

    container.innerHTML = `
      <div class="admin-section-head">
        <div>
          <h2>📚 Content Visibility &amp; Master Notes Manager</h2>
          <p>Control which chapters and solutions students can view, and manage your published Teacher Master Notes.</p>
        </div>
      </div>

      <section class="admin-card">
        <div class="admin-toggle-row">
          <div>
            <strong>🔒 Hide Solutions &amp; Marking Schemes from Students (Exam / Homework Mode)</strong>
            <p class="admin-card-desc" style="margin:3px 0 0">
              When ON, all Solutions PDFs and Split-Solutions buttons are hidden from Students &amp; Guests across M0, M2, and Mocks. Teachers always keep full access.
            </p>
          </div>
          <label class="adm-switch">
            <input type="checkbox" id="adm-toggle-hide-sol" ${s.hideSolutionsForStudents ? 'checked' : ''} />
            <span class="adm-slider"></span>
          </label>
        </div>
      </section>

      <section class="admin-card">
        <div class="admin-card-head">
          <h3>👁 Chapter Release &amp; Visibility Controls (${hiddenSet.size} hidden)</h3>
          <div class="admin-btn-row">
            <button class="btn btn-ghost btn-xs" id="btn-adm-show-all-ch">✓ Unhide All</button>
            <button class="btn btn-ghost btn-xs" id="btn-adm-hide-mocks">🙈 Hide M2 Mocks</button>
          </div>
        </div>
        <p class="admin-card-desc">Click any chapter pill below to toggle its visibility for Students &amp; Guests (Teachers always see all chapters).</p>

        <div class="admin-filter-bar" style="margin-bottom:12px">
          <input id="adm-ch-search" class="gl-input" type="search" value="${escHtml(this.chapterSearch)}" placeholder="Filter chapters (e.g. Ch 05, Vectors, Mock)..." />
          <select id="adm-ch-shelf" class="gl-select" style="flex:0 0 auto;min-width:160px">
            <option value="all"${this.contentShelfFilter === 'all' ? ' selected' : ''}>All Shelves</option>
            ${shelves.map(sh => `<option value="${escHtml(sh.id)}"${this.contentShelfFilter === sh.id ? ' selected' : ''}>${escHtml(sh.titleEn)}</option>`).join('')}
          </select>
        </div>

        <div class="admin-chapters-groups">
          ${filteredShelves.map(sh => {
            const chs = sh.chapters.filter(ch => !q || `${ch.label} ${ch.titleEn} ${ch.titleZh}`.toLowerCase().includes(q));
            if (chs.length === 0) return '';
            return `
              <div class="adm-ch-group">
                <div class="adm-ch-group-title">${escHtml(sh.titleEn)} · ${escHtml(sh.titleZh || '')} (${chs.length})</div>
                <div class="admin-chapter-grid">
                  ${chs.map(ch => {
                    const isHidden = hiddenSet.has(ch.chapterId);
                    return `
                      <button class="adm-ch-pill${isHidden ? ' is-hidden' : ''}" data-toggle-ch="${escHtml(ch.chapterId)}" title="Click to ${isHidden ? 'show to' : 'hide from'} students">
                        <span class="adm-ch-state">${isHidden ? '🙈' : '👁'}</span>
                        <span class="adm-ch-code">${escHtml(ch.label)}</span>
                        <span class="adm-ch-name">${escHtml(ch.titleEn)}</span>
                      </button>
                    `;
                  }).join('')}
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </section>

      <section class="admin-card">
        <div class="admin-card-head">
          <h3>📝 Teacher Master Notes Layer (${teacherDocs.length} marked doc${teacherDocs.length === 1 ? '' : 's'})</h3>
        </div>
        <p class="admin-card-desc">Every document below has saved Teacher Master Marks visible read-only to all students.</p>
        ${teacherDocs.length === 0
          ? `<p class="admin-empty">No Teacher Master Marks saved in the cloud yet. Open any chapter in the Reader and annotate with Pen/Highlight/Math Notes!</p>`
          : `<div class="admin-activity-list">
              ${teacherDocs.map(td => {
                const info = this.getDocLabel(td.docId);
                return `
                  <div class="adm-activity-row">
                    <div class="adm-act-main">
                      <span class="adm-code-pill">${escHtml(info.badge)}</span>
                      <strong>${escHtml(info.title)}</strong>
                    </div>
                    <div class="adm-act-right">
                      <span class="adm-meta-chip">✎ ${td.totalMarks} marks${td.bookmarks ? ` · ★ ${td.bookmarks}` : ''}</span>
                      <span class="adm-meta-time">${fmtRelative(td.updatedAt)}</span>
                      <button class="btn btn-primary btn-xs" data-open-tdoc="${escHtml(td.docId)}">✎ Open</button>
                      <button class="btn btn-danger-ghost btn-xs" data-clear-tdoc="${escHtml(td.docId)}">🗑 Clear</button>
                    </div>
                  </div>
                `;
              }).join('')}
            </div>`
        }
      </section>
    `;

    const applyHiddenChapters = async nextArray => {
      try {
        const res = await this.backend.updateAdminPolicy({ hiddenChapters: nextArray });
        this.data.settings = res.settings;
        if (this.onSettingsUpdated) this.onSettingsUpdated(res.settings);
        this.renderContentTab(container);
      } catch (err) {
        this.showToast(err.message, 'error');
      }
    };

    container.querySelector('#adm-toggle-hide-sol').onchange = async e => {
      const checked = e.target.checked;
      try {
        const res = await this.backend.updateAdminPolicy({ hideSolutionsForStudents: checked });
        this.data.settings = res.settings;
        if (this.onSettingsUpdated) this.onSettingsUpdated(res.settings);
        this.showToast(checked ? '🔒 Solutions hidden from Students & Guests' : '👁 Solutions visible to Students again', 'success');
      } catch (err) {
        e.target.checked = !checked;
        this.showToast(err.message, 'error');
      }
    };

    const chSearch = container.querySelector('#adm-ch-search');
    chSearch.oninput = () => {
      this.chapterSearch = chSearch.value;
      const pos = chSearch.selectionStart;
      this.renderContentTab(container);
      const next = container.querySelector('#adm-ch-search');
      if (next) { next.focus(); next.setSelectionRange(pos, pos); }
    };
    container.querySelector('#adm-ch-shelf').onchange = e => {
      this.contentShelfFilter = e.target.value;
      this.renderContentTab(container);
    };

    container.querySelectorAll('[data-toggle-ch]').forEach(btn => {
      btn.onclick = () => {
        const cid = btn.dataset.toggleCh;
        const next = new Set(this.data.settings?.hiddenChapters || []);
        const hiding = !next.has(cid);
        if (hiding) next.add(cid);
        else next.delete(cid);
        applyHiddenChapters(Array.from(next));
        this.showToast(hiding ? '🙈 Chapter hidden from students' : '👁 Chapter visible to students', 'info');
      };
    });

    container.querySelector('#btn-adm-show-all-ch').onclick = () => {
      applyHiddenChapters([]);
      this.showToast('✓ All chapters are now visible to students.', 'success');
    };

    container.querySelector('#btn-adm-hide-mocks').onclick = () => {
      const mockShelf = shelves.find(sh => sh.id === 'm2-practice');
      if (!mockShelf) return;
      const next = new Set(this.data.settings?.hiddenChapters || []);
      for (const ch of mockShelf.chapters) next.add(ch.chapterId);
      applyHiddenChapters(Array.from(next));
      this.showToast('🙈 Hid M2 Mocks & Question Bank from students.', 'success');
    };

    container.querySelectorAll('[data-open-tdoc]').forEach(btn => {
      btn.onclick = () => this.onOpenDoc(btn.dataset.openTdoc);
    });

    container.querySelectorAll('[data-clear-tdoc]').forEach(btn => {
      btn.onclick = async () => {
        const docId = btn.dataset.clearTdoc;
        const info = this.getDocLabel(docId);
        if (!confirm(`Clear ALL Teacher Master Marks on "${info.badge} ${info.title}"?`)) return;
        try {
          await this.backend.runAdminAction('clear_teacher_doc', docId);
          this.showToast('Cleared Teacher Master Marks.', 'info');
          await this.refresh();
        } catch (err) {
          this.showToast(err.message, 'error');
        }
      };
    });
  }

  // ==================== TAB 5: ACCESS & SECURITY ====================
  renderSecurityTab(container) {
    const s = this.data.settings || {};

    container.innerHTML = `
      <div class="admin-section-head">
        <div>
          <h2>⚙️ Access Control, Security &amp; Cloud Backup</h2>
          <p>Manage who can view notes, register accounts, and manage active cloud sessions.</p>
        </div>
      </div>

      <section class="admin-card">
        <h3 style="margin:0 0 6px">📧 Allowed Student Email Domains</h3>
        <p class="admin-card-desc">
          Restrict new student sign-ins to specific school domains (comma-separated, e.g. <code>hoyu.edu.hk</code>). Leave empty to allow any valid email address.
        </p>
        <div class="admin-inline-form">
          <input id="adm-domains-input" class="gl-input" value="${escHtml((s.allowedStudentDomains || []).join(', '))}" placeholder="e.g. hoyu.edu.hk (blank = allow any email)" />
          <button class="btn btn-primary btn-sm" id="btn-adm-save-domains">Save Domains</button>
        </div>
      </section>

      <section class="admin-card">
        <h3 style="margin:0 0 10px">🔐 Classroom Entry Policies</h3>
        <div class="admin-toggle-stack">
          <div class="admin-toggle-row">
            <div>
              <strong>Allow Guest Read-Only Viewing</strong>
              <p class="admin-card-desc" style="margin:2px 0 0">
                When OFF, visitors must sign in with a Student Email or Teacher account before browsing the library.
              </p>
            </div>
            <label class="adm-switch">
              <input type="checkbox" id="adm-toggle-guest" ${s.allowGuestViewing ? 'checked' : ''} />
              <span class="adm-slider"></span>
            </label>
          </div>

          <div class="admin-toggle-row">
            <div>
              <strong>Allow Student Self-Registration</strong>
              <p class="admin-card-desc" style="margin:2px 0 0">
                When ON, students can set their own PIN on first login. Turn OFF to restrict logins strictly to pre-registered students.
              </p>
            </div>
            <label class="adm-switch">
              <input type="checkbox" id="adm-toggle-selfreg" ${s.allowSelfRegistration ? 'checked' : ''} />
              <span class="adm-slider"></span>
            </label>
          </div>
        </div>
      </section>

      <div class="admin-two-col">
        <section class="admin-card">
          <h3 style="margin:0 0 6px">🚪 Active Session Control</h3>
          <p class="admin-card-desc">
            Immediately revoke all active student cloud sessions across phones, tablets, and computers (e.g., before an exam or after changing access policies).
          </p>
          <button class="btn btn-danger btn-sm" id="btn-adm-revoke-all">🚪 Force Sign-Out All Students</button>
        </section>

        <section class="admin-card">
          <h3 style="margin:0 0 6px">💾 Cloud Master Notes Backup</h3>
          <p class="admin-card-desc">
            Export a full JSON snapshot of your Teacher Master Notes, bookmarks, and study data, or restore from a previous backup.
          </p>
          <div class="admin-btn-row">
            <button class="btn btn-primary btn-sm" id="btn-adm-dl-backup">⬇ Download Backup (.json)</button>
            <label class="btn btn-ghost btn-sm file-btn">
              ⬆ Restore Backup
              <input type="file" id="adm-restore-input" accept="application/json,.json" hidden />
            </label>
          </div>
        </section>
      </div>
    `;

    container.querySelector('#btn-adm-save-domains').onclick = async () => {
      const raw = container.querySelector('#adm-domains-input').value;
      const domains = raw.split(',').map(v => v.trim().toLowerCase()).filter(Boolean);
      try {
        const res = await this.backend.updateAdminPolicy({ allowedStudentDomains: domains });
        this.data.settings = res.settings;
        if (this.onSettingsUpdated) this.onSettingsUpdated(res.settings);
        this.showToast(domains.length ? `Restricted emails to: ${domains.join(', ')}` : 'Any valid student email allowed!', 'success');
      } catch (err) {
        this.showToast(err.message, 'error');
      }
    };

    const wireSwitch = (id, key, msgOn, msgOff) => {
      container.querySelector(id).onchange = async e => {
        const checked = e.target.checked;
        try {
          const res = await this.backend.updateAdminPolicy({ [key]: checked });
          this.data.settings = res.settings;
          if (this.onSettingsUpdated) this.onSettingsUpdated(res.settings);
          this.showToast(checked ? msgOn : msgOff, 'success');
        } catch (err) {
          e.target.checked = !checked;
          this.showToast(err.message, 'error');
        }
      };
    };

    wireSwitch('#adm-toggle-guest', 'allowGuestViewing', 'Guest Read-Only viewing enabled', '🔒 Login Gate enabled — Guests must sign in');
    wireSwitch('#adm-toggle-selfreg', 'allowSelfRegistration', 'Student Self-Registration opened', '🔒 Self-Registration closed (Admin pre-registration only)');

    container.querySelector('#btn-adm-revoke-all').onclick = async () => {
      if (!confirm('Force sign-out ALL currently logged-in students across all devices?')) return;
      try {
        const out = await this.backend.runAdminAction('revoke_student_sessions', '');
        this.showToast(`Signed out ${out.revokedCount ?? 0} active student session(s).`, 'success');
        await this.refresh();
      } catch (err) {
        this.showToast(err.message, 'error');
      }
    };

    container.querySelector('#btn-adm-dl-backup').onclick = async () => {
      try {
        const json = await this.backend.fetchBackup();
        const blob = new Blob([JSON.stringify(json, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `HKDSE_Admin_Master_Backup_${new Date().toISOString().slice(0, 10)}.json`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 3000);
        this.showToast('Downloaded Admin Master Backup!', 'success');
      } catch (err) {
        this.showToast(err.message, 'error');
      }
    };

    container.querySelector('#adm-restore-input').onchange = async e => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const bundle = JSON.parse(await file.text());
        const out = await this.backend.restoreBackup(bundle);
        this.showToast(`Restored ${out.restoredDocs} document(s)!`, 'success');
        await this.refresh();
      } catch (err) {
        this.showToast(`Restore failed: ${err.message}`, 'error');
      }
      e.target.value = '';
    };
  }
}
