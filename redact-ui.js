/* 🖍 塗銷(管理者):用麥克筆或方框把圖片上的個資蓋掉,覆蓋原圖,並同步重建這張圖的知識庫文字 */
(function () {
  'use strict';
  const modal = document.getElementById('pvm');
  const open = document.getElementById('pvo');
  const zoomBar = document.getElementById('zc');
  if (!modal || !open || !zoomBar || document.getElementById('rdBtn')) return;
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const pathNow = () => { try { return decodeURIComponent(open.getAttribute('href') || '').normalize('NFC'); } catch (e) { return ''; } };
  const supported = (p) => /\.(jpe?g|png|webp)$/i.test(p) && p.includes('/');

  const css = el('style');
  css.textContent = `
  #rdBtn{white-space:nowrap}
  #rd{position:fixed;inset:0;z-index:3000;background:#0b0f19;color:#e5e7eb;display:flex;flex-direction:column;font-size:14px}
  #rd .bar{display:flex;gap:8px;align-items:center;flex-wrap:wrap;padding:8px 12px;background:#111827;border-bottom:1px solid #374151}
  #rd button{font:inherit;color:#e5e7eb;background:#374151;border:1px solid #4b5563;border-radius:8px;padding:6px 12px;cursor:pointer;white-space:nowrap}
  #rd button:hover:not(:disabled){filter:brightness(1.2)}#rd button:disabled{opacity:.4;cursor:default}
  #rd button[aria-pressed=true]{background:#f59e0b;border-color:#f59e0b;color:#111;font-weight:700}
  #rd .go{background:#b91c1c;border-color:#b91c1c;color:#fff;font-weight:700}
  #rd .sep{width:1px;height:24px;background:#4b5563}
  #rd .title{font-weight:700;margin-right:auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  #rd label{display:flex;gap:6px;align-items:center}#rd input[type=range]{width:130px;accent-color:#f59e0b}
  #rdArea{flex:1;overflow:auto;position:relative;touch-action:none;display:flex}
  #rdArea canvas{display:block;margin:auto;flex:0 0 auto;cursor:none;background:#fff;box-shadow:0 0 0 1px #4b5563}
  #rdArea.pan canvas{cursor:grab}
  #rdDot{position:fixed;pointer-events:none;border:2px solid #f59e0b;background:rgba(0,0,0,.45);border-radius:50%;transform:translate(-50%,-50%);display:none;z-index:3001}
  #rdSave{position:absolute;inset:0;background:rgba(2,6,23,.88);display:none;align-items:center;justify-content:center;padding:14px;z-index:3002}
  #rdBox{background:#1f2937;border:1px solid #ef4444;border-radius:14px;padding:18px 20px;width:min(560px,100%);max-height:92vh;overflow:auto}
  #rdBox h3{margin:0 0 10px;font-size:18px}#rdBox li{margin:4px 0}
  #rdBox img{max-width:100%;max-height:30vh;display:block;margin:8px auto;border:1px solid #4b5563}
  #rdBar{height:12px;background:#374151;border-radius:6px;overflow:hidden;margin:10px 0}#rdFill{height:100%;width:0;background:linear-gradient(90deg,#f59e0b,#ef4444);transition:width .4s}
  .rd-row{display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap;margin-top:12px}`;
  document.head.append(css);

  const btn = el('button', 'btn btn-sm btn-outline-danger me-2 d-none', '🖍 塗銷');
  btn.type = 'button'; btn.id = 'rdBtn'; btn.title = '用麥克筆遮掉個資(管理者)';
  zoomBar.after(btn);
  const sync = () => btn.classList.toggle('d-none', !supported(pathNow()) || !document.getElementById('zi'));
  new MutationObserver(sync).observe(open, { attributes: true, attributeFilter: ['href'] });
  new MutationObserver(sync).observe(document.getElementById('pvb'), { childList: true, subtree: true });
  sync();

  btn.onclick = () => edit(pathNow(), open.getAttribute('href')).catch((e) => alert('無法開啟塗銷工具:' + e.message));

  async function edit(path, url) {
    const res = await fetch(url, { cache: 'reload' });
    if (!res.ok) throw new Error('讀不到圖片(HTTP ' + res.status + ')');
    const source = await createImageBitmap(await res.blob(), { imageOrientation: 'from-image' });
    // 依目前預覽的旋轉角度顯示,方便塗;存檔時轉回原本方向
    const deg = window.kgRotation ? window.kgRotation(url) : 0;
    const base = el('canvas');
    base.width = deg % 180 ? source.height : source.width;
    base.height = deg % 180 ? source.width : source.height;
    const bg = base.getContext('2d');
    bg.translate(base.width / 2, base.height / 2); bg.rotate(deg * Math.PI / 180); bg.drawImage(source, -source.width / 2, -source.height / 2);

    const root = el('div'); root.id = 'rd'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-label', '圖片塗銷'); root.tabIndex = -1;
    const top = el('div', 'bar'), tools = el('div', 'bar');
    const mk = (parent, text, title, cls) => { const b = el('button', cls, text); b.type = 'button'; if (title) b.title = title; parent.append(b); return b; };
    top.append(el('span', 'title', '🖍 塗銷個資 · ' + path.split('/').pop()));
    const quit = mk(top, '取消'), save = mk(top, '💾 儲存…', '覆蓋原圖', 'go');
    const pen = mk(tools, '🖍 麥克筆', '按住拖曳塗黑(鍵盤 P)'), box = mk(tools, '⬛ 方框', '拖出黑色矩形(鍵盤 B)'), pan = mk(tools, '✋ 移動', '放大後拖曳畫面(鍵盤 H)');
    tools.append(el('span', 'sep'));
    const sizeLabel = el('label', '', '筆寬'), size = el('input'), sizeNow = el('span');
    const dflt = Math.max(14, Math.round(Math.min(base.width, base.height) / 40));
    size.type = 'range'; size.min = '4'; size.max = String(Math.max(120, dflt * 5)); size.value = String(dflt); size.setAttribute('aria-label', '麥克筆寬度');
    sizeLabel.append(size, sizeNow); tools.append(sizeLabel, el('span', 'sep'));
    const undo = mk(tools, '↶ 復原', 'Ctrl/⌘ + Z'), redo = mk(tools, '↷ 重做', 'Ctrl/⌘ + Shift + Z'), clear = mk(tools, '全部清除');
    tools.append(el('span', 'sep'));
    const out = mk(tools, '－', '縮小'), fitB = mk(tools, '符合視窗'), inn = mk(tools, '＋', '放大');
    const count = el('span'); count.setAttribute('role', 'status'); tools.append(count);

    const area = el('div'); area.id = 'rdArea';
    const view = el('canvas'); view.width = base.width; view.height = base.height; view.setAttribute('aria-label', '在要遮住的地方塗抹');
    area.append(view);
    const dot = el('div'); dot.id = 'rdDot';
    const sheet = el('div'); sheet.id = 'rdSave';
    root.append(top, tools, area, dot, sheet);
    // 放在預覽視窗裡,Bootstrap 的焦點限制才不會把焦點搶走
    modal.append(root);
    root.focus();

    const g = view.getContext('2d');
    const ops = [], undone = [];
    let tool = 'pen', live = null, scale = 1, fit = 1, saving = false;
    const paint = (ctx, op) => {
      ctx.fillStyle = ctx.strokeStyle = '#000';
      if (op.type === 'rect') { ctx.fillRect(...op.r); return; }
      ctx.lineWidth = op.width; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      if (op.pts.length === 1) { ctx.beginPath(); ctx.arc(op.pts[0][0], op.pts[0][1], op.width / 2, 0, 7); ctx.fill(); return; }
      ctx.beginPath(); ctx.moveTo(...op.pts[0]); op.pts.slice(1).forEach((p) => ctx.lineTo(...p)); ctx.stroke();
    };
    const render = () => { g.drawImage(base, 0, 0); ops.forEach((o) => paint(g, o)); if (live) paint(g, live); };
    const state = () => {
      undo.disabled = clear.disabled = save.disabled = !ops.length; redo.disabled = !undone.length;
      count.textContent = ops.length ? `已塗 ${ops.length} 筆` : '尚未塗抹';
      sizeNow.textContent = size.value;
    };
    const setZoom = (k) => {
      const cx = (area.scrollLeft + area.clientWidth / 2) / Math.max(1, area.scrollWidth), cy = (area.scrollTop + area.clientHeight / 2) / Math.max(1, area.scrollHeight);
      scale = Math.max(fit * 0.5, Math.min(Math.max(4, fit * 8), k));
      view.style.width = base.width * scale + 'px'; view.style.height = base.height * scale + 'px';
      area.scrollLeft = cx * area.scrollWidth - area.clientWidth / 2; area.scrollTop = cy * area.scrollHeight - area.clientHeight / 2;
    };
    const doFit = () => { fit = Math.min((area.clientWidth - 16) / base.width, (area.clientHeight - 16) / base.height, 1); setZoom(fit); };
    const pick = (t) => { tool = t; [[pen, 'pen'], [box, 'rect'], [pan, 'pan']].forEach(([b, k]) => b.setAttribute('aria-pressed', k === t)); area.classList.toggle('pan', t === 'pan'); dot.style.display = 'none'; };
    pen.onclick = () => pick('pen'); box.onclick = () => pick('rect'); pan.onclick = () => pick('pan');
    size.oninput = state;
    undo.onclick = () => { if (ops.length) { undone.push(ops.pop()); render(); state(); } };
    redo.onclick = () => { if (undone.length) { ops.push(undone.pop()); render(); state(); } };
    clear.onclick = () => { undone.push(...ops.splice(0).reverse()); render(); state(); };
    inn.onclick = () => setZoom(scale * 1.35); out.onclick = () => setZoom(scale / 1.35); fitB.onclick = doFit;

    const at = (e) => { const r = view.getBoundingClientRect(); return [(e.clientX - r.left) * view.width / r.width, (e.clientY - r.top) * view.height / r.height]; };
    const cursor = (e) => {
      if (tool !== 'pen' || e.target !== view) { dot.style.display = 'none'; return; }
      const d = Math.max(6, Number(size.value) * scale);
      Object.assign(dot.style, { display: 'block', width: d + 'px', height: d + 'px', left: e.clientX + 'px', top: e.clientY + 'px' });
    };
    let start = null;
    area.addEventListener('pointerdown', (e) => {
      if (e.button || (tool !== 'pan' && e.target !== view)) return;
      e.preventDefault();
      try { area.setPointerCapture(e.pointerId); } catch (er) { /* 舊瀏覽器 */ }
      if (tool === 'pan') { start = { x: e.clientX, y: e.clientY, l: area.scrollLeft, t: area.scrollTop }; return; }
      start = at(e);
      live = tool === 'pen' ? { type: 'pen', width: Number(size.value), pts: [start] } : { type: 'rect', r: [start[0], start[1], 0, 0] };
      render();
    });
    area.addEventListener('pointermove', (e) => {
      cursor(e);
      if (!start) return;
      if (tool === 'pan') { area.scrollLeft = start.l - (e.clientX - start.x); area.scrollTop = start.t - (e.clientY - start.y); return; }
      if (!live) return;
      const p = at(e);
      if (live.type === 'pen') live.pts.push(p); else live.r = [Math.min(start[0], p[0]), Math.min(start[1], p[1]), Math.abs(p[0] - start[0]), Math.abs(p[1] - start[1])];
      render();
    });
    const end = () => {
      if (live && (live.type === 'pen' || (live.r[2] > 3 && live.r[3] > 3))) { ops.push(live); undone.length = 0; }
      live = null; start = null; render(); state();
    };
    area.addEventListener('pointerup', end);
    area.addEventListener('pointercancel', end);
    area.addEventListener('pointerleave', () => (dot.style.display = 'none'));

    const onResize = () => doFit();
    addEventListener('resize', onResize);
    const close = () => { removeEventListener('resize', onResize); source.close(); root.remove(); };
    quit.onclick = () => { if (!ops.length || confirm('放棄剛才的塗抹?')) close(); };
    // 編輯中不讓方向鍵、旋轉快捷鍵、Esc 傳到後面的預覽視窗
    root.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (saving) return;
      const k = e.key.toLowerCase();
      if ((e.metaKey || e.ctrlKey) && k === 'z') { e.preventDefault(); (e.shiftKey ? redo : undo).click(); return; }
      if (e.key === 'Escape') { e.preventDefault(); if (sheet.style.display === 'flex') sheet.style.display = 'none'; else quit.click(); }
      if (sheet.style.display === 'flex') return;
      if (k === 'p') pick('pen'); if (k === 'b') pick('rect'); if (k === 'h') pick('pan');
    });

    /* ---------- 存檔 ---------- */
    function result() {
      const done = el('canvas'); done.width = base.width; done.height = base.height;
      const d = done.getContext('2d'); d.drawImage(base, 0, 0); ops.forEach((o) => paint(d, o));
      const back = el('canvas'); back.width = source.width; back.height = source.height;
      const b = back.getContext('2d'); b.translate(back.width / 2, back.height / 2); b.rotate(-deg * Math.PI / 180); b.drawImage(done, -done.width / 2, -done.height / 2);
      return { upright: done, original: back };
    }
    save.onclick = () => {
      const r = result();
      sheet.textContent = '';
      const card = el('div'); card.id = 'rdBox';
      card.append(el('h3', '', '⚠️ 確認覆蓋原圖'));
      const prev = el('img'); prev.src = r.upright.toDataURL('image/jpeg', 0.75); prev.alt = '塗銷後預覽'; card.append(prev);
      const ul = el('ul');
      ['網站上的原圖會被塗銷後的版本取代,無法在網站上復原。', '這張圖在知識庫裡的舊文字會全部刪除,再用塗銷後的圖重新辨識。', '⚠ GitHub 版本紀錄仍保留原圖;已下載的 ZIP、本機的原始檔也不會改變。'].forEach((t) => ul.append(el('li', '', t)));
      card.append(ul);
      const l1 = el('label'), ok = el('input'); ok.type = 'checkbox'; l1.append(ok, '我已放大確認,個資完全蓋住了');
      const l2 = el('label'), noocr = el('input'); noocr.type = 'checkbox'; l2.append(noocr, '不重新辨識(這張圖從知識庫移除,比較快)');
      l1.style.margin = l2.style.margin = '8px 0';
      const barBox = el('div'); barBox.id = 'rdBar'; barBox.style.display = 'none'; const fill = el('div'); fill.id = 'rdFill'; barBox.append(fill);
      const msg = el('div'); msg.setAttribute('role', 'status');
      const row = el('div', 'rd-row'), backBtn = mk(row, '回去繼續塗'), go = mk(row, '確定覆蓋', '', 'go');
      go.disabled = true; ok.onchange = () => (go.disabled = !ok.checked);
      backBtn.onclick = () => (sheet.style.display = 'none');
      card.append(l1, l2, barBox, msg, row);
      sheet.append(card); sheet.style.display = 'flex';
      go.onclick = () => commit(r, noocr.checked, { go, backBtn, ok, noocr, barBox, fill, msg, row, card });
    };

    function loadScript(src) {
      return new Promise((resolve, reject) => { const s = el('script'); s.src = src; s.onload = resolve; s.onerror = () => reject(new Error('辨識元件下載失敗')); document.head.append(s); });
    }
    async function recognize(canvas, onProgress) {
      if (!window.Tesseract) await loadScript('https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js');
      const worker = await window.Tesseract.createWorker(['chi_tra', 'eng'], 1, { logger: (m) => { if (m.status === 'recognizing text') onProgress(m.progress); } });
      try {
        const out2 = await worker.recognize(canvas);
        return out2.data.text.replace(/([　-鿿＀-￯])[ \t]+(?=[　-鿿＀-￯])/g, '$1').trim();
      } finally { await worker.terminate(); }
    }

    async function commit(r, skipOcr, ui) {
      saving = true;
      [ui.go, ui.backBtn, ui.ok, ui.noocr, quit, save].forEach((x) => (x.disabled = true));
      ui.barBox.style.display = '';
      const step = (p, text) => { ui.fill.style.width = p + '%'; ui.msg.textContent = text; };
      try {
        const type = /\.png$/i.test(path) ? 'image/png' : /\.webp$/i.test(path) ? 'image/webp' : 'image/jpeg';
        step(5, '產生塗銷後的圖片…');
        const image = r.original.toDataURL(type, 0.92);
        if (!image.startsWith('data:' + type)) throw new Error('這個瀏覽器無法輸出此圖片格式,請改用 Chrome');
        let text = '';
        if (!skipOcr) {
          step(10, '重新辨識文字中(第一次需下載中文模型)…');
          // 用轉正後、已塗銷的圖辨識:被蓋住的字不會進知識庫
          try { text = await recognize(r.upright, (p) => step(10 + p * 65, '重新辨識文字中… ' + Math.round(p * 100) + '%')); }
          catch (e) { text = ''; ui.msg.textContent = '辨識失敗,這張圖會從知識庫移除:' + e.message; }
        }
        step(80, '寫入 GitHub…');
        const resp = await fetch('/api/admin/redact', { method: 'POST', redirect: 'manual', headers: { 'X-KG-Admin': '1', 'Content-Type': 'application/json' }, body: JSON.stringify({ path, image, text }) });
        const j = resp.type === 'opaqueredirect' ? {} : await resp.json().catch(() => ({}));
        if (resp.type === 'opaqueredirect' || resp.status === 401) throw new Error('管理者登入已過期,請重新登入後再塗一次');
        if (!resp.ok) throw new Error(j.error || 'HTTP ' + resp.status);
        step(100, '');
        // 清掉這台瀏覽器裡用舊圖解出的參考答案,預覽立刻換成新圖
        try { localStorage.removeItem('ans1:' + path); } catch (e) { /* 忽略 */ }
        const shown = document.getElementById('zi');
        const blob = await (await fetch((deg ? r.upright : r.original).toDataURL('image/jpeg', 0.9))).blob();
        if (shown) shown.src = URL.createObjectURL(blob);
        ui.card.querySelector('h3').textContent = '✅ 已覆蓋原圖';
        ui.msg.textContent = `版本 ${String(j.commit).slice(0, 7)}。知識庫刪除 ${j.ragRemoved} 段、新增 ${j.ragAdded} 段。網站約 2~3 分鐘後更新,更新完成前其他人仍可能看到舊圖,期間請勿重複儲存。`;
        ui.row.textContent = '';
        const done = el('button', 'go', '完成'); done.type = 'button'; done.onclick = close; ui.row.append(done); done.focus();
      } catch (e) {
        saving = false;
        ui.barBox.style.display = 'none';
        ui.msg.textContent = '✗ 沒有儲存:' + e.message;
        [ui.go, ui.backBtn, ui.ok, ui.noocr, quit, save].forEach((x) => (x.disabled = false));
      }
    }

    pick('pen'); render(); state();
    requestAnimationFrame(doFit); setTimeout(doFit, 60);
  }
})();
