'use strict';
// 三個帳號、三種身分,同一個登入頁。帳號和密碼都對才能登入;密碼只存在環境變數。
const crypto = require('crypto');

const SECRET = process.env.SESSION_SECRET || '';
const RANK = { viewer: 1, uploader: 2, admin: 3 };
const LABEL = { viewer: '一般', uploader: '上傳者', admin: '管理者' };
// 權限越高,登入有效時間越短
const LIFE = { viewer: 180 * 86400, uploader: 12 * 3600, admin: 2 * 3600 };
const COOKIE = 'kg_auth';

const digest = (s) => crypto.createHash('sha256').update(String(s)).digest();
const equal = (a, b) => a.length === b.length && crypto.timingSafeEqual(a, b);

// 帳號名稱可以用環境變數改;比對時不分大小寫(手機鍵盤常自動把第一個字大寫)
const NAMES = {
  viewer: (process.env.SITE_USER || 'viewer').trim(),
  uploader: (process.env.UPLOAD_USER || 'uploader').trim(),
  admin: (process.env.ADMIN_USER || 'admin').trim(),
};
const nameKey = (s) => digest(String(s).normalize('NFKC').trim().toLowerCase());

const passwords = {};
const problems = [];
function setup() {
  const viewer = process.env.SITE_PASSWORD || '';
  if (viewer) passwords.viewer = digest(viewer);
  const used = [viewer];
  for (const [role, env, min] of [['uploader', 'UPLOAD_PASSWORD', 8], ['admin', 'ADMIN_PASSWORD', 10]]) {
    const pw = process.env[env] || '';
    // 密碼重複會讓低權限的人拿到高權限,所以重複就停用該身分
    if (!pw) problems.push(`${env} 尚未設定`);
    else if (pw.length < min) problems.push(`${env} 少於 ${min} 字元`);
    else if (used.includes(pw)) problems.push(`${env} 不可和其他密碼相同`);
    else passwords[role] = digest(pw);
    used.push(pw);
  }
}
setup();
if (new Set(Object.values(NAMES).map((n) => n.toLowerCase())).size !== 3) {
  // 帳號重複就分不出身分,只留一般身分
  delete passwords.uploader; delete passwords.admin;
  problems.push('三個帳號名稱不可相同');
}

function roleOf(user, password) {
  const u = nameKey(user), d = digest(password);
  let found = null;
  for (const role of Object.keys(passwords)) { // 三組都比完,不提早結束
    const okName = equal(u, nameKey(NAMES[role])), okPw = equal(d, passwords[role]);
    if (okName && okPw) found = role;
  }
  return found;
}
// 寫日誌用:只回傳系統裡有的帳號名稱。使用者打的原文不記錄,以免有人把密碼打進帳號欄
const knownName = (user) => Object.values(NAMES).find((n) => equal(nameKey(user), nameKey(n))) || null;

// 簽章綁定該身分的帳號和密碼:任一個改掉,舊的登入立即失效
const sign = (payload, role) => crypto.createHmac('sha256', SECRET).update('session3:' + payload + ':' + NAMES[role] + ':' + passwords[role].toString('hex')).digest('base64url');
function issue(role, dev) {
  const s = { r: role, s: crypto.randomBytes(5).toString('hex'), d: dev, e: Date.now() + LIFE[role] * 1000 };
  const payload = Buffer.from(JSON.stringify(s)).toString('base64url');
  return { token: payload + '.' + sign(payload, role), maxAge: LIFE[role], who: { role, sid: s.s, dev } };
}
function cookies(req) {
  const o = {};
  (req.headers.cookie || '').split(';').forEach((p) => {
    const i = p.indexOf('=');
    if (i > 0) o[p.slice(0, i).trim()] = p.slice(i + 1).trim();
  });
  return o;
}
function session(req) {
  const [payload, mac] = String(cookies(req)[COOKIE] || '').split('.');
  if (!payload || !mac) return null;
  let s;
  try { s = JSON.parse(Buffer.from(payload, 'base64url').toString()); } catch { return null; }
  if (!s || !Object.prototype.hasOwnProperty.call(passwords, s.r) || !equal(Buffer.from(mac), Buffer.from(sign(payload, s.r)))) return null;
  if (!(s.e > Date.now())) return null;
  return { role: s.r, sid: s.s, dev: s.d, exp: s.e };
}
const can = (who, need) => !!who && RANK[who.role] >= RANK[need];

// ---- 登入嘗試限流:同一 IP 15 分鐘 6 次;全站失敗太多時再放慢 ----
const fails = new Map();
let recent = [];
const WINDOW = 15 * 60 * 1000, LIMIT = 6;
function blocked(ip) {
  const r = fails.get(ip);
  if (!r) return false;
  if (Date.now() - r.t > WINDOW) { fails.delete(ip); return false; }
  return r.n >= LIMIT;
}
function recordFail(ip) {
  const r = fails.get(ip), now = Date.now();
  if (!r || now - r.t > WINDOW) fails.set(ip, { n: 1, t: now }); else r.n++;
  recent = recent.filter((t) => now - t < WINDOW);
  recent.push(now);
  return fails.get(ip).n;
}
// 登入成功不清除失敗次數,避免有人用自己的帳號穿插登入,無限次猜別的帳號
const failDelay = () => (recent.filter((t) => Date.now() - t < WINDOW).length > 30 ? 4000 : 600);
setInterval(() => { const n = Date.now(); for (const [k, v] of fails) if (n - v.t > WINDOW) fails.delete(k); }, 60000).unref();

module.exports = { COOKIE, LABEL, NAMES, passwords, problems, roleOf, knownName, issue, session, cookies, can, blocked, recordFail, failDelay };
