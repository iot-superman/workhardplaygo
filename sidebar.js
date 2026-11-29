/* 左側公司清單:依首頁現有卡片自動產生,點名稱直接跳到該卡片(新增題庫後重新整理即同步) */
(function () {
  'use strict';
  const main = document.querySelector('main');
  if (!main || !main.querySelector('.item')) return;
  const nav = document.querySelector('body > nav');
  const search = document.getElementById('q');
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; };

  const css = el('style');
  css.textContent = `
  #kgside{position:fixed;top:0;bottom:0;left:0;width:260px;z-index:1045;background:#f6f7f9;border-right:1px solid #dee2e6;overflow-y:auto;overscroll-behavior:contain;padding:6px 0 90px;transform:translateX(-100%);visibility:hidden}
  body.kgs-open #kgside{transform:none;visibility:visible}
  #kgside h6{font-weight:700;color:#212529;margin:14px 16px 6px}
  #kgside a{display:block;padding:5px 16px;color:#3b5bdb;text-decoration:none;font-size:15px;line-height:1.45;word-break:break-word;border-left:3px solid transparent}
  #kgside a:hover{background:#e9ecf5;text-decoration:underline}
  #kgside a.on{background:#e2e8fb;border-left-color:#3b5bdb;font-weight:700}
  #kgsnone{display:none;margin:14px 16px}
  #kgsbtn{margin-right:.75rem;white-space:nowrap}
  .item .card-header{transition:background-color .4s}
  .item.kgs-hit .card-header{background:#ffe39a}
  @media (min-width:992px){
    body.kgs-open{padding-left:260px}
    body.kgs-open>nav .container{max-width:100%;flex-wrap:wrap;justify-content:flex-start;row-gap:.25rem}
    body.kgs-open>main.container{max-width:min(1320px,100%)}
    body.kgs-open #exbar{left:272px;max-width:calc(100vw - 370px)}
  }
  @media (max-width:991.98px){
    #kgside{width:min(300px,84vw);box-shadow:0 0 30px rgba(0,0,0,.35)}
  }`;
  document.head.append(css);

  const side = el('nav');
  side.id = 'kgside';
  side.setAttribute('aria-label', '公司清單');
  const groups = [...main.querySelectorAll('h2[id^="cat"]')].map((h) => {
    // 只取標題自己的文字,略過打包功能插在標題裡的「本區全選」
    const title = [...h.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('').trim();
    const head = el('h6', '', title);
    side.append(head);
    const row = h.nextElementSibling;
    const links = [...(row ? row.querySelectorAll('.item') : [])].map((item) => {
      const name = item.querySelector('.card-header span').textContent.trim();
      const a = el('a', '', name);
      a.href = '#';
      a.addEventListener('click', (e) => { e.preventDefault(); go(item, a); });
      side.append(a);
      return { item, a };
    });
    return { head, links };
  });
  const none = el('div', 'small text-muted', '找不到符合的公司');
  none.id = 'kgsnone';
  side.append(none);
  document.body.append(side);

  const btn = el('button', 'btn btn-outline-light btn-sm', '☰ 公司清單');
  btn.type = 'button';
  btn.id = 'kgsbtn';
  btn.setAttribute('aria-controls', 'kgside');
  const box = nav && nav.querySelector('.container');
  if (box) box.prepend(btn);

  const wide = window.matchMedia('(min-width:992px)');
  const saved = () => { try { return localStorage.getItem('kg_side') !== '0'; } catch { return true; } };
  function open(v) {
    document.body.classList.toggle('kgs-open', v);
    btn.setAttribute('aria-expanded', String(v));
  }
  btn.addEventListener('click', () => {
    const v = !document.body.classList.contains('kgs-open');
    open(v);
    if (wide.matches) { try { localStorage.setItem('kg_side', v ? '1' : '0'); } catch { /* 無法儲存就只在本次有效 */ } }
  });
  // 寬螢幕預設展開;窄螢幕預設收起,點清單以外的地方或按 Esc 關閉
  wide.addEventListener('change', () => open(wide.matches && saved()));
  document.addEventListener('click', (e) => { if (!wide.matches && !side.contains(e.target) && !btn.contains(e.target)) open(false); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !wide.matches) open(false); });
  open(wide.matches && saved());

  let timer = 0, last = null;
  function go(item, a) {
    side.querySelectorAll('a.on').forEach((x) => x.classList.remove('on'));
    a.classList.add('on');
    if (!wide.matches) open(false);
    item.style.scrollMarginTop = ((nav ? nav.offsetHeight : 0) + 12) + 'px';
    item.scrollIntoView({ block: 'start', behavior: 'instant' });
    clearTimeout(timer);
    if (last) last.classList.remove('kgs-hit');
    last = item;
    item.classList.add('kgs-hit');
    timer = setTimeout(() => item.classList.remove('kgs-hit'), 2000);
  }

  // 上方搜尋框過濾卡片時,清單跟著過濾
  function sync() {
    let total = 0;
    groups.forEach((g) => {
      let n = 0;
      g.links.forEach((l) => { const show = l.item.style.display !== 'none'; l.a.style.display = show ? '' : 'none'; if (show) n++; });
      g.head.style.display = n ? '' : 'none';
      total += n;
    });
    none.style.display = total ? 'none' : 'block';
  }
  if (search) search.addEventListener('input', sync);
  sync();
})();
