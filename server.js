// Math 12 class website server - no dependencies, only Node.js >= 18
// Run: node server.js   then open http://localhost:3000

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const os = require('os');
const { createStore, MIME_BY_EXT } = require('./storage');

const PORT = Number(process.env.PORT) || 3000;
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const PUBLIC_DIR = path.join(__dirname, 'public');
const SESSION_DAYS = 30;
const MAX_BODY = 6 * 1024 * 1024;
const SETUP_CODE = (process.env.SETUP_CODE || '').trim();

const store = createStore(DATA_DIR);

// ---------------------------------------------------------------- Database (kept in memory, written to storage after each change)
let db;
function emptyDb() {
  return { users: [], sessions: {}, questions: [], exams: [], assignments: [], attempts: [] };
}
function normalizeDb(d) {
  const base = emptyDb();
  for (const k of Object.keys(base)) if (!d[k]) d[k] = base[k];
  delete d._files;
  return d;
}
async function loadDb() {
  await store.init();
  const loaded = await store.loadDb();
  if (loaded) { db = normalizeDb(loaded); return; }
  db = emptyDb();
  try {
    const seed = JSON.parse(fs.readFileSync(path.join(__dirname, 'seed-questions.json'), 'utf8'));
    const now = new Date().toISOString();
    db.questions = seed.map(q => ({ ...q, id: newId(), image: null, createdAt: now, updatedAt: now }));
  } catch (e) { /* no seed file */ }
  await store.writeDb(db);
}
// Saving: batch consecutive changes, write one at a time, retry on network errors
let saveTimer = null, writing = null, pending = false;
function saveDb() {
  pending = true;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(flushDb, store.kind === 'turso' ? 250 : 50);
}
async function flushDb() {
  clearTimeout(saveTimer);
  while (writing) await writing;
  if (!pending) return;
  pending = false;
  writing = store.writeDb(db)
    .catch(e => { console.error('Failed to save data, will retry:', e.message); pending = true; saveTimer = setTimeout(flushDb, 3000); })
    .finally(() => { writing = null; });
  await writing;
}
function newId() { return crypto.randomBytes(8).toString('hex'); }

// ---------------------------------------------------------------- Passwords & sessions
function hashPassword(pw, salt = crypto.randomBytes(16).toString('hex')) {
  const hash = crypto.scryptSync(pw, salt, 64).toString('hex');
  return { salt, hash };
}
function checkPassword(pw, user) {
  const { hash } = hashPassword(pw, user.salt);
  return crypto.timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(user.passHash, 'hex'));
}
function parseCookies(req) {
  const out = {};
  (req.headers.cookie || '').split(';').forEach(p => {
    const i = p.indexOf('=');
    if (i > 0) out[p.slice(0, i).trim()] = decodeURIComponent(p.slice(i + 1).trim());
  });
  return out;
}
function currentUser(req) {
  const token = parseCookies(req).sid;
  if (!token) return null;
  const s = db.sessions[token];
  if (!s || s.exp < Date.now()) { if (s) { delete db.sessions[token]; saveDb(); } return null; }
  return db.users.find(u => u.id === s.userId) || null;
}
function publicUser(u) {
  return { id: u.id, username: u.username, name: u.name, role: u.role, note: u.note || '', createdAt: u.createdAt };
}

// ---------------------------------------------------------------- HTTP helpers
function send(res, status, data, headers = {}) {
  const body = typeof data === 'string' || Buffer.isBuffer(data) ? data : JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': typeof data === 'string' || Buffer.isBuffer(data) ? 'text/plain; charset=utf-8' : 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...headers,
  });
  res.end(body);
}
class HttpError extends Error {
  constructor(status, vi, en, code) { super(vi); this.status = status; this.en = en || vi; this.code = code; }
}
// Throw an error with a Vietnamese and an English message; the client gets the one matching its language
const fail = (status, vi, en, code) => { throw new HttpError(status, vi, en, code); };
function reqLang(req) {
  const h = String(req.headers['x-lang'] || parseCookies(req).lang || '').toLowerCase();
  return h === 'en' ? 'en' : 'vi';
}

function readBody(req, limit = MAX_BODY) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', c => {
      size += c.length;
      if (size > limit) { reject(new HttpError(413, `Dữ liệu gửi lên quá lớn (tối đa ${Math.round(limit / 1048576)} MB).`, `Upload too large (max ${Math.round(limit / 1048576)} MB).`)); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => {
      if (!chunks.length) return resolve({});
      try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))); }
      catch (e) { reject(new HttpError(400, 'Dữ liệu không hợp lệ.', 'Invalid data.')); }
    });
    req.on('error', reject);
  });
}

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.svg': 'image/svg+xml',
  '.webp': 'image/webp', '.ico': 'image/x-icon', '.json': 'application/json; charset=utf-8',
};
function serveFile(res, file) {
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) return send(res, 404, 'Not found');
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    fs.createReadStream(file).pipe(res);
  });
}
function safeJoin(base, rel) {
  const p = path.normalize(path.join(base, rel));
  return p.startsWith(base + path.sep) || p === base ? p : null;
}

// ---------------------------------------------------------------- Question validation
const TYPES = ['mcq', 'tf', 'short'];
const LEVELS = ['NB', 'TH', 'VD'];
function str(v, max = 20000) { return String(v == null ? '' : v).slice(0, max); }

async function saveImage(dataUrl) {
  const m = /^data:image\/(png|jpe?g|gif|webp);base64,(.+)$/.exec(dataUrl || '');
  if (!m) fail(400, 'Ảnh không hợp lệ (chỉ nhận PNG, JPG, GIF, WEBP).', 'Invalid image (PNG, JPG, GIF or WEBP only).');
  const ext = m[1] === 'jpeg' ? 'jpg' : m[1];
  const name = newId() + '.' + ext;
  await store.putFile(name, MIME_BY_EXT[ext], Buffer.from(m[2], 'base64'));
  return name;
}
async function cleanQuestion(b, old = {}) {
  const q = {
    type: TYPES.includes(b.type) ? b.type : fail(400, 'Dạng câu hỏi không hợp lệ.', 'Invalid question type.'),
    chapter: Math.min(6, Math.max(1, parseInt(b.chapter) || 1)),
    lesson: str(b.lesson, 200),
    level: LEVELS.includes(b.level) ? b.level : 'NB',
    content: str(b.content).trim() || fail(400, 'Chưa nhập nội dung câu hỏi.', 'Please enter the question text.'),
    solution: str(b.solution),
    tags: str(b.tags, 300),
    image: old.image || null,
  };
  if (q.type === 'mcq') {
    q.options = [0, 1, 2, 3].map(i => str((b.options || [])[i], 5000).trim());
    if (q.options.some(o => !o)) fail(400, 'Câu trắc nghiệm cần đủ 4 phương án A, B, C, D.', 'A multiple-choice question needs all 4 options A, B, C, D.');
    q.correct = parseInt(b.correct);
    if (!(q.correct >= 0 && q.correct <= 3)) fail(400, 'Chưa chọn đáp án đúng.', 'Please choose the correct answer.');
  } else if (q.type === 'tf') {
    q.statements = [0, 1, 2, 3].map(i => str((b.statements || [])[i], 5000).trim());
    if (q.statements.some(o => !o)) fail(400, 'Câu đúng/sai cần đủ 4 ý a, b, c, d.', 'A true/false question needs all 4 statements a, b, c, d.');
    q.tfAnswers = [0, 1, 2, 3].map(i => !!(b.tfAnswers || [])[i]);
  } else {
    q.shortAnswer = str(b.shortAnswer, 20).trim();
    if (!q.shortAnswer) fail(400, 'Câu trả lời ngắn cần có đáp số.', 'A short-answer question needs an answer.');
  }
  if (b.removeImage) q.image = null;
  if (b.imageData) q.image = await saveImage(b.imageData);
  return q;
}

// ---------------------------------------------------------------- Exams & versions
function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = crypto.randomInt(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
function orderByPart(ids) {
  const qs = ids.map(id => db.questions.find(q => q.id === id)).filter(Boolean);
  return TYPES.flatMap(t => qs.filter(q => q.type === t).map(q => q.id));
}
function makeVersions(questionIds, count, shuffleQ, shuffleOpt) {
  const versions = [];
  for (let v = 0; v < count; v++) {
    const items = [];
    for (const t of TYPES) {
      let ids = questionIds.filter(id => (db.questions.find(q => q.id === id) || {}).type === t);
      if (shuffleQ && v > 0) ids = shuffle(ids);
      for (const id of ids) {
        const q = db.questions.find(x => x.id === id);
        const item = { qid: id };
        if (q.type === 'mcq' || q.type === 'tf') item.order = (shuffleOpt && v > 0) ? shuffle([0, 1, 2, 3]) : [0, 1, 2, 3];
        items.push(item);
      }
    }
    versions.push({ code: String(101 + v), items });
  }
  return versions;
}
function pickByMatrix(matrix) {
  // matrix: [{chapter, type, level, count}]
  const chosen = [];
  const short = [];
  for (const cell of matrix || []) {
    const n = parseInt(cell.count) || 0;
    if (n <= 0) continue;
    const pool = db.questions.filter(q => q.chapter === parseInt(cell.chapter) && q.type === cell.type && q.level === cell.level && !chosen.includes(q.id));
    if (pool.length < n) short.push([`Chương ${cell.chapter} - ${typeName(cell.type)} - ${cell.level}: cần ${n}, chỉ có ${pool.length}`,
      `Chapter ${cell.chapter} - ${typeName(cell.type, 'en')} - ${cell.level}: need ${n}, only ${pool.length} available`]);
    chosen.push(...shuffle(pool).slice(0, n).map(q => q.id));
  }
  if (short.length) fail(400, 'Ngân hàng chưa đủ câu hỏi:\n' + short.map(x => x[0]).join('\n'), 'Not enough questions in the bank:\n' + short.map(x => x[1]).join('\n'));
  return chosen;
}
function typeName(t, lang = 'vi') {
  return (lang === 'en' ? { mcq: 'Multiple choice', tf: 'True/False', short: 'Short answer' } : { mcq: 'Trắc nghiệm', tf: 'Đúng/Sai', short: 'Trả lời ngắn' })[t] || t;
}

// Question as sent to a student taking the exam: NO answers, NO solutions
function questionForStudent(item) {
  const q = db.questions.find(x => x.id === item.qid);
  if (!q) return null;
  const out = { id: q.id, type: q.type, content: q.content, image: q.image };
  if (q.type === 'mcq') out.options = item.order.map(k => ({ k, text: q.options[k] }));
  if (q.type === 'tf') out.statements = item.order.map(k => ({ k, text: q.statements[k] }));
  return out;
}

// ---------------------------------------------------------------- Grading (Vietnamese national high-school exam format, from 2025)
// Part I: 0.25 per question. Part II: 1/2/3/4 correct statements = 0.1/0.25/0.5/1 point. Part III: 0.5 per question.
// The final score is scaled to 10.
const TF_POINTS = [0, 0.1, 0.25, 0.5, 1];
function normShort(s) { return String(s == null ? '' : s).trim().replace(/\s+/g, '').replace(',', '.').toLowerCase(); }
function shortEqual(a, b) {
  const x = normShort(a), y = normShort(b);
  if (!x) return false;
  const nx = Number(x), ny = Number(y);
  if (x !== '' && y !== '' && !isNaN(nx) && !isNaN(ny)) return Math.abs(nx - ny) < 1e-9;
  return x === y;
}
function grade(exam, versionCode, answers) {
  const version = exam.versions.find(v => v.code === versionCode) || exam.versions[0];
  let raw = 0, max = 0;
  const detail = {};
  const byChapter = {};
  for (const item of version.items) {
    const q = db.questions.find(x => x.id === item.qid);
    if (!q) continue;
    const a = answers[q.id];
    let pts = 0, full = 0, correctCount = null;
    if (q.type === 'mcq') { full = 0.25; if (a !== undefined && a !== null && Number(a) === q.correct) pts = full; }
    else if (q.type === 'tf') {
      full = 1;
      correctCount = [0, 1, 2, 3].filter(k => a && a[k] !== undefined && a[k] !== null && Boolean(a[k]) === q.tfAnswers[k]).length;
      pts = TF_POINTS[correctCount];
    } else { full = 0.5; if (shortEqual(a, q.shortAnswer)) pts = full; }
    raw += pts; max += full;
    detail[q.id] = { pts, full, correctCount };
    const c = byChapter[q.chapter] || (byChapter[q.chapter] = { pts: 0, full: 0 });
    c.pts += pts; c.full += full;
  }
  const score = max ? Math.round((raw / max) * 10 * 100) / 100 : 0;
  return { raw: Math.round(raw * 100) / 100, max: Math.round(max * 100) / 100, score, detail, byChapter };
}

function attemptEnd(att, asg) {
  let end = new Date(att.startedAt).getTime() + asg.duration * 60000;
  if (asg.deadline) end = Math.min(end, new Date(asg.deadline).getTime());
  return end;
}
function finalize(att) {
  if (att.submittedAt) return att;
  const asg = db.assignments.find(a => a.id === att.assignmentId);
  const exam = asg && db.exams.find(e => e.id === asg.examId);
  if (!exam) return att;
  const g = grade(exam, att.versionCode, att.answers || {});
  Object.assign(att, { submittedAt: new Date().toISOString(), score: g.score, raw: g.raw, max: g.max, detail: g.detail, byChapter: g.byChapter });
  saveDb();
  return att;
}
function autoFinalizeExpired() {
  const now = Date.now();
  for (const att of db.attempts) {
    if (att.submittedAt) continue;
    const asg = db.assignments.find(a => a.id === att.assignmentId);
    if (!asg) continue;
    if (now > attemptEnd(att, asg) + 60000) finalize(att);
  }
}

// ---------------------------------------------------------------- API router
const routes = [];
function route(method, pattern, role, handler) {
  const keys = [];
  const re = new RegExp('^' + pattern.replace(/:(\w+)/g, (_, k) => { keys.push(k); return '([^/]+)'; }) + '$');
  routes.push({ method, re, keys, role, handler });
}
const T = 'teacher', S = 'student', ANY = 'any', PUBLIC = 'public';

// --- First-run setup & sign-in
route('GET', '/api/status', PUBLIC, (req) => ({
  needsSetup: !db.users.some(u => u.role === 'teacher'), needsSetupCode: !!SETUP_CODE,
  setupBlocked: store.kind === 'turso' && !SETUP_CODE, user: req.user ? publicUser(req.user) : null,
}));

route('POST', '/api/setup', PUBLIC, async (req, p, res) => {
  if (db.users.some(u => u.role === 'teacher')) fail(403, 'Đã có tài khoản giáo viên.', 'A teacher account already exists.');
  if (store.kind === 'turso' && !SETUP_CODE) fail(403, 'Máy chủ chưa đặt biến môi trường SETUP_CODE nên chưa thể tạo tài khoản giáo viên.', 'The server has no SETUP_CODE environment variable, so the teacher account cannot be created yet.');
  const b = await readBody(req);
  if (SETUP_CODE && String(b.setupCode || '').trim() !== SETUP_CODE) fail(403, 'Mã thiết lập không đúng.', 'Incorrect setup code.');
  const user = createUser({ ...b, role: 'teacher' });
  return startSession(req, res, user);
});

const loginFails = {};
route('POST', '/api/login', PUBLIC, async (req, p, res) => {
  const b = await readBody(req);
  const key = String(b.username || '').toLowerCase();
  const f = loginFails[key];
  if (f && f.count >= 5 && Date.now() - f.last < 5 * 60000) fail(429, 'Sai mật khẩu quá nhiều lần. Vui lòng thử lại sau 5 phút.', 'Too many failed attempts. Please try again in 5 minutes.');
  const user = db.users.find(u => u.username === key);
  if (!user || !checkPassword(String(b.password || ''), user)) {
    loginFails[key] = { count: (f && Date.now() - f.last < 5 * 60000 ? f.count : 0) + 1, last: Date.now() };
    fail(401, 'Sai tên đăng nhập hoặc mật khẩu.', 'Wrong username or password.');
  }
  delete loginFails[key];
  return startSession(req, res, user);
});

route('POST', '/api/logout', ANY, (req, p, res) => {
  const token = parseCookies(req).sid;
  delete db.sessions[token]; saveDb();
  res.setHeader('Set-Cookie', 'sid=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0' + secureFlag(req));
  return { ok: true };
});

route('POST', '/api/me/password', ANY, async (req) => {
  const b = await readBody(req);
  if (!checkPassword(String(b.oldPassword || ''), req.user)) fail(400, 'Mật khẩu hiện tại không đúng.', 'Current password is incorrect.');
  setPassword(req.user, b.newPassword);
  saveDb();
  return { ok: true };
});

function createUser(b) {
  const username = String(b.username || '').trim().toLowerCase();
  if (!/^[a-z0-9._-]{3,30}$/.test(username)) fail(400, 'Tên đăng nhập 3–30 ký tự, chỉ gồm chữ không dấu, số, dấu chấm, gạch ngang, gạch dưới.', 'Username must be 3–30 characters: letters without accents, digits, dots, hyphens or underscores.');
  if (db.users.some(u => u.username === username)) fail(400, 'Tên đăng nhập đã tồn tại.', 'This username is already taken.');
  const name = str(b.name, 100).trim() || fail(400, 'Chưa nhập họ tên.', 'Please enter a full name.');
  const user = { id: newId(), username, name, role: b.role, note: str(b.note, 1000), createdAt: new Date().toISOString() };
  setPassword(user, b.password);
  db.users.push(user); saveDb();
  return user;
}
function setPassword(user, pw) {
  pw = String(pw || '');
  if (pw.length < 6) fail(400, 'Mật khẩu cần ít nhất 6 ký tự.', 'Password must be at least 6 characters.');
  const { salt, hash } = hashPassword(pw);
  user.salt = salt; user.passHash = hash;
}
function secureFlag(req) { return req.headers['x-forwarded-proto'] === 'https' ? '; Secure' : ''; }
function startSession(req, res, user) {
  const token = crypto.randomBytes(32).toString('hex');
  db.sessions[token] = { userId: user.id, exp: Date.now() + SESSION_DAYS * 86400000 };
  saveDb();
  res.setHeader('Set-Cookie', `sid=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_DAYS * 86400}${secureFlag(req)}`);
  return { user: publicUser(user) };
}

// --- Student management (teacher)
route('GET', '/api/students', T, () => db.users.filter(u => u.role === 'student').map(publicUser));
route('POST', '/api/students', T, async (req) => publicUser(createUser({ ...(await readBody(req)), role: 'student' })));
route('PUT', '/api/students/:id', T, async (req, p) => {
  const u = db.users.find(x => x.id === p.id && x.role === 'student') || fail(404, 'Không tìm thấy học sinh.', 'Student not found.');
  const b = await readBody(req);
  if (b.name !== undefined) u.name = str(b.name, 100).trim() || u.name;
  if (b.note !== undefined) u.note = str(b.note, 1000);
  if (b.password) {
    setPassword(u, b.password);
    for (const [t, s] of Object.entries(db.sessions)) if (s.userId === u.id) delete db.sessions[t];
  }
  saveDb();
  return publicUser(u);
});
route('DELETE', '/api/students/:id', T, (req, p) => {
  const i = db.users.findIndex(x => x.id === p.id && x.role === 'student');
  if (i < 0) fail(404, 'Không tìm thấy học sinh.', 'Student not found.');
  db.users.splice(i, 1);
  for (const [t, s] of Object.entries(db.sessions)) if (s.userId === p.id) delete db.sessions[t];
  db.attempts = db.attempts.filter(a => a.studentId !== p.id);
  db.assignments.forEach(a => { a.studentIds = a.studentIds.filter(id => id !== p.id); });
  saveDb();
  return { ok: true };
});

// --- Question bank (teacher)
route('GET', '/api/questions', T, () => db.questions.slice().sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || '')));
route('GET', '/api/questions/:id', T, (req, p) => db.questions.find(q => q.id === p.id) || fail(404, 'Không tìm thấy câu hỏi.', 'Question not found.'));
route('POST', '/api/questions', T, async (req) => {
  const q = await cleanQuestion(await readBody(req));
  const now = new Date().toISOString();
  Object.assign(q, { id: newId(), createdAt: now, updatedAt: now });
  db.questions.push(q); saveDb();
  return q;
});
route('PUT', '/api/questions/:id', T, async (req, p) => {
  const i = db.questions.findIndex(q => q.id === p.id);
  if (i < 0) fail(404, 'Không tìm thấy câu hỏi.', 'Question not found.');
  const old = db.questions[i];
  const q = await cleanQuestion(await readBody(req), old);
  db.questions[i] = { ...q, id: old.id, createdAt: old.createdAt, updatedAt: new Date().toISOString() };
  saveDb();
  return db.questions[i];
});
route('DELETE', '/api/questions/:id', T, (req, p) => {
  const used = db.exams.filter(e => e.questionIds.includes(p.id));
  if (used.length) {
    const titles = used.map(e => e.title).join(', ');
    fail(400, `Câu hỏi đang nằm trong đề: ${titles}. Hãy xóa đề đó trước.`, `This question is used in: ${titles}. Delete that exam first.`);
  }
  db.questions = db.questions.filter(q => q.id !== p.id); saveDb();
  return { ok: true };
});

// --- Exams (teacher)
route('GET', '/api/exams', T, () => db.exams.slice().reverse().map(e => ({ ...e, assignmentCount: db.assignments.filter(a => a.examId === e.id).length })));
route('GET', '/api/exams/:id', T, (req, p) => {
  const e = db.exams.find(x => x.id === p.id) || fail(404, 'Không tìm thấy đề.', 'Exam not found.');
  const questions = {};
  e.questionIds.forEach(id => { const q = db.questions.find(x => x.id === id); if (q) questions[id] = q; });
  return { ...e, questions };
});
route('POST', '/api/exams', T, async (req) => {
  const b = await readBody(req);
  const title = str(b.title, 200).trim() || fail(400, 'Chưa nhập tên đề.', 'Please enter an exam title.');
  let ids = b.mode === 'matrix' ? pickByMatrix(b.matrix) : (b.questionIds || []).filter(id => db.questions.some(q => q.id === id));
  ids = orderByPart([...new Set(ids)]);
  if (!ids.length) fail(400, 'Đề chưa có câu hỏi nào.', 'The exam has no questions.');
  const count = Math.min(24, Math.max(1, parseInt(b.versionCount) || 1));
  const exam = {
    id: newId(), title, subtitle: str(b.subtitle, 300), duration: Math.min(300, Math.max(5, parseInt(b.duration) || 90)),
    questionIds: ids, shuffleQuestions: b.shuffleQuestions !== false, shuffleOptions: b.shuffleOptions !== false,
    createdAt: new Date().toISOString(),
  };
  exam.versions = makeVersions(ids, count, exam.shuffleQuestions, exam.shuffleOptions);
  db.exams.push(exam); saveDb();
  return exam;
});
route('POST', '/api/exams/:id/regenerate', T, async (req, p) => {
  const e = db.exams.find(x => x.id === p.id) || fail(404, 'Không tìm thấy đề.', 'Exam not found.');
  if (db.assignments.some(a => a.examId === e.id)) fail(400, 'Đề đã được giao cho học sinh, không thể trộn lại.', 'This exam has already been assigned and cannot be reshuffled.');
  const b = await readBody(req);
  const count = Math.min(24, Math.max(1, parseInt(b.versionCount) || e.versions.length));
  e.versions = makeVersions(e.questionIds, count, e.shuffleQuestions, e.shuffleOptions);
  saveDb();
  return e;
});
route('DELETE', '/api/exams/:id', T, (req, p) => {
  const asg = db.assignments.filter(a => a.examId === p.id).map(a => a.id);
  db.attempts = db.attempts.filter(a => !asg.includes(a.assignmentId));
  db.assignments = db.assignments.filter(a => a.examId !== p.id);
  db.exams = db.exams.filter(e => e.id !== p.id); saveDb();
  return { ok: true };
});

// --- Assignments (teacher)
function assignmentSummary(a) {
  const exam = db.exams.find(e => e.id === a.examId);
  const atts = db.attempts.filter(x => x.assignmentId === a.id);
  return {
    ...a, examTitle: exam ? exam.title : '(đề đã xóa)', questionCount: exam ? exam.questionIds.length : 0,
    students: a.studentIds.map(id => {
      const u = db.users.find(x => x.id === id);
      const att = atts.find(x => x.studentId === id);
      return { id, name: u ? u.name : '?', status: !att ? 'chua-lam' : att.submittedAt ? 'da-nop' : 'dang-lam', score: att && att.submittedAt ? att.score : null, attemptId: att ? att.id : null };
    }),
  };
}
route('GET', '/api/assignments', T, () => { autoFinalizeExpired(); return db.assignments.slice().reverse().map(assignmentSummary); });
route('POST', '/api/assignments', T, async (req) => {
  const b = await readBody(req);
  const exam = db.exams.find(e => e.id === b.examId) || fail(400, 'Chưa chọn đề.', 'Please choose an exam.');
  const studentIds = (b.studentIds || []).filter(id => db.users.some(u => u.id === id && u.role === 'student'));
  if (!studentIds.length) fail(400, 'Chưa chọn học sinh.', 'Please choose at least one student.');
  let deadline = null;
  if (b.deadline) { const d = new Date(b.deadline); if (isNaN(d)) fail(400, 'Hạn nộp không hợp lệ.', 'Invalid deadline.'); deadline = d.toISOString(); }
  const a = {
    id: newId(), examId: exam.id, studentIds, duration: Math.min(300, Math.max(5, parseInt(b.duration) || exam.duration)),
    deadline, showSolution: b.showSolution !== false, note: str(b.note, 1000), createdAt: new Date().toISOString(),
  };
  db.assignments.push(a); saveDb();
  return assignmentSummary(a);
});
route('DELETE', '/api/assignments/:id', T, (req, p) => {
  db.attempts = db.attempts.filter(a => a.assignmentId !== p.id);
  db.assignments = db.assignments.filter(a => a.id !== p.id); saveDb();
  return { ok: true };
});
route('DELETE', '/api/attempts/:id', T, (req, p) => {
  db.attempts = db.attempts.filter(a => a.id !== p.id); saveDb();
  return { ok: true };
});

// --- Student progress (teacher)
route('GET', '/api/students/:id/progress', T, (req, p) => {
  autoFinalizeExpired();
  const u = db.users.find(x => x.id === p.id && x.role === 'student') || fail(404, 'Không tìm thấy học sinh.', 'Student not found.');
  return progressFor(u);
});
function progressFor(u) {
  const atts = db.attempts.filter(a => a.studentId === u.id && a.submittedAt).sort((a, b) => a.submittedAt.localeCompare(b.submittedAt));
  const byChapter = {};
  const history = atts.map(a => {
    const asg = db.assignments.find(x => x.id === a.assignmentId);
    const exam = asg && db.exams.find(e => e.id === asg.examId);
    for (const [ch, v] of Object.entries(a.byChapter || {})) {
      const c = byChapter[ch] || (byChapter[ch] = { pts: 0, full: 0 }); c.pts += v.pts; c.full += v.full;
    }
    return { attemptId: a.id, examTitle: exam ? exam.title : '(đề đã xóa)', score: a.score, raw: a.raw, max: a.max, submittedAt: a.submittedAt };
  });
  return { student: publicUser(u), history, byChapter };
}

// --- Attempt review (teacher: any attempt; student: own attempts only)
route('GET', '/api/attempts/:id/review', ANY, (req, p) => {
  const att = db.attempts.find(a => a.id === p.id) || fail(404, 'Không tìm thấy bài làm.', 'Attempt not found.');
  if (req.user.role === S && att.studentId !== req.user.id) fail(403, 'Không có quyền.', 'Permission denied.');
  if (!att.submittedAt) {
    if (req.user.role === S) fail(400, 'Bài chưa nộp.', 'This attempt has not been submitted yet.');
  }
  const asg = db.assignments.find(a => a.id === att.assignmentId);
  const exam = asg && db.exams.find(e => e.id === asg.examId) || fail(404, 'Đề đã bị xóa.', 'The exam has been deleted.');
  const showSol = req.user.role === T || asg.showSolution;
  const version = exam.versions.find(v => v.code === att.versionCode) || exam.versions[0];
  const questions = version.items.map(item => {
    const q = db.questions.find(x => x.id === item.qid);
    if (!q) return null;
    const out = questionForStudent(item);
    out.answer = (att.answers || {})[q.id];
    out.result = (att.detail || {})[q.id] || null;
    if (showSol) {
      out.solution = q.solution;
      if (q.type === 'mcq') out.correct = q.correct;
      if (q.type === 'tf') out.tfAnswers = q.tfAnswers;
      if (q.type === 'short') out.shortAnswer = q.shortAnswer;
    }
    return out;
  }).filter(Boolean);
  const student = db.users.find(u => u.id === att.studentId);
  return {
    attempt: { id: att.id, versionCode: att.versionCode, startedAt: att.startedAt, submittedAt: att.submittedAt, score: att.score, raw: att.raw, max: att.max },
    examTitle: exam.title, studentName: student ? student.name : '?', showSolution: showSol, questions,
  };
});

// --- Student side
route('GET', '/api/my/assignments', S, (req) => {
  autoFinalizeExpired();
  return db.assignments.filter(a => a.studentIds.includes(req.user.id)).reverse().map(a => {
    const exam = db.exams.find(e => e.id === a.examId);
    const att = db.attempts.find(x => x.assignmentId === a.id && x.studentId === req.user.id);
    return {
      id: a.id, examTitle: exam ? exam.title : '(đề đã xóa)', questionCount: exam ? exam.questionIds.length : 0,
      duration: a.duration, deadline: a.deadline, note: a.note, createdAt: a.createdAt,
      status: !att ? 'chua-lam' : att.submittedAt ? 'da-nop' : 'dang-lam', score: att && att.submittedAt ? att.score : null, attemptId: att ? att.id : null,
    };
  });
});
route('GET', '/api/my/progress', S, (req) => { autoFinalizeExpired(); return progressFor(req.user); });

route('POST', '/api/my/assignments/:id/start', S, (req, p) => {
  const asg = db.assignments.find(a => a.id === p.id && a.studentIds.includes(req.user.id)) || fail(404, 'Không tìm thấy bài được giao.', 'Assignment not found.');
  const exam = db.exams.find(e => e.id === asg.examId) || fail(404, 'Đề đã bị xóa.', 'The exam has been deleted.');
  let att = db.attempts.find(x => x.assignmentId === asg.id && x.studentId === req.user.id);
  if (!att) {
    if (asg.deadline && Date.now() > new Date(asg.deadline).getTime()) fail(400, 'Đã quá hạn nộp bài.', 'The deadline has passed.');
    const used = db.attempts.filter(x => x.assignmentId === asg.id).map(x => x.versionCode);
    const free = exam.versions.filter(v => !used.includes(v.code));
    const version = (free.length ? free : exam.versions)[crypto.randomInt((free.length ? free : exam.versions).length)];
    att = { id: newId(), assignmentId: asg.id, studentId: req.user.id, versionCode: version.code, startedAt: new Date().toISOString(), answers: {} };
    db.attempts.push(att); saveDb();
  }
  return attemptPayload(att, asg, exam);
});
function attemptPayload(att, asg, exam) {
  const end = attemptEnd(att, asg);
  if (!att.submittedAt && Date.now() > end + 60000) finalize(att);
  const version = exam.versions.find(v => v.code === att.versionCode) || exam.versions[0];
  return {
    attemptId: att.id, examTitle: exam.title, versionCode: version.code, submitted: !!att.submittedAt,
    endsAt: new Date(end).toISOString(), serverNow: new Date().toISOString(), answers: att.answers || {},
    questions: att.submittedAt ? [] : version.items.map(questionForStudent).filter(Boolean),
  };
}
route('PUT', '/api/my/attempts/:id/answers', S, async (req, p) => {
  const att = db.attempts.find(a => a.id === p.id && a.studentId === req.user.id) || fail(404, 'Không tìm thấy bài làm.', 'Attempt not found.');
  if (att.submittedAt) fail(400, 'Bài đã nộp, không thể sửa.', 'Already submitted; answers can no longer be changed.');
  const asg = db.assignments.find(a => a.id === att.assignmentId);
  if (Date.now() > attemptEnd(att, asg) + 30000) { finalize(att); fail(400, 'Đã hết giờ làm bài. Bài đã được nộp tự động.', 'Time is up. Your work was submitted automatically.', 'TIME_UP'); }
  const b = await readBody(req);
  att.answers = sanitizeAnswers(b.answers || {});
  att.savedAt = new Date().toISOString();
  saveDb();
  return { ok: true, savedAt: att.savedAt };
});
route('POST', '/api/my/attempts/:id/submit', S, async (req, p) => {
  const att = db.attempts.find(a => a.id === p.id && a.studentId === req.user.id) || fail(404, 'Không tìm thấy bài làm.', 'Attempt not found.');
  if (!att.submittedAt) {
    const asg = db.assignments.find(a => a.id === att.assignmentId);
    const b = await readBody(req);
    if (b.answers && Date.now() <= attemptEnd(att, asg) + 30000) att.answers = sanitizeAnswers(b.answers);
    finalize(att);
  }
  return { ok: true, score: att.score };
});
function sanitizeAnswers(a) {
  const out = {};
  for (const [k, v] of Object.entries(a).slice(0, 200)) {
    if (v === null || v === undefined) continue;
    if (typeof v === 'number') out[k] = v;
    else if (typeof v === 'string') out[k] = v.slice(0, 20);
    else if (typeof v === 'object') { const o = {}; for (const i of ['0', '1', '2', '3']) if (typeof v[i] === 'boolean') o[i] = v[i]; out[k] = o; }
  }
  return out;
}

// --- Backup
route('GET', '/api/backup', T, async (req, p, res) => {
  const copy = { ...db, sessions: {}, _files: {} };
  for (const name of new Set(db.questions.map(q => q.image).filter(Boolean))) {
    const f = await store.getFile(name).catch(() => null);
    if (f) copy._files[name] = { mime: f.mime, data: f.buf.toString('base64') };
  }
  res.writeHead(200, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Disposition': `attachment; filename="toan12-saoluu-${new Date().toISOString().slice(0, 10)}.json"`,
  });
  res.end(JSON.stringify(copy, null, 1));
  return undefined;
});
// Restore from a backup (also used to move data between the local copy and the online site)
route('POST', '/api/restore', T, async (req, p, res) => {
  const b = await readBody(req, 60 * 1024 * 1024);
  const d = b.data;
  if (!d || !Array.isArray(d.users) || !Array.isArray(d.questions) || !d.users.some(u => u.role === 'teacher' && u.passHash && u.salt)) {
    fail(400, 'Tệp sao lưu không hợp lệ.', 'Invalid backup file.');
  }
  for (const [name, f] of Object.entries(d._files || {})) {
    if (!/^[a-f0-9]{16}\.(png|jpg|gif|webp)$/.test(name) || !f || !f.data) continue;
    await store.putFile(name, f.mime || MIME_BY_EXT[name.split('.').pop()], Buffer.from(f.data, 'base64'));
    fileCache.delete(name);
  }
  db = normalizeDb({ ...d, sessions: {} });
  saveDb(); await flushDb();
  res.setHeader('Set-Cookie', 'sid=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0' + secureFlag(req));
  return { ok: true, counts: { questions: db.questions.length, exams: db.exams.length, users: db.users.length, attempts: db.attempts.length } };
});
route('GET', '/api/stats', T, () => ({
  questions: db.questions.length,
  byType: TYPES.reduce((o, t) => (o[t] = db.questions.filter(q => q.type === t).length, o), {}),
  byChapter: [1, 2, 3, 4, 5, 6].reduce((o, c) => (o[c] = db.questions.filter(q => q.chapter === c).length, o), {}),
  exams: db.exams.length, students: db.users.filter(u => u.role === 'student').length,
  assignments: db.assignments.length,
  recent: db.attempts.filter(a => a.submittedAt).sort((a, b) => b.submittedAt.localeCompare(a.submittedAt)).slice(0, 8).map(a => {
    const u = db.users.find(x => x.id === a.studentId);
    const asg = db.assignments.find(x => x.id === a.assignmentId);
    const e = asg && db.exams.find(x => x.id === asg.examId);
    return { attemptId: a.id, student: u ? u.name : '?', exam: e ? e.title : '?', score: a.score, submittedAt: a.submittedAt };
  }),
}));

// ---------------------------------------------------------------- Server
const fileCache = new Map();
const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://x');
    const pathname = decodeURIComponent(url.pathname);
    req.user = currentUser(req);

    if (pathname === '/healthz') return send(res, 200, 'ok');
    if (pathname.startsWith('/api/')) {
      if (req.method !== 'GET' && req.headers.origin) {
        const host = req.headers.host;
        try { if (new URL(req.headers.origin).host !== host) fail(403, 'Yêu cầu không hợp lệ.', 'Invalid request.'); } catch (e) { fail(403, 'Yêu cầu không hợp lệ.', 'Invalid request.'); }
      }
      for (const r of routes) {
        if (r.method !== req.method) continue;
        const m = r.re.exec(pathname);
        if (!m) continue;
        if (r.role !== PUBLIC) {
          if (!req.user) fail(401, 'Vui lòng đăng nhập.', 'Please sign in.', 'AUTH');
          if (r.role !== ANY && req.user.role !== r.role) fail(403, 'Không có quyền.', 'Permission denied.');
        }
        const params = {}; r.keys.forEach((k, i) => params[k] = m[i + 1]);
        const out = await r.handler(req, params, res);
        if (out !== undefined && !res.headersSent) send(res, 200, out);
        return;
      }
      fail(404, 'Không tìm thấy API.', 'API not found.');
    }

    if (pathname.startsWith('/uploads/')) {
      if (!req.user) return send(res, 401, 'Please sign in.');
      const name = path.basename(pathname.slice(9));
      let f = fileCache.get(name);
      if (!f) { f = await store.getFile(name); if (f && f.buf.length < 3 * 1024 * 1024) fileCache.set(name, f); }
      if (!f) return send(res, 404, 'Not found');
      res.writeHead(200, { 'Content-Type': f.mime, 'Cache-Control': 'private, max-age=86400' });
      return res.end(f.buf);
    }

    const f = safeJoin(PUBLIC_DIR, pathname === '/' ? 'index.html' : pathname.slice(1));
    if (!f) return send(res, 404, 'Not found');
    fs.stat(f, (err, st) => serveFile(res, !err && st.isFile() ? f : path.join(PUBLIC_DIR, 'index.html')));
  } catch (e) {
    const en = reqLang(req) === 'en';
    if (e instanceof HttpError) return send(res, e.status, { error: en ? e.en : e.message, code: e.code });
    console.error(e);
    send(res, 500, { error: (en ? 'Server error: ' : 'Lỗi máy chủ: ') + e.message });
  }
});

async function shutdown() {
  try { if (pending || writing) await flushDb(); } catch (e) { console.error(e); }
  process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

// Forgotten teacher password: start with TEACHER_RESET_PASSWORD set, sign in, then remove the variable
function resetTeacherPasswordIfAsked() {
  const pw = process.env.TEACHER_RESET_PASSWORD;
  if (!pw) return;
  const t = db.users.find(u => u.role === 'teacher');
  if (!t || checkPassword(pw, t)) return; // already set: do nothing, so sessions survive restarts
  setPassword(t, pw);
  for (const [k, s] of Object.entries(db.sessions)) if (s.userId === t.id) delete db.sessions[k];
  saveDb();
  console.log(`\n  Password reset for teacher account "${t.username}". Remove TEACHER_RESET_PASSWORD after signing in.`);
}

loadDb().then(() => {
  resetTeacherPasswordIfAsked();
  server.listen(PORT, () => {
    console.log('\n  Math 12 website is running. Data is stored in: ' + store.describe);
    console.log(`   - On this computer:   http://localhost:${PORT}`);
    for (const list of Object.values(os.networkInterfaces())) {
      for (const n of list || []) if (n.family === 'IPv4' && !n.internal) console.log(`   - On the same Wi-Fi:  http://${n.address}:${PORT}`);
    }
    if (store.kind === 'turso' && !SETUP_CODE) console.log('\n  Note: SETUP_CODE is not set, so the teacher account cannot be created yet.');
    console.log('\n  Press Ctrl + C to stop the server.\n');
  });
}).catch(e => {
  console.error('\nCould not read data: ' + e.message + '\nCheck TURSO_DATABASE_URL and TURSO_AUTH_TOKEN.\n');
  process.exit(1);
});
