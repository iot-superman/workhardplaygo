'use strict';
// 網站上傳:瀏覽器負責解壓/分類/OCR,這裡驗證後寫進 GitHub(Render 會自動重新部署)。
// 需要的環境變數:GITHUB_TOKEN(僅限本 repo 的 Contents 讀寫)。身分驗證在 auth.js
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const audit = require('./audit.js');
const auth = require('./auth.js');

const ROOT = __dirname;
const TOKEN = process.env.GITHUB_TOKEN || '';
const REPO = process.env.GITHUB_REPO || process.env.RENDER_GIT_REPO_SLUG || '';
const BRANCH = process.env.GITHUB_BRANCH || 'main';
const API = process.env.GITHUB_API || 'https://api.github.com';
const SECRET = process.env.SESSION_SECRET;
const MAX_FILE = 25 * 1024 * 1024;
const PICS = '題目pictures';
const CATS = ['公司考古題', '多家面試紀錄', '公司未詳(圖文中找不到公司名)', '通用題庫'];
const RESERVED = new Set(['docs', '公司_職稱', PICS, 'node_modules', 'api', 'login', 'logout', 'healthz']);
const IMG = new Set(['.jpg', '.jpeg', '.png', '.gif', '.webp']);
const ALLOW = new Set([...IMG, '.pdf', '.txt', '.csv', '.docx', '.pptx', '.xlsx', '.mp4', '.m4a', '.mp3']);

const missing = () => [!TOKEN && 'GITHUB_TOKEN'].filter(Boolean);
const enabled = () => missing().length === 0;
const hmac = (s) => crypto.createHmac('sha256', SECRET).update(s).digest('base64url');
const same = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };

// ---- 小工具 ----
function reply(ctx, res, code, obj, extra) {
  ctx.send(res, code, Object.assign({ 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }, extra), JSON.stringify(obj));
}
function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    const parts = [];
    let n = 0, over = false;
    req.on('data', (c) => {
      n += c.length;
      if (n > limit) over = true; else parts.push(c);
    });
    req.on('end', () => (over ? reject(Object.assign(new Error('檔案太大'), { code: 413 })) : resolve(Buffer.concat(parts))));
    req.on('error', reject);
  });
}
const bad = (msg, code = 400) => Object.assign(new Error(msg), { code });

async function gh(method, url, body) {
  const r = await fetch(API + '/repos/' + REPO + url, {
    method,
    headers: { authorization: 'Bearer ' + TOKEN, accept: 'application/vnd.github+json', 'user-agent': 'kaoguti-uploader', 'content-type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(60000),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error('GitHub ' + r.status + ':' + (j.message || '')), { code: 502, gh: r.status });
  return j;
}
const mkBlob = async (buf) => (await gh('POST', '/git/blobs', { content: buf.toString('base64'), encoding: 'base64' })).sha;
const getBlob = async (sha) => Buffer.from((await gh('GET', '/git/blobs/' + sha)).content, 'base64').toString('utf8');
const gitSha = (buf) => crypto.createHash('sha1').update('blob ' + buf.length + '\0').update(buf).digest('hex');

function looksLike(ext, b) {
  const at = (o, s) => b.subarray(o, o + s.length).toString('latin1') === s;
  if (ext === '.pdf') return at(0, '%PDF');
  if (ext === '.jpg' || ext === '.jpeg') return b[0] === 0xff && b[1] === 0xd8;
  if (ext === '.png') return at(0, '\x89PNG');
  if (ext === '.gif') return at(0, 'GIF8');
  if (ext === '.webp') return at(0, 'RIFF') && at(8, 'WEBP');
  if (ext === '.docx' || ext === '.pptx' || ext === '.xlsx') return at(0, 'PK');
  if (ext === '.mp4' || ext === '.m4a') return at(4, 'ftyp');
  if (ext === '.mp3') return at(0, 'ID3') || b[0] === 0xff;
  if (ext === '.txt' || ext === '.csv') { try { new TextDecoder('utf-8', { fatal: true }).decode(b); } catch { return false; } return !b.includes(0); }
  return false;
}

function cleanName(s, max = 80) {
  return String(s || '').normalize('NFC').replace(/[\\/:*?"<>|#%\x00-\x1f\x7f]+/g, '_').replace(/^[\s._]+|[\s._]+$/g, '').slice(0, max);
}

// ---- 首頁與知識庫 ----
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#x27;');
const unesc = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&amp;/g, '&');
const href = (rel) => rel.split('/').map(encodeURIComponent).join('/');
const ICON = { '.docx': 'bi-file-earmark-word', '.pdf': 'bi-file-earmark-pdf', '.mp4': 'bi-camera-video', '.m4a': 'bi-music-note-beamed', '.mp3': 'bi-music-note-beamed', '.txt': 'bi-file-earmark-text', '.xlsx': 'bi-file-earmark-excel', '.csv': 'bi-filetype-csv', '.pptx': 'bi-file-earmark-slides' };
const CARD = '<div class="col-12 col-md-6 col-xl-4 item"';

function anchor(unit, rel) {
  const base = rel.split('/').pop(), ext = path.extname(base).toLowerCase();
  const inner = rel.split('/').slice(1).join('/'); // 公司資料夾裡的相對路徑,子資料夾要看得出來
  if (IMG.has(ext)) return `<a ${inner === base ? '' : `title="${esc(inner)}" `}href="${href(rel)}" class="pv" data-g="${esc(unit)}" target="_blank"><img loading="lazy" src="${href(rel)}" class="thumb" alt="${esc(base)}"></a>`;
  return `<a class="list-group-item list-group-item-action pv" data-g="${esc(unit)}" target="_blank" href="${href(rel)}"><i class="bi ${ICON[ext] || 'bi-file-earmark'} me-2"></i>${esc(inner)}</a>`;
}
function card(unit, anchors) {
  const imgs = anchors.filter((a) => a.includes('<img ')), files = anchors.filter((a) => !a.includes('<img '));
  return `${CARD} data-name="${esc(unit.toLowerCase())}"><div class="card h-100 shadow-sm"><div class="card-header fw-bold d-flex justify-content-between"><span>${esc(unit)}</span><span class="badge text-bg-secondary">${files.length} 檔 / ${imgs.length} 圖</span></div>\n`
    + (files.length ? '<div class="list-group list-group-flush">' + files.join('') + '</div>' : '') + '\n'
    + (imgs.length ? '<div class="card-body"><div class="small text-muted mb-2">題目圖片</div><div class="d-flex flex-wrap gap-1">' + imgs.join('') + '</div></div>' : '') + '</div></div>';
}
function sections(s) {
  const heads = [...s.matchAll(/<h2[^>]*id="cat\d+">([^<]*)<\/h2>\s*<div class="row g-3">/g)];
  const end = s.indexOf('</main>');
  if (end < 0 || !heads.length) throw bad('首頁格式無法辨識', 500);
  return heads.map((m, i) => {
    const a = m.index + m[0].length, stop = i + 1 < heads.length ? heads[i + 1].index : end;
    return { name: unesc(m[1]), a, b: s.lastIndexOf('</div>', stop - 1) };
  });
}
function units(s) {
  const out = {};
  let cat = '';
  for (const m of s.matchAll(/<h2[^>]*id="cat\d+">([^<]*)<\/h2>|<div class="card-header[^"]*"><span>(.*?)<\/span>/g)) {
    if (m[1] !== undefined) cat = unesc(m[1]); else out[unesc(m[2])] = cat;
  }
  return out;
}
function updateIndex(s, unit, category, rels) {
  const add = rels.map((r) => anchor(unit, r));
  const marker = `<span>${esc(unit)}</span><span class="badge`;
  for (const { a, b } of sections(s)) {
    const pos = s.indexOf(marker, a);
    if (pos < 0 || pos >= b) continue;
    const start = s.lastIndexOf(CARD, pos);
    const nxt = s.indexOf(CARD, pos);
    const stop = nxt >= 0 && nxt < b ? nxt : b;
    const old = s.slice(start, stop).match(/<a [^>]*class="[^"]*\bpv\b[^"]*"[^>]*>[\s\S]*?<\/a>/g) || [];
    return s.slice(0, start) + card(unit, [...old, ...add]) + s.slice(stop);
  }
  const sec = sections(s).find((x) => x.name === category);
  if (sec) return s.slice(0, sec.b) + card(unit, add) + s.slice(sec.b);
  const block = `<h2 class="mt-5 mb-3 border-bottom pb-2" id="cat${sections(s).length}">${esc(category)}</h2><div class="row g-3">${card(unit, add)}</div>`;
  return s.replace('</main>', () => block + '</main>');
}
function split(t, n = 380, ov = 60) {
  if ((t.match(/\|/g) || []).length > 5) t = t.replace(/\s*\|\s*/g, '\n');
  t = t.replace(/[ \t　]+/g, ' ').replace(/\n\s*\n+/g, '\n').trim();
  if (t.length <= n) return [t];
  const out = [];
  for (let i = 0; i < t.length;) {
    let j = Math.min(t.length, i + n);
    if (j < t.length) {
      const k = Math.max(...['\n', '。', '？'].map((c) => t.lastIndexOf(c, j - 1)));
      if (k >= i + n / 2) j = k + 1;
    }
    out.push(t.slice(i, j).trim());
    if (j >= t.length) break;
    i = Math.max(j - ov, i + 1);
  }
  return out.filter((c) => c.length >= 15);
}

// ---- 部署版本裡已有的檔案(用來在瀏覽器端先比對重複)----
let libCache = null;
async function library() {
  if (libCache) return libCache;
  const shas = {};
  async function walk(dir) {
    for (const e of await fs.promises.readdir(path.join(ROOT, dir), { withFileTypes: true })) {
      if (e.name.startsWith('.')) continue;
      const rel = dir ? dir + '/' + e.name : e.name;
      if (e.isDirectory()) { if (e.name !== 'node_modules') await walk(rel); }
      else if (dir) shas[gitSha(await fs.promises.readFile(path.join(ROOT, rel)))] = rel.normalize('NFC');
    }
  }
  await walk('');
  const index = await fs.promises.readFile(path.join(ROOT, 'index.html'), 'utf8');
  libCache = { units: units(index), shas, cats: CATS };
  return libCache;
}

// ---- 寫入:一次匯入 = 一個 commit ----
let chain = Promise.resolve();
const lock = (fn) => { const p = chain.then(fn, fn); chain = p.catch(() => {}); return p; };

async function commitOnce(items) {
  const head = (await gh('GET', '/git/ref/heads/' + BRANCH)).object.sha;
  const baseTree = (await gh('GET', '/git/commits/' + head)).tree.sha;
  const tree = await gh('GET', '/git/trees/' + baseTree + '?recursive=1');
  if (tree.truncated) throw bad('repo 檔案過多,無法安全比對', 500);
  const entry = new Map(tree.tree.filter((e) => e.type === 'blob').map((e) => [e.path, e.sha]));
  if (!entry.has('index.html') || !entry.has('kb.js')) throw bad('repo 缺少 index.html 或 kb.js', 500);
  let index = await getBlob(entry.get('index.html'));
  const kbRaw = (await getBlob(entry.get('kb.js'))).trim();
  const kb = JSON.parse(kbRaw.slice('window.KB='.length).replace(/;$/, ''));
  const existing = units(index);
  const known = new Set(entry.values());
  const taken = new Set([...entry.keys()].map((p) => p.toLowerCase()));
  const stats = { added: 0, dup: 0, images: 0, docs: 0, rag_files: 0, rag_chunks: 0, kb_before: kb.length, kb_after: kb.length, units_new: 0, units_updated: 0 };
  const changes = [], byUnit = new Map();
  for (const it of items) {
    if (known.has(it.sha)) { stats.dup++; continue; }
    known.add(it.sha);
    const isImg = IMG.has(it.ext);
    const dir = [it.unit, ...it.dirs].join('/'); // 照上傳時公司資料夾裡的目錄結構擺放
    let rel = `${dir}/${it.stem}${it.ext}`;
    for (let n = 2; taken.has(rel.toLowerCase()); n++) rel = `${dir}/${it.stem}_${n}${it.ext}`;
    taken.add(rel.toLowerCase());
    changes.push({ path: rel, mode: '100644', type: 'blob', sha: it.sha });
    stats.added++; stats[isImg ? 'images' : 'docs']++;
    if (!byUnit.has(it.unit)) byUnit.set(it.unit, { category: existing[it.unit] || it.category, rels: [] });
    byUnit.get(it.unit).rels.push(rel);
    if (it.text.trim().length >= 25) {
      const chunks = split(it.text);
      chunks.forEach((t) => kb.push({ s: rel, c: it.unit, t }));
      if (chunks.length) { stats.rag_files++; stats.rag_chunks += chunks.length; }
    }
  }
  stats.kb_after = kb.length;
  if (!changes.length) return { commit: null, stats };
  for (const [unit, v] of byUnit) {
    index = updateIndex(index, unit, v.category, v.rels);
    stats[unit in existing ? 'units_updated' : 'units_new']++;
  }
  changes.push({ path: 'index.html', mode: '100644', type: 'blob', sha: await mkBlob(Buffer.from(index)) });
  changes.push({ path: 'kb.js', mode: '100644', type: 'blob', sha: await mkBlob(Buffer.from('window.KB=' + JSON.stringify(kb) + ';')) });
  const newTree = (await gh('POST', '/git/trees', { base_tree: baseTree, tree: changes })).sha;
  const commit = (await gh('POST', '/git/commits', { message: `網站上傳:新增 ${stats.added} 個檔案(${[...byUnit.keys()].slice(0, 3).join('、')})`, tree: newTree, parents: [head] })).sha;
  await gh('PATCH', '/git/refs/heads/' + BRANCH, { sha: commit, force: false });
  return { commit, stats, files: changes.map((c) => c.path).filter((p) => p !== 'index.html' && p !== 'kb.js') };
}

function parseItems(data) {
  if (!Array.isArray(data.items) || !data.items.length || data.items.length > 300) throw bad('一次需要 1~300 個檔案');
  return data.items.map((x) => {
    const ext = String(x.ext || '').toLowerCase(), sha = String(x.sha || '');
    // 只接受這台伺服器剛才驗證過內容的 blob
    if (!ALLOW.has(ext) || !/^[0-9a-f]{40}$/.test(sha) || !same(x.ticket, hmac(`blob:${sha}:${ext}`))) throw bad('檔案憑證不正確');
    const unit = cleanName(x.unit), stem = cleanName(x.stem, 70) || 'file';
    if (!unit || RESERVED.has(unit.toLowerCase())) throw bad('名稱不可使用:' + (x.unit || ''));
    // 子資料夾逐層清理;'..'、隱藏資料夾這類名稱清完會變空字串而被丟掉
    const dirs = String(x.dir || '').split('/').map((p) => cleanName(p, 60)).filter((p) => p && p !== PICS)
      .map((p) => (p.toLowerCase() === 'node_modules' ? p + '_files' : p)).slice(0, 5);
    return { sha, ext, unit, stem, dirs, category: CATS.includes(x.category) ? x.category : CATS[0], text: String(x.text || '').slice(0, 100000) };
  });
}

async function handle(req, res, url, ctx) {
  const route = url.pathname.slice('/api/upload/'.length);
  try {
    if (!auth.can(ctx.who, 'uploader')) {
      audit.record(req, ctx.who, '拒絕:權限不足', '嘗試呼叫上傳功能 ' + route, 'alert');
      throw bad('需要「上傳者」或「管理者」身分', 403);
    }
    if (req.method === 'GET' && route === 'info') return reply(ctx, res, 200, { enabled: enabled(), missing: missing(), commit: process.env.RENDER_GIT_COMMIT || '', maxFile: MAX_FILE });
    if (req.method === 'GET' && route === 'library') return reply(ctx, res, 200, await library());

    // 以下是寫入動作:必須是本站頁面發出的請求
    if (req.headers['x-kg-upload'] !== '1' || !ctx.sameOrigin(req)) throw bad('forbidden', 403);
    if (!enabled()) throw bad('上傳功能尚未啟用', 503);

    if (req.method === 'PUT' && route === 'blob') {
      const ext = String(url.searchParams.get('ext') || '').toLowerCase();
      if (!ALLOW.has(ext)) throw bad('不支援的格式');
      const buf = await readBody(req, MAX_FILE);
      if (!buf.length || !looksLike(ext, buf)) {
        audit.record(req, ctx.who, '上傳被擋', '內容與副檔名不符 ' + ext, 'alert');
        throw bad('檔案內容與副檔名不符');
      }
      const sha = await mkBlob(buf);
      return reply(ctx, res, 200, { sha, ticket: hmac(`blob:${sha}:${ext}`) });
    }

    if (req.method === 'POST' && route === 'commit') {
      const items = parseItems(JSON.parse((await readBody(req, 6 * 1024 * 1024)).toString()));
      const out = await lock(async () => {
        try { return await commitOnce(items); }
        catch (e) { if (e.gh === 422 || e.gh === 409) return commitOnce(items); throw e; } // 分支剛好被更新,重做一次
      });
      const st = out.stats;
      audit.record(req, ctx.who, '上傳題庫', `新增 ${st.added} 檔(重複 ${st.dup}),RAG +${st.rag_chunks} 段,版本 ${(out.commit || '無變更').slice(0, 7)}:` + (out.files || []).join('、'), 'warn');
      return reply(ctx, res, 200, out);
    }
    throw bad('not found', 404);
  } catch (e) {
    const known = typeof e.code === 'number';
    if (!known || e.code >= 500) {
      console.error('upload:', e.message);
      audit.record(req, ctx.who, '上傳失敗', e.message, 'alert');
    }
    reply(ctx, res, known ? e.code : 500, { error: known ? e.message : '伺服器錯誤' });
  }
}

module.exports = { handle, gh, mkBlob, getBlob, lock, readBody, bad, reply, units, sections, unesc, card, CARD, BRANCH, enabled, split };
