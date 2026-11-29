/* 勾選公司卡片 → 在瀏覽器內打包成可離線瀏覽的 ZIP */
(function () {
  'use strict';
  const cards = [...document.querySelectorAll('main .item')];
  if (!cards.length) return;
  const $ = (id) => document.getElementById(id);

  const css = document.createElement('style');
  css.textContent = `
  .ex-ck{width:1.15rem;height:1.15rem;margin:0 .5rem 0 0;vertical-align:-.2rem;cursor:pointer}
  .item .card{transition:box-shadow .2s,outline-color .2s;outline:3px solid transparent}
  .item.ex-on .card{outline-color:#0d6efd;box-shadow:0 .4rem 1rem rgba(13,110,253,.25)!important}
  #exbar{position:fixed;left:12px;bottom:12px;z-index:1040;background:#212529;color:#fff;border-radius:14px;padding:10px 14px;display:flex;gap:12px;align-items:center;flex-wrap:wrap;max-width:calc(100vw - 110px);box-shadow:0 6px 24px rgba(0,0,0,.3)}
  #exbar label,#extop label{cursor:pointer;user-select:none;margin:0}
  #extop+h2{margin-top:1rem!important}
  main{padding-bottom:7rem!important}
  #exov{position:fixed;inset:0;z-index:2000;background:rgba(0,0,0,.6);display:none;align-items:center;justify-content:center;padding:16px}
  #exbox{background:#fff;color:#212529;border-radius:16px;padding:22px;width:min(460px,100%);text-align:center}
  #exicon{font-size:46px;display:inline-block;animation:exbob 1s ease-in-out infinite}
  #exov.fin #exicon{animation:expop .5s ease}
  @keyframes exbob{50%{transform:translateY(-9px) rotate(8deg)}}
  @keyframes expop{50%{transform:scale(1.35)}}
  #exmsg{font-size:.85rem;color:#6c757d;word-break:break-all;min-height:2.6em}
  #exfail{max-height:110px;overflow:auto;text-align:left;font-size:.8rem}`;
  document.head.append(css);

  // 先記下每張卡片資料,再插入勾選框
  const units = cards.map((card) => {
    const title = card.querySelector('.card-header span');
    const name = title.textContent.trim();
    let h = card.parentElement.previousElementSibling;
    const cat = h ? h.textContent.trim() : '其他';
    const ck = document.createElement('input');
    ck.type = 'checkbox';
    ck.className = 'form-check-input ex-ck';
    ck.setAttribute('aria-label', '勾選 ' + name);
    title.prepend(ck);
    ck.addEventListener('change', sync);
    return { card, ck, name, cat, head: h };
  });

  const heads = [...new Set(units.map((u) => u.head))].filter(Boolean).map((h) => {
    const label = document.createElement('label');
    label.className = 'fs-6 fw-normal ms-3';
    const ck = document.createElement('input');
    ck.type = 'checkbox';
    ck.className = 'form-check-input ex-ck';
    label.append(ck, '本區全選');
    h.append(label);
    const list = units.filter((u) => u.head === h);
    ck.addEventListener('change', () => { list.filter(visible).forEach((u) => (u.ck.checked = ck.checked)); sync(); });
    return { ck, list };
  });

  // 頁面最上方:一次勾選所有分類的全部公司
  const top = document.createElement('div');
  top.id = 'extop';
  top.className = 'd-flex align-items-center flex-wrap gap-3 mt-4';
  top.innerHTML = '<label class="fs-5 fw-bold"><input type="checkbox" class="form-check-input ex-ck" id="extopck"><span id="extoplabel"></span></label><span id="extopcount" class="small text-muted" role="status"></span>';
  document.querySelector('main').prepend(top);

  const bar = document.createElement('div');
  bar.id = 'exbar';
  bar.innerHTML = '<label><input type="checkbox" class="form-check-input ex-ck" id="exall">全選</label><span id="excount" class="small"></span><label class="small d-none" id="exans-wrap" title="打包前先用 AI 解題,離線頁面裡也能看簡答和詳答"><input type="checkbox" class="form-check-input ex-ck" id="exans">✨ 內含參考答案</label><button type="button" class="btn btn-primary btn-sm" id="exgo">📦 打包下載 ZIP</button>';
  document.body.append(bar);
  const ov = document.createElement('div');
  ov.id = 'exov';
  ov.innerHTML = '<div id="exbox" role="dialog" aria-label="打包進度"><div id="exicon">📦</div><h5 id="extitle"></h5><div id="exsteps"></div><div class="progress my-2" style="height:18px"><div id="exprog" class="progress-bar progress-bar-striped progress-bar-animated" style="width:0"></div></div><div id="exmsg"></div><div id="exai"></div><div id="exfail" class="text-danger"></div><div class="mt-3 d-flex gap-2 justify-content-center"><a id="exsave" class="btn btn-success d-none">⬇️ 儲存 ZIP</a><button type="button" id="exclose" class="btn btn-outline-secondary">取消</button></div></div>';
  document.body.append(ov);

  function visible(u) { return u.card.style.display !== 'none'; }
  function selected() { return units.filter((u) => u.ck.checked); }
  function tri(box, list) {
    const n = list.filter((u) => u.ck.checked).length;
    box.checked = !!list.length && n === list.length;
    box.indeterminate = n > 0 && n < list.length;
  }
  function sync() {
    units.forEach((u) => u.card.classList.toggle('ex-on', u.ck.checked));
    const sel = selected();
    $('excount').textContent = '已選 ' + sel.length + ' / ' + units.length;
    $('exgo').disabled = !sel.length;
    const vis = units.filter(visible);
    tri($('exall'), vis);
    tri($('extopck'), vis);
    const filtered = vis.length < units.length;
    $('extoplabel').textContent = filtered ? '全選搜尋結果(' + vis.length + ' 家)' : '全部全選(所有分類)';
    $('extopck').disabled = !vis.length;
    $('extopcount').textContent = '已選 ' + sel.length + ' / ' + units.length;
    heads.forEach((h) => tri(h.ck, h.list.filter(visible)));
  }
  // 有搜尋時,「全選」只作用在看得到的卡片
  [$('exall'), $('extopck')].forEach((box) => box.addEventListener('change', (e) => { units.filter(visible).forEach((u) => (u.ck.checked = e.target.checked)); sync(); }));
  const q = $('q');
  if (q) q.addEventListener('input', () => setTimeout(sync, 0));
  // 解題需要網站伺服器,本機開啟時不提供
  if (location.protocol !== 'file:' && window.kgExportAnswers && window.kgAnswers) {
    $('exans-wrap').classList.remove('d-none');
    try { $('exans').checked = localStorage.getItem('exans') === '1'; } catch (e) { /* 無痕模式 */ }
    $('exans').addEventListener('change', () => { try { localStorage.setItem('exans', $('exans').checked ? '1' : '0'); } catch (e) { /* 忽略 */ } });
  }
  sync();

  /* ---------- 打包 ---------- */
  let run = 0, blobUrl = null, ctrl = null;
  const isFile = location.protocol === 'file:';
  let local = null; // file:// 模式下使用者選擇的資料夾:相對路徑 → File
  const picker = document.createElement('input');
  picker.type = 'file'; picker.webkitdirectory = true; picker.multiple = true; picker.hidden = true;
  document.body.append(picker);
  const pickBtn = document.createElement('button');
  pickBtn.type = 'button'; pickBtn.id = 'expick'; pickBtn.className = 'btn btn-primary d-none'; pickBtn.textContent = '📁 選擇題庫資料夾';
  $('exclose').before(pickBtn);
  pickBtn.addEventListener('click', () => picker.click());
  picker.addEventListener('change', () => {
    const map = new Map();
    for (const f of picker.files) map.set(f.webkitRelativePath.split('/').slice(1).join('/').normalize('NFC'), f);
    picker.value = '';
    const need = collect(selected()).flatMap((u) => u.items);
    if (!need.some((i) => map.has(i.rel.normalize('NFC')))) {
      $('exmsg').textContent = '這個資料夾裡找不到勾選的檔案。請選擇「和目前這個 index.html 放在一起」的資料夾。';
      return;
    }
    local = map;
    pack();
  });
  function askFolder() {
    ov.style.display = 'flex'; ov.classList.remove('fin');
    $('exicon').textContent = '📁'; $('extitle').textContent = '本機開啟需要先選資料夾';
    $('exfail').textContent = ''; progress(0);
    $('exmsg').textContent = '目前是直接開啟硬碟上的網頁,瀏覽器不允許網頁自行讀取檔案。請按下面按鈕,選擇這個 index.html 所在的資料夾(例如「整理完」)。檔案只在你的電腦上處理,不會上傳。';
    pickBtn.classList.remove('d-none'); $('exsave').classList.add('d-none'); $('exclose').textContent = '取消';
  }
  const ext = (p) => (p.split('.').pop() || '').toLowerCase();
  const mb = (n) => (n / 1048576).toFixed(1) + ' MB';
  const seg = (s) => s.replace(/[\\/:*?"<>|]/g, '_');
  function progress(p, msg) { $('exprog').style.width = p + '%'; $('exprog').textContent = Math.round(p) + '%'; if (msg != null) $('exmsg').textContent = msg; }

  async function get(url, rel) {
    if (local) {
      const f = local.get(rel.normalize('NFC'));
      if (!f) throw new Error('選擇的資料夾裡沒有這個檔案');
      return f.arrayBuffer();
    }
    let last;
    for (let i = 0; i < 3; i++) {
      try {
        const r = await fetch(url, { signal: ctrl.signal, redirect: 'manual' });
        if (r.status === 401 || r.type === 'opaqueredirect') throw Object.assign(new Error('登入已過期,請重新整理頁面登入'), { fatal: true });
        if (r.ok) return await r.arrayBuffer();
        last = new Error('HTTP ' + r.status);
      } catch (e) {
        if (e.fatal || e.name === 'AbortError') throw e;
        last = e.name === 'TypeError' ? new Error('連不到伺服器') : e;
      }
      await new Promise((res) => setTimeout(res, 700 * (i + 1)));
    }
    throw last;
  }

  function collect(list) {
    return list.map((u) => {
      const seen = new Set();
      const items = [];
      u.card.querySelectorAll('a.pv').forEach((a) => {
        const url = a.getAttribute('href');
        if (seen.has(url)) return;
        seen.add(url);
        const rel = decodeURIComponent(url);
        if (rel.split('/').includes('..') || /^([a-z]+:|\/)/i.test(rel)) return;
        items.push({ url, rel, path: seg(u.cat) + '/' + rel, img: !!a.querySelector('img') });
      });
      return { cat: u.cat, name: u.name, items };
    });
  }

  async function pack() {
    if (!window.JSZip) { alert('打包元件還沒載入,請確認網路後重新整理'); return; }
    if (isFile && !local) { askFolder(); return; }
    pickBtn.classList.add('d-none');
    const me = ++run;
    ctrl = new AbortController();
    const data = collect(selected());
    const all = data.flatMap((u) => u.items);
    if (blobUrl) { URL.revokeObjectURL(blobUrl); blobUrl = null; }
    ov.style.display = 'flex'; ov.classList.remove('fin');
    $('exicon').textContent = '📦'; $('extitle').textContent = '下載檔案中…'; $('exfail').textContent = '';
    $('exsave').classList.add('d-none'); $('exclose').textContent = '取消';
    const withAnswers = !!($('exans') && $('exans').checked && !$('exans-wrap').classList.contains('d-none'));
    $('exai').textContent = ''; $('exsteps').textContent = '';
    $('exbox').classList.toggle('ai-wide', withAnswers);
    let choice = null, step = () => {};
    if (withAnswers) {
      $('exicon').textContent = '✨'; $('extitle').textContent = '打包內含參考答案';
      progress(0, '');
      choice = await window.kgExportAnswers.ask($('exai'), all, ctrl.signal);
      if (!choice || me !== run) return;
      step = window.kgExportAnswers.steps($('exsteps'));
      step(0);
      $('exicon').textContent = '📦'; $('extitle').textContent = '下載檔案中…'; $('exai').textContent = '';
    }
    // 各階段占進度條的比例
    const DL = withAnswers ? 25 : 70, ZIP_AT = withAnswers ? 85 : 70;
    progress(0, '準備 ' + data.length + ' 個資料夾、' + all.length + ' 個檔案');
    const warnLeave = (e) => { e.preventDefault(); e.returnValue = ''; };
    if (withAnswers) addEventListener('beforeunload', warnLeave);

    const d = new Date();
    const stamp = d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0');
    // 只打包一家時,ZIP 檔名和解壓後的資料夾就用「公司_職稱」;多家時用「試後複習網_日期」
    const rootName = (data.length === 1 && seg(data[0].name).replace(/[\x00-\x1f]/g, '').replace(/^[\s.]+|[\s.]+$/g, '')) || '試後複習網_' + stamp;
    const zip = new JSZip();
    const root = zip.folder(rootName);
    const texts = {}, failed = [];
    let done = 0, bytes = 0, next = 0;
    try {
      const worker = async () => {
        while (next < all.length && me === run) {
          const it = all[next++];
          try {
            const buf = await get(it.url, it.rel);
            bytes += buf.byteLength;
            const e = ext(it.rel);
            const store = !['txt', 'csv', 'xml', 'java', 'py', 'sql', 'js', 'md', 'json'].includes(e);
            root.file(it.path, buf, { compression: store ? 'STORE' : 'DEFLATE' });
            if (!store && buf.byteLength < 400000) texts[it.path] = new TextDecoder('utf-8').decode(buf);
          } catch (err) {
            if (err.fatal || err.name === 'AbortError') throw err;
            failed.push(it.rel + '(' + err.message + ')');
            it.failed = true;
          }
          done++;
          progress((done / all.length) * DL, done + ' / ' + all.length + ' · ' + mb(bytes) + ' · ' + it.rel);
        }
      };
      await Promise.all([worker(), worker(), worker(), worker()]);
      if (me !== run) return;
      if (all.length && failed.length === all.length) {
        // 一個都沒拿到就不要產生空的 ZIP
        const why = local ? '選擇的資料夾裡沒有這些檔案,請重新選擇。' : '連不到網站伺服器。請確認網路,重新整理這個頁面後再打包(伺服器休眠時,第一次開啟約需 1 分鐘)。';
        local = null;
        throw new Error(why);
      }

      let solved = null;
      if (withAnswers) {
        step(1);
        $('exicon').textContent = '🧠'; $('extitle').textContent = choice === 'solve' ? 'AI 解題中…' : '整理已解好的答案…';
        solved = await window.kgExportAnswers.run($('exai'), all.filter((i) => !i.failed), choice, ctrl.signal, (frac, msg) => progress(DL + frac * (ZIP_AT - DL), msg));
        if (me !== run) return;
        step(2);
        $('exicon').textContent = '🗜️';
        $('exai').textContent = '';
      }

      // 離線搜尋用的文字:只放勾選到的檔案
      const pathOf = {};
      all.filter((i) => !i.failed).forEach((i) => (pathOf[i.rel.normalize('NFC')] = i.path));
      const search = {};
      (window.KB || []).forEach((c) => {
        const p = pathOf[(c.s || '').normalize('NFC')];
        if (p) search[p] = (search[p] ? search[p] + '\n' : '') + c.t;
      });
      const tree = data.map((u) => ({ cat: u.cat, name: u.name, items: u.items.filter((i) => !i.failed).map((i) => ({ p: i.path, img: i.img, rot: window.kgRotation ? window.kgRotation(i.url) : 0 })) }));
      // 參考答案放進離線首頁;排版程式一起打包,離線也能顯示
      const ans = {};
      let renderer = '';
      if (solved) {
        if (window.kgFix) await window.kgFix.ready;
        for (const i of all) {
          const a = !i.failed && solved.answers[i.rel.normalize('NFC')];
          if (a) ans[i.path] = { total: a.total, parts: a.parts.map((x) => ({ answer: x.answer, mode: x.mode, model: x.model, note: x.note || '', truncated: !!x.truncated })), fix: (window.kgFix && window.kgFix.forPath(i.rel.normalize('NFC'))) || {} };
        }
        if (Object.keys(ans).length) renderer = new TextDecoder().decode(await get('owl-md.js', 'owl-md.js'));
      }
      root.file('index.html', window.kgOfflinePage(tree, texts, search, d, ans, renderer), { compression: 'DEFLATE' });
      root.file('使用說明.txt', '﻿' + [
        '試後複習網 離線包', '打包時間:' + d.toLocaleString(), '',
        '用法:先把整個 ZIP 解壓縮,再用瀏覽器開啟 index.html(不需要網路)。',
        '資料夾結構:分類 / 公司_職稱 / 公司資料夾裡照原始的檔案與子目錄擺放。',
        'Word、PowerPoint、Excel 檔請用對應的軟體開啟;離線首頁可看抽取出的文字。',
        ...(solved ? ['', '參考答案:' + solved.summary.withAnswer + ' 個檔案附有 AI 產生的答案(清單上標示 ✨)。',
          '打開檔案後按上方「✨ 參考答案」查看;答案可能有錯,請自行查證。',
          ...(solved.summary.partial ? ['其中 ' + solved.summary.partial + ' 個只解出前面部分。'] : []),
          ...(solved.summary.without ? ['還有 ' + solved.summary.without + ' 個可解題的檔案這次沒有答案。'] : [])] : []), '',
        '內容(' + tree.length + ' 個資料夾):', ...tree.map((u) => '  ' + u.cat + ' / ' + u.name + '(' + u.items.length + ' 個檔案)'),
        ...(failed.length ? ['', '下列檔案下載失敗,沒有包含在內:', ...failed.map((f) => '  ' + f)] : []),
      ].join('\r\n'));

      $('extitle').textContent = '壓縮打包中…';
      const blob = await zip.generateAsync({ type: 'blob', streamFiles: true }, (m) => {
        if (me === run) progress(ZIP_AT + m.percent * (100 - ZIP_AT) / 100, m.currentFile || '');
      });
      if (me !== run) return;
      blobUrl = URL.createObjectURL(blob);
      const a = $('exsave');
      a.href = blobUrl; a.download = rootName + '.zip'; a.classList.remove('d-none');
      ov.classList.add('fin');
      $('exicon').textContent = failed.length ? '⚠️' : '🎉';
      $('extitle').textContent = failed.length ? '打包完成,但有 ' + failed.length + ' 個檔案失敗' : '打包完成';
      progress(100, tree.length + ' 個資料夾 · ' + (all.length - failed.length) + ' 個檔案 · ZIP ' + mb(blob.size));
      $('exfail').textContent = failed.slice(0, 20).join('、');
      if (solved) {
        step(3);
        const s = solved.summary, box = $('exai'), info = document.createElement('div');
        info.className = 'xa-info' + (s.without || s.partial ? ' warn' : '');
        const lines = [`✨ ZIP 裡有 ${s.withAnswer} 個檔案附參考答案(本次新解 ${s.solvedNow}、沿用 ${s.reused})。`];
        if (s.partial) lines.push(`其中 ${s.partial} 個只解出前面部分。`);
        if (s.without) lines.push(`還有 ${s.without} 個可解題的檔案沒有答案${s.reason ? '(' + s.reason + ')' : ''}。下次勾選同樣的資料夾再打包,會接著解,已解的不重做。`);
        lines.forEach((t) => { const p = document.createElement('div'); p.textContent = t; info.append(p); });
        if (s.failed.length) info.append(window.kgExportAnswers.failDetails(`無法解題的檔案(${s.failed.length}),點開看清單`, s.failed));
        box.replaceChildren(info);
      }
      removeEventListener('beforeunload', warnLeave);
      $('exclose').textContent = '關閉';
      a.click();
      if (window.kgReport) window.kgReport('export', `${tree.length} 個資料夾、${all.length - failed.length} 個檔案:` + tree.map((u) => u.name).join('、'));
    } catch (err) {
      removeEventListener('beforeunload', warnLeave);
      if (me !== run) return;
      run++; ctrl.abort();
      $('exai').textContent = '';
      $('exicon').textContent = '❌'; $('extitle').textContent = '打包失敗';
      $('exmsg').textContent = err.message; $('exclose').textContent = '關閉';
    }
  }
  $('exgo').addEventListener('click', pack);
  $('exclose').addEventListener('click', () => {
    // 解題中按取消先確認,避免誤按丟掉整個打包
    if ($('exclose').textContent === '取消' && $('exai').querySelector('.xa-tiles') && !confirm('要放棄這次打包嗎?已解出的答案會保留,下次可以沿用。')) return;
    run++; if (ctrl) ctrl.abort();
    ov.style.display = 'none';
  });
})();
