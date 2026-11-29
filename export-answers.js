/* 打包下載的「✨ 內含參考答案」:開始前先估算 → 批次解題(沿用已解過的、遇額度限制倒數重試)→ 交給打包程式 */
(function () {
  'use strict';
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const ext = (p) => p.split('.').pop().toLowerCase();
  const PART = 2500; // 估算用:文字檔大約每這麼多字解一次

  const css = el('style');
  css.textContent = `
  #exbox.ai-wide{width:min(620px,100%)}
  #exai{text-align:left;margin-top:6px;max-height:min(58vh,520px);overflow:auto}
  #exai:empty{display:none}
  .xa-steps{display:flex;align-items:center;justify-content:center;gap:6px;margin:4px 0 10px;font-size:13px}
  .xa-step{display:flex;flex-direction:column;align-items:center;min-width:74px;color:#8a8f98}
  .xa-step i{font-style:normal;font-size:20px;width:42px;height:42px;border-radius:50%;display:grid;place-items:center;background:#eef0f3;transition:.3s}
  .xa-step.on{color:#9a5b13;font-weight:700}.xa-step.on i{background:#fff3d6;animation:xaPulse 1.4s infinite}
  .xa-step.done{color:#157347}.xa-step.done i{background:#d1e7dd}
  .xa-line{flex:1;max-width:60px;height:4px;border-radius:2px;background:#e3e6ea;margin-bottom:18px}
  .xa-line.flow{background:repeating-linear-gradient(90deg,#f59e0b 0 7px,transparent 7px 14px);animation:xaFlow .5s linear infinite}
  .xa-line.done{background:#75b798}
  @keyframes xaPulse{0%{box-shadow:0 0 0 0 rgba(245,158,11,.55)}70%{box-shadow:0 0 0 12px rgba(245,158,11,0)}100%{box-shadow:0 0 0 0 rgba(245,158,11,0)}}
  @keyframes xaFlow{to{background-position:14px 0}}
  .xa-owl{text-align:center;height:62px;position:relative}
  .xa-owl .o{font-size:40px;display:inline-block;animation:xaThink 1.2s ease-in-out infinite}
  .xa-owl .s{position:absolute;font-size:17px;opacity:0;animation:xaSpark 1.8s ease-in-out infinite}
  .xa-owl.rest .o{animation:xaSleep 2.4s ease-in-out infinite}.xa-owl.rest .s{display:none}
  @keyframes xaThink{25%{transform:translateY(-7px) rotate(-12deg)}75%{transform:translateY(-3px) rotate(12deg)}}
  @keyframes xaSleep{50%{transform:scale(.9)}}
  @keyframes xaSpark{0%{opacity:0;transform:translateY(14px) scale(.6)}40%{opacity:1}100%{opacity:0;transform:translateY(-20px) scale(1.2)}}
  .xa-tiles{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin:6px 0}
  .xa-tile{border:1px solid #e3e6ea;border-radius:10px;padding:6px;text-align:center}
  .xa-tile b{display:block;font-size:22px;font-variant-numeric:tabular-nums}.xa-tile span{font-size:12px;color:#6c757d}
  .xa-tile.ok b{color:#157347}.xa-tile.cache b{color:#6f42c1}.xa-tile.skip b{color:#997404}.xa-tile.left b{color:#0d6efd}
  .xa-tile.can{cursor:pointer;border-color:#e0b84c;background:#fffaf0}.xa-tile.can:hover,.xa-tile.can:focus-visible{background:#fff1cc}
  .xa-fails{border:1px solid #f0d58a;background:#fffaf0;border-radius:10px;padding:6px 10px;margin:6px 0;font-size:12.5px;text-align:left}
  .xa-fails ol{margin:4px 0 0;padding-left:20px;max-height:220px;overflow:auto}
  .xa-fails li{padding:4px 0;border-bottom:1px dashed #eadfbd;word-break:break-all}
  .xa-fails li b{display:block;font-weight:600}.xa-fails li span{color:#7a5c00;margin-right:8px}.xa-fails li a{white-space:nowrap}
  details.xa-fails summary{cursor:pointer;font-weight:600}
  .xa-tile.bump{animation:xaBump .4s ease}
  @keyframes xaBump{50%{transform:scale(1.09);background:#fff8e6}}
  .xa-feed{list-style:none;margin:6px 0;padding:0;font-size:12.5px;max-height:112px;overflow:auto}
  .xa-feed li{padding:2px 0;border-bottom:1px dashed #e9ecef;word-break:break-all;animation:xaIn .35s ease both}
  @keyframes xaIn{from{opacity:0;transform:translateX(-14px)}to{opacity:1;transform:none}}
  .xa-wait{display:flex;gap:12px;align-items:center;background:#fff7e0;border:1px solid #f0d58a;border-radius:10px;padding:8px 12px;margin:6px 0;font-size:13px}
  .xa-ring{flex:0 0 46px;height:46px;border-radius:50%;display:grid;place-items:center;background:conic-gradient(#f59e0b calc(var(--p)*1%),#f1e3bd 0);position:relative;font-weight:700}
  .xa-ring::before{content:"";position:absolute;inset:5px;background:#fff7e0;border-radius:50%}.xa-ring em{position:relative;font-style:normal;font-size:13px}
  .xa-info{font-size:13px;background:#f8f9fa;border-radius:10px;padding:10px 12px;margin:6px 0}
  .xa-info.warn{background:#fff7e0;border:1px solid #f0d58a}
  .xa-tip{font-size:12.5px;color:#6c757d;min-height:2.4em;text-align:center;transition:opacity .4s}
  .xa-btns{display:flex;gap:8px;flex-wrap:wrap;justify-content:center;margin-top:8px}
  @media (max-width:520px){.xa-tiles{grid-template-columns:repeat(2,1fr)}.xa-step{min-width:60px;font-size:11.5px}}
  @media (prefers-reduced-motion:reduce){#exai *{animation:none!important}}`;
  document.head.append(css);

  const mins = (sec) => (sec < 90 ? Math.max(1, Math.round(sec)) + ' 秒' : sec < 5400 ? Math.round(sec / 60) + ' 分鐘' : (sec / 3600).toFixed(1) + ' 小時');

  // 已解完幾個部分(0 表示沒解過)
  function cachedState(rel) {
    const list = window.kgAnswers.load(rel);
    if (!list.length) return { list, done: false, have: 0, total: 0 };
    const total = list[list.length - 1].parts || 1;
    return { list, done: list.length >= total, have: list.length, total };
  }

  // 無法解題的清單:每一筆列出檔案、原因,可以在新分頁看原檔(不會中斷打包)
  function failList(fails) {
    const ol = el('ol');
    for (const f of fails) {
      const li = el('li'), a = el('a', '', '查看原檔 ↗');
      a.href = f.url; a.target = '_blank'; a.rel = 'noopener';
      li.append(el('b', '', f.rel), el('span', '', f.why), a);
      ol.append(li);
    }
    return ol;
  }
  function failDetails(title, fails) {
    const d = el('details', 'xa-fails');
    d.append(el('summary', '', title), failList(fails));
    return d;
  }

  function plan(items) {
    const chars = {};
    (window.KB || []).forEach((c) => { const k = (c.s || '').normalize('NFC'); chars[k] = (chars[k] || 0) + c.t.length; });
    const out = [], skipped = [];
    for (const it of items) {
      const rel = it.rel.normalize('NFC'), e = ext(rel);
      const isImg = window.kgAnswers.IMG.includes(e);
      const known = window.kgAnswers.SUPPORT.includes(e);
      if (!known || (!isImg && !chars[rel])) {
        skipped.push({ rel, url: it.url, why: known ? '沒有可辨識的文字(可能是掃描檔或空白檔),所以不解題' : `.${e} 格式不支援解題` });
        continue;
      }
      const c = cachedState(rel);
      const need = c.done ? 0 : c.have ? c.total - c.have : isImg ? 1 : Math.max(1, Math.ceil(chars[rel] / PART));
      out.push({ it, rel, isImg, need, cached: c.done });
    }
    return { files: out, skipped, unsupported: skipped.length, calls: out.reduce((a, f) => a + f.need, 0), cached: out.filter((f) => f.cached).length };
  }

  // 開始前的說明:回傳 'solve'(解題)、'cached'(只用已解過的)或 null(取消)
  function ask(box, items, signal) {
    const p = plan(items);
    box.textContent = '';
    const info = el('div', 'xa-info');
    const line = (t, strong) => { const d = el(strong ? 'strong' : 'div', strong ? 'd-block' : '', t); info.append(d); };
    line(`可以解題的檔案:${p.files.length} 個(其中 ${p.cached} 個已經解過,直接沿用)`, true);
    if (p.unsupported) info.append(failDetails(`另有 ${p.unsupported} 個檔案沒有可辨識的文字或格式不支援,不解題(點開看清單)`, p.skipped));
    line(p.calls ? `還需要呼叫 AI 約 ${p.calls} 次,順利的話約 ${mins(p.calls * 35)}。` : '所有答案都已經解好,不需要再呼叫 AI。');
    box.append(info);
    if (p.calls) {
      const warn = el('div', 'xa-info warn');
      warn.append(el('div', '', '⚠ 解題內容(文字或圖片)會送給 AI 服務 Groq;含個資的檔案請不要勾選。'));
      warn.append(el('div', '', p.calls > 30
        ? '⚠ 這次的量很大。Groq 免費版有每分鐘和每天的額度,很可能一天解不完。解過的答案會留在這個瀏覽器,下次打包會接著解;中途也可以隨時「用目前的答案打包」。'
        : '免費版有每分鐘額度,遇到限制時會倒數並自動重試。'));
      warn.append(el('div', '', '解題期間請保持這個分頁開啟,不要重新整理。'));
      box.append(warn);
    }
    const btns = el('div', 'xa-btns');
    box.append(btns);
    // 按鈕放前面,手機上不用捲就按得到;窄螢幕時儀表預設收合
    if (p.calls && window.kgQuota) { const slot = el('div'); slot.style.marginTop = '8px'; box.append(slot); window.kgQuota.mount(slot, { open: innerWidth > 600 }); }
    return new Promise((resolve) => {
      const add = (text, cls, value) => { const b = el('button', 'btn btn-sm ' + cls, text); b.type = 'button'; b.onclick = () => resolve(value); btns.append(b); };
      if (p.calls) add(`✨ 開始解題並打包(${p.calls} 次)`, 'btn-warning', 'solve');
      add(p.calls ? `只放已解好的 ${p.cached} 個,直接打包` : '📦 開始打包', p.calls ? 'btn-outline-primary' : 'btn-primary', 'cached');
      signal.addEventListener('abort', () => resolve(null), { once: true });
    });
  }

  const TIPS = ['💡 每一題都有簡答和詳答,離線頁面裡點「看詳答」展開。', '💡 解過的答案會留在這個瀏覽器,下次打包不用重解。', '💡 AI 答案可能有錯,重要題目請自行查證。', '💡 免費版每分鐘有 token 上限,所以中間會需要等一下。', '💡 網站預覽裡解過的答案,這裡也會直接沿用。', '💡 離線版的搜尋框也搜得到參考答案的內容。'];

  function sleep(ms, signal, onTick) {
    return new Promise((resolve, reject) => {
      const end = Date.now() + ms;
      const tick = () => {
        if (signal.aborted) return reject(Object.assign(new Error('abort'), { name: 'AbortError' }));
        const left = end - Date.now();
        if (left <= 0 || (onTick && onTick(left) === false)) return resolve();
        setTimeout(tick, Math.min(500, left));
      };
      tick();
    });
  }

  /* 批次解題。回傳 { answers: {rel: {parts:[...], total}}, summary } */
  async function run(box, items, mode, signal, onProgress) {
    const p = plan(items);
    const stat = { solved: 0, cache: 0, skip: p.unsupported, left: mode === 'solve' ? p.calls : 0, calls: 0, reason: '' };
    const startedAt = Date.now();
    let stop = mode !== 'solve', skipWait = false;
    box.textContent = '';
    const owl = el('div', 'xa-owl');
    owl.append(el('span', 'o', '🦉'));
    [['✨', '32%', '0s'], ['💡', '64%', '.6s'], ['📝', '48%', '1.2s']].forEach(([c, x, d]) => { const s = el('span', 's', c); s.style.left = x; s.style.animationDelay = d; owl.append(s); });
    const tiles = el('div', 'xa-tiles'), refs = {};
    [['solved', '本次解出', 'ok'], ['cache', '沿用已解', 'cache'], ['skip', '無法解題', 'skip'], ['left', '剩餘次數', 'left']].forEach(([k, label, cls]) => {
      const t = el('div', 'xa-tile ' + cls), b = el('b', '', String(stat[k])); t.append(b, el('span', '', label)); tiles.append(t); refs[k] = b;
    });
    const eta = el('div', 'text-center small text-muted'), wait = el('div'), feed = el('ul', 'xa-feed'), tip = el('div', 'xa-tip', TIPS[0]);
    const btns = el('div', 'xa-btns');
    const finish = el('button', 'btn btn-sm btn-outline-primary', '⏭ 不再解了,用目前的答案打包');
    finish.type = 'button';
    finish.onclick = () => { stop = skipWait = true; stat.reason = '你選擇提前打包'; finish.disabled = true; finish.textContent = '收尾中,即將打包…'; request.abort(); };
    if (mode === 'solve') btns.append(finish);
    const meter = el('div');
    // 「無法解題」可以點開看是哪些檔案、為什麼
    const fails = p.skipped.slice();
    const skipTile = refs.skip.parentElement, skipName = skipTile.querySelector('span'), failBox = el('div', 'xa-fails');
    failBox.id = 'xafails'; failBox.hidden = true;
    const showFails = () => {
      const can = fails.length > 0, open = !failBox.hidden;
      skipTile.classList.toggle('can', can);
      skipName.textContent = can ? '無法解題 ' + (open ? '▴' : '▾') : '無法解題';
      if (can) { skipTile.tabIndex = 0; skipTile.setAttribute('role', 'button'); skipTile.setAttribute('aria-expanded', String(open)); skipTile.setAttribute('aria-controls', 'xafails'); }
      if (!open) return;
      const at = failBox.querySelector('ol')?.scrollTop || 0;
      failBox.replaceChildren(el('strong', '', `無法解題的檔案(${fails.length})`), failList(fails));
      failBox.querySelector('ol').scrollTop = at;
    };
    const toggleFails = () => { if (!fails.length) return; failBox.hidden = !failBox.hidden; showFails(); };
    skipTile.addEventListener('click', toggleFails);
    skipTile.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleFails(); } });
    const fail = (f, why) => {
      const have = window.kgAnswers.load(f.rel).length;
      fails.push({ rel: f.rel, url: f.it.url, why: why + (have ? `(前 ${have} 個部分已解出,仍會放進 ZIP)` : '') });
      stat.skip++; showFails();
    };
    box.append(owl, tiles, failBox, eta, wait, meter, feed, tip, btns);
    showFails();
    if (mode === 'solve' && window.kgQuota) window.kgQuota.mount(meter, { store: 'export', open: true });
    let request = new AbortController();
    signal.addEventListener('abort', () => request.abort(), { once: true });

    const update = () => {
      for (const k of Object.keys(refs)) {
        if (refs[k].textContent !== String(stat[k])) { refs[k].textContent = stat[k]; const t = refs[k].parentElement; t.classList.remove('bump'); void t.offsetWidth; t.classList.add('bump'); }
      }
      // 用實際經過時間(含等待額度)來估;樣本太少時先用保守值
      const per = stat.calls >= 10 ? (Date.now() - startedAt) / 1000 / stat.calls : 35;
      eta.textContent = stop || !stat.left ? '' : `預估還需要約 ${mins(per * stat.left)}(依目前速度,遇到額度限制會更久)`;
    };
    const say = (icon, text) => { const li = el('li', '', icon + ' ' + text); feed.prepend(li); while (feed.children.length > 60) feed.lastChild.remove(); };
    let tipAt = 0;
    const tipTimer = setInterval(() => { tip.style.opacity = 0; setTimeout(() => { tip.textContent = TIPS[++tipAt % TIPS.length]; tip.style.opacity = 1; }, 400); }, 7000);

    const answers = {};
    const keep = (rel) => { const c = cachedState(rel); if (c.have) answers[rel] = { parts: c.list, total: c.total }; };
    let failures = 0;
    try {
      // 先收已經解好的,不花額度
      for (const f of p.files) if (f.cached) { keep(f.rel); stat.cache++; }
      update();
      let index = 0;
      for (const f of p.files) {
        index++;
        if (signal.aborted) throw Object.assign(new Error('abort'), { name: 'AbortError' });
        if (f.cached) continue;
        keep(f.rel); // 之前解到一半的部分也帶上
        if (stop) continue;
        const name = f.rel.split('/').pop();
        let image, planned = f.need;
        for (;;) {
          const list = window.kgAnswers.load(f.rel);
          const total = list.length ? list[list.length - 1].parts || 1 : 0;
          if (stop || (total && list.length >= total)) break;
          onProgress(index / p.files.length, `解題中(${index}/${p.files.length}):${f.rel}` + (total > 1 ? ` · 第 ${list.length + 1}/${total} 部分` : ''));
          owl.classList.remove('rest');
          let res, body;
          try {
            if (f.isImg && image === undefined) { try { image = await window.kgAnswers.shrink(f.it.url); } catch (e) { image = ''; } }
            request = new AbortController();
            if (signal.aborted || stop) break;
            res = await fetch('/api/solve', { method: 'POST', redirect: 'manual', signal: request.signal, headers: { 'X-KG': '1', 'Content-Type': 'application/json' }, body: JSON.stringify({ path: f.rel, part: list.length, image: image || undefined }) });
            body = res.type === 'opaqueredirect' ? {} : await res.json().catch(() => ({}));
          } catch (e) {
            if (signal.aborted) throw e;
            if (stop) break;
            res = { status: 0, ok: false }; body = { error: '連不到伺服器' };
          }
          if (res.type === 'opaqueredirect' || res.status === 401) { stop = true; stat.reason = '登入已過期,之後的檔案沒有解題'; say('⚠', stat.reason); break; }
          if (res.status === 429) {
            if (body.daily) { stop = true; stat.reason = body.error || 'AI 的每日免費額度暫時用完'; say('⛔', stat.reason + ',用目前的答案打包。'); break; }
            const secs = Math.min(600, Math.max(5, (Number(body.retryAfter) || 30) + 2));
            owl.classList.add('rest');
            const card = el('div', 'xa-wait'), ring = el('div', 'xa-ring'), num = el('em'), msg = el('div');
            ring.append(num); msg.append(el('strong', 'd-block', '⏳ 碰到額度限制,休息一下'), el('span', '', '時間到會自動繼續。不想等可以按下面的按鈕直接打包。'));
            card.append(ring, msg); wait.replaceChildren(card);
            await sleep(secs * 1000, signal, (left) => { num.textContent = Math.ceil(left / 1000) + 's'; ring.style.setProperty('--p', 100 - (left / (secs * 1000)) * 100); return !skipWait; });
            wait.textContent = '';
            continue;
          }
          if (!res.ok) {
            if (res.status === 422 || res.status === 404) { fail(f, body.error || '無法解題'); say('➖', `${name}:${body.error || '無法解題'}`); }
            else {
              failures++; fail(f, body.error || 'HTTP ' + res.status); say('✗', `${name}:${body.error || 'HTTP ' + res.status}`);
              if (res.status === 503 || failures >= 5) { stop = true; stat.reason = res.status === 503 ? body.error : '連續失敗 5 次,停止解題'; say('⛔', stat.reason); }
            }
            stat.left = Math.max(0, stat.left - planned); update();
            break;
          }
          failures = 0;
          const next = list.concat([body]);
          window.kgAnswers.save(f.rel, next);
          // 瀏覽器儲存空間滿了時,這次的結果仍要放進 ZIP
          answers[f.rel] = { parts: next, total: body.parts || 1 };
          const saved = window.kgAnswers.load(f.rel).length >= next.length;
          stat.calls++;
          const remain = (body.parts || 1) - next.length;
          stat.left = Math.max(0, stat.left - planned + remain); planned = remain;
          update();
          if (!remain || !saved) {
            if (!remain) { stat.solved++; say('✅', name + (body.parts > 1 ? `(${body.parts} 部分)` : '')); update(); }
            if (!saved) say('⚠', '瀏覽器儲存空間不足,這個答案下次需要重解');
            break;
          }
        }
      }
      wait.textContent = '';
    } finally { clearInterval(tipTimer); }
    const partial = Object.values(answers).filter((a) => a.parts.length < a.total).length;
    const without = p.files.filter((f) => !answers[f.rel]).length;
    return { answers, summary: { withAnswer: Object.keys(answers).length, partial, without, unsupported: p.unsupported, solvedNow: stat.solved, reused: stat.cache, reason: stat.reason, failed: fails } };
  }

  /* 打包流程的三個步驟指示 */
  function steps(host) {
    const box = el('div', 'xa-steps'), nodes = [], lines = [];
    [['⬇️', '下載檔案'], ['🧠', 'AI 解題'], ['🗜️', '壓縮打包']].forEach(([icon, label], i) => {
      if (i) { const l = el('div', 'xa-line'); box.append(l); lines.push(l); }
      const s = el('div', 'xa-step'); s.append(el('i', '', icon), el('span', '', label)); box.append(s); nodes.push(s);
    });
    host.replaceChildren(box);
    return (n) => {
      nodes.forEach((s, i) => (s.className = 'xa-step' + (i < n ? ' done' : i === n ? ' on' : '')));
      lines.forEach((l, i) => (l.className = 'xa-line' + (i < n - 1 ? ' done' : i === n - 1 ? (n < 3 ? ' flow' : ' done') : '')));
    };
  }

  window.kgExportAnswers = { ask, run, steps, plan, failDetails };
})();
