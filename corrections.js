/* 參考答案的人工修正:修正過的題目,顯示正確答案,AI 原答案收起來。所有人看得到;只有管理者能修改 */
(function () {
  'use strict';
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const KEY = (title) => { const m = String(title).match(/第\s*(\d{1,3})\s*題/); return m ? '第' + m[1] + '題' : /重點整理/.test(title) ? '重點整理' : null; };

  // 把一題的內容分成簡答與詳答。新的回答是「詳答在前、簡答在後」(先推理再下結論),舊的相反,兩種都能讀
  const BRIEF = /^[ \t>*-]*\*{0,2}(?:簡答|最終答案)[:：]?\*{0,2}[:：]?[ \t]*/m;
  const DETAIL = /^[ \t>*-]*\*{0,2}詳(?:細)?(?:解)?答[:：]?\*{0,2}[:：]?[ \t]*/m;
  const QUESTION = /^[ \t>*-]*\*{0,2}題目(?:原文)?\*{0,2}[:：]\*{0,2}[:：]?[ \t]*/m;
  function splitQA(body) {
    // 先把「題目原文」切出來:它是題目不是答案,畫面上要分開顯示
    const t = body.match(QUESTION);
    if (t) {
      const after = body.slice(t.index + t[0].length);
      const ends = [after.search(DETAIL), after.search(BRIEF)].filter((i) => i >= 0);
      if (ends.length) {
        const cut = Math.min(...ends), rest = splitAnswer(body.slice(0, t.index) + after.slice(cut));
        return Object.assign({ question: after.slice(0, cut).trim() }, rest);
      }
    }
    return splitAnswer(body);
  }
  function splitAnswer(body) {
    const d = body.match(DETAIL), s = body.match(BRIEF);
    if (!d) return { brief: body.trim(), detail: '' };
    if (s && s.index > d.index) {
      const before = body.slice(0, d.index).trim();
      return { brief: (before ? before + '\n\n' : '') + '**簡答:** ' + body.slice(s.index + s[0].length).trim(), detail: body.slice(d.index + d[0].length, s.index).trim() };
    }
    return { brief: body.slice(0, d.index).trim(), detail: body.slice(d.index + d[0].length).trim() };
  }

  let all = {}, role = '';
  const online = location.protocol !== 'file:';
  const ready = !online ? Promise.resolve() : Promise.all([
    fetch('/corrections.json', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : {})).catch(() => ({})),
    fetch('/api/me').then((r) => (r.ok ? r.json() : {})).catch(() => ({})),
  ]).then(([data, me]) => { all = data || {}; role = me.role || ''; });

  const css = el('style');
  css.textContent = `
  .qa .qa-fix{border:2px solid #157347;background:#eaf7ef;border-radius:8px;padding:8px 10px;margin-bottom:6px}
  .qa .qa-fix-tag{display:inline-block;background:#157347;color:#fff;border-radius:99px;padding:1px 10px;font-size:12px;font-weight:700;margin-bottom:4px}
  .qa .qa-ai summary{color:#8a6d3b;font-weight:400;font-size:12.5px}.qa .qa-ai>div{opacity:.75}
  .qa-edit{float:right;border:1px solid #d9cfbf;background:#fff;border-radius:6px;font-size:12px;padding:1px 8px;color:#6b5b45;cursor:pointer}
  .qa-form textarea{width:100%;min-height:88px;font:inherit;font-size:13.5px;border:1px solid #c9a46a;border-radius:8px;padding:8px}
  .qa-form .qa-btns{display:flex;gap:6px;flex-wrap:wrap;margin-top:6px}`;
  document.head.append(css);

  const rich = (md) => { const w = el('div', 'om'); w.append(window.owlMdNode(md)); return w; };

  /* card 內已經放好 AI 的答案;依修正資料重新排列,管理者再加上修改按鈕 */
  function decorate(card, path, title) {
    const q = KEY(title);
    if (!q || !online) return;
    const apply = () => {
      card.querySelector('.qa-fix')?.remove(); card.querySelector('.qa-edit')?.remove();
      const old = card.querySelector(':scope > .qa-ai');
      const heading = card.querySelector('h6');
      if (old) { const box = old.querySelector(':scope > div'); while (box.firstChild) old.before(box.firstChild); old.remove(); }
      const fix = all[path] && all[path][q];
      if (fix) {
        const ai = el('details', 'qa-ai'), box = el('div');
        ai.append(el('summary', '', '⚠ 查看 AI 原本的答案(已被人工修正,可能是錯的)'), box);
        const asked = card.querySelector(':scope > .qa-q'); // 題目原文留在原位,不收進 AI 舊答案
        [...card.children].filter((c) => c !== heading && c !== asked).forEach((c) => box.append(c));
        const good = el('div', 'qa-fix');
        good.append(el('span', 'qa-fix-tag', '✔ 人工修正的正確答案' + (fix.at ? ' · ' + fix.at : '')), rich(fix.answer));
        (asked || heading).after(good); good.after(ai);
      }
      if (role === 'admin') {
        const b = el('button', 'qa-edit', fix ? '✏️ 改修正' : '✏️ 修正答案'); b.type = 'button';
        b.onclick = () => edit(card, path, q, fix, apply);
        heading.before(b);
      }
    };
    ready.then(apply);
  }

  function edit(card, path, q, fix, apply) {
    if (card.querySelector('.qa-form')) return;
    const form = el('div', 'qa-form'), area = el('textarea'), btns = el('div', 'qa-btns'), msg = el('div', 'small');
    area.value = fix ? fix.answer : ''; area.placeholder = '輸入正確答案(可以加上理由)'; area.setAttribute('aria-label', q + ' 的正確答案'); area.maxLength = 3000;
    area.addEventListener('keydown', (e) => e.stopPropagation()); // 打字時不觸發預覽視窗的快捷鍵
    const mk = (text, cls) => { const b = el('button', 'btn btn-sm ' + cls, text); b.type = 'button'; btns.append(b); return b; };
    const ok = mk('儲存修正', 'btn-success'), cancel = mk('取消', 'btn-outline-secondary');
    const del = fix ? mk('移除修正', 'btn-outline-danger') : null;
    form.append(area, btns, msg); card.append(form); area.focus();
    cancel.onclick = () => form.remove();
    const save = async (text) => {
      [...btns.children].forEach((b) => (b.disabled = true)); msg.textContent = '儲存中…';
      try {
        const r = await fetch('/api/admin/correct', { method: 'POST', redirect: 'manual', headers: { 'X-KG-Admin': '1', 'Content-Type': 'application/json' }, body: JSON.stringify({ path, q, answer: text }) });
        const j = r.type === 'opaqueredirect' ? {} : await r.json().catch(() => ({}));
        if (r.type === 'opaqueredirect' || r.status === 401) throw new Error('管理者登入已過期,請重新登入');
        if (!r.ok) throw new Error(j.error || 'HTTP ' + r.status);
        all[path] = all[path] || {};
        if (j.fix) all[path][q] = j.fix; else delete all[path][q];
        form.remove(); apply();
      } catch (e) { msg.textContent = '✗ ' + e.message; [...btns.children].forEach((b) => (b.disabled = false)); }
    };
    ok.onclick = () => (area.value.trim() ? save(area.value.trim()) : (msg.textContent = '請先輸入正確答案'));
    if (del) del.onclick = () => save('');
  }

  window.kgFix = { ready, decorate, splitQA, key: KEY, forPath: (p) => all[p] || null };
})();
