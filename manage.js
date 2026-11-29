'use strict';
// 管理者功能:查看稽核日誌、列出題庫、刪除檔案(寫進 GitHub,之後由 Render 重新部署)
const audit = require('./audit.js');
const auth = require('./auth.js');
const up = require('./upload.js');

const MAX_DELETE = 500;
const ANCHOR = /<a [^>]*class="[^"]*\bpv\b[^"]*"[^>]*>[\s\S]*?<\/a>/g;
const nfc = (s) => s.normalize('NFC');

function pathOf(anchor) {
  const m = anchor.match(/ href="([^"]*)"/);
  if (!m) return '';
  try { return nfc(decodeURIComponent(up.unesc(m[1]))); } catch { return ''; }
}

// 從首頁讀出每張卡片與它的檔案;只有列在卡片上的檔案可以被刪除
function cards(index) {
  const out = [];
  for (const sec of up.sections(index)) {
    let at = index.indexOf(up.CARD, sec.a);
    while (at >= 0 && at < sec.b) {
      const next = index.indexOf(up.CARD, at + 1);
      const end = next >= 0 && next < sec.b ? next : sec.b;
      const html = index.slice(at, end);
      const name = html.match(/<div class="card-header[^"]*"><span>([\s\S]*?)<\/span>/);
      const anchors = html.match(ANCHOR) || [];
      if (name) out.push({ unit: up.unesc(name[1]), category: sec.name, start: at, end, anchors, files: [...new Set(anchors.map(pathOf).filter(Boolean))] });
      at = end < sec.b ? end : -1;
    }
  }
  return out;
}

async function repoState() {
  const head = (await up.gh('GET', '/git/ref/heads/' + up.BRANCH)).object.sha;
  const baseTree = (await up.gh('GET', '/git/commits/' + head)).tree.sha;
  const tree = await up.gh('GET', '/git/trees/' + baseTree + '?recursive=1');
  if (tree.truncated) throw up.bad('repo 檔案過多,無法安全處理', 500);
  const entry = new Map(tree.tree.filter((e) => e.type === 'blob').map((e) => [nfc(e.path), e]));
  if (!entry.has('index.html') || !entry.has('kb.js')) throw up.bad('repo 缺少 index.html 或 kb.js', 500);
  return { head, baseTree, entry, index: await up.getBlob(entry.get('index.html').sha) };
}

async function deleteOnce(paths) {
  const st = await repoState();
  const list = cards(st.index);
  const listed = new Set(list.flatMap((c) => c.files));
  const unknown = paths.filter((p) => !listed.has(p) || !st.entry.has(p));
  if (unknown.length) throw up.bad('有檔案不在題庫清單中(可能已被刪除),請重新整理:' + unknown.slice(0, 3).join('、'), 409);
  const gone = new Set(paths);
  let index = st.index, removedCards = 0;
  // 由後往前改,前面卡片的位置才不會跑掉
  for (const c of [...list].reverse()) {
    if (!c.files.some((f) => gone.has(f))) continue;
    const keep = c.anchors.filter((a) => !gone.has(pathOf(a)));
    if (!keep.length) removedCards++;
    index = index.slice(0, c.start) + (keep.length ? up.card(c.unit, keep) : '') + index.slice(c.end);
  }
  const kbRaw = (await up.getBlob(st.entry.get('kb.js').sha)).trim();
  const kb = JSON.parse(kbRaw.slice('window.KB='.length).replace(/;$/, ''));
  const kept = kb.filter((c) => !gone.has(nfc(c.s || '')));
  const changes = paths.map((p) => ({ path: st.entry.get(p).path, mode: st.entry.get(p).mode || '100644', type: 'blob', sha: null }));
  changes.push({ path: 'index.html', mode: '100644', type: 'blob', sha: await up.mkBlob(Buffer.from(index)) });
  changes.push({ path: 'kb.js', mode: '100644', type: 'blob', sha: await up.mkBlob(Buffer.from('window.KB=' + JSON.stringify(kept) + ';')) });
  const tree = (await up.gh('POST', '/git/trees', { base_tree: st.baseTree, tree: changes })).sha;
  const commit = (await up.gh('POST', '/git/commits', { message: `管理者刪除 ${paths.length} 個檔案`, tree, parents: [st.head] })).sha;
  await up.gh('PATCH', '/git/refs/heads/' + up.BRANCH, { sha: commit, force: false });
  return { commit, deleted: paths.length, removedCards, ragRemoved: kb.length - kept.length, ragLeft: kept.length };
}

// ---- 塗銷:用遮蓋過的圖片覆蓋原圖 ----
const REDACT_EXT = /\.(jpe?g|png|webp)$/i;
// 只讀檔頭取得寬高,順便確認內容真的是這種圖片
function imageSize(b) {
  if (b.length > 24 && b.readUInt32BE(0) === 0x89504e47) return { type: 'png', w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
  if (b[0] === 0xff && b[1] === 0xd8) {
    for (let i = 2; i + 9 < b.length;) {
      if (b[i] !== 0xff) return null;
      const m = b[i + 1];
      if (m === 0xff) { i++; continue; }
      if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return { type: 'jpg', w: b.readUInt16BE(i + 7), h: b.readUInt16BE(i + 5) };
      i += 2 + b.readUInt16BE(i + 2);
    }
    return null;
  }
  if (b.length > 30 && b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') {
    const kind = b.toString('latin1', 12, 16);
    if (kind === 'VP8 ') return { type: 'webp', w: b.readUInt16LE(26) & 0x3fff, h: b.readUInt16LE(28) & 0x3fff };
    if (kind === 'VP8L') { const v = b.readUInt32LE(21); return { type: 'webp', w: (v & 0x3fff) + 1, h: ((v >> 14) & 0x3fff) + 1 }; }
    if (kind === 'VP8X') return { type: 'webp', w: b.readUIntLE(24, 3) + 1, h: b.readUIntLE(27, 3) + 1 };
  }
  return null;
}
const typeOf = (p) => (/\.png$/i.test(p) ? 'png' : /\.webp$/i.test(p) ? 'webp' : 'jpg');

async function redactOnce(target, image, text) {
  const st = await repoState();
  if (!new Set(cards(st.index).flatMap((c) => c.files)).has(target) || !st.entry.has(target)) throw up.bad('題庫清單裡沒有這張圖片(可能已被刪除或改名)', 409);
  const old = Buffer.from((await up.gh('GET', '/git/blobs/' + st.entry.get(target).sha)).content, 'base64');
  const before = imageSize(old), after = imageSize(image);
  if (!after || after.type !== typeOf(target)) throw up.bad('上傳的內容不是正確的圖片格式');
  // 必須是同一張圖的尺寸(手機照片依方向資訊顯示時寬高可能對調)
  if (before && !((before.w === after.w && before.h === after.h) || (before.w === after.h && before.h === after.w))) throw up.bad(`圖片尺寸和原圖不同(原 ${before.w}×${before.h})`);
  // 知識庫:這張圖原本的文字一律移除(裡面可能有剛塗掉的個資),只放塗銷後重新辨識的內容
  const raw = (await up.getBlob(st.entry.get('kb.js').sha)).trim();
  const kb = JSON.parse(raw.slice('window.KB='.length).replace(/;$/, ''));
  const kept = kb.filter((c) => nfc(c.s || '') !== target);
  const fresh = text.trim().length >= 25 ? up.split(text).map((t) => ({ s: target, c: target.split('/')[0], t })) : [];
  const changes = [
    { path: st.entry.get(target).path, mode: '100644', type: 'blob', sha: await up.mkBlob(image) },
    { path: 'kb.js', mode: '100644', type: 'blob', sha: await up.mkBlob(Buffer.from('window.KB=' + JSON.stringify(kept.concat(fresh)) + ';')) },
  ];
  const tree = (await up.gh('POST', '/git/trees', { base_tree: st.baseTree, tree: changes })).sha;
  const commit = (await up.gh('POST', '/git/commits', { message: '管理者塗銷 1 張圖片', tree, parents: [st.head] })).sha;
  await up.gh('PATCH', '/git/refs/heads/' + up.BRANCH, { sha: commit, force: false });
  return { commit, ragRemoved: kb.length - kept.length, ragAdded: fresh.length };
}

// ---- 參考答案的人工修正,存在 corrections.json ----
async function correctOnce(target, q, answer) {
  const st = await repoState();
  if (!new Set(cards(st.index).flatMap((c) => c.files)).has(target)) throw up.bad('題庫清單裡沒有這個檔案', 409);
  let data = {};
  if (st.entry.has('corrections.json')) {
    try { data = JSON.parse(await up.getBlob(st.entry.get('corrections.json').sha)); } catch { throw up.bad('corrections.json 格式損毀,請先修復', 500); }
  }
  const fix = answer ? { answer, at: audit.today() } : null;
  const of = Object.prototype.hasOwnProperty.call(data, target) ? data[target] : {};
  if (fix) of[q] = fix; else delete of[q];
  if (Object.keys(of).length) data[target] = of; else delete data[target];
  const sha = await up.mkBlob(Buffer.from(JSON.stringify(data, null, 2) + '\n'));
  const tree = (await up.gh('POST', '/git/trees', { base_tree: st.baseTree, tree: [{ path: 'corrections.json', mode: '100644', type: 'blob', sha }] })).sha;
  const commit = (await up.gh('POST', '/git/commits', { message: '管理者修正參考答案', tree, parents: [st.head] })).sha;
  await up.gh('PATCH', '/git/refs/heads/' + up.BRANCH, { sha: commit, force: false });
  return { commit, fix };
}

async function handle(req, res, url, ctx) {
  const route = url.pathname.slice('/api/admin/'.length);
  const reply = (code, obj) => up.reply(ctx, res, code, obj);
  try {
    if (!auth.can(ctx.who, 'admin')) {
      audit.record(req, ctx.who, '拒絕:權限不足', '嘗試呼叫管理功能 ' + route, 'alert');
      throw up.bad('需要「管理者」身分', 403);
    }
    // 所有管理 API 都要求本站頁面帶的標頭,擋跨站請求
    if (req.headers['x-kg-admin'] !== '1' || !ctx.sameOrigin(req)) throw up.bad('forbidden', 403);

    if (req.method === 'GET' && route === 'logs') {
      const day = url.searchParams.get('day') || audit.today();
      if (!/^\d{4}-\d\d-\d\d$/.test(day)) throw up.bad('日期格式錯誤');
      if (url.searchParams.get('first') === '1') audit.record(req, ctx.who, '查看日誌', day);
      return reply(200, await audit.read(day));
    }
    if (!up.enabled()) throw up.bad('尚未設定 GITHUB_TOKEN,無法管理檔案', 503);
    if (req.method === 'GET' && route === 'library') {
      const st = await repoState();
      return reply(200, { head: st.head, deployed: process.env.RENDER_GIT_COMMIT || '', cards: cards(st.index).map((c) => ({ unit: c.unit, category: c.category, files: c.files.map((p) => ({ path: p, size: (st.entry.get(p) || {}).size || 0 })) })) });
    }
    if (req.method === 'POST' && route === 'delete') {
      const data = JSON.parse((await up.readBody(req, 400000)).toString() || '{}');
      const paths = Array.isArray(data.paths) ? [...new Set(data.paths.map((p) => nfc(String(p))))] : [];
      if (!paths.length || paths.length > MAX_DELETE) throw up.bad(`一次可刪除 1~${MAX_DELETE} 個檔案`);
      audit.record(req, ctx.who, '刪除要求', `${paths.length} 檔:` + paths.join('、'), 'alert');
      const out = await up.lock(async () => {
        try { return await deleteOnce(paths); }
        catch (e) { if (e.gh === 422) return deleteOnce(paths); throw e; }
      });
      audit.record(req, ctx.who, '刪除完成', `${out.deleted} 檔、移除 ${out.removedCards} 張卡片、RAG -${out.ragRemoved} 段,版本 ${out.commit.slice(0, 7)}`, 'alert');
      return reply(200, out);
    }
    if (req.method === 'POST' && route === 'correct') {
      const data = JSON.parse((await up.readBody(req, 20000)).toString() || '{}');
      const target = nfc(String(data.path || '')), q = String(data.q || ''), answer = String(data.answer || '').trim();
      if (!target.includes('/') || !/^(第\d{1,3}題|重點整理)$/.test(q) || answer.length > 3000) throw up.bad('資料格式不正確');
      const out = await up.lock(async () => {
        try { return await correctOnce(target, q, answer); }
        catch (e) { if (e.gh === 422) return correctOnce(target, q, answer); throw e; }
      });
      audit.record(req, ctx.who, answer ? '修正參考答案' : '移除答案修正', `${target} ${q}${answer ? ':' + answer.slice(0, 120) : ''}`, 'warn');
      return reply(200, out);
    }
    if (req.method === 'POST' && route === 'redact') {
      const data = JSON.parse((await up.readBody(req, 22 * 1024 * 1024)).toString() || '{}');
      const target = nfc(String(data.path || ''));
      const m = /^data:image\/(?:jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(String(data.image || ''));
      if (!REDACT_EXT.test(target) || !m) throw up.bad('只支援 jpg、png、webp 圖片');
      const image = Buffer.from(m[1], 'base64');
      if (!image.length || image.length > 15 * 1024 * 1024) throw up.bad('圖片太大(上限 15MB)', 413);
      const text = String(data.text || '').slice(0, 100000);
      audit.record(req, ctx.who, '塗銷要求', target, 'alert');
      const out = await up.lock(async () => {
        try { return await redactOnce(target, image, text); }
        catch (e) { if (e.gh === 422) return redactOnce(target, image, text); throw e; }
      });
      audit.record(req, ctx.who, '塗銷完成', `${target},知識庫 -${out.ragRemoved} +${out.ragAdded} 段,版本 ${out.commit.slice(0, 7)}`, 'alert');
      return reply(200, out);
    }
    throw up.bad('not found', 404);
  } catch (e) {
    const known = typeof e.code === 'number';
    if (!known || e.code >= 500) {
      console.error('admin:', e.message);
      audit.record(req, ctx.who, '管理操作失敗', route + ':' + e.message, 'alert');
    }
    reply(known ? e.code : 500, { error: known ? e.message : '伺服器錯誤' });
  }
}

module.exports = { handle };
