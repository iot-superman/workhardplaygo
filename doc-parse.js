/* 舊版 Word(.doc)解析:在瀏覽器裡取出文字和內嵌圖片,檔案不用傳到任何轉檔服務。
   依據 Microsoft 公開規格 [MS-CFB](複合檔)與 [MS-DOC](piece table) */
(function (root) {
  'use strict';
  const END = 0xfffffffa; // 大於等於這個值的磁區編號是特殊標記(鏈結結束、空白等)
  const MIN_IMAGE = 3 * 1024; // 太小的多半是項目符號、框線之類的裝飾
  const MAX_IMAGES = 60;
  const fail = (m) => { throw new Error(m); };
  const view = (b) => new DataView(b.buffer, b.byteOffset, b.byteLength);
  const join = (parts, size) => {
    const out = new Uint8Array(parts.reduce((a, p) => a + p.length, 0));
    let at = 0;
    for (const p of parts) { out.set(p, at); at += p.length; }
    return size === undefined ? out : out.subarray(0, size);
  };

  /* ---------- 複合檔:回傳根目錄下的資料流 ---------- */
  function container(bytes) {
    const d = view(bytes);
    const u32 = (o) => d.getUint32(o, true);
    const size = 1 << d.getUint16(30, true), mini = 1 << d.getUint16(32, true);
    if (size !== 512 && size !== 4096) fail('檔案結構損毀');
    const count = Math.ceil(bytes.length / size);
    const sector = (n) => { const a = (n + 1) * size; if (a >= bytes.length) fail('檔案結構損毀(可能不完整)'); return bytes.subarray(a, a + size); };

    const fatSectors = [];
    for (let i = 0; i < 109; i++) { const s = u32(76 + i * 4); if (s < END) fatSectors.push(s); }
    for (let s = u32(68), n = 0; s < END && n <= count; n++) {
      const v = view(sector(s));
      for (let i = 0; i < size / 4 - 1; i++) { const x = v.getUint32(i * 4, true); if (x < END) fatSectors.push(x); }
      s = v.getUint32(size - 4, true);
    }
    const table = (list) => {
      const out = [];
      for (const s of list) { const v = view(sector(s)); for (let i = 0; i < size / 4; i++) out.push(v.getUint32(i * 4, true)); }
      return out;
    };
    const fat = table(fatSectors.slice(0, count));
    const chain = (start, next, limit) => {
      const out = [];
      for (let s = start; s < END; s = next[s]) { if (out.length > limit || next[s] === undefined) fail('檔案結構損毀'); out.push(s); }
      return out;
    };
    const read = (start, len) => join(chain(start, fat, count).map(sector), len);

    const dir = read(u32(48));
    const dv = view(dir);
    const entry = (i) => {
      const o = i * 128;
      if (o + 128 > dir.length) fail('檔案結構損毀');
      const len = Math.max(0, Math.min(64, dv.getUint16(o + 64, true)) - 2);
      return {
        name: new TextDecoder('utf-16le').decode(dir.subarray(o, o + len)), type: dir[o + 66],
        left: dv.getUint32(o + 68, true), right: dv.getUint32(o + 72, true), child: dv.getUint32(o + 76, true),
        start: dv.getUint32(o + 116, true), size: dv.getUint32(o + 120, true),
      };
    };
    const rootEntry = entry(0);
    // 只走根目錄這一層:內嵌物件裡也可能有同名的資料流
    const found = new Map(), seen = new Set(), todo = [rootEntry.child];
    while (todo.length) {
      const i = todo.pop();
      if (i >= dir.length / 128 || seen.has(i)) continue;
      seen.add(i);
      const e = entry(i);
      if (e.type === 2) found.set(e.name, e);
      todo.push(e.left, e.right);
    }

    let miniFat = null, miniData = null;
    return function stream(name) {
      const e = found.get(name);
      if (!e) return null;
      if (e.size > bytes.length) fail('檔案結構損毀');
      if (e.size >= u32(56)) return read(e.start, e.size);
      if (!miniFat) { miniFat = table(chain(u32(60), fat, count)); miniData = read(rootEntry.start, rootEntry.size); }
      return join(chain(e.start, miniFat, miniData.length / mini).map((s) => miniData.subarray(s * mini, (s + 1) * mini)), e.size);
    };
  }

  /* ---------- 文字 ---------- */
  function clean(raw) {
    // 功能變數(超連結、頁碼…):丟掉指令,只留畫面上看到的結果
    let out = '';
    const fields = []; // true = 目前還在指令區
    for (const ch of raw) {
      const c = ch.charCodeAt(0);
      if (c === 0x13) fields.push(true);
      else if (c === 0x14) { if (fields.length) fields[fields.length - 1] = false; }
      else if (c === 0x15) fields.pop();
      else if (!fields.includes(true)) out += ch;
    }
    return out
      .replace(/\x07\x07/g, '\n') // 表格:列尾
      .replace(/\x07/g, '\t') // 表格:儲存格
      .replace(/[\r\x0b\x0c\x0e]/g, '\n')
      .replace(/\x1e/g, '-')
      .replace(/\xa0/g, ' ')
      .replace(/[\x00-\x08\x0f-\x1f\x7f￼-￿]/g, '')
      .replace(/[-]/g, '•') // Symbol / Wingdings 字型的項目符號
      .replace(/[ \t]+$/gm, '')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }
  function textOf(stream) {
    const main = stream('WordDocument');
    if (!main || main.length < 430) fail('裡面沒有 Word 文件內容(可能是別種 Office 檔改了副檔名)');
    const d = view(main);
    if (d.getUint16(0, true) !== 0xa5ec) fail('不是可辨識的 Word 文件');
    const flags = d.getUint16(10, true);
    if (flags & 0x0100) fail('檔案有密碼保護,請先解除密碼');
    if (d.getUint16(2, true) < 0xc1) fail('版本太舊(Word 95 以前),請用 Word 另存成 .docx');
    const tbl = stream(flags & 0x0200 ? '1Table' : '0Table');
    const at = d.getUint32(0x1a2, true), len = d.getUint32(0x1a6, true);
    if (!tbl || !len || at + len > tbl.length) fail('找不到文字索引,檔案可能損毀');
    const clx = tbl.subarray(at, at + len), c = view(clx);
    let p = 0;
    while (p + 3 <= clx.length && clx[p] === 1) p += 3 + c.getUint16(p + 1, true);
    if (clx[p] !== 2) fail('找不到文字索引,檔案可能損毀');
    const n = (c.getUint32(p + 1, true) - 4) / 12;
    const base = p + 5;
    if (!Number.isInteger(n) || base + n * 12 + 4 > clx.length) fail('文字索引損毀');

    // 文字依序是:本文、註腳、頁首頁尾、(保留)、註解、章節附註、文字方塊
    // 頁首頁尾和註解常帶有姓名,不取
    const ccp = (i) => d.getUint32(64 + i * 4, true);
    let start = 0;
    const keep = [3, 4, 5, 6, 7, 8, 9].map((i) => { const r = { a: start, b: start + ccp(i), use: [3, 4, 8, 9].includes(i) }; start = r.b; return r; }).filter((r) => r.use && r.b > r.a);

    const wide = new TextDecoder('utf-16le'), narrow = new TextDecoder('windows-1252');
    const out = keep.map(() => '');
    for (let i = 0; i < n; i++) {
      const from = c.getUint32(base + i * 4, true), to = c.getUint32(base + (i + 1) * 4, true);
      const raw = c.getUint32(base + (n + 1) * 4 + i * 8 + 2, true);
      const packed = !!(raw & 0x40000000), unit = packed ? 1 : 2;
      const off = packed ? (raw & 0x3fffffff) / 2 : raw & 0x3fffffff;
      keep.forEach((r, k) => {
        const a = Math.max(from, r.a), b = Math.min(to, r.b);
        if (b <= a) return;
        const s = off + (a - from) * unit, e = off + (b - from) * unit;
        if (e > main.length) fail('文字索引超出檔案範圍');
        out[k] += (packed ? narrow : wide).decode(main.subarray(s, e));
      });
    }
    return out.map(clean).filter(Boolean).join('\n\n');
  }

  /* ---------- 內嵌圖片(PNG / JPEG) ---------- */
  function pngEnd(b, i) {
    const d = view(b);
    for (let p = i + 8; p + 12 <= b.length;) {
      const len = d.getUint32(p), type = String.fromCharCode(b[p + 4], b[p + 5], b[p + 6], b[p + 7]);
      p += 12 + len;
      if (type === 'IEND') return p <= b.length ? p : -1;
    }
    return -1;
  }
  function jpegEnd(b, i) {
    let p = i + 2, scan = false;
    while (p + 1 < b.length) {
      if (b[p] !== 0xff) { if (!scan) return -1; p++; continue; }
      const m = b[p + 1];
      if (m === 0xd9) return scan ? p + 2 : -1;
      if (m === 0xff) { p++; continue; }
      if (m === 0x00 || m === 0x01 || (m >= 0xd0 && m <= 0xd7)) { p += 2; continue; }
      if (p + 3 >= b.length) return -1;
      const len = (b[p + 2] << 8) | b[p + 3];
      if (len < 2) return -1;
      if (m === 0xda) scan = true;
      p += 2 + len;
    }
    return -1;
  }
  function imagesOf(stream) {
    const out = [], seen = new Set();
    for (const name of ['Data', 'WordDocument', '1Table', '0Table']) {
      const b = stream(name);
      if (!b) continue;
      for (let i = 0; i + 8 < b.length && out.length < MAX_IMAGES; i++) {
        let ext = '', end = -1;
        if (b[i] === 0x89 && b[i + 1] === 0x50 && b[i + 2] === 0x4e && b[i + 3] === 0x47 && b[i + 4] === 0x0d) { ext = 'png'; end = pngEnd(b, i); }
        else if (b[i] === 0xff && b[i + 1] === 0xd8 && b[i + 2] === 0xff) { ext = 'jpg'; end = jpegEnd(b, i); }
        if (end < 0) continue;
        const bytes = b.slice(i, end);
        i = end - 1;
        if (bytes.length < MIN_IMAGE) continue;
        let h = 2166136261;
        for (let k = 0; k < bytes.length; k++) h = Math.imul(h ^ bytes[k], 16777619);
        const key = bytes.length + ':' + (h >>> 0);
        if (!seen.has(key)) { seen.add(key); out.push({ ext, bytes }); }
      }
    }
    return out;
  }

  /* 回傳 { kind: 'doc', text, images } 或 { kind: 'docx' }(其實是新版格式)或 { kind: 'text', raw }(其實是純文字/網頁) */
  function parse(input) {
    const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
    if (bytes[0] === 0x50 && bytes[1] === 0x4b) return { kind: 'docx' };
    const head = String.fromCharCode.apply(null, bytes.subarray(0, 8));
    if (head.startsWith('{\\rtf')) fail('這是 RTF 格式,請用 Word 另存成 .docx');
    if (!(bytes[0] === 0xd0 && bytes[1] === 0xcf && bytes[2] === 0x11 && bytes[3] === 0xe0)) {
      if (bytes.subarray(0, 4096).includes(0)) fail('不是可辨識的 Word 文件');
      return { kind: 'text', raw: bytes };
    }
    if (bytes.length < 1536) fail('檔案不完整');
    const stream = container(bytes);
    const text = textOf(stream);
    return { kind: 'doc', text, images: imagesOf(stream) };
  }

  const api = { parse };
  if (typeof module === 'object' && module.exports) module.exports = api; else root.kgDoc = api;
})(this);
