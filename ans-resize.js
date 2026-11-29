/* 預覽視窗:參考答案面板可拖曳左邊框調整寬度、放到最大;整個預覽視窗也能切成全螢幕。會記住設定 */
(function () {
  'use strict';
  const modal = document.getElementById('pvm');
  const panel = document.getElementById('ans');
  const head = document.getElementById('ansHead');
  if (!modal || !panel || !head) return;
  const content = modal.querySelector('.modal-content');
  const close = modal.querySelector('.modal-header .btn-close');
  const KEY = 'pvSize', MIN = 300, MIN_LEFT = 240;
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { saved = {}; }
  const store = () => { try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch (e) { /* 無痕模式 */ } };
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

  const css = el('style');
  css.textContent = `
  #ansGrip{position:absolute;left:-7px;top:0;bottom:0;width:14px;cursor:col-resize;touch-action:none;z-index:3}
  #ansGrip::before{content:"";position:absolute;left:5px;top:0;bottom:0;width:4px;background:transparent;transition:background .15s}
  #ansGrip::after{content:"⋮";position:absolute;left:0;top:50%;transform:translateY(-50%);width:14px;height:54px;border-radius:7px;background:#c9a46a;color:#fff;font:700 18px/54px sans-serif;text-align:center}
  #ansGrip:hover::before,#ansGrip:focus-visible::before,#pvm.ans-drag #ansGrip::before{background:#f59e0b}
  #ansGrip:focus-visible{outline:none}#ansGrip:focus-visible::after{outline:3px solid #f59e0b}
  /* 拖曳時 PDF/文字的內嵌框架不可以吃掉滑鼠事件 */
  #pvm.ans-drag #pvb *{pointer-events:none}#pvm.ans-drag{user-select:none;cursor:col-resize}#pvm.ans-drag #pvm #pvb{transition:none}
  #pvm.ans-max #pvb{visibility:hidden}
  #pvm.ans-max #pvp,#pvm.ans-max #pvn{display:none}
  #pvm.ans-max #ansGrip{left:0}
  #pvm.pv-full .modal-dialog{max-width:100vw;width:100vw;margin:0;height:100vh;height:100dvh}
  #pvm.pv-full .modal-content{height:100vh!important;height:100dvh!important;border-radius:0;border:0}
  @media (max-width:820px){#ansGrip,#ansMax{display:none}}`;
  document.head.append(css);

  const grip = el('div');
  grip.id = 'ansGrip'; grip.tabIndex = 0;
  grip.setAttribute('role', 'separator'); grip.setAttribute('aria-orientation', 'vertical');
  grip.setAttribute('aria-label', '調整參考答案寬度(左右方向鍵)');
  grip.title = '左右拖曳調整寬度;雙擊回預設大小';
  panel.append(grip);

  const btn = (id, cls) => { const b = el('button', 'btn btn-sm ' + cls); b.type = 'button'; b.id = id; return b; };
  const ansMax = btn('ansMax', 'btn-outline-secondary');
  // 放在 ✕ 前面,兩個一起靠右
  const shut = head.querySelector('[aria-label="關閉參考答案"]');
  if (shut) { shut.classList.remove('ms-auto'); ansMax.classList.add('ms-auto'); head.insertBefore(ansMax, shut); } else head.append(ansMax);
  const full = btn('pvFull', 'btn-outline-secondary me-2');
  if (close) close.before(full);

  // 左邊內容寬度改變後,圖片重新縮到看得到整張
  const refit = () => setTimeout(() => { const z = document.getElementById('zc'), f = document.getElementById('zp'); if (z && f && z.style.display !== 'none') f.click(); }, 60);

  function apply() {
    const wide = innerWidth > 820;
    const max = !!saved.max && wide;
    modal.classList.toggle('ans-max', max && modal.classList.contains('ans-open'));
    ansMax.textContent = saved.max ? '🗗 還原' : '⛶ 放到最大';
    ansMax.setAttribute('aria-pressed', !!saved.max);
    if (!wide) content.style.removeProperty('--ans-w'); // 窄螢幕交給版面設定(整個蓋住)
    else if (max) content.style.setProperty('--ans-w', '100%');
    else if (saved.w) {
      const total = content.clientWidth || innerWidth;
      content.style.setProperty('--ans-w', Math.max(MIN, Math.min(saved.w, total - MIN_LEFT)) + 'px');
    } else content.style.removeProperty('--ans-w');
    grip.setAttribute('aria-valuenow', String(Math.round(panel.offsetWidth)));
    modal.classList.toggle('pv-full', !!saved.full);
    full.textContent = saved.full ? '🗗 還原視窗' : '⛶ 全螢幕';
    full.title = saved.full ? '還原預覽視窗大小' : '預覽視窗放到全螢幕';
    full.setAttribute('aria-pressed', !!saved.full);
  }
  function width(w) {
    const total = content.clientWidth;
    saved.max = false;
    saved.w = Math.round(Math.max(MIN, Math.min(w, total - MIN_LEFT)));
    apply();
  }

  grip.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    e.preventDefault();
    if (saved.max) { saved.max = false; apply(); }
    const right = content.getBoundingClientRect().right;
    try { grip.setPointerCapture(e.pointerId); } catch (er) { /* 舊瀏覽器 */ }
    modal.classList.add('ans-drag');
    const move = (m) => width(right - m.clientX);
    const end = () => { modal.classList.remove('ans-drag'); grip.removeEventListener('pointermove', move); grip.removeEventListener('pointerup', end); grip.removeEventListener('pointercancel', end); store(); refit(); };
    grip.addEventListener('pointermove', move); grip.addEventListener('pointerup', end); grip.addEventListener('pointercancel', end);
  });
  // 拖曳中放開滑鼠時,不要被當成點擊背景而關掉視窗
  grip.addEventListener('click', (e) => e.stopPropagation());
  grip.addEventListener('dblclick', () => { delete saved.w; saved.max = false; store(); apply(); refit(); });
  grip.addEventListener('keydown', (e) => {
    const d = { ArrowLeft: 40, ArrowRight: -40 }[e.key];
    if (!d) return;
    e.preventDefault(); e.stopPropagation(); // 不要順便切到上一個/下一個檔案
    width(panel.offsetWidth + d); store(); refit();
  });
  ansMax.onclick = () => { saved.max = !saved.max; store(); apply(); if (!saved.max) refit(); };
  full.onclick = () => { saved.full = !saved.full; store(); apply(); refit(); };

  // 面板開關時同步狀態
  let wasOpen = false;
  new MutationObserver(() => {
    const now = modal.classList.contains('ans-open');
    if (now !== wasOpen) { wasOpen = now; apply(); }
  }).observe(modal, { attributes: true, attributeFilter: ['class'] });
  modal.addEventListener('shown.bs.modal', () => { apply(); refit(); });
  addEventListener('resize', apply);
  apply();
})();
