/* 圖片預覽:左轉 / 右轉。只改變看到的畫面,不修改題庫裡的原檔;每張圖的方向記在這個瀏覽器 */
(function () {
  'use strict';
  const view = document.getElementById('pvb');
  const open = document.getElementById('pvo');
  const bar = document.getElementById('zc');
  const modal = document.getElementById('pvm');
  if (!view || !open || !bar || !modal || location.protocol === 'file:') return;
  const KEY = 'imgRot';
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { saved = {}; }
  const pathOf = (href) => { try { return decodeURIComponent(href).normalize('NFC'); } catch (e) { return href; } };
  window.kgRotation = (href) => saved[pathOf(href)] || 0;

  const mk = (id, text, title) => {
    const b = document.createElement('button');
    b.type = 'button'; b.id = id; b.className = 'btn btn-outline-secondary'; b.textContent = text; b.title = title;
    b.setAttribute('aria-label', title); b.style.whiteSpace = 'nowrap';
    bar.append(b); return b;
  };
  const left = mk('rotL', '↺ 左轉', '向左轉 90 度(鍵盤 L)');
  const right = mk('rotR', '↻ 右轉', '向右轉 90 度(鍵盤 R)');

  let blobUrl = '', token = 0;
  function show(img, href, deg) {
    const me = ++token;
    img.dataset.rot = String(deg);
    if (!deg) { img.src = href; return; } // 原本的縮放程式會在圖片載入後自動重新符合視窗
    const src = new Image();
    src.onload = () => {
      const turned = deg % 180 !== 0;
      const cv = document.createElement('canvas');
      cv.width = turned ? src.naturalHeight : src.naturalWidth;
      cv.height = turned ? src.naturalWidth : src.naturalHeight;
      const g = cv.getContext('2d');
      g.translate(cv.width / 2, cv.height / 2);
      g.rotate(deg * Math.PI / 180);
      g.drawImage(src, -src.naturalWidth / 2, -src.naturalHeight / 2);
      cv.toBlob((blob) => {
        if (me !== token || !blob || !img.isConnected) return;
        if (blobUrl) URL.revokeObjectURL(blobUrl);
        blobUrl = URL.createObjectURL(blob);
        img.src = blobUrl;
      }, /\.png$/i.test(pathOf(href)) ? 'image/png' : 'image/jpeg', 0.92);
    };
    src.src = href;
  }
  function turn(step) {
    const img = document.getElementById('zi');
    if (!img) return;
    const href = open.getAttribute('href'), key = pathOf(href);
    const deg = ((saved[key] || 0) + step + 360) % 360;
    if (deg) saved[key] = deg; else delete saved[key];
    try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch (e) { /* 無痕模式 */ }
    show(img, href, deg);
  }
  left.onclick = () => turn(-90);
  right.onclick = () => turn(90);
  document.addEventListener('keydown', (e) => {
    if (!modal.classList.contains('show') || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    if (!document.getElementById('zi')) return;
    if (e.key === 'r' || e.key === 'R') turn(90);
    if (e.key === 'l' || e.key === 'L') turn(-90);
  });
  // 第一次打開時視窗還在動畫中、量不到大小:等視窗出現後重新縮到看得到整張
  modal.addEventListener('shown.bs.modal', () => {
    const fit = document.getElementById('zp');
    if (document.getElementById('zi') && fit) fit.click();
  });
  // 換到另一張圖時,套用它之前記住的方向
  new MutationObserver(() => {
    const img = document.getElementById('zi');
    if (!img || img.dataset.rot !== undefined) return;
    const href = img.getAttribute('src');
    img.dataset.rot = '0';
    const deg = window.kgRotation(href);
    if (deg) show(img, href, deg);
  }).observe(view, { childList: true, subtree: true });
})();
