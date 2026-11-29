/* 字體大小:A− / 目前比例(按一下回一般)/ A+ / 最大。用在文字與 Word 預覽,以及參考答案面板。會記住設定 */
(function () {
  'use strict';
  const modal = document.getElementById('pvm');
  const view = document.getElementById('pvb');
  const open = document.getElementById('pvo');
  if (!modal || !view || !open) return;
  const STEPS = [0.8, 0.9, 1, 1.15, 1.3, 1.5, 1.75, 2, 2.5, 3];
  const NORMAL = 1, MAX = STEPS[STEPS.length - 1];
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

  const css = el('style');
  css.textContent = `
  .fz{display:inline-flex;white-space:nowrap}
  .fz .btn{padding:.2rem .55rem}
  .fz .fz-now{min-width:58px;font-variant-numeric:tabular-nums}
  .fz .btn[aria-pressed=true]{background:#5b3a1e;color:#fff;border-color:#5b3a1e}`;
  document.head.append(css);

  function control(key, label, apply) {
    let value = NORMAL;
    try { const v = Number(localStorage.getItem(key)); if (STEPS.includes(v)) value = v; } catch (e) { /* 無痕模式 */ }
    const box = el('span', 'fz btn-group btn-group-sm');
    box.setAttribute('role', 'group'); box.setAttribute('aria-label', label);
    const mk = (text, title) => { const b = el('button', 'btn btn-outline-secondary', text); b.type = 'button'; b.title = title; b.setAttribute('aria-label', label + ':' + title); box.append(b); return b; };
    const minus = mk('A−', '縮小字體'), now = mk('', '回到一般大小'), plus = mk('A+', '放大字體'), max = mk('最大', '字體放到最大');
    now.classList.add('fz-now');
    const sync = () => {
      now.textContent = value === NORMAL ? '一般' : Math.round(value * 100) + '%';
      minus.disabled = value === STEPS[0]; plus.disabled = value === MAX;
      max.setAttribute('aria-pressed', value === MAX);
      apply(value);
    };
    const set = (v) => { value = v; try { localStorage.setItem(key, String(v)); } catch (e) { /* 忽略 */ } sync(); };
    minus.onclick = () => set(STEPS[Math.max(0, STEPS.indexOf(value) - 1)]);
    plus.onclick = () => set(STEPS[Math.min(STEPS.length - 1, STEPS.indexOf(value) + 1)]);
    now.onclick = () => set(NORMAL);
    max.onclick = () => set(value === MAX ? NORMAL : MAX); // 再按一次回一般
    return { box, refresh: sync };
  }

  /* ---------- 預覽內容 ---------- */
  const ext = () => decodeURIComponent(open.getAttribute('href') || '').split('.').pop().toLowerCase();
  const isText = () => ['txt', 'csv'].includes(ext());
  const isDoc = () => ext() === 'docx';
  let scale = NORMAL;
  function applyDoc() {
    if (isText()) {
      const frame = view.querySelector('iframe');
      const d = frame && frame.contentDocument;
      if (!d || !d.body) return;
      let style = d.getElementById('fz-style');
      if (!style) { style = d.createElement('style'); style.id = 'fz-style'; (d.head || d.documentElement).append(style); }
      // 放大後自動換行,不用左右捲動
      style.textContent = `body{margin:0}pre{margin:0;padding:16px 56px;font-size:${(15 * scale).toFixed(1)}px!important;line-height:1.65;white-space:pre-wrap!important;word-break:break-word;overflow-wrap:anywhere}`;
    } else if (isDoc()) {
      const dx = document.getElementById('dx');
      if (dx) for (const child of dx.children) if (child.tagName !== 'STYLE') child.style.zoom = scale;
    }
  }
  const doc = control('fzDoc', '預覽字體', (v) => { scale = v; applyDoc(); });
  doc.box.classList.add('ms-auto', 'me-2', 'd-none');
  doc.box.id = 'fzDoc';
  open.parentNode.insertBefore(doc.box, document.getElementById('ansBtn') || open);

  const wire = () => {
    const show = isText() || isDoc();
    doc.box.classList.toggle('d-none', !show);
    if (!show) return;
    const frame = view.querySelector('iframe');
    if (frame && !frame.dataset.fz) { frame.dataset.fz = '1'; frame.addEventListener('load', applyDoc); }
    applyDoc();
  };
  // Word 是非同步轉出來的,內容出現後再套用
  new MutationObserver(wire).observe(view, { childList: true, subtree: true });
  new MutationObserver(wire).observe(open, { attributes: true, attributeFilter: ['href'] });
  doc.refresh();

  /* ---------- 參考答案面板 ---------- */
  const head = document.getElementById('ansHead');
  if (head) {
    const rule = el('style'); document.head.append(rule);
    const ans = control('fzAns', '答案字體', (v) => { rule.textContent = `#ansBody>*{zoom:${v}}`; });
    head.insertBefore(ans.box, head.children[1]);
    ans.refresh();
  }
})();
