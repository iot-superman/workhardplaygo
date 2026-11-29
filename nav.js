/* 首頁:依身分顯示按鈕(真正的權限檢查在伺服器),並回報預覽/打包事件 */
(function () {
  'use strict';
  if (location.protocol === 'file:') return;
  const report = (type, detail) => fetch('/api/event', { method: 'POST', headers: { 'X-KG': '1', 'Content-Type': 'application/json' }, body: JSON.stringify({ type, detail: String(detail).slice(0, 1500) }), keepalive: true }).catch(() => {});
  window.kgReport = report;
  document.addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest('main a.pv');
    if (a) report('preview', decodeURIComponent(a.getAttribute('href')));
  }, true);

  const upload = document.querySelector('nav a[href="upload.html"]');
  if (upload) upload.classList.add('d-none');
  fetch('/api/me').then((r) => (r.ok ? r.json() : null)).then((me) => {
    if (!me) return;
    const box = document.querySelector('nav .container');
    const group = document.createElement('div');
    group.className = 'd-flex align-items-center gap-2 me-2';
    const badge = document.createElement('span');
    badge.className = 'badge ' + (me.role === 'admin' ? 'text-bg-danger' : me.role === 'uploader' ? 'text-bg-success' : 'text-bg-secondary');
    badge.textContent = '身分:' + me.label;
    group.append(badge);
    if (upload && me.role !== 'viewer') upload.classList.remove('d-none');
    if (me.role === 'admin') {
      const a = document.createElement('a');
      a.className = 'btn btn-danger btn-sm text-nowrap'; a.href = 'admin.html'; a.textContent = '🛡️ 管理後台';
      group.append(a);
      // 塗銷工具只在管理者身分時載入(其他身分向伺服器要也拿不到)
      const redact = document.createElement('script');
      redact.src = 'redact-ui.js';
      document.body.append(redact);
    }
    const out = document.createElement('a');
    out.className = 'btn btn-outline-light btn-sm text-nowrap'; out.href = 'logout'; out.textContent = '登出';
    group.append(out);
    box.insertBefore(group, document.getElementById('q'));
    box.classList.add('flex-wrap', 'gap-1');
  }).catch(() => {});
})();
