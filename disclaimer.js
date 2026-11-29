/* 試後複習網：第一次進入時的「公開說明書」彈窗，勾選並按「進入」才能使用頁面。
   離線打包時 offline-view.js 會直接取用這個函式的原始碼，所以函式內不可引用外面的變數。
   聲明內容有改時，把 KEY 的 v1 改成 v2，所有人會重新看到。 */
window.kgDisclaimer = function () {
  'use strict';
  var KEY = 'kgDisclaimer:v1';
  var TEXT = [
    '以下資料來源皆來自網站公開文章或自願者分享，僅供學術研究與討論參考，請大家理性閱讀。',
    '另附 AI 分析解題，非標準答案；受免費模型限制，僅提供解題思路和索引。',
    '閱後請勿外流。'
  ];
  try { if (localStorage.getItem(KEY) === '1') return; } catch (e) { /* 不能記錄就每次顯示 */ }

  var d = document.createElement('dialog');
  d.id = 'dc';
  d.setAttribute('aria-labelledby', 'dc-title');
  d.style.cssText = 'box-sizing:border-box;background:#fff;color:#222;width:min(440px,calc(100vw - 32px));max-height:calc(100vh - 32px);overflow:auto;border:0;border-radius:12px;padding:24px;font:16px/1.7 system-ui,-apple-system,sans-serif;text-align:left;box-shadow:0 8px 40px rgba(0,0,0,.4)';
  d.innerHTML =
    '<style>#dc::backdrop{background:rgba(0,0,0,.75)}</style>' +
    '<h2 id="dc-title" style="margin:0 0 12px;font-size:20px;font-weight:700;color:#222">公開說明書</h2>' +
    TEXT.map(function (t) { return '<p style="margin:0 0 10px;color:#222">' + t + '</p>'; }).join('') +
    '<label style="display:flex;gap:8px;align-items:center;margin:16px 0;color:#222;cursor:pointer">' +
    '<input type="checkbox" id="dc-check" style="width:18px;height:18px;margin:0">我已詳閱公開說明書</label>' +
    '<button type="button" id="dc-enter" disabled style="width:100%;padding:12px;margin:0;border:0;border-radius:8px;font-size:16px;color:#fff;background:#aaa;cursor:not-allowed">進入</button>';
  document.body.appendChild(d);

  var root = document.documentElement, overflow = root.style.overflow, accepted = false;
  var check = d.querySelector('#dc-check'), btn = d.querySelector('#dc-enter');
  function open() {
    if (typeof d.showModal === 'function') d.showModal(); // 背景自動無法點擊與操作
    else { d.setAttribute('open', ''); d.style.position = 'fixed'; d.style.top = '16px'; d.style.zIndex = '2147483647'; d.style.outline = '100vmax solid rgba(0,0,0,.75)'; }
  }
  root.style.overflow = 'hidden';
  d.addEventListener('cancel', function (e) { e.preventDefault(); });
  d.addEventListener('close', function () { if (!accepted) open(); }); // 按 Esc 關不掉
  check.checked = false;
  check.addEventListener('change', function () {
    btn.disabled = !check.checked;
    btn.style.background = check.checked ? '#1f6feb' : '#aaa';
    btn.style.cursor = check.checked ? 'pointer' : 'not-allowed';
  });
  btn.addEventListener('click', function () {
    if (!check.checked) return;
    accepted = true;
    try { localStorage.setItem(KEY, '1'); } catch (e) { /* 略過 */ }
    root.style.overflow = overflow;
    d.remove();
  });
  open();
};
if (document.currentScript && document.currentScript.hasAttribute('data-show')) window.kgDisclaimer();
