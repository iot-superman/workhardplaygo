/* 🦉 問答視窗:拖左邊、上邊或左上角調整大小;可放大到全螢幕;記住上次的大小 */
(function () {
  'use strict';
  const panel = document.getElementById('owlPanel');
  const close = document.getElementById('owlX');
  if (!panel || !close) return;
  const KEY = 'owlSize', MIN_W = 300, MIN_H = 320, GAP = 8;
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { saved = {}; }
  const store = () => { try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch (e) { /* 無痕模式 */ } };

  const css = document.createElement('style');
  css.textContent = `
  #owlPanel .owl-h{position:absolute;z-index:5;touch-action:none}
  #owlPanel .owl-hl{left:0;top:22px;bottom:0;width:10px;cursor:ew-resize}
  #owlPanel .owl-ht{top:0;left:22px;right:0;height:9px;cursor:ns-resize}
  #owlPanel .owl-hc{left:0;top:0;width:26px;height:26px;cursor:nwse-resize}
  #owlPanel .owl-hc::after{content:"";position:absolute;left:6px;top:6px;width:11px;height:11px;border-left:3px solid rgba(255,255,255,.85);border-top:3px solid rgba(255,255,255,.85);border-radius:3px 0 0 0}
  #owlPanel .owl-hc:focus-visible{outline:2px solid #ffe39a}
  #owlPanel .owl-hl:hover,#owlPanel .owl-ht:hover{background:rgba(201,164,106,.45)}
  #owlPanel.owl-max .owl-h{display:none}
  #owlPanel.owl-drag{user-select:none}
  #owlMsgs{min-height:0}`;
  document.head.append(css);

  const handles = {};
  for (const [k, label] of [['l', '拖曳調整寬度'], ['t', '拖曳調整高度'], ['c', '拖曳調整視窗大小(也可用方向鍵)']]) {
    const h = document.createElement('div');
    h.className = 'owl-h owl-h' + k; h.title = label;
    panel.append(h); handles[k] = h;
  }
  handles.c.tabIndex = 0; handles.c.setAttribute('role', 'button'); handles.c.setAttribute('aria-label', '調整問答視窗大小');

  const maxBtn = document.createElement('button');
  maxBtn.type = 'button'; maxBtn.id = 'owlMax'; maxBtn.className = 'btn btn-sm text-white me-1';
  close.before(maxBtn);

  const view = () => ({ w: document.documentElement.clientWidth, h: window.innerHeight });
  function apply() {
    const v = view(), s = panel.style;
    panel.classList.toggle('owl-max', !!saved.max);
    maxBtn.textContent = saved.max ? '🗗' : '⛶';
    maxBtn.title = saved.max ? '還原大小' : '放大到全螢幕';
    maxBtn.setAttribute('aria-label', maxBtn.title);
    if (saved.max) {
      Object.assign(s, { right: GAP + 'px', bottom: GAP + 'px', width: v.w - GAP * 2 + 'px', height: v.h - GAP * 2 + 'px', maxWidth: 'none', maxHeight: 'none' });
      return;
    }
    s.right = s.bottom = '';
    if (!saved.w) { s.width = s.height = s.maxWidth = s.maxHeight = ''; return; }
    // 視窗變小時自動縮回畫面內,但保留使用者設定值
    const css0 = getComputedStyle(panel);
    const maxW = v.w - parseFloat(css0.right) - GAP, maxH = v.h - parseFloat(css0.bottom) - GAP;
    Object.assign(s, { maxWidth: 'none', maxHeight: 'none', width: Math.max(Math.min(saved.w, maxW), Math.min(MIN_W, maxW)) + 'px', height: Math.max(Math.min(saved.h, maxH), Math.min(MIN_H, maxH)) + 'px' });
  }
  function resize(w, h) {
    const v = view(), css0 = getComputedStyle(panel);
    saved.w = Math.round(Math.max(MIN_W, Math.min(w, v.w - parseFloat(css0.right) - GAP)));
    saved.h = Math.round(Math.max(MIN_H, Math.min(h, v.h - parseFloat(css0.bottom) - GAP)));
    apply();
  }

  for (const [k, h] of Object.entries(handles)) {
    h.addEventListener('pointerdown', (e) => {
      if (e.button) return;
      e.preventDefault();
      const r = panel.getBoundingClientRect(), x = e.clientX, y = e.clientY;
      try { h.setPointerCapture(e.pointerId); } catch (er) { /* 舊瀏覽器 */ }
      panel.classList.add('owl-drag');
      const move = (m) => resize(k === 't' ? r.width : r.width + (x - m.clientX), k === 'l' ? r.height : r.height + (y - m.clientY));
      const end = () => { panel.classList.remove('owl-drag'); h.removeEventListener('pointermove', move); h.removeEventListener('pointerup', end); h.removeEventListener('pointercancel', end); store(); };
      h.addEventListener('pointermove', move); h.addEventListener('pointerup', end); h.addEventListener('pointercancel', end);
    });
    h.addEventListener('dblclick', () => { saved = {}; store(); apply(); }); // 雙擊邊框回到預設大小
  }
  handles.c.addEventListener('keydown', (e) => {
    const d = { ArrowLeft: [30, 0], ArrowRight: [-30, 0], ArrowUp: [0, 30], ArrowDown: [0, -30] }[e.key];
    if (!d) return;
    e.preventDefault();
    const r = panel.getBoundingClientRect();
    resize(r.width + d[0], r.height + d[1]); store();
  });
  maxBtn.addEventListener('click', () => { saved.max = !saved.max; store(); apply(); });
  addEventListener('resize', apply);
  // 面板打開時才算得到實際位置
  new MutationObserver(() => { if (panel.classList.contains('open')) apply(); }).observe(panel, { attributes: true, attributeFilter: ['class'] });
  apply();
})();
