/* ⚡ AI 額度儀表:進度條 + 恢復倒數。用在參考答案面板、打包解題、問答視窗與管理後台 */
(function () {
  'use strict';
  if (location.protocol === 'file:' || window.kgQuota) return;
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

  const css = el('style');
  // 填色表示嚴重程度:一般(藍)→ 偏高(黃)→ 快用完(紅);軌道是同色系的淡色。狀態另有圖示與文字,不只靠顏色
  css.textContent = `
  .kgq{--q-ink:#1f2328;--q-sub:#5f6670;--q-bg:#fff;--q-line:#e3e6ea;--q-ok:#2a78d6;--q-ok-t:#dbe9f9;--q-warn:#fab219;--q-warn-t:#fdeec9;--q-bad:#d03b3b;--q-bad-t:#f6d7d7;
    border:1px solid var(--q-line);border-radius:10px;background:var(--q-bg);color:var(--q-ink);font-size:12.5px;line-height:1.45;text-align:left}
  .kgq.dark{--q-ink:#e2e8f0;--q-sub:#a3b1c6;--q-bg:#0b1222;--q-line:#334155;--q-ok:#3987e5;--q-ok-t:#1d3557;--q-warn:#fab219;--q-warn-t:#4a3a12;--q-bad:#e05252;--q-bad-t:#4c1d1d}
  .kgq-head{display:flex;align-items:center;gap:8px;padding:6px 10px;cursor:pointer;user-select:none;border:0;background:none;color:inherit;font:inherit;width:100%;text-align:left}
  .kgq-head b{white-space:nowrap}
  .kgq-pill{white-space:nowrap;border-radius:99px;padding:1px 9px;font-weight:600;background:var(--q-ok-t);color:var(--q-ink)}
  .kgq-pill.warn{background:var(--q-warn-t)}.kgq-pill.bad{background:var(--q-bad-t)}.kgq-pill.rest{background:var(--q-warn-t);animation:kgqBlink 1.4s ease-in-out infinite}.kgq-pill.idle{background:var(--q-line)}
  .kgq-mini{flex:1;display:flex;gap:4px;min-width:40px}.kgq-mini .kgq-track{flex:1;height:5px}
  .kgq-caret{color:var(--q-sub);transition:transform .2s}.kgq.open .kgq-caret{transform:rotate(180deg)}.kgq.open .kgq-mini{visibility:hidden}
  .kgq-body{display:none;padding:2px 10px 9px}.kgq.open .kgq-body{display:block}
  .kgq-row{margin-top:7px}.kgq-top{display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap}
  .kgq-top span:last-child{color:var(--q-sub);font-variant-numeric:tabular-nums}
  .kgq-track{height:9px;border-radius:5px;background:var(--q-ok-t);overflow:hidden}
  .kgq-track.warn{background:var(--q-warn-t)}.kgq-track.bad{background:var(--q-bad-t)}.kgq-track.idle{background:var(--q-line)}
  .kgq-fill{height:100%;width:0;border-radius:0 4px 4px 0;background:var(--q-ok);transition:width .6s ease}
  .kgq-track.warn .kgq-fill{background:var(--q-warn)}.kgq-track.bad .kgq-fill{background:var(--q-bad)}
  .kgq-note{color:var(--q-sub);margin-top:7px}
  .kgq-model{color:var(--q-sub);word-break:break-all}
  .kgq-tok{padding:0 10px 4px}.kgq.open .kgq-tok{display:none}.kgq-tok .kgq-row{margin-top:3px}.kgq-tok .kgq-track{height:6px}
  .kgq-sum{padding:0 10px 6px;font-variant-numeric:tabular-nums;font-weight:600}
  .kgq-use{margin-top:6px;font-size:12px;color:#5f6670;border-top:1px dashed #d9cfbf;padding-top:4px;white-space:normal;font-variant-numeric:tabular-nums}
  @keyframes kgqBlink{50%{opacity:.55}}
  @media (prefers-reduced-motion:reduce){.kgq-fill{transition:none}.kgq-pill.rest{animation:none}}`;
  document.head.append(css);

  let data = null, at = 0, error = '', busy = false;
  const widgets = new Set();
  const num = (n) => (n >= 10000 ? (n / 1000).toFixed(n >= 100000 ? 0 : 1) + 'K' : n.toLocaleString('en-US'));
  const clock = (s) => (s >= 3600 ? `${Math.floor(s / 3600)} 小時 ${Math.round((s % 3600) / 60)} 分` : s >= 60 ? `${Math.floor(s / 60)} 分 ${s % 60} 秒` : `${s} 秒`);
  const full = (n) => Number(n).toLocaleString('en-US');
  // 每則回答下面那一行
  function usageText(usage, model) {
    if (!usage || !usage.total_tokens) return '';
    return `🔢 本則用了 ${full(usage.total_tokens)} tokens(輸入 ${full(usage.prompt_tokens || 0)} + 輸出 ${full(usage.completion_tokens || 0)})` + (model ? ` · ${model}` : '');
  }
  const level = (f) => (f >= 0.9 ? 'bad' : f >= 0.7 ? 'warn' : 'ok');
  const WORD = { ok: '', warn: '⚠ 偏高 · ', bad: '⛔ 快用完 · ' };

  function track(frac) {
    const t = el('div', 'kgq-track' + (frac === null ? ' idle' : level(frac) === 'ok' ? '' : ' ' + level(frac))), f = el('div', 'kgq-fill');
    t.append(f); return t;
  }
  function row(name) {
    const r = el('div', 'kgq-row'), top = el('div', 'kgq-top'), label = el('span', '', name), value = el('span'), t = track(0);
    top.append(label, value); r.append(top, t);
    t.setAttribute('role', 'meter'); t.setAttribute('aria-label', name); t.setAttribute('aria-valuemin', '0'); t.setAttribute('aria-valuemax', '100');
    return {
      el: r,
      set(used, limit, text, tip) {
        const frac = limit ? Math.min(1, used / limit) : null;
        t.className = 'kgq-track' + (frac === null ? ' idle' : level(frac) === 'ok' ? '' : ' ' + level(frac));
        t.firstChild.style.width = (frac === null ? 0 : Math.max(frac > 0 ? 2 : 0, frac * 100)) + '%';
        t.setAttribute('aria-valuenow', String(frac === null ? 0 : Math.round(frac * 100)));
        value.textContent = (frac === null ? '' : WORD[level(frac)]) + text;
        r.title = tip || '';
      },
    };
  }

  /* 建一個儀表。opts: { open, dark, store(記住展開狀態的名稱) } */
  function mount(host, opts) {
    const o = opts || {};
    const box = el('div', 'kgq' + (o.dark ? ' dark' : ''));
    const head = el('button', 'kgq-head'); head.type = 'button';
    const pill = el('span', 'kgq-pill idle', '讀取中'), mini = el('div', 'kgq-mini'), m1 = track(0), m2 = track(0);
    m1.title = '本分鐘 token'; m2.title = '今日請求次數'; mini.append(m1, m2);
    head.append(el('b', '', '⚡ AI 額度'), pill, mini, el('span', 'kgq-caret', '▾'));
    const body = el('div', 'kgq-body');
    const tpm = row('每分鐘 token'), rpd = row('每日請求額度(會隨時間回補,不是今日次數)'), local = row('你的解題次數(本站每分鐘上限)'), tpd = row('每日 token');
    const note = el('div', 'kgq-note');
    const used = el('div', 'kgq-row');
    const each = el('div', 'kgq-row'); // 額度是各模型分開算,列出每個用過的模型現在能不能用
    body.append(tpm.el, rpd.el, used, local.el, tpd.el, each, note);
    box.append(head, body);
    // 對話框用:不用展開就看得到 token 的明確數字
    let tok = null;
    if (o.tokens) {
      const strip = el('div', 'kgq-tok'), min = row('本分鐘 token'), day = row('每日 token'), sum = el('div', 'kgq-sum');
      strip.append(min.el, day.el); box.insertBefore(strip, body); box.insertBefore(sum, body);
      tok = { min, day, sum, used: 0, replies: 0 };
    }
    const drawTok = (passed) => {
      if (!tok) return;
      tok.sum.textContent = tok.replies ? `🔢 本次對話已用 ${full(tok.used)} tokens(${tok.replies} 次回答)` : '🔢 本次對話尚未使用 token';
      const m = data && data.enabled ? data.models[0] : null;
      if (!m) { tok.min.set(0, 0, data ? '第一次提問後顯示' : error || '讀取中'); tok.day.set(0, 0, data ? '第一次提問後顯示' : '—'); return; }
      if (m.tpm) {
        const wait = Math.max(0, m.tpm.resetIn - passed), now = wait ? m.tpm.used : 0;
        tok.min.set(now, m.tpm.limit, `已用 ${full(now)} / ${full(m.tpm.limit)} · 剩 ${full(m.tpm.limit - now)}` + (now ? ` · ${clock(wait)}後回滿` : ''), '所有使用者共用,依 Groq 最近一次回應');
      } else tok.min.set(0, 0, '尚無數字');
      if (m.tpd) tok.day.set(m.tpd.used, m.tpd.limit, `已用 ${full(m.tpd.used)} / ${full(m.tpd.limit)} · 剩 ${full(Math.max(0, m.tpd.limit - m.tpd.used))}`, '依 Groq 超限訊息,之後由本站累加,是估計值');
      else tok.day.set(0, 0, `本站今天已用 ${full(data.models.reduce((a, x) => a + x.tokensToday, 0))}(Groq 未提供剩餘量)`, 'Groq 平常不回傳每日 token 剩餘量;本站累計在伺服器重啟後歸零');
    };
    let open = !!o.open;
    if (o.store) { try { const v = localStorage.getItem('kgq:' + o.store); if (v !== null) open = v === '1'; } catch (e) { /* 無痕模式 */ } }
    const apply = () => { box.classList.toggle('open', open); head.setAttribute('aria-expanded', open); };
    head.onclick = () => { open = !open; apply(); if (o.store) { try { localStorage.setItem('kgq:' + o.store, open ? '1' : '0'); } catch (e) { /* 忽略 */ } } };
    apply();
    const mini2 = (t, frac) => { t.className = 'kgq-track' + (frac === null ? ' idle' : level(frac) === 'ok' ? '' : ' ' + level(frac)); t.firstChild.style.width = (frac === null ? 0 : frac * 100) + '%'; };

    const w = {
      el: box,
      // 對話框把「本次對話」的累計交給儀表顯示
      session(used, replies) { if (tok) { tok.used = used; tok.replies = replies; w.draw(); } },
      add(usage) { const n = Number(usage && usage.total_tokens) || 0; if (tok) w.session(tok.used + n, tok.replies + 1); poll(); },
      draw() {
        drawTok(data ? Math.floor((Date.now() - at) / 1000) : 0);
        if (!data) { pill.className = 'kgq-pill idle'; pill.textContent = error ? '無法讀取' : '讀取中'; note.textContent = error; return; }
        if (!data.enabled) { pill.className = 'kgq-pill idle'; pill.textContent = '未啟用 AI'; note.textContent = '伺服器沒有設定 GROQ_API_KEY'; return; }
        const passed = Math.floor((Date.now() - at) / 1000), left = (s) => Math.max(0, s - passed);
        const m = data.models[0];
        let state = 'idle', text = '尚未使用';
        let fMin = null, fDay = null;
        if (m && m.tpm) {
          const wait = left(m.tpm.resetIn), used = wait ? m.tpm.used : 0;
          fMin = used / m.tpm.limit;
          tpm.set(used, m.tpm.limit, `${num(used)} / ${num(m.tpm.limit)}` + (wait && used ? ` · ${clock(wait)}後回滿` : ' · 已回滿'), '依 Groq 最近一次回應');
        } else tpm.set(0, 0, '第一次呼叫後顯示');
        if (m && m.rpd) {
          const wait = left(m.rpd.resetIn), busyNow = wait ? m.rpd.used : 0;
          fDay = busyNow / m.rpd.limit;
          rpd.set(busyNow, m.rpd.limit, `占用中 ${num(busyNow)} / ${num(m.rpd.limit)} · 可用 ${num(m.rpd.limit - busyNow)}` + (busyNow ? ` · ${clock(wait)}後補回` : ' · 已回滿'), '依 Groq 最近一次回應。用掉的次數會陸續補回來,所以慢慢使用時,這個數字常常只有 0 或 1');
        } else rpd.set(0, 0, '第一次呼叫後顯示');
        // 真正會一直往上加的次數(本站自己算)
        const calls = data.models.reduce((a, x) => a + x.callsToday, 0);
        const since = new Date(data.since).toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit', hour12: false });
        used.textContent = `📈 本站已成功呼叫 AI ${num(calls)} 次` + (data.totals.limited ? `,碰到限制 ${data.totals.limited} 次` : '') + `(從伺服器 ${since} 啟動算起,重啟會歸零;完整紀錄在管理後台)`;
        const lw = left(data.local.resetIn), lu = lw ? data.local.used : 0;
        local.set(lu, data.local.limit, `${lu} / ${data.local.limit} 次` + (lw && lu ? ` · ${clock(lw)}後開始恢復` : ''));
        if (m && m.tpd) tpd.set(m.tpd.used, m.tpd.limit, `${num(m.tpd.used)} / ${num(m.tpd.limit)}`, '依 Groq 超限訊息,之後由本站累加');
        else tpd.set(0, 0, m ? `本站今天用了 ${num(data.models.reduce((a, x) => a + x.tokensToday, 0))}(上限未知)` : '第一次呼叫後顯示', 'Groq 的回應標頭不提供每日 token;伺服器重啟後本站累計會歸零');
        const wait = m ? left(m.blockedIn) : 0;
        if (m && m.daily && wait) { state = 'bad'; text = `⛔ 每日額度用完 · ${clock(wait)}後回補`; }
        else if (wait) { state = 'rest'; text = `⏳ 休息中 ${clock(wait)}`; }
        else if (lu >= data.local.limit) { state = 'rest'; text = `⏳ ${clock(lw)}後可再解題`; }
        else if (m) {
          // 分開說明:每分鐘額度很快就回滿,每日額度要等很久
          const day = Math.max(fDay || 0, m.tpd ? m.tpd.used / m.tpd.limit : 0), minute = fMin || 0;
          if (day >= 0.9) { state = 'bad'; text = '⛔ 今日額度快用完'; }
          else if (minute >= 0.9) { state = 'warn'; text = '⏳ 本分鐘快用完,稍後回滿'; }
          else { state = level(Math.max(day, minute)); text = state === 'ok' ? '✓ 可使用' : '⚠ 額度偏高'; }
        }
        each.textContent = '';
        if (data.models.length) {
          each.append(el('div', '', '各模型狀態(額度分開計算,超限時自動換用):'));
          data.models.forEach((x) => {
            const rest = left(x.blockedIn);
            each.append(el('div', 'kgq-model', `${rest ? '⏳ 休息 ' + clock(rest) : '✓ 可用'} · ${x.id} · ` + (x.tpd ? `每日 ${num(x.tpd.used)} / ${num(x.tpd.limit)}` : `本站今天用 ${num(x.tokensToday)}`)));
          });
        }
        pill.className = 'kgq-pill ' + state; pill.textContent = text;
        mini2(m1, fMin); mini2(m2, fDay);
        note.textContent = (error ? '(更新失敗,顯示上次資料)' : '') + (m ? `模型 ${m.id} · ${clock(m.ago + passed)}前的數字 · 全站使用者共用同一份額度` : '這次伺服器啟動後還沒呼叫過 AI。查看額度不會消耗額度。');
      },
    };
    widgets.add(w);
    host.append(box);
    w.draw();
    poll();
    return w;
  }

  // 開著的分頁不會自己換成新版:伺服器版本變了就請使用者重新整理
  let loaded = null;
  function checkVersion(v) {
    if (!v) return;
    if (loaded === null) { loaded = v; return; }
    if (v === loaded || document.getElementById('kgUpdate')) return;
    const bar = el('div'); bar.id = 'kgUpdate'; bar.setAttribute('role', 'status');
    bar.style.cssText = 'position:fixed;top:8px;left:50%;transform:translateX(-50%);z-index:3000;display:flex;gap:10px;align-items:center;background:#fff3cd;color:#5c4400;border:2px solid #fab219;border-radius:12px;padding:8px 14px;font-size:14px;box-shadow:0 6px 20px rgba(0,0,0,.3);max-width:calc(100vw - 20px)';
    const go = el('button', '', '重新整理'); go.type = 'button'; go.style.cssText = 'border:0;border-radius:8px;background:#5b3a1e;color:#fff;padding:4px 12px;white-space:nowrap';
    go.onclick = () => location.reload();
    bar.append(el('span', '', '🔄 網站剛更新了,請重新整理頁面,避免功能出錯'), go);
    // 預覽視窗開著時要放進視窗裡,按鈕才點得到
    (document.querySelector('.modal.show .modal-content') || document.body).append(bar);
  }

  const visible = (w) => w.el.isConnected && w.el.offsetParent !== null;
  async function poll() {
    if (busy) return;
    busy = true;
    try {
      const r = await fetch('/api/quota', { redirect: 'manual', cache: 'no-store' });
      if (!r.ok) throw new Error(r.status === 401 || r.type === 'opaqueredirect' ? '登入已過期' : 'HTTP ' + r.status);
      data = await r.json(); at = Date.now(); error = '';
      checkVersion(data.version);
    } catch (e) { error = e.message; }
    busy = false;
    widgets.forEach((w) => w.draw());
  }
  let tick = 0;
  setInterval(() => {
    for (const w of widgets) if (!w.el.isConnected) widgets.delete(w);
    const shown = [...widgets].filter(visible);
    if (!shown.length || document.hidden) return;
    if (++tick % 4 === 0 || (data && Date.now() - at > 5000)) poll(); else shown.forEach((w) => w.draw());
  }, 1000);

  window.kgQuota = { mount, refresh: poll, usageText, chat: null };

  // 自動放進參考答案面板與問答視窗
  const ansHead = document.getElementById('ansHead');
  if (ansHead) { const slot = el('div'); slot.style.cssText = 'padding:6px 10px 0'; ansHead.after(slot); mount(slot, { store: 'ans' }); }
  const msgs = document.getElementById('owlMsgs');
  if (msgs) { const slot = el('div'); slot.style.cssText = 'padding:6px 10px;background:#f5f1ea;flex:0 0 auto'; msgs.before(slot); window.kgQuota.chat = mount(slot, { store: 'owl', tokens: true }); }
})();
