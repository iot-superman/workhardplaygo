'use strict';
// 稽核日誌:記憶體暫存 → AES-256-GCM 加密 → 寫到 GitHub 的獨立分支(不會觸發網站重新部署)
// 每筆再串雜湊鏈,事後被改過或抽掉中間紀錄時看得出來。網站上沒有任何刪除日誌的功能。
const crypto = require('crypto');

const SECRET = process.env.SESSION_SECRET || '';
const KEY = crypto.createHash('sha256').update('audit-log:' + (process.env.LOG_KEY || SECRET)).digest();
const TOKEN = process.env.GITHUB_TOKEN || '';
const REPO = process.env.GITHUB_REPO || process.env.RENDER_GIT_REPO_SLUG || '';
const API = process.env.GITHUB_API || 'https://api.github.com';
const BRANCH = process.env.LOG_BRANCH || 'audit-log';
const MAIN = process.env.GITHUB_BRANCH || 'main';
const FLUSH_MS = Number(process.env.LOG_FLUSH_MS || 60000);
const MAX_PENDING = 5000;

const pending = [];
let dropped = 0, lastError = '', lastFlush = 0, flushing = null, soon = null;

const dayOf = (t) => new Date(t + 8 * 3600000).toISOString().slice(0, 10); // 以台灣時間分日
const clip = (s, n) => String(s == null ? '' : s).replace(/[\x00-\x1f\x7f]+/g, ' ').slice(0, n);

// ---- 來源辨識 ----
// 不可信任 X-Forwarded-For 的第一段(訪客可以自己填)。Render 前面是 Cloudflare,這兩個標頭由它覆寫。
function clientIp(req) {
  const h = req.headers;
  const xff = String(h['x-forwarded-for'] || '').split(',').map((s) => s.trim()).filter(Boolean);
  return clip(h['cf-connecting-ip'] || h['true-client-ip'] || xff[xff.length - 1] || req.socket.remoteAddress || '', 60);
}
function country(req) {
  const c = String(req.headers['cf-ipcountry'] || '').toUpperCase();
  return /^[A-Z0-9]{2}$/.test(c) ? c : '';
}
function parseUA(ua) {
  const v = (re) => { const m = ua.match(re); return m ? ' ' + m[1].split('.')[0] : ''; };
  const browser = /Edg(A|iOS)?\//.test(ua) ? 'Edge' + v(/Edg(?:A|iOS)?\/([\d.]+)/)
    : /OPR\//.test(ua) ? 'Opera' + v(/OPR\/([\d.]+)/)
    : /SamsungBrowser\//.test(ua) ? 'Samsung' + v(/SamsungBrowser\/([\d.]+)/)
    : /\bLine\//.test(ua) ? 'LINE 內建' + v(/Line\/([\d.]+)/)
    : /FBAN|FBAV/.test(ua) ? 'Facebook 內建'
    : /CriOS\//.test(ua) ? 'Chrome' + v(/CriOS\/([\d.]+)/)
    : /FxiOS\/|Firefox\//.test(ua) ? 'Firefox' + v(/(?:FxiOS|Firefox)\/([\d.]+)/)
    : /HeadlessChrome/.test(ua) ? 'Headless Chrome'
    : /Chrome\//.test(ua) ? 'Chrome' + v(/Chrome\/([\d.]+)/)
    : /Safari\//.test(ua) ? 'Safari' + v(/Version\/([\d.]+)/)
    : ua ? '其他/程式' : '未提供';
  const os = /iPhone/.test(ua) ? 'iPhone iOS' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? 'Android' + v(/Android ([\d.]+)/)
    : /Mac OS X/.test(ua) ? 'macOS/iPadOS' : /Windows/.test(ua) ? 'Windows' : /CrOS/.test(ua) ? 'ChromeOS' : /Linux/.test(ua) ? 'Linux' : '未知';
  return { browser, os };
}

// who: { role, sid, dev }(未登入時可省略)
function record(req, who, action, detail, level = 'info', ai) {
  const ua = clip(req && req.headers['user-agent'], 300);
  const e = Object.assign({
    t: Date.now(), id: crypto.randomBytes(6).toString('hex'),
    role: (who && who.role) || 'none', sid: (who && who.sid) || '', dev: (who && who.dev) || '',
    ip: req ? clientIp(req) : '', cc: req ? country(req) : '', ua,
  }, parseUA(ua), { action, detail: clip(detail, 1500), level }, ai ? { ai } : {});
  pending.push(e);
  if (pending.length > MAX_PENDING) { pending.shift(); dropped++; }
  if (level !== 'info') flushSoon(4000);
  return e;
}

// 短時間內的大量檔案讀取(縮圖、打包下載)合併成一筆,但保留數量與檔名
const groups = new Map();
function recordFile(req, who, file) {
  const k = who.sid + '|' + clientIp(req);
  let g = groups.get(k);
  if (!g) {
    g = { req: { headers: Object.assign({}, req.headers), socket: { remoteAddress: req.socket.remoteAddress } }, who, files: [], n: 0 };
    g.timer = setTimeout(() => closeGroup(k), Number(process.env.LOG_GROUP_MS || 30000));
    g.timer.unref();
    groups.set(k, g);
  }
  g.n++;
  if (g.files.length < 40) g.files.push(file);
}
function closeGroup(k) {
  const g = groups.get(k);
  if (!g) return;
  groups.delete(k);
  clearTimeout(g.timer);
  record(g.req, g.who, '讀取檔案', `${g.n} 次:` + g.files.join('、') + (g.n > g.files.length ? ' …' : ''));
}

// ---- 加解密與雜湊鏈 ----
function seal(text) {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', KEY, iv);
  const body = Buffer.concat([c.update(text, 'utf8'), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), body]).toString('base64');
}
function open(line) {
  const b = Buffer.from(line, 'base64');
  const d = crypto.createDecipheriv('aes-256-gcm', KEY, b.subarray(0, 12));
  d.setAuthTag(b.subarray(12, 28));
  return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf8');
}
const chain = (prev, entry) => crypto.createHmac('sha256', KEY).update(prev + JSON.stringify(entry)).digest('hex').slice(0, 32);

function readLines(text) {
  const entries = [];
  let prev = 'start', broken = 0, unreadable = 0;
  for (const line of text.split('\n').filter(Boolean)) {
    try {
      const { h, ...e } = JSON.parse(open(line));
      if (chain(prev, e) !== h) broken++;
      prev = h;
      entries.push(e);
    } catch { unreadable++; }
  }
  return { entries, last: prev, broken, unreadable };
}

// ---- GitHub ----
async function gh(method, url, body) {
  const r = await fetch(API + '/repos/' + REPO + url, {
    method,
    headers: { authorization: 'Bearer ' + TOKEN, accept: 'application/vnd.github+json', 'user-agent': 'kaoguti-audit', 'content-type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(30000),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error('GitHub ' + r.status + ':' + (j.message || '')), { gh: r.status });
  return j;
}
async function branchState() {
  if (BRANCH === MAIN) throw new Error('LOG_BRANCH 不可以是網站分支');
  let head;
  try { head = (await gh('GET', '/git/ref/heads/' + BRANCH)).object.sha; }
  catch (e) { if (e.gh === 404) return { head: null, files: new Map(), tree: null }; throw e; }
  const tree = (await gh('GET', '/git/commits/' + head)).tree.sha;
  const list = await gh('GET', '/git/trees/' + tree + '?recursive=1');
  return { head, tree, files: new Map(list.tree.filter((x) => x.type === 'blob').map((x) => [x.path, x.sha])) };
}
const blobText = async (sha) => Buffer.from((await gh('GET', '/git/blobs/' + sha)).content, 'base64').toString('utf8');

async function writeBatch(batch) {
  const st = await branchState();
  const byDay = new Map();
  for (const e of batch) { const d = dayOf(e.t); if (!byDay.has(d)) byDay.set(d, []); byDay.get(d).push(e); }
  const changes = [];
  for (const [day, list] of byDay) {
    const path = `logs/${day}.log`;
    const old = st.files.has(path) ? await blobText(st.files.get(path)) : '';
    let prev = readLines(old).last;
    const add = list.map((e) => { prev = chain(prev, e); return seal(JSON.stringify(Object.assign({}, e, { h: prev }))); });
    const sha = (await gh('POST', '/git/blobs', { content: Buffer.from(old + add.join('\n') + '\n').toString('base64'), encoding: 'base64' })).sha;
    changes.push({ path, mode: '100644', type: 'blob', sha });
  }
  const tree = (await gh('POST', '/git/trees', st.tree ? { base_tree: st.tree, tree: changes } : { tree: changes })).sha;
  const commit = (await gh('POST', '/git/commits', { message: `audit: ${batch.length} 筆 [skip render]`, tree, parents: st.head ? [st.head] : [] })).sha;
  if (st.head) await gh('PATCH', '/git/refs/heads/' + BRANCH, { sha: commit, force: false });
  else await gh('POST', '/git/refs', { ref: 'refs/heads/' + BRANCH, sha: commit });
}

function flush() {
  if (flushing) return flushing;
  if (!TOKEN || !pending.length) return Promise.resolve();
  const batch = pending.slice(0, 500);
  flushing = writeBatch(batch)
    .then(() => { const done = new Set(batch.map((e) => e.id)); for (let i = pending.length - 1; i >= 0; i--) if (done.has(pending[i].id)) pending.splice(i, 1); lastError = ''; lastFlush = Date.now(); })
    .catch((e) => { lastError = e.message; console.error('audit flush:', e.message); })
    .finally(() => { flushing = null; });
  return flushing;
}
function flushSoon(ms) {
  if (soon) return;
  soon = setTimeout(() => { soon = null; flush(); }, Math.min(ms, FLUSH_MS));
  soon.unref();
}
setInterval(flush, FLUSH_MS).unref();

async function shutdown() {
  for (const k of [...groups.keys()]) closeGroup(k);
  if (flushing) await flushing;
  await flush();
}

async function read(day) {
  let persisted = { entries: [], broken: 0, unreadable: 0 };
  let days = [], error = '';
  if (TOKEN) {
    try {
      if (flushing) await flushing;
      const st = await branchState();
      days = [...st.files.keys()].map((p) => (p.match(/^logs\/(\d{4}-\d\d-\d\d)\.log$/) || [])[1]).filter(Boolean);
      const sha = st.files.get(`logs/${day}.log`);
      if (sha) persisted = readLines(await blobText(sha));
    } catch (e) { error = e.message; }
  }
  const seen = new Set(persisted.entries.map((e) => e.id));
  const waiting = pending.filter((e) => dayOf(e.t) === day && !seen.has(e.id));
  for (const e of pending) days.push(dayOf(e.t));
  days.push(dayOf(Date.now()));
  return {
    day, days: [...new Set(days)].sort().reverse(),
    entries: [...persisted.entries, ...waiting].sort((a, b) => b.t - a.t).slice(0, 5000),
    integrity: { broken: persisted.broken, unreadable: persisted.unreadable },
    storage: { persistent: !!TOKEN, pending: pending.length, dropped, lastFlush, error: error || lastError },
  };
}

module.exports = { record, recordFile, read, flush, shutdown, clientIp, today: () => dayOf(Date.now()) };
