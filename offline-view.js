/* 離線版首頁(打包進 ZIP 的 index.html)。版面、按鈕、操作方式都要和線上網頁一致:
   改了線上的首頁卡片、預覽視窗或參考答案面板,這裡要一起改。不依賴任何網路資源 */
(function () {
  'use strict';

  const CSS = [
    // 基本與按鈕(對應線上使用的 Bootstrap 外觀)
    '*{box-sizing:border-box}body{margin:0;font:16px/1.5 system-ui,-apple-system,"PingFang TC","Microsoft JhengHei",sans-serif;background:#fff;color:#212529}body.pv-open{overflow:hidden}[hidden]{display:none!important}',
    '.btn,.grp button{font:inherit;font-size:14px;line-height:1.5;background:#fff;color:#6c757d;border:1px solid #6c757d;border-radius:6px;padding:3px 9px;cursor:pointer;text-decoration:none;white-space:nowrap}.btn:hover,.grp button:hover:not(:disabled){background:#6c757d;color:#fff}.grp button:disabled{opacity:.45;cursor:default}',
    '.grp{display:inline-flex}.grp button{border-radius:0;margin-left:-1px;font-variant-numeric:tabular-nums}.grp button:first-child{border-radius:6px 0 0 6px;margin-left:0}.grp button:last-child{border-radius:0 6px 6px 0}.grp button[aria-pressed=true]{background:#5b3a1e;color:#fff;border-color:#5b3a1e}.now{min-width:60px}:focus-visible{outline:3px solid #86b7fe;outline-offset:1px}',
    // 首頁:深色導覽列 + 卡片格線
    '.wrap{width:100%;max-width:1320px;margin:0 auto;padding:0 12px}.top{position:sticky;top:0;z-index:3;background:#212529;color:#fff;padding:8px 0}.top .wrap{display:flex;align-items:center;gap:6px 16px;flex-wrap:wrap}.brand{font-size:20px}.off{font-size:12px;border:1px solid #ffc107;color:#ffc107;border-radius:99px;padding:0 8px}#cats{display:flex;flex-wrap:wrap;gap:2px 16px;margin-right:auto}#cats a{color:rgba(255,255,255,.58);text-decoration:none}#cats a:hover{color:#fff}#q{font:inherit;font-size:14px;padding:4px 8px;border-radius:6px;border:1px solid #495057;background:#fff;width:220px}',
    'main.wrap{padding-bottom:48px}#info{color:#6c757d;font-size:13px;margin-top:12px}main h2{font-size:32px;font-weight:500;margin:36px 0 16px;border-bottom:1px solid #dee2e6;padding-bottom:8px;scroll-margin-top:70px}.row{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px}@media(max-width:1199px){.row{grid-template-columns:repeat(2,minmax(0,1fr))}}@media(max-width:767px){.row{grid-template-columns:minmax(0,1fr)}}',
    '.card{border:1px solid rgba(0,0,0,.175);border-radius:6px;box-shadow:0 2px 4px rgba(0,0,0,.075);overflow:hidden}.ch{display:flex;justify-content:space-between;align-items:flex-start;gap:8px;padding:8px 16px;background:rgba(33,37,41,.03);border-bottom:1px solid rgba(0,0,0,.175);font-weight:700;word-break:break-all}.badge{flex:none;background:#6c757d;color:#fff;font-size:12px;border-radius:6px;padding:2px 8px}.f{display:block;padding:8px 16px;border-bottom:1px solid #dee2e6;color:#495057;text-decoration:none;word-break:break-all}.f:hover{background:#f8f9fa}.cb{padding:16px}.muted{color:#6c757d;font-size:14px;margin-bottom:8px}.th{display:flex;flex-wrap:wrap;gap:4px}.th a{position:relative;display:block;line-height:0}.thumb{width:64px;height:64px;object-fit:cover;border-radius:4px;border:1px solid #ddd}.thumb:hover{transform:scale(1.08)}.hit{display:block;font-size:12px;color:#6c757d}.star{font-size:12px;color:#b45309;background:#fff3d6;border-radius:99px;padding:1px 8px;margin-left:8px;white-space:nowrap}.th .star{position:absolute;right:1px;top:1px;margin:0;padding:0 3px;line-height:16px}',
    // 預覽視窗(對應線上的 modal-xl)
    '#pv{display:none;position:fixed;inset:0;z-index:9;background:rgba(0,0,0,.5);align-items:center;justify-content:center}#box{width:min(1140px,calc(100% - 16px));height:92vh;height:92dvh;background:#fff;border-radius:8px;display:flex;flex-direction:column;overflow:hidden}#pv.full #box{width:100%;height:100%;border-radius:0}',
    '#bar{display:flex;gap:8px;align-items:center;flex-wrap:wrap;padding:8px 12px;border-bottom:1px solid #dee2e6}#title{margin:0;font-size:16px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;max-width:100%}#count{font-size:14px;color:#6c757d}.sp{flex:1}#ab{background:linear-gradient(90deg,#f59e0b,#ea580c);border:0;color:#fff;font-weight:600}#ab[aria-pressed=true]{box-shadow:0 0 0 3px rgba(245,158,11,.45)}#x{border:0;background:none;font-size:22px;line-height:1;color:#555;cursor:pointer;padding:2px 6px}',
    '#split{flex:1;display:flex;min-height:0;position:relative}#left{flex:1;min-width:0;position:relative;background:#212529}#body{position:absolute;inset:0;overflow:auto}#stage{position:relative;margin:0 auto;overflow:hidden}#stage img{position:absolute;left:50%;top:50%;max-width:none;user-select:none}#body iframe{width:100%;height:100%;border:0;background:#fff}#body pre{white-space:pre-wrap;word-break:break-word;overflow-wrap:anywhere;background:#fff;margin:0;padding:16px 56px;min-height:100%;font:15px/1.65 ui-monospace,Menlo,"PingFang TC",monospace}#body video,#body audio{display:block;margin:40px auto;max-width:96%;max-height:80vh}',
    '.nav{position:absolute;top:50%;transform:translateY(-50%);width:38px;height:38px;border-radius:50%;border:0;background:#f8f9fa;color:#000;font-size:20px;line-height:1;cursor:pointer;box-shadow:0 1px 6px rgba(0,0,0,.35);z-index:2}#prev{left:8px}#next{right:8px}',
    // 參考答案面板:與線上相同的配色、把手、按鈕
    '#ap{display:none;position:relative;flex:0 0 var(--ans-w,min(48%,620px));min-width:0;flex-direction:column;background:#fbf9f5;border-left:2px solid #c9a46a;min-height:0}#pv.ans #ap{display:flex}#pv.amax #left{display:none}#pv.amax #ap{flex:1 1 auto}',
    '#grip{position:absolute;left:-7px;top:0;bottom:0;width:14px;cursor:col-resize;touch-action:none;z-index:3}#grip::before{content:"";position:absolute;left:5px;top:0;bottom:0;width:4px}#grip::after{content:"⋮";position:absolute;left:0;top:50%;transform:translateY(-50%);width:14px;height:54px;border-radius:7px;background:#c9a46a;color:#fff;font:700 18px/54px sans-serif;text-align:center}#grip:hover::before,#grip:focus-visible::before,#pv.drag #grip::before{background:#f59e0b}#grip:focus-visible{outline:none}#grip:focus-visible::after{outline:3px solid #f59e0b}#pv.amax #grip{left:0}#pv.drag{user-select:none;cursor:col-resize}#pv.drag #body *,#pv.drag #alist{pointer-events:none}',
    '#ah{display:flex;gap:6px;align-items:center;flex-wrap:wrap;padding:8px 10px 8px 14px;border-bottom:1px solid #e6dccb;background:#fff}.push{margin-left:auto}#alist{flex:1;overflow:auto;padding:12px;min-height:0;font-size:14.5px}#alist .om{max-width:none;margin:0;padding:0;border:0;background:none;white-space:normal;font-size:14.5px}',
    '.qa{background:#fff;border:1px solid #e6dccb;border-radius:10px;padding:10px 12px;margin-bottom:10px}.qa h6{margin:0 0 6px;font-size:16px;color:#5b3a1e;font-weight:700}.qa details{margin-top:8px;border-top:1px dashed #d9cfbf;padding-top:6px}.qa summary{cursor:pointer;color:#9a5b13;font-weight:600;user-select:none}.qa-q{background:#f6f1e7;border-left:4px solid #c9a46a;border-radius:0 8px 8px 0;padding:7px 10px;margin-bottom:8px}.qa-q-tag{display:inline-block;font-size:12px;font-weight:700;color:#6b4e1e;border:1px solid #c9a46a;border-radius:99px;padding:0 9px;margin-bottom:3px}.qa .qa-fix{border:2px solid #157347;background:#eaf7ef;border-radius:8px;padding:8px 10px;margin-bottom:6px}.qa .qa-fix-tag{display:inline-block;background:#157347;color:#fff;border-radius:99px;padding:1px 10px;font-size:12px;font-weight:700;margin-bottom:4px}.qa .qa-ai summary{color:#8a6d3b;font-weight:400;font-size:12.5px}.qa .qa-ai>div{opacity:.75}.an{font-size:12.5px;border-radius:8px;padding:7px 10px;margin-bottom:10px;background:#fff7e0;border:1px solid #f0d58a;color:#6b4e00}.raw{white-space:pre-wrap;word-break:break-word}',
    // 左側公司清單(對應線上的 sidebar.js)
    '#kgside{position:fixed;top:0;bottom:0;left:0;width:260px;z-index:8;background:#f6f7f9;border-right:1px solid #dee2e6;overflow-y:auto;overscroll-behavior:contain;padding:6px 0 32px;transform:translateX(-100%);visibility:hidden}body.kgs-open #kgside{transform:none;visibility:visible}#kgside h6{font-size:16px;margin:14px 16px 6px}#kgside a{display:block;padding:5px 16px;color:#3b5bdb;text-decoration:none;font-size:15px;line-height:1.45;word-break:break-word;border-left:3px solid transparent}#kgside a:hover{background:#e9ecf5;text-decoration:underline}#kgside a.on{background:#e2e8fb;border-left-color:#3b5bdb;font-weight:700}#kgside .muted{margin:14px 16px}#kgsbtn{color:#f8f9fa;background:none;border-color:#f8f9fa}.ch{transition:background-color .4s}.card.kgs-hit .ch{background:#ffe39a}@media(min-width:992px){body.kgs-open{padding-left:260px}}@media(max-width:991.98px){#kgside{width:min(300px,84vw);box-shadow:0 0 30px rgba(0,0,0,.35)}}',
    '@media(max-width:820px){#box{width:100%;height:100%;border-radius:0}#grip,#amax,#full{display:none}#pv.ans #left{display:none}#pv.ans #ap{flex:1 1 auto}#q{width:100%}}',
  ].join('\n');

  const group = (id, buttons) => '<span class="grp"' + (id ? ' id="' + id + '"' : '') + '>' + buttons + '</span>';
  const button = (id, text, title, cls) => '<button type="button" id="' + id + '"' + (cls ? ' class="' + cls + '"' : '') + (title ? ' title="' + title + '" aria-label="' + title + '"' : '') + '>' + text + '</button>';
  const MARKUP = '<nav class="top"><div class="wrap"><button type="button" id="kgsbtn" class="btn" aria-controls="kgside">☰ 公司清單</button><span class="brand">試後複習網</span><span class="off">離線版</span><span id="cats"></span><input id="q" type="search" placeholder="搜尋公司/職稱/題目文字…" aria-label="搜尋"></div></nav>' +
    '<nav id="kgside" aria-label="公司清單"></nav><main class="wrap"><div id="info"></div><div id="main"></div></main>' +
    '<div id="pv"><div id="box" role="dialog" aria-modal="true" aria-labelledby="title"><div id="bar"><h6 id="title"></h6><span id="count"></span><span class="sp"></span>' +
    group('fzDoc', button('dm', 'A−', '縮小字體') + button('dz', '一般', '回到一般大小', 'now') + button('da', 'A+', '放大字體') + button('dx', '最大', '字體放到最大')) +
    group('zc', button('zo', '−', '縮小') + button('zf', '100%', '符合視窗', 'now') + button('zi', '+', '放大') + button('rl', '↺ 左轉', '向左轉 90 度(鍵盤 L)') + button('rr', '↻ 右轉', '向右轉 90 度(鍵盤 R)')) +
    button('ab', '✨ 參考答案', '', 'btn') + '<a id="open" class="btn" target="_blank" rel="noopener">新分頁開啟</a>' + button('full', '⛶ 全螢幕', '', 'btn') + button('x', '✕', '關閉') + '</div>' +
    '<div id="split"><div id="left"><div id="body"></div>' + button('prev', '‹', '上一個', 'nav') + button('next', '›', '下一個', 'nav') + '</div>' +
    '<aside id="ap" aria-label="參考答案"><div id="grip" role="separator" tabindex="0" aria-orientation="vertical" aria-label="調整參考答案寬度(左右方向鍵)" title="左右拖曳調整寬度;雙擊回預設大小"></div>' +
    '<div id="ah"><b>✨ 參考答案</b>' + group('', button('am', 'A−', '縮小答案字體') + button('az', '一般', '答案回到一般大小', 'now') + button('aa', 'A+', '放大答案字體') + button('ax2', '最大', '答案字體放到最大')) +
    button('ax', '展開全部詳答', '', 'btn') + button('copy', '複製', '', 'btn') + button('amax', '⛶ 放到最大', '', 'btn push') + button('ac', '✕', '關閉參考答案', 'btn') + '</div><div id="alist"></div></aside></div></div></div>';

  // 這個函式會原樣寫進離線首頁執行,不可引用外層變數
  function offlineApp() {
    const $ = (i) => document.getElementById(i);
    const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
    const url = (p) => p.split('/').map(encodeURIComponent).join('/');
    const base = (p) => p.split('/').pop();
    const inner = (p) => p.split('/').slice(2).join('/') || base(p); // 分類/公司 之後的部分
    const ext = (p) => p.split('.').pop().toLowerCase();
    const IMAGES = ['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp'];
    const keep = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* 有些瀏覽器的本機檔案不能儲存 */ } };
    const kept = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v === null ? d : v; } catch (e) { return d; } };
    let list = [], at = 0, zoom = 1, wantAns = false;

    const answered = Object.keys(D.ans || {}).length;
    $('info').textContent = '離線版 · ' + D.tree.length + ' 個資料夾 · ' + (answered ? '✨ ' + answered + ' 個檔案附參考答案 · ' : '') + '打包日期 ' + D.when;
    const ansText = (p) => (D.ans[p] ? D.ans[p].parts.map((x) => x.answer).join('\n') : '');

    /* ---------- 首頁 ---------- */
    const cats = [...new Set(D.tree.map((u) => u.cat))];
    cats.forEach((c, i) => { const a = el('a', '', c); a.href = '#cat' + i; $('cats').append(a); });
    const icon = (p) => ({ pdf: '📕', txt: '📄', csv: '📊', xlsx: '📊', docx: '📝', doc: '📝', pptx: '📽️', mp4: '🎬', m4a: '🎵', mp3: '🎵' }[ext(p)] || '📄');
    function draw(term) {
      const main = $('main'), side = $('kgside');
      main.textContent = ''; side.textContent = '';
      let found = 0;
      cats.forEach((cat, ci) => {
        const row = el('div', 'row'), links = [];
        D.tree.filter((u) => u.cat === cat).forEach((u) => {
          const nameHit = !term || (u.name + ' ' + u.cat).toLowerCase().includes(term);
          const hits = {};
          if (term) u.items.forEach((i) => {
            const t = D.search[i.p] || D.texts[i.p] || '';
            const k = t.toLowerCase().indexOf(term);
            const a = ansText(i.p), k2 = a.toLowerCase().indexOf(term);
            if (k >= 0) hits[i.p] = '…' + t.slice(Math.max(0, k - 30), k + 70).replace(/\s+/g, ' ') + '…';
            else if (k2 >= 0) hits[i.p] = '參考答案:…' + a.slice(Math.max(0, k2 - 30), k2 + 70).replace(/\s+/g, ' ') + '…';
            else if (inner(i.p).toLowerCase().includes(term)) hits[i.p] = '';
          });
          if (!nameHit && !Object.keys(hits).length) return;
          found++;
          const items = nameHit ? u.items : u.items.filter((i) => i.p in hits);
          const card = el('div', 'card'), head = el('div', 'ch');
          head.append(el('span', '', u.name), el('span', 'badge', u.items.filter((i) => !i.img).length + ' 檔 / ' + u.items.filter((i) => i.img).length + ' 圖'));
          card.append(head);
          const th = el('div', 'th');
          items.forEach((i) => {
            const l = el('a', i.img ? '' : 'f'); l.href = url(i.p);
            if (i.img) {
              const m = el('img', 'thumb'); m.loading = 'lazy'; m.src = url(i.p); m.alt = base(i.p); m.title = hits[i.p] || inner(i.p);
              l.append(m); if (D.ans[i.p]) l.append(el('span', 'star', '✨')); th.append(l);
            } else {
              l.append(icon(i.p) + ' ' + inner(i.p));
              if (D.ans[i.p]) l.append(el('span', 'star', '✨ 有參考答案'));
              if (hits[i.p]) l.append(el('span', 'hit', hits[i.p]));
              card.append(l);
            }
            l.addEventListener('click', (e) => { if (e.metaKey || e.ctrlKey) return; e.preventDefault(); list = items; at = items.indexOf(i); open(u); });
            l.kgUnit = u;
          });
          if (th.children.length) { const b = el('div', 'cb'); b.append(el('div', 'muted', '題目圖片'), th); card.append(b); }
          row.append(card);
          links.push(sideLink(card, cat + '/' + u.name, u.name));
        });
        if (!row.children.length) return;
        const h = el('h2', '', cat); h.id = 'cat' + ci;
        main.append(h, row);
        side.append(el('h6', '', cat), ...links);
      });
      if (!found) { main.append(el('p', '', '找不到符合的內容')); side.append(el('div', 'muted', '找不到符合的公司')); }
    }
    let unit = '';

    /* ---------- 左側公司清單(和線上相同) ---------- */
    const wide = matchMedia('(min-width:992px)');
    const sideOpen = (v) => { document.body.classList.toggle('kgs-open', v); $('kgsbtn').setAttribute('aria-expanded', v); };
    const sideDefault = () => sideOpen(wide.matches && kept('kgSide', true));
    let picked = '', hit = null, hitTimer = 0;
    function sideLink(card, key, name) {
      const a = el('a', key === picked ? 'on' : '', name);
      a.href = '#';
      a.addEventListener('click', (e) => {
        e.preventDefault();
        picked = key;
        $('kgside').querySelectorAll('a.on').forEach((x) => x.classList.remove('on'));
        a.classList.add('on');
        if (!wide.matches) sideOpen(false);
        card.style.scrollMarginTop = document.querySelector('.top').offsetHeight + 12 + 'px';
        card.scrollIntoView({ block: 'start' });
        clearTimeout(hitTimer);
        if (hit) hit.classList.remove('kgs-hit');
        hit = card;
        card.classList.add('kgs-hit');
        hitTimer = setTimeout(() => card.classList.remove('kgs-hit'), 2000);
      });
      return a;
    }
    $('kgsbtn').onclick = () => { const v = !document.body.classList.contains('kgs-open'); sideOpen(v); if (wide.matches) keep('kgSide', v); };
    wide.addEventListener('change', sideDefault);
    // 窄螢幕:點清單以外的地方或按 Esc 關閉
    document.addEventListener('click', (e) => { if (!wide.matches && !$('kgside').contains(e.target) && !$('kgsbtn').contains(e.target)) sideOpen(false); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !wide.matches) sideOpen(false); });
    sideDefault();

    /* ---------- 字體大小(和線上相同的級距) ---------- */
    const STEPS = [0.8, 0.9, 1, 1.15, 1.3, 1.5, 1.75, 2, 2.5, 3], MAX = STEPS[STEPS.length - 1];
    function fontControl(key, minus, now, plus, max, apply) {
      let v = kept(key, 1);
      if (!STEPS.includes(v)) v = 1;
      const sync = () => {
        $(now).textContent = v === 1 ? '一般' : Math.round(v * 100) + '%';
        $(minus).disabled = v === STEPS[0]; $(plus).disabled = v === MAX; $(max).setAttribute('aria-pressed', v === MAX);
        apply(v);
      };
      const set = (n) => { v = n; keep(key, v); sync(); };
      $(minus).onclick = () => set(STEPS[Math.max(0, STEPS.indexOf(v) - 1)]);
      $(plus).onclick = () => set(STEPS[Math.min(MAX === v ? STEPS.length - 1 : STEPS.indexOf(v) + 1, STEPS.length - 1)]);
      $(now).onclick = () => set(1);
      $(max).onclick = () => set(v === MAX ? 1 : MAX);
      sync();
      return sync;
    }
    let docScale = 1, ansScale = 1;
    const applyDoc = () => { const pre = $('body').querySelector('pre'); if (pre) pre.style.fontSize = 15 * docScale + 'px'; };
    const applyAns = () => [...$('alist').children].forEach((c) => (c.style.zoom = ansScale));
    fontControl('fzDoc', 'dm', 'dz', 'da', 'dx', (v) => { docScale = v; applyDoc(); });
    fontControl('fzAns', 'am', 'az', 'aa', 'ax2', (v) => { ansScale = v; applyAns(); });

    /* ---------- 參考答案 ---------- */
    const rich = (md) => {
      if (window.owlMdNode) { const w = el('div', 'om'); w.append(window.owlMdNode(md)); return w; }
      return el('div', 'raw', md);
    };
    const RE_BRIEF = /^[ \t>*-]*\*{0,2}(?:簡答|最終答案)[:：]?\*{0,2}[:：]?[ \t]*/m;
    const RE_DETAIL = /^[ \t>*-]*\*{0,2}詳(?:細)?(?:解)?答[:：]?\*{0,2}[:：]?[ \t]*/m;
    const RE_QUESTION = /^[ \t>*-]*\*{0,2}題目(?:原文)?\*{0,2}[:：]\*{0,2}[:：]?[ \t]*/m;
    function splitQA(body) {
      let question = '';
      const t = body.match(RE_QUESTION);
      if (t) {
        const after = body.slice(t.index + t[0].length);
        const ends = [after.search(RE_DETAIL), after.search(RE_BRIEF)].filter((i) => i >= 0);
        if (ends.length) { const cut = Math.min.apply(null, ends); question = after.slice(0, cut).trim(); body = body.slice(0, t.index) + after.slice(cut); }
      }
      const d = body.match(RE_DETAIL), s = body.match(RE_BRIEF);
      if (!d) return { question, brief: body.trim(), detail: '' };
      if (s && s.index > d.index) {
        const before = body.slice(0, d.index).trim();
        return { question, brief: (before ? before + '\n\n' : '') + '**簡答:** ' + body.slice(s.index + s[0].length).trim(), detail: body.slice(d.index + d[0].length, s.index).trim() };
      }
      return { question, brief: body.slice(0, d.index).trim(), detail: body.slice(d.index + d[0].length).trim() };
    }
    function cards(answer, box, fixes, mode, isImage) {
      answer.split(/^(?=#{2,4}\s)/m).filter((b) => b.trim()).forEach((block) => {
        const card = el('div', 'qa');
        const m = block.match(/^#{2,4}\s+(.*)\n?([\s\S]*)$/);
        if (!m) { card.append(rich(block)); box.append(card); return; }
        card.append(el('h6', '', m[1].replace(/\*\*|`/g, '')));
        const q = splitQA(m[2]);
        if (q.question) {
          const asked = el('div', 'qa-q');
          asked.append(el('span', 'qa-q-tag', mode === 'vision' ? '題目' : isImage ? '題目(依圖片辨識文字整理,可能有錯字,請以原圖為準)' : '題目(依檔案抽出的文字整理,請以原檔為準)'), rich(q.question));
          card.append(asked);
        }
        const num = m[1].match(/第\s*(\d{1,3})\s*題/);
        const key = num ? '第' + num[1] + '題' : /重點整理/.test(m[1]) ? '重點整理' : null;
        const fix = key && fixes && fixes[key];
        let host = card;
        if (fix) {
          const good = el('div', 'qa-fix');
          good.append(el('span', 'qa-fix-tag', '✔ 人工修正的正確答案' + (fix.at ? ' · ' + fix.at : '')), rich(fix.answer));
          const ai = el('details', 'qa-ai');
          host = el('div');
          ai.append(el('summary', '', '⚠ 查看 AI 原本的答案(已被人工修正,可能是錯的)'), host);
          card.append(good, ai);
        }
        host.append(rich(q.brief));
        if (q.detail) { const d = el('details'); d.append(el('summary', '', '📖 看詳答'), rich(q.detail)); host.append(d); }
        box.append(card);
      });
    }
    function showAnswer(p) {
      const a = D.ans[p], box = $('alist');
      $('ab').hidden = !a;
      box.textContent = ''; box.scrollTop = 0;
      $('ax').textContent = '展開全部詳答';
      panel();
      if (!a) return;
      const f = a.parts[0];
      box.append(el('div', 'an', '⚠ 答案由 AI 產生,可能有錯,重要題目請自行查證。(' + (f.mode === 'vision' ? '直接看圖解題' : '依抽取/OCR 的文字解題') + ',模型 ' + f.model + ')'));
      if (a.parts.length < a.total) box.append(el('div', 'an', '這個檔案共分 ' + a.total + ' 部分,打包時只解出前 ' + a.parts.length + ' 部分。'));
      a.parts.forEach((x, i) => {
        if (a.total > 1) box.append(el('div', 'muted', '— 第 ' + (i + 1) + ' / ' + a.total + ' 部分 —'));
        if (x.note) box.append(el('div', 'an', x.note));
        cards(x.answer, box, a.fix, x.mode, IMAGES.includes(ext(p)));
        if (x.truncated) box.append(el('div', 'an', '這部分的回答太長被截斷,最後一題可能不完整。'));
      });
      applyAns();
      $('ax').disabled = !box.querySelector('details');
    }

    /* ---------- 版面:寬度、放到最大、全螢幕(和線上相同) ---------- */
    const size = kept('pvSize', {}) || {};
    const wideScreen = () => innerWidth > 820;
    let waiting = false;
    const refit = () => { if (waiting) return; waiting = true; setTimeout(() => { waiting = false; fit(); }, 40); };
    function panel() {
      const on = wantAns && !!(list[at] && D.ans[list[at].p]);
      $('pv').classList.toggle('ans', on);
      $('pv').classList.toggle('amax', on && !!size.max && wideScreen());
      $('pv').classList.toggle('full', !!size.full);
      $('ab').setAttribute('aria-pressed', on);
      $('amax').textContent = size.max ? '🗗 還原' : '⛶ 放到最大';
      $('full').textContent = size.full ? '🗗 還原視窗' : '⛶ 全螢幕';
      if (size.w && wideScreen()) $('ap').style.setProperty('--ans-w', Math.max(300, Math.min(size.w, ($('split').clientWidth || innerWidth) - 240)) + 'px');
      else $('ap').style.removeProperty('--ans-w');
      $('grip').setAttribute('aria-valuenow', String($('ap').offsetWidth));
      refit();
    }
    function setWidth(w) { size.max = false; size.w = Math.round(Math.max(300, Math.min(w, $('split').clientWidth - 240))); panel(); }
    $('grip').addEventListener('pointerdown', (e) => {
      if (e.button) return;
      e.preventDefault();
      const g = $('grip'), right = $('split').getBoundingClientRect().right, from = e.clientX;
      try { g.setPointerCapture(e.pointerId); } catch (er) { /* 舊瀏覽器 */ }
      let moved = false;
      const move = (m) => { if (!moved && Math.abs(m.clientX - from) < 3) return; moved = true; $('pv').classList.add('drag'); setWidth(right - m.clientX); };
      const end = () => { $('pv').classList.remove('drag'); g.removeEventListener('pointermove', move); g.removeEventListener('pointerup', end); g.removeEventListener('pointercancel', end); if (moved) keep('pvSize', size); refit(); };
      g.addEventListener('pointermove', move); g.addEventListener('pointerup', end); g.addEventListener('pointercancel', end);
    });
    $('grip').addEventListener('dblclick', () => { delete size.w; size.max = false; keep('pvSize', size); panel(); });
    $('grip').addEventListener('keydown', (e) => {
      const d = { ArrowLeft: 40, ArrowRight: -40 }[e.key];
      if (!d) return;
      e.preventDefault(); e.stopPropagation(); // 不要同時切到上一個/下一個檔案
      setWidth($('ap').offsetWidth + d); keep('pvSize', size);
    });
    $('amax').onclick = () => { size.max = !size.max; keep('pvSize', size); panel(); };
    $('full').onclick = () => { size.full = !size.full; keep('pvSize', size); panel(); };
    const toggleAns = () => { if ($('ab').hidden) return; wantAns = !$('pv').classList.contains('ans'); panel(); };

    /* ---------- 預覽 ---------- */
    function open(u) {
      if (u) unit = u.name;
      $('pv').style.display = 'flex';
      document.body.classList.add('pv-open');
      show();
    }
    function show() {
      const p = list[at].p, e = ext(p), b = $('body');
      b.textContent = ''; zoom = 1;
      $('title').textContent = unit + ' / ' + base(p);
      $('count').textContent = (at + 1) + '/' + list.length;
      $('open').href = url(p);
      const isImg = IMAGES.includes(e), isText = !isImg && p in D.texts;
      $('zc').hidden = !isImg;
      $('fzDoc').hidden = !isText;
      if (isImg) {
        const s = el('div'); s.id = 'stage';
        const m = el('img'); m.id = 'im'; m.alt = base(p); m.draggable = false; m.onload = fit; m.src = url(p);
        m.ondblclick = () => setZoom(zoom > 1.01 ? 1 : 2.5);
        s.append(m); b.append(s);
      } else if (isText) { b.append(el('pre', '', D.texts[p].replace(/^\uFEFF/, ''))); applyDoc(); }
      else if (e === 'pdf') { const f = el('iframe'); f.src = url(p); b.append(f); }
      else if (['mp4', 'mov', 'm4a', 'mp3'].includes(e)) { const v = el(e === 'mp4' || e === 'mov' ? 'video' : 'audio'); v.controls = true; v.src = url(p); b.append(v); }
      else b.append(el('pre', '', '此格式無法在瀏覽器直接顯示,請按上方「新分頁開啟」用對應軟體開啟。' + (D.search[p] ? '\n\n──── 以下是抽取出的文字 ────\n\n' + D.search[p] : '')));
      showAnswer(p);
    }
    // 依旋轉角度算出實際占用的寬高;zoom 是相對於「整張放得進視窗」的倍率
    function fit() {
      const m = $('im'); if (!m || !m.naturalWidth) return;
      const deg = list[at].rot || 0, turned = deg % 180 !== 0, w = m.naturalWidth, h = m.naturalHeight, b = $('body');
      if (!b.clientWidth) return;
      const rw = turned ? h : w, rh = turned ? w : h;
      const k = (Math.min(b.clientWidth / rw, b.clientHeight / rh, 1) || 1) * zoom;
      const s = $('stage');
      s.style.width = Math.floor(rw * k) + 'px'; s.style.height = Math.floor(rh * k) + 'px';
      m.style.width = w * k + 'px'; m.style.height = h * k + 'px';
      m.style.transform = 'translate(-50%,-50%) rotate(' + deg + 'deg)';
      m.style.cursor = zoom > 1 ? 'grab' : 'zoom-in';
      $('zf').textContent = Math.round(zoom * 100) + '%';
    }
    function setZoom(z) {
      const b = $('body');
      const cx = (b.scrollLeft + b.clientWidth / 2) / Math.max(1, b.scrollWidth), cy = (b.scrollTop + b.clientHeight / 2) / Math.max(1, b.scrollHeight);
      zoom = Math.min(8, Math.max(0.2, z)); fit();
      b.scrollLeft = cx * b.scrollWidth - b.clientWidth / 2; b.scrollTop = cy * b.scrollHeight - b.clientHeight / 2;
    }
    $('body').addEventListener('wheel', (e) => { if (!$('im')) return; e.preventDefault(); setZoom(zoom * (e.deltaY < 0 ? 1.15 : 1 / 1.15)); }, { passive: false });
    $('body').addEventListener('mousedown', (e) => {
      if (!$('im') || e.button) return;
      const b = $('body'), from = { x: e.clientX, y: e.clientY, l: b.scrollLeft, t: b.scrollTop };
      const move = (m) => { b.scrollLeft = from.l - (m.clientX - from.x); b.scrollTop = from.t - (m.clientY - from.y); };
      const up = () => { removeEventListener('mousemove', move); removeEventListener('mouseup', up); };
      addEventListener('mousemove', move); addEventListener('mouseup', up);
    });
    const turn = (d) => { if (!$('im')) return; list[at].rot = ((list[at].rot || 0) + d + 360) % 360; zoom = 1; fit(); };
    const close = () => { $('pv').style.display = 'none'; $('body').textContent = ''; document.body.classList.remove('pv-open'); wantAns = false; };
    const step = (d) => { at = (at + d + list.length) % list.length; show(); };
    $('x').onclick = close;
    // 只有在背景按下並放開才關閉;從視窗內拖到外面放開不算
    let downOutside = false;
    $('pv').addEventListener('mousedown', (e) => (downOutside = e.target === $('pv')));
    $('pv').addEventListener('click', (e) => { if (downOutside && e.target === $('pv')) close(); });
    $('prev').onclick = () => step(-1);
    $('next').onclick = () => step(1);
    $('zi').onclick = () => setZoom(zoom * 1.25);
    $('zo').onclick = () => setZoom(zoom / 1.25);
    $('zf').onclick = () => { zoom = 1; fit(); };
    $('rl').onclick = () => turn(-90);
    $('rr').onclick = () => turn(90);
    $('ab').onclick = toggleAns;
    $('ac').onclick = toggleAns;
    $('ax').onclick = () => { const all = [...$('alist').querySelectorAll('details:not(.qa-ai)')], on = all.some((d) => !d.open); all.forEach((d) => (d.open = on)); $('ax').textContent = on ? '收合全部詳答' : '展開全部詳答'; };
    $('copy').onclick = () => {
      const text = ansText(list[at].p), done = (ok) => { $('copy').textContent = ok ? '已複製 ✓' : '複製失敗'; setTimeout(() => ($('copy').textContent = '複製'), 1800); };
      const old = () => { const t = el('textarea'); t.value = text; document.body.append(t); t.select(); let ok = false; try { ok = document.execCommand('copy'); } catch (e) { /* 不支援 */ } t.remove(); done(ok); };
      if (navigator.clipboard) navigator.clipboard.writeText(text).then(() => done(true), old); else old();
    };
    addEventListener('resize', panel);
    addEventListener('keydown', (e) => {
      if ($('pv').style.display !== 'flex' || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
      if (e.key === 'Escape') close(); if (e.key === 'ArrowLeft') step(-1); if (e.key === 'ArrowRight') step(1);
      if (e.key === 'r' || e.key === 'R') turn(90); if (e.key === 'l' || e.key === 'L') turn(-90);
      if (e.key === 'a' || e.key === 'A') toggleAns();
    });
    $('q').addEventListener('input', (e) => draw(e.target.value.trim().toLowerCase()));
    draw('');
  }

  window.kgOfflinePage = function (tree, texts, search, when, ans, renderer) {
    const json = JSON.stringify({ tree, texts, search, ans: ans || {}, when: when.toLocaleDateString() }).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
    return '<!DOCTYPE html>\n<html lang="zh-Hant"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>試後複習網(離線版)</title><style>' + CSS +
      '</style></head><body>' +
      (window.kgDisclaimer ? '<script>(' + window.kgDisclaimer.toString() + ')();<\/script>' : '') + MARKUP +
      (renderer ? '<script>' + renderer.replace(/<\/script/gi, '<\\/script') + '<\/script>' : '') +
      '<script>const D=' + json + ';(' + offlineApp.toString() + ')();<\/script></body></html>';
  };
})();
