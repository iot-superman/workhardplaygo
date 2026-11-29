/* 參考答案面板裡的小貓頭鷹:針對目前的解答繼續追問。對話只留在這個分頁,重新整理就清除 */
(function () {
  'use strict';
  if (location.protocol === 'file:') return;
  const panel = document.getElementById('ans');
  const body = document.getElementById('ansBody');
  const open = document.getElementById('pvo');
  if (!panel || !body || !open || !window.owlMdNode) return;
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const btn = (cls, text, label) => { const b = el('button', cls, text); b.type = 'button'; if (label) { b.setAttribute('aria-label', label); b.title = label; } return b; };

  const css = el('style');
  css.textContent = `
  #fuBtn{position:absolute;right:16px;bottom:16px;z-index:4;border:0;border-radius:99px;background:#5b3a1e;color:#fff;box-shadow:0 4px 14px rgba(0,0,0,.35);padding:6px 16px 6px 10px;font-weight:700;display:flex;align-items:center;gap:6px;transition:transform .15s}
  #fuBtn:hover{transform:scale(1.06)}#fuBtn span{font-size:28px;line-height:1}
  #ans.fu-open #fuBtn{display:none}
  #ansBody{padding-bottom:76px!important}
  #fu{position:absolute;left:0;right:0;bottom:0;height:var(--fu-h,72%);min-height:min(150px,100%);max-height:100%;display:none;flex-direction:column;background:#fff;border-top:3px solid #5b3a1e;box-shadow:0 -6px 20px rgba(0,0,0,.2);z-index:5;animation:fuUp .25s ease}
  #ans.fu-open #fu{display:flex}#ans.fu-big #fu{height:100%}
  #ans.fu-open:not(.fu-big) #ansBody{padding-bottom:var(--fu-h,72%)!important}
  @keyframes fuUp{from{transform:translateY(40px);opacity:0}to{transform:none;opacity:1}}
  #fuMeter{flex:0 0 auto;max-height:45%;overflow:auto;padding:6px 10px;background:#f5f1ea}
  /* 上緣把手:往下拉縮小、往上拉放大 */
  #fuGrip{position:absolute;left:0;right:0;top:-11px;height:18px;cursor:ns-resize;touch-action:none;z-index:2}
  #fuGrip::after{content:"";position:absolute;left:50%;top:3px;transform:translateX(-50%);width:64px;height:10px;border-radius:6px;background:#c9a46a;box-shadow:0 1px 4px rgba(0,0,0,.35)}
  #fuGrip:hover::after,#fuGrip:focus-visible::after,#fu.fu-drag #fuGrip::after{background:#f59e0b}#fuGrip:focus-visible{outline:none}
  #ans.fu-big #fuGrip{top:0}
  #fu.fu-drag{animation:none;user-select:none}
  #fuHead{cursor:ns-resize;touch-action:none;user-select:none;flex:0 0 auto}#fuHead button{cursor:pointer}
  /* 視窗拉小時依序收起次要區塊,把空間留給對話和輸入框 */
  #fu.fu-s1 #fuMeter{display:none}#fu.fu-s2 #fuChips{display:none}#fu.fu-s2 #fuIn{height:38px}#fu.fu-s2 #fuIn::placeholder{white-space:nowrap}#fu.fu-s2 #fuForm{padding:5px 8px}#fu.fu-s2 #fuMsgs{padding:5px 8px}
  #fuHead{display:flex;align-items:center;gap:6px;background:#5b3a1e;color:#fff;padding:6px 10px}
  #fuHead b{white-space:nowrap}#fuHead button{background:transparent;border:0;color:#fff;font-size:16px;padding:2px 8px;border-radius:6px}
  #fuHead button:hover{background:rgba(255,255,255,.18)}
  #fuFocus{display:flex;gap:6px;align-items:center;padding:5px 10px;font-size:12.5px;background:#fff3d6;border-bottom:1px solid #f0d58a;color:#6b4e00}
  #fuFocus span{flex:1;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
  #fuFocus button{border:0;background:none;color:#6b4e00;text-decoration:underline;font-size:12px;white-space:nowrap}
  #fuMsgs{flex:1;min-height:0;overflow:auto;padding:10px;background:#f5f1ea}
  #fuMsgs .fm{max-width:94%;margin-bottom:10px;padding:8px 11px;border-radius:12px;font-size:14.5px;word-break:break-word}
  #fuMsgs .fm.u{margin-left:auto;width:fit-content;background:#5b3a1e;color:#fff;white-space:pre-wrap}
  #fuMsgs .fm.b{background:#fff;border:1px solid #e0d8cc}
  #fuMsgs .fm.e{background:#fff1f0;border:1px solid #f1b0a8;color:#8a1f11}
  #fuMsgs .fm .om{max-width:none;margin:0;padding:0;border:0;background:none;white-space:normal;font-size:inherit}
  #fuChips{flex:0 0 auto;display:flex;gap:6px;overflow-x:auto;padding:6px 10px 0}
  #fuChips button{white-space:nowrap;border:1px solid #c9a46a;background:#fff;color:#5b3a1e;border-radius:99px;font-size:12.5px;padding:2px 11px}
  #fuForm{flex:0 0 auto;display:flex;gap:6px;padding:8px 10px;align-items:flex-end}
  #fuIn{flex:1;resize:none;height:56px;font-size:14.5px}
  #fuForm .btn{background:#5b3a1e;border-color:#5b3a1e;color:#fff;white-space:nowrap}
  .qa-ask{margin-top:8px;border:1px solid #c9a46a;background:#faf6ee;color:#5b3a1e;border-radius:99px;font-size:12.5px;padding:2px 12px}
  .qa-ask:hover{background:#f1e8d8}`;
  document.head.append(css);

  const owl = btn('', null, '追問貓頭鷹:對解答有疑問就問'); owl.id = 'fuBtn';
  owl.append(el('span', '', '🦉'), document.createTextNode('追問'));
  const box = el('div'); box.id = 'fu'; box.setAttribute('role', 'region'); box.setAttribute('aria-label', '追問解答');
  const head = el('div'); head.id = 'fuHead';
  const clear = btn('ms-auto', '🗑', '清除這個檔案的對話'), big = btn('', '⛶', '放大對話'), shut = btn('', '✕', '收起對話');
  head.append(el('b', '', '🦉 追問解答'), clear, big, shut);
  const grip = el('div'); grip.id = 'fuGrip'; grip.tabIndex = 0;
  grip.setAttribute('role', 'separator'); grip.setAttribute('aria-orientation', 'horizontal'); grip.setAttribute('aria-label', '調整追問視窗高度(上下方向鍵)');
  grip.title = '上下拖曳調整高度;雙擊回預設大小';
  const focusBar = el('div'); focusBar.id = 'fuFocus';
  const focusText = el('span'), unfocus = btn('', '改問整份');
  focusBar.append(focusText, unfocus);
  const msgs = el('div'); msgs.id = 'fuMsgs'; msgs.setAttribute('aria-live', 'polite');
  const chips = el('div'); chips.id = 'fuChips';
  const form = el('form'); form.id = 'fuForm';
  const input = el('textarea', 'form-control'); input.id = 'fuIn'; input.maxLength = 500;
  input.placeholder = '哪裡不懂?例如:為什麼不是另一個選項?(Enter 送出,Shift+Enter 換行)';
  input.setAttribute('aria-label', '追問內容');
  const send = el('button', 'btn btn-sm', '送出'); send.type = 'submit';
  form.append(input, send);
  const meterSlot = el('div'); meterSlot.id = 'fuMeter';
  let meter = null;
  box.append(grip, head, meterSlot, focusBar, msgs, chips, form);
  panel.append(owl, box);

  const current = () => { const h = open.getAttribute('href'); return h ? decodeURIComponent(h).normalize('NFC') : ''; };
  const talks = new Map(); // 檔案路徑 → { turns, focus, busy, draft }
  const talk = (p) => { if (!talks.has(p)) talks.set(p, { turns: [], focus: null, busy: false }); return talks.get(p); };
  let shown = '';

  function render() {
    const t = talk(shown);
    msgs.textContent = '';
    if (!meter && window.kgQuota) meter = window.kgQuota.mount(meterSlot, { store: 'fu', tokens: true });
    if (meter) meter.session(t.used || 0, t.replies || 0);
    focusBar.style.display = t.focus ? '' : 'none';
    focusText.textContent = t.focus ? '正在追問:' + t.focus.title : '';
    if (!t.turns.length) msgs.append(el('div', 'fm b', '對這份解答有疑問嗎?可以直接問,或按某一題下面的「🦉 追問這題」。我也可能答錯,重要的答案請再查證。'));
    t.turns.forEach((m) => {
      const d = el('div', 'fm ' + (m.role === 'user' ? 'u' : m.error ? 'e' : 'b'));
      if (m.role === 'user') d.textContent = m.content;
      else if (m.error) {
        d.append(el('div', '', '✗ ' + m.content));
        const again = btn('btn btn-sm btn-warning mt-2', '再送一次'); again.onclick = () => { t.turns.splice(t.turns.indexOf(m) - 1, 2); ask(m.q); };
        d.append(again);
      } else {
        const w = el('div', 'om'); w.append(window.owlMdNode(m.content)); d.append(w);
        const line = window.kgQuota && window.kgQuota.usageText(m.usage, m.model);
        if (line) d.append(el('div', 'kgq-use', line));
      }
      msgs.append(d);
    });
    if (t.busy) msgs.append(el('div', 'fm b', '🦉 思考中…'));
    send.disabled = t.busy;
    chips.querySelectorAll('button').forEach((b) => (b.disabled = t.busy));
    const mine = [...msgs.querySelectorAll('.fm.u')].pop();
    msgs.scrollTop = mine ? mine.offsetTop - msgs.offsetTop - 6 : 0; // 從最後一個問題開始讀
  }

  // 帶給 AI 的參考答案:指定某一題就只帶那一題,否則帶整份;人工修正的答案排最前面
  function material(path, focus) {
    const saved = window.kgAnswers ? window.kgAnswers.load(path) : [];
    const fixes = (window.kgFix && window.kgFix.forPath(path)) || {};
    const key = focus && window.kgFix ? window.kgFix.key(focus.title) : null;
    const notes = Object.entries(fixes).filter(([k]) => !focus || k === key).map(([k, v]) => `【人工修正】${k} 的正確答案:${v.answer}`);
    return notes.concat(focus ? focus.text : saved.map((r) => r.answer).join('\n\n')).join('\n\n').slice(0, 3500);
  }

  async function ask(q) {
    const path = shown, t = talk(path);
    q = q.trim();
    if (!q || t.busy) return;
    const history = t.turns.filter((m, i) => !m.error && !(t.turns[i + 1] && t.turns[i + 1].error)).slice(-6).map((m) => ({ role: m.role, content: m.content }));
    t.turns.push({ role: 'user', content: q });
    t.busy = true; render();
    const payload = JSON.stringify({ path, q, history, focus: t.focus ? t.focus.title : '', answer: material(path, t.focus) });
    const call = () => fetch('/api/followup', { method: 'POST', redirect: 'manual', headers: { 'X-KG': '1', 'Content-Type': 'application/json' }, body: payload });
    try {
      let r;
      try { r = await call(); }
      catch (e) { // 網站剛好在重新部署或喚醒時會連不上,等一下自動再試一次
        await new Promise((s) => setTimeout(s, 4000));
        try { r = await call(); } catch (e2) { throw new Error('連不到網站伺服器。可能正在更新或剛喚醒,請約 1 分鐘後再送一次'); }
      }
      if (r.type === 'opaqueredirect' || r.status === 401) throw new Error('登入已過期,請重新整理頁面再登入');
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || 'HTTP ' + r.status);
      t.turns.push({ role: 'assistant', content: j.text + (j.truncated ? '\n\n(回答太長被截斷,可以請我「繼續」)' : ''), usage: j.usage, model: j.model });
      // 清除對話不會歸零:token 是真的用掉了
      t.used = (t.used || 0) + (Number(j.usage && j.usage.total_tokens) || 0); t.replies = (t.replies || 0) + 1;
    } catch (e) { t.turns.push({ role: 'assistant', content: e.message, error: true, q }); }
    t.busy = false;
    if (window.kgQuota) window.kgQuota.refresh();
    if (shown === path) render();
  }

  ['用更白話的方式解釋', '舉一個例子', '這個答案確定正確嗎?請重新檢查', '面試時該怎麼回答比較好?'].forEach((text) => {
    const b = btn('', text); b.onclick = () => ask(numberOf(talk(shown).focus) + text); chips.append(b);
  });

  // 追問某一題時,輸入框先帶好題號,游標停在後面直接打字
  const PREFIX = /^第\s*\d{1,3}\s*題[:：]\s*/;
  const numberOf = (focus) => { const m = focus && focus.title.match(/第\s*(\d{1,3})\s*題/); return m ? `第 ${m[1]} 題:` : ''; };
  function prefill(focus) {
    // 換題時只換掉題號,已經打到一半的內容保留
    input.value = numberOf(focus) + input.value.replace(PREFIX, '');
    input.setSelectionRange(input.value.length, input.value.length);
  }
  function setOpen(on, focus) {
    shown = current();
    if (focus !== undefined) talk(shown).focus = focus;
    panel.classList.toggle('fu-open', on);
    if (on) applyHeight();
    if (on) { render(); input.focus({ preventScroll: true }); if (focus !== undefined) prefill(focus); }
  }
  owl.onclick = () => setOpen(true);
  shut.onclick = () => { setOpen(false); owl.focus({ preventScroll: true }); };
  const setBig = (on) => {
    panel.classList.toggle('fu-big', on);
    big.textContent = on ? '🗗' : '⛶'; big.title = on ? '還原對話大小' : '放大對話'; big.setAttribute('aria-label', big.title);
  };
  big.onclick = () => setBig(!panel.classList.contains('fu-big'));

  /* ---------- 高度可以自由調整,會記住 ---------- */
  const SIZE = 'fuHeight', MIN_H = 150;
  let height = 0; // 0 = 預設
  try { height = Number(localStorage.getItem(SIZE)) || 0; } catch (e) { /* 無痕模式 */ }
  const keep = () => { try { if (height) localStorage.setItem(SIZE, String(height)); else localStorage.removeItem(SIZE); } catch (e) { /* 忽略 */ } };
  function applyHeight() {
    const max = panel.clientHeight - 8; // 上緣留一點,把手才抓得到
    if (height && max > 0) panel.style.setProperty('--fu-h', Math.max(Math.min(MIN_H, max), Math.min(height, max)) + 'px');
    else panel.style.removeProperty('--fu-h');
  }
  function setHeight(h) {
    if (panel.classList.contains('fu-big')) setBig(false);
    height = Math.round(Math.max(MIN_H, Math.min(h, panel.clientHeight - 8)));
    applyHeight();
  }
  function startDrag(e) {
    if (e.button || e.target.closest('button')) return;
    e.preventDefault();
    const handle = e.currentTarget, from = box.offsetHeight, y = e.clientY;
    try { handle.setPointerCapture(e.pointerId); } catch (er) { /* 舊瀏覽器 */ }
    let moved = false;
    const move = (m) => { if (!moved && Math.abs(m.clientY - y) < 3) return; moved = true; box.classList.add('fu-drag'); setHeight(from + y - m.clientY); };
    const end = () => { box.classList.remove('fu-drag'); handle.removeEventListener('pointermove', move); handle.removeEventListener('pointerup', end); handle.removeEventListener('pointercancel', end); if (moved) keep(); };
    handle.addEventListener('pointermove', move); handle.addEventListener('pointerup', end); handle.addEventListener('pointercancel', end);
  }
  [grip, head].forEach((h) => {
    h.addEventListener('pointerdown', startDrag);
    h.addEventListener('dblclick', (e) => { if (e.target.closest('button')) return; height = 0; setBig(false); applyHeight(); keep(); });
    h.addEventListener('click', (e) => e.stopPropagation()); // 拖曳放開時不要被當成點背景
  });
  grip.addEventListener('keydown', (e) => {
    const d = { ArrowUp: 40, ArrowDown: -40 }[e.key];
    if (!d) return;
    e.preventDefault(); e.stopPropagation();
    setHeight(box.offsetHeight + d); keep();
  });
  if (window.ResizeObserver) {
    new ResizeObserver(() => { const h = box.offsetHeight; if (!h) return; box.classList.toggle('fu-s1', h < 430); box.classList.toggle('fu-s2', h < 300); }).observe(box);
    new ResizeObserver(applyHeight).observe(panel); // 外層視窗變小時一起縮
  }
  clear.onclick = () => { const t = talk(shown); if (t.busy) return; t.turns = []; t.focus = null; input.value = ''; render(); };
  unfocus.onclick = () => { talk(shown).focus = null; prefill(null); render(); input.focus({ preventScroll: true }); };
  form.onsubmit = (e) => { e.preventDefault(); if (talk(shown).busy) return; const q = input.value; if (!q.trim()) return; input.value = numberOf(talk(shown).focus); ask(q); };
  input.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') e.stopPropagation(); // 打字時不要觸發「上一個/下一個檔案」
    // 中文輸入法選字時按的 Enter 不送出
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && e.keyCode !== 229) { e.preventDefault(); form.requestSubmit(); }
  });

  // 每張題目卡片下面加「追問這題」
  new MutationObserver(() => {
    body.querySelectorAll('.qa').forEach((card) => {
      if (!card.kgRaw || card.querySelector('.qa-ask')) return;
      const asked = card.querySelector('.qa-q .om');
      const title = card.querySelector('h6').textContent + (asked ? ':' + asked.textContent.replace(/\s+/g, ' ').trim().slice(0, 60) : '');
      const b = btn('qa-ask', '🦉 追問這題'); b.onclick = () => setOpen(true, { title, text: '### ' + title + '\n' + card.kgRaw });
      card.append(b);
    });
  }).observe(body, { childList: true, subtree: true });

  // 換檔案時,對話跟著換成那個檔案的
  new MutationObserver(() => {
    if (!panel.classList.contains('fu-open')) return;
    const next = current();
    if (next !== shown) input.value = numberOf(talk(next).focus);
    shown = next; render();
  }).observe(open, { attributes: true, attributeFilter: ['href'] });
})();
