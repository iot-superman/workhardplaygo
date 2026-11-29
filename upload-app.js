/* 上傳頁:在瀏覽器內解壓 → 分類 → 轉檔 → OCR → 上傳 → 建 RAG → 等部署 */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const STAGES = [['read', '📥', '讀取檔案'], ['unzip', '🗜️', '解壓縮'], ['classify', '🗂️', '分類比對'], ['convert', '🔄', '轉檔去識別'], ['ocr', '🔍', '文字辨識'], ['upload', '☁️', '上傳'], ['rag', '🧠', 'RAG 建庫'], ['deploy', '🚀', '部署上線']];
  const PICS = '題目pictures';
  const IMG = ['jpg', 'jpeg', 'png', 'gif', 'webp'];
  const AS_TEXT = ['md', 'java', 'py', 'sql', 'js', 'kt', 'swift', 'c', 'cpp', 'h', 'cs', 'php', 'json', 'xml']; // 一律存成 .txt,避免被瀏覽器執行
  const KEEP = IMG.concat(['pdf', 'txt', 'csv', 'docx', 'pptx', 'xlsx', 'mp4', 'm4a', 'mp3']);
  const GENERIC = ['公司未詳', '通用', '面試紀錄', '班級', '履歷範本', '面試考題'];
  const WRAPPERS = ['souce', 'source', '新資料', '上傳', 'upload', '考古題', '新增資料夾'];
  const MAX_TOTAL = 400 * 1048576, MAX_ENTRIES = 1500;
  let info = null, lib = null, files = [], plan = [], notes = [], busy = false;
  const state = {};

  /* ---------- 進度圖 ---------- */
  STAGES.forEach(([k, icon, name], i) => {
    if (i) { const p = el('div', 'pipe'); p.id = 'pipe-' + k; $('flow').append(p); }
    const n = el('div', 'node'); n.id = 'node-' + k;
    const r = el('div', 'ring'); r.append(el('i', '', icon));
    const s = el('small', '', '等待'); s.id = 'sm-' + k;
    n.append(r, el('b', '', name), s); $('flow').append(n);
    state[k] = 0;
  });
  function stage(k, done, total, msg, label) {
    const fin = total > 0 && done >= total, p = total ? done / total : 0;
    state[k] = fin ? 1 : p;
    const n = $('node-' + k);
    n.className = 'node ' + (fin ? 'done' : 'run');
    n.querySelector('.ring').style.setProperty('--p', Math.round(p * 100));
    $('sm-' + k).textContent = label || (fin ? '完成' : total > 1 ? Math.floor(done) + ' / ' + total : '進行中');
    const pipe = $('pipe-' + k); if (pipe) pipe.className = 'pipe ' + (fin ? 'done' : 'flow');
    if (msg) $('msg').textContent = msg;
    bar(Object.values(state).reduce((a, b) => a + b, 0) / STAGES.length * 100);
  }
  function bar(v) { $('fill').style.width = v + '%'; $('pct').textContent = Math.round(v) + '%'; $('bar').setAttribute('aria-valuenow', Math.round(v)); }
  function log(m) { $('logbox').classList.remove('hide'); $('log').textContent += new Date().toLocaleTimeString() + ' ' + m + '\n'; $('log').scrollTop = 1e9; }
  const show = (id, on = true) => $(id).classList.toggle('hide', !on);
  function fail(m) { busy = false; show('err'); $('errmsg').textContent = m; $('msg').textContent = '已停止'; document.querySelectorAll('.node.run').forEach((n) => (n.className = 'node err')); $('err').scrollIntoView({ behavior: 'smooth' }); }
  addEventListener('beforeunload', (e) => { if (busy) { e.preventDefault(); e.returnValue = ''; } });

  /* ---------- API ---------- */
  async function api(route, opt = {}) {
    const r = await fetch('/api/upload/' + route, Object.assign({ redirect: 'manual' }, opt, { headers: Object.assign({ 'X-KG-Upload': '1' }, opt.headers) }));
    if (r.type === 'opaqueredirect' || r.status === 401) throw new Error('網站登入已過期,請重新整理頁面');
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(j.error || 'HTTP ' + r.status), { status: r.status });
    return j;
  }
  async function init() {
    try {
      info = await api('info');
      show('setup', !info.enabled); $('need').textContent = info.missing.join('、');
      lib = await api('library');
      $('msg').textContent = '等待選擇檔案(題庫現有 ' + Object.keys(lib.units).length + ' 個資料夾)';
      add([]);
    } catch (e) { fail(e.message); }
  }
  /* ---------- 選檔 ---------- */
  const fmt = (n) => (n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB');
  const junk = (p) => p.split('/').some((x) => x.startsWith('._') || x.startsWith('~$') || ['.DS_Store', 'Thumbs.db', '__MACOSX', 'desktop.ini'].includes(x));
  function add(list) {
    for (const f of list) if (!junk(f.path) && !files.some((x) => x.path === f.path)) files.push(f);
    const box = $('picked'); box.textContent = '';
    if (files.length) {
      box.append(el('div', '', `已選 ${files.length} 個檔案,共 ${fmt(files.reduce((a, f) => a + f.file.size, 0))}`));
      const ul = el('ul'); files.slice(0, 200).forEach((f) => ul.append(el('li', '', f.path))); box.append(ul);
    }
    $('start').disabled = !files.length || !lib; $('clear').disabled = !files.length;
  }
  ['Dir', 'File', 'Zip'].forEach((x) => {
    $('b' + x).onclick = () => $('i' + x).click();
    $('i' + x).onchange = (e) => { add([...e.target.files].map((f) => ({ file: f, path: f.webkitRelativePath || f.name }))); e.target.value = ''; };
  });
  $('clear').onclick = () => { files = []; add([]); };
  const drop = $('drop');
  ['dragenter', 'dragover'].forEach((t) => drop.addEventListener(t, (e) => { e.preventDefault(); drop.classList.add('over'); }));
  ['dragleave', 'drop'].forEach((t) => drop.addEventListener(t, (e) => { e.preventDefault(); if (t === 'drop' || !drop.contains(e.relatedTarget)) drop.classList.remove('over'); }));
  addEventListener('dragover', (e) => e.preventDefault()); addEventListener('drop', (e) => e.preventDefault());
  async function walk(entry, prefix, out) {
    if (entry.isFile) { const f = await new Promise((a, b) => entry.file(a, b)); out.push({ file: f, path: prefix + f.name }); return; }
    const rd = entry.createReader();
    for (;;) { const batch = await new Promise((a, b) => rd.readEntries(a, b)); if (!batch.length) break; for (const c of batch) await walk(c, prefix + entry.name + '/', out); }
  }
  drop.addEventListener('drop', async (e) => {
    const entries = [...(e.dataTransfer.items || [])].map((i) => i.webkitGetAsEntry && i.webkitGetAsEntry()).filter(Boolean);
    const plain = [...e.dataTransfer.files], out = [];
    if (entries.length) { for (const en of entries) await walk(en, '', out); } else plain.forEach((f) => out.push({ file: f, path: f.name }));
    add(out);
  });

  /* ---------- 解壓 ---------- */
  function zipName(bytes) {
    for (const enc of ['utf-8', 'big5', 'gbk']) { try { return new TextDecoder(enc, { fatal: true }).decode(bytes); } catch (e) { /* 換下一種 */ } }
    return new TextDecoder().decode(bytes);
  }
  const extOf = (p) => { const b = p.split('/').pop(); return b.includes('.') ? b.split('.').pop().toLowerCase() : ''; };
  async function expand(list) {
    const out = [];
    let total = 0, count = 0;
    async function one(path, blob, depth) {
      if (extOf(path) !== 'zip' || depth > 2) {
        total += blob.size; count++;
        if (total > MAX_TOTAL || count > MAX_ENTRIES) throw new Error('一次最多 400MB / 1500 個檔案,請分批上傳');
        out.push({ path: path.normalize('NFC'), blob });
        return;
      }
      let zip;
      try { zip = await JSZip.loadAsync(blob, { decodeFileName: zipName }); }
      catch (e) { notes.push(path + ':ZIP 無法解開(可能損毀或有加密)'); return; }
      const base = path.replace(/\.zip$/i, '');
      const entries = Object.values(zip.files).filter((f) => !f.dir);
      const declared = entries.reduce((a, f) => a + ((f._data && f._data.uncompressedSize) || 0), 0);
      if (total + declared > MAX_TOTAL || count + entries.length > MAX_ENTRIES) throw new Error('ZIP 解開後超過 400MB / 1500 個檔案,請分批上傳');
      for (let i = 0; i < entries.length; i++) {
        const name = entries[i].name.replace(/\\/g, '/');
        if (junk(name) || name.split('/').includes('..')) continue;
        await one(base + '/' + name.replace(/^\/+/, ''), await entries[i].async('blob'), depth + 1);
        stage('unzip', i + 1, entries.length + 1, '解壓 ' + name);
      }
    }
    for (let i = 0; i < list.length; i++) {
      stage('read', i + 1, list.length, '讀取 ' + list[i].path);
      await one(list[i].path, list[i].file, 0);
    }
    stage('unzip', 1, 1, '解壓完成');
    return out;
  }

  /* ---------- 分類 ---------- */
  const norm = (s) => s.normalize('NFKC').replace(/[\s_\-()()、,.。]+/g, '').toLowerCase();
  const cleanName = (s) => s.normalize('NFC').replace(/[\\/:*?"<>|#%\x00-\x1f\x7f]+/g, '_').replace(/^[\s._]+|[\s._]+$/g, '').slice(0, 80);
  function matchUnit(name) {
    const units = Object.keys(lib.units), n = norm(name);
    let hit = units.find((u) => norm(u) === n);
    if (hit) return [hit, '名稱相同'];
    const head = name.split(/[_\-\s]/)[0].toLowerCase();
    if (head.length >= 2 && !GENERIC.includes(head)) {
      const c = units.filter((u) => u.split('_')[0].toLowerCase() === head);
      if (c.length === 1) return [c[0], '公司名相同'];
    }
    if (n.length >= 3) {
      const c = units.filter((u) => norm(u.split('_')[0]).startsWith(n) && !GENERIC.includes(u.split('_')[0]));
      if (c.length === 1) return [c[0], '名稱相近'];
    }
    return [null, ''];
  }
  function group(list) {
    const out = new Map();
    const push = (g, item) => { if (!out.has(g)) out.set(g, []); out.get(g).push(item); };
    (function visit(items, depth) {
      const dirs = new Map();
      for (const it of items) {
        if (it.parts.length === 1) push(it.parts[0].replace(/\.[^.]*$/, ''), { rel: it.parts[0], blob: it.blob });
        else { if (!dirs.has(it.parts[0])) dirs.set(it.parts[0], []); dirs.get(it.parts[0]).push({ parts: it.parts.slice(1), blob: it.blob }); }
      }
      for (const [d, sub] of dirs) {
        const subdirs = new Set(sub.filter((x) => x.parts.length > 1).map((x) => x.parts[0]));
        const direct = sub.some((x) => x.parts.length === 1);
        // 名稱和題庫現有公司相同的資料夾,就算裡面只有子資料夾,也是公司本身,不能拆掉
        const isUnit = !!lib && Object.keys(lib.units).some((u) => norm(u) === norm(d));
        const wrapper = WRAPPERS.includes(d.toLowerCase()) || (!isUnit && !direct && subdirs.size >= 1 && !subdirs.has(PICS));
        if (wrapper && depth < 3) visit(sub, depth + 1);
        else sub.forEach((x) => push(d, { rel: x.parts.join('/'), blob: x.blob }));
      }
    })(list.map((f) => ({ parts: f.path.split('/').filter(Boolean), blob: f.blob })), 0);
    return out;
  }
  async function blobSha(blob) {
    const body = new Uint8Array(await blob.arrayBuffer());
    const head = new TextEncoder().encode('blob ' + body.length + '\0');
    const all = new Uint8Array(head.length + body.length); all.set(head); all.set(body, head.length);
    return [...new Uint8Array(await crypto.subtle.digest('SHA-1', all))].map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  function decodeText(buf) {
    const b = new Uint8Array(buf);
    if (b[0] === 0xff && b[1] === 0xfe) return new TextDecoder('utf-16le').decode(b);
    for (const enc of ['utf-8', 'big5', 'gbk']) { try { return new TextDecoder(enc, { fatal: true }).decode(b); } catch (e) { /* 換下一種 */ } }
    return new TextDecoder().decode(b);
  }
  /* 舊版 .doc:拆成一份文字檔,加上裡面的圖片(圖片照樣可以塗黑、辨識) */
  async function openDoc(e) {
    try {
      const doc = kgDoc.parse(new Uint8Array(await e.blob.arrayBuffer()));
      if (doc.kind === 'docx') return [{ rel: e.rel + 'x', blob: e.blob, note: '其實是 DOCX 格式,改副檔名' }];
      if (doc.kind === 'text') {
        let text = decodeText(doc.raw);
        if (/<(html|body|table|div|p)[\s>]/i.test(text.slice(0, 4000))) {
          const page = new DOMParser().parseFromString(text, 'text/html');
          page.querySelectorAll('script,style').forEach((n) => n.remove());
          text = page.body.textContent.replace(/\n\s*\n\s*\n+/g, '\n\n').trim();
        }
        return [{ rel: e.rel, blob: new Blob([text]), preview: text, note: '.doc → TXT' }];
      }
      const out = [];
      if (doc.text) out.push({ rel: e.rel, blob: new Blob([doc.text]), preview: doc.text, note: '.doc → TXT' });
      doc.images.forEach((im, i) => out.push({ rel: `${e.rel}_圖${i + 1}.${im.ext}`, blob: new Blob([im.bytes], { type: im.ext === 'png' ? 'image/png' : 'image/jpeg' }), note: '從 .doc 取出圖片', from: e.rel }));
      if (!out.length) throw new Error('裡面沒有可取出的文字或圖片');
      return out;
    } catch (err) {
      return [{ rel: e.rel, blob: e.blob, fail: '.doc 轉檔失敗:' + (err.message || '格式無法辨識') + '。請用 Word 另存成 .docx 或 PDF' }];
    }
  }
  const bare = (p) => p.split('/').pop().replace(/\.[^.]*$/, '').replace(/\.docx?$/i, '').toLowerCase();

  async function analyze(list) {
    const groups = group(list);
    for (const [key, entries] of groups) {
      const opened = [];
      for (const e of entries) {
        if (extOf(e.rel) !== 'doc') { opened.push(e); continue; }
        stage('classify', 0, 1, '轉換 ' + e.rel);
        await new Promise((r) => setTimeout(r, 30)); // 讓畫面先更新
        opened.push(...await openDoc(e));
      }
      groups.set(key, opened);
    }
    const total = [...groups.values()].reduce((a, v) => a + v.length, 0);
    const seen = new Map();
    const baseNames = new Set(Object.values(lib.shas).map((p) => p.split('/')[0] + '/' + p.split('/').pop().toLowerCase()));
    let n = 0;
    plan = [];
    for (const [key, entries] of groups) {
      const [target, how] = matchUnit(key);
      const name = target || cleanName(key) || '未命名';
      const items = [];
      for (const e of entries) {
        stage('classify', n++, total, '比對 ' + e.rel);
        const ext = extOf(e.rel);
        const it = { rel: e.rel, blob: e.blob, ext, status: 'new', why: '', rects: [] };
        const docText = ext === 'doc' && e.preview !== undefined;
        const outExt = AS_TEXT.includes(ext) || docText ? 'txt' : ext;
        if (e.rel.split('/').slice(0, -1).some((p) => /(_files|\.files)$/.test(p))) Object.assign(it, { status: 'skip', why: '網頁附屬檔' });
        else if (e.fail) Object.assign(it, { status: 'skip', why: e.fail });
        else if (!KEEP.includes(outExt)) Object.assign(it, { status: 'skip', why: '不支援的格式 .' + (ext || '?') });
        else if (!e.blob.size) Object.assign(it, { status: 'skip', why: '空檔案' });
        else if (e.blob.size > info.maxFile) Object.assign(it, { status: 'skip', why: '超過 ' + fmt(info.maxFile) });
        else {
          // 文字檔先轉成 UTF-8,才能和題庫裡的版本正確比對
          if (outExt === 'txt' || outExt === 'csv') {
            const utf8 = new Blob([decodeText(await e.blob.arrayBuffer())]);
            it.converted = AS_TEXT.includes(ext) ? '程式碼 → TXT' : (await blobSha(utf8)) !== (await blobSha(e.blob)) ? '編碼 → UTF-8' : '';
            it.blob = utf8;
          }
          it.outExt = outExt;
          if (e.note) it.converted = e.note;
          if (docText) it.preview = e.preview;
          const sha = await blobSha(it.blob);
          if (lib.shas[sha]) Object.assign(it, { status: 'dup', why: '題庫已有:' + lib.shas[sha] });
          else if (seen.has(sha)) Object.assign(it, { status: 'dup', why: '本次重複:' + seen.get(sha) });
          else {
            seen.set(sha, e.rel);
            // 同一份文件以前可能是用別的格式匯入的,內容比對不出來,用檔名提醒
            const twin = (docText || (e.note && ext === 'docx')) && Object.values(lib.shas).find((p) => bare(p) === bare(e.rel));
            if (twin) it.why = '⚠ 題庫可能已有同一份:' + twin;
            else if (target && baseNames.has(target + '/' + e.rel.split('/').pop().toLowerCase())) it.why = '⚠ 題庫有同名但內容不同的檔案(可能是塗黑前的原圖),請先確認';
          }
        }
        items.push(it);
      }
      const category = target ? lib.units[target] : name.startsWith('通用') ? lib.cats[3] : name.startsWith('公司未詳') ? lib.cats[2] : lib.cats[0];
      plan.push({ key, name, category, match: how, items });
    }
    plan.sort((a, b) => a.name.localeCompare(b.name, 'zh-Hant'));
    stage('classify', 1, 1, '分成 ' + plan.length + ' 組,請確認');
  }

  $('start').onclick = async () => {
    try {
      busy = true; notes = []; show('pick', false);
      await analyze(await expand(files));
      if (!plan.length) throw new Error('沒有找到可以匯入的檔案');
      review();
    } catch (e) { fail(e.message); }
  };

  function review() {
    show('review');
    const dl = $('unitlist'); dl.textContent = ''; Object.keys(lib.units).sort().forEach((u) => { const o = el('option'); o.value = u; dl.append(o); });
    const all = plan.flatMap((g) => g.items), count = (a, s) => a.filter((f) => f.status === s).length;
    const sum = $('sum'); sum.textContent = '';
    sum.append(el('span', 'tag t-new', '可新增 ' + count(all, 'new')), ' ', el('span', 'tag t-dup', '重複略過 ' + count(all, 'dup')), ' ', el('span', 'tag t-skip', '不支援 ' + count(all, 'skip')));
    notes.forEach((m) => sum.append(el('div', 't-skip', m)));
    const box = $('groups'); box.textContent = '';
    plan.forEach((g, i) => {
      const d = el('div', 'grp'); d.style.animationDelay = Math.min(i * 60, 600) + 'ms';
      const top = el('div', 'top');
      const ck = el('input'); ck.type = 'checkbox'; ck.disabled = !count(g.items, 'new'); ck.checked = !ck.disabled; ck.setAttribute('aria-label', '匯入 ' + g.name);
      const name = el('input'); name.type = 'text'; name.value = g.name; name.setAttribute('list', 'unitlist'); name.setAttribute('aria-label', '公司_職稱');
      const cat = el('select'); cat.setAttribute('aria-label', '分類'); lib.cats.forEach((x) => { const o = el('option', '', x); o.value = x; cat.append(o); }); cat.value = g.category;
      const how = el('span', 'tag');
      const upd = () => {
        g.include = ck.checked; g.name = name.value.trim();
        const m = Object.prototype.hasOwnProperty.call(lib.units, g.name);
        if (m) cat.value = lib.units[g.name];
        g.category = cat.value; cat.disabled = m;
        how.textContent = m ? '併入現有' + (g.match ? '(' + g.match + ')' : '') : '新建'; how.className = 'tag ' + (m ? 't-merge' : 't-new');
        d.classList.toggle('off', !ck.checked); gate();
      };
      name.oninput = () => { g.match = ''; upd(); }; ck.onchange = cat.onchange = upd;
      top.append(ck, name, cat, how, el('span', 'tag t-new', '新 ' + count(g.items, 'new')));
      if (count(g.items, 'dup')) top.append(el('span', 'tag t-dup', '重複 ' + count(g.items, 'dup')));
      if (count(g.items, 'skip')) top.append(el('span', 'tag t-skip', '略過 ' + count(g.items, 'skip')));
      const det = el('details'); det.open = plan.length <= 3;
      det.append(el('summary', '', `來源:${g.key}(${g.items.length} 個檔案)`));
      const ul = el('ul');
      g.items.forEach((f) => {
        const li = el('li');
        li.append(el('span', 't-' + f.status, { new: '＋ ', dup: '＝ ', skip: '✕ ' }[f.status]), f.rel + (f.converted ? '(' + f.converted + ')' : '') + (f.why ? ' — ' + f.why : ''));
        if (f.status === 'new' && ['jpg', 'jpeg', 'png', 'webp'].includes(f.ext)) {
          const b = el('button', '', '🖍 塗黑'); b.type = 'button';
          b.onclick = () => edit(f, () => (b.textContent = f.rects.length ? '🖍 已遮 ' + f.rects.length + ' 處' : '🖍 塗黑'));
          li.append(b);
        }
        if (f.status === 'new' && f.preview !== undefined) {
          // 轉出的文字可以先檢查,看到姓名等個資直接刪掉再上傳
          const box = el('details', 'conv'), area = el('textarea');
          area.value = f.preview; area.setAttribute('aria-label', f.rel + ' 轉出的文字');
          area.oninput = () => { f.preview = area.value; f.blob = new Blob([area.value.trim() || '(空白)']); };
          box.append(el('summary', '', '👁 檢查/修改轉出的文字(排版、表格線和部分自動編號不會保留)'), area);
          li.append(box);
        }
        ul.append(li);
      });
      det.append(ul); d.append(top, det); box.append(d); upd();
    });
    $('review').scrollIntoView({ behavior: 'smooth' });
  }
  function gate() {
    const any = plan.some((g) => g.include);
    const b = $('confirm');
    b.disabled = !(info && info.enabled && any && $('privacy').checked);
    b.title = !info.enabled ? '網站尚未啟用寫入功能' : !any ? '沒有可新增的項目' : !$('privacy').checked ? '請先勾選個資確認' : '';
    $('why').textContent = b.title ? '⚠ 按鈕還不能按:' + b.title : '';
  }
  $('privacy').onchange = gate;
  const reload = () => { busy = false; location.reload(); };
  $('cancel').onclick = $('restart').onclick = $('again').onclick = reload;

  /* ---------- 圖片塗黑 ---------- */
  async function edit(item, after) {
    const bmp = await createImageBitmap(item.blob, { imageOrientation: 'from-image' });
    const cv = $('cv'), g = cv.getContext('2d');
    cv.width = bmp.width; cv.height = bmp.height;
    const rects = item.rects.map((r) => r.slice());
    let drag = null;
    const paint = () => { g.drawImage(bmp, 0, 0); g.fillStyle = '#000'; rects.concat(drag ? [drag] : []).forEach((r) => g.fillRect(...r)); };
    const pos = (e) => { const b = cv.getBoundingClientRect(); return [(e.clientX - b.left) * cv.width / b.width, (e.clientY - b.top) * cv.height / b.height]; };
    let from = null;
    cv.onpointerdown = (e) => { cv.setPointerCapture(e.pointerId); from = pos(e); };
    cv.onpointermove = (e) => { if (!from) return; const p = pos(e); drag = [Math.min(from[0], p[0]), Math.min(from[1], p[1]), Math.abs(p[0] - from[0]), Math.abs(p[1] - from[1])]; paint(); };
    cv.onpointerup = () => { if (drag && drag[2] > 3 && drag[3] > 3) rects.push(drag); drag = from = null; paint(); };
    $('eundo').onclick = () => { rects.pop(); paint(); };
    const close = () => { $('editor').style.display = 'none'; bmp.close(); };
    $('ecancel').onclick = close;
    $('esave').onclick = () => { item.rects = rects; close(); after(); };
    $('editor').style.display = 'flex'; paint();
  }
  async function burn(item) {
    const bmp = await createImageBitmap(item.blob, { imageOrientation: 'from-image' });
    const cv = document.createElement('canvas'); cv.width = bmp.width; cv.height = bmp.height;
    const g = cv.getContext('2d'); g.drawImage(bmp, 0, 0); g.fillStyle = '#000'; item.rects.forEach((r) => g.fillRect(...r)); bmp.close();
    const png = item.outExt === 'png';
    const out = await new Promise((res) => cv.toBlob(res, png ? 'image/png' : 'image/jpeg', 0.9));
    if (!out) throw new Error('塗黑失敗:' + item.rel);
    if (!png) item.outExt = 'jpg';
    return out;
  }

  /* ---------- OCR / 抽字 ---------- */
  function script(src) {
    return new Promise((res, rej) => { const s = el('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('元件下載失敗,請確認網路')); document.head.append(s); });
  }
  let worker = null, ocrTick = null;
  async function recognize(image) {
    if (!worker) {
      if (!window.Tesseract) await script('https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js');
      $('msg').textContent = '第一次使用,下載中文辨識模型中…';
      worker = await Tesseract.createWorker(['chi_tra', 'eng'], 1, { logger: (m) => { if (m.status === 'recognizing text' && ocrTick) ocrTick(m.progress); } });
    }
    const r = await worker.recognize(image);
    // 去掉中文字之間多餘的空白,搜尋才比對得到
    return r.data.text.replace(/([　-鿿＀-￯])[ \t]+(?=[　-鿿＀-￯])/g, '$1');
  }
  async function pdfText(blob) {
    if (!window.pdfjsLib) {
      await script('https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.min.js');
      pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js';
    }
    const doc = await pdfjsLib.getDocument({ data: await blob.arrayBuffer(), isEvalSupported: false, cMapUrl: 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/cmaps/', cMapPacked: true }).promise;
    const out = [];
    for (let p = 1; p <= Math.min(doc.numPages, 30); p++) {
      const page = await doc.getPage(p);
      let text = (await page.getTextContent()).items.map((i) => i.str + (i.hasEOL ? '\n' : '')).join('');
      if (text.replace(/\s/g, '').length < 20) { // 掃描頁:畫成圖片再辨識
        const vp = page.getViewport({ scale: 2 });
        const cv = document.createElement('canvas'); cv.width = vp.width; cv.height = vp.height;
        await page.render({ canvasContext: cv.getContext('2d'), viewport: vp }).promise;
        text = await recognize(cv);
      }
      out.push(text);
    }
    await doc.destroy();
    return out.join('\n');
  }
  async function officeText(blob, pattern) {
    const zip = await JSZip.loadAsync(blob);
    const parts = [];
    for (const n of Object.keys(zip.files).filter((x) => pattern.test(x)).sort()) {
      const xml = (await zip.files[n].async('string')).replace(/<\/(w:p|a:p|si|row)>/g, '\n').replace(/<[^>]+>/g, '');
      parts.push(new DOMParser().parseFromString('<!doctype html><body>' + xml.replace(/</g, '&lt;'), 'text/html').body.textContent);
    }
    return parts.join('\n');
  }
  async function textOf(it) {
    const e = it.outExt;
    if (IMG.includes(e)) return recognize(it.blob);
    if (e === 'pdf') return pdfText(it.blob);
    if (e === 'txt' || e === 'csv') return it.blob.size < 1000000 ? it.blob.text() : '';
    if (e === 'docx') return officeText(it.blob, /^word\/document\.xml$/);
    if (e === 'pptx') return officeText(it.blob, /^ppt\/slides\/slide\d+\.xml$/);
    if (e === 'xlsx') return officeText(it.blob, /^xl\/sharedStrings\.xml$/);
    return '';
  }

  /* ---------- 統計 ---------- */
  const TILES = [['added', '新增檔案', 'ok'], ['rag_files', '已加入 RAG 的檔案', 'pur'], ['rag_chunks', '新增 RAG 段落', 'pur'], ['kb_after', '知識庫總段落', ''], ['units_new', '新增公司卡片', 'ok'], ['units_updated', '更新公司卡片', ''], ['converted', '自動轉檔', ''], ['redacted', '塗黑圖片', ''], ['dup', '重複略過', 'warn'], ['skip', '不支援略過', 'warn'], ['no_text', '無可辨識文字', 'warn']];
  const shown = {};
  function tiles(s) {
    show('result');
    if (!$('stats').children.length) TILES.forEach(([k, label, c], i) => { const t = el('div', 'stat ' + c); t.style.animationDelay = i * 50 + 'ms'; const n = el('strong', '', '0'); n.id = 'n-' + k; t.append(n, el('span', '', label)); $('stats').append(t); });
    TILES.forEach(([k]) => countTo(k, s[k] || 0));
  }
  function countTo(k, to) {
    if (shown[k] === to) return;
    const from = shown[k] || 0, n = $('n-' + k), t0 = performance.now(); shown[k] = to;
    const step = (t) => { if (shown[k] !== to) return; const p = Math.min(1, (t - t0) / 600); n.textContent = Math.round(from + (to - from) * (1 - Math.pow(1 - p, 3))); if (p < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step); setTimeout(() => { if (shown[k] === to) n.textContent = to; }, 700);
  }
  function party() {
    for (let i = 0; i < 70; i++) { const c = el('i'); c.style.left = Math.random() * 100 + 'vw'; c.style.background = ['#38bdf8', '#a78bfa', '#34d399', '#fbbf24', '#f87171'][i % 5]; c.style.animationDuration = 1.6 + Math.random() * 1.8 + 's'; c.style.animationDelay = Math.random() * 0.6 + 's'; $('confetti').append(c); setTimeout(() => c.remove(), 4200); }
  }

  /* ---------- 執行上傳 ---------- */
  async function putBlob(blob, ext) {
    for (let i = 0; ; i++) {
      try { return await api('blob?ext=.' + ext, { method: 'PUT', body: blob }); }
      catch (e) {
        if (i >= 2 || [400, 403, 413].includes(e.status)) throw e;
        await new Promise((r) => setTimeout(r, 1500 * (i + 1)));
      }
    }
  }
  $('confirm').onclick = async () => {
    const chosen = plan.filter((g) => g.include);
    if (chosen.some((g) => !cleanName(g.name))) { alert('資料夾名稱不可空白'); return; }
    const todo = chosen.flatMap((g) => g.items.filter((i) => i.status === 'new').map((it) => ({ g, it })));
    if (todo.length > 300) { alert('一次最多上傳 300 個檔案,請取消部分勾選'); return; }
    const all = chosen.flatMap((g) => g.items);
    const s = { dup: all.filter((i) => i.status === 'dup').length, skip: all.filter((i) => i.status === 'skip').length, converted: 0, redacted: 0, no_text: 0, added: 0, rag_files: 0, rag_chunks: 0, units_new: 0, units_updated: 0, kb_after: 0 };
    try {
      show('review', false); $('rtitle').textContent = '③ 即時統計'; tiles(s);
      $('flow').scrollIntoView({ behavior: 'smooth', block: 'center' });
      for (let i = 0; i < todo.length; i++) {
        const { it } = todo[i];
        stage('convert', i, todo.length, '處理 ' + it.rel);
        if (it.converted) { s.converted++; log(it.converted + ':' + it.rel); }
        if (it.rects.length) { it.blob = await burn(it); it.rects = []; s.redacted++; log('已塗黑:' + it.rel); }
        tiles(s);
      }
      stage('convert', 1, 1);
      // 先塗黑再辨識,被遮住的字不會進知識庫
      for (let i = 0; i < todo.length; i++) {
        const { it } = todo[i];
        stage('ocr', i, todo.length, '辨識 ' + it.rel);
        ocrTick = (p) => stage('ocr', i + p * 0.99, todo.length, null, (i + 1) + ' / ' + todo.length);
        try { it.text = (await textOf(it)).replace(/[\u2E80-\u2FDF\uF900-\uFAFF]/g, (c) => c.normalize('NFKC')).trim(); }
        catch (e) { it.text = ''; log('抽字失敗 ' + it.rel + ':' + e.message); }
        ocrTick = null;
        if (it.text.length < 25) { s.no_text++; tiles(s); }
      }
      if (worker) { await worker.terminate(); worker = null; }
      stage('ocr', 1, 1, '文字辨識完成');
      const payload = [];
      for (let i = 0; i < todo.length; i++) {
        const { g, it } = todo[i];
        stage('upload', i, todo.length, '上傳 ' + it.rel);
        const r = await putBlob(it.blob, it.outExt);
        // 保留公司資料夾裡原本的目錄結構(舊的「題目pictures」那層不保留)
        const parts = it.rel.split('/').filter((p) => p !== PICS);
        let stem = parts.pop().replace(/\.[^.]*$/, '');
        if (AS_TEXT.includes(it.ext) || it.preview !== undefined) stem += '.' + it.ext;
        payload.push({ sha: r.sha, ticket: r.ticket, ext: '.' + it.outExt, unit: g.name, category: g.category, dir: parts.join('/'), stem, text: (it.text || '').slice(0, 100000) });
      }
      stage('upload', 1, 1, '檔案上傳完成');
      stage('rag', 0, 1, '切段落、更新知識庫與首頁…');
      const out = await api('commit', { method: 'POST', body: JSON.stringify({ items: payload }) });
      Object.assign(s, out.stats, { dup: s.dup + out.stats.dup });
      stage('rag', 1, 1); tiles(s);
      $('rnote').textContent = `知識庫:${out.stats.kb_before} → ${out.stats.kb_after} 段。圖片 ${out.stats.images} 個、文件 ${out.stats.docs} 個。` + (out.commit ? `版本 ${out.commit.slice(0, 7)}。` : '沒有新檔案(題庫裡都有了)。');
      busy = false;
      const online = out.commit ? await waitDeploy(out.commit) : (stage('deploy', 1, 1), true);
      $('rtitle').textContent = '③ 本次成果';
      show('after');
      if (online) { $('msg').textContent = '全部完成 🎉'; party(); }
    } catch (e) { ocrTick = null; fail(e.message + '(題庫沒有被改到一半:只有最後一步成功才會寫入)'); }
  };
  async function waitDeploy(commit) {
    const t0 = Date.now(), expect = 150000;
    if (!info.commit) { stage('deploy', 1, 1, '已寫入 GitHub', '已寫入'); return true; }
    while (Date.now() - t0 < 600000) {
      const sec = Math.round((Date.now() - t0) / 1000);
      stage('deploy', Math.min(0.95, (Date.now() - t0) / expect) * 100, 100, '網站重新部署中(約 2~3 分鐘,已等 ' + sec + ' 秒)', sec + ' 秒');
      await new Promise((r) => setTimeout(r, 6000));
      try { const n = await api('info'); if (n.commit === commit) { stage('deploy', 1, 1); return true; } } catch (e) { /* 部署切換中,繼續等 */ }
    }
    $('msg').textContent = '檔案已寫入,但還沒偵測到新版上線,請稍後重新整理首頁';
    return false;
  }

  init();
})();
