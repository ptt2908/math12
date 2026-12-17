/* Math 12 class website – front end (bilingual: Vietnamese / English) */
'use strict';

// ------------------------------------------------------------------ Language
const LANGS = ['vi', 'en'];
let LANG = 'vi';
try { const saved = localStorage.getItem('lang'); if (LANGS.includes(saved)) LANG = saved; } catch (e) { /* storage unavailable */ }
// L(vietnamese, english): pick the text for the current language
const L = (vi, en) => (LANG === 'en' ? en : vi);
function applyLang() {
  document.documentElement.lang = LANG;
  document.cookie = `lang=${LANG}; path=/; max-age=31536000; samesite=lax`;
}
function setLang(l) {
  if (!LANGS.includes(l) || l === LANG) return;
  if (state.unsaved && !window.confirm(L('Thay đổi chưa lưu sẽ bị mất. Vẫn đổi ngôn ngữ?', 'Unsaved changes will be lost. Switch language anyway?'))) return;
  LANG = l;
  try { localStorage.setItem('lang', l); } catch (e) { /* storage unavailable */ }
  applyLang();
  render();
}
function langSwitch() {
  return `<div class="lang" role="group" aria-label="Language"><button type="button" data-lang="vi" class="${LANG === 'vi' ? 'on' : ''}" title="Tiếng Việt">VI</button><button type="button" data-lang="en" class="${LANG === 'en' ? 'on' : ''}" title="English">EN</button></div>`;
}
document.addEventListener('click', e => { const b = e.target.closest('[data-lang]'); if (b) setLang(b.dataset.lang); });

// ------------------------------------------------------------------ Curriculum labels
const CHAPTERS = {
  1: ['Ứng dụng đạo hàm để khảo sát và vẽ đồ thị hàm số', 'Applications of derivatives to study and sketch graphs of functions'],
  2: ['Vectơ và hệ trục tọa độ trong không gian', 'Vectors and coordinate systems in space'],
  3: ['Các số đặc trưng đo mức độ phân tán của mẫu số liệu ghép nhóm', 'Measures of dispersion for grouped data'],
  4: ['Nguyên hàm và tích phân', 'Antiderivatives and integrals'],
  5: ['Phương pháp tọa độ trong không gian', 'Coordinate methods in space'],
  6: ['Xác suất có điều kiện', 'Conditional probability'],
};
const CH_IDS = Object.keys(CHAPTERS);
const chName = c => L(...CHAPTERS[c]);
const TYPES = ['mcq', 'tf', 'short'];
const TYPE_NAME = { mcq: ['Trắc nghiệm', 'Multiple choice'], tf: ['Đúng/Sai', 'True/False'], short: ['Trả lời ngắn', 'Short answer'] };
const typeName = t => L(...TYPE_NAME[t]);
const LEVELS = ['NB', 'TH', 'VD'];
const LEVEL_NAME = { NB: ['Biết', 'Recall'], TH: ['Hiểu', 'Understand'], VD: ['Vận dụng', 'Apply'] };
const levelName = l => L(...LEVEL_NAME[l]);
const PART = { mcq: 'I', tf: 'II', short: 'III' };
const POINTS = { mcq: 0.25, tf: 1, short: 0.5 };
const LETTERS = 'ABCD';
const TF_LETTERS = 'abcd';
const trueWord = () => L('Đúng', 'True');
const falseWord = () => L('Sai', 'False');

const partTitle = t => ({
  mcq: L('PHẦN I. Câu trắc nghiệm nhiều phương án lựa chọn.', 'PART I. Multiple-choice questions.'),
  tf: L('PHẦN II. Câu trắc nghiệm đúng sai.', 'PART II. True/false questions.'),
  short: L('PHẦN III. Câu trắc nghiệm trả lời ngắn.', 'PART III. Short-answer questions.'),
})[t];
const partNote = (t, n) => ({
  mcq: L(`Thí sinh trả lời từ câu 1 đến câu ${n}. Mỗi câu hỏi thí sinh chỉ chọn một phương án.`, `Answer questions 1 to ${n}. Choose only one option for each question.`),
  tf: L(`Thí sinh trả lời từ câu 1 đến câu ${n}. Trong mỗi ý a), b), c), d) ở mỗi câu, thí sinh chọn đúng hoặc sai.`, `Answer questions 1 to ${n}. For each statement a), b), c), d), choose true or false.`),
  short: L(`Thí sinh trả lời từ câu 1 đến câu ${n}.`, `Answer questions 1 to ${n}.`),
})[t];
const qWord = () => L('Câu', 'Question');

const state = { user: null, needsSetup: false, status: {}, cleanup: null, unsaved: false };

// ------------------------------------------------------------------ Helpers
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function fmtNum(n) {
  if (n == null || isNaN(n)) return '–';
  const s = (Math.round(n * 100) / 100).toString();
  return LANG === 'en' ? s : s.replace('.', ',');
}
function fmtDate(s) {
  if (!s) return '';
  const d = new Date(s), loc = LANG === 'en' ? 'en-GB' : 'vi-VN';
  return d.toLocaleDateString(loc) + ' ' + d.toLocaleTimeString(loc, { hour: '2-digit', minute: '2-digit' });
}
function toast(msg, bad) {
  const el = document.createElement('div');
  el.textContent = msg;
  if (bad) el.className = 'bad';
  $('#toast').appendChild(el);
  setTimeout(() => el.remove(), bad ? 6000 : 3000);
}
async function api(method, url, body) {
  const opt = { method, credentials: 'same-origin', headers: { 'X-Lang': LANG } };
  if (body !== undefined) { opt.headers['Content-Type'] = 'application/json'; opt.body = JSON.stringify(body); }
  const r = await fetch(url, opt);
  let data = null, isJson = (r.headers.get('content-type') || '').includes('application/json');
  try { data = isJson ? await r.json() : null; } catch (e) { isJson = false; }
  if (r.ok && !isJson) throw new Error(L('Máy chủ đang khởi động, vui lòng chờ khoảng 1 phút rồi thử lại.', 'The server is starting up. Please wait about a minute and try again.'));
  if (!r.ok) {
    if (r.status === 401 && state.user) { state.user = null; render(); }
    const err = new Error((data && data.error) || (L('Lỗi ', 'Error ') + r.status));
    err.code = data && data.code;
    throw err;
  }
  return data;
}
function go(hash) { if (location.hash === hash) render(); else location.hash = hash; }
function randomPass() {
  const a = 'abcdefghjkmnpqrstuvwxyz23456789';
  return Array.from(crypto.getRandomValues(new Uint8Array(8)), b => a[b % a.length]).join('');
}

// Dialogs
function modal(html, wide) {
  const bg = document.createElement('div');
  bg.className = 'modal-bg';
  bg.innerHTML = `<div class="modal ${wide ? 'wide' : ''}">${html}</div>`;
  document.body.appendChild(bg);
  bg.addEventListener('mousedown', e => { if (e.target === bg) bg.remove(); });
  return bg;
}
function confirmBox(msg, okText, danger = false) {
  return new Promise(res => {
    const m = modal(`<p style="margin-top:0;white-space:pre-line">${esc(msg)}</p>
      <div class="row end"><button data-x="0">${L('Hủy', 'Cancel')}</button><button data-x="1" class="${danger ? 'danger' : 'primary'}">${esc(okText || L('Đồng ý', 'OK'))}</button></div>`);
    m.addEventListener('click', e => { const b = e.target.closest('[data-x]'); if (b) { m.remove(); res(b.dataset.x === '1'); } });
  });
}
function promptBox(title, fields, okText) {
  return new Promise(res => {
    const m = modal(`<h2>${esc(title)}</h2>
      ${fields.map(f => `<div class="field"><label class="f">${esc(f.label)}</label>
        ${f.type === 'textarea' ? `<textarea name="${f.name}">${esc(f.value || '')}</textarea>` : `<input type="${f.type || 'text'}" name="${f.name}" value="${esc(f.value || '')}">`}
        ${f.hint ? `<div class="hint">${esc(f.hint)}</div>` : ''}</div>`).join('')}
      <div class="err"></div>
      <div class="row end"><button data-x="0">${L('Hủy', 'Cancel')}</button><button data-x="1" class="primary">${esc(okText || L('Lưu', 'Save'))}</button></div>`);
    const first = $('input,textarea', m); if (first) first.focus();
    m.addEventListener('click', e => {
      const b = e.target.closest('[data-x]'); if (!b) return;
      if (b.dataset.x === '0') { m.remove(); return res(null); }
      const out = {}; $$('[name]', m).forEach(i => out[i.name] = i.value);
      m.remove(); res(out);
    });
  });
}

// ------------------------------------------------------------------ Rendering text with formulas
function renderTex(tex, display) {
  if (window.katex) {
    try { return katex.renderToString(tex, { displayMode: display, throwOnError: false, strict: 'ignore' }); } catch (e) { /* fall through */ }
  }
  return `<code>${esc(display ? '$$' + tex + '$$' : '$' + tex + '$')}</code>`;
}
// mode 'html' = render formulas with KaTeX; mode 'tex' = keep LaTeX source (used for the Word export)
function rich(text, mode = 'html') {
  if (!text) return '';
  const maths = [];
  let s = String(text).replace(/\$\$([\s\S]+?)\$\$|\\\[([\s\S]+?)\\\]|\\\(([\s\S]+?)\\\)|\$((?:\\\$|[^$])+?)\$/g, (m, a, b, c, d) => {
    maths.push(a !== undefined ? [a, true] : b !== undefined ? [b, true] : c !== undefined ? [c, false] : [d, false]);
    return '\u0001' + (maths.length - 1) + '\u0001';
  });
  s = esc(s);
  const lines = s.split('\n');
  const out = [];
  for (let i = 0; i < lines.length;) {
    if (/^\s*\|.*\|\s*$/.test(lines[i])) {
      const rows = [];
      while (i < lines.length && /^\s*\|.*\|\s*$/.test(lines[i])) { rows.push(lines[i].trim().slice(1, -1).split('|').map(c => c.trim())); i++; }
      const sepIdx = rows.findIndex(r => r.every(c => /^:?-{2,}:?$/.test(c)));
      const body = rows.filter((r, k) => k !== sepIdx);
      out.push('<table class="qtable">' + body.map((r, k) => '<tr>' + r.map(c => (sepIdx === 1 && k === 0) ? `<th>${c}</th>` : `<td>${c}</td>`).join('') + '</tr>').join('') + '</table>');
    } else { out.push(lines[i]); i++; }
  }
  s = out.join('\n')
    .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
    .replace(/\n?(<table[\s\S]*?<\/table>)\n?/g, '$1')
    .replace(/\n/g, '<br>');
  s = s.replace(/\u0001(\d+)\u0001/g, (m, n) => {
    const [tex, disp] = maths[n];
    return mode === 'tex' ? esc(disp ? '$$' + tex + '$$' : '$' + tex + '$') : renderTex(tex, disp);
  });
  return s;
}
function plainLen(s) { return String(s || '').replace(/\\[a-zA-Z]+/g, 'x').replace(/[${}^_\\]/g, '').length; }
function optCols(texts) {
  const m = Math.max(...texts.map(plainLen));
  if (texts.some(t => /\\dfrac|\\frac|\\int|\\sqrt/.test(t)) && m < 22) return 'c4';
  return m <= 18 ? 'c4' : m <= 42 ? 'c2' : 'c1';
}
function imgHtml(img) { return img ? `<img class="qimg" src="/uploads/${esc(img)}" alt="${L('Hình minh họa', 'Figure')}">` : ''; }

// Shrink large images before upload (longest side 1600px) so pages stay light and saves stay fast
function shrinkImage(file) {
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onerror = reject;
    fr.onload = () => {
      const src = fr.result;
      if (file.type === 'image/gif' || (file.size < 400 * 1024 && !/heic|heif/i.test(file.type))) return resolve(src);
      const img = new Image();
      img.onerror = reject;
      img.onload = () => {
        const k = Math.min(1, 1600 / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        const g = c.getContext('2d');
        g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
        g.drawImage(img, 0, 0, c.width, c.height);
        const png = c.toDataURL('image/png');
        const jpg = c.toDataURL('image/jpeg', 0.88);
        const best = png.length < jpg.length * 1.3 ? png : jpg; // keep PNG for diagrams and graphs so lines stay sharp
        resolve(best.length < src.length ? best : src);
      };
      img.src = src;
    };
    fr.readAsDataURL(file);
  });
}

// One question as the teacher sees it; order = option order within an exam version
function questionBody(q, { order = [0, 1, 2, 3], showAnswer = false, showSolution = false, mode = 'html' } = {}) {
  let h = `<div class="q">${rich(q.content, mode)}${mode === 'html' ? imgHtml(q.image) : (q.image ? `<p><i>[${L('Hình minh họa', 'Figure')}]</i></p>` : '')}`;
  if (q.type === 'mcq') {
    const texts = order.map(k => q.options[k]);
    h += `<div class="opts ${optCols(texts)}">` + order.map((k, i) =>
      `<div class="opt ${showAnswer && k === q.correct ? 'correct' : ''}"><b>${LETTERS[i]}.</b> ${rich(q.options[k], mode)}</div>`).join('') + '</div>';
  } else if (q.type === 'tf') {
    h += order.map((k, i) => `<div class="st"><b>${TF_LETTERS[i]})</b> ${rich(q.statements[k], mode)}${showAnswer ? ` <span class="${q.tfAnswers[k] ? 'mark-ok' : 'mark-bad'}">[${q.tfAnswers[k] ? trueWord() : falseWord()}]</span>` : ''}</div>`).join('');
  } else if (showAnswer) {
    h += `<div class="st"><b>${L('Đáp số', 'Answer')}:</b> <span class="mark-ok">${esc(q.shortAnswer)}</span></div>`;
  }
  if (showSolution && q.solution) h += `<div class="sol"><span class="lbl">${L('Lời giải', 'Solution')}</span>${rich(q.solution, mode)}</div>`;
  return h + '</div>';
}
function metaTags(q) {
  return `<span class="tag ${q.type}">${typeName(q.type)}</span><span class="tag ${q.level}">${levelName(q.level)}</span>
    <span class="tag">${L('Chương', 'Chapter')} ${q.chapter}</span>${q.lesson ? `<span class="muted small">${esc(q.lesson)}</span>` : ''}`;
}
const chapterOptions = (withNum = true) => CH_IDS.map(c => `<option value="${c}">${withNum ? L('Chương', 'Chapter') + ' ' : ''}${c}. ${esc(chName(c))}</option>`).join('');
const typeOptions = () => TYPES.map(k => `<option value="${k}">${typeName(k)}</option>`).join('');
const levelOptions = () => LEVELS.map(k => `<option value="${k}">${levelName(k)}</option>`).join('');

// ------------------------------------------------------------------ Layout & routing
const navTeacher = () => [
  ['#/', '◎', L('Tổng quan', 'Dashboard')], ['#/questions', '❖', L('Ngân hàng câu hỏi', 'Question bank')], ['#/exams', '▤', L('Đề thi', 'Exams')],
  ['#/assignments', '✎', L('Giao bài & kết quả', 'Assignments & results')], ['#/students', '☺', L('Học sinh', 'Students')], ['#/account', '⚙', L('Tài khoản', 'Account')],
];
const navStudent = () => [['#/', '✎', L('Bài được giao', 'My assignments')], ['#/progress', '▲', L('Kết quả học tập', 'My progress')], ['#/account', '⚙', L('Tài khoản', 'Account')]];
const brandName = () => L('Toán 12', 'Math 12');

function parseHash() {
  const h = location.hash.replace(/^#/, '') || '/';
  const [p, qs] = h.split('?');
  return { path: p || '/', query: new URLSearchParams(qs || '') };
}
function shell(content) {
  const nav = state.user.role === 'teacher' ? navTeacher() : navStudent();
  const { path } = parseHash();
  const active = nav.slice().reverse().find(([h]) => h === '#/' ? path === '/' : ('#' + path).startsWith(h));
  $('#app').innerHTML = `
    <button class="menu-btn" id="menuBtn">☰ Menu</button>
    <div class="shell">
      <aside class="side" id="side">
        <div class="brand"><div class="logo">∫</div><div>${brandName()}<small>${state.user.role === 'teacher' ? L('Khu vực giáo viên', 'Teacher area') : L('Góc học tập', 'Student area')}</small></div></div>
        <nav class="nav">${nav.map(n => `<a href="${n[0]}" class="${n === active ? 'active' : ''}"><span class="ico">${n[1]}</span>${n[2]}</a>`).join('')}</nav>
        <div class="who"><div class="langrow">${langSwitch()}</div><b>${esc(state.user.name)}</b>@${esc(state.user.username)}<button id="logout">${L('Đăng xuất', 'Sign out')}</button></div>
      </aside>
      <main class="main" id="main">${content || ''}</main>
    </div>`;
  $('#logout').onclick = async () => { await api('POST', '/api/logout').catch(() => {}); state.user = null; location.hash = '#/'; render(); };
  $('#menuBtn').onclick = () => $('#side').classList.toggle('open');
  $('#side').addEventListener('click', e => { if (e.target.closest('a')) $('#side').classList.remove('open'); });
  return $('#main');
}

const ROUTES_T = [
  [/^\/$/, viewDashboard], [/^\/questions$/, viewQuestions], [/^\/questions\/new$/, m => viewQuestionEdit(m, null)],
  [/^\/questions\/(\w+)$/, viewQuestionEdit], [/^\/exams$/, viewExams], [/^\/exams\/new$/, viewExamNew],
  [/^\/exams\/(\w+)$/, viewExam], [/^\/print\/(\w+)\/(\w+)\/(de|loigiai|dapan)$/, viewPrint, true],
  [/^\/assignments$/, viewAssignments], [/^\/attempts\/(\w+)$/, viewReview], [/^\/students$/, viewStudents],
  [/^\/students\/(\w+)$/, viewStudentProgress], [/^\/account$/, viewAccount],
];
const ROUTES_S = [
  [/^\/$/, viewMyAssignments], [/^\/take\/(\w+)$/, viewTake, true], [/^\/attempts\/(\w+)$/, viewReview],
  [/^\/progress$/, viewMyProgress], [/^\/account$/, viewAccount],
];

async function render() {
  if (state.cleanup) { try { state.cleanup(); } catch (e) { /* ignore */ } state.cleanup = null; }
  state.unsaved = false;
  window.onbeforeunload = null;
  document.title = L('Toán 12 – Lớp học của tôi', 'Math 12 – My class');
  if (!state.user) return state.needsSetup ? viewSetup() : viewLogin();
  const { path } = parseHash();
  const routes = state.user.role === 'teacher' ? ROUTES_T : ROUTES_S;
  for (const [re, fn, bare] of routes) {
    const m = re.exec(path);
    if (!m) continue;
    const main = bare ? (($('#app').innerHTML = '<div id="main"></div>'), $('#main')) : shell(`<div class="muted">${L('Đang tải…', 'Loading…')}</div>`);
    try { await fn(main, ...m.slice(1)); }
    catch (e) { main.innerHTML = `<div class="card"><h2>${L('Có lỗi xảy ra', 'Something went wrong')}</h2><p>${esc(e.message)}</p><a class="btn" href="#/">${L('Về trang chủ', 'Back to home')}</a></div>`; }
    window.scrollTo(0, 0);
    return;
  }
  shell(`<div class="card empty">${L('Không tìm thấy trang.', 'Page not found.')} <a href="#/">${L('Về trang chủ', 'Back to home')}</a></div>`);
}
window.addEventListener('hashchange', render);

// ------------------------------------------------------------------ Sign-in & first-run setup
function authPage(inner) {
  $('#app').innerHTML = `<div class="auth"><div class="card"><div class="authlang">${langSwitch()}</div>
    <div class="brand"><div class="logo">∫</div><div>${brandName()}<small>${L('Lớp học trực tuyến', 'Online class')}</small></div></div>${inner}</div></div>`;
}
function viewLogin() {
  authPage(`<h2>${L('Đăng nhập', 'Sign in')}</h2>
    <form id="f"><div class="field"><label class="f">${L('Tên đăng nhập', 'Username')}</label><input type="text" name="username" autocomplete="username" autocapitalize="none" required></div>
    <div class="field"><label class="f">${L('Mật khẩu', 'Password')}</label><input type="password" name="password" autocomplete="current-password" required></div>
    <div class="err" id="err"></div><button class="primary" style="width:100%;justify-content:center">${L('Đăng nhập', 'Sign in')}</button></form>
    <p class="hint">${L('Học sinh chưa có tài khoản? Hãy nhờ thầy/cô tạo giúp.', 'No account yet? Ask your teacher to create one for you.')}</p>`);
  $('#f').onsubmit = async e => {
    e.preventDefault();
    const fd = Object.fromEntries(new FormData(e.target));
    try { const r = await api('POST', '/api/login', fd); state.user = r.user; render(); }
    catch (err) { $('#err').textContent = err.message; }
  };
}
function viewSetup() {
  if (state.status.setupBlocked) {
    authPage(`<h2>${L('Chưa thể thiết lập', 'Setup not available yet')}</h2><p>${L(
      'Máy chủ chưa có biến môi trường <code>SETUP_CODE</code> (mã thiết lập). Hãy thêm biến này trong phần cài đặt của dịch vụ đang chạy trang web rồi tải lại trang.',
      'The server has no <code>SETUP_CODE</code> environment variable. Add it in the settings of the service that runs this site, then reload the page.')}</p>`);
    return;
  }
  authPage(`<h2>${L('Thiết lập lần đầu', 'First-time setup')}</h2><p class="muted small" style="margin-top:0">${L('Tạo tài khoản giáo viên. Đây là tài khoản quản trị duy nhất của trang.', 'Create the teacher account. It is the only admin account on this site.')}</p>
    <form id="f">${state.status.needsSetupCode ? `<div class="field"><label class="f">${L('Mã thiết lập', 'Setup code')}</label><input type="password" name="setupCode" required autocomplete="off"><div class="hint">${L('Là giá trị SETUP_CODE đã đặt khi đưa trang lên Internet.', 'The SETUP_CODE value you set when deploying the site.')}</div></div>` : ''}
    <div class="field"><label class="f">${L('Họ tên', 'Full name')}</label><input type="text" name="name" required></div>
    <div class="field"><label class="f">${L('Tên đăng nhập', 'Username')}</label><input type="text" name="username" autocapitalize="none" required><div class="hint">${L('Chữ không dấu, số, dấu chấm, gạch ngang hoặc gạch dưới, ví dụ: thay.nam', 'Letters without accents, digits, dots, hyphens or underscores, e.g. mr.nam')}</div></div>
    <div class="field"><label class="f">${L('Mật khẩu', 'Password')}</label><input type="password" name="password" autocomplete="new-password" required minlength="6"></div>
    <div class="field"><label class="f">${L('Nhập lại mật khẩu', 'Confirm password')}</label><input type="password" name="password2" autocomplete="new-password" required></div>
    <div class="err" id="err"></div><button class="primary" style="width:100%;justify-content:center">${L('Tạo tài khoản giáo viên', 'Create teacher account')}</button></form>`);
  $('#f').onsubmit = async e => {
    e.preventDefault();
    const fd = Object.fromEntries(new FormData(e.target));
    if (fd.password !== fd.password2) { $('#err').textContent = L('Hai mật khẩu không khớp.', 'The passwords do not match.'); return; }
    try { const r = await api('POST', '/api/setup', fd); state.user = r.user; state.needsSetup = false; location.hash = '#/'; render(); }
    catch (err) { $('#err').textContent = err.message; }
  };
}

// ------------------------------------------------------------------ TEACHER: Dashboard
async function viewDashboard(main) {
  const s = await api('GET', '/api/stats');
  const maxCh = Math.max(1, ...Object.values(s.byChapter));
  main.innerHTML = `
    <div class="page-head"><div><h1>${L('Chào', 'Hello')} ${esc(state.user.name)}!</h1><div class="sub">${L('Tổng quan lớp học Toán 12', 'Your Math 12 class at a glance')}</div></div><div class="spacer"></div>
      <a class="btn" href="#/questions/new">+ ${L('Thêm câu hỏi', 'Add question')}</a><a class="btn primary" href="#/exams/new">+ ${L('Tạo đề mới', 'New exam')}</a></div>
    <div class="grid4">
      <div class="card stat"><span class="num">${s.questions}</span><span class="lbl">${L('Câu hỏi trong ngân hàng', 'Questions in the bank')}</span></div>
      <div class="card stat"><span class="num">${s.exams}</span><span class="lbl">${L('Đề thi đã tạo', 'Exams created')}</span></div>
      <div class="card stat"><span class="num">${s.assignments}</span><span class="lbl">${L('Lượt giao bài', 'Assignments')}</span></div>
      <div class="card stat"><span class="num">${s.students}</span><span class="lbl">${L('Học sinh', 'Students')}</span></div>
    </div>
    <div class="grid2" style="margin-top:20px">
      <div class="card"><h2>${L('Câu hỏi theo chương', 'Questions by chapter')}</h2>
        ${CH_IDS.map(c => `<div class="chline"><span>${L('Ch.', 'Ch.')}${c} · ${esc(chName(c))}</span><div class="bar"><i style="width:${s.byChapter[c] / maxCh * 100}%"></i></div><b>${s.byChapter[c]}</b></div>`).join('')}
        <p class="small muted" style="margin-bottom:0">${typeName('mcq')}: <b>${s.byType.mcq}</b> · ${typeName('tf')}: <b>${s.byType.tf}</b> · ${typeName('short')}: <b>${s.byType.short}</b></p>
      </div>
      <div class="card"><h2>${L('Bài nộp gần đây', 'Recent submissions')}</h2>
        ${s.recent.length ? `<table class="list">${s.recent.map(r => `<tr><td><b>${esc(r.student)}</b><div class="small muted">${esc(r.exam)}</div></td>
          <td class="small muted">${fmtDate(r.submittedAt)}</td><td><b>${fmtNum(r.score)}</b></td><td><a href="#/attempts/${r.attemptId}">${L('Xem', 'View')}</a></td></tr>`).join('')}</table>`
          : `<div class="empty">${L('Chưa có bài nộp nào.', 'No submissions yet.')}<br>${s.students ? `<a href="#/assignments">${L('Giao bài cho học sinh', 'Assign an exam')}</a>` : `<a href="#/students">${L('Tạo tài khoản học sinh trước', 'Create student accounts first')}</a>`}</div>`}
      </div>
    </div>`;
}

// ------------------------------------------------------------------ TEACHER: Question bank
const qFilter = { chapter: '', type: '', level: '', text: '' };
async function viewQuestions(main) {
  const all = await api('GET', '/api/questions');
  main.innerHTML = `
    <div class="page-head"><div><h1>${L('Ngân hàng câu hỏi', 'Question bank')}</h1><div class="sub">${all.length} ${L('câu hỏi', 'questions')}</div></div><div class="spacer"></div>
      <a class="btn primary" href="#/questions/new">+ ${L('Thêm câu hỏi', 'Add question')}</a></div>
    <div class="card tight"><div class="row">
      <select id="fc" style="max-width:300px"><option value="">${L('Tất cả chương', 'All chapters')}</option>${chapterOptions()}</select>
      <select id="ft" style="max-width:170px"><option value="">${L('Mọi dạng', 'All types')}</option>${typeOptions()}</select>
      <select id="fl" style="max-width:150px"><option value="">${L('Mọi mức độ', 'All levels')}</option>${levelOptions()}</select>
      <input type="search" id="fx" placeholder="${L('Tìm theo nội dung, bài học, nhãn…', 'Search text, lesson, tags…')}" style="flex:1;min-width:200px">
    </div></div>
    <div class="card" id="qlist"></div>`;
  $('#fc').value = qFilter.chapter; $('#ft').value = qFilter.type; $('#fl').value = qFilter.level; $('#fx').value = qFilter.text;
  const draw = () => {
    Object.assign(qFilter, { chapter: $('#fc').value, type: $('#ft').value, level: $('#fl').value, text: $('#fx').value.trim().toLowerCase() });
    const list = all.filter(q => (!qFilter.chapter || q.chapter == qFilter.chapter) && (!qFilter.type || q.type === qFilter.type) && (!qFilter.level || q.level === qFilter.level)
      && (!qFilter.text || [q.content, q.lesson, q.tags, ...(q.options || []), ...(q.statements || [])].join(' ').toLowerCase().includes(qFilter.text)));
    $('#qlist').innerHTML = list.length ? list.map(q => `
      <div class="qitem"><div class="meta">${metaTags(q)}<span class="spacer"></span>
        <button class="sm ghost" data-sol="${q.id}">${L('Đáp án', 'Answer')}</button><a class="btn sm" href="#/questions/${q.id}">${L('Sửa', 'Edit')}</a><button class="sm danger" data-del="${q.id}">${L('Xóa', 'Delete')}</button></div>
        <div data-body="${q.id}">${questionBody(q)}</div></div>`).join('')
      : `<div class="empty">${L('Không có câu hỏi phù hợp.', 'No matching questions.')}</div>`;
  };
  ['#fc', '#ft', '#fl'].forEach(s => $(s).onchange = draw);
  $('#fx').oninput = draw;
  draw();
  $('#qlist').onclick = async e => {
    const sol = e.target.closest('[data-sol]'), del = e.target.closest('[data-del]');
    if (sol) {
      const q = all.find(x => x.id === sol.dataset.sol);
      const box = $(`[data-body="${q.id}"]`);
      const on = box.dataset.on !== '1';
      box.dataset.on = on ? '1' : '';
      box.innerHTML = questionBody(q, { showAnswer: on, showSolution: on });
      sol.textContent = on ? L('Ẩn đáp án', 'Hide answer') : L('Đáp án', 'Answer');
    }
    if (del && await confirmBox(L('Xóa câu hỏi này khỏi ngân hàng?', 'Delete this question from the bank?'), L('Xóa', 'Delete'), true)) {
      try { await api('DELETE', '/api/questions/' + del.dataset.del); all.splice(all.findIndex(q => q.id === del.dataset.del), 1); draw(); toast(L('Đã xóa câu hỏi.', 'Question deleted.')); }
      catch (err) { toast(err.message, true); }
    }
  };
}

async function viewQuestionEdit(main, id) {
  const q = id ? await api('GET', '/api/questions/' + id) : {
    type: 'mcq', chapter: Number(qFilter.chapter) || 1, level: 'NB', lesson: '', content: '', options: ['', '', '', ''], correct: 0,
    statements: ['', '', '', ''], tfAnswers: [true, true, true, true], shortAnswer: '', solution: '', tags: '', image: null,
  };
  q.options = q.options || ['', '', '', '']; q.statements = q.statements || ['', '', '', ''];
  q.tfAnswers = q.tfAnswers || [true, true, true, true]; if (q.correct == null) q.correct = 0;
  let imageData = null, removeImage = false;

  main.innerHTML = `
    <div class="page-head"><div><h1>${id ? L('Sửa câu hỏi', 'Edit question') : L('Thêm câu hỏi mới', 'New question')}</h1><div class="sub">${L('Gõ công thức giữa hai dấu $, ví dụ:', 'Type formulas between $ signs, e.g.')} $\\int_0^1 x^2\\,dx$</div></div></div>
    <div class="editor">
      <div class="card">
        <div class="field"><label class="f">${L('Dạng câu hỏi', 'Question type')}</label>
          <div class="tabs" id="typeTabs">${TYPES.map(k => `<button type="button" data-t="${k}">${L('Phần', 'Part')} ${PART[k]} · ${typeName(k)}</button>`).join('')}</div></div>
        <div class="grid3">
          <div class="field" style="grid-column:span 2"><label class="f">${L('Chương', 'Chapter')}</label><select id="chapter">${chapterOptions(false)}</select></div>
          <div class="field"><label class="f">${L('Mức độ', 'Level')}</label><select id="level">${levelOptions()}</select></div>
        </div>
        <div class="grid2"><div class="field"><label class="f">${L('Bài / chủ đề nhỏ', 'Lesson / topic')}</label><input type="text" id="lesson" placeholder="${L('VD: Cực trị của hàm số', 'e.g. Extrema of functions')}"></div>
          <div class="field"><label class="f">${L('Nhãn (không bắt buộc)', 'Tags (optional)')}</label><input type="text" id="tags" placeholder="${L('VD: đề HK1, nâng cao', 'e.g. term 1, advanced')}"></div></div>
        <div class="field"><label class="f">${L('Nội dung câu hỏi', 'Question text')}</label>
          <div class="toolbar-tex"></div>
          <textarea id="content" style="min-height:120px"></textarea>
          <div class="hint">${L('Xuống dòng bình thường. Bảng: mỗi dòng dạng | ô 1 | ô 2 |. In đậm: **chữ**.', 'Line breaks work as usual. Tables: one row per line like | cell 1 | cell 2 |. Bold: **text**.')}</div></div>
        <div class="field"><label class="f">${L('Hình minh họa (không bắt buộc)', 'Figure (optional)')}</label>
          <div class="imgbox" id="imgbox"></div></div>
        <div id="typeFields"></div>
        <div class="field"><label class="f">${L('Lời giải chi tiết', 'Worked solution')}</label><textarea id="solution" style="min-height:110px"></textarea></div>
        <div class="err" id="err"></div>
        <div class="row"><button class="primary" id="save">${L('Lưu câu hỏi', 'Save question')}</button>${id ? '' : `<button id="saveNew">${L('Lưu và thêm câu khác', 'Save and add another')}</button>`}<a class="btn ghost" href="#/questions">${L('Hủy', 'Cancel')}</a></div>
      </div>
      <div class="card preview"><h3>${L('Xem trước', 'Preview')}</h3><div id="pv"></div></div>
    </div>`;

  $('#chapter').value = q.chapter; $('#level').value = q.level; $('#lesson').value = q.lesson || ''; $('#tags').value = q.tags || '';
  $('#content').value = q.content; $('#solution').value = q.solution || '';

  const SNIPS = [[L('Phân số', 'Fraction'), '\\dfrac{a}{b}'], [L('Căn', 'Root'), '\\sqrt{x}'], [L('Mũ', 'Power'), 'x^{2}'], [L('Tích phân', 'Integral'), '\\displaystyle\\int_{a}^{b} f(x)\\,dx'],
    [L('Giới hạn', 'Limit'), '\\lim\\limits_{x \\to +\\infty}'], [L('Vectơ', 'Vector'), '\\vec{u}'], [L('Hệ', 'System'), '\\begin{cases} x = 1 + t \\\\ y = 2t \\\\ z = 3 \\end{cases}'],
    ['≤', '\\le'], ['≥', '\\ge'], ['∞', '\\infty'], ['⇔', '\\Leftrightarrow'], ['∈', '\\in']];
  const insertAt = (ta, text) => {
    const s = ta.selectionStart, e2 = ta.selectionEnd;
    ta.value = ta.value.slice(0, s) + text + ta.value.slice(e2);
    ta.focus(); ta.selectionStart = ta.selectionEnd = s + text.length; state.unsaved = true; preview();
  };
  let lastTa = $('#content');
  main.addEventListener('focusin', e => { if (e.target.tagName === 'TEXTAREA') lastTa = e.target; });
  $('.toolbar-tex').innerHTML = SNIPS.map(([n, t], i) => `<button type="button" data-i="${i}" title="${esc(t)}">${esc(n)}</button>`).join('');
  $('.toolbar-tex').onclick = e => { const b = e.target.closest('[data-i]'); if (b) insertAt(lastTa, '$' + SNIPS[b.dataset.i][1] + '$'); };
  $('.toolbar-tex').onmousedown = e => e.preventDefault();

  const drawImg = () => {
    const src = imageData || (!removeImage && q.image ? '/uploads/' + q.image : null);
    $('#imgbox').innerHTML = (src ? `<img src="${esc(src)}"><button type="button" class="sm danger" id="rmImg">${L('Bỏ hình', 'Remove')}</button> ` : L('Chọn tệp ảnh hoặc dán ảnh (Ctrl + V) vào đây. ', 'Choose an image file or paste one here (Ctrl + V). '))
      + `<label class="btn sm">${src ? L('Đổi hình', 'Replace') : L('Chọn ảnh', 'Choose image')}<input type="file" accept="image/*" id="imgIn" hidden></label>`;
    $('#imgIn').onchange = e => readImg(e.target.files[0]);
    if ($('#rmImg')) $('#rmImg').onclick = () => { imageData = null; removeImage = true; state.unsaved = true; drawImg(); preview(); };
  };
  const readImg = file => {
    if (!file) return;
    if (!file.type.startsWith('image/')) return toast(L('Tệp này không phải ảnh.', 'This file is not an image.'), true);
    if (file.size > 15 * 1024 * 1024) return toast(L('Ảnh quá lớn (tối đa 15 MB).', 'Image too large (max 15 MB).'), true);
    shrinkImage(file).then(d => { imageData = d; removeImage = false; state.unsaved = true; drawImg(); preview(); })
      .catch(() => toast(L('Không đọc được ảnh này.', 'Could not read this image.'), true));
  };
  const onPaste = e => {
    const item = Array.from(e.clipboardData.items || []).find(i => i.type.startsWith('image/'));
    if (item) { e.preventDefault(); readImg(item.getAsFile()); }
  };
  document.addEventListener('paste', onPaste);
  state.cleanup = () => document.removeEventListener('paste', onPaste);
  drawImg();

  const drawType = () => {
    $$('#typeTabs button').forEach(b => b.classList.toggle('on', b.dataset.t === q.type));
    let h = '';
    if (q.type === 'mcq') {
      h = `<label class="f">${L('Các phương án (chọn ô tròn ở phương án đúng)', 'Options (select the circle next to the correct one)')}</label>` + [0, 1, 2, 3].map(i => `
        <div class="optrow"><label class="pick">${LETTERS[i]}<input type="radio" name="correct" value="${i}" ${q.correct === i ? 'checked' : ''}></label>
        <textarea data-opt="${i}">${esc(q.options[i])}</textarea></div>`).join('');
    } else if (q.type === 'tf') {
      h = `<label class="f">${L('Bốn ý và đáp án Đúng/Sai', 'Four statements with True/False answers')}</label>` + [0, 1, 2, 3].map(i => `
        <div class="tfrow"><span class="lt">${TF_LETTERS[i]})</span><textarea data-st="${i}">${esc(q.statements[i])}</textarea>
        <div class="seg" data-tf="${i}"><button type="button" class="t ${q.tfAnswers[i] ? 'on' : ''}" data-v="1">${trueWord()}</button><button type="button" class="f ${!q.tfAnswers[i] ? 'on' : ''}" data-v="0">${falseWord()}</button></div></div>`).join('');
    } else {
      h = `<div class="field"><label class="f">${L('Đáp số', 'Answer')}</label><input type="text" id="shortAnswer" maxlength="8" style="max-width:200px" value="${esc(q.shortAnswer || '')}">
        <div class="hint">${L('Theo đề thi tốt nghiệp: tối đa 4 ký tự (gồm dấu trừ và dấu phẩy), ví dụ: 128, -1,5, 0,16. Khi chấm, 0,16 và 0.16 được coi là như nhau.',
          'National exam format: at most 4 characters including minus sign and decimal mark, e.g. 128, -1.5, 0.16. When grading, 0,16 and 0.16 count as the same.')}</div></div>`;
    }
    $('#typeFields').innerHTML = h;
    preview();
  };
  $('#typeTabs').onclick = e => { const b = e.target.closest('[data-t]'); if (b) { collect(); q.type = b.dataset.t; state.unsaved = true; drawType(); } };
  $('#typeFields').addEventListener('click', e => {
    const b = e.target.closest('.seg button'); if (!b) return;
    const i = Number(b.parentElement.dataset.tf); q.tfAnswers[i] = b.dataset.v === '1';
    $$('button', b.parentElement).forEach(x => x.classList.toggle('on', x === b)); state.unsaved = true; preview();
  });

  function collect() {
    q.chapter = Number($('#chapter').value); q.level = $('#level').value; q.lesson = $('#lesson').value; q.tags = $('#tags').value;
    q.content = $('#content').value; q.solution = $('#solution').value;
    $$('[data-opt]').forEach(t => q.options[t.dataset.opt] = t.value);
    $$('[data-st]').forEach(t => q.statements[t.dataset.st] = t.value);
    const c = $('input[name=correct]:checked'); if (c) q.correct = Number(c.value);
    if ($('#shortAnswer')) q.shortAnswer = $('#shortAnswer').value;
    return q;
  }
  function preview() {
    if (!document.body.contains(main) || !$('#pv')) return;
    collect();
    const shown = { ...q, image: null };
    $('#pv').innerHTML = `<div class="meta" style="display:flex;gap:6px;margin-bottom:8px">${metaTags(q)}</div>`
      + (q.content ? questionBody(shown, { showAnswer: true, showSolution: true }) : `<p class="muted">${L('Nội dung sẽ hiện ở đây.', 'Your question will appear here.')}</p>`)
      + ((imageData || (!removeImage && q.image)) ? `<p class="small muted">(${L('Có hình minh họa', 'Has a figure')})</p>` : '');
  }
  let t;
  main.addEventListener('input', () => { state.unsaved = true; clearTimeout(t); t = setTimeout(preview, 150); });
  main.addEventListener('change', () => { state.unsaved = true; preview(); });
  drawType();

  const save = async (andNew) => {
    collect();
    const body = { ...q, imageData, removeImage };
    try {
      await api(id ? 'PUT' : 'POST', id ? '/api/questions/' + id : '/api/questions', body);
      state.unsaved = false;
      toast(L('Đã lưu câu hỏi.', 'Question saved.'));
      if (andNew) { qFilter.chapter = String(q.chapter); render(); } else go('#/questions');
    } catch (err) { $('#err').textContent = err.message; }
  };
  $('#save').onclick = () => save(false);
  if ($('#saveNew')) $('#saveNew').onclick = () => save(true);
}

// ------------------------------------------------------------------ TEACHER: Exams
function examPoints(qs) {
  const n = { mcq: 0, tf: 0, short: 0 };
  qs.forEach(q => n[q.type]++);
  const raw = n.mcq * POINTS.mcq + n.tf * POINTS.tf + n.short * POINTS.short;
  return { n, raw };
}
const minWord = () => L('phút', 'min');
async function viewExams(main) {
  const exams = await api('GET', '/api/exams');
  main.innerHTML = `
    <div class="page-head"><div><h1>${L('Đề thi', 'Exams')}</h1><div class="sub">${exams.length} ${L('đề', 'exams')}</div></div><div class="spacer"></div><a class="btn primary" href="#/exams/new">+ ${L('Tạo đề mới', 'New exam')}</a></div>
    <div class="card">${exams.length ? `<table class="list"><tr><th>${L('Tên đề', 'Title')}</th><th>${L('Số câu', 'Questions')}</th><th>${L('Thời gian', 'Time')}</th><th>${L('Mã đề', 'Versions')}</th><th>${L('Đã giao', 'Assigned')}</th><th></th></tr>
      ${exams.map(e => `<tr><td><a href="#/exams/${e.id}"><b>${esc(e.title)}</b></a><div class="small muted">${esc(e.subtitle || '')} · ${L('tạo', 'created')} ${fmtDate(e.createdAt)}</div></td>
        <td>${e.questionIds.length}</td><td>${e.duration} ${minWord()}</td><td>${e.versions.map(v => v.code).join(', ')}</td><td>${e.assignmentCount} ${L('lần', '×')}</td>
        <td><a class="btn sm" href="#/exams/${e.id}">${L('Mở', 'Open')}</a></td></tr>`).join('')}</table>`
      : `<div class="empty">${L('Chưa có đề nào.', 'No exams yet.')} <a href="#/exams/new">${L('Tạo đề đầu tiên', 'Create your first exam')}</a></div>`}</div>`;
}

async function viewExamNew(main) {
  const all = await api('GET', '/api/questions');
  const picked = new Set();
  let mode = 'matrix';
  const matrix = {};
  const key = (c, t, l) => `${c}-${t}-${l}`;
  const avail = {};
  all.forEach(q => { const k = key(q.chapter, q.type, q.level); avail[k] = (avail[k] || 0) + 1; });

  main.innerHTML = `
    <div class="page-head"><div><h1>${L('Tạo đề mới', 'New exam')}</h1><div class="sub">${L('Đề được sắp theo 3 phần như đề thi tốt nghiệp: Trắc nghiệm – Đúng/Sai – Trả lời ngắn', 'Exams follow the 3 parts of the national exam: Multiple choice – True/False – Short answer')}</div></div></div>
    <div class="card">
      <div class="grid2">
        <div class="field"><label class="f">${L('Tên đề', 'Title')}</label><input type="text" id="title" placeholder="${L('VD: Kiểm tra giữa học kỳ I – Toán 12', 'e.g. Mid-term test 1 – Math 12')}"></div>
        <div class="field"><label class="f">${L('Dòng phụ (in ở đầu đề)', 'Subtitle (printed in the header)')}</label><input type="text" id="subtitle" placeholder="${L('VD: Trường THPT ... – Năm học 2026–2027', 'e.g. ... High School – School year 2026–2027')}"></div>
      </div>
      <div class="row">
        <div class="field"><label class="f">${L('Thời gian (phút)', 'Time (minutes)')}</label><input type="number" id="duration" value="90" min="5" max="300" style="width:110px"></div>
        <div class="field"><label class="f">${L('Số mã đề', 'Versions')}</label><input type="number" id="vcount" value="2" min="1" max="24" style="width:90px"></div>
        <div class="field" style="padding-top:22px"><label class="check"><input type="checkbox" id="shq" checked> ${L('Trộn thứ tự câu', 'Shuffle questions')}</label></div>
        <div class="field" style="padding-top:22px"><label class="check"><input type="checkbox" id="sho" checked> ${L('Trộn phương án / ý', 'Shuffle options / statements')}</label></div>
      </div>
      <div class="hint" style="margin-top:-6px">${L('Mã đề 101 giữ nguyên thứ tự gốc; các mã đề sau được trộn.', 'Version 101 keeps the original order; later versions are shuffled.')}</div>
    </div>
    <div class="card">
      <div class="tabs" id="modeTabs"><button data-m="matrix" class="on">${L('Tạo theo ma trận', 'Build from a blueprint')}</button><button data-m="manual">${L('Tự chọn từng câu', 'Pick questions')}</button></div>
      <div id="modeBody"></div>
    </div>
    <div class="card" style="position:sticky;bottom:10px;z-index:5"><div class="row">
      <div id="summary"></div><div class="spacer"></div><span class="err" id="err" style="margin:0"></span><button class="primary" id="create">${L('Tạo đề', 'Create exam')}</button></div></div>`;
  main.addEventListener('input', () => { state.unsaved = true; });

  const cols = [];
  for (const t of TYPES) for (const l of LEVELS) cols.push([t, l]);

  function drawMatrix() {
    $('#modeBody').innerHTML = `<p class="small muted" style="margin-top:0">${L('Nhập số câu cần lấy ở mỗi ô. Số nhỏ bên dưới là số câu đang có trong ngân hàng. Hệ thống sẽ bốc ngẫu nhiên.', 'Enter how many questions to take from each cell. The small number shows how many are in the bank. Questions are picked at random.')}</p>
      <div style="overflow-x:auto"><table class="matrix"><thead>
      <tr><th rowspan="2">${L('Chương', 'Chapter')}</th>${TYPES.map(t => `<th colspan="3">${L('Phần', 'Part')} ${PART[t]} · ${typeName(t)}</th>`).join('')}</tr>
      <tr>${cols.map(([, l]) => `<th>${levelName(l)}</th>`).join('')}</tr></thead>
      <tbody>${CH_IDS.map(c => `<tr><td class="ch small">${c}. ${esc(chName(c))}</td>${cols.map(([t, l]) => {
        const k = key(c, t, l); return `<td><input type="number" class="mini" min="0" max="${avail[k] || 0}" data-k="${k}" value="${matrix[k] || ''}" ${avail[k] ? '' : 'disabled'}><span class="avail">/${avail[k] || 0}</span></td>`;
      }).join('')}</tr>`).join('')}</tbody>
      <tfoot><tr><td>${L('Tổng', 'Total')}</td>${cols.map(([t, l]) => `<td data-sum="${t}-${l}">0</td>`).join('')}</tr></tfoot></table></div>`;
    $('#modeBody').oninput = e => { if (e.target.dataset.k) { matrix[e.target.dataset.k] = Math.max(0, parseInt(e.target.value) || 0); summary(); } };
    summary();
  }
  const mf = { chapter: '', type: '', level: '' };
  function drawManual() {
    $('#modeBody').innerHTML = `<div class="row" style="margin-bottom:10px">
      <select id="mc" style="max-width:280px"><option value="">${L('Tất cả chương', 'All chapters')}</option>${chapterOptions()}</select>
      <select id="mt" style="max-width:170px"><option value="">${L('Mọi dạng', 'All types')}</option>${typeOptions()}</select>
      <select id="ml" style="max-width:150px"><option value="">${L('Mọi mức độ', 'All levels')}</option>${levelOptions()}</select>
      <span class="spacer"></span><button class="sm" id="pickAll">${L('Chọn tất cả đang hiện', 'Select all shown')}</button><button class="sm ghost" id="pickNone">${L('Bỏ chọn hết', 'Clear selection')}</button></div><div id="mlist"></div>`;
    $('#mc').value = mf.chapter; $('#mt').value = mf.type; $('#ml').value = mf.level;
    const list = () => all.filter(q => (!mf.chapter || q.chapter == mf.chapter) && (!mf.type || q.type === mf.type) && (!mf.level || q.level === mf.level));
    const draw = () => {
      const l = list();
      $('#mlist').innerHTML = l.length ? l.map(q => `<label class="qitem" style="display:grid;grid-template-columns:28px 1fr;gap:6px;cursor:pointer">
        <input type="checkbox" data-q="${q.id}" ${picked.has(q.id) ? 'checked' : ''} style="margin-top:4px"><div><div class="meta">${metaTags(q)}</div>${questionBody(q)}</div></label>`).join('')
        : `<div class="empty">${L('Không có câu hỏi phù hợp.', 'No matching questions.')}</div>`;
    };
    ['#mc', '#mt', '#ml'].forEach(s => $(s).onchange = () => { mf.chapter = $('#mc').value; mf.type = $('#mt').value; mf.level = $('#ml').value; draw(); });
    $('#pickAll').onclick = () => { list().forEach(q => picked.add(q.id)); draw(); summary(); };
    $('#pickNone').onclick = () => { picked.clear(); draw(); summary(); };
    $('#modeBody').onchange = e => { if (e.target.dataset.q) { e.target.checked ? picked.add(e.target.dataset.q) : picked.delete(e.target.dataset.q); state.unsaved = true; summary(); } };
    $('#modeBody').oninput = null;
    draw(); summary();
  }
  function summary() {
    let n = { mcq: 0, tf: 0, short: 0 };
    if (mode === 'matrix') {
      cols.forEach(([t, l]) => {
        const s = CH_IDS.reduce((a, c) => a + (matrix[key(c, t, l)] || 0), 0);
        n[t] += s; const cell = $(`[data-sum="${t}-${l}"]`); if (cell) cell.textContent = s;
      });
    } else {
      n = examPoints(all.filter(q => picked.has(q.id))).n;
    }
    const raw = n.mcq * POINTS.mcq + n.tf * POINTS.tf + n.short * POINTS.short;
    const total = n.mcq + n.tf + n.short;
    const std = n.mcq === 12 && n.tf === 4 && n.short === 6;
    const part = L('Phần', 'Part');
    $('#summary').innerHTML = `<b>${total} ${L('câu', 'questions')}</b> · ${part} I: ${n.mcq} · ${part} II: ${n.tf} · ${part} III: ${n.short}
      <span class="muted small">— ${L('tổng', 'total')} ${fmtNum(raw)} ${L('điểm thô', 'raw points')}${raw && !std ? L(', sẽ quy về thang 10', ', scaled to 10') : ''}</span>${std ? ` <span class="tag ok">${L('Đúng cấu trúc 12 – 4 – 6', 'Matches the 12 – 4 – 6 format')}</span>` : ''}`;
  }
  $('#modeTabs').onclick = e => {
    const b = e.target.closest('[data-m]'); if (!b) return;
    mode = b.dataset.m; $$('#modeTabs button').forEach(x => x.classList.toggle('on', x === b));
    mode === 'matrix' ? drawMatrix() : drawManual();
  };
  drawMatrix();

  $('#create').onclick = async () => {
    $('#err').textContent = '';
    const body = {
      title: $('#title').value, subtitle: $('#subtitle').value, duration: $('#duration').value, versionCount: $('#vcount').value,
      shuffleQuestions: $('#shq').checked, shuffleOptions: $('#sho').checked, mode,
    };
    if (mode === 'matrix') body.matrix = Object.entries(matrix).filter(([, v]) => v > 0).map(([k, count]) => { const [chapter, type, level] = k.split('-'); return { chapter, type, level, count }; });
    else body.questionIds = Array.from(picked);
    try { const e = await api('POST', '/api/exams', body); state.unsaved = false; toast(L('Đã tạo đề.', 'Exam created.')); go('#/exams/' + e.id); }
    catch (err) { $('#err').textContent = err.message; }
  };
}

// Split one exam version into its three parts
function versionParts(exam, code) {
  const v = exam.versions.find(x => x.code === code) || exam.versions[0];
  const parts = { mcq: [], tf: [], short: [] };
  v.items.forEach(it => { const q = exam.questions[it.qid]; if (q) parts[q.type].push({ q, order: it.order || [0, 1, 2, 3] }); });
  return { v, parts };
}
function keyFor(item) {
  const { q, order } = item;
  if (q.type === 'mcq') return LETTERS[order.indexOf(q.correct)];
  if (q.type === 'tf') return order.map(k => q.tfAnswers[k] ? L('Đ', 'T') : L('S', 'F')).join('');
  return q.shortAnswer;
}
function answerKeyTable(exam, code) {
  const { parts } = versionParts(exam, code);
  let h = '';
  for (const t of TYPES) {
    const items = parts[t]; if (!items.length) continue;
    h += `<div class="small" style="font-weight:700;margin-top:6px">${L('Phần', 'Part')} ${PART[t]} · ${typeName(t)}${t === 'tf' ? L(' (thứ tự ý a, b, c, d)', ' (statements a, b, c, d in order)') : ''}</div>`;
    for (let i = 0; i < items.length; i += 12) {
      const chunk = items.slice(i, i + 12);
      h += `<table class="key qtable"><tr><th>${qWord()}</th>${chunk.map((_, j) => `<th>${i + j + 1}</th>`).join('')}</tr><tr><th>${L('Đáp án', 'Key')}</th>${chunk.map(it => `<td>${esc(keyFor(it))}</td>`).join('')}</tr></table>`;
    }
  }
  return h;
}

async function viewExam(main, id) {
  const exam = await api('GET', '/api/exams/' + id);
  const assigned = await api('GET', '/api/assignments').then(l => l.filter(a => a.examId === id));
  let code = exam.versions[0].code;
  const draw = () => {
    const { parts } = versionParts(exam, code);
    const qs = Object.values(exam.questions);
    const { n, raw } = examPoints(qs);
    const part = L('Phần', 'Part');
    main.innerHTML = `
      <div class="page-head"><div><h1>${esc(exam.title)}</h1><div class="sub">${esc(exam.subtitle || '')} ${exam.subtitle ? '·' : ''} ${qs.length} ${L('câu', 'questions')} · ${exam.duration} ${minWord()} · ${fmtNum(raw)} ${L('điểm thô (quy về thang 10)', 'raw points (scaled to 10)')}</div></div>
        <div class="spacer"></div><a class="btn gold" href="#/assignments?exam=${exam.id}">${L('Giao bài cho học sinh', 'Assign to students')}</a></div>
      <div class="card"><div class="row">
        <label class="f" style="margin:0">${L('Mã đề:', 'Version:')}</label>
        <div class="tabs" style="margin:0" id="vt">${exam.versions.map(v => `<button data-c="${v.code}" class="${v.code === code ? 'on' : ''}">${v.code}</button>`).join('')}</div>
        <span class="spacer"></span>
        <a class="btn" href="#/print/${exam.id}/${code}/de" target="_blank">🖨 ${L('In đề', 'Print')} ${code}</a>
        <a class="btn" href="#/print/${exam.id}/${code}/loigiai" target="_blank">${L('In kèm lời giải', 'Print with solutions')}</a>
        <a class="btn" href="#/print/${exam.id}/all/dapan" target="_blank">${L('Bảng đáp án', 'Answer key')}</a>
        <button id="word">${L('Xuất Word', 'Export to Word')}</button>
      </div>
      <div class="row" style="margin-top:10px">
        <span class="small muted">${part} I: ${n.mcq} · ${part} II: ${n.tf} · ${part} III: ${n.short} · ${L(`Đã giao ${assigned.length} lần`, assigned.length === 1 ? 'Assigned once' : `Assigned ${assigned.length} times`)}</span><span class="spacer"></span>
        <button class="sm" id="regen" ${assigned.length ? `disabled title="${L('Đề đã giao, không trộn lại được', 'Already assigned; cannot reshuffle')}"` : ''}>${L('Trộn lại / đổi số mã đề', 'Reshuffle / change versions')}</button>
        <button class="sm danger" id="del">${L('Xóa đề', 'Delete exam')}</button></div></div>
      <div class="card"><h2>${L('Đáp án mã đề', 'Answer key – version')} ${code}</h2>${answerKeyTable(exam, code)}</div>
      <div class="card"><h2>${L('Nội dung mã đề', 'Version')} ${code}</h2>
        ${TYPES.map(t => parts[t].length ? `<div class="part-title">${partTitle(t)}</div><div class="part-note">${partNote(t, parts[t].length)}</div>
          ${parts[t].map((it, i) => `<div class="qitem"><div class="meta"><b>${qWord()} ${i + 1}.</b> ${metaTags(it.q)}</div>${questionBody(it.q, { order: it.order, showAnswer: true, showSolution: true })}</div>`).join('')}` : '').join('')}
      </div>`;
    $('#vt').onclick = e => { const b = e.target.closest('[data-c]'); if (b) { code = b.dataset.c; draw(); } };
    $('#word').onclick = () => exportWord(exam, code);
    $('#regen').onclick = async () => {
      const r = await promptBox(L('Trộn lại mã đề', 'Reshuffle versions'), [{ name: 'n', label: L('Số mã đề', 'Number of versions'), type: 'number', value: exam.versions.length }], L('Trộn lại', 'Reshuffle'));
      if (!r) return;
      try { const e2 = await api('POST', `/api/exams/${id}/regenerate`, { versionCount: r.n }); exam.versions = e2.versions; code = exam.versions[0].code; draw(); toast(L('Đã trộn lại mã đề.', 'Versions reshuffled.')); }
      catch (err) { toast(err.message, true); }
    };
    $('#del').onclick = async () => {
      const extra = assigned.length ? L('\nCác lượt giao bài và bài làm của học sinh với đề này cũng sẽ bị xóa.', '\nIts assignments and student attempts will be deleted too.') : '';
      if (!await confirmBox(L(`Xóa đề "${exam.title}"?`, `Delete exam "${exam.title}"?`) + extra, L('Xóa đề', 'Delete exam'), true)) return;
      await api('DELETE', '/api/exams/' + id); toast(L('Đã xóa đề.', 'Exam deleted.')); go('#/exams');
    };
  };
  draw();
}

// Header lines shared by the printed sheet and the Word export
function sheetText(exam, code) {
  const n = Object.keys(exam.questions).length;
  return {
    left: exam.subtitle || L('ĐỀ KIỂM TRA', 'TEST'),
    count: L(`(Đề có ${n} câu)`, `(${n} questions)`),
    subject: L('Môn: TOÁN 12', 'Subject: MATHEMATICS 12'),
    time: L(`Thời gian làm bài: ${exam.duration} phút, không kể thời gian phát đề`, `Time allowed: ${exam.duration} minutes`),
    code: L(`Mã đề ${code}`, `Version ${code}`),
    solutions: L('ĐÁP ÁN VÀ LỜI GIẢI', 'ANSWERS AND SOLUTIONS'),
    candidate: L('Họ, tên thí sinh: ...................................................................... Số báo danh: ..........................',
      'Name: ...................................................................... Candidate number: ..........................'),
    end: L('------ HẾT ------', '------ END ------'),
  };
}
function examSheet(exam, code, { mode = 'html', withSolution = false } = {}) {
  const { parts } = versionParts(exam, code);
  const T = sheetText(exam, code);
  let h = `<div class="hdr"><div><b>${esc(T.left)}</b><div class="line"></div><div style="font-style:italic;margin-top:4px">${T.count}</div></div>
    <div><b>${esc(exam.title.toUpperCase())}</b>${T.subject}<br><i>${T.time}</i><br>${withSolution ? `<b>${T.solutions}</b> – ` : ''}<span class="code">${esc(T.code)}</span></div></div>
    ${withSolution ? '' : `<div class="stu">${T.candidate}</div>`}`;
  for (const t of TYPES) {
    if (!parts[t].length) continue;
    h += `<div class="part-title">${partTitle(t)}</div><div class="part-note">${partNote(t, parts[t].length)}</div>`;
    parts[t].forEach((it, i) => {
      const body = questionBody(it.q, { order: it.order, showAnswer: withSolution, showSolution: withSolution, mode });
      h += `<div class="pq"><span class="qh">${qWord()} ${i + 1}.</span> ${body.replace(/^<div class="q">/, '<div class="q" style="display:inline">')}</div>`;
    });
  }
  h += `<div class="end">${T.end}</div>`;
  return h;
}

async function viewPrint(main, id, code, kind) {
  const exam = await api('GET', '/api/exams/' + id);
  if (code === 'all' && kind !== 'dapan') code = exam.versions[0].code;
  let body;
  if (kind === 'dapan') {
    body = `<div class="sheet"><div style="text-align:center"><b>${L('ĐÁP ÁN', 'ANSWER KEY')} – ${esc(exam.title.toUpperCase())}</b><br>${esc(exam.subtitle || '')}</div>
      ${exam.versions.map(v => `<h3 style="margin:16px 0 4px">${L('Mã đề', 'Version')} ${v.code}</h3>${answerKeyTable(exam, v.code)}`).join('')}
      <p style="font-size:11.5pt"><i>${L('Cách tính điểm: Phần I mỗi câu 0,25 điểm. Phần II mỗi câu tối đa 1 điểm (đúng 1 ý: 0,1; 2 ý: 0,25; 3 ý: 0,5; 4 ý: 1 điểm). Phần III mỗi câu 0,5 điểm.',
        'Scoring: Part I – 0.25 points per question. Part II – up to 1 point per question (1 correct statement: 0.1; 2: 0.25; 3: 0.5; 4: 1 point). Part III – 0.5 points per question.')}</i></p></div>`;
  } else {
    body = `<div class="sheet">${examSheet(exam, code, { withSolution: kind === 'loigiai' })}</div>`;
  }
  main.innerHTML = `<div class="printbar"><b>${esc(exam.title)}</b><span>${kind === 'dapan' ? L('Bảng đáp án', 'Answer key') : L('Mã đề', 'Version') + ' ' + code}</span><span class="spacer"></span>
    <span class="small" style="opacity:.8">${L('Mẹo: chọn "Lưu dưới dạng PDF" trong hộp thoại in để có tệp PDF', 'Tip: choose "Save as PDF" in the print dialog to get a PDF file')}</span>
    ${langSwitch()}<button class="gold" onclick="window.print()">🖨 ${L('In / Lưu PDF', 'Print / Save PDF')}</button><button onclick="window.close()">${L('Đóng', 'Close')}</button></div>${body}`;
  document.title = exam.title + (kind === 'dapan' ? L(' - Dap an', ' - Answer key') : L(' - Ma de ', ' - Version ') + code);
}

function exportWord(exam, code) {
  const css = `body{font-family:'Times New Roman';font-size:13pt;line-height:1.4} .hdr{width:100%} .hdr td{text-align:center;vertical-align:top;width:50%}
    .part-title{font-weight:bold;margin-top:10pt} .part-note{font-style:italic} .pq{margin:4pt 0} .qh{font-weight:bold} .opt b,.st b{font-weight:bold}
    .qtable{border-collapse:collapse} .qtable td,.qtable th{border:1px solid #000;padding:2pt 8pt;text-align:center} .code{border:1px solid #000;padding:1pt 6pt;font-weight:bold}
    .sol{background:#fbf6e8;padding:4pt 8pt;margin-top:4pt} .end{text-align:center;font-weight:bold;margin-top:12pt}`;
  const T = sheetText(exam, code);
  const build = (withSol) => {
    const { parts } = versionParts(exam, code);
    let h = `<table class="hdr"><tr><td><b>${esc(T.left)}</b><br><i>${T.count}</i></td>
      <td><b>${esc(exam.title.toUpperCase())}</b><br>${T.subject}<br><i>${T.time}</i><br>${withSol ? `<b>${T.solutions}</b><br>` : ''}<span class="code">${esc(T.code)}</span></td></tr></table>`;
    if (!withSol) h += `<p>${T.candidate}</p>`;
    for (const t of TYPES) {
      if (!parts[t].length) continue;
      h += `<p class="part-title">${partTitle(t)}</p><p class="part-note">${partNote(t, parts[t].length)}</p>`;
      parts[t].forEach((it, i) => {
        const q = it.q;
        h += `<p class="pq"><span class="qh">${qWord()} ${i + 1}.</span> ${rich(q.content, 'tex')}${q.image ? ` <i>[${L('Hình minh họa', 'Figure')}]</i>` : ''}</p>`;
        if (q.type === 'mcq') h += '<p>' + it.order.map((k, j) => `<b>${LETTERS[j]}.</b> ${rich(q.options[k], 'tex')}`).join('&nbsp;&nbsp;&nbsp;&nbsp;') + '</p>';
        if (q.type === 'tf') h += it.order.map((k, j) => `<p class="st"><b>${TF_LETTERS[j]})</b> ${rich(q.statements[k], 'tex')}${withSol ? ` [${q.tfAnswers[k] ? trueWord() : falseWord()}]` : ''}</p>`).join('');
        if (withSol) {
          if (q.type !== 'tf') h += `<p><b>${L('Đáp án', 'Answer')}:</b> ${esc(keyFor(it))}</p>`;
          if (q.solution) h += `<p class="sol"><b>${L('Lời giải', 'Solution')}:</b> ${rich(q.solution, 'tex')}</p>`;
        }
      });
    }
    return h + `<p class="end">${T.end}</p>`;
  };
  const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
    <head><meta charset="utf-8"><title>${esc(exam.title)}</title><style>${css}</style></head><body>${build(false)}
    <br clear="all" style="page-break-before:always">${build(true)}</body></html>`;
  const blob = new Blob(['\ufeff', html], { type: 'application/msword' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  const base = exam.title.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').replace(/[^\w\- ]+/g, '').trim() || 'exam';
  a.download = `${base} - ${L('Ma de', 'Version')} ${code}.doc`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  toast(L('Đã xuất tệp Word (đề + đáp án, lời giải ở trang sau).\nCông thức giữ dạng $...$; nếu có MathType, dùng "Convert Equations" để đổi sang công thức.',
    'Word file exported (exam, then answers and solutions on the following pages).\nFormulas stay as $...$; with MathType, use "Convert Equations" to turn them into equations.'));
}

// ------------------------------------------------------------------ TEACHER: Assignments & results
const statusLabel = s => ({ 'chua-lam': [L('Chưa làm', 'Not started'), 'warn'], 'dang-lam': [L('Đang làm', 'In progress'), ''], 'da-nop': [L('Đã nộp', 'Submitted'), 'ok'] })[s];
async function viewAssignments(main) {
  const [list, exams, students] = await Promise.all([api('GET', '/api/assignments'), api('GET', '/api/exams'), api('GET', '/api/students')]);
  const pre = parseHash().query.get('exam');
  main.innerHTML = `
    <div class="page-head"><div><h1>${L('Giao bài & kết quả', 'Assignments & results')}</h1><div class="sub">${L('Giao đề cho học sinh và theo dõi bài làm', 'Assign exams and follow students\' work')}</div></div></div>
    <div class="card"><h2>${L('Giao bài mới', 'New assignment')}</h2>
      ${!exams.length ? `<div class="empty">${L('Chưa có đề nào.', 'No exams yet.')} <a href="#/exams/new">${L('Tạo đề trước', 'Create an exam first')}</a>.</div>`
        : !students.length ? `<div class="empty">${L('Chưa có học sinh.', 'No students yet.')} <a href="#/students">${L('Tạo tài khoản học sinh', 'Create student accounts')}</a>.</div>` : `
      <div class="grid2">
        <div class="field"><label class="f">${L('Đề', 'Exam')}</label><select id="ex">${exams.map(e => `<option value="${e.id}" data-d="${e.duration}">${esc(e.title)} (${e.questionIds.length} ${L('câu', 'questions')}, ${e.duration} ${minWord()})</option>`).join('')}</select></div>
        <div class="field"><label class="f">${L('Giao cho', 'Assign to')}</label><div class="row" style="padding-top:6px">${students.map(s => `<label class="check"><input type="checkbox" class="stu" value="${s.id}" checked> ${esc(s.name)}</label>`).join('')}</div></div>
      </div>
      <div class="row">
        <div class="field"><label class="f">${L('Thời gian làm bài (phút)', 'Time allowed (minutes)')}</label><input type="number" id="dur" min="5" max="300" style="width:120px"></div>
        <div class="field"><label class="f">${L('Hạn nộp (không bắt buộc)', 'Deadline (optional)')}</label><input type="datetime-local" id="dl" style="width:230px"></div>
        <div class="field" style="padding-top:22px"><label class="check"><input type="checkbox" id="sol" checked> ${L('Cho xem đáp án & lời giải sau khi nộp', 'Show answers & solutions after submitting')}</label></div>
      </div>
      <div class="field"><label class="f">${L('Lời nhắn cho học sinh (không bắt buộc)', 'Message to students (optional)')}</label><input type="text" id="note" placeholder="${L('VD: Làm trong một lần, không dùng máy tính bỏ túi.', 'e.g. Do it in one sitting, no calculator.')}"></div>
      <div class="err" id="err"></div><button class="primary" id="give">${L('Giao bài', 'Assign')}</button>`}
    </div>
    <h2 style="margin-top:26px">${L('Đã giao', 'Assigned')} (${list.length})</h2>
    <div id="alist">${list.length ? list.map(a => `
      <div class="card tight"><div class="row"><div><b>${esc(a.examTitle)}</b>
        <div class="small muted">${L('Giao', 'Assigned')} ${fmtDate(a.createdAt)} · ${a.duration} ${minWord()}${a.deadline ? ' · ' + L('Hạn: ', 'Due: ') + fmtDate(a.deadline) : ''}${a.showSolution ? '' : ' · ' + L('Ẩn lời giải', 'Solutions hidden')}</div>
        ${a.note ? `<div class="small">“${esc(a.note)}”</div>` : ''}</div><span class="spacer"></span><button class="sm danger" data-del="${a.id}">${L('Xóa lượt giao', 'Delete assignment')}</button></div>
        <table class="list" style="margin-top:8px">${a.students.map(s => { const [lbl, cls] = statusLabel(s.status); return `<tr><td>${esc(s.name)}</td><td><span class="tag ${cls}">${lbl}</span></td>
          <td>${s.score != null ? `<b>${fmtNum(s.score)}</b> ${L('điểm', 'points')}` : ''}</td>
          <td style="text-align:right">${s.attemptId ? `<a class="btn sm" href="#/attempts/${s.attemptId}">${s.status === 'da-nop' ? L('Xem bài', 'View') : L('Xem bài đang làm', 'View progress')}</a> <button class="sm ghost" data-redo="${s.attemptId}" title="${L('Xóa bài làm để học sinh làm lại', 'Delete this attempt so the student can start again')}">${L('Cho làm lại', 'Allow retake')}</button>` : ''}</td></tr>`; }).join('')}</table>
      </div>`).join('') : `<div class="card empty">${L('Chưa giao bài nào.', 'Nothing assigned yet.')}</div>`}</div>`;
  if ($('#ex')) {
    if (pre && exams.some(e => e.id === pre)) $('#ex').value = pre;
    const setDur = () => { $('#dur').value = $('#ex').selectedOptions[0].dataset.d; };
    $('#ex').onchange = setDur; setDur();
    $('#give').onclick = async () => {
      const body = {
        examId: $('#ex').value, studentIds: $$('.stu:checked').map(i => i.value), duration: $('#dur').value,
        deadline: $('#dl').value ? new Date($('#dl').value).toISOString() : null, showSolution: $('#sol').checked, note: $('#note').value,
      };
      try { await api('POST', '/api/assignments', body); toast(L('Đã giao bài.', 'Assigned.')); location.hash = '#/assignments'; render(); }
      catch (err) { $('#err').textContent = err.message; }
    };
  }
  $('#alist').onclick = async e => {
    const d = e.target.closest('[data-del]'), r = e.target.closest('[data-redo]');
    if (d && await confirmBox(L('Xóa lượt giao bài này? Bài làm của học sinh trong lượt này cũng bị xóa.', 'Delete this assignment? Student attempts for it will be deleted too.'), L('Xóa', 'Delete'), true)) {
      await api('DELETE', '/api/assignments/' + d.dataset.del); toast(L('Đã xóa.', 'Deleted.')); render();
    }
    if (r && await confirmBox(L('Xóa bài làm hiện tại để học sinh làm lại từ đầu?', 'Delete the current attempt so the student can start over?'), L('Cho làm lại', 'Allow retake'), true)) {
      await api('DELETE', '/api/attempts/' + r.dataset.redo); toast(L('Học sinh có thể làm lại bài.', 'The student can now retake the exam.')); render();
    }
  };
}

// ------------------------------------------------------------------ TEACHER: Students
async function viewStudents(main) {
  const list = await api('GET', '/api/students');
  main.innerHTML = `
    <div class="page-head"><div><h1>${L('Học sinh', 'Students')}</h1><div class="sub">${list.length} ${L('tài khoản học sinh', 'student accounts')}</div></div></div>
    <div class="grid2 stu-grid">
      <div class="card"><h2>${L('Danh sách', 'List')}</h2>${list.length ? `<table class="list"><tr><th>${L('Họ tên', 'Name')}</th><th>${L('Tên đăng nhập', 'Username')}</th><th></th></tr>
        ${list.map(s => `<tr><td style="white-space:nowrap"><b>${esc(s.name)}</b>${s.note ? `<div class="small muted">${esc(s.note)}</div>` : ''}</td><td><code>${esc(s.username)}</code></td>
          <td style="text-align:right;white-space:nowrap"><a class="btn sm" href="#/students/${s.id}">${L('Kết quả', 'Results')}</a>
          <button class="sm" data-edit="${s.id}">${L('Sửa', 'Edit')}</button><button class="sm" data-pw="${s.id}">${L('Đặt lại mật khẩu', 'Reset password')}</button><button class="sm danger" data-del="${s.id}">${L('Xóa', 'Delete')}</button></td></tr>`).join('')}</table>`
        : `<div class="empty">${L('Chưa có học sinh nào.', 'No students yet.')}</div>`}</div>
      <div class="card"><h2>${L('Tạo tài khoản học sinh', 'Create a student account')}</h2>
        <div class="field"><label class="f">${L('Họ tên', 'Full name')}</label><input type="text" id="n"></div>
        <div class="field"><label class="f">${L('Tên đăng nhập', 'Username')}</label><input type="text" id="u" autocapitalize="none" placeholder="${L('VD: an.nguyen', 'e.g. an.nguyen')}"></div>
        <div class="field"><label class="f">${L('Mật khẩu', 'Password')}</label><div class="row" style="flex-wrap:nowrap"><input type="text" id="p" value="${randomPass()}"><button class="sm" id="gen" type="button" style="white-space:nowrap">${L('Tạo ngẫu nhiên', 'Generate')}</button></div>
          <div class="hint">${L('Ghi lại mật khẩu để gửi cho học sinh. Học sinh có thể tự đổi sau khi đăng nhập.', 'Note the password to give to the student. They can change it after signing in.')}</div></div>
        <div class="field"><label class="f">${L('Ghi chú (chỉ giáo viên thấy)', 'Note (only you can see it)')}</label><input type="text" id="no" placeholder="${L('VD: Mục tiêu 8+ điểm, yếu phần tích phân', 'e.g. Aiming for 8+, weak on integrals')}"></div>
        <div class="err" id="err"></div><button class="primary" id="add">${L('Tạo tài khoản', 'Create account')}</button>
      </div>
    </div>`;
  $('#gen').onclick = () => $('#p').value = randomPass();
  $('#n').oninput = () => {
    if ($('#u').dataset.touched) return;
    const parts = $('#n').value.trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase().split(/\s+/).filter(Boolean);
    $('#u').value = parts.length > 1 ? parts[parts.length - 1] + '.' + parts.slice(0, -1).map(p => p[0]).join('') : (parts[0] || '');
  };
  $('#u').oninput = () => $('#u').dataset.touched = '1';
  $('#add').onclick = async () => {
    const body = { name: $('#n').value, username: $('#u').value, password: $('#p').value, note: $('#no').value };
    try {
      await api('POST', '/api/students', body);
      await new Promise(r => {
        const m = modal(`<h2>${L('Đã tạo tài khoản', 'Account created')}</h2><p>${L('Gửi thông tin này cho học sinh:', 'Send these details to the student:')}</p>
        <div class="card tight" style="font-size:16px">${L('Địa chỉ', 'Website')}: <b>${esc(location.origin)}</b><br>${L('Tên đăng nhập', 'Username')}: <b>${esc(body.username.toLowerCase())}</b><br>${L('Mật khẩu', 'Password')}: <b>${esc(body.password)}</b></div>
        <div class="row end" style="margin-top:14px"><button class="primary" id="okm">${L('Đã ghi lại', 'Done')}</button></div>`);
        $('#okm', m).onclick = () => { m.remove(); r(); };
      });
      render();
    } catch (err) { $('#err').textContent = err.message; }
  };
  main.querySelector('.card').onclick = async e => {
    const ed = e.target.closest('[data-edit]'), pw = e.target.closest('[data-pw]'), del = e.target.closest('[data-del]');
    const b = ed || pw || del; if (!b) return;
    const sid = b.dataset.edit || b.dataset.pw || b.dataset.del;
    const s = list.find(x => x.id === sid);
    if (!s) return;
    if (ed) {
      const r = await promptBox(L('Sửa thông tin học sinh', 'Edit student'), [{ name: 'name', label: L('Họ tên', 'Full name'), value: s.name }, { name: 'note', label: L('Ghi chú', 'Note'), value: s.note }]);
      if (r) { try { await api('PUT', '/api/students/' + s.id, r); toast(L('Đã lưu.', 'Saved.')); render(); } catch (err) { toast(err.message, true); } }
    }
    if (pw) {
      const r = await promptBox(L(`Đặt lại mật khẩu cho ${s.name}`, `Reset password for ${s.name}`), [{ name: 'password', label: L('Mật khẩu mới', 'New password'), value: randomPass(), hint: L('Học sinh sẽ bị đăng xuất khỏi mọi thiết bị.', 'The student will be signed out on every device.') }], L('Đặt lại', 'Reset'));
      if (r) { try { await api('PUT', '/api/students/' + s.id, r); toast(L(`Mật khẩu mới của ${s.username}: ${r.password}`, `New password for ${s.username}: ${r.password}`)); } catch (err) { toast(err.message, true); } }
    }
    if (del && await confirmBox(L(`Xóa tài khoản ${s.name}?\nToàn bộ bài làm của học sinh này cũng bị xóa.`, `Delete the account of ${s.name}?\nAll of this student's attempts will be deleted too.`), L('Xóa tài khoản', 'Delete account'), true)) {
      await api('DELETE', '/api/students/' + s.id); toast(L('Đã xóa tài khoản.', 'Account deleted.')); render();
    }
  };
}

// ------------------------------------------------------------------ Progress (shared)
function progressHtml(p, teacher) {
  const h = p.history;
  const avg = h.length ? h.reduce((a, x) => a + x.score, 0) / h.length : null;
  const last = h.length ? h[h.length - 1].score : null;
  const W = 520, H = 140, pad = 24;
  const pts = h.map((x, i) => [pad + (h.length === 1 ? (W - 2 * pad) / 2 : i * (W - 2 * pad) / (h.length - 1)), H - pad - x.score / 10 * (H - 2 * pad)]);
  const chart = h.length ? `<svg viewBox="0 0 ${W} ${H}" style="width:100%;max-width:${W}px">
    ${[0, 5, 10].map(v => { const y = H - pad - v / 10 * (H - 2 * pad); return `<line x1="${pad}" x2="${W - pad}" y1="${y}" y2="${y}" stroke="#e4e0d6"/><text x="4" y="${y + 4}" font-size="11" fill="#8090a6">${v}</text>`; }).join('')}
    <polyline points="${pts.map(p => p.join(',')).join(' ')}" fill="none" stroke="#2c5282" stroke-width="2.5"/>
    ${pts.map((p, i) => `<circle cx="${p[0]}" cy="${p[1]}" r="4.5" fill="#fff" stroke="#2c5282" stroke-width="2"><title>${esc(h[i].examTitle)}: ${fmtNum(h[i].score)}</title></circle>`).join('')}</svg>` : '';
  const chs = CH_IDS.map(c => {
    const v = p.byChapter[c]; if (!v || !v.full) return '';
    const pct = Math.round(v.pts / v.full * 100);
    return `<div class="chline"><span>Ch.${c} · ${esc(chName(c))}</span><div class="bar ${pct >= 80 ? 'good' : pct >= 50 ? 'mid' : 'low'}"><i style="width:${pct}%"></i></div><b>${pct}%</b></div>`;
  }).join('');
  const none = L('Chưa có bài nộp.', 'No submissions yet.');
  return `<div class="grid3">
      <div class="card stat"><span class="num">${h.length}</span><span class="lbl">${L('Bài đã nộp', 'Submitted')}</span></div>
      <div class="card stat"><span class="num">${fmtNum(avg)}</span><span class="lbl">${L('Điểm trung bình', 'Average score')}</span></div>
      <div class="card stat"><span class="num">${fmtNum(last)}</span><span class="lbl">${L('Điểm bài gần nhất', 'Latest score')}</span></div></div>
    <div class="grid2" style="margin-top:16px">
      <div class="card"><h2>${L('Điểm qua các bài', 'Scores over time')}</h2>${chart || `<div class="empty">${none}</div>`}</div>
      <div class="card"><h2>${L('Tỉ lệ điểm theo chương', 'Score by chapter')}</h2>${chs || `<div class="empty">${L('Chưa có dữ liệu.', 'No data yet.')}</div>`}
        ${chs ? `<p class="small muted" style="margin-bottom:0">${teacher ? L('Màu đỏ: dưới 50% – nên cho ôn thêm.', 'Red: below 50% – worth extra practice.') : L('Màu đỏ: dưới 50% – nên ôn lại.', 'Red: below 50% – worth reviewing.')}</p>` : ''}</div></div>
    <div class="card"><h2>${L('Lịch sử làm bài', 'History')}</h2>${h.length ? `<table class="list"><tr><th>${L('Đề', 'Exam')}</th><th>${L('Nộp lúc', 'Submitted')}</th><th>${L('Điểm', 'Score')}</th><th></th></tr>
      ${h.slice().reverse().map(x => `<tr><td>${esc(x.examTitle)}</td><td class="small muted">${fmtDate(x.submittedAt)}</td><td><b>${fmtNum(x.score)}</b> <span class="small muted">(${fmtNum(x.raw)}/${fmtNum(x.max)})</span></td>
        <td><a class="btn sm" href="#/attempts/${x.attemptId}">${L('Xem lại', 'Review')}</a></td></tr>`).join('')}</table>` : `<div class="empty">${none}</div>`}</div>`;
}
async function viewStudentProgress(main, id) {
  const p = await api('GET', `/api/students/${id}/progress`);
  main.innerHTML = `<div class="page-head"><div><h1>${esc(p.student.name)}</h1><div class="sub">@${esc(p.student.username)}${p.student.note ? ' · ' + esc(p.student.note) : ''}</div></div>
    <div class="spacer"></div><a class="btn" href="#/students">← ${L('Danh sách học sinh', 'All students')}</a></div>${progressHtml(p, true)}`;
}

// ------------------------------------------------------------------ Attempt review (shared)
async function viewReview(main, id) {
  const r = await api('GET', `/api/attempts/${id}/review`);
  const parts = { mcq: [], tf: [], short: [] };
  r.questions.forEach(q => parts[q.type].push(q));
  const teacher = state.user.role === 'teacher';
  const ans = (q) => {
    const a = q.answer, res = q.result;
    let cls = '';
    if (res) cls = res.pts >= res.full ? 'ok' : res.pts > 0 ? 'part' : 'bad';
    let h = `<div class="q">${rich(q.content)}${imgHtml(q.image)}`;
    if (q.type === 'mcq') {
      h += `<div class="opts ${optCols(q.options.map(o => o.text))}">` + q.options.map((o, i) => {
        const mine = a !== undefined && Number(a) === o.k, right = r.showSolution && o.k === q.correct;
        return `<div class="opt ${right ? 'correct' : ''} ${mine ? 'mine' : ''} ${mine && r.showSolution && !right ? 'wrong' : ''}"><b>${LETTERS[i]}.</b> ${rich(o.text)}${mine ? ' ◀' : ''}</div>`;
      }).join('') + '</div>';
      if (a === undefined) h += `<div class="small mark-bad">${L('Chưa chọn đáp án', 'No answer chosen')}</div>`;
    } else if (q.type === 'tf') {
      h += `<table class="list" style="margin-top:6px"><tr><th></th><th>${teacher ? L('Học sinh chọn', 'Student\'s answer') : L('Em chọn', 'Your answer')}</th>${r.showSolution ? `<th>${L('Đáp án', 'Correct')}</th>` : ''}</tr>` + q.statements.map((s, i) => {
        const mine = a && a[s.k] !== undefined ? (a[s.k] ? trueWord() : falseWord()) : '—';
        const right = r.showSolution ? (q.tfAnswers[s.k] ? trueWord() : falseWord()) : null;
        return `<tr><td><b>${TF_LETTERS[i]})</b> ${rich(s.text)}</td><td class="${right ? (mine === right ? 'mark-ok' : 'mark-bad') : ''}">${mine}</td>${right ? `<td>${right}</td>` : ''}</tr>`;
      }).join('') + '</table>';
    } else {
      h += `<div class="st">${teacher ? L('Học sinh trả lời', 'Student\'s answer') : L('Em trả lời', 'Your answer')}: <b class="${res ? (res.pts ? 'mark-ok' : 'mark-bad') : ''}">${a ? esc(a) : '—'}</b>${r.showSolution ? ` · ${L('Đáp số', 'Correct answer')}: <b class="mark-ok">${esc(q.shortAnswer)}</b>` : ''}</div>`;
    }
    if (r.showSolution && q.solution) h += `<div class="sol"><span class="lbl">${L('Lời giải', 'Solution')}</span>${rich(q.solution)}</div>`;
    h += '</div>';
    const pts = res ? `<span class="tag ${cls === 'ok' ? 'ok' : cls === 'part' ? 'warn' : 'bad'}">${fmtNum(res.pts)}/${fmtNum(res.full)} ${L('đ', 'pts')}${q.type === 'tf' && res.correctCount != null ? ` · ${L('đúng', 'correct')} ${res.correctCount}/4${L(' ý', '')}` : ''}</span>` : '';
    return { h, cls, pts };
  };
  const att = r.attempt;
  main.innerHTML = `
    <div class="page-head"><div><h1>${esc(r.examTitle)}</h1><div class="sub">${teacher ? esc(r.studentName) + ' · ' : ''}${L('Mã đề', 'Version')} ${att.versionCode} · ${L('Bắt đầu', 'Started')} ${fmtDate(att.startedAt)}${att.submittedAt ? ' · ' + L('Nộp', 'Submitted') + ' ' + fmtDate(att.submittedAt) : ` · <b>${L('Đang làm', 'In progress')}</b>`}</div></div>
      <div class="spacer"></div><a class="btn" href="${teacher ? '#/assignments' : '#/'}">← ${L('Quay lại', 'Back')}</a></div>
    ${att.submittedAt ? `<div class="card"><div class="row"><div class="scorebig">${fmtNum(att.score)}<small> / 10</small></div>
      <div class="muted" style="margin-left:14px">${L('Điểm thô', 'Raw score')} ${fmtNum(att.raw)} / ${fmtNum(att.max)}<br>${r.showSolution ? L('Xem lời giải chi tiết ở từng câu bên dưới.', 'Worked solutions are shown under each question below.') : L('Thầy/cô chưa mở đáp án cho bài này.', 'Your teacher has not released the answers for this exam.')}</div></div></div>`
      : `<div class="card">${L('Học sinh đang làm bài. Đây là các câu đã trả lời đến lúc này.', 'The student is still working. These are the answers so far.')}</div>`}
    ${TYPES.map(t => parts[t].length ? `<div class="part-title">${partTitle(t)}</div><div class="card">
      ${parts[t].map((q, i) => { const x = ans(q); return `<div class="qitem rv ${x.cls}"><div class="meta"><b>${qWord()} ${i + 1}.</b> ${x.pts}</div>${x.h}</div>`; }).join('')}</div>` : '').join('')}`;
}

// ------------------------------------------------------------------ Account (shared)
async function viewAccount(main) {
  const teacher = state.user.role === 'teacher';
  main.innerHTML = `<div class="page-head"><div><h1>${L('Tài khoản', 'Account')}</h1><div class="sub">${esc(state.user.name)} · @${esc(state.user.username)}</div></div></div>
    <div class="grid2"><div class="card"><h2>${L('Đổi mật khẩu', 'Change password')}</h2>
      <div class="field"><label class="f">${L('Mật khẩu hiện tại', 'Current password')}</label><input type="password" id="o" autocomplete="current-password"></div>
      <div class="field"><label class="f">${L('Mật khẩu mới', 'New password')}</label><input type="password" id="n1" autocomplete="new-password"></div>
      <div class="field"><label class="f">${L('Nhập lại mật khẩu mới', 'Confirm new password')}</label><input type="password" id="n2" autocomplete="new-password"></div>
      <div class="err" id="err"></div><button class="primary" id="chg">${L('Đổi mật khẩu', 'Change password')}</button>
      <hr style="border:0;border-top:1px solid var(--line);margin:18px 0">
      <label class="f">${L('Ngôn ngữ giao diện', 'Display language')}</label>${langSwitch()}</div>
    ${teacher ? `<div class="card"><h2>${L('Sao lưu & khôi phục', 'Backup & restore')}</h2>
      <p>${L('Bản sao lưu gồm toàn bộ câu hỏi (kể cả ảnh), đề, tài khoản và bài làm. Nên tải định kỳ.', 'A backup holds every question (with figures), exam, account and attempt. Download one regularly.')}</p>
      <a class="btn" href="/api/backup">⬇ ${L('Tải bản sao lưu (.json)', 'Download backup (.json)')}</a>
      <hr style="border:0;border-top:1px solid var(--line);margin:18px 0">
      <p style="margin-top:0"><b>${L('Khôi phục từ bản sao lưu', 'Restore from a backup')}</b>: ${L('dùng để chuyển dữ liệu từ máy tính lên trang trên Internet (hoặc ngược lại).', 'use this to move data from your computer to the online site, or back.')}
      <span class="mark-bad">${L('Toàn bộ dữ liệu hiện có trên trang này sẽ bị thay thế.', 'All data currently on this site will be replaced.')}</span></p>
      <label class="btn danger">⬆ ${L('Chọn tệp sao lưu…', 'Choose backup file…')}<input type="file" id="restore" accept=".json,application/json" hidden></label>
      <p class="hint">${L('Sau khi khôi phục, hãy đăng nhập lại bằng tài khoản giáo viên có trong bản sao lưu.', 'After restoring, sign in again with the teacher account from the backup.')}</p></div>` : ''}</div>`;
  if ($('#restore')) $('#restore').onchange = async e => {
    const file = e.target.files[0]; e.target.value = '';
    if (!file) return;
    let data;
    try { data = JSON.parse(await file.text()); } catch (err) { return toast(L('Tệp không phải bản sao lưu hợp lệ.', 'This is not a valid backup file.'), true); }
    const n = k => (data[k] || []).length;
    const msg = L(`Khôi phục bản sao lưu "${file.name}"?\nBản này có ${n('questions')} câu hỏi, ${n('exams')} đề, ${n('users')} tài khoản, ${n('attempts')} bài làm.\n\nDữ liệu hiện có trên trang sẽ bị thay thế hoàn toàn.`,
      `Restore backup "${file.name}"?\nIt contains ${n('questions')} questions, ${n('exams')} exams, ${n('users')} accounts and ${n('attempts')} attempts.\n\nAll data currently on this site will be replaced.`);
    if (!await confirmBox(msg, L('Khôi phục', 'Restore'), true)) return;
    try {
      await api('POST', '/api/restore', { data });
      await new Promise(r => {
        const m = modal(`<h2>${L('Đã khôi phục', 'Restored')}</h2><p>${L('Hãy đăng nhập lại bằng tài khoản giáo viên trong bản sao lưu.', 'Please sign in again with the teacher account from the backup.')}</p><div class="row end"><button class="primary" id="okr">${L('Đăng nhập', 'Sign in')}</button></div>`);
        $('#okr', m).onclick = () => { m.remove(); r(); };
      });
      state.user = null; location.hash = '#/'; render();
    } catch (err) { toast(err.message, true); }
  };
  $('#chg').onclick = async () => {
    if ($('#n1').value !== $('#n2').value) { $('#err').textContent = L('Hai mật khẩu mới không khớp.', 'The new passwords do not match.'); return; }
    try { await api('POST', '/api/me/password', { oldPassword: $('#o').value, newPassword: $('#n1').value }); toast(L('Đã đổi mật khẩu.', 'Password changed.')); $$('input', main).forEach(i => i.value = ''); $('#err').textContent = ''; }
    catch (err) { $('#err').textContent = err.message; }
  };
}

// ------------------------------------------------------------------ STUDENT: Assignments
async function viewMyAssignments(main) {
  const list = await api('GET', '/api/my/assignments');
  const todo = list.filter(a => a.status !== 'da-nop'), done = list.filter(a => a.status === 'da-nop');
  const card = a => {
    const late = a.deadline && new Date(a.deadline) < new Date() && a.status === 'chua-lam';
    return `<div class="card tight"><div class="row"><div><b style="font-size:16px">${esc(a.examTitle)}</b>
      <div class="small muted">${a.questionCount} ${L('câu', 'questions')} · ${a.duration} ${minWord()}${a.deadline ? ` · ${L('Hạn nộp', 'Due')}: <b>${fmtDate(a.deadline)}</b>` : ''}</div>
      ${a.note ? `<div class="small">${L('Lời nhắn', 'Note')}: “${esc(a.note)}”</div>` : ''}</div><span class="spacer"></span>
      ${a.status === 'da-nop' ? `<span class="scorebig" style="font-size:28px">${fmtNum(a.score)}</span><a class="btn" href="#/attempts/${a.attemptId}">${L('Xem lại bài', 'Review')}</a>`
        : late ? `<span class="tag bad">${L('Đã quá hạn', 'Past due')}</span>`
        : `<a class="btn ${a.status === 'dang-lam' ? 'gold' : 'primary'}" href="#/take/${a.id}">${a.status === 'dang-lam' ? L('Làm tiếp', 'Continue') : L('Bắt đầu làm bài', 'Start')}</a>`}</div></div>`;
  };
  main.innerHTML = `<div class="page-head"><div><h1>${L('Chào', 'Hi')} ${esc(state.user.name)}!</h1><div class="sub">${todo.length ? L(`Em có ${todo.length} bài cần làm`, `You have ${todo.length} assignment${todo.length > 1 ? 's' : ''} to do`) : L('Em đã làm xong mọi bài được giao', 'You have finished all your assignments')}</div></div></div>
    <h2>${L('Cần làm', 'To do')}</h2>${todo.length ? todo.map(card).join('') : `<div class="card empty">${L('Không có bài nào đang chờ.', 'Nothing waiting for you.')} 🎉</div>`}
    <h2 style="margin-top:24px">${L('Đã nộp', 'Submitted')}</h2>${done.length ? done.map(card).join('') : `<div class="card empty">${L('Chưa có bài nào.', 'Nothing yet.')}</div>`}`;
}
async function viewMyProgress(main) {
  const p = await api('GET', '/api/my/progress');
  main.innerHTML = `<div class="page-head"><div><h1>${L('Kết quả học tập', 'My progress')}</h1><div class="sub">${L('Theo dõi điểm và các chương cần ôn thêm', 'Your scores and the chapters to review')}</div></div></div>${progressHtml(p, false)}`;
}

// ------------------------------------------------------------------ STUDENT: Taking an exam
async function viewTake(main, asgId) {
  let data;
  try { data = await api('POST', `/api/my/assignments/${asgId}/start`); }
  catch (e) { shell(`<div class="card"><h2>${L('Không thể làm bài', 'Cannot start this exam')}</h2><p>${esc(e.message)}</p><a class="btn" href="#/">← ${L('Quay lại', 'Back')}</a></div>`); return; }
  if (data.submitted) { go('#/attempts/' + data.attemptId); return; }

  const answers = data.answers || {};
  const offset = Date.parse(data.serverNow) - Date.now();
  const endsAt = Date.parse(data.endsAt);
  const parts = { mcq: [], tf: [], short: [] };
  data.questions.forEach(q => parts[q.type].push(q));
  let dirty = false, saving = false, submitted = false;

  const isDone = q => {
    const a = answers[q.id];
    if (q.type === 'tf') return a && Object.keys(a).length === 4;
    return a !== undefined && a !== '';
  };
  const total = data.questions.length;

  main.innerHTML = `<div class="main" style="margin:0 auto;padding-top:0">
    <div class="examtop"><div class="row"><div><b style="font-size:17px">${esc(data.examTitle)}</b><div class="small muted">${L('Mã đề', 'Version')} ${data.versionCode} · <span id="cnt"></span></div></div>
      <span class="spacer"></span><span class="savestate" id="ss">${L('Bài làm được lưu tự động', 'Your answers are saved automatically')}</span><span class="timer" id="tm">--:--</span><button class="primary" id="sub">${L('Nộp bài', 'Submit')}</button></div>
      <div class="qnav" id="qnav" style="margin-top:10px"></div></div>
    ${TYPES.map(t => parts[t].length ? `<div class="part-title">${partTitle(t)}</div><div class="part-note">${partNote(t, parts[t].length)}</div>
      ${parts[t].map((q, i) => `<div class="card takeq" id="q-${q.id}"><div class="qh">${qWord()} ${i + 1}.</div><div class="q">${rich(q.content)}${imgHtml(q.image)}</div>${inputFor(q)}</div>`).join('')}` : '').join('')}
    <div class="card" style="text-align:center;margin-top:20px"><p>${L('Đã làm xong? Kiểm tra lại rồi bấm nộp bài.', 'Finished? Check your answers, then submit.')}</p><button class="primary" id="sub2">${L('Nộp bài', 'Submit')}</button></div></div>`;

  function inputFor(q) {
    if (q.type === 'mcq') {
      return `<div class="choices ${optCols(q.options.map(o => o.text))}">${q.options.map((o, i) => `<label class="choice ${answers[q.id] === o.k ? 'on' : ''}">
        <input type="radio" name="m-${q.id}" data-q="${q.id}" value="${o.k}" ${answers[q.id] === o.k ? 'checked' : ''}><span><b>${LETTERS[i]}.</b> ${rich(o.text)}</span></label>`).join('')}</div>`;
    }
    if (q.type === 'tf') {
      const a = answers[q.id] || {};
      return `<div style="margin-top:8px">${q.statements.map((s, i) => `<div class="tfline"><div><b>${TF_LETTERS[i]})</b> ${rich(s.text)}</div>
        <div class="seg" data-q="${q.id}" data-k="${s.k}"><button type="button" class="t ${a[s.k] === true ? 'on' : ''}" data-v="1">${trueWord()}</button><button type="button" class="f ${a[s.k] === false ? 'on' : ''}" data-v="0">${falseWord()}</button></div></div>`).join('')}</div>`;
    }
    return `<div style="margin-top:10px"><label class="f">${L('Đáp số', 'Answer')}</label><input type="text" class="shortin" data-short="${q.id}" maxlength="8" inputmode="decimal" autocomplete="off" value="${esc(answers[q.id] || '')}">
      <div class="hint">${L('Nhập số, dùng dấu phẩy cho số thập phân, ví dụ: -1,5', 'Enter a number; use a dot or comma for decimals, e.g. -1.5')}</div></div>`;
  }
  function drawNav() {
    let h = '';
    for (const t of TYPES) {
      if (!parts[t].length) continue;
      h += parts[t].map((q, i) => `<a href="javascript:void 0" data-go="${q.id}" class="${isDone(q) ? 'done' : ''}" title="${L('Phần', 'Part')} ${PART[t]} – ${qWord()} ${i + 1}">${PART[t]}.${i + 1}</a>`).join('');
    }
    $('#qnav').innerHTML = h;
    $('#cnt').textContent = L(`Đã làm ${data.questions.filter(isDone).length}/${total} câu`, `${data.questions.filter(isDone).length}/${total} answered`);
  }
  $('#qnav').onclick = e => { const a = e.target.closest('[data-go]'); if (a) document.getElementById('q-' + a.dataset.go).scrollIntoView({ behavior: 'smooth' }); };
  $('#qnav').style.cssText += ';max-height:72px;overflow:auto';
  drawNav();

  main.addEventListener('change', e => {
    const r = e.target;
    if (r.type === 'radio' && r.dataset.q) {
      answers[r.dataset.q] = Number(r.value);
      $$(`input[name="m-${r.dataset.q}"]`).forEach(x => x.closest('.choice').classList.toggle('on', x.checked));
      changed();
    }
  });
  main.addEventListener('click', e => {
    const b = e.target.closest('.seg button'); if (!b) return;
    const seg = b.parentElement, qid = seg.dataset.q, k = seg.dataset.k;
    answers[qid] = answers[qid] || {};
    const v = b.dataset.v === '1';
    if (answers[qid][k] === v) delete answers[qid][k]; else answers[qid][k] = v;
    $$('button', seg).forEach(x => x.classList.toggle('on', answers[qid][k] !== undefined && (x.dataset.v === '1') === answers[qid][k]));
    changed();
  });
  main.addEventListener('input', e => {
    const i = e.target; if (!i.dataset.short) return;
    i.value = i.value.replace(/[^0-9,.\-]/g, '');
    if (i.value) answers[i.dataset.short] = i.value; else delete answers[i.dataset.short];
    changed();
  });

  let saveT;
  function changed() { dirty = true; drawNav(); $('#ss').textContent = L('Đang lưu…', 'Saving…'); clearTimeout(saveT); saveT = setTimeout(save, 1200); }
  async function save() {
    if (!dirty || saving || submitted) return;
    saving = true; dirty = false;
    try { await api('PUT', `/api/my/attempts/${data.attemptId}/answers`, { answers }); $('#ss').textContent = L('Đã lưu ✓', 'Saved ✓'); }
    catch (e) {
      dirty = true; $('#ss').textContent = L('Chưa lưu được – đang thử lại…', 'Not saved yet – retrying…');
      if (e.code === 'TIME_UP') { submitted = true; toast(e.message, true); go('#/attempts/' + data.attemptId); }
    }
    saving = false;
    if (dirty) { clearTimeout(saveT); saveT = setTimeout(save, 3000); }
  }
  async function submit(auto) {
    if (submitted) return;
    if (!auto) {
      const left = total - data.questions.filter(isDone).length;
      const msg = left ? L(`Em còn ${left} câu chưa làm xong. Vẫn nộp bài?`, `You still have ${left} unanswered question${left > 1 ? 's' : ''}. Submit anyway?`)
        : L('Nộp bài? Sau khi nộp sẽ không sửa được nữa.', 'Submit now? You will not be able to change your answers afterwards.');
      if (!await confirmBox(msg, L('Nộp bài', 'Submit'))) return;
    }
    submitted = true; clearInterval(tick); clearInterval(keepAlive); clearTimeout(saveT);
    try { await api('POST', `/api/my/attempts/${data.attemptId}/submit`, { answers }); toast(auto ? L('Hết giờ – bài đã được nộp tự động.', 'Time is up – your work was submitted automatically.') : L('Đã nộp bài.', 'Submitted.')); }
    catch (e) { toast(e.message, true); }
    window.onbeforeunload = null;
    go('#/attempts/' + data.attemptId);
  }
  $('#sub').onclick = () => submit(false);
  $('#sub2').onclick = () => submit(false);

  const tick = setInterval(update, 1000);
  // Send answers periodically: an extra safety net, and it keeps a sleeping free server awake while the student thinks
  const keepAlive = setInterval(() => { if (!submitted) { dirty = true; save(); } }, 4 * 60 * 1000);
  function update() {
    const left = Math.max(0, endsAt - (Date.now() + offset));
    const s = Math.floor(left / 1000);
    const hh = Math.floor(s / 3600), mm = Math.floor(s % 3600 / 60), ss = s % 60;
    $('#tm').textContent = (hh ? hh + ':' : '') + String(mm).padStart(2, '0') + ':' + String(ss).padStart(2, '0');
    $('#tm').classList.toggle('low', s < 300);
    if (left <= 0) submit(true);
  }
  update();
  window.onbeforeunload = e => { if (dirty && !submitted) { e.preventDefault(); e.returnValue = ''; } };
  state.cleanup = () => { clearInterval(tick); clearInterval(keepAlive); clearTimeout(saveT); if (dirty && !submitted) save(); };
}

// ------------------------------------------------------------------ Start-up
(async function boot() {
  applyLang();
  try {
    const s = await api('GET', '/api/status');
    state.user = s.user; state.needsSetup = s.needsSetup; state.status = s;
  } catch (e) {
    $('#app').innerHTML = `<div class="boot">${L('Không kết nối được máy chủ:', 'Cannot reach the server:')} ${esc(e.message)}</div>`;
    return;
  }
  render();
})();
