const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const COOKIE_NAME = 'dse_ebook_session';
const DEFAULT_TEACHER_EMAIL = 'kingsleytsemc314@gmail.com';
const DEFAULT_TEACHER_PASS = 'teacher2026';

function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase();
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

function emailKey(email) {
  const norm = normalizeEmail(email);
  const hash = crypto.createHash('sha1').update(norm).digest('hex').slice(0, 14);
  const safePrefix = norm.split('@')[0].replace(/[^a-z0-9_-]/g, '').slice(0, 20) || 'student';
  return `${safePrefix}_${hash}`;
}

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password, stored) {
  if (!stored || !stored.includes(':')) return false;
  const [salt, keyHex] = stored.split(':');
  try {
    const derived = crypto.scryptSync(String(password), salt, 64);
    const keyBuf = Buffer.from(keyHex, 'hex');
    if (derived.length !== keyBuf.length) return false;
    return crypto.timingSafeEqual(derived, keyBuf);
  } catch {
    return false;
  }
}

class AuthStore {
  constructor(savedDir) {
    this.savedDir = savedDir;
    this.authFile = path.join(savedDir, 'auth_users.json');
    this.studentsDir = path.join(savedDir, 'students');
    fs.mkdirSync(this.studentsDir, { recursive: true });
    this.data = this.loadOrSeed();
  }

  loadOrSeed() {
    if (fs.existsSync(this.authFile)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(this.authFile, 'utf8'));
        if (parsed && parsed.sessionSecret && parsed.users) return parsed;
      } catch (err) {
        console.error('Auth file parse error, re-seeding:', err.message);
      }
    }
    const seeded = {
      version: 1,
      sessionSecret: crypto.randomBytes(32).toString('hex'),
      settings: {
        allowedStudentDomains: [], // empty = any valid email allowed; e.g. ["hoyu.edu.hk"]
        allowGuestViewing: true,
      },
      users: {
        [DEFAULT_TEACHER_EMAIL]: {
          email: DEFAULT_TEACHER_EMAIL,
          name: 'Teacher (Admin)',
          role: 'teacher',
          passwordHash: hashPassword(DEFAULT_TEACHER_PASS),
          createdAt: Date.now(),
          lastLoginAt: null,
        },
      },
    };
    this.save(seeded);
    return seeded;
  }

  save(data = this.data) {
    const tmp = `${this.authFile}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf8');
    fs.renameSync(tmp, this.authFile);
    this.data = data;
  }

  signToken(payload) {
    const body = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
    const sig = crypto
      .createHmac('sha256', this.data.sessionSecret)
      .update(body)
      .digest('base64url');
    return `${body}.${sig}`;
  }

  verifyToken(token) {
    if (!token || !token.includes('.')) return null;
    const [body, sig] = token.split('.');
    const expected = crypto
      .createHmac('sha256', this.data.sessionSecret)
      .update(body)
      .digest('base64url');
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    try {
      const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
      if (!payload.email || (payload.exp && Date.now() > payload.exp)) return null;
      const user = this.data.users[normalizeEmail(payload.email)];
      if (!user) return null;
      return {
        email: user.email,
        name: user.name,
        role: user.role,
        studentKey: user.role === 'student' ? emailKey(user.email) : null,
      };
    } catch {
      return null;
    }
  }

  parseCookies(req) {
    const header = req.headers.cookie || '';
    const out = {};
    for (const part of header.split(';')) {
      const idx = part.indexOf('=');
      if (idx === -1) continue;
      const k = part.slice(0, idx).trim();
      const v = part.slice(idx + 1).trim();
      out[k] = decodeURIComponent(v);
    }
    return out;
  }

  getSessionUser(req) {
    const cookies = this.parseCookies(req);
    return this.verifyToken(cookies[COOKIE_NAME]);
  }

  makeSessionCookie(user) {
    const token = this.signToken({
      email: user.email,
      role: user.role,
      exp: Date.now() + 30 * 24 * 60 * 60 * 1000, // 30 days
    });
    return `${COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${30 * 24 * 3600}`;
  }

  makeClearCookie() {
    return `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
  }

  getStudentPaths(studentEmail) {
    const key = emailKey(studentEmail);
    const base = path.join(this.studentsDir, key);
    const annotationsDir = path.join(base, 'annotations');
    fs.mkdirSync(annotationsDir, { recursive: true });
    return {
      key,
      base,
      annotationsDir,
      stateFile: path.join(base, 'state.json'),
      studyFile: path.join(base, 'study.json'),
    };
  }

  login({ email, password, name, roleHint }) {
    const norm = normalizeEmail(email);
    if (!isValidEmail(norm)) {
      return { ok: false, status: 400, error: 'Please enter a valid email address.' };
    }
    const existing = this.data.users[norm];

    // Teacher login flow
    if (roleHint === 'teacher') {
      if (!existing || existing.role !== 'teacher') {
        return { ok: false, status: 403, error: 'This email is not registered as a Teacher account.' };
      }
      if (!password || !verifyPassword(password, existing.passwordHash)) {
        return { ok: false, status: 401, error: 'Incorrect teacher password.' };
      }
      existing.lastLoginAt = Date.now();
      this.save();
      return {
        ok: true,
        user: { email: existing.email, name: existing.name, role: 'teacher', studentKey: null },
        cookie: this.makeSessionCookie(existing),
      };
    }

    // Student login / auto-registration by email
    if (existing) {
      if (existing.role === 'teacher') {
        return { ok: false, status: 400, error: 'This email belongs to a Teacher account. Please switch to the Teacher Login tab.' };
      }
      // If student has a PIN/password set, require it; otherwise allow setting one
      if (existing.passwordHash) {
        if (!password || !verifyPassword(password, existing.passwordHash)) {
          return { ok: false, status: 401, error: 'Incorrect PIN/password for this student email.' };
        }
      } else if (password && password.length >= 4) {
        existing.passwordHash = hashPassword(password);
      }
      if (name && name.trim()) existing.name = name.trim().slice(0, 60);
      existing.lastLoginAt = Date.now();
      this.save();
      this.getStudentPaths(existing.email);
      return {
        ok: true,
        user: { email: existing.email, name: existing.name, role: 'student', studentKey: emailKey(existing.email) },
        cookie: this.makeSessionCookie(existing),
      };
    }

    // New Student registration by email
    const allowedDomains = (this.data.settings?.allowedStudentDomains || []).map(d => d.toLowerCase().trim()).filter(Boolean);
    if (allowedDomains.length > 0) {
      const domain = norm.split('@')[1] || '';
      if (!allowedDomains.includes(domain)) {
        return {
          ok: false,
          status: 403,
          error: `Only emails from ${allowedDomains.join(', ')} are allowed by your teacher.`,
        };
      }
    }

    const pin = String(password || '').trim();
    if (pin.length < 4) {
      return { ok: false, status: 400, error: 'Please set a personal PIN / password (at least 4 characters) to protect your own notes.' };
    }

    const displayName = (name || norm.split('@')[0]).trim().slice(0, 60);
    const created = {
      email: norm,
      name: displayName,
      role: 'student',
      passwordHash: hashPassword(pin),
      createdAt: Date.now(),
      lastLoginAt: Date.now(),
    };
    this.data.users[norm] = created;
    this.save();
    this.getStudentPaths(norm);
    return {
      ok: true,
      isNewStudent: true,
      user: { email: created.email, name: created.name, role: 'student', studentKey: emailKey(created.email) },
      cookie: this.makeSessionCookie(created),
    };
  }

  changePassword(userEmail, oldPassword, newPassword) {
    const norm = normalizeEmail(userEmail);
    const u = this.data.users[norm];
    if (!u) return { ok: false, status: 404, error: 'Account not found.' };
    if (!verifyPassword(oldPassword, u.passwordHash)) {
      return { ok: false, status: 401, error: 'Current password is incorrect.' };
    }
    if (String(newPassword || '').length < 4) {
      return { ok: false, status: 400, error: 'New password must be at least 4 characters.' };
    }
    u.passwordHash = hashPassword(newPassword);
    this.save();
    return { ok: true };
  }

  addTeacher({ email, name, password }) {
    const norm = normalizeEmail(email);
    if (!isValidEmail(norm)) return { ok: false, status: 400, error: 'Invalid teacher email.' };
    if (String(password || '').length < 4) return { ok: false, status: 400, error: 'Password must be at least 4 characters.' };
    this.data.users[norm] = {
      email: norm,
      name: (name || norm.split('@')[0]).trim().slice(0, 60),
      role: 'teacher',
      passwordHash: hashPassword(password),
      createdAt: this.data.users[norm]?.createdAt || Date.now(),
      lastLoginAt: this.data.users[norm]?.lastLoginAt || null,
    };
    this.save();
    return { ok: true };
  }

  resetStudentPin(studentEmail, newPin) {
    const norm = normalizeEmail(studentEmail);
    const u = this.data.users[norm];
    if (!u || u.role !== 'student') return { ok: false, status: 404, error: 'Student account not found.' };
    if (String(newPin || '').length < 4) return { ok: false, status: 400, error: 'PIN must be at least 4 characters.' };
    u.passwordHash = hashPassword(newPin);
    this.save();
    return { ok: true };
  }

  updateSettings(patch) {
    if (Array.isArray(patch.allowedStudentDomains)) {
      this.data.settings.allowedStudentDomains = patch.allowedStudentDomains
        .map(d => String(d).trim().toLowerCase().replace(/^@/, ''))
        .filter(Boolean);
    }
    if (typeof patch.allowGuestViewing === 'boolean') {
      this.data.settings.allowGuestViewing = patch.allowGuestViewing;
    }
    this.save();
    return this.data.settings;
  }

  listUsers() {
    const teachers = [];
    const students = [];
    for (const u of Object.values(this.data.users)) {
      const safe = {
        email: u.email,
        name: u.name,
        role: u.role,
        createdAt: u.createdAt,
        lastLoginAt: u.lastLoginAt,
        studentKey: u.role === 'student' ? emailKey(u.email) : null,
      };
      if (u.role === 'teacher') teachers.push(safe);
      else students.push(safe);
    }
    students.sort((a, b) => (b.lastLoginAt || 0) - (a.lastLoginAt || 0));
    return { teachers, students, settings: this.data.settings };
  }
}

module.exports = {
  AuthStore,
  DEFAULT_TEACHER_EMAIL,
  DEFAULT_TEACHER_PASS,
  emailKey,
  normalizeEmail,
};
