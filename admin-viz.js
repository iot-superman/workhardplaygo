/* 後台總覽圖表。檔名、問題內容等來自外部輸入,一律用 textContent */
(function () {
  'use strict';
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const num = (n) => (n >= 100000 ? Math.round(n / 1000) + 'K' : n.toLocaleString('en-US'));
  const hourOf = (t) => new Date(t + 8 * 3600000).getUTCHours();
  const hh = (h) => String(h).padStart(2, '0');
  const ROLE = { admin: '管理者', uploader: '上傳者', viewer: '一般', none: '未登入', system: '系統' };

  // 深色底的配色:類別色(解題/問答)通過色盲與對比檢查;重要/警示是固定的狀態色,並一定附文字
  const C = { blue: '#3987e5', orange: '#d95926', warn: '#fab219', bad: '#e05252' };

  const tip = el('div', 'vz-tip'); tip.setAttribute('role', 'tooltip'); document.body.append(tip);
  function showTip(target, title, rows) {
    tip.textContent = '';
    tip.append(el('b', '', title));
    rows.forEach(([name, value, color]) => { const r = el('div', 'vz-tr'); const s = el('i'); if (color) s.style.background = color; else s.style.visibility = 'hidden'; r.append(s, el('span', '', name), el('strong', '', value)); tip.append(r); });
    tip.style.display = 'block';
    const a = target.getBoundingClientRect(), b = tip.getBoundingClientRect();
    tip.style.left = Math.max(6, Math.min(innerWidth - b.width - 6, a.left + a.width / 2 - b.width / 2)) + 'px';
    tip.style.top = (a.top - b.height - 8 < 6 ? a.bottom + 8 : a.top - b.height - 8) + 'px';
  }
  const hideTip = () => (tip.style.display = 'none');
  const hover = (node, title, rows) => {
    node.addEventListener('pointerenter', () => showTip(node, title, rows()));
    node.addEventListener('focus', () => showTip(node, title, rows()));
    node.addEventListener('pointerleave', hideTip);
    node.addEventListener('blur', hideTip);
  };
  addEventListener('scroll', hideTip, true);

  function panel(title, sub, wide) {
    const p = el('section', 'vz-panel' + (wide ? ' wide' : ''));
    const h = el('div', 'vz-h'); h.append(el('h3', '', title)); if (sub) h.append(el('span', '', sub));
    p.append(h);
    return p;
  }
  function legend(series) {
    const l = el('div', 'vz-legend');
    series.forEach((s) => { const k = el('span'), i = el('i'); i.style.background = s.color; k.append(i, s.name); l.append(k); });
    return l;
  }
  function dataTable(heads, rows) {
    const d = el('details', 'vz-data'); d.append(el('summary', '', '顯示數據表'));
    const t = el('table'), tr = el('tr'); heads.forEach((h) => tr.append(el('th', '', h))); t.append(tr);
    rows.forEach((r) => { const x = el('tr'); r.forEach((c) => x.append(el('td', '', String(c)))); t.append(x); });
    const w = el('div', 'vz-scroll'); w.append(t); d.append(w);
    return d;
  }
  const niceMax = (v) => { if (v <= 4) return 4; const p = Math.pow(10, Math.floor(Math.log10(v))); for (const m of [1, 2, 4, 5, 8, 10]) if (m * p >= v) return m * p; return 10 * p; };

  // 24 小時堆疊長條:points[h][seriesIndex]
  function columns(series, points, onPick) {
    const max = niceMax(Math.max(0, ...points.map((p) => p.reduce((a, b) => a + b, 0))));
    const wrap = el('div', 'vz-cols'), axis = el('div', 'vz-y'), plot = el('div', 'vz-plot');
    [max, max / 2, 0].forEach((v) => axis.append(el('span', '', num(v))));
    points.forEach((p, h) => {
      const col = el(onPick ? 'button' : 'div', 'vz-col'); if (onPick) col.type = 'button'; else col.tabIndex = 0;
      const stack = el('div', 'vz-stack');
      const total = p.reduce((a, b) => a + b, 0);
      for (let i = series.length - 1; i >= 0; i--) if (p[i]) { const s = el('i'); s.style.height = (p[i] / max) * 100 + '%'; s.style.background = series[i].color; stack.append(s); }
      col.append(stack, el('span', 'vz-x', h % 3 === 0 ? hh(h) : ''));
      col.setAttribute('aria-label', `${hh(h)} 時,` + series.map((s, i) => `${s.name} ${p[i]}`).join(',') + (onPick ? '。按下查看這個時段的日誌' : ''));
      hover(col, `${hh(h)}:00–${hh(h)}:59`, () => series.map((s, i) => [s.name, num(p[i]), s.color]).concat(series.length > 1 ? [['合計', num(total)]] : []));
      if (onPick) col.onclick = () => { hideTip(); onPick(h); };
      plot.append(col);
    });
    wrap.append(axis, plot);
    return wrap;
  }
  function chartPanel(title, sub, series, points, onPick) {
    const p = panel(title, sub, true);
    if (series.length > 1) p.append(legend(series));
    if (!points.some((x) => x.some(Boolean))) p.append(el('div', 'vz-empty', '這一天沒有資料'));
    else p.append(columns(series, points, onPick), dataTable(['時段'].concat(series.map((s) => s.name)), points.map((x, h) => [hh(h) + ':00'].concat(x)).filter((r) => r.slice(1).some(Boolean))));
    return p;
  }

  // 橫條排行
  function bars(title, sub, items, color, unit) {
    const p = panel(title, sub);
    if (!items.length) { p.append(el('div', 'vz-empty', '這一天沒有資料')); return p; }
    const max = Math.max(...items.map((i) => i.value));
    items.forEach((it) => {
      const r = el('div', 'vz-bar'); r.tabIndex = 0;
      const top = el('div', 'vz-bt'); const n = el('span', '', it.label); n.title = it.label; top.append(n, el('strong', '', num(it.value) + (unit || '')));
      const t = el('div', 'vz-bk'), f = el('i'); f.style.width = Math.max(2, (it.value / max) * 100) + '%'; f.style.background = color; t.append(f);
      r.append(top, t); if (it.sub) r.append(el('small', '', it.sub));
      p.append(r);
    });
    return p;
  }
  const tally = (list, key, value) => { const m = new Map(); list.forEach((e) => { const k = key(e); if (k) m.set(k, (m.get(k) || 0) + (value ? value(e) : 1)); }); return [...m].map(([label, v]) => ({ label, value: v })).sort((a, b) => b.value - a.value); };

  const buckets = (list, pick, n) => { const out = Array.from({ length: 24 }, () => new Array(n).fill(0)); list.forEach((e) => { const i = pick(e); if (i >= 0) out[hourOf(e.t)][i]++; }); return out; };
  const LEVELS = [{ name: '一般', color: C.blue }, { name: '❗ 重要', color: C.warn }, { name: '🚨 警示', color: C.bad }];
  const levelIndex = (e) => (e.level === 'alert' ? 2 : e.level === 'warn' ? 1 : 0);

  function activity(entries, onPick) {
    return chartPanel('每小時活動', onPick ? '台灣時間 · 點長條可看該時段日誌' : '台灣時間', LEVELS, buckets(entries, levelIndex, 3), onPick);
  }

  function overview(host, log, helpers) {
    const all = log.entries;
    const ai = all.filter((e) => e.ai), ok = ai.filter((e) => e.ai.result === 'ok'), limited = ai.filter((e) => e.ai.result === 'limited');
    const count = (a) => all.filter((e) => e.action === a).length, uniq = (k) => new Set(all.map((e) => e[k]).filter(Boolean)).size;
    host.textContent = '';

    const kpis = el('div', 'vz-kpis');
    [['登入成功', count('登入成功'), ''], ['登入失敗', count('登入失敗'), count('登入失敗') ? 'warn' : ''], ['警示事件', all.filter((e) => e.level === 'alert').length, all.some((e) => e.level === 'alert') ? 'bad' : ''],
      ['上傳', count('上傳題庫'), ''], ['刪除', count('刪除完成'), ''], ['不同 IP', uniq('ip'), ''], ['不同裝置', uniq('dev'), ''],
      ['AI 成功呼叫', ok.length, ''], ['AI 使用 token', ok.reduce((a, e) => a + (e.ai.tokens || 0), 0), ''], ['AI 碰到限制', limited.length, limited.length ? 'warn' : '']]
      .forEach(([label, v, cls]) => { const d = el('div', 'vz-kpi ' + cls); d.append(el('span', '', label), el('strong', '', num(v))); kpis.append(d); });
    host.append(kpis);

    const grid = el('div', 'vz-grid');
    grid.append(activity(all, helpers.pickHour));
    const kinds = [{ name: '解題', color: C.blue }, { name: '問答', color: C.orange }];
    grid.append(chartPanel('每小時 AI 成功呼叫', '依用途', kinds, buckets(ok, (e) => (e.ai.kind === 'chat' ? 1 : 0), 2)));
    grid.append(chartPanel('每小時碰到額度限制', '次數', [{ name: '被限制', color: C.warn }], buckets(limited, () => 0, 1)));
    const tokens = tally(ok, (e) => e.ai.model, (e) => e.ai.tokens || 0);
    tokens.forEach((t) => (t.sub = `${ok.filter((e) => e.ai.model === t.label).length} 次呼叫`));
    grid.append(bars('各模型 token 用量', '選取日期', tokens.slice(0, 6), C.blue));
    grid.append(bars('各身分的活動量', '事件筆數', tally(all, (e) => ROLE[e.role] || e.role), C.blue, ' 筆'));
    const ips = tally(all, (e) => e.ip);
    ips.forEach((x) => { const mine = all.filter((e) => e.ip === x.label); const bad = mine.filter((e) => e.level === 'alert').length; x.sub = helpers.country(mine[0].cc) + (bad ? ` · 🚨 ${bad} 筆警示` : ''); });
    grid.append(bars('來源 IP 排行', '前 8 名', ips.slice(0, 8), C.blue, ' 筆'));
    grid.append(bars('最常見的事件', '前 8 名', tally(all, (e) => e.action).slice(0, 8), C.blue, ' 筆'));

    const list = (title, sub, items, empty, fmt) => {
      const p = panel(title, sub);
      if (!items.length) p.append(el('div', 'vz-empty', empty));
      items.forEach((e) => { const r = el('div', 'vz-item'); const [a, b] = fmt(e); r.append(el('div', '', a), el('small', '', b)); p.append(r); });
      return p;
    };
    grid.append(list('最近的警示', '最新 6 筆', all.filter((e) => e.level === 'alert').slice(0, 6), '✓ 這一天沒有警示事件', (e) => [`🚨 ${e.action} · ${e.detail || ''}`.slice(0, 160), `${helpers.when(e.t)} · ${ROLE[e.role] || e.role} · ${e.ip || '—'}`]));
    grid.append(list('最近的 AI 紀錄', '最新 6 筆', ai.slice(0, 6), '這一天還沒有 AI 呼叫', (e) => [`${e.ai.result === 'ok' ? '✅' : e.ai.result === 'limited' ? '⏳' : '✗'} ${e.detail}`, `${helpers.when(e.t)} · ${ROLE[e.role] || e.role}`]));
    host.append(grid);
    if (all.length >= 5000) host.append(el('div', 'vz-empty', '這一天的紀錄超過 5000 筆,圖表只統計最新的 5000 筆。'));
  }

  const css = el('style');
  css.textContent = `
  .vz-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(118px,1fr));gap:10px;margin-bottom:12px}
  .vz-kpi{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:9px 12px}
  .vz-kpi span{display:block;font-size:12px;color:var(--mut)}.vz-kpi strong{font-size:24px;font-variant-numeric:proportional-nums}
  .vz-kpi.warn{border-color:#fab219}.vz-kpi.bad{border-color:#e05252}.vz-kpi.warn span::before{content:"❗ "}.vz-kpi.bad span::before{content:"🚨 "}
  .vz-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(330px,1fr));gap:12px}
  .vz-panel{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:12px 14px;min-width:0;animation:vzIn .35s ease both}
  .vz-panel.wide{grid-column:1/-1}
  @keyframes vzIn{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
  .vz-h{display:flex;gap:10px;align-items:baseline;flex-wrap:wrap;margin-bottom:6px}.vz-h h3{margin:0;font-size:14.5px}.vz-h span{font-size:12px;color:var(--mut)}
  .vz-legend{display:flex;gap:14px;font-size:12px;color:var(--mut);margin-bottom:4px}.vz-legend i{display:inline-block;width:11px;height:11px;border-radius:3px;margin-right:5px;vertical-align:-1px}
  .vz-cols{display:flex;gap:8px;height:150px}
  .vz-y{display:flex;flex-direction:column;justify-content:space-between;font-size:11px;color:var(--mut);text-align:right;min-width:26px;padding-bottom:18px;line-height:1}
  .vz-plot{flex:1;display:grid;grid-template-columns:repeat(24,minmax(0,1fr));column-gap:2px;background:linear-gradient(var(--line),var(--line)) 0 0/100% 1px no-repeat,linear-gradient(var(--line),var(--line)) 0 calc((100% - 18px)/2)/100% 1px no-repeat}
  button.vz-col,div.vz-col{display:flex;flex-direction:column;align-items:center;background:none;border:0;border-radius:0;padding:0;min-width:0;height:100%}
  button.vz-col:hover,div.vz-col:hover{background:rgba(148,163,184,.12)}
  .vz-stack{flex:1;width:100%;max-width:24px;display:flex;flex-direction:column;justify-content:flex-end;gap:2px;border-bottom:1px solid #64748b}
  .vz-stack i{display:block;width:100%;min-height:2px}.vz-stack i:first-child{border-radius:4px 4px 0 0}
  .vz-x{height:17px;font-size:10.5px;color:var(--mut);white-space:nowrap}
  .vz-bar{padding:5px 0;outline-offset:2px}.vz-bt{display:flex;justify-content:space-between;gap:10px;font-size:13px}.vz-bt span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}
  .vz-bk{height:8px;margin-top:3px}.vz-bk i{display:block;height:100%;border-radius:0 4px 4px 0}.vz-bar small,.vz-item small{display:block;color:var(--mut);font-size:11.5px}
  .vz-item{padding:6px 0;border-bottom:1px solid var(--line);font-size:13px;word-break:break-all}
  .vz-empty{color:var(--mut);padding:14px 0;text-align:center;font-size:13px}
  .vz-data{margin-top:6px;font-size:12px}.vz-data summary{cursor:pointer;color:var(--mut)}.vz-data table{min-width:0;width:auto}.vz-data th,.vz-data td{padding:3px 14px 3px 0;border:0;position:static;background:none}
  .vz-scroll{max-height:200px;overflow:auto}
  .vz-tip{position:fixed;z-index:50;display:none;background:#020617;border:1px solid var(--line);border-radius:8px;padding:7px 10px;font-size:12px;pointer-events:none;min-width:120px;box-shadow:0 8px 20px rgba(0,0,0,.45)}
  .vz-tr{display:flex;gap:6px;align-items:center}.vz-tr i{width:9px;height:9px;border-radius:2px}.vz-tr strong{margin-left:auto;padding-left:12px}
  @media(max-width:420px){.vz-grid{grid-template-columns:1fr}}
  @media (prefers-reduced-motion:reduce){.vz-panel{animation:none}}`;
  document.head.append(css);

  window.kgViz = { overview, activity };
})();
