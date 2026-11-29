/* 管理後台。日誌裡的瀏覽器字串、檔名等是外部輸入,一律用 textContent 顯示 */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const ROLE = { admin: '管理者', uploader: '上傳者', viewer: '一般', none: '未登入', system: '系統' };
  const region = (() => { try { return new Intl.DisplayNames(['zh-Hant'], { type: 'region' }); } catch (e) { return null; } })();
  const country = (cc) => { if (!cc) return '地區未知'; if (cc === 'T1') return 'Tor 匿名網路'; if (cc === 'XX') return '地區未知'; try { return (region ? region.of(cc) : cc) + ' (' + cc + ')'; } catch (e) { return cc; } };
  const when = (t) => new Date(t).toLocaleString('zh-TW', { timeZone: 'Asia/Taipei', hour12: false });

  async function api(route, opt = {}) {
    const r = await fetch('/api/admin/' + route, Object.assign({ redirect: 'manual' }, opt, { headers: Object.assign({ 'X-KG-Admin': '1' }, opt.headers) }));
    if (r.type === 'opaqueredirect' || r.status === 401) { location.href = '/login'; throw new Error('管理者登入已過期'); }
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || 'HTTP ' + r.status);
    return j;
  }

  /* ---------- 日誌 ---------- */
  let log = null, first = true, timer = null, hour = null;
  const hourOf = (t) => new Date(t + 8 * 3600000).getUTCHours();
  async function loadLogs() {
    try {
      const day = $('day').value;
      log = await api('logs?first=' + (first ? 1 : 0) + (day ? '&day=' + day : ''));
      first = false;
      const sel = $('day'); sel.textContent = '';
      log.days.forEach((d) => { const o = el('option', '', d); o.value = d; sel.append(o); });
      sel.value = log.day;
      const acts = $('fAction'), cur = acts.value;
      acts.textContent = ''; acts.append(el('option', '', '全部事件')); acts.firstChild.value = '';
      [...new Set(log.entries.map((e) => e.action))].sort().forEach((a) => { const o = el('option', '', a); o.value = a; acts.append(o); });
      acts.value = cur;
      const s = log.storage, i = log.integrity, box = $('integrity');
      let cls = 'ok', msg = '✓ 日誌完整性檢查通過(加密保存於 GitHub 的 audit-log 分支)';
      if (!s.persistent) { cls = 'warn'; msg = '⚠ 沒有設定 GITHUB_TOKEN:日誌只暫存在記憶體,伺服器重啟就會消失'; }
      else if (s.error) { cls = 'bad'; msg = '✗ 日誌讀寫失敗:' + s.error; }
      else if (i.broken || i.unreadable) { cls = 'bad'; msg = `✗ 完整性異常:${i.broken} 筆雜湊鏈不符、${i.unreadable} 筆無法解密(可能被竄改,或加密金鑰換過)`; }
      if (s.pending) msg += `;另有 ${s.pending} 筆等待寫入(約 1 分鐘內)`;
      if (s.dropped) msg += `;暫存已滿而丟棄 ${s.dropped} 筆`;
      box.className = 'note ' + cls; box.textContent = msg;
      $('updated').textContent = '更新於 ' + new Date().toLocaleTimeString('zh-TW', { hour12: false });
      draw();
      charts();
    } catch (e) { $('integrity').className = 'note bad'; $('integrity').textContent = e.message; }
  }
  function filtered() {
    const role = $('fRole').value, act = $('fAction').value, lv = $('fLevel').value, q = $('fText').value.trim().toLowerCase();
    return (log ? log.entries : []).filter((e) => (!role || e.role === role) && (!act || e.action === act)
      && (!lv || (lv === 'alert' ? e.level === 'alert' : e.level !== 'info'))
      && (hour === null || hourOf(e.t) === hour)
      && (!q || [e.ip, e.cc, e.detail, e.action, e.browser, e.os, e.sid, e.dev, e.ua].join(' ').toLowerCase().includes(q)));
  }
  function pickHour(h) {
    hour = h; tab('logs'); draw(); chip();
    $('rows').closest('.scroll').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function chip() {
    const box = $('hourchip'); box.textContent = '';
    if (hour === null) return;
    const b = el('button', '', `⏱ 只看 ${String(hour).padStart(2, '0')}:00 時段 ✕`);
    b.onclick = () => { hour = null; chip(); draw(); };
    box.append(b);
  }
  function charts() {
    if (!log || !window.kgViz) return;
    window.kgViz.overview($('viz'), log, { country, when, pickHour });
    $('logchart').replaceChildren(window.kgViz.activity(log.entries, pickHour));
  }
  function draw() {
    const body = $('rows'); body.textContent = '';
    const list = filtered();
    list.slice(0, 1000).forEach((e) => {
      const tr = el('tr', e.level);
      const td = (main, sub, cls) => { const c = el('td', cls); c.append(main instanceof Node ? main : document.createTextNode(main || '—')); if (sub) c.append(el('small', '', sub)); tr.append(c); };
      td(when(e.t));
      td(el('span', 'role r-' + (ROLE[e.role] ? e.role : 'none'), ROLE[e.role] || e.role));
      td((e.level === 'alert' ? '🚨 ' : e.level === 'warn' ? '❗ ' : '') + e.action);
      td(e.detail, '', 'detail');
      td(e.ip, e.ip ? country(e.cc) : '');
      const c = el('td'); c.append(document.createTextNode(e.ip || e.ua ? e.browser + ' / ' + e.os : '—')); if (e.ua) { c.title = e.ua; c.append(el('small', '', e.ua.slice(0, 80) + (e.ua.length > 80 ? '…' : ''))); } tr.append(c);
      td(e.sid || '—', e.dev ? '裝置 ' + e.dev : '');
      body.append(tr);
    });
    if (!list.length) { const tr = el('tr'), c = el('td', '', '沒有符合的紀錄'); c.colSpan = 7; tr.append(c); body.append(tr); }
    else if (list.length > 1000) { const tr = el('tr'), c = el('td', '', `只顯示最新 1000 筆(共 ${list.length}),完整內容請匯出 CSV`); c.colSpan = 7; tr.append(c); body.append(tr); }
  }
  ['fRole', 'fAction', 'fLevel'].forEach((id) => ($(id).onchange = () => log && draw()));
  $('fText').oninput = () => log && draw();
  $('day').onchange = () => { first = true; hour = null; chip(); loadLogs(); };
  $('reload').onclick = loadLogs;
  $('auto').onchange = (e) => { clearInterval(timer); if (e.target.checked) timer = setInterval(loadLogs, 30000); };
  $('csv').onclick = () => {
    // 開頭是 = + - @ 的欄位加上單引號,避免試算表把它當公式執行
    const cell = (v) => { let s = String(v == null ? '' : v); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
    const rows = [['時間', '身分', '事件', '重要性', '詳情', 'IP', '國家', '瀏覽器', '系統', '登入代號', '裝置代號', 'User-Agent']]
      .concat(filtered().map((e) => [when(e.t), ROLE[e.role] || e.role, e.action, e.level, e.detail, e.ip, e.cc, e.browser, e.os, e.sid, e.dev, e.ua]));
    const a = el('a'); a.href = URL.createObjectURL(new Blob(['﻿' + rows.map((r) => r.map(cell).join(',')).join('\r\n')], { type: 'text/csv' }));
    a.download = 'audit_' + (log ? log.day : '') + '.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  };

  /* ---------- 檔案管理 ---------- */
  let lib = null; const picked = new Set();
  const size = (n) => (n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB');
  function note(cls, text) { const m = $('fMsg'); m.className = 'note ' + cls; m.textContent = text; }
  async function loadFiles() {
    $('fInfo').textContent = '讀取中…';
    try { lib = await api('library'); picked.clear(); drawFiles(); }
    catch (e) { $('fInfo').textContent = ''; note('bad', e.message); }
  }
  function drawFiles() {
    const q = $('fq').value.trim().toLowerCase(), box = $('units');
    const open = new Set([...box.querySelectorAll('details[open]')].map((d) => d.dataset.unit));
    box.textContent = '';
    let shown = 0;
    lib.cards.forEach((c) => {
      const nameHit = !q || (c.unit + ' ' + c.category).toLowerCase().includes(q);
      const files = nameHit ? c.files : c.files.filter((f) => f.path.toLowerCase().includes(q));
      if (!files.length) return;
      shown++;
      const d = el('details', 'unit'); d.dataset.unit = c.unit; d.open = open.has(c.unit) || (!!q && lib.cards.length > 0 && !nameHit);
      const sum = el('summary'), all = el('input'); all.type = 'checkbox'; all.setAttribute('aria-label', '勾選整個 ' + c.unit);
      const sync = () => { const n = c.files.filter((f) => picked.has(f.path)).length; all.checked = n === c.files.length; all.indeterminate = n > 0 && n < c.files.length; };
      all.onclick = (e) => e.stopPropagation();
      all.onchange = () => { c.files.forEach((f) => (all.checked ? picked.add(f.path) : picked.delete(f.path))); d.querySelectorAll('label input').forEach((x) => (x.checked = all.checked)); dock(); };
      sum.append(all, document.createTextNode(c.unit), el('small', '', `${c.category} · ${c.files.length} 個檔案`)); d.append(sum);
      files.forEach((f) => {
        const l = el('label'), ck = el('input'); ck.type = 'checkbox'; ck.checked = picked.has(f.path);
        ck.onchange = () => { if (ck.checked) picked.add(f.path); else picked.delete(f.path); sync(); dock(); };
        const a = el('a', '', '開啟'); a.href = '/' + f.path.split('/').map(encodeURIComponent).join('/'); a.target = '_blank'; a.rel = 'noopener'; a.style.marginLeft = '10px';
        l.append(ck, document.createTextNode(f.path.slice(f.path.indexOf('/') + 1) + '  (' + size(f.size) + ')'), a); d.append(l);
      });
      sync(); box.append(d);
    });
    $('fInfo').textContent = `${shown} / ${lib.cards.length} 個資料夾` + (lib.deployed && lib.deployed !== lib.head ? ';網站尚在部署最新版本,「開啟」看到的可能是舊版' : '');
    dock();
  }
  function dock() {
    const cardsHit = lib ? lib.cards.filter((c) => c.files.some((f) => picked.has(f.path))).length : 0;
    $('picked').textContent = picked.size ? `已勾選 ${picked.size} 個檔案(${cardsHit} 個資料夾)` : '尚未勾選';
    $('del').disabled = !picked.size;
    $('del').textContent = picked.size ? `🗑️ 刪除這 ${picked.size} 個檔案` : '🗑️ 刪除勾選的檔案';
  }
  $('fq').oninput = () => lib && drawFiles();
  $('fReload').onclick = loadFiles;
  $('unpick').onclick = () => { picked.clear(); if (lib) drawFiles(); };

  const dlg = $('dlg');
  const ready = () => { $('dok').disabled = $('dword').value.trim() !== '刪除'; };
  $('dword').oninput = ready;
  $('del').onclick = () => {
    const gone = lib.cards.filter((c) => c.files.every((f) => picked.has(f.path))).map((c) => c.unit);
    $('dsum').textContent = `即將刪除 ${picked.size} 個檔案。` + (gone.length ? `其中這些公司卡片會整張移除:${gone.join('、')}` : '');
    const ul = $('dlist'); ul.textContent = ''; [...picked].forEach((p) => ul.append(el('li', '', p)));
    $('dword').value = ''; $('derr').textContent = ''; ready(); dlg.showModal();
  };
  $('dcancel').onclick = () => dlg.close();
  $('dok').onclick = async () => {
    $('dok').disabled = true; $('derr').textContent = '刪除中…';
    try {
      const out = await api('delete', { method: 'POST', body: JSON.stringify({ paths: [...picked] }) });
      dlg.close();
      await loadFiles();
      note('ok', `✓ 已刪除 ${out.deleted} 個檔案、移除 ${out.removedCards} 張卡片、RAG 減少 ${out.ragRemoved} 段(剩 ${out.ragLeft} 段),版本 ${out.commit.slice(0, 7)}。網站約 2~3 分鐘後更新。`);
    } catch (e) { $('derr').textContent = e.message; ready(); }
  };

  if (location.protocol === 'file:') {
    const m = $('integrity'); m.className = 'note bad';
    m.textContent = '這是直接開啟硬碟上的檔案,沒有伺服器,無法讀取日誌。請改用 你的網站網址/admin.html 並以管理者帳號登入。';
    return;
  }
  /* ---------- 分頁 ---------- */
  function tab(name) {
    for (const [key, panelId, tabId] of [['over', 'pOver', 'tOver'], ['logs', 'pLogs', 'tLogs'], ['files', 'pFiles', 'tFiles']]) {
      $(panelId).classList.toggle('hide', key !== name); $(tabId).setAttribute('aria-selected', key === name);
    }
    $('daybar').classList.toggle('hide', name === 'files'); $('integrity').classList.toggle('hide', name === 'files');
    if (name === 'files' && !lib) loadFiles();
  }
  $('tOver').onclick = () => { tab('over'); loadLogs(); };
  $('tLogs').onclick = () => { tab('logs'); loadLogs(); };
  $('tFiles').onclick = () => tab('files');
  if (window.kgQuota) window.kgQuota.mount($('quota'), { dark: true, open: true });
  fetch('/api/me').then((r) => r.json()).then((m) => (m.problems || []).forEach((p) => $('problems').append(el('div', 'note warn', '⚠ 身分設定:' + p)))).catch(() => {});
  loadLogs();
})();
