/* 預覽視窗的「✨ 參考答案」:AI 逐題給簡答與詳答。回覆一律經 owl-md.js 安全轉成排版內容 */
(function () {
  'use strict';
  if (location.protocol === 'file:') return;
  const modal = document.getElementById('pvm');
  const open = document.getElementById('pvo');
  const title = document.getElementById('pvt');
  if (!modal || !open || !title || !window.owlMdNode) return;
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const SUPPORT = ['jpg', 'jpeg', 'png', 'gif', 'webp', 'pdf', 'txt', 'csv', 'docx', 'pptx', 'xlsx'];
  const IMG = ['jpg', 'jpeg', 'png', 'gif', 'webp'];

  const css = el('style');
  css.textContent = `
  #ansBtn{background:linear-gradient(90deg,#f59e0b,#ea580c);border:0;color:#fff;font-weight:600;white-space:nowrap}
  #ansBtn[aria-pressed=true]{box-shadow:0 0 0 3px rgba(245,158,11,.45)}
  #ans{position:absolute;top:var(--ans-top,49px);right:0;bottom:0;width:var(--ans-w);background:#fbf9f5;border-left:2px solid #c9a46a;z-index:8;display:none;flex-direction:column;border-radius:0 0 var(--bs-border-radius-lg,.5rem) 0}
  #pvm.ans-open #ans{display:flex}
  #pvm .modal-content{--ans-w:min(48%,620px)}
  #pvm.ans-open #pvb{margin-right:var(--ans-w)}
  #pvm.ans-open #pvn{right:var(--ans-w)!important}
  @media (max-width:820px){#pvm .modal-content{--ans-w:100%}#pvm.ans-open #pvb{margin-right:0}#pvm.ans-open #pvn,#pvm.ans-open #pvp{display:none}}
  #ansHead{display:flex;gap:6px;align-items:center;flex-wrap:wrap;padding:8px 10px;border-bottom:1px solid #e6dccb;background:#fff}
  #ansBody{flex:1;overflow:auto;padding:12px;min-height:0}
  #ansBody .om{max-width:none;margin:0;padding:0;border:0;background:none;white-space:normal;font-size:14.5px}
  .qa{background:#fff;border:1px solid #e6dccb;border-radius:10px;padding:10px 12px;margin-bottom:10px;animation:qaIn .35s ease both}
  .qa h6{color:#5b3a1e;font-weight:700;margin:0 0 6px}
  .qa-q{background:#f6f1e7;border-left:4px solid #c9a46a;border-radius:0 8px 8px 0;padding:7px 10px;margin-bottom:8px}
  .qa-q-tag{display:inline-block;font-size:12px;font-weight:700;color:#6b4e1e;border:1px solid #c9a46a;border-radius:99px;padding:0 9px;margin-bottom:3px}
  .qa details{margin-top:8px;border-top:1px dashed #d9cfbf;padding-top:6px}
  .qa summary{cursor:pointer;color:#9a5b13;font-weight:600;user-select:none}
  @keyframes qaIn{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
  #pvm .modal-header .btn{white-space:nowrap}
  @media (max-width:600px){#pvm .modal-header{flex-wrap:wrap;row-gap:6px}#pvm #pvt{flex:1 1 60%;min-width:0}}
  .ans-wait{text-align:center;padding:36px 10px;color:#6b5b45}
  .ans-wait span{font-size:42px;display:inline-block;animation:think 1.1s ease-in-out infinite}
  @keyframes think{50%{transform:translateY(-8px) rotate(-10deg)}}
  .ans-note{font-size:12.5px;border-radius:8px;padding:7px 10px;margin-bottom:10px;background:#fff7e0;border:1px solid #f0d58a;color:#6b4e00}`;
  document.head.append(css);

  const btn = el('button', 'btn btn-sm me-2', '✨ 參考答案');
  btn.type = 'button'; btn.id = 'ansBtn'; btn.setAttribute('aria-pressed', 'false');
  open.before(btn);

  const panel = el('section'); panel.id = 'ans'; panel.setAttribute('aria-label', '參考答案');
  const head = el('div'); head.id = 'ansHead';
  const mk = (text, cls) => { const b = el('button', 'btn btn-sm ' + (cls || 'btn-outline-secondary'), text); b.type = 'button'; return b; };
  const expand = mk('展開全部詳答'), redo = mk('↻ 重新解答'), copy = mk('複製'), shut = mk('✕');
  shut.setAttribute('aria-label', '關閉參考答案'); shut.classList.add('ms-auto');
  head.append(el('b', '', '✨ 參考答案'), expand, redo, copy, shut);
  const body = el('div'); body.id = 'ansBody'; body.setAttribute('aria-live', 'polite');
  panel.append(head, body);
  modal.querySelector('.modal-content').append(panel);

  // 標題列高度會隨視窗寬度換行而改變,面板要跟著往下
  const header = modal.querySelector('.modal-header');
  if (window.ResizeObserver) new ResizeObserver(() => modal.querySelector('.modal-content').style.setProperty('--ans-top', header.offsetHeight + 'px')).observe(header);

  let file = '', run = 0, texts = [];
  const current = () => { const h = open.getAttribute('href'); return h ? decodeURIComponent(h).normalize('NFC') : ''; };
  const ext = (p) => p.split('.').pop().toLowerCase();
  const KEY = (p) => 'ans1:' + p;
  // 同資料夾有好幾張圖片 = 可能是多頁考卷。舊版解答沒有考慮跨頁,這種檔案的舊答案不再沿用
  const multiPage = (p) => {
    if (!IMG.includes(ext(p))) return false;
    const dir = p.slice(0, p.lastIndexOf('/') + 1);
    return [...document.querySelectorAll('main a.pv')].filter((a) => { const u = decodeURIComponent(a.getAttribute('href')).normalize('NFC'); return u.startsWith(dir) && !u.slice(dir.length).includes('/') && IMG.includes(ext(u)); }).length > 1;
  };
  // 考卷用「Q5.」編號,存下的解答卻出現這一頁沒有的題號(早期把 Q5 認成 95),這種舊答案不沿用
  const wrongNumbers = (p, list) => {
    const text = (window.KB || []).filter((c) => String(c.s).normalize('NFC') === p).map((c) => c.t).join('\n');
    const printed = new Set([...text.matchAll(/[)）][ \t]*Q[ \t]?(\d{1,2})[ \t]*[.．]/g)].map((m) => Number(m[1])));
    return printed.size > 0 && list.some((r) => [...String(r.answer).matchAll(/^#{2,4}[^\n]*?第\s*(\d{1,3})\s*題/gm)].some((m) => !printed.has(Number(m[1]))));
  };
  const load = (p) => {
    try {
      const list = JSON.parse(localStorage.getItem(KEY(p))) || [];
      return (multiPage(p) && list.some((r) => !(r.v >= 2))) || wrongNumbers(p, list) ? [] : list;
    } catch (e) { return []; }
  };
  const save = (p, list) => { try { localStorage.setItem(KEY(p), JSON.stringify(list)); } catch (e) { /* 容量滿就不存 */ } };

  const rich = (md) => { const w = el('div', 'om'); w.append(window.owlMdNode(md)); return w; };
  // 把回覆依「### 題目」切成卡片,詳答預設收合
  function cards(answer, mode) {
    const box = document.createDocumentFragment();
    const blocks = answer.split(/^(?=#{2,4}\s)/m).filter((b) => b.trim());
    for (const block of blocks) {
      const card = el('div', 'qa');
      const m = block.match(/^#{2,4}\s+(.*)\n?([\s\S]*)$/);
      if (!m) { card.append(rich(block)); box.append(card); continue; }
      card.append(el('h6', '', m[1].replace(/\*\*|`/g, '')));
      card.kgRaw = m[2].trim(); // 追問時帶給 AI
      const parts = window.kgFix ? window.kgFix.splitQA(m[2]) : { brief: m[2].trim(), detail: '' };
      if (parts.question) {
        const asked = el('div', 'qa-q');
        asked.append(el('span', 'qa-q-tag', mode === 'vision' ? '題目' : IMG.includes(ext(file)) ? '題目(依圖片辨識文字整理,可能有錯字,請以原圖為準)' : '題目(依檔案抽出的文字整理,請以原檔為準)'), rich(parts.question));
        card.append(asked);
      }
      card.append(rich(parts.brief));
      if (parts.detail) { const d = el('details'); d.append(el('summary', '', '📖 看詳答'), rich(parts.detail)); card.append(d); }
      if (window.kgFix) window.kgFix.decorate(card, file, m[1]);
      box.append(card);
    }
    return box;
  }

  function draw(list) {
    body.textContent = ''; texts = [];
    const first = list[0];
    const warn = el('div', 'ans-note', '⚠ 答案由 AI 產生,可能有錯,重要題目請自行查證。' + (first ? (first.mode === 'vision' ? '(直接看圖解題' : '(依抽取/OCR 的文字解題') + ',模型 ' + first.model + ')' : ''));
    body.append(warn);
    if (list.some((r) => !(r.v >= 3))) body.append(el('div', 'ans-note', '這是先前存下的解答,沒有列出題目原文。按上方「↻ 重新解答」可更新(會使用 AI 額度)。'));
    list.forEach((r, i) => {
      if (r.parts > 1) body.append(el('div', 'small text-muted mb-2', `— 第 ${i + 1} / ${r.parts} 部分 —`));
      if (r.note) body.append(el('div', 'ans-note', r.note));
      body.append(cards(r.answer, r.mode)); texts.push(r.answer);
      if (r.truncated) body.append(el('div', 'ans-note', '這部分的回答太長被截斷,最後一題可能不完整。'));
    });
    const last = list[list.length - 1];
    if (last && list.length < last.parts) {
      const more = mk(`⬇ 繼續解下一部分(${list.length + 1}/${last.parts})`, 'btn-warning w-100');
      more.onclick = () => solve(false);
      body.append(more);
    }
    expand.disabled = !body.querySelector('details'); redo.disabled = copy.disabled = !list.length;
  }

  async function shrink(url) {
    const r = await fetch(url);
    if (!r.ok) throw new Error('讀不到圖片');
    const bmp = await createImageBitmap(await r.blob(), { imageOrientation: 'from-image' });
    let side = 1800, q = 0.85, data = '';
    for (let i = 0; i < 4; i++) {
      const k = Math.min(1, side / Math.max(bmp.width, bmp.height));
      const cv = el('canvas'); cv.width = Math.round(bmp.width * k); cv.height = Math.round(bmp.height * k);
      const deg = window.kgRotation ? window.kgRotation(url) : 0, w = cv.width, h = cv.height;
      if (deg % 180) { cv.width = h; cv.height = w; }
      const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height);
      g.translate(cv.width / 2, cv.height / 2); g.rotate(deg * Math.PI / 180); g.drawImage(bmp, -w / 2, -h / 2, w, h);
      data = cv.toDataURL('image/jpeg', q);
      if (data.length < 3200000) break;
      side *= 0.75; q -= 0.08;
    }
    bmp.close();
    return data;
  }

  // 打包下載的「內含參考答案」共用同一套快取與圖片處理
  window.kgAnswers = { load, save, shrink, SUPPORT, IMG };

  const busy = new Set();
  async function solve(refresh) {
    const path = file, me = ++run;
    if (busy.has(path)) return;
    busy.add(path);
    const had = refresh ? [] : load(path);
    draw(had);
    body.querySelector('.btn-warning')?.remove();
    const wait = el('div', 'ans-wait'); wait.append(el('span', '', '🦉'), el('div', '', 'AI 解題中,約需 10~60 秒…'));
    body.append(wait); redo.disabled = true;
    if (had.length) wait.scrollIntoView({ behavior: 'smooth', block: 'center' });
    try {
      const payload = { path, part: had.length, refresh };
      if (IMG.includes(ext(path))) { try { payload.image = await shrink(open.getAttribute('href')); } catch (e) { /* 改用 OCR 文字 */ } }
      const r = await fetch('/api/solve', { method: 'POST', redirect: 'manual', headers: { 'X-KG': '1', 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      if (r.type === 'opaqueredirect' || r.status === 401) throw new Error('登入已過期,請重新整理頁面');
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || 'HTTP ' + r.status);
      const list = had.concat([j]);
      save(path, list);
      if (me === run && path === file) draw(list);
    } catch (e) {
      if (me === run && path === file) {
        draw(had);
        body.querySelector('.btn-warning')?.remove();
        const box = el('div', 'ans-note', '✗ ' + e.message);
        const again = mk('再試一次', 'btn-warning ms-2'); again.onclick = () => solve(refresh);
        box.append(again); body.append(box);
        again.scrollIntoView({ block: 'nearest' });
      }
    } finally { busy.delete(path); }
  }

  function showFor(path) {
    file = path; run++;
    const saved = load(path);
    if (saved.length) { draw(saved); body.scrollTop = 0; return; }
    if (busy.has(path)) { draw([]); body.append(el('div', 'ans-wait', '這個檔案正在解題中,完成後再打開一次')); return; }
    draw([]);
    const start = el('div', 'ans-wait'); const go = mk('✨ 開始解題', 'btn-warning');
    go.onclick = () => solve(false);
    start.append(el('div', 'mb-3', '會把這個檔案的內容送給 AI(Groq)解題,每題給簡答和詳答。'), go);
    body.append(start);
  }
  function setOpen(on) {
    const wasOpen = modal.classList.contains('ans-open');
    modal.classList.toggle('ans-open', on); btn.setAttribute('aria-pressed', on);
    modal.querySelector('.modal-content').style.setProperty('--ans-top', modal.querySelector('.modal-header').offsetHeight + 'px');
    // 左邊內容變窄了:圖片重新縮到看得到整張
    if (on !== wasOpen) setTimeout(() => { const z = document.getElementById('zc'), fit = document.getElementById('zp'); if (z && fit && z.style.display !== 'none') fit.click(); }, 80);
  }
  btn.onclick = () => {
    const on = !modal.classList.contains('ans-open');
    setOpen(on);
    if (!on) return;
    file = current();
    if (load(file).length) showFor(file); else solve(false);
  };
  shut.onclick = () => setOpen(false);
  redo.onclick = () => solve(true);
  expand.onclick = () => {
    const all = [...body.querySelectorAll('details')], on = all.some((d) => !d.open);
    all.forEach((d) => (d.open = on)); expand.textContent = on ? '收合全部詳答' : '展開全部詳答';
  };
  copy.onclick = async () => { try { await navigator.clipboard.writeText(texts.join('\n\n')); copy.textContent = '已複製 ✓'; } catch (e) { copy.textContent = '複製失敗'; } setTimeout(() => (copy.textContent = '複製'), 1800); };

  // 換上一個/下一個檔案時:不自動呼叫 AI(節省額度),有存過的答案就直接顯示
  new MutationObserver(() => {
    const p = current();
    btn.classList.toggle('d-none', !SUPPORT.includes(ext(p)));
    if (!SUPPORT.includes(ext(p))) return setOpen(false);
    if (modal.classList.contains('ans-open') && p !== file) showFor(p);
  }).observe(open, { attributes: true, attributeFilter: ['href'] });
  modal.addEventListener('hidden.bs.modal', () => { setOpen(false); run++; });
})();
