#!/usr/bin/env node
// Builds a complete, offline-capable static GitHub Pages bundle in ./docs/
// Includes: App UI + Offline Libraries (PDF.js, pdf-lib, KaTeX)
//         + Upgraded M0 Lecture Notes (27 chapters, 72 PDFs)
//         + Upgraded M2 Lecture Notes + 15 M2 Mock Papers + 3,000 Question Bank
//         + Published Teacher Master Notes (read-only layer for students)
// Excludes: Copyrighted HKEAA Past Papers & private student/auth files.

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { ROOTS, buildCatalog } = require('./catalog');
const { DEFAULT_TEACHER_EMAIL, DEFAULT_TEACHER_PASS } = require('./auth');

const APP_DIR = __dirname;
const DOCS_DIR = path.join(APP_DIR, 'docs');
const SAVED_DIR = path.join(APP_DIR, 'saved_data');

let updatedFiles = 0;
function copyRecursive(src, dest) {
  if (!fs.existsSync(src)) return;
  const st = fs.statSync(src);
  if (st.isDirectory()) {
    fs.mkdirSync(dest, { recursive: true });
    for (const ent of fs.readdirSync(src)) {
      if (ent === '.DS_Store' || ent === 'DSE_Math_EBook_Studio' || ent.endsWith('.tex')) continue;
      copyRecursive(path.join(src, ent), path.join(dest, ent));
    }
  } else if (st.isFile()) {
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    // Skip re-copying identical-size & identical-mtime files for super-fast rebuilds
    if (fs.existsSync(dest)) {
      const dst = fs.statSync(dest);
      if (dst.size === st.size && Math.abs(dst.mtimeMs - st.mtimeMs) < 1000) return;
    }
    fs.copyFileSync(src, dest);
    try { fs.utimesSync(dest, st.atime, st.mtime); } catch {}
    updatedFiles++;
  }
}

console.log('🔨 Building GitHub Pages static bundle in ./docs/ ...');
fs.mkdirSync(DOCS_DIR, { recursive: true });
fs.writeFileSync(path.join(DOCS_DIR, '.nojekyll'), '', 'utf8');

// 1. Copy public frontend assets
copyRecursive(path.join(APP_DIR, 'public'), DOCS_DIR);

// 2. Copy local offline vendor assets (PDF.js, pdf-lib, KaTeX, cmaps)
copyRecursive(path.join(APP_DIR, 'node_modules/pdfjs-dist/build'), path.join(DOCS_DIR, 'vendor/pdfjs'));
copyRecursive(path.join(APP_DIR, 'node_modules/pdfjs-dist/cmaps'), path.join(DOCS_DIR, 'vendor/pdfjs-cmaps'));
copyRecursive(path.join(APP_DIR, 'node_modules/pdfjs-dist/standard_fonts'), path.join(DOCS_DIR, 'vendor/pdfjs-fonts'));
copyRecursive(path.join(APP_DIR, 'node_modules/pdf-lib/dist'), path.join(DOCS_DIR, 'vendor/pdf-lib'));
copyRecursive(path.join(APP_DIR, 'node_modules/katex/dist'), path.join(DOCS_DIR, 'vendor/katex'));

// 3. Build catalog filtered to M0 + M2 + M2 Mocks/3000 Bank + KINGS Academy (excluding copyrighted HKEAA Past Papers)
const full = buildCatalog(path.join(SAVED_DIR, 'exports'));
const includedShelves = full.shelves.filter(s => ['m0', 'm2', 'm2-practice', 'kings'].includes(s.id));

let copiedDocs = 0;
let totalBytes = 0;
const validDocIds = new Set();

// Copy KINGS Academy web runtime bundle once into ./docs/kings/ (excludes LaTeX/ & build/ source dirs)
const KINGS_SRC = ROOTS.kings;
const KINGS_DEST = path.join(DOCS_DIR, 'kings');
if (fs.existsSync(KINGS_SRC)) {
  for (const item of ['index.html', 'syllabus.html', 'assets', 'courses', 'PDF', 'Syllabi']) {
    const srcItem = path.join(KINGS_SRC, item);
    if (fs.existsSync(srcItem)) {
      copyRecursive(srcItem, path.join(KINGS_DEST, item));
    }
  }
}

for (const shelf of includedShelves) {
  for (const ch of shelf.chapters) {
    for (const doc of ch.docs) {
      const src = path.join(ROOTS[doc.rootKey], doc.relPath);
      const posixRel = doc.relPath.split(path.sep).join('/');
      if (doc.rootKey === 'kings') {
        // KINGS Academy files already live cleanly under ./docs/kings/ so HTML relative paths & PDF reader share one copy!
        doc.staticRelPath = posixRel;
        if (fs.existsSync(src)) {
          copiedDocs++;
          totalBytes += doc.size || 0;
          validDocIds.add(doc.id);
        }
      } else {
        const staticRelPath = `${doc.rootKey}/${posixRel}`;
        const dest = path.join(DOCS_DIR, 'library', staticRelPath);
        doc.staticRelPath = staticRelPath;
        if (fs.existsSync(src)) {
          copyRecursive(src, dest);
          copiedDocs++;
          totalBytes += doc.size || 0;
          validDocIds.add(doc.id);
        }
      }
    }
  }
}

// 4. Publish Teacher Master Notes (read-only layer for students on GitHub Pages)
const annoSrcDir = path.join(SAVED_DIR, 'annotations');
const annoDestDir = path.join(DOCS_DIR, 'published_teacher_notes');
fs.mkdirSync(annoDestDir, { recursive: true });
const publishedTeacherDocs = [];
const teacherSummaries = {};

if (fs.existsSync(annoSrcDir)) {
  for (const f of fs.readdirSync(annoSrcDir)) {
    if (!f.endsWith('.json')) continue;
    const docId = f.slice(0, -5);
    if (!validDocIds.has(docId)) continue;
    const srcPath = path.join(annoSrcDir, f);
    try {
      const raw = JSON.parse(fs.readFileSync(srcPath, 'utf8'));
      let marks = 0;
      for (const p of Object.values(raw.pages || {})) {
        marks += (p.strokes?.length || 0) + (p.textHighlights?.length || 0) +
          (p.textBoxes?.length || 0) + (p.stickyNotes?.length || 0) +
          (p.shapes?.length || 0) + (p.stamps?.length || 0) +
          (p.masks?.length || 0) + (p.pinnedImages?.length || 0);
      }
      if (marks > 0 || (raw.bookmarks || []).length > 0) {
        fs.copyFileSync(srcPath, path.join(annoDestDir, f));
        publishedTeacherDocs.push(docId);
        teacherSummaries[docId] = { totalMarks: marks, bookmarks: (raw.bookmarks || []).length };
      }
    } catch {}
  }
}

// Shared Teacher Flashcards
let teacherCards = [];
const studyFile = path.join(SAVED_DIR, 'study_studio.json');
if (fs.existsSync(studyFile)) {
  try {
    const st = JSON.parse(fs.readFileSync(studyFile, 'utf8'));
    teacherCards = (st.customCards || []).map(c => ({ ...c, owner: 'teacher', readOnly: true }));
  } catch {}
}

const staticCatalog = {
  generatedAt: Date.now(),
  cloudSync: 'supabase',
  shelves: includedShelves,
  stats: {
    m0Chapters: includedShelves.find(s => s.id === 'm0')?.chapters.length || 0,
    m2Chapters: includedShelves.find(s => s.id === 'm2')?.chapters.length || 0,
    kingsCourses: includedShelves.find(s => s.id === 'kings')?.chapters.length || 0,
    totalDocs: copiedDocs,
    totalPdfs: includedShelves.reduce((a, s) => a + s.chapters.reduce((b, c) => b + c.docs.filter(d => d.isPdf).length, 0), 0),
  },
  publishedTeacherDocs,
  teacherSummaries,
  teacherCards,
};

fs.writeFileSync(path.join(DOCS_DIR, 'static_catalog.json'), JSON.stringify(staticCatalog, null, 2), 'utf8');
console.log(`✅ Built ./docs/ successfully!`);
console.log(`   Documents bundled: ${copiedDocs} (${(totalBytes / (1024 * 1024)).toFixed(1)} MB)`);
console.log(`   Files updated/copied this build: ${updatedFiles}`);
console.log(`   Published Teacher Note Layers: ${publishedTeacherDocs.length}`);
