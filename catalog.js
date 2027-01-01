const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOTS = {
  m0: '/Users/kingtmc/Desktop/Upgraded M0 Notes',
  m2: '/Users/kingtmc/Desktop/Upgraded M2 Notes',
  m2pp: '/Users/kingtmc/Desktop/DSE M2 Past Papers',
  corepp: '/Users/kingtmc/Desktop/DSE Mock Paper 2/DSE',
  kings: '/Users/kingtmc/Desktop/Other Topics/New Updated',
};

const M0_CHAPTER_META = {
  '01': { num: 1, label: 'Ch 01', en: 'Quadratic Equations & Number Systems', zh: '二次方程及數系', strand: 'Algebra', color: '#1B4965' },
  '02': { num: 2, label: 'Ch 02', en: 'Equations of Straight Lines', zh: '直線方程', strand: 'Coordinate Geometry', color: '#2A6F97' },
  '03': { num: 3, label: 'Ch 03', en: 'Basic Knowledge of Functions', zh: '函數的基本認識', strand: 'Functions & Graphs', color: '#2B7A78' },
  '04': { num: 4, label: 'Ch 04', en: 'Quadratic Functions & Their Graphs', zh: '二次函數及其圖像', strand: 'Functions & Graphs', color: '#1F6F78' },
  '05': { num: 5, label: 'Ch 05', en: 'More About Polynomials', zh: '續多項式', strand: 'Algebra', color: '#1B4965' },
  '06': { num: 6, label: 'Ch 06', en: 'Exponential Functions', zh: '指數函數', strand: 'Functions & Graphs', color: '#2B7A78' },
  '07': { num: 7, label: 'Ch 07', en: 'More About Quadratics & Complex Numbers', zh: '續二次方程及複數', strand: 'Algebra', color: '#283655' },
  '08': { num: 8, label: 'Ch 08', en: 'Rational Functions', zh: '有理函數', strand: 'Algebra', color: '#1B4965' },
  '09': { num: 9, label: 'Ch 09', en: 'More About Equations', zh: '續方程', strand: 'Algebra', color: '#2E4057' },
  '10-11': { num: 10, label: 'Ch 10–11', en: 'Exponent & Logarithm', zh: '指數及對數函數', strand: 'Functions & Graphs', color: '#3B6E8C' },
  '12': { num: 12, label: 'Ch 12', en: 'Solving Triangles', zh: '解三角形', strand: 'Trigonometry', color: '#7A4988' },
  '13': { num: 13, label: 'Ch 13', en: 'Compound Inequalities in One Unknown', zh: '一元複合不等式', strand: 'Algebra', color: '#1B4965' },
  '14': { num: 14, label: 'Ch 14', en: 'Graphical Method: Equations & Inequalities', zh: '圖解法解方程及不等式', strand: 'Functions & Graphs', color: '#2B7A78' },
  '15': { num: 15, label: 'Ch 15', en: 'Variation', zh: '變分', strand: 'Algebra', color: '#355C7D' },
  '16': { num: 16, label: 'Ch 16', en: 'Basic Properties of Circles', zh: '圓的基本性質', strand: 'Geometry', color: '#8C4A32' },
  '17': { num: 17, label: 'Ch 17', en: 'Loci & Equations of Circles', zh: '軌跡及圓的方程', strand: 'Coordinate Geometry', color: '#9B5B3A' },
  '18': { num: 18, label: 'Ch 18', en: 'Measures of Dispersion', zh: '離差的量度', strand: 'Statistics & Probability', color: '#3D6B59' },
  '19': { num: 19, label: 'Ch 19', en: 'More About Dispersion', zh: '續離差', strand: 'Statistics & Probability', color: '#2E5E4E' },
  '20': { num: 20, label: 'Ch 20', en: 'Basic Probability', zh: '基本概率', strand: 'Statistics & Probability', color: '#3D6B59' },
  '21': { num: 21, label: 'Ch 21', en: 'Permutation & Combination', zh: '排列與組合', strand: 'Statistics & Probability', color: '#326273' },
  '22': { num: 22, label: 'Ch 22', en: 'More About Probability', zh: '續概率', strand: 'Statistics & Probability', color: '#265363' },
  '23': { num: 23, label: 'Ch 23', en: 'More About Quadratic Inequalities', zh: '續二次不等式', strand: 'Algebra', color: '#1B4965' },
  '24': { num: 24, label: 'Ch 24', en: 'Concyclic Points & Tangents of Circles', zh: '共圓點及圓的切線', strand: 'Geometry', color: '#8C4A32' },
  '25': { num: 25, label: 'Ch 25', en: 'More About Equations of Circles', zh: '續圓的方程', strand: 'Coordinate Geometry', color: '#9B5B3A' },
  '26': { num: 26, label: 'Ch 26', en: 'Transformation of Graphs', zh: '函數圖像的變換', strand: 'Functions & Graphs', color: '#2B7A78' },
  '27': { num: 27, label: 'Ch 27', en: 'Arithmetic & Geometric Sequences (AS / GS)', zh: '等差與等比數列', strand: 'Sequences & Series', color: '#6A4C93' },
  '28': { num: 28, label: 'Ch 28', en: 'AS & GS Summation', zh: '等差與等比數列求和法', strand: 'Sequences & Series', color: '#5A3E85' },
  '29': { num: 29, label: 'Ch 29', en: 'Linear Programming', zh: '線性規劃', strand: 'Algebra', color: '#355C7D' },
  '30': { num: 30, label: 'Ch 30', en: 'Applications of Trigonometry', zh: '三角學的應用', strand: 'Trigonometry', color: '#7A4988' },
};

const M2_CHAPTER_META = {
  '00_Ch0_Basic_Knowledge': { num: 0, label: 'Ch 00', en: 'Basic Knowledge', zh: '基本知識', unit: 'Foundation & Algebra', color: '#16324F' },
  '01_Ch1_Mathematical_Induction': { num: 1, label: 'Ch 01', en: 'Mathematical Induction', zh: '數學歸納法', unit: 'Foundation & Algebra', color: '#184E77' },
  '02_Ch2_Binomial_Theorem': { num: 2, label: 'Ch 02', en: 'Binomial Theorem', zh: '二項式定理', unit: 'Foundation & Algebra', color: '#1E6091' },
  '03_Ch3_Trigonometric_Functions': { num: 3, label: 'Ch 03', en: 'Trigonometric Functions', zh: '三角函數', unit: 'Foundation & Algebra', color: '#1A759F' },
  '04_Ch4_Limit_of_a_Function': { num: 4, label: 'Ch 04', en: 'Limit of a Function', zh: '函數的極限', unit: 'Calculus 微積分', color: '#2C5E4F' },
  '05_Ch5_Differentiation': { num: 5, label: 'Ch 05', en: 'Differentiation', zh: '求導法', unit: 'Calculus 微積分', color: '#266855' },
  '06_Ch6_Applications_of_Differentiation': { num: 6, label: 'Ch 06', en: 'Applications of Differentiation', zh: '求導法的應用', unit: 'Calculus 微積分', color: '#1D7874' },
  '07_Ch7_Indefinite_Integration': { num: 7, label: 'Ch 07', en: 'Indefinite Integration', zh: '不定積分法', unit: 'Calculus 微積分', color: '#1B6B68' },
  '08_Ch8_Definite_Integration': { num: 8, label: 'Ch 08', en: 'Definite Integration', zh: '定積分法', unit: 'Calculus 微積分', color: '#195E5C' },
  '09_Ch9_Area_and_Volume': { num: 9, label: 'Ch 09', en: 'Area & Volume (Definite Integration)', zh: '定積分的應用：面積與體積', unit: 'Calculus 微積分', color: '#15504E' },
  '10_Ch10_Matrices_and_Determinants': { num: 10, label: 'Ch 10', en: 'Matrices & Determinants', zh: '矩陣與行列式', unit: 'Linear Algebra & Vectors', color: '#5E3A6E' },
  '11_Ch11_Systems_of_Linear_Equations': { num: 11, label: 'Ch 11', en: 'Systems of Linear Equations', zh: '線性方程組', unit: 'Linear Algebra & Vectors', color: '#6D3D63' },
  '12_Ch12_13_Vectors': { num: 12, label: 'Ch 12–13', en: 'Vectors (2D & 3D)', zh: '向量', unit: 'Linear Algebra & Vectors', color: '#7D3C56' },
};

const KINGS_COURSE_META = {
  '00': { num: 0, label: 'SYLLABUS', en: 'KINGS Academy Master Syllabus & Study Guide', zh: 'KINGS 數學學院總課程大綱與學習指南', strand: 'Foundations & Algebra', color: '#17324F' },
  FND001: { num: 1, label: 'FND001', en: 'Foundations of Mathematics: Logic, Set Theory & Proof', zh: '數學基礎：邏輯、集合論與證明', strand: 'Foundations & Algebra', color: '#1B4965' },
  ALG001: { num: 2, label: 'ALG001', en: 'College Algebra, Inequalities & Elementary Functions', zh: '大學代數、不等式與初等函數', strand: 'Foundations & Algebra', color: '#1E5B7A' },
  NUM001: { num: 3, label: 'NUM001', en: 'Number Theory & Modern Cryptography', zh: '數論與現代密碼學', strand: 'Foundations & Algebra', color: '#283655' },
  ALG002: { num: 4, label: 'ALG002', en: 'Linear Algebra & Matrix Analysis', zh: '線性代數與矩陣分析', strand: 'Foundations & Algebra', color: '#2A6F97' },
  ALG003: { num: 5, label: 'ALG003', en: 'Abstract Algebra: Groups, Rings, Fields & Galois Theory', zh: '抽象代數：群、環、域與伽羅瓦理論', strand: 'Foundations & Algebra', color: '#3B5284' },
  CALC001: { num: 10, label: 'CALC001', en: 'Single-Variable Differential Calculus & Applications', zh: '單變量微分學與應用', strand: 'Calculus & Analysis', color: '#1D7874' },
  CALC002: { num: 11, label: 'CALC002', en: 'Single-Variable Integral Calculus & Techniques', zh: '單變量積分學與技巧', strand: 'Calculus & Analysis', color: '#1B6B68' },
  CALC003: { num: 12, label: 'CALC003', en: 'Vectors, 3D Analytic Geometry & Vector-Valued Functions', zh: '向量、三維解析幾何與向量值函數', strand: 'Calculus & Analysis', color: '#195E5C' },
  CALC004: { num: 13, label: 'CALC004', en: 'Partial Differentiation & Multivariable Optimization', zh: '偏微分與多變量最優化', strand: 'Calculus & Analysis', color: '#266855' },
  CALC005: { num: 14, label: 'CALC005', en: 'Ordinary Differential Equations, Laplace & Fourier', zh: '常微分方程、拉普拉斯與傅里葉變換', strand: 'Calculus & Analysis', color: '#2C5E4F' },
  CALC006: { num: 15, label: 'CALC006', en: 'Multiple Integrals & Further Vector Analysis', zh: '重積分與進階向量分析', strand: 'Calculus & Analysis', color: '#15504E' },
  ANLY001: { num: 16, label: 'ANLY001', en: 'Real Analysis, Metric Spaces & Measure Theory', zh: '實分析、度量空間與測度論', strand: 'Calculus & Analysis', color: '#0F4C5C' },
  ANLY002: { num: 17, label: 'ANLY002', en: 'Complex Analysis & Conformal Geometry', zh: '複分析與保角幾何', strand: 'Calculus & Analysis', color: '#184E77' },
  ANLY003: { num: 18, label: 'ANLY003', en: 'Partial Differential Equations & Boundary Value Problems', zh: '偏微分方程與邊值問題', strand: 'Calculus & Analysis', color: '#1E6091' },
  ANLY004: { num: 19, label: 'ANLY004', en: 'Functional Analysis, Hilbert Spaces & Harmonic Analysis', zh: '泛函分析、希爾伯特空間與調和分析', strand: 'Calculus & Analysis', color: '#1A759F' },
  GEOM001: { num: 20, label: 'GEOM001', en: 'General & Algebraic Topology', zh: '一般拓撲學與代數拓撲', strand: 'Geometry & Discrete', color: '#6A4C93' },
  GEOM002: { num: 21, label: 'GEOM002', en: 'Differential Geometry: Curvature & Manifolds', zh: '微分幾何：曲率與流形', strand: 'Geometry & Discrete', color: '#5E3A6E' },
  DISC001: { num: 22, label: 'DISC001', en: 'Discrete Mathematics, Combinatorics & Graph Theory', zh: '離散數學、組合學與圖論', strand: 'Geometry & Discrete', color: '#7A4988' },
  STAT001: { num: 30, label: 'STAT001', en: 'Probability Theory, Stochastic Processes & Statistics', zh: '概率論、隨機過程與統計', strand: 'Applied, Finance & AI', color: '#8C4A32' },
  APPL001: { num: 31, label: 'APPL001', en: 'Numerical Analysis, Convex Optimization & Applied Math', zh: '數值分析與凸優化', strand: 'Applied, Finance & AI', color: '#9B5B3A' },
  PHYS001: { num: 32, label: 'PHYS001', en: 'Mathematical & Classical Physics', zh: '數學物理與經典力學', strand: 'Applied, Finance & AI', color: '#7F4F24' },
  ENGM001: { num: 33, label: 'ENGM001', en: 'Engineering Mechanics, Fluids & Structural Math', zh: '工程力學、流體與結構數學', strand: 'Applied, Finance & AI', color: '#6C584C' },
  ECON001: { num: 34, label: 'ECON001', en: 'Mathematical Economics, Econometrics & Game Theory', zh: '數理經濟學、計量經濟與博弈論', strand: 'Applied, Finance & AI', color: '#B45309' },
  FIN001: { num: 35, label: 'FIN001', en: 'Quantitative Finance & Financial Derivatives', zh: '量化金融與金融衍生品', strand: 'Applied, Finance & AI', color: '#92400E' },
  MLDS001: { num: 36, label: 'MLDS001', en: 'Mathematics for Machine Learning & Deep Learning', zh: '機器學習與深度學習數學', strand: 'Applied, Finance & AI', color: '#4338CA' },
  CLIM001: { num: 37, label: 'CLIM001', en: 'Climate & Environmental Modeling, Operations Research', zh: '氣候環境建模與運籌學', strand: 'Applied, Finance & AI', color: '#15803D' },
};

function makeDocId(rootKey, relPath) {
  const hash = crypto.createHash('sha1').update(`${rootKey}::${relPath}`).digest('hex').slice(0, 10);
  const clean = path.basename(relPath, path.extname(relPath))
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 48);
  return `${rootKey}_${clean || 'doc'}_${hash}`;
}

function safeStat(filePath) {
  try {
    const st = fs.statSync(filePath);
    return { size: st.size, mtime: st.mtimeMs };
  } catch {
    return { size: 0, mtime: 0 };
  }
}

function buildDocRecord(rootKey, relPath, meta) {
  const fullPath = path.join(ROOTS[rootKey], relPath);
  const st = safeStat(fullPath);
  const ext = path.extname(relPath).toLowerCase();
  return {
    id: makeDocId(rootKey, relPath),
    rootKey,
    relPath,
    fileName: path.basename(relPath),
    ext,
    isPdf: ext === '.pdf',
    isMarkdown: ext === '.md',
    isHtml: ext === '.html',
    size: st.size,
    mtime: st.mtime,
    ...meta,
  };
}

function classifyM0Role(fileName) {
  const lower = fileName.toLowerCase();
  if (lower.includes('solution')) return { role: 'solutions', lang: lower.includes('bilingual') ? 'BI' : 'BI', badge: 'Solutions 詳解' };
  if (lower.includes('_ans.')) return { role: 'answers', lang: 'BI', badge: 'Quick ANS 答案' };
  if (lower.includes('_en.')) return { role: 'notes_en', lang: 'EN', badge: 'Notes (EN)' };
  if (lower.includes('_zh.')) return { role: 'notes_zh', lang: 'ZH', badge: '筆記 (中文)' };
  return { role: 'notes', lang: 'BI', badge: 'Notes 雙語筆記' };
}

function classifyM2Role(fileName) {
  const lower = fileName.toLowerCase();
  if (lower.endsWith('.md')) return { role: 'audit', lang: 'ZH', badge: 'Revision Audit 修訂核對' };
  if (lower.includes('solution')) return { role: 'solutions', lang: 'BI', badge: 'Solutions & Visual Guide 詳解' };
  if (/(^|_)en(_|\.)|eng(_|\.)/i.test(fileName)) return { role: 'notes_en', lang: 'EN', badge: 'Textbook (EN)' };
  if (/(^|_)zh(_|\.)|chin(_|\.)/i.test(fileName)) return { role: 'notes_zh', lang: 'ZH', badge: '教科書 (中文)' };
  return { role: 'notes', lang: 'BI', badge: 'Textbook 雙語筆記' };
}

function scanM0() {
  const root = ROOTS.m0;
  if (!fs.existsSync(root)) return [];
  const entries = fs.readdirSync(root, { withFileTypes: true });
  const chaptersMap = new Map();

  for (const ent of entries) {
    if (!ent.isFile() || !ent.name.toLowerCase().endsWith('.pdf')) continue;
    const match = ent.name.match(/^M0_Ch(\d+(?:-\d+)?)_(.+)\.pdf$/i);
    const chKey = match ? match[1] : 'extra';
    const meta = M0_CHAPTER_META[chKey] || {
      num: parseInt(chKey, 10) || 99,
      label: match ? `Ch ${chKey}` : 'Extra',
      en: match ? match[2].replace(/_/g, ' ') : ent.name,
      zh: '',
      strand: 'Other',
      color: '#1B4965',
    };

    if (!chaptersMap.has(chKey)) {
      chaptersMap.set(chKey, {
        chapterId: `m0-ch-${chKey}`,
        shelf: 'm0',
        num: meta.num,
        label: meta.label,
        titleEn: meta.en,
        titleZh: meta.zh,
        strand: meta.strand,
        color: meta.color,
        docs: [],
      });
    }

    const roleInfo = classifyM0Role(ent.name);
    chaptersMap.get(chKey).docs.push(
      buildDocRecord('m0', ent.name, {
        shelf: 'm0',
        chapterId: `m0-ch-${chKey}`,
        chapterLabel: meta.label,
        titleEn: meta.en,
        titleZh: meta.zh,
        ...roleInfo,
      })
    );
  }

  const roleOrder = { notes: 0, notes_en: 1, notes_zh: 2, solutions: 3, answers: 4 };
  const chapters = Array.from(chaptersMap.values()).sort((a, b) => a.num - b.num);
  for (const ch of chapters) {
    ch.docs.sort((a, b) => (roleOrder[a.role] ?? 9) - (roleOrder[b.role] ?? 9));
  }
  return chapters;
}

function scanM2() {
  const root = ROOTS.m2;
  const chapters = [];
  const practiceGroups = [];
  if (!fs.existsSync(root)) return { chapters, practiceGroups };

  const entries = fs.readdirSync(root, { withFileTypes: true }).filter(e => e.isDirectory() && !e.name.startsWith('.'));
  entries.sort((a, b) => a.name.localeCompare(b.name));

  const roleOrder = { notes: 0, notes_en: 1, notes_zh: 2, solutions: 3, audit: 4 };

  for (const dir of entries) {
    if (dir.name === '14_DSE_M2_Mock_Papers') {
      practiceGroups.push(...scanM2MockPapers(dir.name));
      continue;
    }
    if (dir.name === '15_M2_Question_Bank_3000') {
      practiceGroups.push(...scanM2QuestionBank(dir.name));
      continue;
    }

    const meta = M2_CHAPTER_META[dir.name] || {
      num: parseInt(dir.name, 10) || 99,
      label: dir.name.replace(/_/g, ' '),
      en: dir.name.replace(/^\d+_Ch\d+_?/i, '').replace(/_/g, ' '),
      zh: '',
      unit: 'M2 Curriculum',
      color: '#16324F',
    };

    const dirPath = path.join(root, dir.name);
    const files = fs.readdirSync(dirPath, { withFileTypes: true })
      .filter(f => f.isFile() && /\.(pdf|md)$/i.test(f.name))
      .map(f => {
        const rel = path.join(dir.name, f.name);
        const roleInfo = classifyM2Role(f.name);
        return buildDocRecord('m2', rel, {
          shelf: 'm2',
          chapterId: `m2-ch-${meta.num}`,
          chapterLabel: meta.label,
          titleEn: meta.en,
          titleZh: meta.zh,
          ...roleInfo,
        });
      })
      .sort((a, b) => (roleOrder[a.role] ?? 9) - (roleOrder[b.role] ?? 9));

    if (files.length > 0) {
      chapters.push({
        chapterId: `m2-ch-${meta.num}`,
        shelf: 'm2',
        num: meta.num,
        label: meta.label,
        titleEn: meta.en,
        titleZh: meta.zh,
        strand: meta.unit,
        color: meta.color,
        docs: files,
      });
    }
  }

  chapters.sort((a, b) => a.num - b.num);
  return { chapters, practiceGroups };
}

function scanM2MockPapers(baseDirName) {
  const root = ROOTS.m2;
  const groups = [];
  const fullBase = path.join(root, baseDirName);

  // Study Guide
  const guideDir = path.join(fullBase, '02_Topic_Study_Guide');
  if (fs.existsSync(guideDir)) {
    const docs = fs.readdirSync(guideDir)
      .filter(f => f.toLowerCase().endsWith('.pdf'))
      .sort()
      .map(f => {
        const isTc = /_tc\./i.test(f);
        return buildDocRecord('m2', path.join(baseDirName, '02_Topic_Study_Guide', f), {
          shelf: 'm2-practice',
          chapterId: 'm2-study-guide',
          chapterLabel: 'Study Guide',
          titleEn: 'M2 Topic Study Guide',
          titleZh: 'M2 課題溫習指南',
          role: isTc ? 'notes_zh' : 'notes_en',
          lang: isTc ? 'ZH' : 'EN',
          badge: isTc ? 'Study Guide (中文)' : 'Study Guide (EN)',
        });
      });
    if (docs.length) {
      groups.push({
        chapterId: 'm2-study-guide',
        shelf: 'm2-practice',
        num: 0,
        label: 'Guide',
        titleEn: 'M2 Topic Study Guide',
        titleZh: 'M2 課題溫習指南',
        strand: 'Topic Guide & Combined',
        color: '#2B59C3',
        docs,
      });
    }
  }

  // Combined 15 Papers
  const combinedDir = path.join(fullBase, '01_Combined_All_15_Papers');
  if (fs.existsSync(combinedDir)) {
    const docs = fs.readdirSync(combinedDir)
      .filter(f => f.toLowerCase().endsWith('.pdf'))
      .sort()
      .map(f => {
        const isSol = /solution/i.test(f);
        const isTc = /_tc\./i.test(f);
        return buildDocRecord('m2', path.join(baseDirName, '01_Combined_All_15_Papers', f), {
          shelf: 'm2-practice',
          chapterId: 'm2-mock-all15',
          chapterLabel: 'All 15',
          titleEn: 'Combined 15 M2 Mock Papers',
          titleZh: '15 套 M2 模擬試卷合訂本',
          role: isSol ? (isTc ? 'solutions_zh' : 'solutions') : (isTc ? 'notes_zh' : 'notes_en'),
          lang: isTc ? 'ZH' : 'EN',
          badge: `${isSol ? 'Solutions' : 'Papers'} (${isTc ? '中文' : 'EN'})`,
        });
      });
    if (docs.length) {
      groups.push({
        chapterId: 'm2-mock-all15',
        shelf: 'm2-practice',
        num: 1,
        label: 'All 15',
        titleEn: 'Combined 15 M2 Mock Papers',
        titleZh: '15 套 M2 模擬試卷合訂本',
        strand: 'Topic Guide & Combined',
        color: '#1D4E89',
        docs,
      });
    }
  }

  // Individual Papers 01-15
  const indivDir = path.join(fullBase, '03_Individual_Papers');
  if (fs.existsSync(indivDir)) {
    const map = new Map();
    for (const f of fs.readdirSync(indivDir).filter(x => x.toLowerCase().endsWith('.pdf')).sort()) {
      const m = f.match(/^Paper_(\d+)_(Ans_)?(EN|TC)\.pdf$/i);
      if (!m) continue;
      const pNum = parseInt(m[1], 10);
      const key = m[1];
      const isAns = Boolean(m[2]);
      const lang = m[3].toUpperCase() === 'TC' ? 'ZH' : 'EN';
      if (!map.has(key)) {
        map.set(key, {
          chapterId: `m2-mock-paper-${key}`,
          shelf: 'm2-practice',
          num: 10 + pNum,
          label: `Mock ${key}`,
          titleEn: `DSE M2 Mock Paper ${key}`,
          titleZh: `DSE M2 模擬試卷第 ${pNum} 套`,
          strand: '15 M2 Mock Papers',
          color: '#3454D1',
          docs: [],
        });
      }
      map.get(key).docs.push(
        buildDocRecord('m2', path.join(baseDirName, '03_Individual_Papers', f), {
          shelf: 'm2-practice',
          chapterId: `m2-mock-paper-${key}`,
          chapterLabel: `Mock ${key}`,
          titleEn: `DSE M2 Mock Paper ${key}`,
          titleZh: `DSE M2 模擬試卷第 ${pNum} 套`,
          role: isAns ? (lang === 'ZH' ? 'solutions_zh' : 'solutions') : (lang === 'ZH' ? 'notes_zh' : 'notes_en'),
          lang,
          badge: `${isAns ? 'Solutions 題解' : 'Paper 試卷'} (${lang === 'ZH' ? '中文' : 'EN'})`,
        })
      );
    }
    const order = { notes_en: 0, notes_zh: 1, solutions: 2, solutions_zh: 3 };
    for (const g of Array.from(map.values()).sort((a, b) => a.num - b.num)) {
      g.docs.sort((a, b) => (order[a.role] ?? 9) - (order[b.role] ?? 9));
      groups.push(g);
    }
  }

  return groups;
}

function scanM2QuestionBank(baseDirName) {
  const root = ROOTS.m2;
  const fullBase = path.join(root, baseDirName);
  const subMeta = [
    { dir: '00_Full_3000', num: 100, label: '3000 Full', en: 'Full 3,000 Question Bank', zh: '3000 題完整題庫', color: '#8F2D56' },
    { dir: '01_Level1_Basic', num: 101, label: 'Level 1', en: 'Question Bank — Level 1 Basic', zh: '題庫：第一級 基礎', color: '#218380' },
    { dir: '02_Level2_Standard', num: 102, label: 'Level 2', en: 'Question Bank — Level 2 Standard', zh: '題庫：第二級 標準', color: '#D97706' },
    { dir: '03_Level3_Advanced', num: 103, label: 'Level 3', en: 'Question Bank — Level 3 Advanced', zh: '題庫：第三級 進階奪星', color: '#B91C1C' },
  ];
  const groups = [];
  const order = { notes_en: 0, notes_zh: 1, solutions: 2 };

  for (const s of subMeta) {
    const p = path.join(fullBase, s.dir);
    if (!fs.existsSync(p)) continue;
    const docs = fs.readdirSync(p)
      .filter(f => f.toLowerCase().endsWith('.pdf'))
      .map(f => {
        const isAns = /answer/i.test(f);
        const isZh = /_zh\./i.test(f);
        return buildDocRecord('m2', path.join(baseDirName, s.dir, f), {
          shelf: 'm2-practice',
          chapterId: `m2-qb-${s.dir}`,
          chapterLabel: s.label,
          titleEn: s.en,
          titleZh: s.zh,
          role: isAns ? 'solutions' : (isZh ? 'notes_zh' : 'notes_en'),
          lang: isAns ? 'BI' : (isZh ? 'ZH' : 'EN'),
          badge: isAns ? 'Answers 答案' : (isZh ? '題目 (中文)' : 'Questions (EN)'),
        });
      })
      .sort((a, b) => (order[a.role] ?? 9) - (order[b.role] ?? 9));

    if (docs.length) {
      groups.push({
        chapterId: `m2-qb-${s.dir}`,
        shelf: 'm2-practice',
        num: s.num,
        label: s.label,
        titleEn: s.en,
        titleZh: s.zh,
        strand: '3,000 Question Bank',
        color: s.color,
        docs,
      });
    }
  }
  return groups;
}

function scanM2PastPapers() {
  const root = ROOTS.m2pp;
  const groups = [];
  if (!fs.existsSync(root)) return groups;

  // 1. Official Yearly Past Papers (2012-2026) in "New"
  const newDir = path.join(root, 'New');
  if (fs.existsSync(newDir)) {
    const byYear = new Map();
    for (const f of fs.readdirSync(newDir).filter(x => x.toLowerCase().endsWith('.pdf')).sort()) {
      const m = f.match(/(\d{4})/);
      const year = m ? m[1] : 'Other';
      if (!byYear.has(year)) {
        byYear.set(year, {
          chapterId: `dse-m2-${year}`,
          shelf: 'past-papers',
          num: 3000 - (parseInt(year, 10) || 0),
          label: `${year} M2`,
          titleEn: `HKDSE ${year} M2 Past Paper`,
          titleZh: `${year} 年文憑試 M2 歷屆試題`,
          strand: 'HKDSE M2 Past Papers (2012–2026)',
          color: '#1D3557',
          docs: [],
        });
      }
      const lower = f.toLowerCase();
      let role = 'notes_en', lang = 'EN', badge = 'Paper (EN)';
      if (lower.includes('ms')) { role = 'solutions'; lang = 'BI'; badge = 'Marking Scheme 評卷參考'; }
      else if (lower.includes('chi')) { role = 'notes_zh'; lang = 'ZH'; badge = '試卷 (中文)'; }

      byYear.get(year).docs.push(
        buildDocRecord('m2pp', path.join('New', f), {
          shelf: 'past-papers',
          chapterId: `dse-m2-${year}`,
          chapterLabel: `${year} M2`,
          titleEn: `HKDSE ${year} M2 Past Paper`,
          titleZh: `${year} 年文憑試 M2 歷屆試題`,
          role,
          lang,
          badge,
        })
      );
    }
    const order = { notes_en: 0, notes_zh: 1, solutions: 2 };
    for (const g of Array.from(byYear.values()).sort((a, b) => a.num - b.num)) {
      g.docs.sort((a, b) => (order[a.role] ?? 9) - (order[b.role] ?? 9));
      groups.push(g);
    }
  }

  // 2. Official Sample / Exemplars
  const sampleBase = path.join(root, '免費官方 Sample-Practice');
  if (fs.existsSync(sampleBase)) {
    const docs = [];
    for (const sub of ['英文版 English', '中文版 Chinese']) {
      const sp = path.join(sampleBase, sub);
      if (!fs.existsSync(sp)) continue;
      for (const f of fs.readdirSync(sp).filter(x => x.toLowerCase().endsWith('.pdf')).sort().reverse()) {
        const isZh = sub.includes('中文');
        docs.push(buildDocRecord('m2pp', path.join('免費官方 Sample-Practice', sub, f), {
          shelf: 'past-papers',
          chapterId: 'dse-m2-exemplars',
          chapterLabel: 'Exemplars',
          titleEn: 'HKEAA M2 Exemplars & Briefing (2021–2026)',
          titleZh: '考評局 M2 考生表現示例與簡報',
          role: isZh ? 'notes_zh' : 'notes_en',
          lang: isZh ? 'ZH' : 'EN',
          badge: f.replace(/\.pdf$/i, '').replace(/_/g, ' '),
        }));
      }
    }
    if (docs.length) {
      groups.push({
        chapterId: 'dse-m2-exemplars',
        shelf: 'past-papers',
        num: 2000,
        label: 'Exemplars',
        titleEn: 'HKEAA M2 Exemplars & Briefing (2021–2026)',
        titleZh: '考評局 M2 考生表現示例與簡報',
        strand: 'M2 Official Exemplars & Extra Mocks',
        color: '#457B9D',
        docs,
      });
    }
  }

  // 3. HK Tutor Link Mock Sets 1-5 & School Sample
  const hktl = path.join(root, '其他網上資源', 'HK Tutor Link原創練習');
  if (fs.existsSync(hktl)) {
    const bySet = new Map();
    for (const f of fs.readdirSync(hktl).filter(x => x.toLowerCase().endsWith('.pdf')).sort()) {
      const m = f.match(/Set(\d+)/i);
      const setNum = m ? m[1] : '1';
      if (!bySet.has(setNum)) {
        bySet.set(setNum, {
          chapterId: `dse-m2-hktl-set${setNum}`,
          shelf: 'past-papers',
          num: 2100 + parseInt(setNum, 10),
          label: `Set ${setNum}`,
          titleEn: `HK Tutor Link M2 Mock Set ${setNum}`,
          titleZh: `原創 M2 模擬練習 Set ${setNum}`,
          strand: 'M2 Official Exemplars & Extra Mocks',
          color: '#2A9D8F',
          docs: [],
        });
      }
      const isMs = /_ms_/i.test(f);
      const isZh = /_zh\./i.test(f);
      bySet.get(setNum).docs.push(buildDocRecord('m2pp', path.join('其他網上資源', 'HK Tutor Link原創練習', f), {
        shelf: 'past-papers',
        chapterId: `dse-m2-hktl-set${setNum}`,
        chapterLabel: `Set ${setNum}`,
        titleEn: `HK Tutor Link M2 Mock Set ${setNum}`,
        titleZh: `原創 M2 模擬練習 Set ${setNum}`,
        role: isMs ? (isZh ? 'solutions_zh' : 'solutions') : (isZh ? 'notes_zh' : 'notes_en'),
        lang: isZh ? 'ZH' : 'EN',
        badge: `${isMs ? 'MS 答案' : 'Paper 試卷'} (${isZh ? '中文' : 'EN'})`,
      }));
    }
    const order = { notes_en: 0, notes_zh: 1, solutions: 2, solutions_zh: 3 };
    for (const g of Array.from(bySet.values()).sort((a, b) => a.num - b.num)) {
      g.docs.sort((a, b) => (order[a.role] ?? 9) - (order[b.role] ?? 9));
      groups.push(g);
    }
  }

  const schoolSample = path.join(root, '其他網上資源', '學校公開樣本卷');
  if (fs.existsSync(schoolSample)) {
    const docs = fs.readdirSync(schoolSample)
      .filter(f => f.toLowerCase().endsWith('.pdf'))
      .map(f => buildDocRecord('m2pp', path.join('其他網上資源', '學校公開樣本卷', f), {
        shelf: 'past-papers',
        chapterId: 'dse-m2-school-sample',
        chapterLabel: 'Sample',
        titleEn: 'Public School M2 Sample Paper',
        titleZh: '學校公開 M2 樣本試卷',
        role: 'notes_zh',
        lang: 'ZH',
        badge: f.replace(/\.pdf$/i, ''),
      }));
    if (docs.length) {
      groups.push({
        chapterId: 'dse-m2-school-sample',
        shelf: 'past-papers',
        num: 2200,
        label: 'Sample',
        titleEn: 'Public School M2 Sample Paper',
        titleZh: '學校公開 M2 樣本試卷',
        strand: 'M2 Official Exemplars & Extra Mocks',
        color: '#2A9D8F',
        docs,
      });
    }
  }

  return groups;
}

function scanCorePastPapers() {
  const root = ROOTS.corepp;
  const groups = [];
  if (!fs.existsSync(root)) return groups;

  const dirs = fs.readdirSync(root, { withFileTypes: true })
    .filter(d => d.isDirectory() && !d.name.startsWith('.'))
    .sort((a, b) => b.name.localeCompare(a.name));

  for (const dir of dirs) {
    const yearMatch = dir.name.match(/^(\d{4})/);
    const year = yearMatch ? parseInt(yearMatch[1], 10) : 2011;
    const isPractice = dir.name.includes('練習');
    const dirPath = path.join(root, dir.name);
    const files = fs.readdirSync(dirPath, { withFileTypes: true })
      .filter(f => f.isFile() && !f.name.startsWith('.') && /\.(pdf|docx?)$/i.test(f.name))
      .sort((a, b) => {
        const aPdf = a.name.toLowerCase().endsWith('.pdf') ? 0 : 1;
        const bPdf = b.name.toLowerCase().endsWith('.pdf') ? 0 : 1;
        if (aPdf !== bPdf) return aPdf - bPdf;
        return a.name.localeCompare(b.name);
      });

    const docs = files.map(f => {
      const lower = f.name.toLowerCase();
      let role = 'notes';
      let lang = 'BI';
      if (/mark|ms|ans|答案|solution|correct rate/i.test(f.name)) role = 'solutions';
      else if (/eng|_e\.|\(e\)/i.test(f.name)) { role = 'notes_en'; lang = 'EN'; }
      else if (/chi|中文|卷一|卷二|_c\./i.test(f.name)) { role = 'notes_zh'; lang = 'ZH'; }

      return buildDocRecord('corepp', path.join(dir.name, f.name), {
        shelf: 'past-papers',
        chapterId: `dse-core-${dir.name}`,
        chapterLabel: isPractice ? '2012 PP' : `${dir.name} Core`,
        titleEn: isPractice ? 'HKDSE 2012 Core Practice Paper' : `HKDSE ${dir.name} Core Math Past Papers`,
        titleZh: isPractice ? '2012 數學必修部分練習卷' : `${dir.name} 年文憑試數學必修部分試題`,
        role,
        lang,
        badge: f.name.replace(/\.(pdf|docx?)$/i, ''),
      });
    });

    if (docs.length) {
      groups.push({
        chapterId: `dse-core-${dir.name}`,
        shelf: 'past-papers',
        num: isPractice ? 3999 : (5000 - year),
        label: isPractice ? '2012 PP' : `${dir.name} Core`,
        titleEn: isPractice ? 'HKDSE 2012 Core Practice Paper' : `HKDSE ${dir.name} Core Math`,
        titleZh: isPractice ? '2012 必修練習卷' : `${dir.name} 年必修部分試題及評卷參考`,
        strand: 'HKDSE Core Math Past Papers (2012–2026)',
        color: '#7F4F24',
        docs,
      });
    }
  }

  return groups;
}

function scanKingsAcademy() {
  const root = ROOTS.kings;
  const chapters = [];
  if (!fs.existsSync(root)) return chapters;

  const pdfDir = path.join(root, 'PDF');
  const sylDir = path.join(root, 'Syllabi');
  const coursesDir = path.join(root, 'courses');
  if (!fs.existsSync(pdfDir)) return chapters;

  const pdfFiles = fs.readdirSync(pdfDir).filter(f => f.toLowerCase().endsWith('.pdf')).sort();
  for (const pdfFile of pdfFiles) {
    const code = pdfFile.split('_')[0];
    const meta = KINGS_COURSE_META[code] || {
      num: 90,
      label: code,
      en: pdfFile.replace(/\.pdf$/i, '').replace(/_/g, ' '),
      zh: '',
      strand: 'Applied, Finance & AI',
      color: '#17324F',
    };

    const chapterId = `kings-${code.toLowerCase()}`;
    const docs = [];

    if (code === '00') {
      if (fs.existsSync(path.join(root, 'index.html'))) {
        docs.push(buildDocRecord('kings', 'index.html', {
          shelf: 'kings',
          chapterId,
          chapterLabel: meta.label,
          titleEn: 'KINGS Academy Interactive Portal',
          titleZh: 'KINGS 學院互動主頁',
          role: 'html',
          lang: 'EN',
          badge: '🏛 Academy Portal',
        }));
      }
      if (fs.existsSync(path.join(root, 'syllabus.html'))) {
        docs.push(buildDocRecord('kings', 'syllabus.html', {
          shelf: 'kings',
          chapterId,
          chapterLabel: meta.label,
          titleEn: meta.en,
          titleZh: meta.zh,
          role: 'html',
          lang: 'EN',
          badge: '🌐 Interactive Syllabus',
        }));
      }
      docs.push(buildDocRecord('kings', path.join('PDF', pdfFile), {
        shelf: 'kings',
        chapterId,
        chapterLabel: meta.label,
        titleEn: meta.en,
        titleZh: meta.zh,
        role: 'notes',
        lang: 'EN',
        badge: '📘 Master Syllabus PDF',
      }));
    } else {
      const htmlRel = path.join('courses', code, 'index.html');
      if (fs.existsSync(path.join(root, htmlRel))) {
        docs.push(buildDocRecord('kings', htmlRel, {
          shelf: 'kings',
          chapterId,
          chapterLabel: meta.label,
          titleEn: meta.en,
          titleZh: meta.zh,
          role: 'html',
          lang: 'EN',
          badge: '🌐 Interactive HTML',
        }));
      }
      docs.push(buildDocRecord('kings', path.join('PDF', pdfFile), {
        shelf: 'kings',
        chapterId,
        chapterLabel: meta.label,
        titleEn: meta.en,
        titleZh: meta.zh,
        role: 'notes',
        lang: 'EN',
        badge: '📘 Textbook PDF',
      }));
      const sylFile = `${code}_Syllabus_and_Study_Guide.pdf`;
      if (fs.existsSync(path.join(sylDir, sylFile))) {
        docs.push(buildDocRecord('kings', path.join('Syllabi', sylFile), {
          shelf: 'kings',
          chapterId,
          chapterLabel: meta.label,
          titleEn: `${meta.en} — Syllabus`,
          titleZh: `${meta.zh}（課程大綱）`,
          role: 'syllabus',
          lang: 'EN',
          badge: '📋 Syllabus PDF',
        }));
      }
    }

    chapters.push({
      chapterId,
      shelf: 'kings',
      num: meta.num,
      label: meta.label,
      titleEn: meta.en,
      titleZh: meta.zh,
      strand: meta.strand,
      color: meta.color,
      docs,
    });
  }

  chapters.sort((a, b) => a.num - b.num);
  return chapters;
}

function scanExports(exportsDir) {
  if (!fs.existsSync(exportsDir)) return [];
  return fs.readdirSync(exportsDir, { withFileTypes: true })
    .filter(f => f.isFile() && f.name.toLowerCase().endsWith('.pdf'))
    .map(f => {
      const fullPath = path.join(exportsDir, f.name);
      const st = safeStat(fullPath);
      return {
        fileName: f.name,
        size: st.size,
        mtime: st.mtime,
        url: `/api/exports/${encodeURIComponent(f.name)}`,
      };
    })
    .sort((a, b) => b.mtime - a.mtime);
}

function buildCatalog(exportsDir) {
  const m0Chapters = scanM0();
  const { chapters: m2Chapters, practiceGroups } = scanM2();
  const kingsChapters = scanKingsAcademy();
  const m2PastPapers = scanM2PastPapers();
  const corePastPapers = scanCorePastPapers();
  const pastPaperGroups = [...m2PastPapers, ...corePastPapers];

  const allDocs = new Map();
  for (const ch of [...m0Chapters, ...m2Chapters, ...practiceGroups, ...kingsChapters, ...pastPaperGroups]) {
    for (const d of ch.docs) {
      allDocs.set(d.id, d);
    }
  }

  const shelves = [
    {
      id: 'm0',
      titleEn: 'M0 Core Mathematics',
      titleZh: '必修部分講義',
      subtitle: 'HKDSE Compulsory Part · Ch 01 – Ch 30 Upgraded Textbook & Solutions',
      chapters: m0Chapters,
    },
    {
      id: 'm2',
      titleEn: 'M2 Algebra & Calculus',
      titleZh: '單元二延伸部分',
      subtitle: 'HKDSE Extended Part Module 2 · Ch 00 – Ch 13 Textbook & Visual Guides',
      chapters: m2Chapters,
    },
    {
      id: 'm2-practice',
      titleEn: 'M2 Mocks & 3000 Bank',
      titleZh: '模擬試卷與三千題庫',
      subtitle: '15 Full Mock Papers · Topic Study Guide · Level 1–3 Question Bank',
      chapters: practiceGroups,
    },
    {
      id: 'kings',
      titleEn: '🎓 KINGS Academy',
      titleZh: '大學進階數學學院',
      subtitle: '26 University & Advanced Math Courses · Interactive HTML Textbooks, PDFs & Syllabi',
      chapters: kingsChapters,
    },
    {
      id: 'past-papers',
      titleEn: 'HKDSE Past Papers',
      titleZh: '歷屆文憑試試題',
      subtitle: '2012–2026 M2 & Core Past Papers · Marking Schemes · Official Exemplars',
      chapters: pastPaperGroups,
    },
  ];

  return {
    generatedAt: Date.now(),
    shelves,
    docMap: allDocs,
    exports: scanExports(exportsDir),
    stats: {
      m0Chapters: m0Chapters.length,
      m2Chapters: m2Chapters.length,
      kingsCourses: kingsChapters.length,
      totalDocs: allDocs.size,
      totalPdfs: Array.from(allDocs.values()).filter(d => d.isPdf).length,
    },
  };
}

module.exports = {
  ROOTS,
  buildCatalog,
  scanExports,
};
